// Read-only Compêndio projection from the actual expedition registry.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'tools/tt.js'),'utf8');
const core=src.slice(src.indexOf('/* COMPENDIO_CORE_START'),src.indexOf('/* COMPENDIO_CORE_END'));
const project=vm.runInNewContext(core+'\nRanchCompendium');
const {Expedicoes,registroExpedicoes}=require('../expedicoes/expedicoes.js');
const catalog=require('../expedicoes/catalogo.json'),abilities=require('../expedicoes/aptidoes.json');
const data=new Map(),io={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
const model=Expedicoes(catalog,abilities,null),A='pokeranch-v3:beta:A',B='pokeranch-v3:beta:B';
function view(scope){const r=registroExpedicoes(io,scope,model).read();if(!r.ok)return null;model.carrega(r.data);return JSON.parse(JSON.stringify(project(model)));}
const empty=view(A);
assert.deepEqual(empty,{relics:[],decorations:[],hidden:true});
assert.equal(data.size,0);
const reg=registroExpedicoes(io,A,model),gruta=catalog.expedicoes.find(e=>e.id==='gruta-da-nascente'),galerias=catalog.expedicoes.find(e=>e.id==='galerias-dos-fosseis');
const companion={id:'morador-1',nome:'Gota',especie:'Squirtle',chave:abilities.habilidades.dive[0]},time=Date.UTC(2026,11,31,14);
assert(reg.update(gruta.id,gruta.descobertas[0].id,companion,time).novo);
const before=data.get('pokeranch-expedicoes-v1:'+A);
const found=view(A);
assert.equal(found.relics.length,1);
assert.equal(found.relics[0].nome,'Pérola de água doce');
assert.equal(found.relics[0].com.id,'morador-1');assert.equal(found.relics[0].com.nome,'Gota');assert.equal(found.relics[0].com.especie,'Squirtle');
assert.equal(found.relics[0].em,time);
assert(!JSON.stringify(found).includes('Amonite')&&!JSON.stringify(found).includes('amonite')&&!JSON.stringify(found).includes('Folha dourada')&&!JSON.stringify(found).includes('folha.png'));
assert.equal(data.get('pokeranch-expedicoes-v1:'+A),before,'render must not write');
assert(!reg.update(gruta.id,gruta.descobertas[0].id,{...companion,nome:'Evolution',especie:'Blastoise'},time+86400000).novo);
assert.equal(data.get('pokeranch-expedicoes-v1:'+A),before,'repeat/evolution must not alter history');
assert.equal(view(A).relics[0].com.especie,'Squirtle');
assert.deepEqual(view(B),empty);assert.deepEqual(view(A),found,'account re-entry');
const Bkey='pokeranch-expedicoes-v1:'+B;
for(const raw of ['{','{"version":2,"expedicoes":{}}','{"version":1,"expedicoes":{"gruta-da-nascente":{"visitou":1,"descobertas":{"perola-de-agua-doce":{"em":"invalid","com":null}}}}}']){
 data.set(Bkey,raw);assert.equal(view(B),null);assert.equal(data.get(Bkey),raw);assert.deepEqual(view(A),found);
}
// A legacy record with no historical companion may appear but cannot fabricate one.
const old=JSON.stringify({version:1,expedicoes:{[galerias.id]:{visitou:time,descobertas:{[galerias.descobertas[0].id]:{em:time,com:null}}}}});
data.set(Bkey,old);assert.equal(view(B).relics[0].com,null);
// Forward-compatible earned decoration metadata: only actual achada and exact state is shown.
const reward={achada:true,id:'mini-test',nome:'Mini fonte',texto:'Teste',sprite:{img:'img/expedicoes/mini.png',w:32,h:32},em:time,com:null,recompensa:{tipo:'decoracao',estado:'desbloqueada'}};
const hiddenReward={...reward,achada:false,id:'secret',nome:'Nome proibido'};
const malformed={...reward,id:'bad',em:'bad'};
const simulated={lista:()=>[{id:'dungeon',nome:'Gruta',lugar:'Lago',cena:{baixo:'img/expedicoes/gruta-chegada.webp'}}],progresso:()=>({descobertas:[reward,reward,hiddenReward,malformed]})};
const future=JSON.parse(JSON.stringify(project(simulated)));
assert.equal(future.decorations.length,1);assert.equal(future.relics.length,0);assert.equal(future.hidden,true);
assert(!JSON.stringify(future).includes('Nome proibido'));
const spoof=JSON.parse(JSON.stringify(project({...simulated,progresso:()=>({descobertas:[{...reward,sprite:{img:'https://unsafe.example/secret.png',w:16,h:16}}]})})));
assert.equal(spoof.decorations[0].sprite,null);
console.log('OK Compêndio: empty, real first discovery/date/companion, no spoilers, no writes, duplicate/evolution history, isolated accounts, corrupt/future bytes, legacy metadata, reward projection.');
