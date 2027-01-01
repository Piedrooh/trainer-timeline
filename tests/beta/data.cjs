'use strict';
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
if(!globalThis.crypto)Object.defineProperty(globalThis,"crypto",{value:webcrypto});
const {adapter}=require('../../beta-data.js');
const catalog=[[155,'Cyndaquil',['fire'],5,'cyndaquil',15],[514,'Simisear',['fire'],10,'simisear',10],[38,'Alolan Ninetales',['ice','fairy'],11,'ninetalesalola',15,'0001']];
const copy=x=>JSON.parse(JSON.stringify(x));
function auth(initial){
 let current=initial,callbacks=new Set();
 const user=uid=>uid?{uid,displayName:'Test '+uid,getIdToken:async()=>uid}:null;
 return {quem(fn){callbacks.add(fn);fn(user(current));},pronto:async()=>user(current),entrar:async()=>{},sair:async()=>{current=null;callbacks.forEach(f=>f(null));},switch(uid){current=uid;callbacks.forEach(f=>f(user(uid)));}};
}
function db(){
 const docs=new Map(),requests=[],status={delay:null,fail:null},project='test-private';
 let inc=0;
 const response=(ok,status,body)=>({ok,status,json:async()=>copy(body)});
 const nameBase='projects/'+project+'/databases/(default)/documents';
 function rel(n){return n.slice(nameBase.length+1);}
 function allowed(token,p){return !!token&&(p==='ranchSaves/'+token||p.startsWith('betaUsers/'+token+'/cards')&&p.split('/')[1]===token);}
 async function fetch(url,opt){
   const u=new URL(url),token=String(opt.headers.Authorization||'').replace(/^Bearer /,'');
   const p=decodeURIComponent(u.pathname.slice(('/v1/'+nameBase+'/').length));
   requests.push({token,url,method:opt.method});
   if(status.delay&&status.delay(token,p,opt))await new Promise(r=>setTimeout(r,25));
   if(opt.method==='POST'&&u.pathname.endsWith('/documents:commit')){
     const writes=JSON.parse(opt.body).writes;
     if(writes.length>200)return response(false,400,{error:'too-many'});
     if(writes.some(w=>!allowed(token,rel(w.update?w.update.name:w.delete))))return response(false,403,{});
     if(status.fail&&status.fail(writes)){status.fail=null;return response(false,500,{});}
     for(const w of writes){
       const name=w.update?w.update.name:w.delete,old=docs.get(name),c=w.currentDocument;
       if(c&&('exists'in c)&&!!old!==c.exists)return response(false,409,{});
       if(c&&c.updateTime&&(!old||old.updateTime!==c.updateTime))return response(false,name.includes('/ranchSaves/')?400:409,{});   // o Firestore de verdade responde 400
     }
     for(const w of writes){
       if(w.update){docs.set(w.update.name,{...copy(w.update),updateTime:'t'+(++inc)});}
       else docs.delete(w.delete);
     }
     return response(true,200,{writeResults:writes.map(()=>({updateTime:'t'+inc}))});
   }
   if(!allowed(token,p))return response(false,403,{});
   if(u.searchParams.has('pageSize')){
     const prefix=nameBase+'/'+p+'/',pageSize=+u.searchParams.get('pageSize'),start=+(u.searchParams.get('pageToken')||0);
     const list=[...docs.values()].filter(d=>d.name.startsWith(prefix)&&!d.name.slice(prefix.length).includes('/')).sort((a,b)=>a.name.localeCompare(b.name));
     return response(true,200,{documents:list.slice(start,start+pageSize),...(start+pageSize<list.length?{nextPageToken:String(start+pageSize)}:{})});
   }
   const d=docs.get(nameBase+'/'+p);return d?response(true,200,d):response(false,404,{});
 }
 return {docs,requests,status,fetch,config:()=>({projectId:project}),nameBase};
}
const pokemon=(id,dex=155,form='')=>({id,dex,form,species:'Untrusted display name',nickname:'Companion '+id,nature:'Timid',shiny:true,habitat:'auto'});
const card=(id,rows)=>({id,gameId:'heartgold',trainerName:'Alex',trainerId:'02831',portrait:'ethan-heartgold',pokemon:rows});
async function main(){
 const server=db(),A=auth('a'),B=auth('b');
 const make=provider=>adapter({authProvider:async()=>provider,config:server.config,fetch:server.fetch,getSpecies:async()=>catalog});
 const a=make(A),b=make(B);
 assert.equal((await a.listCards()).length,0);assert.equal((await b.listCards()).length,0);
 const rows=Array.from({length:521},(_,i)=>pokemon('p'+i,i===0?514:i===1?38:155,i===1?'0001':''));
 const saved=await a.saveCard(card('card-a',rows));
 assert.equal(saved.pokemon.length,521);assert.equal(saved.pokemon[0].species,'Simisear');
 const aCards=await a.listCards();assert.deepEqual(aCards,[saved]);
 assert.equal((await b.listCards()).length,0,'B sees no A cards');
 await b.saveCard(card('card-a',[pokemon('b1')]));
 assert.equal((await b.listCards())[0].pokemon.length,1);
 assert.equal((await a.listCards())[0].pokemon.length,521);
 const roster=await a.ranchRoster();assert.equal(roster.uid,'a');assert.equal(roster.rows.length,521);assert.equal(roster.rows[0].f,10);assert.equal(roster.rows[1].fm,'0001');assert.equal(roster.rows[2].area,'vulcao');
 // Failure in second batch leaves old card complete.
 let batches=0;server.status.fail=writes=>writes.some(w=>w.update&&w.update.name.includes('/versions/'))&&++batches===2;
 await assert.rejects(()=>a.saveCard({...card('card-a',rows),trainerName:'Should not publish'}),/Não foi possível/);
 assert.equal((await a.listCards())[0].trainerName,'Alex');
 assert.equal((await a.listCards())[0].pokemon.length,521);
 // update / deletion are private even when B uses exactly the same id.
 const replacement=await a.saveCard({...card('card-a',[pokemon('edited')]),trainerName:'Alex 2'});
 assert.equal(replacement.pokemon.length,1);
 // Card aberto antes de outro aparelho salvar: não escreve por cima; com a versão atual, salva.
 await assert.rejects(()=>a.saveCard({...saved,trainerName:'Velho',updatedAt:'2000-01-01T00:00:00.000Z'}),e=>e.code==='conflict');
 assert.equal((await a.listCards())[0].trainerName,'Alex 2');
 await a.saveCard(replacement);
 assert.equal((await b.listCards())[0].trainerName,'Alex');
 assert.equal([...server.docs.values()].filter(d=>d.name.includes('/betaUsers/a/cards/card-a/versions/')&&d.name.includes('/pokemon/')).length,1,'obsolete rows removed');
 await b.deleteCard('card-a');assert.equal((await b.listCards()).length,0);assert.equal((await a.listCards()).length,1);
 await a.deleteCard('card-a');assert.equal((await a.listCards()).length,0);assert.equal([...server.docs.keys()].length,0,'deleted card snapshots cleaned');
 // signout/account switch invalidates in-progress request; next call is new user's.
 await a.saveCard(card('old',[pokemon('a1')]));
 server.status.delay=(token,p,opt)=>token==='a'&&opt.method==='GET';
 const inflight=a.listCards();setTimeout(()=>A.switch('c'),5);
 await assert.rejects(inflight,/conta mudou/i);assert.equal((await a.listCards()).length,0);
 await a.signOut();await assert.rejects(()=>a.listCards(),/Entre com/);
 // Requests for both accounts never used a path outside their own UID.
 assert.ok(server.requests.every(r=>r.method==='POST'||decodeURIComponent(r.url).includes('/betaUsers/'+r.token+'/cards')));
 assert.ok(server.requests.every(r=>!r.url.includes('/documents/time')&&!r.url.includes('/documents/edicoes')));
 const unauthorized=await server.fetch('https://firestore.googleapis.com/v1/'+server.nameBase+'/betaUsers/a/cards?pageSize=300',{method:'GET',headers:{Authorization:'Bearer b'}});
 assert.equal(unauthorized.status,403);
 // Progresso do rancho na conta: ida e volta compactada, um aparelho nunca escreve por cima do outro, e cada conta só vê o seu.
 {const K=auth('k'),L=auth('l'),k=make(K),k2=make(auth('k')),l=make(L),texto=JSON.stringify({rancho:'ção ✦ '.repeat(20000)});
  assert.equal(await k.saveGet(),null);const u1=await k.savePut(texto,'solana',null);assert(u1);
  const g=await k2.saveGet();assert.equal(g.text,texto);assert.equal(g.trainer,'solana');assert.equal(g.updateTime,u1);assert.equal(await l.saveGet(),null);
  const f=server.docs.get(server.nameBase+'/ranchSaves/k').fields;assert.deepEqual(Object.keys(f).sort(),['data','gz','trainer','updatedAt','version']);assert(f.data.bytesValue.length<texto.length/20);
  const u2=await k2.savePut('{"b":1}','piedro',u1);await assert.rejects(()=>k.savePut('{"velho":1}','piedro',u1),e=>e.code==='conflict');await assert.rejects(()=>k.savePut('{}','',null),e=>e.code==='conflict');
  assert.equal((await k.saveGet()).text,'{"b":1}');assert.equal((await k.saveGet()).updateTime,u2);
  f.version={integerValue:'2'};server.docs.get(server.nameBase+'/ranchSaves/k').fields.version={integerValue:'2'};await assert.rejects(()=>k.saveGet(),e=>e.code==='future-save');
  await assert.rejects(()=>k.saveGet('outra'),e=>e.code==='account-changed');await assert.rejects(()=>k.savePut('{}','',null,false,'outra'),e=>e.code==='account-changed');
  await K.sair();await assert.rejects(()=>k.saveGet(),/Entre com/);}
 // Conta vinculada: só o e-mail verificado que está na lista (guardada como resumo SHA-256); ninguém mais.
 const {createHash}=require('node:crypto'),sum=createHash('sha256').update('dono@example.com').digest('hex');
 const who=(email,emailVerified)=>({quem(fn){fn({uid:'d',email,emailVerified,getIdToken:async()=>'d'});},pronto:async()=>null});
 const link=(...u)=>adapter({authProvider:async()=>who(...u),config:server.config,fetch:server.fetch,getSpecies:async()=>catalog,linked:new Set([sum])}).linked();
 assert.equal(await link(' Dono@Example.com ',true),true);assert.equal(await link('dono@example.com',false),false);assert.equal(await link('outra@example.com',true),false);assert.equal(await link('',true),false);
 assert.equal(await make(auth('a')).linked(),false,'conta comum não é vinculada');
 {const stuck=adapter({authProvider:async()=>auth('a'),config:server.config,fetch:()=>new Promise(()=>{}),getSpecies:async()=>catalog,readTimeout:40});
  await assert.rejects(stuck.listCards(),e=>e.code==='network-timeout','leitura travada vira erro em vez de esperar para sempre');}
 console.log('PASS: 521 residents, pagination, strict per-UID paths, two accounts, update/delete, staging failure rollback, missing PMD flag, account-switch invalidation, signed-out block, linked account');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
// a mesma lista de contas donas nos dois arquivos
{const fs=require('node:fs'),path=require('node:path'),le=f=>fs.readFileSync(path.resolve(__dirname,'../..',f),'utf8'),h=(t,r)=>(t.match(r)[1].match(/[0-9a-f]{64}/g)||[]).join();
 require('node:assert/strict').equal(h(le('beta-data.js'),/LINKED=new Set\(\[([^\]]*)\]/),h(le('tools/tt.js'),/TT_DONAS=\[([^\]]*)\]/));}
