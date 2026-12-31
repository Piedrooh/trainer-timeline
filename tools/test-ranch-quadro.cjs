/* Quadro "Hoje no rancho": gerador de notas e chave de visitas. Roda com: node tools/test-ranch-quadro.cjs */
process.env.TZ=process.env.TZ||'America/Sao_Paulo';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8');
const pega=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,a);return src.slice(i,j);};
const ctx=vm.createContext({Date,Math,JSON,Object,Array,Number,String});
vm.runInContext(pega('/* QUADRO_CORE_START','/* QUADRO_CORE_END')+'\n'+pega('  var CLIMA={centro','  /* cor multiplicada')+pega('  function climaSorteado(','  /* ondinhas na água')+pega('  var NOMES={centro','\n'),ctx);
const {NOMES,CLIMA}=ctx,Q=ctx.QuadroNotas(NOMES,CLIMA,ctx.climaSorteado),DIA=864e5;
const em=(d,h=9,m=0)=>new Date(2027,0,d,h,m).getTime(),J=v=>JSON.parse(JSON.stringify(v));   // J: tira o protótipo do vm
const frases=(x,nome)=>Q.gera(x).map(n=>Q.frase(n,nome));
let n=0;const t=(nome,f)=>{f();n++;console.log('ok',nome);};

/* moradores e lembranças de mentira: nenhum nome de verdade mora no código nem no teste */
const gente=['Ágata · Dratini','Bravo · Dragonite','Céu · Pidgeot','Duna · Eevee','Eco · Absol','Flor · Oddish','Gelo · Swinub','Hera · Scyther'].map((nome,i)=>({id:'p'+i,nome,casa:['lago','vale','floresta','campo','montanha','jardim','neve','floresta'][i],area:null,junto:false})).map(m=>({...m,area:m.casa}));
const P=i=>({id:gente[i].id,name:gente[i].nome,species:gente[i].nome.split(' · ')[1]});
const ev=(type,ps,area,time,from='',to='')=>({id:type+ps+time,type,people:ps.map(P),area,time,day:Q.dia(time),from,to});
const base=(o={})=>({agora:em(20),conta:'conta-a',entradas:[],campeao:null,moradores:gente,visitas:{},...o});
const cheio=[ev('tourney',[0,1],'dojo',em(19,20),'torcida','1'),ev('dojo',[2,3],'dojo',em(19,15)),ev('dojo',[4,5],'dojo',em(20,8)),ev('encounter',[5,6],'jardim',em(19,14)),ev('evolution',[3],'campo',em(20,7),'Eevee','Umbreon'),
 ev('team',[0,1,2,3],'centro',em(19,16),'Time de Teste'),ev('train',[4],'dojo',em(19,17)),ev('race',[3],'campo',em(19,18)),ev('walk',[2],'floresta',em(19,11)),ev('play',[6],'neve',em(20,8,30)),ev('garden',[5],'jardim',em(19,12)),ev('visit',[7],'usina',em(19,13))];

t('diário vazio: só o clima',()=>{for(let d=1;d<=31;d++){const l=Q.gera(base({agora:em(d)}));assert.equal(l.length,1);assert.equal(l[0].k,'clima');}});
t('conta nova: só o clima, sem nota de visita',()=>{const l=Q.gera(base({conta:'nova'}));assert.deepEqual(J(l.map(x=>x.k)),['clima']);});
t('diário cheio: três notas, sem repetir tipo nem Pokémon',()=>{for(let c=0;c<200;c++){const l=Q.gera(base({entradas:cheio,conta:'c'+c}));assert.equal(l.length,3);assert.equal(new Set(l.map(x=>x.k)).size,3);
  const ids=l.flatMap(x=>(x.p||[]).map(p=>p[0]));assert.equal(new Set(ids).size,ids.length);assert.equal(l[2].k,'clima');}});
t('mesma data e mesma conta: mesmas notas, em qualquer ordem dos fatos',()=>{const a=frases(base({entradas:cheio}));assert.deepEqual(J(frases(base({entradas:cheio.slice().reverse()}))),J(a));assert.deepEqual(J(frases(base({entradas:cheio}))),J(a));
  const contas=new Set(Array.from({length:40},(_,i)=>frases(base({entradas:cheio,conta:'k'+i})).join()));assert(contas.size>5);});
t('só fatos de ontem e de hoje, e nunca do futuro',()=>{const velho=[ev('dojo',[2,3],'dojo',em(18,23,59)),ev('play',[1],'vale',em(20,23))];assert.deepEqual(J(Q.gera(base({entradas:velho})).map(x=>x.k)),['clima']);
  assert.equal(Q.gera(base({entradas:[ev('dojo',[2,3],'dojo',em(19,0,1))]})).length,2);});
t('fato incompleto fica de fora, sem inventar',()=>{const ruim=[{...ev('dojo',[2],'dojo',em(20,8))},{...ev('team',[1,2],'centro',em(20,8))},{...ev('evolution',[1],'vale',em(20,8))},{type:'outro',people:[P(1)],area:'x',time:em(20,8),day:Q.dia(em(20,8))},{type:'play',people:[],area:'campo',time:em(20,8),day:Q.dia(em(20,8))}];
  assert.deepEqual(J(Q.gera(base({entradas:ruim})).map(x=>x.k)),['clima']);});
t('campeão: ontem, hoje, último e vencido',()=>{const f=(d,a=20)=>frases(base({agora:em(a),campeao:{id:'p0',nome:'Ágata',t:em(d,8)}}))[0];
  assert.equal(f(19),'Ágata venceu o torneio de ontem.');assert.equal(f(20),'Ágata venceu o torneio de hoje.');assert.equal(f(15),'Ágata venceu o último torneio.');assert(!/torneio/.test(f(12)));});
t('quem está em outro habitat; companheiro não conta',()=>{const m=gente.map(x=>x.id==='p2'?{...x,area:'jardim'}:x);assert.equal(frases(base({moradores:m}))[0],'Céu foi visitar o Jardim.');
  assert.equal(Q.gera(base({moradores:m.map(x=>x.id==='p2'?{...x,junto:true}:x)})).length,1);});
t('todas as frases do conceito',()=>{const f=e=>frases(base({entradas:[e]}))[0];
  assert.equal(f(cheio[0]),'Ágata venceu o torneio de ontem.');assert.equal(f(cheio[1]),'Céu e Duna lutaram no Dojo.');assert.equal(f(cheio[3]),'Flor e Gelo se encontraram no Jardim.');assert.equal(f(cheio[4]),'Duna evoluiu para Umbreon.');
  assert.equal(f({...cheio[4],people:[{id:'z',name:'Umbreon',species:'Umbreon'}]}),'Eevee evoluiu para Umbreon.');assert.equal(f(cheio[5]),'O Time de Teste se reuniu no Posto.');assert.equal(f(cheio[6]),'Eco treinou no Dojo com você.');
  assert.equal(f(cheio[7]),'Duna correu no Campo com você.');assert.equal(f(cheio[8]),'Céu passeou na Floresta com você.');assert.equal(f(cheio[9]),'Gelo brincou com você.');assert.equal(f(cheio[10]),'Flor cuidou do Jardim com você.');assert.equal(f(cheio[11]),'Hera foi visitar a Usina.');});
t('visita: 2 e 3 dias não entram, 4 e 10 entram',()=>{const f=d=>frases(base({visitas:{p6:em(20-d,22)}}));assert.equal(f(2).length,1);assert.equal(f(3).length,1);assert.equal(f(4)[0],'Gelo não recebe visita há 4 dias.');assert.equal(f(10)[0],'Gelo não recebe visita há 10 dias.');});
t('visita: no máximo uma, para quem está há mais tempo',()=>{const l=Q.gera(base({entradas:cheio,visitas:{p6:em(10),p1:em(12),p2:em(8),p3:em(20,8)}}));assert.equal(l.filter(x=>x.k==='falta').length,1);assert.equal(l.find(x=>x.k==='falta').p[0][0],'p2');assert.equal(l.length,3);});
t('visita: empate decidido pela semente, sempre igual no dia',()=>{const v={p1:em(10,8),p6:em(10,21)},q=c=>Q.gera(base({conta:c,visitas:v}))[0].p[0][0];assert.equal(q('a'),q('a'));assert.equal(new Set(Array.from({length:30},(_,i)=>q('e'+i))).size,2);});
t('visita: no próprio dia, companheiro e quem saiu do rancho ficam de fora',()=>{assert.equal(Q.gera(base({visitas:{p6:em(20,8)}})).length,1);assert.equal(Q.gera(base({visitas:{p6:em(10)},moradores:gente.map(m=>({...m,junto:m.id==='p6'}))})).length,1);assert.equal(Q.gera(base({visitas:{sumiu:em(2)}})).length,1);});

t('clima: o quadro lê o mesmo sorteio que o mapa mostra (um ano, todas as áreas)',()=>{
  const antigo=(c,H,h)=>{if(c.sempre)return c.m;let s=(H*48271+11)%2147483647;s=(s*16807)%2147483647;s=(s*16807)%2147483647;const r=s/2147483647;if(r<.3)return c.gr&&r<.08?'granizo':c.m;if(c.nb&&h>=5&&h<10&&r<.52)return 'neblina';s=(s*16807)%2147483647;return s/2147483647<.8?c.bom||null:null;};
  for(let H=497000;H<497000+8760;H++){const h=new Date(H*36e5).getHours();for(const a in CLIMA)assert.equal(ctx.climaSorteado(CLIMA[a],H,h),antigo(CLIMA[a],H,h));}
  assert(src.includes('return climaSorteado(c,Math.floor(Date.now()/36e5),hora());'));});
t('clima: a nota bate com o mapa em cada hora do trecho, e o trecho ainda vem quando possível',()=>{for(let d=0;d<120;d++)for(const h of [0,9,13,23]){const agora=em(1+d,h,20),l=Q.gera(base({agora,conta:'x'+d})),c=l[0];
  assert.equal(Q.dia(c.de),Q.dia(agora));assert(c.a!=='centro'&&c.a!=='vulcao');for(let k=c.de;k<c.ate;k+=36e5)assert.equal(ctx.climaSorteado(CLIMA[c.a],Math.floor(k/36e5),new Date(k).getHours()),c.q);
  if(h<=13)assert(c.ate>agora);if(c.q==='sol')assert(new Date(c.de).getHours()>=7&&new Date(c.ate).getHours()<=18);}});
t('clima: horas escritas em bom português',()=>{const f=(a,b)=>Q.frase({k:'clima',a:'floresta',q:'chuva',de:em(20,a),ate:em(20,b)});assert.equal(f(13,14),'Chove na Floresta das 13h às 14h.');assert.equal(f(0,1),'Chove na Floresta das 0h à 1h.');assert.equal(f(1,2),'Chove na Floresta da 1h às 2h.');assert.equal(f(23,24),'Chove na Floresta das 23h às 24h.');});

const PROIBIDAS=/saudade|sent(e|iu|indo) falta|\bfalta|precis|esper|\bvenha|\bvolte|esque[cç]|ainda não|prazo|até amanhã|aproveite|corra\b|visite|!|\?/i;
t('nenhuma frase pede, cobra ou marca prazo',()=>{let q=0;const mudou=gente.map((m,i)=>i%2?{...m,area:'usina'}:m);for(let d=1;d<=60;d++)for(let c=0;c<20;c++)for(const f of frases(base({agora:em(20,6+c%17),conta:d+'-'+c,entradas:c%3?cheio:cheio.filter((_,i)=>i%4===d%4),moradores:mudou,visitas:c%2?{p6:em(20-d%19)}:{}}))){q++;assert(!PROIBIDAS.test(f),f);assert(/^[^\n]{8,90}\.$/.test(f),f);
  if(/visita\b/.test(f))assert(/^\S+ não recebe visita há \d+ dias\.$/.test(f),f);}assert(q>2000);});
t('o código não cita apelido de ninguém',()=>{const bloco=pega('/* QUADRO_CORE_START','/* QUADRO_UI_END'),h=fs.readFileSync(path.join(__dirname,'../rancho.html'),'utf8'),i=h.indexOf('"mons":[')+7;let p=0,q=0,j=i;for(;;j++){const c=h[j];if(q){if(c==='\\')j++;else if(c==='"')q=0;}else if(c==='"')q=1;else if(c==='[')p++;else if(c===']'&&--p===0)break;}
  for(const m of JSON.parse(h.slice(i,j+1)))if(m.id)for(const nome of m.r.split(' · '))if(nome.length>3)assert(!bloco.includes(nome),nome);});

/* a chave da conta */
const loja=()=>{const d=new Map();return {d,w:0,getItem(k){return d.has(k)?d.get(k):null;},setItem(k,v){if(this.cheia)throw Error('quota');this.w++;d.set(k,v);}};};
const abre=(io,k='pokeranch-visitas-v1:a')=>{const s=ctx.QuadroStore(io,Q.dia);s.conta(k);return s;};
t('visita grava uma vez por Pokémon por dia, por conta',()=>{const io=loja(),s=abre(io);assert(s.visita(['p1','p2'],em(20)));assert(!s.visita(['p1','p2'],em(20,22)));assert.equal(io.w,1);assert(s.visita(['p1'],em(21)));assert.equal(io.w,2);
  s.conta('pokeranch-visitas-v1:b');assert.equal(Object.keys(s.visitas()).length,0);s.conta('pokeranch-visitas-v1:a');assert.equal(s.visitas().p1,em(21));assert.equal(s.visitas().p2,em(20));assert.deepEqual([...io.d.keys()],['pokeranch-visitas-v1:a']);});
t('notas congeladas no dia, mesmo com fatos novos e página reaberta',()=>{const io=loja();let s=abre(io);const a=J(s.doDia(em(20),()=>Q.gera(base({entradas:cheio.slice(0,2)}))));
  s=abre(io);assert.deepEqual(J(s.doDia(em(20,21),()=>{throw Error('gerou de novo');})),a);const b=J(s.doDia(em(21),()=>Q.gera(base({agora:em(21),entradas:cheio}))));assert.notDeepEqual(b,a);});
t('visitado no mesmo dia: a nota de visita sai e as outras ficam',()=>{const io=loja(),s=abre(io);s.visita(['p6'],em(10));const g=()=>Q.gera(base({entradas:cheio,visitas:s.visitas()})),a=s.doDia(em(20),g);assert.equal(a.filter(x=>x.k==='falta').length,1);s.visita(['p6'],em(20,10));
  const b=s.doDia(em(20,11),g);assert.equal(b.length,2);assert.deepEqual(J(b),J(a.filter(x=>x.k!=='falta')));});
t('texto estragado, versão mais nova e aparelho cheio não quebram',()=>{const io=loja();io.d.set('k','{');let s=abre(io,'k');assert.equal(s.doDia(em(20),()=>Q.gera(base())).length,1);
  io.d.set('n','{"version":2,"x":1}');s=abre(io,'n');s.visita(['p1'],em(20));assert.equal(io.d.get('n'),'{"version":2,"x":1}');
  io.d.set('m',JSON.stringify({version:1,v:{p1:'x',__proto__x:3,p2:em(3)},dia:Q.dia(em(20)),notas:[{k:'dojo'}]}));s=abre(io,'m');assert.equal(s.visitas().p1,undefined);assert.equal(s.doDia(em(20),()=>Q.gera(base())).length,1);
  io.cheia=true;s=abre(io,'c');s.visita(['p1'],em(20));assert.equal(s.visitas().p1,em(20));assert.equal(s.doDia(em(20),()=>Q.gera(base())).length,1);});
t('fora do save: nada do quadro mexe no V3, no Diário ou no torneio',()=>{const b=pega('/* QUADRO_CORE_START','/* QUADRO_UI_END');assert.deepEqual([...new Set(b.match(/V3\.\w+/g))],['V3.snapshot']);assert.deepEqual([...new Set(b.match(/diarioStore\.\w+/g))],['diarioStore.entries']);
  assert(!/salvaV3|guardaT|diarioEvento|\babre\('/.test(b));assert.deepEqual([...new Set(b.match(/pokeranch-[a-z]+-v\d/g))].sort(),['pokeranch-torneio-v1','pokeranch-visitas-v1']);});
console.log(n+' testes, tudo certo');
