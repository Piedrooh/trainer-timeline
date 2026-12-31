// Ficha do morador: função pura (estado -> ficha) contra o motor V3 de verdade. node tools/test-ranch-ficha.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),R=path.resolve(__dirname,'..');
const F=require('../ficha/ficha.js'),source=fs.readFileSync(R+'/tools/tt.js','utf8'),engine=fs.readFileSync(R+'/tools/ranch-v3-engine.js','utf8');
const html=fs.readFileSync(R+'/rancho.html','utf8'),D=JSON.parse(html.match(/id="reserva-dados">(.*?)<\/script>/s)[1]);
const c={};vm.runInNewContext(engine+'\n'+source.slice(source.indexOf('var PERFIS ='),source.indexOf('  var worldGraph=')),c);
const graph=Object.fromEntries(Object.entries(D.cenas).map(([a,v])=>[a,Object.values(v.saidas).map(v=>v[0])]));
let now=new Date(2026,11,31,12).getTime();const novo=()=>c.RanchV3(c.PERFIS,{world:graph,now:()=>now,random:()=>.4});
const hoje='2026-12-31',mon=(id,x={})=>({id,r:id+' · Eevee',a:'campo',nature:'Jolly',eq:'kanto',...x});
const ficha=(m,V,x={})=>F.fichaDoMorador(m,{foto:V.snapshot(),mons:x.mons||[m],entradas:x.entradas||[],hoje,frase:e=>e.frase||e.type});
const teste=[];const t=(n,f)=>{f();teste.push(n);};
const igual=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));

t('25 Natures',()=>{const N=Object.keys(c.PERFIS);assert.equal(N.length,25);const V=novo();
  N.forEach((nature,i)=>{const m=mon('n'+i,{nature});V.state(m);V.touch(m);for(const act of ['walk','rest','social','fight']){now+=60e3;V.tick(m,{activity:act,hour:12,weather:'chuva'});
    const f=ficha(m,V);assert.equal(f.nature,nature);assert(Object.values(F.NOME).includes(f.humor));assert(f.rosto.length&&f.rosto.every(e=>F.EMO.includes(e)));assert(f.coracoes>=0&&f.coracoes<=5&&Number.isInteger(f.coracoes));}});});
t('novo, sem registro no motor, não cria registro',()=>{const V=novo(),m=mon('novo'),antes=JSON.stringify(V.snapshot()),f=ficha(m,V);
  assert.equal(JSON.stringify(V.snapshot()),antes);assert(!V.snapshot().residents.novo);
  igual([f.nome,f.especie,f.casa,f.agora,f.emCasa,f.humor,f.coracoes,f.vitorias,f.derrotas,f.amigos,f.rivais,f.lembrancas],['novo','Eevee','campo','campo',true,'Normal',1,0,0,[],[],[]]);
  V.state(m);igual({...ficha(m,V),x:0},{...f,x:0});});   // e é igual ao de quem o motor acabou de registrar
t('abrir não muda nada',()=>{const V=novo(),mons=['a','b','c'].map(id=>mon(id));mons.forEach(m=>V.state(m));V.finishDojo(mons[0],mons[1],4);const e=[{type:'dojo',day:hoje,time:1,people:[{id:'a'}]}],p=JSON.stringify([V.snapshot(),mons,e]);
  for(let i=0;i<50;i++)mons.forEach(m=>ficha(m,V,{mons,entradas:e}));assert.equal(JSON.stringify([V.snapshot(),mons,e]),p);
  const cong=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(cong);Object.freeze(o);}return o;};F.fichaDoMorador(cong(mons[0]),cong({foto:V.snapshot(),mons,entradas:e,hoje,frase:null}));});
t('evoluído: mesmo ID, espécie nova, história mantida',()=>{const V=novo(),a=mon('spyro',{r:'Spyro · Dratini',dr:1}),b=mon('amigo',{am:['spyro']});V.state(a);for(let i=0;i<20;i++){now+=13e3;V.touch(a);}V.finishDojo(a,b,3);
  const antes=ficha(a,V,{mons:[a,b]}),n={...a,nm:'Spyro · Dragonair',diarySpecies:'Dragonair',ret:'x/Normal.png'},f=ficha(n,V,{mons:[n,b],entradas:[{type:'evolution',day:hoje,time:9,people:[{id:'spyro'}],frase:'Dratini evoluiu para Dragonair.'}]});
  assert.equal(f.nome,'Spyro');assert.equal(f.especie,'Dragonair');assert.equal(antes.especie,'Dratini');assert.equal(f.coracoes,antes.coracoes);assert.equal(f.vitorias,1);igual(f.amigos.map(x=>x.id),['amigo']);assert.equal(f.lembrancas.length,1);});
t('corações por faixa de 20',()=>{for(const [v,n] of [[0,0],[19,0],[20,1],[39.9,1],[40,2],[60,3],[80,4],[99.9,4],[100,5]]){const m=mon('x');assert.equal(F.fichaDoMorador(m,{foto:{residents:{x:{home:'campo',area:'campo',mood:'calm',affinity:v}},bonds:{}},hoje}).coracoes,n);}});
t('amigos e rivais: regras do rancho, até 3, sem repetir',()=>{
  const eu=mon('eu',{am:['a1','a2'],ri:['r1']}),l=[eu,mon('a1'),mon('a2'),mon('r1'),mon('b1'),mon('b2'),mon('b3'),mon('ri2',{ri:['eu']}),mon('nada'),mon('npc',{npc:1,ri:['eu']})],bonds={};
  const b=(id,v)=>bonds[id]={a:v>0?'eu':id,b:v>0?id:'eu',value:v};b('b1',24);b('b2',90);b('b3',-31);b('nada',23);b('a2',-80);b('sumiu',99);
  const f=F.fichaDoMorador(eu,{foto:{residents:{},bonds},mons:l,hoje});
  igual(f.amigos.map(x=>x.id),['a1','b2','b1']);   // o declarado primeiro, depois o vínculo mais forte; a2 virou rival
  igual(f.rivais.map(x=>x.id),['r1','ri2','a2']);assert(!f.rivais.some(x=>x.id==='npc'));});
t('dragões: todos rivais, mostra 3 e o declarado fora do tipo vem antes',()=>{const l=Array.from({length:11},(_,i)=>mon('d'+i,{dr:1})),k=mon('krook',{ri:['d0']}),f=F.fichaDoMorador(l[0],{foto:{residents:{},bonds:{q:{a:'d0',b:'d7',value:60}}},mons:[...l,k],hoje});
  igual(f.rivais.map(x=>x.id),['krook','d1','d2']);assert.equal(f.amigos.length,0);});
t('lembranças: as 5 mais recentes dele, com o dia',()=>{const m=mon('m'),e=[['2026-12-31',90],['2026-12-31',95],['2026-12-30',80],['2026-12-29',70],['2026-01-02',5],['2025-12-31',2],['2026-12-31',99,'outro']].map(([day,time,id])=>({day,time,type:'t'+time,people:[{id:id||'m'},{id:'z'}]}));
  igual(F.fichaDoMorador(m,{entradas:e,hoje,frase:x=>x.type}).lembrancas.map(x=>x.dia+' '+x.texto),['Hoje t95','Hoje t90','Ontem t80','29 dez t70','2 jan t5']);assert.equal(F.fichaDia('2025-12-31',hoje),'31 dez 2025');assert.equal(F.fichaDia('2026-12-31','2027-01-01'),'Ontem');assert.equal(F.fichaDia('lixo',hoje),'');});
t('o nome é o do retrato: um para cada um dos 16, e o da ficha é o do que está na tela',()=>{const nomes=Object.values(F.NOME);igual(Object.keys(F.NOME).sort(),[...F.EMO].sort());assert.equal(new Set(nomes).size,16);const usados=new Set();
  for(const mood of ['calm','happy','curious','excited','lonely','tired','uncomfortable','frustrated'])for(const lastEvent of ['','dojo','encounter','trainer','play','travel','follow'])for(const energy of [5,50])for(const area of ['campo','dojo']){
    const r={mood,lastEvent,energy,affinity:50,area,home:'campo'},l=F.fichaRosto(r),f=F.fichaDoMorador(mon('x'),{foto:{residents:{x:r},bonds:{}},hoje});assert(l.length);usados.add(l[0]);for(const e of l)assert(F.EMO.includes(e)&&!['Sad','Pain','Teary-Eyed','Crying'].includes(e));assert.equal(f.humor,F.NOME[l[0]]);}
  assert.equal(usados.size,11);const ex=(mood,lastEvent,x={})=>F.fichaRosto({mood,lastEvent,energy:50,area:'campo',home:'campo',...x})[0];
  igual([ex('excited','dojo'),ex('frustrated','dojo'),ex('frustrated','encounter'),ex('calm','',{area:'dojo'})],['Joyous','Angry','Shouting','Determined']);
  assert.equal(F.fichaTem(['Joyous','Happy'],1),'Normal');assert.equal(F.fichaTem(['Joyous','Happy'],3),'Happy');assert.equal(F.fichaTem(['Joyous','Happy'],7),'Joyous');});
t('todos os moradores do rancho',()=>{const V=novo(),mons=D.mons.filter(m=>m.id&&!m.npc),ret=JSON.parse(fs.readFileSync(R+'/ficha/retratos.json'));V.setRoster(mons);const antes=JSON.stringify(V.snapshot());
  for(const m of mons){const f=ficha(m,V,{mons});assert(f.nome&&f.casa===m.a&&f.amigos.length<=3&&f.rivais.length<=3);assert(ret[m.id]&&ret[m.id][1]&1&&fs.existsSync(R+'/img/ficha/'+ret[m.id][0]),m.id);}
  assert.equal(JSON.stringify(V.snapshot()),antes);assert.equal(ficha(mons.find(m=>m.id==='scizor'),V,{mons}).rivais.length,3);assert.equal(ficha(D.mons.find(m=>m.npc)||{npc:1},V),null);});
t('retratos fora da instalação do sw.js',()=>assert(!fs.readFileSync(R+'/sw.js','utf8').includes('img/ficha/')));
console.log('OK: '+teste.length+' testes da ficha: '+teste.join('; '));
