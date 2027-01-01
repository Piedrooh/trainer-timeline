/* Treino de ação do Dojo: dados de todas as fichas, as 25 Natures e as regras da luta. Uso: node tools/test-dojo-manual.cjs */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),D=require('../dojo/data.json'),F=require('../dojo/fx.json'),E=require('../dojo/treino-regras.js'),entries=require('../especies.json'),V4=require('./dojo-v4-rules.json');
/* ---- dados ---- */
for(const [k,m]of Object.entries(V4.moves))assert.deepEqual(D.moves[k],m,'do not alter reviewed move '+k);
assert.equal(entries.length,1083);assert.equal(Object.keys(D.unavailable).length,0);for(const e of entries){const k=String(e[0])+(e[6]?'/'+e[6]:'');assert(D.species[k],'missing '+k);}
for(const k of Object.values(D.fixed))assert(D.species[k],k);
for(const k of Object.keys(D.moves)){assert(E.profile(k).windup>0,k);if(k!=='struggle'){assert(F.moves[k],'efeito de '+k);for(const r of [F.moves[k].primary,F.moves[k].secondary])if(r)assert(F.refs[r],r);}}
/* ---- 25 Natures, cada uma do seu jeito ---- */
const NAT=Object.keys(E.NAT),jeitos=NAT.map(n=>JSON.stringify(E.temper(n)));assert.equal(NAT.length,25);assert.equal(new Set(jeitos).size,25,'duas Natures lutam igual');
assert.equal(E.baseStats(D.species['445'],'Adamant').attack>E.baseStats(D.species['445'],'Modest').attack,true);assert.doesNotThrow(()=>E.temper('constructor'));
/* ---- todas as fichas lutam até o fim, com repertórios sorteados e um jogador simples ---- */
const K=Object.keys(D.species);let s=7;const rnd=()=>(s=s*48271%2147483647)/2147483647,sorteia=l=>l[Math.floor(rnd()*l.length)];
function repertorio(k){const l=D.species[k].learnset.map(x=>x.id).filter(x=>D.moves[x]);const r=[];while(r.length<Math.min(4,l.length)){const m=sorteia(l);if(!r.includes(m))r.push(m);}return r;}
function luta(a,z,o={}){
 const b=new E.Battle(D,{player:a,enemy:z,playerNature:o.na,enemyNature:o.nz,playerMoves:o.ma,enemyMoves:o.mz,seed:o.seed||1,corpos:o.c});let visto=0,vai=0;const q=o.q??.5;
 while(!b.result){const p=b.p[0],r=b.p[1],d=E.distance(p.pos,r.pos),l=d||1;let i=d<22?{dx:0,dy:0}:{dx:(r.pos.x-p.pos.x)/l,dy:(r.pos.y-p.pos.y)/l};
  if(r.cast&&r.cast.id!==visto&&r.cast.profile.kind!=='self'){visto=r.cast.id;vai=rnd()<q?r.cast.impactAt-.06-rnd()*.2:0;}
  if(vai&&b.time>=vai){vai=0;if(r.cast)i={dx:-i.dy||.7,dy:i.dx||.7,dash:true};}
  else if(b.time>=(b.nx||0)){b.nx=b.time+.12+rnd()*.1;const m=p.moves.findIndex(x=>b.canCast(p,x.key));if(m>=0&&rnd()<.4&&d<80)i.attack=m;else if(d<60)i.soco=true;}
  b.step(E.DT,i);
  for(const f of b.p){assert(Number.isFinite(f.hp)&&f.hp>=0&&f.hp<=f.maxHp&&Number.isInteger(f.hp),f.name+' hp '+f.hp);assert(E.inside(f.pos),f.name+' saiu da roda');}
  assert(b.time<=E.LIMIT+.05);}
 return b;}
const usados=new Set();let venceu=0,tempo=[],n=0;
for(let i=0;i<K.length;i++){const z=K[(i*7+400)%K.length],b=luta(K[i],z,{na:NAT[i%25],nz:NAT[(i*3)%25],ma:repertorio(K[i]),mz:repertorio(z),seed:i+1,c:[5+i%11,5+i%7]});b.events.forEach(e=>e.move&&usados.add(e.move));venceu+=b.result.winner===0;tempo.push(b.time);n++;}
tempo.sort((a,b)=>a-b);for(const k of Object.keys(D.moves))if(k!=='struggle')assert(usados.has(k),'golpe nunca usado '+k);
assert(venceu/n>.5&&venceu/n<.9,'equilíbrio '+venceu/n);assert(tempo[n>>1]>14&&tempo[n>>1]<40,'duração '+tempo[n>>1]);assert(tempo[n>>1]<E.LIMIT/2);
/* esquivar vale a pena: quem só vai para cima ganha bem menos do que quem esquiva */
const taxa=q=>{let w=0;for(let i=0;i<220;i++)w+=luta(K[(i*13)%K.length],K[(i*29+5)%K.length],{na:NAT[i%25],nz:NAT[(i*7)%25],seed:i+3,q}).result.winner===0;return w/220;};
const cru=taxa(0),bom=taxa(.9);assert(cru<.65,'só atacar vence demais '+cru);assert(bom>cru+.15,`esquivar não compensa ${cru} ${bom}`);
/* conta dos jogos (Bruno, 01/01: "Tem que ser balanceado com os jogos"): mínimo e máximo de cada golpe iguais aos da calculadora do Showdown (@smogon/calc, geração 9, nível 50, sem habilidade nem item) */
for(const [a,na,g,z,nz,min,max] of [['445','Jolly','earthquake','485','Hardy',268,324],['157','Timid','flamethrower','212','Adamant',268,316],['595','Modest','thunderbolt','130','Careful',132,160],['658','Naive','dark-pulse','448','Jolly',31,37],['57','Adamant','rock-tomb','6','Timid',128,152],['395','Quiet','hydro-pump','149','Calm',33,40],['212','Brave','bug-bite','468','Bold',11,13],['181','Rash','tera-blast','197','Sassy',28,33]]){
 const b=new E.Battle(D,{player:a,enemy:z,playerNature:na,enemyNature:nz}),m=D.moves[g];assert.deepEqual([E.damage(m,b.p[0],b.p[1],D,85),E.damage(m,b.p[0],b.p[1],D,100)],[min,max],g+' de '+a);}
assert.deepEqual(E.baseStats(D.species['445'],'Jolly'),{hp:183,attack:150,defense:115,'special-attack':90,'special-defense':105,speed:134},'Garchomp Jolly, nível 50');
{const b=new E.Battle(D,{player:'57',enemy:'6',ai:false}),[p,o]=b.p,soma=[0,1,2].reduce((t,n)=>t+E.socoDamage(n,p,o,100),0),tackle=E.damage({...D.moves.tackle,type:'nada'},{...p,types:[]},o,D,100);assert(Math.abs(soma-tackle)<=2,'três socos valem um Tackle '+soma+' '+tackle);}
/* entrada quebrada não estraga a luta: direção sem número, botão que não existe, Nature desconhecida */
for(const nat of ['toString','__proto__','',undefined]){const b=new E.Battle(D,{player:'445',enemy:'130',playerNature:nat,enemyNature:nat,corpos:[NaN,1e9]});for(let i=0;i<600&&!b.result;i++)b.step(E.DT,{dx:[NaN,Infinity,1e9,'x',null][i%5],dy:[-Infinity,undefined,1][i%3],attack:[9,-1,null][i%3],dash:i%40===0});for(const p of b.p)assert([p.pos.x,p.pos.y,p.hp].every(Number.isFinite)&&E.inside(p.pos),'entrada quebrada '+nat);}
/* ---- regras, uma a uma ---- */
const faz=(p,o,m,mo,x={})=>{const b=new E.Battle(D,{player:p,enemy:o,playerMoves:m,enemyMoves:mo,ai:false,seed:44,...x});b.p[0].pos={x:348,y:232};b.p[1].pos={x:372,y:232};return b;},roda=(b,t,i={})=>{for(let k=0;k<Math.ceil(t/E.DT)&&!b.result;k++)b.step(E.DT,i);};
{ /* sequência: três golpes, o terceiro é mais forte e empurra */
 const b=faz('445','143'),o=b.p[1],x=o.pos.x;for(let i=0;i<90;i++)b.step(E.DT,{soco:true});const h=b.events.filter(e=>e.kind==='hit').slice(0,3);assert.deepEqual(h.map(e=>e.soco),[0,1,2]);assert(h[2].amount>h[0].amount*1.3);assert(o.pos.x>x+12);
}
{ /* brecha: esquivar em cima da hora deixa o rival zonzo, e o golpe seguinte dói mais */
 const b=faz('445','143',null,['earthquake']),[p,o]=b.p;assert(b.cast(o,'earthquake'));while(o.cast.impactAt-b.time>.12)b.step(E.DT,{});b.step(E.DT,{dx:-1,dy:0,dash:true});roda(b,.2);assert(b.events.some(e=>e.kind==='perfect'));assert(o.dizzyUntil>b.time+1);assert.equal(p.hp,p.maxHp);
 const zonzo=E.socoDamage(0,p,o,100);roda(b,.4,{dx:1,soco:true});const h=b.events.find(e=>e.kind==='hit'&&e.side===0);assert(h&&h.brecha&&h.amount>zonzo*1.4);
}
{ /* sair cedo, andando, só evita o golpe: não abre brecha; ficar parado apanha */
 let b=faz('445','143',null,['earthquake']);b.cast(b.p[1],'earthquake');roda(b,1.5);assert(b.p[0].hp<b.p[0].maxHp);
 b=faz('445','143',null,['tackle']);b.cast(b.p[1],'tackle');roda(b,1.4,{dx:-1,dy:0});assert.equal(b.p[0].hp,b.p[0].maxHp);assert(!b.events.some(e=>e.kind==='perfect'));
}
{ /* toque adiantado conta; golpe com aviso não é interrompido por soco; esquiva cancela o próprio preparo */
 const b=faz('445','143',['earthquake','dragon-claw'],['earthquake']),[p,o]=b.p;b.step(E.DT,{soco:true});roda(b,.2);b.step(E.DT,{soco:true});roda(b,.16);assert(p.soco&&p.soco.n===1);
 b.cast(o,'earthquake');roda(b,.4,{soco:true});assert(o.cast,'aviso interrompido');p.soco=null;p.lockUntil=0;assert(b.cast(p,'dragon-claw'));p.dashReady=0;assert(b.dash(p,{x:-1,y:0}));assert(!p.cast);
}
{ /* o tipo continua valendo */
 const b=faz('25','130',['thunderbolt']),[p,o]=b.p,m=D.moves.thunderbolt;assert(E.damage(m,p,o,D)>E.damage(m,p,{...o,types:['normal']},D)*1.8);assert.equal(E.damage(m,p,{...o,types:['ground']},D),0);
}
{const b=faz('132','312',['transform'],['quick-attack','thunderbolt']),[p,o]=b.p,h=p.hp;assert(b.cast(p,'transform'));roda(b,1.1);assert(p.transformed);assert.equal(p.hp,h);assert.equal(p.renderKey,o.key);assert.equal(p.stats.attack,o.stats.attack);assert.deepEqual(p.moves.map(z=>z.key),['quick-attack','thunderbolt']);}
{const b=faz('235','312',['sketch'],['quick-attack']),[p,o]=b.p;assert(b.cast(o,'quick-attack'));roda(b,1.4);assert(b.cast(p,'sketch'));roda(b,1.1);assert.equal(p.moves[0].key,'quick-attack');}
{const b=faz('202','312',['counter'],['quick-attack']),[p,o]=b.p;assert(b.cast(o,'quick-attack'));while(b.time<3&&p.hp===p.maxHp)b.step(E.DT,{});const levou=p.maxHp-p.hp;roda(b,.6);const antes=o.hp;assert(b.cast(p,'counter'));roda(b,.6);assert.equal(antes-o.hp,Math.min(antes,levou*2));}
{const b=faz('445','143',['protect'],['earthquake']),[p,o]=b.p;b.cast(o,'earthquake');while(o.cast.impactAt-b.time>.25)b.step(E.DT,{});assert(b.cast(p,'protect'));roda(b,.5);assert.equal(p.hp,p.maxHp);assert(b.events.some(e=>e.kind==='block'));}
{const b=faz('789','312',['splash'],['quick-attack']);assert(b.cast(b.p[0],'splash'));roda(b,1);assert.equal(b.p[1].hp,b.p[1].maxHp);}
/* mesma semente, mesma luta */
{const f=()=>{s=99;return JSON.stringify(luta('448','83',{seed:12,na:'Adamant',nz:'Quirky'}).snapshot().events);};assert.equal(f(),f());}
/* ---- a página não pede nada de fora ---- */
const pasta=path.join(__dirname,'../dojo'),pg=fs.readFileSync(path.join(pasta,'arena.html'),'utf8');assert(!/https?:/.test(pg));for(const m of pg.matchAll(/(?:src|href)="([^"]+)"/g))assert(fs.existsSync(path.join(pasta,m[1])),m[1]);for(const m of pg.matchAll(/url\(([^)]+)\)/g))assert(fs.existsSync(path.join(pasta,m[1])),m[1]);
/* navegador sem dvh: a altura em 100% vem antes, senão o painel vira uma faixa de 150 px */
{const tt=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8'),q=tt.slice(tt.indexOf('DOJO_MANUAL_V1_START'),tt.indexOf('DOJO_MANUAL_V1_END'));assert(q.indexOf("height:'100%',overflow")>0&&q.indexOf("height:'100%',overflow")<q.indexOf("el.style.height='100dvh'"),'altura do painel do treino');}
console.log(`PASS ${n} fichas lutaram até o fim (as 1083 do compêndio e 7 formas dos residentes), 47 golpes, 25 Natures diferentes; meio-termo vence ${(venceu/n*100).toFixed(0)}%, só atacar ${(cru*100).toFixed(0)}%, esquivando ${(bom*100).toFixed(0)}%; luta de ${tempo[Math.floor(n*.1)].toFixed(0)} a ${tempo[Math.floor(n*.9)].toFixed(0)} s`);
