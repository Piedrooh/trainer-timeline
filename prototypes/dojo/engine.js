/* PokéRanch Dojo isolated deterministic rules. Data fixture supplied explicitly.
   NO browser, account, storage, network, rendering or timers in this engine. */
(function(root){
'use strict';
const W=7,H=4,MAX_TURNS=24;
const statNames=['hp','attack','defense','special-attack','special-defense','speed'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const cp=x=>JSON.parse(JSON.stringify(x));
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const eq=(a,b)=>a.x===b.x&&a.y===b.y;
const inBounds=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<W&&p.y>=0&&p.y<H;
const cells=()=>Array.from({length:W*H},(_,i)=>({x:i%W,y:Math.floor(i/W)}));
function rng(seed){let state=(Number(seed)>>>0)||1;return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);}
function baseStats(s,nature=null){return Object.fromEntries(statNames.map((k,i)=>[k,k==='hp'?(s.id===292?1:Math.floor((2*s.base[i]+31)/2)+60):Math.floor((Math.floor((2*s.base[i]+31)/2)+5)*(nature?.[k]||1))]));}
function multiplier(s){return s>=0?(2+s)/2:2/(2-s);}
function effective(p,k,crit=false,defensive=false){let s=p.stages[k]||0;if(crit)s=defensive?Math.min(0,s):Math.max(0,s);let val=Math.max(1,Math.floor(p.stats[k]*multiplier(s)));if(k==='speed'&&p.status==='paralysis')val=Math.max(1,Math.floor(val/2));return val;}
function accuracy(move,a,b){if(move.accuracy==null)return 100;let s=clamp((a.stages.accuracy||0)-(b.stages.evasion||0),-6,6);return clamp(move.accuracy*(s>=0?(3+s)/3:3/(3-s)),0,100);}
function effectiveness(type,types,d){return types.reduce((v,t)=>v*(d.typechart[type]?.[t]??1),1);}
function variablePower(move,a,b){if(move.key==='flail'){let r=Math.floor(48*a.hp/a.maxHp);return r<=1?200:r<=4?150:r<=9?100:r<=16?80:r<=32?40:20;}if(move.key==='grass-knot'){let w=b.weight;return w<100?20:w<250?40:w<500?60:w<1000?80:w<2000?100:120;}return move.power||0;}
function damage(move,a,b,d,roll=100,crit=false,guard=false){
 const P=variablePower(move,a,b),type=effectiveness(move.type,b.types,d);
 if(move.category==='status'||!P||type===0)return 0;
 const phy=move.category==='physical',A=effective(a,phy?'attack':'special-attack',crit),D=effective(b,phy?'defense':'special-defense',crit,true);
 let v=Math.floor(Math.floor((22*P*A)/D)/50)+2;
 if(crit)v=Math.floor(v*1.5);
 v=Math.floor(v*roll/100);if(a.types.includes(move.type))v=Math.floor(v*1.5);v=Math.floor(v*type);
 if(phy&&a.status==='burn')v=Math.floor(v*.5);if(guard)v=Math.floor(v*.5);
 return Math.max(1,v);
}
// Arena-specific geometry is deliberately not part of the canonical move data.
const zones=new Set(['dragon-claw','quick-attack','nuzzle','tackle','bite','poison-jab','waterfall','flail']);
const cross=new Set(['rock-tomb','hydro-pump','icy-wind']);
function geometry(m){
 if(m.target==='user')return{kind:'self',range:0};
 if(m.key==='earthquake')return{kind:'all',range:99,recovery:true};
 if(zones.has(m.key))return{kind:'tile',range:3};
 if(cross.has(m.key))return{kind:'cross',range:6};
 return{kind:'tracking',range:6};
}
// Timing is an arena-local skill test. Actual legal geometry still governs impact.
function timingProfile(a){
 if(a.kind!=='move')return {windup:760,window:180};
 if(a.key==='quick-attack')return {windup:560,window:120};
 if(a.key==='dragon-claw'||a.key==='bite'||a.key==='tackle')return {windup:760,window:150};
 if(a.key==='earthquake')return {windup:1080,window:145};
 if(a.key==='hydro-pump'||a.key==='rock-tomb')return {windup:970,window:140};
 if(a.geometry==='tracking')return {windup:850,window:160};
 return {windup:720,window:170};
}
function judgeTiming(elapsed,profile){return !Number.isFinite(elapsed)||elapsed>profile.windup?'late':elapsed<profile.windup-profile.window?'early':'perfect';}
function cooldown(m){if(m.key==='protect')return 2;if(m.category==='status')return m.key==='splash'?0:1;if(m.key==='flail')return 0;if(m.key==='grass-knot')return 1;return m.power>=100?2:m.power>=80?1:0;}
function construct(data,key,loadout,side){
 const s=data.species[key];if(!s)throw Error('Espécie inválida');
 const ids=Array.from(new Set(loadout||s.defaultMoves));
 if(!ids.length||ids.length>4||ids.some(k=>!s.learnset.find(m=>m.id===k)||!data.moves[k]))throw Error('Repertório inválido');
 const stats=baseStats(s);
 return {key,side,name:s.name,types:s.types.slice(),weight:s.weight,bst:s.bst,stats,maxHp:stats.hp,hp:stats.hp,stages:Object.fromEntries([...statNames.slice(1),'accuracy','evasion'].map(k=>[k,0])),position:side===0?{x:2,y:2}:{x:4,y:1},moves:ids.map(k=>({key:k,pp:data.moves[k].pp,ready:1})),status:'',confusion:0,raised:false,flinch:false,acted:false,guard:false,protect:false,defenses:3,defenseReady:1,recoverTurn:0,last:''};
}
class Battle{
 constructor(data,options={}){
  this.data=data;this.seed=(Number(options.seed)>>>0)||1;this.random=rng(this.seed);this.turn=1;this.events=[];this.result=null;this.history=[];
  this.p=[construct(data,options.player||'minun',options.playerMoves,0),construct(data,options.enemy||'garchomp',options.enemyMoves,1)];
  this.options={player:this.p[0].key,enemy:this.p[1].key,playerMoves:this.p[0].moves.map(m=>m.key),enemyMoves:this.p[1].moves.map(m=>m.key),seed:this.seed};
  this.intent=this.chooseAI();
 }
 roll(n){return Math.floor(this.random()*n);}
 getMove(key){return this.data.moves[key];}
 slot(p,k){return p.moves.find(m=>m.key===k);}
 isDefense(a){return a.kind==='guard'||a.kind==='step'||a.kind==='move'&&a.key==='protect';}
 defenseAvailable(p){return p.hp>0&&p.defenses>0&&this.turn>=p.defenseReady;}
 adjacent(p,o){return [{x:p.position.x+1,y:p.position.y},{x:p.position.x-1,y:p.position.y},{x:p.position.x,y:p.position.y+1},{x:p.position.x,y:p.position.y-1}].filter(x=>inBounds(x)&&!eq(x,o.position));}
 possibleMoves(p,o){
  if(p.recoverTurn===this.turn)return [];
  return p.moves.map(s=>{const m=this.getMove(s.key),g=geometry(m);let reason='';if(s.pp<=0)reason='Sem PP';else if(s.ready>this.turn)reason='Recarga '+(s.ready-this.turn);else if(m.key==='protect'&&!this.defenseAvailable(p))reason='Defesa em recarga';else if(g.range<99&&g.kind!=='self'&&dist(p.position,o.position)>g.range)reason='Fora de alcance';return {key:s.key,available:!reason,reason};});
 }
 legal(p,o){if(p.recoverTurn===this.turn)return[{kind:'recovery'}];const result=this.possibleMoves(p,o).filter(s=>s.available).map(s=>({kind:'move',key:s.key}));if(this.defenseAvailable(p)){result.push({kind:'guard'});for(const c of this.adjacent(p,o))result.push({kind:'step',to:c});}result.push({kind:'wait'});return result;}
 commit(p,o,a){
  if(a.kind==='step')return {...a,to:{...a.to},from:{...p.position},priority:3,cells:[],earlyMs:p.side===1?this.roll(360):undefined};
  if(a.kind==='move'){const m=this.getMove(a.key),g=geometry(m);let targets=[];
   if(g.kind==='all')targets=cells();
   else if(g.kind==='tile')targets=[{...o.position}];
   else if(g.kind==='cross')targets=cells().filter(c=>dist(c,o.position)<=1);
   else if(g.kind==='tracking')targets=[{...o.position}];
   return {...a,kind:'move',geometry:g.kind,from:{...p.position},origin:{...o.position},cells:targets,range:g.range,recovery:!!g.recovery,priority:m.priority};
  }
  return {...a,priority:a.kind==='guard'?3:-99,cells:[],from:{...p.position}};
 }
 valid(a,p,o){return this.legal(p,o).some(l=>l.kind===a.kind&&(l.kind!=='move'||l.key===a.key)&&(l.kind!=='step'||eq(l.to,a.to||{})));}
 expected(m,a,b){return (damage(m,a,b,this.data,85,false)+damage(m,a,b,this.data,100,false))/2*accuracy(m,a,b)/100;}
 chooseAI(){
  const p=this.p[1],o=this.p[0],actions=this.legal(p,o);
  let best=null,bscore=-Infinity;
  let bestPlayer=0;
  for(const s of this.possibleMoves(o,p))if(s.available)bestPlayer=Math.max(bestPlayer,this.expected(this.getMove(s.key),o,p));
  for(const a of actions){let score=0;
   if(a.kind==='recovery')score=1000;
   else if(a.kind==='wait')score=-20;
   else if(a.kind==='guard')score=bestPlayer>=p.hp&&p.hp<p.maxHp*.65?17:3;
   else if(a.kind==='step'){let delta=dist(p.position,o.position)-dist(a.to,o.position);let reach=p.moves.some(s=>this.possibleMoves(p,o).find(x=>x.key===s.key)?.available&&this.getMove(s.key).category!=='status');score=(reach?-1:15)+delta*5;
    if(o.last&&this.data.moves[o.last]&&['tile','cross'].includes(geometry(this.getMove(o.last)).kind)&&bestPlayer>=p.hp*.7)score+=15;}
   else if(a.kind==='move'){
    let m=this.getMove(a.key),g=geometry(m);
    if(m.category!=='status'){let dm=this.expected(m,p,o);score=dm/Math.max(1,o.maxHp)*100+dm/Math.max(1,o.hp)*10;
     if(dm>=o.hp)score+=24;if(m.stats.length)score+=5;if(m.effect?.ailmentChance&&!o.status)score+=5;
     if(g.recovery)score-=9;if(o.last==='protect'&&g.recovery)score-=8;if(dm===0)score=-35;}
    else if(m.key==='protect')score=bestPlayer>=p.hp&&p.hp<p.maxHp*.72?35:6;
    else if(m.key==='splash')score=-10;
    else if(m.key==='thunder-wave')score=!o.status&&!o.types.includes('ground')&&!o.types.includes('electric')?25:-28;
    else{let up=m.stats.reduce((n,s)=>n+Math.abs(s.change),0);score=m.target==='user'?((m.stats.some(s=>(p.stages[s.stat]||0)<3)?18+up*5:1)):((m.stats.some(s=>(o.stages[s.stat]||0)>-4)?20+up*5:1));if(p.hp<.4*p.maxHp)score-=10;}
   }
   score+=this.roll(8);if(score>bscore){bscore=score;best=a;}
  }
  return this.commit(p,o,best||{kind:'wait'});
 }
 log(kind,p,msg,extra={}){this.events.push({kind,side:p?.side??null,msg,...extra,hp:this.p.map(x=>x.hp)});}
 harm(p,d){let amount=Math.min(p.hp,Math.max(0,d));p.hp-=amount;return amount;}
 shift(p,k,n){let s=p.stages[k]||0;p.stages[k]=clamp(s+n,-6,6);let d=p.stages[k]-s;if(d>0)p.raised=true;return d;}
 inflict(p,status){if(!p.hp)return false;
  if(status==='confusion'){if(p.confusion)return false;p.confusion=1+this.roll(4);this.log('status',p,p.name+' ficou confuso!');return true;}
  if(p.status||status==='paralysis'&&p.types.includes('electric')||status==='burn'&&p.types.includes('fire')||status==='poison'&&p.types.some(t=>['steel','poison'].includes(t)))return false;
  p.status=status;this.log('status',p,p.name+' ficou '+({paralysis:'paralisado',burn:'queimado',poison:'envenenado'}[status]||status)+'!');return true;
 }
 hinder(p){if(p.flinch){this.log('status',p,p.name+' hesitou e perdeu a ação.');return true;}
  if(p.status==='paralysis'&&this.roll(100)<25){this.log('status',p,p.name+' não conseguiu agir (paralisia).');return true;}
  if(p.confusion>0){p.confusion--;if(this.roll(3)===0){const d=Math.max(1,Math.floor((22*40*effective(p,'attack')/effective(p,'defense'))/50)+2);this.harm(p,d);this.log('damage',p,p.name+' se feriu por confusão.',{target:p.side,amount:d});return true;}if(!p.confusion)this.log('status',p,p.name+' recuperou o foco.');}
  return false;
 }
 hitArea(a,p,o){if(a.geometry==='self')return true;if(a.geometry==='all')return true;if(a.geometry==='tracking')return dist(p.position,o.position)<=a.range;return a.cells.some(c=>eq(c,o.position))&&dist(a.from,a.origin)<=a.range;}
 act(a,p,o){
  if(!p.hp||!o.hp)return;p.acted=true;
  if(a.kind==='recovery'){this.log('recovery',p,p.name+' recupera o fôlego.');return;}
  if(a.kind==='wait'){p.defenses=Math.min(3,p.defenses+1);this.log('wait',p,p.name+' espera a abertura.');return;}
  if(this.hinder(p))return;
  if(this.isDefense(a)){if(!this.defenseAvailable(p)){this.log('fail',p,'Defesa indisponível.');return;}p.defenses--;p.defenseReady=this.turn+2;}
  else p.defenses=Math.min(3,p.defenses+1);
  if(a.kind==='guard'){p.guard=true;this.log('guard',p,p.name+' entrou em guarda (50% de dano).');return;}
  if(a.kind==='step'){if(a.timing!=='perfect'){this.log('fail',p,p.name+' errou o tempo da esquiva ('+(a.timing==='early'?'cedo demais':'tarde demais')+').',{timing:a.timing});return;}if(!inBounds(a.to)||dist(a.to,p.position)!==1||eq(a.to,o.position)){this.log('fail',p,'Passo bloqueado pelo rival.');return;}let from={...p.position};p.position={...a.to};this.log('step',p,p.name+' acertou a janela e mudou de célula.',{from,to:{...p.position},timing:'perfect'});return;}
  const m=this.getMove(a.key),s=this.slot(p,a.key);if(!s||s.pp<=0||s.ready>this.turn){this.log('fail',p,'Golpe indisponível.');return;}
  s.pp--;s.ready=this.turn+cooldown(m)+1;p.last=m.key;if(a.recovery)p.recoverTurn=this.turn+1;
  if(m.key==='protect'){p.protect=true;this.log('guard',p,p.name+' usou Protect!',{move:m.key});return;}
  if(m.key==='splash'){this.log('attack',p,p.name+' usou Splash. Nada aconteceu.',{move:m.key,result:'none'});return;}
  if(m.target==='user'){for(const st of m.stats)this.shift(p,st.stat,st.change);this.log('buff',p,p.name+' usou '+m.name+'. '+m.stats.map(s=>s.stat+' '+(s.change>0?'+':'')+s.change).join(', '),{move:m.key});return;}
  if(!this.hitArea(a,p,o)){this.log('attack',p,p.name+' usou '+m.name+'; '+o.name+' saiu da área.',{target:o.side,move:m.key,result:'evade',cells:a.cells});return;}
  if(o.protect){this.log('attack',p,p.name+' usou '+m.name+'; Protect bloqueou o golpe.',{target:o.side,move:m.key,result:'protect',cells:a.cells});return;}
  if(m.category!=='status'&&effectiveness(m.type,o.types,this.data)===0||m.key==='thunder-wave'&&o.types.some(t=>['electric','ground'].includes(t))){
   this.log('attack',p,p.name+' usou '+m.name+'; não surtiu efeito.',{target:o.side,move:m.key,result:'immune',cells:a.cells});return;}
  if(m.accuracy!==null&&this.roll(100)>=accuracy(m,p,o)){this.log('attack',p,p.name+' usou '+m.name+' e errou.',{target:o.side,move:m.key,result:'miss',cells:a.cells});return;}
  if(m.category==='status'){
   for(const st of m.stats)this.shift(o,st.stat,st.change);
   this.log('attack',p,p.name+' usou '+m.name+'!',{target:o.side,move:m.key,result:'status',cells:a.cells});
   if(m.key==='thunder-wave')this.inflict(o,'paralysis');
   return;
  }
  let crit=this.roll(24)===0,roll=85+this.roll(16),d=damage(m,p,o,this.data,roll,crit,o.guard),actual=this.harm(o,d),e=effectiveness(m.type,o.types,this.data);
  this.log('attack',p,p.name+' usou '+m.name+': '+actual+' HP'+(e>1?' • super eficaz':e<1?' • resistido':'')+(crit?' • crítico':'')+(o.guard?' • guarda':'')+'.',{target:o.side,move:m.key,result:'hit',amount:actual,damage:d,crit,roll,effectiveness:e,cells:a.cells});
  if(!o.hp)return;
  // Curated supported effects only, with canonical metadata and explicitly verified exceptions.
  for(const st of m.stats){const chance=m.key==='chilling-water'?100:m.effect?.statChance||0;if(chance&&this.roll(100)<chance){this.shift(o,st.stat,st.change);this.log('status',o,o.name+': '+st.stat+' '+st.change+'.');}}
  if(m.key==='alluring-voice'&&o.raised)this.inflict(o,'confusion');
  if(m.effect?.ailmentChance&&['paralysis','burn','poison','confusion'].includes(m.effect.ailment)&&this.roll(100)<m.effect.ailmentChance)this.inflict(o,m.effect.ailment);
  if(m.effect?.flinch&&!o.acted&&this.roll(100)<m.effect.flinch){o.flinch=true;this.log('status',o,o.name+' hesitou!');}
 }
 residual(p){if(!p.hp)return;if(p.status==='burn'||p.status==='poison'){const n=Math.max(1,Math.floor(p.maxHp/(p.status==='burn'?16:8))),a=this.harm(p,n);this.log('damage',p,p.name+' perdeu '+a+' HP por '+(p.status==='burn'?'queimadura.':'veneno.'),{target:p.side,amount:a});}}
 resolve(choice){
  if(this.result)throw Error('Luta encerrada');const [p,o]=this.p;if(!this.valid(choice,p,o))throw Error('Ação indisponível');
  const mine=this.commit(p,o,choice),intent=cp(this.intent);
  if(mine.kind==='step')mine.timing=judgeTiming(choice.timingMs,timingProfile(intent));
  if(intent.kind==='step'){const timing=timingProfile(mine);intent.timing=judgeTiming(timing.windup-intent.earlyMs,timing);}
  this.events=[];for(const q of this.p){q.guard=false;q.protect=false;q.raised=false;q.flinch=false;q.acted=false;}
  let order=[[mine,p,o],[intent,o,p]];
  let p0=mine.priority,p1=intent.priority,s0=effective(p,'speed'),s1=effective(o,'speed');
  if(p1>p0||p1===p0&&(s1>s0||s1===s0&&this.roll(2)===1))order.reverse();
  for(const [a,q,r] of order)this.act(a,q,r);
  // Residual affects each combatant before any result; simultaneous KO is a draw.
  for(const q of this.p)this.residual(q);
  if(!p.hp&&!o.hp)this.result={winner:null,reason:'Nocaute duplo'};
  else if(!o.hp)this.result={winner:0,reason:'Nocaute'};
  else if(!p.hp)this.result={winner:1,reason:'Nocaute'};
  else if(this.turn>=MAX_TURNS){let a=p.hp/p.maxHp,b=o.hp/o.maxHp;this.result={winner:a===b?null:a>b?0:1,reason:'Limite de rodadas • percentual de HP'};}
  let out={turn:this.turn,player:cp(mine),enemy:cp(intent),events:cp(this.events),hp:[p.hp,o.hp],result:cp(this.result)};
  this.history.push(out);
  if(!this.result){this.turn++;this.intent=this.chooseAI();}
  return out;
 }
 snapshot(){return cp({turn:this.turn,intent:this.intent,p:this.p,result:this.result,history:this.history});}
}
const api={Battle,W,H,MAX_TURNS,baseStats,accuracy,effectiveness,damage,variablePower,geometry,cooldown,effective,dist,inBounds,cells,timingProfile,judgeTiming};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DojoEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
