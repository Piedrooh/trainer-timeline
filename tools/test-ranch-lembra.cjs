/* Memória dos Pokémon (1/1/2027): node tools/test-ranch-lembra.cjs */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),R=path.resolve(__dirname,'..');
const src=fs.readFileSync(R+'/tools/tt.js','utf8'),F=require('../ficha/ficha.js'),c=vm.createContext({setTimeout,clearTimeout});
vm.runInContext(src.slice(src.indexOf('/* LEMBRA_CORE_START'),src.indexOf('/* LEMBRA_CORE_END */')),c);vm.runInContext(src.match(/  var ROSTO=[^\n]*/)[0],c);
const L=c.RanchLembra(),MIN=6e4,DIA=864e5,t=1e12,e=(type,ids,ha,x={})=>({type,people:ids.map(id=>({id})),time:t-ha,from:'',...x});
// memória: de 10 min a 3 dias, só no lugar certo, a mais nova primeiro
assert.equal(L.memoria('a',[],t,'campo'),null);
assert.equal(L.memoria('a',[e('race',['a'],5*MIN)],t,'campo'),null);
assert.equal(L.memoria('a',[e('race',['a'],11*MIN)],t,'campo'),'race');
assert.equal(L.memoria('a',[e('race',['a'],11*MIN)],t,'lago'),null);
assert.equal(L.memoria('a',[e('race',['a'],4*DIA)],t,'campo'),null);
assert.equal(L.memoria('b',[e('race',['a'],DIA)],t,'campo'),null);
assert.equal(L.memoria('a',[e('race',['a'],DIA),e('play',['a'],2*DIA)],t,'lago'),'play');
assert.equal(L.memoria('b',[e('team',['a','b','c'],DIA)],t,'vale'),'team');
// o que não foi vivido com o treinador não vira memória dele: batalha solta, visita, reencontro, evolução
for(const k of ['dojo' /* luta deles, sem from */,'visit','encounter','evolution','constructor'])assert.equal(L.memoria('a',[e(k,['a','b'],DIA)],t,'dojo'),null,k);
assert.equal(L.memoria('a',[e('tourney',['a','b'],DIA,{from:'torcida'})],t,'dojo'),'tourney');
assert.equal(L.memoria('b',[e('tourney',['a','b'],DIA,{from:'torcida'})],t,'dojo'),null);
assert.equal(L.memoria('a',[e('tourney',['a','b'],DIA)],t,'dojo'),null);
// retribuição: só depois de carinho ou brincadeira, e nunca cobra quem nunca foi visitado
for(const r of [{lastTouch:0,lastPlay:0},{},{lastTouch:t-MIN},{lastPlay:t-21*60*MIN},{lastPlay:t+DIA}])assert(!L.carinho(r,t));
assert.equal(L.carinho({lastTouch:t-4*MIN},t),t-4*MIN);assert.equal(L.carinho({lastPlay:t-19*60*MIN},t),t-19*60*MIN);
// o mesmo carinho não é retribuído duas vezes; um novo é
assert(!L.carinho({lastTouch:t-4*MIN},t,t-4*MIN));assert.equal(L.carinho({lastTouch:t-4*MIN,lastPlay:0},t,t-DIA),t-4*MIN);
// do Dojo, só a luta que o treinador jogou; das gomas, só um do time por dia
assert.equal(L.memoria('b',[e('dojo',['a','b'],DIA,{from:'treino'})],t,'lago'),'dojo');
assert.equal(L.memoria('a',[e('team',['a','b'],DIA),e('play',['a'],2*DIA)],t,'vale',1),'play');
// humor da luta: passa em 5 minutos, e outro acontecimento encerra antes
const r=(mood,lastEvent,ha)=>({mood,lastEvent,lastEmotion:t-ha});
assert.equal(L.luta(r('frustrated','dojo',4*MIN),t),'perdeu');assert.equal(L.luta(r('excited','dojo',0),t),'venceu');
assert.equal(L.luta(r('frustrated','dojo',5*MIN),t),'');assert.equal(L.luta(r('frustrated','encounter',0),t),'');assert.equal(L.luta(r('happy','trainer',0),t),'');assert.equal(L.luta(null,t),'');
// toda família tem um rosto para a derrota, o mesmo no balão e na ficha, e nenhum pede cuidado
for(const fam of ['ag','fi','tr','cu','ge','re','ar']){const b=L.rosto('perdeu',fam),f=F.fichaRosto({mood:'frustrated',lastEvent:'dojo'},fam);assert.equal(c.ROSTO[b][0],f[0],fam);assert(!/Sad|Pain|Crying|Teary/.test(c.ROSTO[b].join()+f.join()));}
assert.equal(L.rosto('perdeu',undefined),'cansado');assert.equal(L.rosto('venceu','re'),'musica');assert.equal(L.rosto('','re'),'');
// no motor: o resultado fica, e o carinho resolve na hora
{const E={};let n=1e9;vm.runInNewContext(fs.readFileSync(R+'/tools/ranch-v3-engine.js','utf8'),E);const S=E.RanchV3({},{now:()=>n,random:()=>.4}),a={id:'a',a:'campo'},b={id:'b',a:'campo'};
 S.state(a).social=S.state(b).social=60;S.finishDojo(a,b,3);n+=4*MIN;S.tick(a,{});S.tick(b,{});assert.equal(L.luta(S.state(b),n),'perdeu');assert.equal(L.luta(S.state(a),n),'venceu');
 S.touch(b);assert.equal(L.luta(S.state(b),n),'');n+=2*MIN;S.tick(a,{});assert.equal(L.luta(S.state(a),n),'');
 const antes=JSON.stringify(S.snapshot());L.carinho(S.state(b),n);L.luta(S.state(b),n);assert.equal(JSON.stringify(S.snapshot()),antes);}
// um encontro bom depois da luta vale os 45 segundos de sempre, não os 5 minutos
{const E={};let n=1e9;vm.runInNewContext(fs.readFileSync(R+'/tools/ranch-v3-engine.js','utf8'),E);const S=E.RanchV3({},{now:()=>n,random:()=>.4}),a={id:'a',a:'campo'},b={id:'b',a:'campo'};
 S.state(a).social=S.state(b).social=50;S.finishDojo(a,b,3);S.state(b).mood='happy';S.state(b).lastEmotion=n;S.state(b).social=50;n+=6e4;S.tick(b,{});assert.notEqual(S.state(b).mood,'happy');}
// os dois já tinham lutado sozinhos hoje: a luta jogada vale por cima, sem repetir no Diário
{vm.runInContext(src.slice(src.indexOf('function RanchDiaryStore(io){'),src.indexOf('function RanchDiaryRivals(')),c);let n=t,g={};const d=c.RanchDiaryStore({now:()=>n,storage:{getItem:k=>g[k]??null,setItem:(k,v)=>{g[k]=v;},removeItem:k=>{delete g[k];}}}),a={id:'a',nm:'A',r:'A'},b={id:'b',nm:'B',r:'B'};
 d.scope('x');assert(d.record('dojo',[a,b],'dojo'));n+=MIN;assert.equal(d.record('dojo',[a,b],'dojo'),false);assert.equal(L.memoria('a',d.entries(),n+DIA,'vale'),null);
 n+=MIN;assert(d.record('dojo',[a,b],'dojo',{from:'treino'}));assert.equal(d.record('dojo',[a,b],'dojo',{from:'treino'}),false);assert.equal(d.entries().length,1);assert.equal(L.memoria('a',d.entries(),n+DIA,'vale'),'dojo');
 d.flush();const d2=c.RanchDiaryStore({now:()=>n,storage:{getItem:k=>g[k]??null,setItem(){},removeItem(){}}});d2.scope('x');assert.equal(d2.entries()[0].from,'treino');}
// a interface não grava no save nem dá amizade
const ui=src.slice(src.indexOf('/* LEMBRA_UI_START'),src.indexOf('/* LEMBRA_UI_END */'));
assert(!/salvaV3|nuvemLogo|diarioEvento|V3\.(touch|play|stroll|relate|training)/.test(ui));
assert(src.includes("'pokeranch-lembra:'")&&!/PARTES=\{[^}]*pokeranch-lembra/.test(src),'o que já aconteceu hoje não entra no save da conta');
console.log('ok memória, retribuição e humor da luta');
