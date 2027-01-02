const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8');
const core=source.slice(source.indexOf('/* DIARY_CORE_START'),source.indexOf('/* DIARY_CORE_END'));
let now=new Date(2026,11,31,11).getTime(),writes=0,callbacks=0,fail=false;
const data=new Map(),storage={getItem:k=>data.get(k),setItem(k,v){if(fail)throw Error('quota');writes++;data.set(k,v)}};
const ctx=vm.createContext({Date,Math,JSON,Map,Set,Object,Array,Number,String,localStorage:storage,setTimeout:()=>1,clearTimeout:()=>{},DESC:false,V3ready:true,document:{hidden:false},sceneSerial:1,ATUAL:'campo',V3scope:'test-a',EU:null,COMP:null,espacoEu:()=>25});
vm.runInContext(core,ctx);
const d=ctx.RanchDiaryStore({now:()=>now,storage,changed:()=>callbacks++});
const resident=(id,r,a='campo',extra={})=>({id,r,a,eq:'sinnoh',at:['img/reserva/a/atlas/test.png',100,100],w:[20,20,0,0,0,0],...extra});
const a=resident('a','Ágata · Dratini','lago',{dr:1,diarySpecies:'Dratini'}),b=resident('b','Bravo · Dragonite','vale',{dr:1,ri:['a']}),c=resident('c','Céu · Pidgeot','floresta',{ri:['a']}),npc=resident('npc','NPC','campo',{npc:1,dr:1});
assert(!d.record('walk',[a],'lago'));d.scope('account-a');d.observe([a,b,c,npc]);assert.equal(d.entries().length,0);
assert(d.record('visit',[a],'campo'));assert(!d.record('visit',[a],'campo'));assert(!d.record('visit',[a],'lago'));
assert(d.record('walk',[a],'campo'));assert(!d.record('walk',[a],'campo'));assert(!d.record('walk',[npc],'campo'));
assert(d.record('encounter',[a,b],'campo'));assert(!d.record('encounter',[b,a],'campo'));
assert(d.record('dojo',[a,b],'dojo'));assert(d.record('play',[a],'campo'));assert(!d.record('play',[a],'campo'));
a.r='Nova alcunha · Dratini';d.observe([a]);assert.equal(d.entries().length,5);
a.diarySpecies='Dragonair';a.r='Nova alcunha · Dragonair';d.observe([a]);assert.equal(d.entries().length,6);assert.equal(d.entries().find(e=>e.type==='evolution').from,'Dratini');
const first=d.entries()[0];assert(d.favorite(first.id));assert(d.flush());assert.equal(writes,1);
d.scope('account-b');assert.equal(d.entries().length,0);d.observe([a]);assert.equal(d.entries().length,0);assert(d.record('play',[b],'campo'));d.scope('account-a');assert.equal(d.entries().length,6);assert(d.entries().find(e=>e.id===first.id).favorite);
now+=86400000;assert(d.record('walk',[a],'campo'));assert(!d.record('visit',[a],'campo'));assert(d.record('play',[a],'campo'));
fail=true;assert(!d.flush());assert(d.error());fail=false;assert(d.flush());assert(!d.error());
d.scope('visitante');assert.equal(d.entries().length,0);
data.set('corrupt','{');d.scope('corrupt');assert(d.error());assert.equal(d.entries().length,0);
const snap={residents:{a:{area:'jardim'}},bonds:{one:{a:'a',b:'b',value:-50},two:{a:'b',b:'c',value:-30},three:{a:'a',b:'npc',value:-50},four:{a:'a',b:'gone',value:-70}}};
const p=ctx.RanchDiaryRivals([a,b,c,npc],snap,'',0,20);assert.equal(p.pairs.length,3);assert.equal(p.pairs.find(x=>x.reason==='dragon').areaA,'vale');assert(p.pairs.some(x=>x.reason==='explicit'));assert(p.pairs.some(x=>x.reason==='bond'));assert(!p.more);
assert.equal(ctx.RanchDiaryRivals([a,b,c,npc],snap,'ceu',0,20).pairs.length,2);
const many=Array.from({length:500},(_,i)=>resident('dr'+i,'Dragon '+i,'vale',{dr:1}));
let t=performance.now(),page=ctx.RanchDiaryRivals(many,{},'',0,20);assert.equal(page.pairs.length,20);assert(page.more);
assert(!ctx.RanchDiaryRivals(many,{},'not present',0,20).more);
const last=ctx.RanchDiaryRivals(many,{},'dragon 499',0,20);assert.equal(last.pairs.length,20);assert(last.pairs.every(p=>p.a.id==='dr499'||p.b.id==='dr499'));
const page2=ctx.RanchDiaryRivals(many,{},'',20,20);assert(!page2.pairs.some(x=>page.pairs.some(y=>x.a.id===y.a.id&&x.b.id===y.b.id)));
console.log('500 dragões, busca e duas páginas:',Math.round(performance.now()-t),'ms');
const ui=source.slice(source.indexOf('/* DIARY_UI_START'),source.indexOf('  function criaDiario(){'));
vm.runInContext(ui,ctx);ctx.diarioStore.scope('walktest');ctx.COMP={m:b,segue:1,x:0,y:0};ctx.EU={x:0,y:0};
for(let i=0;i<9;i++){const x=ctx.EU.x;ctx.EU.x+=10;ctx.COMP.x=ctx.EU.x-20;ctx.diarioCaminha(ctx.EU,x,0,.1);}
assert.equal(ctx.diarioStore.entries().length,1);
ctx.sceneSerial++;ctx.EU.x=1000;ctx.COMP.x=980;ctx.diarioCaminha(ctx.EU,0,0,.1);assert.equal(ctx.diarioStore.entries().length,1);
ctx.ATUAL='jardim';ctx.document.hidden=true;ctx.diarioEvento('play',[b],'campo');assert.equal(ctx.diarioStore.entries().length,1);
ctx.document.hidden=false;ctx.DESC=true;ctx.diarioEvento('play',[b],'campo');assert.equal(ctx.diarioStore.entries().length,1);
{ // encontro de equipes: até 8 Pokémon, um por time por dia, e volta igual do armazenamento
 const m={},io={storage:{getItem:k=>m[k]||null,setItem:(k,v)=>{m[k]=v;}}},t=Array.from({length:9},(_,i)=>({id:'t'+i,r:'Nome'+i+' · Especie',eq:'x'})),A=ctx.RanchDiaryStore(io);A.scope('t');
 assert.equal(A.record('team',t,'centro',{from:'Time de X'}),false);assert(A.record('team',t.slice(0,8),'centro',{from:'Time de X'}));assert.equal(A.record('team',t.slice(0,5),'lago',{from:'Time de X'}),false);assert(A.record('team',t.slice(0,2),'centro',{from:'Time de Y'}));
 assert.equal(A.record('encounter',t.slice(0,3),'centro'),false);A.flush();const B=ctx.RanchDiaryStore(io);B.scope('t');assert.deepEqual(B.entries().map(e=>e.from+e.people.length).sort().join(),'Time de X8,Time de Y2');}
assert(source.includes("V3.finishDojo(f.winner.m,f.loser.m,f.rounds);diarioEvento('dojo'"));
assert(source.includes("if(entrada&&postoArrive(m,destino,entrada,r.area))diarioEvento('visit'")); // record only after successful arrival, including Posto layout tagging
assert(source.includes("return V3.arrive(m,area,entry,'field',hint);"));
assert(source.includes("return V3.arrive(m,area,entry);"));
assert(source.includes("diarioUI&&diarioUI.shown()"));
{ // PR-009: v1 de 2.000 eventos migra sem perder nada e encolhe pelo menos 60%
 const tipos=['walk','play','train','dojo','encounter','visit','evolution','tourney'],areas=['campo','lago','vale','floresta','jardim'],t0=new Date(2026,0,3,10).getTime(),ev=[],vis=new Set();
 const pessoa=(i,v)=>({id:'morador-'+i,name:(v?'Nome novo ':'Apelido ')+i+' · Especie'+i,species:'Especie'+i,card:'sinnoh',sprite:i%9?['img/reserva/a/atlas/especie-'+i+'-a17c9b14.png',512,384,32,40,0,28,24]:null});
 for(let n=0;ev.length<2000;n++){const type=tipos[n%tipos.length],i=n%78,j=(n*7+3)%78===i?(i+1)%78:(n*7+3)%78,time=t0+n*36e5*3.1,dt=new Date(time),day=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0'),area=areas[n%5];if(type==='visit'){const k=i+area;if(vis.has(k))continue;vis.add(k);}
  ev.push({id:'x',type,people:['dojo','encounter','tourney'].includes(type)?[pessoa(i,n>900),pessoa(j,n>900)]:[pessoa(i,n>900)],area,time,day:n===17?'2026-01-01':day,favorite:n%50===0,from:type==='evolution'?'Antes':'',to:type==='evolution'?'Depois':type==='tourney'?'T'+n:''});}
 const v1=JSON.stringify({version:1,events:ev,roster:{'morador-1':'Especie1'}}),mk=(ini,lim=Infinity)=>{const m=new Map(Object.entries(ini));return {m,getItem:k=>m.has(k)?m.get(k):null,setItem(k,v){let n=v.length;for(const [a,b] of m)if(a!==k)n+=b.length;if(n>lim)throw Error('quota');m.set(k,v);},removeItem:k=>m.delete(k)};};
 const limpa=l=>JSON.parse(JSON.stringify(l)),abre=(S,k='v2:A',a='v1:A')=>{const x=ctx.RanchDiaryStore({now:()=>t0+4e10,storage:S});x.scope(k,a);return x;};
 const S=mk({'v1:A':v1}),x=abre(S),antes=limpa(x.entries());assert.equal(antes.length,2000);
 const esp=ev.map(e=>[e.type,e.time,e.day,e.area,e.favorite,e.from,e.to,e.people]).sort((a,b)=>b[1]-a[1]);assert.deepEqual(antes.map(e=>[e.type,e.time,e.day,e.area,e.favorite,e.from,e.to,e.people]),limpa(esp));
 assert(S.m.has('v1:A'),'o v1 só sai depois de o v2 estar gravado');assert(x.flush());assert(!S.m.has('v1:A'));
 const v2=S.m.get('v2:A');assert(v2.length<=v1.length*.4,'encolheu só para '+v2.length+' de '+v1.length);assert.equal(JSON.parse(v2).ids.length,new Set(ev.flatMap(e=>e.people.map(p=>JSON.stringify(p)))).size);
 const y=abre(S);assert.deepEqual(limpa(y.entries()),antes);assert.equal(y.size(),v2.length);
 // apelido novo cria identidade nova e não reescreve a antiga
 const m1=resident('morador-1','Outro · Especie1');assert(y.record('play',[m1],'campo'));y.flush();assert.equal(JSON.parse(S.m.get('v2:A')).ids.length,JSON.parse(v2).ids.length+1);assert(abre(S).entries().some(e=>e.people[0].name==='Apelido 1 · Especie1'));
 // sem espaço para os dois formatos ao mesmo tempo, e sem espaço nem para o v2
 const A=mk({'v1:A':v1},v1.length+1000),a1=abre(A);assert(a1.flush());assert(!A.m.has('v1:A')&&A.m.has('v2:A'));assert.equal(abre(A).entries().length,2000);
 const B=mk({'v1:A':v1});const b1=abre(B);B.setItem=(k,v)=>{if(k==='v2:A')throw Error('quota');B.m.set(k,v);};assert(!b1.flush());assert.equal(B.m.get('v1:A'),v1);assert(b1.error());
 // site antigo de volta e depois novo de novo: as duas partes se juntam
 const C=mk({'v2:A':v2,'v1:A':JSON.stringify({version:1,events:[{type:'play',people:[pessoa(5)],area:'campo',time:t0+3e10,day:'2026-12-20',favorite:false,from:'',to:''}],roster:{}})});assert.equal(abre(C).entries().length,2001);
 // versão do futuro ou arquivo estragado: nada é perdido
 const F=mk({'v2:A':'{"version":9,"events":[]}'}),f=abre(F);assert(f.error());f.record('play',[m1],'campo');assert(!f.flush());assert.equal(F.m.get('v2:A'),'{"version":9,"events":[]}');
 const Q=mk({'v2:A':'{"version":2,"ev'}),q=abre(Q);assert(q.error());q.record('play',[m1],'campo');assert(q.flush());assert.equal(Q.m.get('v2:A:recovery'),'{"version":2,"ev');
 // arquivar: baixa primeiro, remove depois, favoritas ficam e a primeira visita não volta a ser primeira
 const z=abre(S),alvo=Math.round(z.size()/2),l=z.antigas(alvo),arq=JSON.parse(JSON.stringify(z.arquivo(l))),tot=z.entries().length;assert(l.length>200&&l.every(e=>!e.favorite));assert.equal(z.entries().length,tot,'gerar o arquivo não remove nada');assert.equal(arq.events.length,l.length);
 assert(z.arquiva(l));assert.equal(z.entries().length,tot-l.length);assert.equal(z.entries().filter(e=>e.favorite).length,antes.filter(e=>e.favorite).length);assert(z.size()<=alvo*1.15,z.size()+' > '+alvo);
 const vi=l.find(e=>e.type==='visit'),w=abre(S);assert(!w.record('visit',[resident(vi.people[0].id,'X · Y','outra')],vi.area));
 const G=mk({'v2:A':v2}),g=abre(G);G.setItem=()=>{throw Error('quota');};assert(!g.arquiva(g.antigas(1000)));assert.equal(g.entries().length,2000);
 console.log('v1 de 2.000 eventos: '+v1.length+' → v2: '+v2.length+' caracteres ('+Math.round(100-100*v2.length/v1.length)+'% a menos)');
}
console.log('OK: memórias reais, deduplicação, evolução, isolamento, favoritos, quota, visitantes, rivalidades explícitas/dinâmicas/dragões, paginação, movimento real, modo descanso, formato v2, migração do v1 e arquivamento.');
