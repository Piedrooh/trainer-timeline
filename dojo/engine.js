/* Standalone continuous Dojo prototype. Pure simulation, fixed-step compatible.
   Canonical fixture: scarlet-violet. Arena geometry/timers are local adaptations. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),cp=x=>JSON.parse(JSON.stringify(x));
const ARENA={cx:176,cy:106,rx:83,ry:56},DT=1/60,LIMIT=90;
const STATS=['hp','attack','defense','special-attack','special-defense','speed'];
const V=(x,y)=>({x,y}),sub=(a,b)=>V(a.x-b.x,a.y-b.y),add=(a,b)=>V(a.x+b.x,a.y+b.y),mul=(a,s)=>V(a.x*s,a.y*s),dot=(a,b)=>a.x*b.x+a.y*b.y,length=a=>Math.hypot(a.x,a.y),distance=(a,b)=>length(sub(a,b)),norm=a=>length(a)>1e-9?mul(a,1/length(a)):V(0,0);
const DIR=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];
const direction=a=>length(a)>0?[2,1,0,7,6,5,4,3][Math.round(Math.atan2(a.y,a.x)/Math.PI*4+8)%8]:0;
function rng(seed){let state=(Number(seed)>>>0)||1;return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);}
function baseStats(s){return Object.fromEntries(STATS.map((k,i)=>[k,k==='hp'?(s.id===292?1:Math.floor((2*s.base[i]+31)/2)+60):Math.floor((2*s.base[i]+31)/2)+5]));}
const stageMult=s=>s>=0?(2+s)/2:2/(2-s);
function effective(p,k,crit=false,defensive=false){let n=p.stages[k]||0;if(crit)n=defensive?Math.min(0,n):Math.max(0,n);let val=Math.max(1,Math.floor(p.stats[k]*stageMult(n)));if(k==='speed'&&p.status==='paralysis')val=Math.max(1,Math.floor(val/2));return val;}
function accuracy(m,a,b){if(m.accuracy==null)return 100;let s=clamp((a.stages.accuracy||0)-(b.stages.evasion||0),-6,6);return clamp(m.accuracy*(s>=0?(3+s)/3:3/(3-s)),0,100);}
function effectiveness(type,types,D){return types.reduce((v,t)=>v*(D.typechart[type]?.[t]??1),1);}
function power(m,a,b){if(m.key==='flail'){let r=Math.floor(48*a.hp/a.maxHp);return r<=1?200:r<=4?150:r<=9?100:r<=16?80:r<=32?40:20;}if(m.key==='grass-knot'){let w=b.weight;return w<100?20:w<250?40:w<500?60:w<1000?80:w<2000?100:120;}return m.power||0;}
function damage(m,a,b,D,roll=100,crit=false,guard=false){if(m.key==='counter'||m.key==='mirror-coat'){const h=a.lastDamage,e=effectiveness(m.type,b.types,D);return h&&h.category===(m.key==='counter'?'physical':'special')&&e!==0?Math.max(1,Math.floor(h.amount*2*(guard?.5:1))):0;}let P=power(m,a,b),e=m.key==='struggle'?1:effectiveness(m.type,b.types,D);if(m.category==='status'||!P||e===0)return 0;let phy=m.category==='physical',A=effective(a,phy?'attack':'special-attack',crit),B=effective(b,phy?'defense':'special-defense',crit,true);let d=Math.floor(Math.floor(22*P*A/B)/50)+2;if(crit)d=Math.floor(d*1.5);d=Math.floor(d*roll/100);if(m.key!=='struggle'&&a.types.includes(m.type))d=Math.floor(d*1.5);d=Math.floor(d*e);if(phy&&a.status==='burn')d=Math.floor(d*.5);if(guard)d=Math.floor(d*.5);return Math.max(1,d);}
// Shape, range/radius or half-width, windup, recovery, cooldown (seconds).
// These are arena rules, not official main-series move timing.
const PROFILES={
 'quick-attack':['cone',33,55,.58,.28,1.35],
 tackle:['cone',28,58,.73,.42,1.50],bite:['cone',31,60,.82,.46,1.75],
 'dragon-claw':['cone',38,51,.97,.56,2.45],
 'poison-jab':['cone',34,45,.94,.52,2.35],
 waterfall:['cone',39,52,1.01,.60,2.65],nuzzle:['cone',28,62,.78,.45,1.80],
 flail:['cone',30,65,.85,.40,1.50],
 'earthquake':['burst',54,0,1.42,1.05,5.65],
 'alluring-voice':['cone',68,37,1.08,.65,3.15],
 'rock-tomb':['circle',84,17,1.16,.62,3.30],
 'thunderbolt':['circle',90,12,1.02,.55,2.95],
 'hydro-pump':['line',116,10,1.32,.80,4.75],
 flamethrower:['line',96,9,1.02,.54,3.0],
 'water-pulse':['circle',88,14,.93,.50,2.35],
 'mud-slap':['line',62,8,.83,.44,1.75],
 'grass-knot':['circle',76,13,.97,.52,2.45],
 'thunder-wave':['line',78,9,.97,.44,3.25],
 charm:['circle',70,14,.90,.42,2.45],
 'chilling-water':['line',82,11,.94,.50,2.10],
 'icy-wind':['cone',75,33,.99,.52,2.45],
 protect:['self',0,0,.10,.23,4.60],
 'nasty-plot':['self',0,0,.60,.52,4.35], 'swords-dance':['self',0,0,.60,.52,4.35],
 'dragon-dance':['self',0,0,.62,.52,4.65],splash:['self',0,0,.45,.28,1.25],
 // Extra official moves to cover every project form; previous 26 entries unchanged.
 round:['cone',68,37,.96,.54,2.50], 'tera-blast':['line',92,10,1.05,.60,3.05],
 electroweb:['circle',74,17,.98,.52,2.55], 'struggle-bug':['cone',63,46,.95,.50,2.30],
 'hidden-power':['circle',74,13,.95,.48,2.40], counter:['circle',88,17,.94,.50,2.45], 'mirror-coat':['circle',88,17,.98,.50,2.45],
 transform:['cone',88,60,.95,.60,3.50], sketch:['cone',76,48,.85,.50,3.20],
 teleport:['self',0,0,.66,.44,2.70], 'cosmic-power':['self',0,0,.60,.52,4.35],
 'shadow-ball':['line',90,10,1.03,.55,2.95], psychic:['circle',86,14,1.08,.58,3.10],
 'air-slash':['line',84,12,.97,.54,2.65], 'dark-pulse':['cone',72,40,1.03,.55,2.95],
 'bug-bite':['cone',30,56,.76,.43,1.60], 'fairy-wind':['cone',69,39,.88,.48,2.10],
 'poison-sting':['line',64,7,.75,.42,1.55], peck:['cone',30,55,.73,.42,1.50],
 astonish:['cone',34,57,.78,.45,1.65], struggle:['cone',32,58,.82,.48,1.70]
};
// Enemy offensive preparations are deliberately longer to leave a visible human reaction window.
// Preserve move differences, damage and type logic: the timing profiles are prototype adaptations.
function profile(key,side=0){let a=PROFILES[key];if(!a)throw Error('Unsupported move '+key);
 return{kind:a[0],range:a[1],width:a[2],windup:side===1&&a[0]!=='self'?+(a[3]*1.14+.28).toFixed(2):a[3],recovery:a[4],cooldown:a[5]};}
function inside(p){return ((p.x-ARENA.cx)/ARENA.rx)**2+((p.y-ARENA.cy)/ARENA.ry)**2<=1+1e-8;}
function bound(p){let x=(p.x-ARENA.cx)/ARENA.rx,y=(p.y-ARENA.cy)/ARENA.ry,n=Math.hypot(x,y);return n>1?V(ARENA.cx+(x/n)*ARENA.rx,ARENA.cy+(y/n)*ARENA.ry):V(p.x,p.y);}
function shape(key,from,target,facing=0){let m=profile(key),u=norm(sub(target,from));if(length(u)<.01)u=norm(V(...DIR[facing]));let l=Math.min(distance(from,target),m.range);
 return{kind:m.kind,from:cp(from),aim:u,center:m.kind==='circle'?add(from,mul(u,l)):cp(from),range:m.range,width:m.width,angle:m.width*Math.PI/180};
}
// Check the committed geometry at the impact instant, not a locked hit result.
function contains(s,pos,r=3){
 if(s.kind==='self')return false;
 if(s.kind==='burst')return distance(s.from,pos)<=s.range+r;
 if(s.kind==='circle')return distance(s.center,pos)<=s.width+r;
 let v=sub(pos,s.from),d=length(v),ahead=dot(v,s.aim);
 if(s.kind==='line')return ahead>=-r&&ahead<=s.range+r&&Math.abs(v.x*s.aim.y-v.y*s.aim.x)<=s.width+r;
 return d<=s.range+r&&(d<=r+2||ahead>=0&&ahead/Math.max(d,.001)>=Math.cos(s.angle));
}
function fighter(D,key,moves,side){let s=D.species[key];if(!s)throw Error('Espécie inválida');let list=[...new Set(moves||s.defaultMoves)];if(!list.length||list.length>4||list.some(k=>!s.learnset.some(x=>x.id===k)||!D.moves[k]||!PROFILES[k]))throw Error('Repertório inválido');let stats=baseStats(s);return{side,key,name:s.name,types:s.types.slice(),bst:s.bst,weight:s.weight,stats,hp:stats.hp,maxHp:stats.hp,stages:Object.fromEntries([...STATS.slice(1),'accuracy','evasion'].map(k=>[k,0])),pos:side===0?V(140,116):V(212,93),facing:side===0?3:7,moving:false,moves:list.map(key=>({key,pp:D.moves[key].pp,ready:0})),cast:null,dash:null,dashReady:0,guardUntil:0,guardReady:0,protectUntil:0,lockUntil:0,status:'',statusNext:0,confusion:0,boostedAt:-999,flinchUntil:0,last:'',hurtUntil:0,flashUntil:0};}
class Battle{
 constructor(D,o={}){
  this.D=D;this.seed=(Number(o.seed)>>>0)||1;this.random=rng(this.seed);this.time=0;this.result=null;this.events=[];this.serial=0;this.aiNext=0;this.aiDir=V(0,0);this.aiSeen=0;this.aiEnabled=o.ai!==false;this.arm=o.arm??true;
  this.p=[fighter(D,o.player||'minun',o.playerMoves,0),fighter(D,o.enemy||'garchomp',o.enemyMoves,1)];
  this.options={seed:this.seed,player:this.p[0].key,enemy:this.p[1].key,playerMoves:this.p[0].moves.map(s=>s.key),enemyMoves:this.p[1].moves.map(s=>s.key)};
 }
 roll(n){return Math.floor(this.random()*n);}
 slot(p,k){return p.moves.find(s=>s.key===k);}
 log(kind,p,msg,extra={}){let e={id:++this.serial,t:+this.time.toFixed(3),kind,side:p?.side??null,msg,...extra,hp:this.p.map(q=>q.hp)};this.events.push(e);if(this.events.length>1800)this.events.splice(0,400);return e;}
 harm(p,n){let d=Math.min(p.hp,Math.max(0,n));p.hp-=d;if(d)p.hurtUntil=this.time+.30;return d;}
 available(p){return p.hp>0&&!this.result&&!p.cast&&!p.dash&&p.lockUntil<=this.time&&p.guardUntil<=this.time&&p.flinchUntil<=this.time;}
 moveSpeed(p){return clamp(35+(effective(p,'speed')-50)*.16,28,59);}
 canCast(p,key){let s=this.slot(p,key);return!!s&&s.pp>0&&s.ready<=this.time&&this.available(p);}
 canDash(p){return p.dashReady<=this.time&&this.available(p);}
 canGuard(p){return p.guardReady<=this.time&&this.available(p);}
 shift(p,k,n){let s=p.stages[k]||0;p.stages[k]=clamp(s+n,-6,6);let d=p.stages[k]-s;if(d>0)p.boostedAt=this.time;return d;}
 inflict(p,status){if(!p.hp)return false;if(status==='confusion'){if(p.confusion)return false;p.confusion=1+this.roll(4);this.log('status',p,p.name+' ficou confuso!');return true;}if(p.status||status==='paralysis'&&p.types.includes('electric')||status==='burn'&&p.types.includes('fire')||status==='poison'&&p.types.some(t=>['steel','poison'].includes(t)))return false;p.status=status;p.statusNext=this.time+2.5;this.log('status',p,p.name+' ficou '+({paralysis:'paralisado',burn:'queimado',poison:'envenenado'}[status]||status)+'!');return true;}
 hinder(p){if(p.status==='paralysis'&&this.roll(100)<25){p.lockUntil=this.time+.42;this.log('status',p,p.name+' não conseguiu agir (paralisia).');return true;}if(p.confusion>0){p.confusion--;if(this.roll(3)===0){let d=Math.max(1,Math.floor(22*40*effective(p,'attack')/effective(p,'defense')/50)+2);this.harm(p,d);p.lockUntil=this.time+.35;this.log('damage',p,p.name+' se feriu por confusão.',{target:p.side,amount:d});return true;}}return false;}
 cast(p,key){
  if(!this.canCast(p,key))return false;let o=this.p[1-p.side],m=this.D.moves[key],s=this.slot(p,key),pr=profile(key,p.side);if(this.hinder(p))return false;
  let aim=norm(sub(o.pos,p.pos));if(pr.kind!=='self')p.facing=direction(aim);
  let c={id:++this.serial,key,start:this.time,impactAt:this.time+pr.windup,profile:pr,shape:shape(key,p.pos,o.pos,p.facing),target:o.side};
  if(key!=='struggle')s.pp--;s.ready=c.impactAt+pr.cooldown;p.cast=c;p.moving=false;p.last=key;
  this.log('windup',p,p.name+' prepara '+m.name+'.',{move:key,cast:c.id,impactAt:c.impactAt});return true;
 }
 dash(p,vec){
  if(!this.canDash(p))return false;if(this.hinder(p))return false;let u=norm(vec||V(0,0));if(length(u)<.01)u=norm(V(...DIR[p.facing]));p.facing=direction(u);
  p.dash={dir:u,until:this.time+.22};p.dashReady=this.time+2.1;p.moving=true;this.log('dash',p,p.name+' esquiva na direção escolhida.');return true;
 }
 guard(p){if(!this.canGuard(p))return false;if(this.hinder(p))return false;p.guardUntil=this.time+.75;p.guardReady=this.time+2.8;p.moving=false;this.log('guard',p,p.name+' entrou em guarda (50%).');return true;}
 interrupt(p){if(!p.cast)return;let m=this.D.moves[p.cast.key];this.log('fail',p,p.name+' hesitou; '+m.name+' foi interrompido.');p.lockUntil=this.time+.35;p.cast=null;}
 move(p,vec,dt,speed=null){
  let vector=vec||V(0,0),strength=Math.min(1,length(vector)),u=norm(vector);if(strength<.01){p.moving=false;return;}
  let o=this.p[1-p.side],q=bound(add(p.pos,mul(u,(speed??this.moveSpeed(p))*dt*strength)));
  if(distance(q,o.pos)<8){let away=norm(sub(q,o.pos));if(length(away)<.01)away=norm(sub(p.pos,o.pos));q=bound(add(o.pos,mul(away,8)));if(distance(q,o.pos)<7.5)q=p.pos;}
  p.moving=distance(q,p.pos)>.01;p.pos=q;p.facing=direction(u);
 }
 updateMovement(p,vec,dt){if(!p.hp){p.moving=false;return;}if(p.dash){let d=Math.min(dt,Math.max(0,p.dash.until-(this.time-dt)));if(d>0)this.move(p,p.dash.dir,d,133);if(this.time>=p.dash.until-1e-6){p.dash=null;p.lockUntil=Math.max(p.lockUntil,this.time+.09);}return;}
  if(p.cast||p.lockUntil>this.time||p.guardUntil>this.time||p.flinchUntil>this.time){p.moving=false;return;}this.move(p,vec,dt);
 }
 useEffect(m,p,o){if(!o.hp)return;for(const s of m.stats){let chance=m.key==='chilling-water'?100:m.effect?.statChance||0;if(chance&&this.roll(100)<chance){this.shift(o,s.stat,s.change);this.log('status',o,o.name+': '+s.stat+' '+s.change+'.');}}
  // Real move's condition adapted to a visible recent buff window in continuous combat.
  if(m.key==='alluring-voice'&&this.time-o.boostedAt<=1.6)this.inflict(o,'confusion');
  if(m.effect?.ailmentChance&&['paralysis','burn','poison','confusion'].includes(m.effect.ailment)&&this.roll(100)<m.effect.ailmentChance)this.inflict(o,m.effect.ailment);
  // Flinch only interrupts an unexecuted windup, otherwise a brief stagger.
  if(m.effect?.flinch&&this.roll(100)<m.effect.flinch){o.flinchUntil=Math.max(o.flinchUntil,this.time+.35);this.interrupt(o);this.log('status',o,o.name+' hesitou!');}
 }
 impact(p){
  let c=p.cast;if(!c)return;let m=this.D.moves[c.key],o=this.p[c.target];p.cast=null;p.lockUntil=Math.max(p.lockUntil,this.time+c.profile.recovery);p.flashUntil=this.time+.28;
  if(!p.hp||!o.hp)return;
  // New special moves only: the 26 reviewed paths keep their exact rules.
  p.lastExecuted=m.key;
  if(m.key==='teleport'){this.log('attack',p,p.name+' usou Teleport · não funciona neste treino contra treinador.',{move:m.key,result:'none',shape:c.shape});return;}
  if(m.key==='transform'||m.key==='sketch'){
   const info={target:o.side,move:m.key,shape:c.shape};
   if(!contains(c.shape,o.pos)){this.log('attack',p,p.name+' usou '+m.name+' · fora do alcance.',{...info,result:'evade'});return;}
   if(o.protectUntil>this.time){this.log('attack',p,p.name+' usou '+m.name+' · Protect bloqueou.',{...info,result:'protect'});return;}
   if(m.key==='transform'){
    if(p.transformed||o.transformed||o.moves.every(z=>z.key==='struggle')){this.log('attack',p,p.name+' não conseguiu transformar-se.',{...info,result:'none'});return;}
    p.transformed=true;p.renderKey=o.renderKey||o.key;p.types=o.types.slice();p.weight=o.weight;
    for(const k of STATS.slice(1))p.stats[k]=o.stats[k];
    p.stages={...o.stages};p.moves=o.moves.filter(z=>z.key!=='struggle').map(z=>({key:z.key,pp:5,ready:this.time}));
    this.log('buff',p,p.name+' copiou a forma e os golpes de '+o.name+' (PP 5, manteve HP).',{...info,result:'status'});return;
   }
   const learned=o.lastExecuted;
   if(!learned||!this.D.moves[learned]||['sketch','transform','struggle','teleport'].includes(learned)||p.moves.some(z=>z.key===learned)){
    this.log('attack',p,p.name+' não encontrou um golpe copiável nesta luta.',{...info,result:'none'});return;
   }
   const index=p.moves.findIndex(z=>z.key==='sketch');if(index>=0)p.moves[index]={key:learned,pp:this.D.moves[learned].pp,ready:this.time};
   this.log('buff',p,p.name+' copiou '+this.D.moves[learned].name+' apenas neste treino.',{...info,result:'status'});return;
  }
  if(m.key==='protect'){p.protectUntil=this.time+.76;this.log('guard',p,p.name+' usou Protect!',{move:m.key,shape:c.shape});return;}
  if(m.key==='splash'){this.log('attack',p,p.name+' usou Splash. Nada aconteceu.',{move:m.key,result:'none',shape:c.shape});return;}
  if(m.target==='user'){for(const st of m.stats)this.shift(p,st.stat,st.change);this.log('buff',p,p.name+' usou '+m.name+'.',{move:m.key,shape:c.shape});return;}
  const basic={target:o.side,move:m.key,shape:c.shape};
  if(!contains(c.shape,o.pos)){this.log('attack',p,p.name+' usou '+m.name+' · fora do alcance.',{...basic,result:'evade'});return;}
  if(o.protectUntil>this.time){this.log('attack',p,p.name+' usou '+m.name+' · Protect bloqueou.',{...basic,result:'protect'});return;}
  if(m.category!=='status'&&m.key!=='struggle'&&effectiveness(m.type,o.types,this.D)===0||m.key==='thunder-wave'&&o.types.some(t=>['electric','ground'].includes(t))){this.log('attack',p,p.name+' usou '+m.name+' · imune.',{...basic,result:'immune'});return;}
  if(m.accuracy!==null&&this.roll(100)>=accuracy(m,p,o)){this.log('attack',p,p.name+' usou '+m.name+' e errou.',{...basic,result:'miss'});return;}
  if(m.category==='status'){for(const st of m.stats)this.shift(o,st.stat,st.change);this.log('attack',p,p.name+' usou '+m.name+'.',{...basic,result:'status'});if(m.key==='thunder-wave')this.inflict(o,'paralysis');return;}
  let fixed=m.key==='counter'||m.key==='mirror-coat',crit=!fixed&&this.roll(24)===0,roll=fixed?100:85+this.roll(16),guard=o.guardUntil>this.time,d=damage(m,p,o,this.D,roll,crit,guard),amount=this.harm(o,d),e=m.key==='struggle'?1:effectiveness(m.type,o.types,this.D);
  if(fixed){if(!d){this.log('attack',p,p.name+' não recebeu o golpe necessário para '+m.name+'.',{...basic,result:'none'});return;}p.lastDamage=null;}
  if(amount)o.lastDamage={category:m.category,amount,expires:this.time+2.5};
  this.log('attack',p,p.name+' usou '+m.name+': '+amount+' HP'+(e>1?' · super eficaz':e<1?' · resistido':'')+(crit?' · crítico':'')+(guard?' · guarda':''),{...basic,result:'hit',amount,damage:d,crit,roll,effectiveness:e,guard});
  this.useEffect(m,p,o);
  if(m.key==='struggle'){const recoil=this.harm(p,Math.max(1,Math.floor(p.maxHp/4)));this.log('damage',p,p.name+' perdeu '+recoil+' HP por recuo de Struggle.',{target:p.side,amount:recoil});}
 }
 residual(p){if(!p.hp)return;if((p.status==='burn'||p.status==='poison')&&this.time+1e-6>=p.statusNext){p.statusNext+=2.5;let d=this.harm(p,Math.max(1,Math.floor(p.maxHp/(p.status==='burn'?16:8))));this.log('damage',p,p.name+' perdeu '+d+' HP por '+(p.status==='burn'?'queimadura.':'veneno.'),{target:p.side,amount:d});}}
 resolveResult(){let [p,o]=this.p;if(!p.hp&&!o.hp)this.result={winner:null,reason:'Nocaute duplo'};else if(!o.hp)this.result={winner:0,reason:'Nocaute'};else if(!p.hp)this.result={winner:1,reason:'Nocaute'};else if(this.time>=LIMIT){let a=p.hp/p.maxHp,b=o.hp/o.maxHp;this.result={winner:a===b?null:a>b?0:1,reason:'Limite de 90s · percentual de HP'};}if(this.result)this.log('result',null,this.result.winner===null?'Empate':this.p[this.result.winner].name+' venceu!');}
 aiDecision(){
  let p=this.p[1],o=this.p[0];if(!this.aiEnabled||!p.hp||!o.hp)return;let d=distance(p.pos,o.pos),near=norm(sub(o.pos,p.pos));
  if(!this.available(p))return;
  // React only to a visible, already committed player telegraph, after a delay.
  if(o.cast&&o.cast.id!==this.aiSeen&&this.time-o.cast.start>=.46&&o.cast.impactAt-this.time>.16&&contains(o.cast.shape,p.pos)){
   this.aiSeen=o.cast.id;const risk=this.D.moves[o.cast.key].category!=='status';
   if(risk&&this.canDash(p)&&this.roll(100)<30){
    let options=DIR.map(x=>norm(V(...x))).map(u=>({u,q:bound(add(p.pos,mul(u,28)))})).filter(v=>distance(v.q,o.pos)>8&&!contains(o.cast.shape,v.q));
    if(options.length){options.sort((a,b)=>distance(b.q,o.pos)-distance(a.q,o.pos));this.dash(p,options[0].u);return;}
   }
   if(risk&&this.canGuard(p)&&this.roll(100)<18){this.guard(p);return;}
  }
  // Recompute at finite cadence; pursuit uses visible positions, never raw player input.
  if(this.time+1e-6<this.aiNext)return;this.aiNext=this.time+.18+this.roll(5)*.015;
  let candidates=[];
  for(const s of p.moves){if(!this.canCast(p,s.key))continue;let m=this.D.moves[s.key],sh=shape(s.key,p.pos,o.pos,p.facing),pr=profile(s.key,p.side),score=-999;
   if(m.category==='status'){
    if(m.key==='transform')score=p.transformed||o.transformed?-99:contains(sh,o.pos)?55:-99;
    else if(m.key==='sketch')score=o.lastExecuted&&!['sketch','transform','struggle','teleport'].includes(o.lastExecuted)&&contains(sh,o.pos)?55:-99;
    else if(m.key==='teleport')score=-99;
    else if(m.key==='protect')score=o.cast&&contains(o.cast.shape,p.pos)&&o.cast.impactAt-this.time<.65?80:-30;
    else if(m.key==='splash')score=-50;
    else if(m.target==='user'&&m.stats.length&&m.stats.some(st=>(p.stages[st.stat]||0)<3))score=p.hp>p.maxHp*.45?13:0;
    else if(m.target!=='user'&&contains(sh,o.pos)&&distSafe(m,p,o))score=m.key==='thunder-wave'&&!o.status&&!o.types.some(t=>['electric','ground'].includes(t))?21:8;
   }else if(contains(sh,o.pos)&&distance(p.pos,o.pos)<=pr.range+3){
    let dm=damage(m,p,o,this.D,92);score=dm?10+dm/o.maxHp*65+dm/o.hp*12: -40;if(dm>=o.hp)score+=20;score-=pr.windup*6+pr.cooldown*1.8;if(m.effect?.ailmentChance&&!o.status)score+=4;
   }
   if(score>0)candidates.push({k:s.key,score:score+this.roll(8)});
  }
  candidates.sort((a,b)=>b.score-a.score);
  if(candidates.length){this.cast(p,candidates[0].k);this.aiDir=V(0,0);return;}
  // Bounded arena + active pursuit/dash closes distance instead of passive kiting.
  if(d>43&&this.canDash(p)&&this.roll(100)<35){this.dash(p,near);return;}
  if(d>21)this.aiDir=near;
  else {let sign=this.roll(2)?1:-1;this.aiDir=norm(V(-near.y*sign,near.x*sign));}
 }
 step(dt,input={}){
  if(this.result)return;if(!Number.isFinite(dt)||dt<=0||dt>.1001)throw Error('Invalid step');
  this.time+=dt;for(const f of this.p){if(f.lastDamage&&f.lastDamage.expires<this.time)f.lastDamage=null;if(!f.cast&&!f.moves.some(s=>s.pp>0)&&this.D.moves.struggle){f.moves=[{key:'struggle',pp:1,ready:this.time}];}}let p=this.p[0],o=this.p[1],vec=V(Number(input.dx)||0,Number(input.dy)||0);
  if(input.dash)this.dash(p,vec);else if(input.guard)this.guard(p);else if(input.attack!=null)this.cast(p,typeof input.attack==='number'?p.moves[input.attack]?.key:input.attack);
  this.updateMovement(p,vec,dt);this.aiDecision();this.updateMovement(o,this.aiDir,dt);
  let due=this.p.filter(q=>q.cast&&q.cast.impactAt<=this.time+1e-6);
  due.sort((a,b)=>a.cast.impactAt-b.cast.impactAt||this.D.moves[b.cast.key].priority-this.D.moves[a.cast.key].priority||effective(b,'speed')-effective(a,'speed')||a.side-b.side);
  for(let q of due)if(q.hp&&this.p[1-q.side].hp&&q.cast&&q.cast.impactAt<=this.time+1e-6)this.impact(q);
  for(const q of this.p)this.residual(q);this.resolveResult();
 }
 snapshot(){return cp({time:this.time,p:this.p,result:this.result,events:this.events,seed:this.seed});}
}
function distSafe(m,p,o){return m.key!=='thunder-wave'||!o.types.some(t=>['electric','ground'].includes(t));}
const api={Battle,ARENA,DT,LIMIT,DIR,direction,inside,bound,distance,profile,shape,contains,baseStats,effective,accuracy,effectiveness,power,damage};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ActionDojo=api;
})(typeof globalThis!=='undefined'?globalThis:this);
