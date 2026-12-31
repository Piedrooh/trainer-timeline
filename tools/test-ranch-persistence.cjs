const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
function memory(){const m=new Map();return {m,getItem(k){return m.has(k)?m.get(k):null;},setItem(k,v){m.set(k,String(v));}};}
const store=memory(),cache=new Map();let mode='good',project='synthetic',requests=0,corpo='<AnimData/>',espera=null;
const makeDoc=(id,key,value)=>({name:'synthetic/'+id,fields:{[key]:{stringValue:value}}});
const sprite='https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/0001/AnimData.xml';
function ctx(){return vm.createContext({TT_FB:{projectId:project,apiKey:'synthetic'},localStorage:store,URL,Response,setTimeout,Error,fetch:async url=>{
 const u=new URL(url);requests++;
 if(u.hostname==='raw.githubusercontent.com'){if(espera)await espera;if(mode==='offline')throw Error('offline');return mode==='erro'?new Response('x',{status:500}):new Response(corpo);}
 assert.equal(u.hostname,'firestore.googleapis.com');const col=u.pathname.split('/').pop(),page=u.searchParams.has('pageToken');
 if(mode==='offline'||mode==='partial'&&col==='time'&&page||mode==='editFail'&&col==='edicoes')throw Error('offline');
 if(mode==='empty')return Response.json({});
 if(col==='time')return Response.json(page?{documents:[makeDoc('second','nome','Bulbasaur')]}:{documents:[makeDoc('one','nome','Tangela')],nextPageToken:'next'});
 return Response.json({documents:[makeDoc('edit','original','Dratini')]});
},caches:{async open(name){assert.equal(name,'tt-pmd-1');return {async put(k,v){cache.set(k,new Response(await v.text()));},async match(k){return cache.get(k)?.clone();}};}}});}
(async()=>{
 let c=ctx();vm.runInContext(section('/* ROSTER_CACHE_START */','/* ROSTER_CACHE_END */'),c);
 let r=await c.ttRoster();assert(r.fresh&&!r.cached);assert.equal(r[0].length,2);assert.equal(r[1][0].original,'Dratini');assert.equal(requests,3);
 const key='pokeranch-public-roster-v1:synthetic',before=store.getItem(key);
 for(const fail of ['partial','editFail','offline']){mode=fail;c=ctx();vm.runInContext(section('/* ROSTER_CACHE_START */','/* ROSTER_CACHE_END */'),c);r=await c.ttRoster();assert(!r.fresh&&r.cached);assert.equal(r[0].length,2);assert.equal(r[1][0].original,'Dratini');assert.equal(store.getItem(key),before);}
 project='other';mode='offline';c=ctx();vm.runInContext(section('/* ROSTER_CACHE_START */','/* ROSTER_CACHE_END */'),c);r=await c.ttRoster();assert(!r.fresh&&!r.cached);assert.equal(r[0].length,0);assert.equal(r[1].length,0);
 project='synthetic';mode='empty';c=ctx();vm.runInContext(section('/* ROSTER_CACHE_START */','/* ROSTER_CACHE_END */'),c);r=await c.ttRoster();assert(r.fresh);assert.equal(r[0].length,0);mode='offline';r=await c.ttRoster();assert(r.cached);assert.equal(r[0].length,0);
 mode='good';assert(c.ttPmdAsset(sprite));assert(!c.ttPmdAsset('https://example.com/secret.png'));requests=0;assert.equal(await (await c.ttPmdFetch(sprite)).text(),'<AnimData/>');assert.equal(requests,1);
 { // cache primeiro, atualização em segundo plano uma vez por visita
  const calma=()=>new Promise(r=>setTimeout(r,5)),le=async()=>(await c.ttPmdFetch(sprite)).text(),nova=()=>{c=ctx();vm.runInContext(section('/* ROSTER_CACHE_START */','/* ROSTER_CACHE_END */'),c);requests=0;};
  corpo='<AnimData novo/>';let solta;espera=new Promise(r=>solta=r);nova();assert.equal(await le(),'<AnimData/>','não espera a rede');assert.equal(requests,1);solta();espera=null;await calma();assert.equal(await le(),'<AnimData novo/>','a cópia nova vale na próxima leitura');assert.equal(await le(),'<AnimData novo/>');assert.equal(requests,1);
  mode='offline';nova();assert.equal(await le(),'<AnimData novo/>');await calma();assert.equal(await le(),'<AnimData novo/>');assert.equal(cache.size,1);
  mode='erro';nova();assert.equal(await le(),'<AnimData novo/>');await calma();assert.equal(await (await cache.get(sprite).clone()).text(),'<AnimData novo/>','resposta de erro não entra no lugar da boa');
  cache.clear();await assert.rejects(le());mode='offline';await assert.rejects(le());assert.equal(cache.size,0);}
 { // especies.json: resposta de erro não vira lista e a tentativa seguinte funciona
  const linha=source.slice(source.indexOf('var TT_ESP=null;'),source.indexOf('\n',source.indexOf('var TT_ESP=null;')));let n=0,ok=false;const e=vm.createContext({TT_BASE:'',Error,fetch:async()=>{n++;return ok?Response.json([[1,'Bulbasaur']]):new Response('[]',{status:503});}});vm.runInContext(linha,e);
  await assert.rejects(e.ttEspecies());ok=true;assert.equal((await e.ttEspecies())[0][1],'Bulbasaur');await e.ttEspecies();assert.equal(n,2);}
 const S=memory(),k='pokeranch-v3:A',valid={version:3,residents:{one:{xp:12}},bonds:{},dojo:[]},later={...valid,residents:{one:{xp:15}}};
 vm.runInContext(section('/* V3_SAVE_GUARD_START */','/* V3_SAVE_GUARD_END */'),c);
 assert(c.loadV3Protected(S,k).writable);assert(c.writeV3Protected(S,k,valid));assert(c.writeV3Protected(S,k,later));assert.deepEqual(JSON.parse(S.getItem(k+':last-good')),valid);
 S.setItem(k,'{"version":3,');const bad=S.getItem(k);const recovery=c.loadV3Protected(S,k);assert(recovery.writable);assert.equal(recovery.data.residents.one.xp,12);assert([...S.m].some(([key,val])=>key.startsWith(k+':recovery:')&&val===bad));assert(c.writeV3Protected(S,k,later));assert.equal(JSON.parse(S.getItem(k)).residents.one.xp,15);
 const foreign='{"version":4,"residents":{"one":{"xp":90}}}';S.setItem(k,foreign);assert(!c.loadV3Protected(S,k).writable);assert(!c.writeV3Protected(S,k,later));assert.equal(S.getItem(k),foreign);assert([...S.m].some(([key,val])=>key.startsWith(k+':recovery:')&&val===foreign));
 const blocked={getItem(key){return key===k?foreign:null;},setItem(){throw Error('quota');}};assert(!c.loadV3Protected(blocked,k).writable);assert(!c.writeV3Protected(blocked,k,later));assert.equal(blocked.getItem(k),foreign);
 // Opening again with the same incompatible save cannot create more recovery keys.
 for(let i=0;i<6;i++)assert(!c.loadV3Protected(S,k).writable);
 assert.equal([...S.m].filter(([key])=>key.startsWith(k+':recovery:')).length,2);
 const third='another broken save';S.setItem(k,third);const full=c.loadV3Protected(S,k);assert(!full.writable);assert(full.data);assert(!c.writeV3Protected(S,k,later));assert.equal(S.getItem(k),third);
 S.m.delete(k);const missing=c.loadV3Protected(S,k);assert(missing.writable);assert.equal(missing.data.residents.one.xp,12);
 const low=memory();low.setItem(k,JSON.stringify(valid));low.setItem(k+':last-good',JSON.stringify(valid));const lowStorage={getItem:key=>low.getItem(key),setItem(key,value){if(key!==k)throw Error('quota');low.setItem(key,value);}};
 assert(c.writeV3Protected(lowStorage,k,later));assert.equal(JSON.parse(low.getItem(k)).residents.one.xp,15);
 low.setItem(k,'{truncated');const readonly=c.loadV3Protected(lowStorage,k);assert(!readonly.writable);assert.equal(readonly.data.residents.one.xp,12);assert(!c.writeV3Protected(lowStorage,k,later));assert.equal(low.getItem(k),'{truncated');
 assert.equal(c.loadV3Protected(S,'pokeranch-v3:B').data,null);
 { // :daily — uma cópia por dia, que sobrevive às gravações de 15 em 15 s
  const D=memory(),dia=n=>{c.hojeV3=()=>'2027-01-'+String(n).padStart(2,'0');},xp=n=>({...valid,residents:{one:{xp:n}}}),de=K=>JSON.parse(D.getItem(k+':daily').slice(11)).residents.one.xp;
  dia(1);assert(c.writeV3Protected(D,k,xp(1)));assert.equal(D.getItem(k+':daily'),null,'sem save anterior não há o que guardar');
  assert(c.writeV3Protected(D,k,xp(2)));assert.equal(de(),1);for(let i=3;i<40;i++)assert(c.writeV3Protected(D,k,xp(i)));assert.equal(de(),1,'o mesmo dia não troca a cópia');assert.equal(JSON.parse(D.getItem(k+':last-good')).residents.one.xp,38);
  dia(2);assert(c.writeV3Protected(D,k,xp(50)));assert.equal(de(),39,'no dia seguinte vale a última de ontem');assert(c.writeV3Protected(D,k,xp(51)));assert.equal(de(),39);
  // principal e last-good estragados: abre pelo :daily e guarda o conteúdo estragado
  D.setItem(k,'{quebrado');D.setItem(k+':last-good','{também');let v=c.loadV3Protected(D,k);assert(v.writable);assert.equal(v.data.residents.one.xp,39);assert.equal(D.getItem(k+':recovery:0'),'{quebrado');
  D.setItem(k+':last-good',JSON.stringify(xp(77)));assert.equal(c.loadV3Protected(D,k).data.residents.one.xp,77,'last-good vem antes');
  D.setItem(k+':last-good','{também');D.setItem(k+':daily','2027-01-02|{lixo');assert.equal(c.loadV3Protected(D,k).data,null);
  // sem espaço para o :daily, o save principal grava igual
  const Q=memory();Q.setItem(k,JSON.stringify(xp(1)));const cheio={getItem:a=>Q.getItem(a),setItem(a,b){if(a.endsWith(':daily'))throw Error('quota');Q.setItem(a,b);}};assert(c.writeV3Protected(cheio,k,xp(2)));assert.equal(JSON.parse(Q.getItem(k)).residents.one.xp,2);assert.equal(JSON.parse(Q.getItem(k+':last-good')).residents.one.xp,1);assert.equal(Q.getItem(k+':daily'),null);
 }
 const notices=[];c.DESC=false;c.console={warn(){}};c.document={createElement(){return {style:{},setAttribute(k,v){this[k]=v;},remove(){this.isConnected=false;}};}};c.box={parentNode:{insertBefore(n){n.isConnected=true;notices.push(n);}}};
 vm.runInContext(section('/* V3_SAVE_STATUS_START','/* V3_SAVE_STATUS_END */'),c);c.avisoSaveV3();c.avisoSaveV3();assert.equal(notices.length,1);assert.equal(notices[0].role,'alert');assert.match(notices[0].textContent,/Progresso não salvo/);assert(notices[0].isConnected);c.limpaAvisoSaveV3();assert(!notices[0].isConnected);c.avisoSaveV3();assert.equal(notices.length,2);
 const engine=fs.readFileSync(path.join(__dirname,'ranch-v3-engine.js'),'utf8');vm.runInContext(engine,c);let sim=c.RanchV3({},{});const a={id:'active',a:'campo'},b={id:'removed',a:'campo'},d={id:'other',a:'lago'};sim.state(a);sim.state(b).xp=42;sim.state(d);assert.equal(sim.pop('campo'),2);sim.setRoster([a,d]);assert.equal(sim.pop('campo'),1);assert.equal(sim.snapshot().residents.removed.xp,42);sim.setRoster([a,b,d]);assert.equal(sim.pop('campo'),2);assert.equal(sim.state(b).xp,42);
 console.log('OK: complete roster pair, pagination failure, offline/reload, genuine empty roster, project separation, cache PMD, valid/invalid/versioned saves, quota fails closed, removed residents preserve history, daily backup; duplicate recovery slots bounded; rollback fallback/read-only, quota fallback, persistent save warning.');
})().catch(e=>{console.error(e);process.exitCode=1});
