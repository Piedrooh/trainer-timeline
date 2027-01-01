/* Treino de ação do Dojo: as regras da luta, sem tela e sem relógio próprio (passo fixo, DT).
   Dano igual ao dos jogos: atributos no nível 50, poder do golpe, mesmo tipo x1,5, tabela de tipos inteira, acerto crítico x1,5 (dojo/data.json). Tempos, alcances e a vida esticada são deste jogo, não da série.
   O jogador é p[0] e o rival é p[1]. Quem desenha lê b.events. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),cp=x=>JSON.parse(JSON.stringify(x));
const ARENA={cx:360,cy:232,rx:100,ry:70},DT=1/60,LIMIT=90;   /* em pixels do mapa do Dojo: a pedra e um pouco da terra em volta */
const STATS=['hp','attack','defense','special-attack','special-defense','speed'];
const V=(x,y)=>({x,y}),sub=(a,b)=>V(a.x-b.x,a.y-b.y),add=(a,b)=>V(a.x+b.x,a.y+b.y),mul=(a,s)=>V(a.x*s,a.y*s),dot=(a,b)=>a.x*b.x+a.y*b.y,length=a=>Math.hypot(a.x,a.y),distance=(a,b)=>length(sub(a,b)),norm=a=>length(a)>1e-9?mul(a,1/length(a)):V(0,0);
const DIR=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];
const direction=a=>length(a)>0?[2,1,0,7,6,5,4,3][Math.round(Math.atan2(a.y,a.x)/Math.PI*4+8)%8]:0;
function rng(seed){let state=(Number(seed)>>>0)||1;return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);}

/* ---- Natures: as 25, cada uma do seu jeito ----
   O atributo que sobe dá o estilo (as mesmas famílias dos golpes do rancho) e o que desce dá o ponto fraco. As cinco neutras têm jeito próprio.
   perto: distância que ele procura; pausa: respiro depois de atacar; gap: espera entre golpes com aviso; seq: até quantos golpes seguidos;
   esq: chance de esquivar do seu golpe; esp: gosto pelos golpes com aviso; aviso: tempo do aviso; anda: velocidade; foge: recua depois de bater;
   contra: devolve depois de apanhar; fim: aperta o ritmo quando a vida cai; finta: começa o aviso e cancela; tonto: quanto dura a brecha */
const UP={attack:{perto:19,pausa:.62,seq:3,esp:.75,esq:.16},defense:{perto:34,pausa:1.05,contra:.6,esq:.34,gap:3.6},speed:{perto:30,pausa:.55,seq:2,anda:1.14,foge:.7,esq:.3,aviso:.93},
 'special-attack':{perto:46,pausa:.5,gap:1.7,esp:2,seq:3,foge:.3,esq:.28},'special-defense':{perto:30,pausa:.75,fim:.65,esq:.3,gap:2.6,seq:3}};
const DOWN={attack:{seq:-1,esp:.25},defense:{contra:-.25,esq:-.08,pausa:-.08},'special-attack':{esp:-.35,gap:.5},'special-defense':{tonto:.35},speed:{anda:-.12,aviso:.12}};
const NEUTRAL={Hardy:{perto:22,pausa:.7,seq:3},Docile:{perto:32,pausa:.8,contra:.4},Serious:{perto:28,pausa:.72,ritmo:1,gap:2.6},Bashful:{perto:46,pausa:.65,foge:.5,seq:3,gap:2.5},Quirky:{perto:28,pausa:.55,finta:.28,sorte:1,gap:2.3}};
const NAT={Lonely:'attack defense',Brave:'attack speed',Adamant:'attack special-attack',Naughty:'attack special-defense',Bold:'defense attack',Relaxed:'defense speed',Impish:'defense special-attack',Lax:'defense special-defense',
 Timid:'speed attack',Hasty:'speed defense',Jolly:'speed special-attack',Naive:'speed special-defense',Modest:'special-attack attack',Mild:'special-attack defense',Quiet:'special-attack speed',Rash:'special-attack special-defense',
 Calm:'special-defense attack',Gentle:'special-defense defense',Sassy:'special-defense speed',Careful:'special-defense special-attack',Hardy:'',Docile:'',Serious:'',Bashful:'',Quirky:''};
const BASE={perto:28,pausa:.85,gap:2.9,seq:2,esq:.22,esp:1,aviso:1,anda:1,foge:.15,contra:.15,fim:0,finta:0,tonto:0,ritmo:0,sorte:0};
function temper(nature){const n=Object.prototype.hasOwnProperty.call(NAT,nature)?nature:'Hardy',r={...BASE,...(NEUTRAL[n]||{})};if(NAT[n]){const [u,d]=NAT[n].split(' ');Object.assign(r,UP[u]);for(const k in DOWN[d])r[k]+=DOWN[d][k];}
 r.seq=clamp(r.seq,1,3);r.gap=Math.max(1.6,r.gap);r.esq=Math.max(.05,r.esq);r.contra=Math.max(0,r.contra);return r;}
function natureMult(nature,k){const v=Object.prototype.hasOwnProperty.call(NAT,nature)?NAT[nature]:'';if(!v)return 1;const [u,d]=v.split(' ');return k===u?1.1:k===d?.9:1;}

/* Conta dos jogos (Bruno, 01/01: "Tem que ser balanceado com os jogos"): todos no nível 50, com os atributos oficiais, IV 31 e a Nature valendo 10%.
   Ninguém é aproximado: quem é forte nos jogos é forte aqui. VIDA só estica a luta, igual para os dois. Shedinja teria 1 de vida, e sem o Wonder Guard não lutaria */
const VIDA=4;
function baseStats(s,nature){return Object.fromEntries(STATS.map((k,i)=>{const n=Math.floor((2*(s.id===292&&!i?45:s.base[i])+31)/2);return [k,i?Math.floor((n+5)*natureMult(nature,k)+1e-9):n+60];}));}
const stageMult=s=>s>=0?(2+s)/2:2/(2-s);
function effective(p,k,crit=false,defensive=false){let n=p.stages[k]||0;if(crit)n=defensive?Math.min(0,n):Math.max(0,n);return Math.max(1,Math.floor(p.stats[k]*stageMult(n)));}
function accuracy(m,a,b){if(m.accuracy==null)return 100;const s=clamp((a.stages.accuracy||0)-(b.stages.evasion||0),-6,6);return clamp(m.accuracy*(s>=0?(3+s)/3:3/(3-s)),0,100);}
function effectiveness(type,types,D){return types.reduce((v,t)=>v*(D.typechart[type]?.[t]??1),1);}
function power(m,a,b){if(m.key==='flail'){const r=Math.floor(48*a.hp/a.maxHp);return r<=1?200:r<=4?150:r<=9?100:r<=16?80:r<=32?40:20;}if(m.key==='grass-knot'){const w=b.weight;return w<100?20:w<250?40:w<500?60:w<1000?80:w<2000?100:120;}return m.power||0;}
function raw(P,A,B){return Math.floor(Math.floor(22*P*A/B)/50)+2;}
function damage(m,a,b,D,roll=100,crit=false){
 if(m.key==='counter'||m.key==='mirror-coat'){const h=a.lastDamage,e=effectiveness(m.type,b.types,D);return h&&h.category===(m.key==='counter'?'physical':'special')&&e!==0?Math.max(1,Math.floor(h.amount*2)):0;}
 const P=power(m,a,b),e=effectiveness(m.type,b.types,D);if(m.category==='status'||!P||e===0)return 0;
 const phy=m.category==='physical';let d=raw(P,effective(a,phy?'attack':'special-attack',crit),effective(b,phy?'defense':'special-defense',crit,true));
 if(crit)d=Math.floor(d*1.5);d=Math.floor(d*roll/100);if(a.types.includes(m.type))d=Math.ceil(d*1.5-.5);d=Math.floor(d*e);if(phy&&a.status==='burn')d=Math.floor(d*.5);return Math.max(1,d);}
/* golpe rápido: sem tipo, usa o melhor ataque de quem bate. A sequência de três vale um Tackle (poder 40); o terceiro leva metade e empurra */
const PESO=[1,1.8];   /* [você, rival]: um número só. O rival avisa cada golpe e bate menos vezes, então cada acerto dele pesa mais; a proporção entre golpes, tipos e espécies fica a dos jogos */
const SOCO={poder:40,parte:[.25,.25,.5],bate:[.10,.10,.17],dura:[.29,.29,.52],alcance:31,elo:.38};
function socoDamage(n,a,b,roll=100){const pa=effective(a,'attack')/effective(b,'defense'),pe=effective(a,'special-attack')/effective(b,'special-defense'),phy=pa>=pe;let d=raw(SOCO.poder,phy?pa:pe,1)*SOCO.parte[n];if(phy&&a.status==='burn')d*=.5;return Math.max(1,Math.round(d*roll/100));}

/* golpes com nome: forma, alcance, meia largura (ou graus), preparo, volta, recarga (segundos) */
const PROFILES={
 'quick-attack':['cone',44,50,.58,.28,1.35],tackle:['cone',36,58,.73,.42,1.50],bite:['cone',36,60,.82,.46,1.75],'dragon-claw':['cone',44,51,.97,.56,2.45],'poison-jab':['cone',40,45,.94,.52,2.35],
 waterfall:['cone',46,52,1.01,.60,2.65],nuzzle:['cone',34,62,.78,.45,1.80],flail:['cone',36,65,.85,.40,1.50],earthquake:['burst',60,0,1.42,1.05,5.65],'alluring-voice':['cone',74,37,1.08,.65,3.15],
 'rock-tomb':['circle',96,19,1.16,.62,3.30],thunderbolt:['circle',104,15,1.02,.55,2.95],'hydro-pump':['line',132,11,1.32,.80,4.75],flamethrower:['line',108,10,1.02,.54,3.0],'water-pulse':['circle',100,16,.93,.50,2.35],
 'mud-slap':['line',72,9,.83,.44,1.75],'grass-knot':['circle',88,15,.97,.52,2.45],'thunder-wave':['line',90,10,.97,.44,3.25],charm:['circle',82,16,.90,.42,2.45],'chilling-water':['line',94,12,.94,.50,2.10],
 'icy-wind':['cone',82,33,.99,.52,2.45],protect:['self',0,0,.10,.23,4.60],'nasty-plot':['self',0,0,.60,.52,4.35],'swords-dance':['self',0,0,.60,.52,4.35],'dragon-dance':['self',0,0,.62,.52,4.65],splash:['self',0,0,.45,.28,1.25],
 round:['cone',74,37,.96,.54,2.50],'tera-blast':['line',104,11,1.05,.60,3.05],electroweb:['circle',86,19,.98,.52,2.55],'struggle-bug':['cone',70,46,.95,.50,2.30],'hidden-power':['circle',86,15,.95,.48,2.40],
 counter:['circle',88,19,.94,.50,2.45],'mirror-coat':['circle',88,19,.98,.50,2.45],transform:['cone',96,60,.95,.60,3.50],sketch:['cone',84,48,.85,.50,3.20],teleport:['self',0,0,.66,.44,2.70],
 'cosmic-power':['self',0,0,.60,.52,4.35],'shadow-ball':['line',104,11,1.03,.55,2.95],psychic:['circle',100,16,1.08,.58,3.10],'air-slash':['line',98,13,.97,.54,2.65],'dark-pulse':['cone',80,40,1.03,.55,2.95],
 'bug-bite':['cone',36,56,.76,.43,1.60],'fairy-wind':['cone',76,39,.88,.48,2.10],'poison-sting':['line',76,8,.75,.42,1.55],peck:['cone',36,55,.73,.42,1.50],astonish:['cone',40,57,.78,.45,1.65],struggle:['cone',36,58,.82,.48,1.70]};
/* você solta rápido; o rival avisa por tempo bastante para você ver e esquivar */
function profile(key,side=0,aviso=1){const a=PROFILES[key];if(!a)throw Error('Unsupported move '+key);const eu=side===0,self=a[0]==='self';
 return {kind:a[0],range:a[1],width:a[2],windup:+(self?Math.max(.1,a[3]*.6):eu?clamp(a[3]*.42,.28,.55):clamp((a[3]*.55+.34)*aviso,.74,1.3)).toFixed(3),recovery:+(a[4]*(eu?.42:.8)).toFixed(3),cooldown:+(eu?a[5]*1.6+1.8:a[5]*1.5+1.4).toFixed(2)};}
function inside(p){return ((p.x-ARENA.cx)/ARENA.rx)**2+((p.y-ARENA.cy)/ARENA.ry)**2<=1+1e-8;}
function bound(p){const x=(p.x-ARENA.cx)/ARENA.rx,y=(p.y-ARENA.cy)/ARENA.ry,n=Math.hypot(x,y);return n>1?V(ARENA.cx+(x/n)*ARENA.rx,ARENA.cy+(y/n)*ARENA.ry):V(p.x,p.y);}
function shape(key,from,target,facing=0){const m=profile(key);let u=norm(sub(target,from));if(length(u)<.01)u=norm(V(...DIR[facing]));const l=Math.min(distance(from,target),m.range);
 return {kind:m.kind,from:cp(from),aim:u,center:m.kind==='circle'?add(from,mul(u,l)):cp(from),range:m.range,width:m.width,angle:m.width*Math.PI/180};}
function contains(s,pos,r=4){if(s.kind==='self')return false;if(s.kind==='burst')return distance(s.from,pos)<=s.range+r;if(s.kind==='circle')return distance(s.center,pos)<=s.width+r;
 const v=sub(pos,s.from),d=length(v),ahead=dot(v,s.aim);if(s.kind==='line')return ahead>=-r&&ahead<=s.range+r&&Math.abs(v.x*s.aim.y-v.y*s.aim.x)<=s.width+r;
 return d<=s.range+r&&(d<=r+2||ahead>=0&&ahead/Math.max(d,.001)>=Math.cos(s.angle));}

function fighter(D,key,moves,side,nature){const s=D.species[key];if(!s)throw Error('Espécie inválida');const list=[...new Set(moves||s.defaultMoves)];
 if(!list.length||list.length>4||list.some(k=>!s.learnset.some(x=>x.id===k)||!D.moves[k]||!PROFILES[k]))throw Error('Repertório inválido');
 const stats=baseStats(s,nature),hp=Math.round(stats.hp*VIDA);
 return {side,key,name:s.name,nature:nature||'',types:s.types.slice(),bst:s.bst,weight:s.weight,stats,hp,maxHp:hp,stages:Object.fromEntries([...STATS.slice(1),'accuracy','evasion'].map(k=>[k,0])),
  pos:side===0?V(ARENA.cx-42,ARENA.cy+6):V(ARENA.cx+42,ARENA.cy-4),facing:side===0?2:6,moving:false,moves:list.map(key=>({key,ready:0})),cast:null,soco:null,elo:0,eloAte:0,dash:null,dashReady:0,dashAt:-9,dashFrom:null,invul:0,
  protectUntil:0,lockUntil:0,stunUntil:0,dizzyUntil:0,push:null,status:'',statusEnd:0,statusNext:0,boostedAt:-999,hurtAt:-9,strikeAt:-9,buf:null,hits:0};}
class Battle{
 constructor(D,o={}){
  this.D=D;this.seed=(Number(o.seed)>>>0)||1;this.random=rng(this.seed);this.time=0;this.result=null;this.events=[];this.serial=0;this.aiEnabled=o.ai!==false;
  /* espaço entre os dois corpos: quem é grande não fica por cima do outro, e alcança um pouco mais longe */
  this.perto=clamp((Number(o.corpos?.[0])||6.5)+(Number(o.corpos?.[1])||6.5),13,28);
  this.p=[fighter(D,o.player,o.playerMoves,0,o.playerNature),fighter(D,o.enemy,o.enemyMoves,1,o.enemyNature)];
  this.n=temper(o.enemyNature);if(o.rival){this.n.esq=Math.min(.55,this.n.esq+.1);this.n.pausa*=.88;}   /* quem já é rival conhece o seu jeito */
  this.ai={next:.5,dir:V(0,0),rest:.9,special:1.6+this.random()*1.2,seen:0,combo:0,turn:this.random()<.5?1:-1,fuga:0,contra:0};
 }
 roll(n){return Math.floor(this.random()*n);}
 slot(p,k){return p.moves.find(s=>s.key===k);}
 log(kind,p,extra={}){const e={id:++this.serial,t:this.time,kind,side:p?p.side:null,...extra};this.events.push(e);return e;}
 moveSpeed(p){return clamp(58+(effective(p,'speed')-60)*.22,50,92)*(p.status==='paralysis'?.5:1)*(p.side===1?.8*this.n.anda*(distance(this.p[0].pos,this.p[1].pos)>84?1.25:1):1);   /* quem só foge é alcançado */}
 stopped(p){return p.stunUntil>this.time||p.dizzyUntil>this.time;}
 available(p){return p.hp>0&&!this.result&&!p.cast&&!p.dash&&!p.soco&&p.lockUntil<=this.time&&!this.stopped(p);}
 canCast(p,key){const s=this.slot(p,key);return !!s&&s.ready<=this.time&&(this.available(p)||!!p.soco&&p.soco.done&&!p.cast&&!this.stopped(p));}
 canSoco(p){return this.available(p);}
 canDash(p){return p.hp>0&&!this.result&&p.dashReady<=this.time&&!p.dash&&!this.stopped(p);}
 shift(p,k,n){const s=p.stages[k]||0;p.stages[k]=clamp(s+n,-6,6);const d=p.stages[k]-s;if(d>0)p.boostedAt=this.time;return d;}
 stun(p,t){p.stunUntil=Math.max(p.stunUntil,this.time+t);p.soco=null;if(p.cast){const q=this.slot(p,p.cast.key);if(q)q.ready=Math.min(q.ready,this.time+1.2);}p.cast=null;   /* preparo interrompido não gasta a recarga inteira */
  p.moving=false;}
 inflict(p,status){if(!p.hp)return false;if(status==='confusion'){this.stun(p,.7);this.log('status',p,{status});return true;}
  if(p.status||status==='paralysis'&&p.types.includes('electric')||status==='burn'&&p.types.includes('fire')||status==='poison'&&p.types.some(t=>['steel','poison'].includes(t)))return false;
  p.status=status;p.statusEnd=this.time+8;p.statusNext=this.time+2;this.log('status',p,{status});return true;}
 /* ---- ações ---- */
 punch(p){if(!this.canSoco(p))return false;const o=this.p[1-p.side],n=p.eloAte>=this.time?p.elo:0,k=clamp(1.18-(effective(p,'speed')-50)*.0022,.88,1.18),tell=p.side===1&&n===0?.3:0;
  p.facing=direction(sub(o.pos,p.pos));p.soco={n,start:this.time,hitAt:this.time+tell+SOCO.bate[n]*k,endAt:this.time+tell+SOCO.dura[n]*k,done:false,tell};p.moving=false;this.log('swing',p,{n,tell});return true;}
 cast(p,key){if(!this.canCast(p,key))return false;const o=this.p[1-p.side],s=this.slot(p,key),pr=profile(key,p.side,p.side===1?this.n.aviso:1);p.soco=null;
  if(pr.kind!=='self')p.facing=direction(sub(o.pos,p.pos));
  p.cast={id:++this.serial,key,start:this.time,impactAt:this.time+pr.windup,profile:pr,shape:shape(key,p.pos,o.pos,p.facing),target:o.side};s.ready=this.time+pr.windup+pr.cooldown;p.moving=false;
  this.log('windup',p,{move:key,cast:p.cast.id,impactAt:p.cast.impactAt});return true;}
 dash(p,vec){if(!this.canDash(p))return false;let u=norm(vec||V(0,0));if(length(u)<.01)u=mul(norm(sub(this.p[1-p.side].pos,p.pos)),-1);
  if(p.cast){this.slot(p,p.cast.key).ready=this.time+.7;p.cast=null;}   /* esquivar cancela o seu preparo, e o golpe volta logo */
  p.soco=null;p.elo=0;p.dashFrom=cp(p.pos);p.dashAt=this.time;p.dash={dir:u,until:this.time+.23};p.invul=Math.max(p.invul,this.time+.25);p.lockUntil=0;p.dashReady=this.time+(p.side===0?1.05:2.4);p.facing=direction(u);p.moving=true;this.log('dash',p,{pos:cp(p.pos)});return true;}
 /* ---- movimento ---- */
 place(p,q){const o=this.p[1-p.side];q=bound(q);if(distance(q,o.pos)<this.perto){let away=norm(sub(q,o.pos));if(length(away)<.01)away=norm(sub(p.pos,o.pos));if(length(away)<.01)away=V(1,0);q=bound(add(o.pos,mul(away,this.perto)));if(distance(q,o.pos)<Math.min(this.perto-1,distance(p.pos,o.pos)))return false;}
  const andou=distance(q,p.pos)>.01;p.pos=q;return andou;}
 walk(p,vec,dt,speed){const f=Math.min(1,length(vec||V(0,0)));if(f<.01){p.moving=false;return;}const u=norm(vec);p.moving=this.place(p,add(p.pos,mul(u,speed*dt*f)));p.facing=direction(u);}
 updateMovement(p,vec,dt){
  if(p.push){const k=Math.min(dt,p.push.left);const q=bound(add(p.pos,mul(p.push.v,k)));p.pos=q;p.push.left-=k;p.push.v=mul(p.push.v,1-4*dt);if(p.push.left<=1e-6)p.push=null;}
  if(!p.hp){p.moving=false;return;}
  if(p.dash){this.walk(p,p.dash.dir,dt,178);if(this.time>=p.dash.until-1e-6)p.dash=null;return;}
  if(this.stopped(p)){p.moving=false;return;}
  if(p.soco){const o=this.p[1-p.side],d=distance(o.pos,p.pos);p.moving=false;if(!p.soco.done&&this.time>=p.soco.start+p.soco.tell&&d>this.perto+5&&d<92){const f=p.facing;this.walk(p,sub(o.pos,p.pos),dt,p.side===0?240:190);p.facing=f;p.moving=false;}return;}   /* avanço curto até o alvo */
  if(p.cast){if(p.side===0){const f=p.facing,o=this.p[1],c=p.cast.profile,d=distance(o.pos,p.pos),corre=c.kind==='cone'&&c.range<60&&d>Math.max(this.perto+4,c.range-10)&&d<c.range+55;
   this.walk(p,corre?sub(o.pos,p.pos):vec,dt,corre?170:this.moveSpeed(p)*.35);p.facing=f;p.moving=false;}else p.moving=false;return;}
  if(p.lockUntil>this.time){p.moving=false;return;}
  this.walk(p,vec,dt,this.moveSpeed(p));
 }
 knock(o,from,px){let u=norm(sub(o.pos,from));const c=sub(V(ARENA.cx,ARENA.cy),o.pos),e=Math.hypot(c.x/ARENA.rx,c.y/ARENA.ry);
  if(e>.72){const l=norm(c),t=V(-l.y,l.x);u=norm(add(mul(t,dot(u,t)<0?-1:1),mul(l,.7)));}   /* na beira da roda o empurrão volta para dentro: ninguém fica preso no canto */
  o.push={v:mul(length(u)<.01?V(1,0):u,px/.16),left:.2};}
 /* um golpe que chegou: devolve o dano aplicado */
 hurt(a,o,d,info){if(this.stopped(o)&&o.dizzyUntil>this.time&&!info.crit)d=Math.floor(d*1.5);   /* a brecha é um acerto crítico garantido */
  const brecha=o.dizzyUntil>this.time,amount=Math.min(o.hp,Math.max(1,Math.floor(d)));o.hp-=amount;o.hurtAt=this.time;a.hits++;this.log('hit',a,{target:o.side,amount,brecha,pos:cp(o.pos),hp:o.hp,...info});return amount;}
 updatePunch(p){const s=p.soco,o=this.p[1-p.side];if(!s)return;
  /* o seu golpe rápido corre até o alvo: de perto sai na hora, de meia distância leva um instante a mais */
  if(p.side===0&&!s.done&&s.hitAt<=this.time+1e-6&&this.time-s.start<.26&&distance(o.pos,p.pos)>this.perto+9&&distance(o.pos,p.pos)<80){s.hitAt+=DT;s.endAt+=DT;return;}
  if(!s.done&&s.hitAt<=this.time+1e-6){s.done=true;p.strikeAt=this.time;p.elo=0;
   if(o.hp&&distance(o.pos,p.pos)<=SOCO.alcance+this.perto-13){
    if(o.invul>this.time)this.log('miss',p,{n:s.n});
    else if(o.protectUntil>this.time)this.log('block',o,{pos:cp(o.pos)});
    else{const brecha=o.dizzyUntil>this.time,fim=s.n===2,firme=!brecha&&(!!o.cast||o.side===1&&!!o.soco&&!fim);   /* quem está avisando um golpe não é interrompido; o soco do rival só para no terceiro */
     const b0=o.hp;this.hurt(p,o,socoDamage(s.n,p,o,85+this.roll(16))*PESO[p.side],{soco:s.n,tier:fim?(brecha?'forte':'medio'):'leve'});p.elo=(s.n+1)%3;o.lastDamage={category:'physical',amount:b0-o.hp,expires:this.time+3};
     if(!brecha&&!firme){if(fim){this.stun(o,.34);this.knock(o,p.pos,26);o.invul=Math.max(o.invul,this.time+.5);}else{this.stun(o,o.side===1?.09:.2);this.knock(o,p.pos,3);}if(o.side===0&&!fim)o.invul=Math.max(o.invul,this.time+.12);}
     else if(brecha&&fim){this.knock(o,p.pos,26);o.dizzyUntil=Math.min(o.dizzyUntil,this.time+.15);o.invul=this.time+.5;}
     if(o.side===1){this.ai.contra=this.time;if(fim){this.ai.rest=Math.min(this.ai.rest,this.time+.4);this.ai.special-=.8;}}}
   }else this.log('miss',p,{n:s.n});}
  if(s.endAt<=this.time+1e-6){p.soco=null;p.eloAte=this.time+SOCO.elo;if(s.n===2)p.lockUntil=Math.max(p.lockUntil,this.time+.06);}
 }
 useEffect(m,p,o){if(!o.hp)return;for(const s of m.stats){const chance=m.key==='chilling-water'?100:m.effect?.statChance||0;if(chance&&this.roll(100)<chance){this.shift(o,s.stat,s.change);this.log('stat',o,{stat:s.stat,change:s.change});}}
  if(m.key==='alluring-voice'&&this.time-o.boostedAt<=1.6)this.inflict(o,'confusion');
  if(m.effect?.ailmentChance&&['paralysis','burn','poison','confusion'].includes(m.effect.ailment)&&this.roll(100)<m.effect.ailmentChance)this.inflict(o,m.effect.ailment);
  if(m.effect?.flinch&&this.roll(100)<m.effect.flinch)this.stun(o,.4);}
 impact(p){
  const c=p.cast;if(!c)return;const m=this.D.moves[c.key],o=this.p[c.target];p.cast=null;p.lockUntil=Math.max(p.lockUntil,this.time+c.profile.recovery);p.strikeAt=this.time;p.lastExecuted=m.key;
  const info={move:m.key,shape:c.shape,target:o.side,pos:cp(o.pos)},diz=(result,x)=>this.log('move',p,{...info,result,...x});if(!p.hp||!o.hp)return;
  if(m.key==='teleport'||m.key==='splash')return diz('none');
  if(m.key==='protect'){p.protectUntil=this.time+1.1;return diz('self');}
  if(m.target==='user'&&m.key!=='transform'&&m.key!=='sketch'){for(const st of m.stats)this.shift(p,st.stat,st.change);return diz('self',{boost:1});}
  /* a brecha: estava na área, esquivou em cima da hora, e o golpe passou */
  const alvo=contains(c.shape,o.pos),passou=o.invul>this.time&&o.dashAt>this.time-.5;
  if(!alvo||passou){
   if(o.side===0&&o.dashFrom&&this.time-o.dashAt<.5&&contains(c.shape,o.dashFrom)){p.dizzyUntil=this.time+1.7+this.n.tonto;p.lockUntil=0;o.dashReady=this.time;o.lockUntil=0;diz('evade');this.log('perfect',o,{target:p.side,pos:cp(p.pos)});return;}
   return diz('evade');}
  if(o.invul>this.time&&o.side===0&&m.category!=='status')return diz('evade');
  if(o.protectUntil>this.time){diz('protect');this.log('block',o,{pos:cp(o.pos)});if(o.side===0)this.stun(p,.8);return;}
  if(m.key==='transform'){if(p.transformed||o.transformed)return diz('none');p.transformed=true;p.renderKey=o.renderKey||o.key;p.types=o.types.slice();p.weight=o.weight;for(const k of STATS.slice(1))p.stats[k]=o.stats[k];p.stages={...o.stages};p.moves=o.moves.map(z=>({key:z.key,ready:this.time+.4}));return diz('status',{boost:1});}
  if(m.key==='sketch'){const k=o.lastExecuted;if(!k||['sketch','transform','teleport'].includes(k)||p.moves.some(z=>z.key===k))return diz('none');const i=p.moves.findIndex(z=>z.key==='sketch');if(i>=0)p.moves[i]={key:k,ready:this.time+.4};return diz('status',{boost:1});}
  if(m.category!=='status'&&effectiveness(m.type,o.types,this.D)===0||m.key==='thunder-wave'&&o.types.some(t=>['electric','ground'].includes(t)))return diz('immune');
  if(o.side===1&&m.accuracy!==null&&((p.stages.accuracy||0)<0||(o.stages.evasion||0)>0)&&!(o.dizzyUntil>this.time)&&this.roll(100)>=Math.max(75,accuracy({...m,accuracy:100},p,o)))return diz('evade');
  if(m.category==='status'){for(const st of m.stats)this.shift(o,st.stat,st.change);diz('status');if(m.key==='thunder-wave')this.inflict(o,'paralysis');return;}
  const fixed=m.key==='counter'||m.key==='mirror-coat',crit=!fixed&&this.roll(24)===0,d=damage(m,p,o,this.D,fixed?100:85+this.roll(16),crit),e=effectiveness(m.type,o.types,this.D);
  if(!d)return diz('none');if(fixed)p.lastDamage=null;
  const brecha=o.dizzyUntil>this.time;diz('hit');const amount=this.hurt(p,o,fixed?d:d*PESO[p.side],{move:m.key,eff:e,crit,tier:brecha||e>1||crit?'forte':'medio'});o.lastDamage={category:m.category,amount,expires:this.time+3};
  if(!o.hp)return;this.stun(o,brecha?.45:.3);this.knock(o,p.pos,brecha?34:20);o.dizzyUntil=0;o.invul=Math.max(o.invul,this.time+(o.side===0?.8:.45));if(o.side===1)this.ai.contra=this.time;
  this.useEffect(m,p,o);
 }
 residual(p){if(!p.hp||!p.status)return;if(this.time>=p.statusEnd){p.status='';return;}
  if(p.status!=='paralysis'&&this.time+1e-6>=p.statusNext){p.statusNext+=2;const d=Math.min(p.hp-1,Math.max(1,Math.floor(p.maxHp/(p.status==='poison'?20:40))));if(d>0){p.hp-=d;this.log('residual',p,{amount:d});}}}
 resolveResult(){const [p,o]=this.p;if(!p.hp&&!o.hp)this.result={winner:0,reason:'juntos'};else if(!o.hp)this.result={winner:0,reason:'fim'};else if(!p.hp)this.result={winner:1,reason:'fim'};
  else if(this.time>=LIMIT)this.result={winner:p.hp/p.maxHp>=o.hp/o.maxHp?0:1,reason:'tempo'};if(this.result)this.log('result',null,{winner:this.result.winner});}
 /* ---- rival: percebe, decide poucas vezes por segundo e sempre com atraso de gente ---- */
 decide(){
  const p=this.p[1],o=this.p[0],n=this.n,A=this.ai,t=this.time;if(!this.aiEnabled||!p.hp||!o.hp)return;const d=distance(p.pos,o.pos),near=norm(sub(o.pos,p.pos)),side=V(-near.y*A.turn,near.x*A.turn);
  if(p.cast){if(p.cast.finta&&t>=p.cast.finta){this.slot(p,p.cast.key).ready=t+1.2;p.cast=null;p.lockUntil=t+.12;A.rest=t+.1;A.combo=1;this.log('feint',p);}return;}
  if(p.soco||p.dash||this.stopped(p)||p.lockUntil>t)return;
  const foge=()=>{const op=[side,mul(side,-1),mul(near,-1)].map(u=>({u,q:bound(add(p.pos,mul(u,36)))})).filter(v=>!o.cast||!contains(o.cast.shape,v.q));if(!op.length)return false;op.sort((a,b)=>distance(b.q,p.pos)-distance(a.q,p.pos));return this.dash(p,op[this.roll(Math.min(2,op.length))].u);};
  /* o seu golpe com nome: vê o preparo, mas nem sempre reage */
  if(o.cast&&o.cast.id!==A.seen&&t-o.cast.start>=.2&&o.cast.profile.kind!=='self'&&contains(o.cast.shape,p.pos)){A.seen=o.cast.id;if(this.random()<n.esq&&foge()){A.rest=t+.35;return;}}
  if(A.contra&&t-A.contra>.05){const deu=this.random()<n.contra;A.contra=0;if(deu){if(this.random()<.5&&foge()){A.rest=t+.25;return;}A.rest=Math.min(A.rest,t+.08);A.combo=2;}}
  if(t+1e-6<A.next)return;A.next=t+.11+this.random()*.07;if(this.random()<.06)A.turn*=-1;
  const aperta=n.fim?1-n.fim*(1-p.hp/p.maxHp):1,pausa=n.pausa*.6*aperta*(n.ritmo?1:.75+this.random()*(n.sorte?1.3:.5));
  if(t>=A.rest){
   if(A.combo>0&&d<31+this.perto){A.combo--;if(this.punch(p)){A.rest=A.combo>0?t+.1:t+pausa+.35;if(!A.combo&&this.random()<n.foge)A.fuga=t+1;}return;}
   A.combo=0;
   if(t>=A.special){let best=null;for(const s of p.moves){if(!this.canCast(p,s.key))continue;const m=this.D.moves[s.key],pr=profile(s.key,1,n.aviso),sh=shape(s.key,p.pos,o.pos,p.facing);let v=0;
     if(m.category==='status'){if(m.key==='transform')v=p.transformed||!contains(sh,o.pos)?0:60;else if(m.key==='sketch')v=o.lastExecuted&&contains(sh,o.pos)?50:0;else if(m.key==='teleport'||m.key==='splash')v=1;
      else if(m.key==='protect')v=o.cast&&contains(o.cast.shape,p.pos)?80:0;else if(m.target==='user')v=m.stats.some(st=>(p.stages[st.stat]||0)<2)?16+10*(d>50):0;else v=contains(sh,o.pos)?(m.key==='thunder-wave'?(o.status?0:22):m.stats.some(st=>(o.stages[st.stat]||0)>-2)?14:0):0;}
     else if(contains(sh,o.pos)&&distance(p.pos,o.pos)<=pr.range+4){const dm=damage(m,p,o,this.D,92);v=dm?14+dm/o.maxHp*140:0;}
     if(v>0){v*=.8+this.random()*.4;if(!best||v>best.v)best={k:s.key,v};}}
    if(best&&this.random()<.8*n.esp+(n.perto>50?.2:0)){this.cast(p,best.k);if(p.cast&&p.cast.profile.kind!=='self'&&this.random()<n.finta)p.cast.finta=t+p.cast.profile.windup*.6;A.special=t+n.gap*aperta*(.85+this.random()*.4);A.rest=t+(p.cast?p.cast.profile.windup:0)+pausa+.2;if(this.random()<n.foge)A.fuga=t+2;return;}
    A.special=t+.35;}
   if(d<27+this.perto){A.combo=1+this.roll(n.seq);A.combo--;if(this.punch(p)){A.rest=A.combo>0?t+.1:t+pausa+.35;}return;}
  }
  /* andar: chega, rodeia ou recua conforme o jeito */
  if(t<A.fuga&&d<72){A.dir=norm(add(mul(near,-1),mul(side,.5)));return;}
  const alvo=t>=A.rest-.25?Math.max(this.perto+4,Math.min(n.perto,30)):Math.max(n.perto,this.perto+21);
  if(d>alvo+8)A.dir=norm(add(near,mul(side,d<70?.35:.1)));else if(d<alvo-8)A.dir=norm(add(mul(near,-.9),mul(side,.6)));else A.dir=mul(side,.6);
  const c=sub(V(ARENA.cx,ARENA.cy),p.pos);if(Math.hypot(c.x/ARENA.rx,c.y/ARENA.ry)>.78&&d<90)A.dir=norm(add(A.dir,mul(norm(c),.9)));
 }
 act(p,a,vec){if(a.k==='dash')return this.dash(p,a.v&&length(a.v)>.01?a.v:vec);if(a.k==='soco')return this.punch(p);return this.cast(p,p.moves[a.i]?.key);}
 step(dt,input={}){
  if(this.result)return;if(!Number.isFinite(dt)||dt<=0||dt>.1001)throw Error('Invalid step');this.time+=dt;
  for(const f of this.p)if(f.lastDamage&&f.lastDamage.expires<this.time)f.lastDamage=null;
  const p=this.p[0],o=this.p[1],num=v=>Number.isFinite(+v)?clamp(+v,-1,1):0,vec=V(num(input.dx),num(input.dy));
  /* toque adiantado: vale por um instante, até a ação ser possível */
  const a=input.dash?{k:'dash',v:cp(vec)}:input.soco?{k:'soco'}:input.attack!=null?{k:'move',i:input.attack}:null;if(a)p.buf={...a,until:this.time+.17};
  if(p.buf){if(this.act(p,p.buf,vec))p.buf=null;else if(p.buf.until<this.time)p.buf=null;}
  if(p.cast&&p.cast.profile.kind!=='self'&&p.cast.impactAt-this.time>.1)p.cast.shape=shape(p.cast.key,p.pos,o.pos,p.facing);   /* o seu golpe acompanha o alvo até quase sair */
  this.decide();this.updateMovement(p,vec,dt);this.updateMovement(o,this.available(o)?this.ai.dir:V(0,0),dt);
  for(const f of this.p)this.updatePunch(f);
  for(const f of this.p.filter(q=>q.cast&&q.cast.impactAt<=this.time+1e-6))if(f.hp&&f.cast)this.impact(f);
  for(const f of this.p)this.residual(f);this.resolveResult();
 }
 rounds(){return clamp(Math.round((this.p[0].hits+this.p[1].hits)/5),2,8);}
 snapshot(){return cp({time:this.time,p:this.p,result:this.result,events:this.events,seed:this.seed});}
}
const api={Battle,ARENA,DT,PESO,LIMIT,DIR,NAT,direction,inside,bound,distance,profile,shape,contains,temper,baseStats,effective,accuracy,effectiveness,power,damage,socoDamage};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ActionDojo=api;
})(typeof globalThis!=='undefined'?globalThis:this);
