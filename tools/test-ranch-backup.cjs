/* Exportar e importar o rancho (PR-009 item 2), só com dados sintéticos: ida e volta, arquivo inválido ou do futuro, falta de espaço e cópia do que estava no aparelho. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8'),corta=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b)),c=vm.createContext({});
vm.runInContext(corta('/* V3_SAVE_GUARD_START */','/* V3_SAVE_GUARD_END */')+corta('/* BACKUP_CORE_START','/* BACKUP_CORE_END */'),c);
const mem=(lim=Infinity)=>{const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,removeItem:k=>m.delete(k),setItem(k,v){let n=String(v).length;for(const [a,b] of m)if(a!==k)n+=b.length;if(n>lim)throw Error('quota');m.set(k,String(v));}};};
const save=(xp,n=3)=>({version:3,residents:Object.fromEntries(Array.from({length:n},(_,i)=>['m'+i,{home:'campo',area:'lago',xp:xp+i}])),bonds:{'m0|m1':{a:'m0',b:'m1',value:-40}},dojo:[{a:'m0'}],follow:'m1'});
const diario={version:2,ids:[['m0','Um · Dratini','Dratini','johto',0]],events:[['play',[0],'campo',1798733525530]],roster:{m0:'Dratini'},vistas:[]};
const cheio=(S,e,xp)=>{S.setItem(e,JSON.stringify(save(xp)));S.setItem('pokeranch-diario-v2:'+e,JSON.stringify(diario));S.setItem('pokeranch-torneio-v1:'+e,'{"camp":{"id":"m0","nome":"Um"}}');S.setItem('pokeranch-encontros:'+e,'{"time":{"fora":[]}}');S.setItem('pokeranch-eventos-v1:'+e,'{"ult":5,"flor":{"campo":[1,2,1,9]}}');S.setItem('pokeranch-expedicoes-v1:'+e,'{"version":1,"expedicoes":{}}');};
const foto=S=>JSON.stringify([...S.m].sort()),A='pokeranch-v3:A',B='pokeranch-v3:visitante';
const S=mem();cheio(S,A,10);const X=c.RanchBackup(S),arq=JSON.stringify(X.exporta(A,null,1798733525530)),v=X.confere(arq);
assert(v.ok);assert.equal(v.moradores,3);assert.equal(v.lembrancas,1);assert(!arq.includes(':A"')&&!arq.includes('uid'),'o arquivo não leva o id da conta');
{ // perfil limpo, em outra conta: tudo igual
 const T=mem();assert(c.RanchBackup(T).troca(B,v.partes).ok);for(const [k,x] of S.m){const n=k===A?B:k.replace(A,B);assert.deepEqual(JSON.parse(T.getItem(n)),JSON.parse(x),n);}assert.equal(T.m.size,S.m.size,'perfil limpo não ganha cópias');
 assert.deepEqual(JSON.parse(JSON.stringify(c.loadV3Protected(T,B).data)),save(10));}
{ // o que está na memória vale mais que o gravado; diário antigo só entra se não houver o novo
 const e=X.exporta(A,{'pokeranch-v3':save(99)},0);assert.equal(e.partes['pokeranch-v3'].residents.m0.xp,99);S.setItem('pokeranch-diario-v1:'+A,'{"version":1,"events":[]}');assert(!X.exporta(A,null,0).partes['pokeranch-diario-v1']);S.m.delete('pokeranch-diario-v1:'+A);}
{ // por cima de um rancho que já existe: o atual vai para as cópias
 const T=mem();cheio(T,B,500);T.setItem('pokeranch-diario-v1:'+B,'{"version":1,"events":[]}');const antes=T.getItem(B),K=c.RanchBackup(T);assert(K.troca(B,v.partes).ok);assert.equal(T.getItem(B+':recovery:0'),antes);assert(T.getItem('pokeranch-diario-v2:'+B+':recovery'));assert.equal(T.getItem('pokeranch-diario-v1:'+B),null,'o diário antigo não se mistura com o importado');
 // sem lugar para outra cópia: nada muda até a pessoa baixar o rancho atual
 T.setItem(B,JSON.stringify(save(700)));T.setItem(B+':recovery:1','ocupado');const f=foto(T);let q=K.troca(B,v.partes);assert(!q.ok&&q.motivo==='copia');assert.equal(foto(T),f);assert(K.troca(B,v.partes,true).ok);assert.equal(T.getItem(B+':recovery:0'),antes);assert.equal(T.getItem(B+':recovery:1'),'ocupado');assert.equal(JSON.parse(T.getItem(B)).residents.m0.xp,10);}
{ // as visitas do quadro do Posto vão junto quando existem; sem elas nada muda
 assert(!('pokeranch-visitas-v1' in v.partes));const V={version:1,v:{m0:1798733525530},dia:'2026-12-31',notas:[]};S.setItem('pokeranch-visitas-v1:'+A,JSON.stringify(V));const q=X.confere(JSON.stringify(X.exporta(A,null,0))),T=mem();assert(q.ok&&c.RanchBackup(T).troca(B,q.partes).ok);assert.deepEqual(JSON.parse(T.getItem('pokeranch-visitas-v1:'+B)),V);
 assert(c.RanchBackup(T).troca(B,v.partes).ok);assert.equal(T.getItem('pokeranch-visitas-v1:'+B),null);assert(T.getItem('pokeranch-visitas-v1:'+B+':recovery'));S.m.delete('pokeranch-visitas-v1:'+A);}
{ // inválidos e do futuro
 const d=x=>{const o=JSON.parse(arq);x(o);return JSON.stringify(o);},ruins={invalido:['','{','[]','null','{"version":3,"residents":{}}',d(o=>{o.app='x';}),d(o=>{delete o.partes['pokeranch-v3'];}),d(o=>{o.partes['pokeranch-v3'].residents=[];}),d(o=>{o.partes['pokeranch-v3'].residents.m0=1;}),d(o=>{o.partes['pokeranch-v3'].version=2;}),d(o=>{o.partes['outra-coisa']={};}),d(o=>{o.partes['pokeranch-torneio-v1']=[];}),d(o=>{o.partes['pokeranch-diario-v2'].version=1;}),d(o=>{o.version='1';}),'{"app":"pokeranch-backup","version":1,"partes":{"__proto__":{}}}'],
  futuro:[d(o=>{o.partes['pokeranch-parte-nova']={};}),d(o=>{o.version=2;}),d(o=>{o.partes['pokeranch-v3'].version=4;}),d(o=>{o.partes['pokeranch-diario-v2'].version=3;}),d(o=>{o.partes['pokeranch-expedicoes-v1'].version=2;}),d(o=>{o.partes['pokeranch-visitas-v1']={version:2};})]};
 const f=foto(S);for(const m in ruins)for(const t of ruins[m]){const q=X.confere(t);assert.equal(q.ok,false,t.slice(0,90));assert.equal(q.motivo,m,t.slice(0,90));}assert.equal(foto(S),f);}
{ // não cabe: volta tudo como estava
 const T=mem();cheio(T,B,1);const K=c.RanchBackup(T),g={...v.partes,'pokeranch-v3':save(1,4000)};let f=foto(T);const n=[...T.m.values()].join('').length,L=mem(n*2+2000);T.m.forEach((x,k)=>L.setItem(k,x));const q=c.RanchBackup(L).troca(B,g);assert(!q.ok&&q.motivo==='espaco');for(const [k,x] of T.m)assert.equal(L.getItem(k),x,k);assert.equal(foto(T),f);}
console.log('OK: ida e volta idêntica em perfil limpo, cópia do rancho atual, dois espaços respeitados, 20 arquivos recusados sem mudar nada, falta de espaço desfaz tudo.');
