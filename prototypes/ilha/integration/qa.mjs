// Integration contract checks, independent of the renderer and existing ranch.
// Default: reference mock only. Real adapters must be supplied explicitly after review.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {definition,expectedMaps,targetMaps,stepIds,scope,actorId,runId,key,clone,makeStorage,event} from './fixture.mjs';
import {reference} from './reference.mjs';

const equal=(a,b,message)=>assert.deepEqual(a,b,message);
const asser=(x,msg)=>assert.ok(x,msg);
const options={scope,actorId,runId};
const idrx=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const coords=(m,p)=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<m.width&&p.y>=0&&p.y<m.height;
const sem=s=>s.view(); // public view: no assumption about snapshot's exact representation.
function worldCheck(ad) {
 const {data:w,isWalkable,canReach}=ad;
 equal(w.schemaVersion,1,'world schema');equal(w.destinationId,'ilha-das-mares');
 asser(Array.isArray(w.maps),'maps array');const maps=new Map(),entityIds=new Set(),doorIds=new Set(),targets=new Map();
 for(const m of w.maps){
  asser(idrx.test(m.id)&&!maps.has(m.id),'unique stable map: '+m.id);
  asser(Number.isInteger(m.width)&&m.width>0&&Number.isInteger(m.height)&&m.height>0,'map dimensions');
  maps.set(m.id,m);
  asser(coords(m,m.entry)&&isWalkable(m,m.entry),'entry not walkable: '+m.id);
  for(const e of m.entities){
   asser(idrx.test(e.id)&&!entityIds.has(e.id),'unique stable entity: '+e.id);
   asser(coords(m,e),'entity out of map: '+e.id);entityIds.add(e.id);targets.set(e.id,m.id);
  }
  for(const d of m.doors){
   asser(idrx.test(d.id)&&!doorIds.has(d.id),'unique stable door: '+d.id);
   doorIds.add(d.id);asser(coords(m,d)&&isWalkable(m,d),'door not walkable: '+d.id);
   asser(d.requires===undefined||(Array.isArray(d.requires)&&d.requires.every(id=>stepIds.includes(id))),'invalid gate on '+d.id);
  }
 }
 for(const m of expectedMaps)asser(maps.has(m),'missing frozen map '+m);
 for(const [id,map] of Object.entries(targetMaps))equal(targets.get(id),map,'target mismatch: '+id);
 for(const m of w.maps)for(const d of m.doors){
  const dst=maps.get(d.toMapId);asser(dst,'missing destination: '+d.id);
  asser(coords(dst,d.toEntry)&&isWalkable(dst,d.toEntry),'arrival not walkable: '+d.id);
 }
 function reachable(start,completed,reverse=false){
  const seen=new Set([start]),queue=[start];
  for(let i=0;i<queue.length;i++){
   const id=queue[i];
   for(const n of (reverse?w.maps.filter(m=>m.doors.some(d=>d.toMapId===id&&(d.requires||[]).every(x=>completed.includes(x)))).map(m=>m.id):
    maps.get(id).doors.filter(d=>(d.requires||[]).every(x=>completed.includes(x))).map(d=>d.toMapId)))
     if(!seen.has(n)){seen.add(n);queue.push(n);}
  }
  return seen;
 }
 const start='cais-enseada',farol='farol-interior';
 for(const completed of [[],['peca-a'],['peca-b']]){
  const reached=reachable(start,completed);
  asser(!reached.has(farol),'farol unlocked without both pieces');
  for(const m of expectedMaps.filter(x=>x!==farol)){
   asser(reached.has(m),'ordinary region blocked: '+m);
   asser(reachable(start,completed,true).has(m),'no return from '+m);
  }
 }
 const done=['peca-a','peca-b'];
 const reached=reachable(start,done);asser(reached.has(farol),'farol not unlocked after both pieces');
 asser(reachable(start,[],true).has(farol),'cannot return from farol without gate');
 if(canReach){
  for(const m of w.maps){
   const arrivals=[m.entry,...w.maps.flatMap(src=>src.doors.filter(d=>d.toMapId===m.id).map(d=>d.toEntry))];
   for(const arrival of arrivals)asser(m.doors.some(d=>canReach(m,arrival,{x:d.x,y:d.y})),'no geometric way out of '+m.id);
   for(const d of m.doors)asser(arrivals.some(a=>canReach(m,a,{x:d.x,y:d.y})),'isolated door '+d.id);
  }
 } 
}
function harness(adapter) {
 const quest=adapter.quest,world=adapter.world;
 const declared=quest.definition??definition;
 const create=(snap)=>quest.createQuestSession({...options,definition:declared,...(snap?{snapshot:clone(snap)}:{})});
 function ok(session,step,seq,patch){
  const r=session.dispatch(event(step,seq,patch));
  asser(r?.ok&&Array.isArray(r.effects),'rejected expected action: '+step+' / '+JSON.stringify(r));
  return r;
 }
 function no(session,step,seq,patch,{duplicate=false}={}){
  const before=clone(session.snapshot()),view=clone(sem(session));const r=session.dispatch(event(step,seq,patch));
  if(!duplicate)equal(r.ok,false,'invalid action accepted: '+step);
  equal(r.effects??[],[],'invalid/repeated action emitted effects');
  equal(session.snapshot(),before,'invalid/repeated action changed snapshot');
  equal(sem(session),view,'invalid/repeated action changed view');
 }
 const accepted=()=>{let s=create();ok(s,'accept',1);ok(s,'pista',2);return s;};
 function play(s,order=['a','litoral'],start=3){let i=start;for(const name of [...order,'restaurar','relato'])ok(s,name,i++);return i;}
 function claimable(s){equal(sem(s).rewardClaimable,true,'must make reward claimable');equal(sem(s).rewardClaimed,false);}
 function claimed(s){equal(sem(s).rewardClaimable,false);equal(sem(s).rewardClaimed,true,'claim must persist');}
 const tests=[
  ['world: IDs, portas, gates, retornos e colisão',()=>worldCheck(world)],
  ['world: reachability geometry',()=>{if(!world.canReach)throw new Skip('adapter não declara canReach');worldCheck(world);}],
  ['quest: forma pública da sessão',()=>{let s=create(),v=sem(s);asser(typeof v.status==='string');equal(v.steps.map(x=>x.id),stepIds);for(const a of v.steps){asser(typeof a.status==='string');asser(typeof a.text==='string');}equal(v.rewardClaimed,false);equal(v.rewardClaimable,false);}],
  ['quest: duas ordens e duas alternativas de B (4 caminhos)',()=>{
    for(const b of ['litoral','dive'])for(const order of [['a',b],[b,'a']]){let s=accepted();const seq=play(s,order);claimable(s);ok(s,'claim',seq);claimed(s);}
  }],
  ['quest: não avançar sem aceite/pista',()=>{let s=create();no(s,'a',1);no(s,'claim',1);ok(s,'accept',1);no(s,'a',2);no(s,'litoral',2);}],
  ['quest: não restaurar sem ambas as peças',()=>{let s=accepted();no(s,'restaurar',3);ok(s,'a',3);no(s,'restaurar',4);ok(s,'litoral',4);no(s,'claim',5);no(s,'relato',5);}],
  ['quest: claim antes do relato',()=>{let s=accepted();ok(s,'a',3);ok(s,'litoral',4);ok(s,'restaurar',5);no(s,'claim',6);}],
  ['quest: rejeitar identidade/mapa/alvo/run/seq incorretos',()=>{
    let s=accepted();
    for(const patch of [{actorId:'qa-player-b'},{mapId:'vila-mares'},{targetId:'npc-pescador'},{runId:'qa-other-run'},{sequence:1,eventId:'stale-id'}])
      no(s,'a',3,patch);
    ok(s,'a',3);
  }],
  ['quest: replay e alternativa extra não duplicam progresso',()=>{
    let s=accepted();ok(s,'a',3);no(s,'a',3,undefined,{duplicate:true});ok(s,'litoral',4);
    const before=clone(sem(s)),r=s.dispatch(event('dive',5));equal(r.effects??[],[]);equal(sem(s),before,'alternativa extra não pode avançar objetivo'); 
    // A accepted idempotent/no-op event may or may not consume a sequence; next route is only tested via fresh sessions.
  }],
  ['quest: claim repetido não duplica recompensa',()=>{
    let s=accepted();const n=play(s);ok(s,'claim',n);claimed(s);no(s,'claim',n,undefined,{duplicate:true});no(s,'claim',n+1);
  }],
  ['storage: round-trip e reload depois de cada passo',()=>{
    let s=create(),store=makeStorage();
    let i=1;
    for(const step of ['accept','pista','a','litoral','restaurar','relato','claim']){
     ok(s,step,i++);const before=clone(sem(s));
     asser(quest.save(store,scope,s.snapshot())!==false,'save reported failure');
     const snapshot=quest.load(store,scope);asser(snapshot,'no persisted snapshot');
     s=create(snapshot);equal(sem(s),before,'reload lost '+step);
    }
    claimed(s);no(s,'claim',7,undefined,{duplicate:true});no(s,'claim',8);
  }],
  ['storage: contas sintéticas isoladas; save de expedição intacto',()=>{
    const old='pokeranch-expedicoes-v1:'+scope;let store=makeStorage({[old]:'EXPEDITION-SENTINEL'});
    let a=accepted();quest.save(store,scope,a.snapshot());
    const second='qa-account-b',secondActor='qa-player-b',secondRun='qa-run-b';
    let b=quest.createQuestSession({definition:declared,scope:second,actorId:secondActor,runId:secondRun});
    quest.save(store,second,b.snapshot());
    equal(store.getItem(old),'EXPEDITION-SENTINEL');asser(store.getItem(key(scope))!==null&&store.getItem(key(second))!==null);
    let loaded=create(quest.load(store,scope));equal(sem(loaded),sem(a));
    equal(sem(b).rewardClaimed,false);
  }],
  ['storage: corrompido/futuro não sobrescrito',()=>{
    let s=accepted();
    for(const raw of ['{invalid!',JSON.stringify({...s.snapshot(),schemaVersion:999})]){
     let store=makeStorage({[key(scope)]:raw});
     let failure=false;
     try{const v=quest.load(store,scope);failure=v===false||v?.ok===false;}catch{failure=true;}
     asser(failure,'invalid stored data must signal explicit failure, not become an empty save');
     equal(store.getItem(key(scope)),raw);let saveFailed=false;
     // Adapter must preserve the contract even on a direct save attempt over a blocked slot.
     try{const r=quest.save(store,scope,s.snapshot());saveFailed=r===false||r?.ok===false;}catch{saveFailed=true;}
     asser(saveFailed,'overwriting invalid slot not refused');equal(store.getItem(key(scope)),raw);equal(store.writes,0);
    }
  }],
  ['host: claim transacional e falha de armazenamento',()=>{
    let s=accepted(),seq=play(s),store=makeStorage();
    quest.save(store,scope,s.snapshot());const before=clone(sem(s)),raw=store.getItem(key(scope));
    // Demonstration of host boundary: perform operation on candidate; publish view/effects only after one durable save.
    function transact(session,ev){
     const candidate=create(session.snapshot());
     const r=candidate.dispatch(ev);if(!r.ok)return {session,result:r};
     try{const saved=quest.save(store,scope,candidate.snapshot());if(saved===false||saved?.ok===false)throw new Error('save refused');}
     catch{return {session,result:{ok:false,effects:[]}};}
     return {session:candidate,result:r};
    }
    store.failWrites();
    let result=transact(s,event('claim',seq));
    equal(result.result.ok,false);equal(result.result.effects,[]);equal(sem(result.session),before);equal(store.getItem(key(scope)),raw);
    store.failWrites(false);const prior=store.writes;result=transact(s,event('claim',seq));asser(result.result.ok);claimed(result.session);equal(store.writes-prior,1,'claim must commit once');claimed(create(quest.load(store,scope)));
  }],
  ['quest: pausa/retomada preservam progresso; abandono não concede prêmio',()=>{
    let s=accepted();ok(s,'a',3);
    let before=clone(sem(s).steps);ok(s,'pause',4);no(s,'litoral',5);
    s=create(s.snapshot());ok(s,'resume',5);equal(sem(s).steps,before);ok(s,'litoral',6);ok(s,'abandon',7);no(s,'claim',8);equal(sem(s).rewardClaimed,false);
  }],
  ['host: distância e identidade não viram fatos verificados',()=>{
    let s=create(),calls=0;
    // This is a synthetic host adapter check, not a test of the Duet UI or its real eventual integration.
    function host(intent,{mapId,target,position,verifiedActor,maximumDistance=2}){
      if(verifiedActor!==actorId||mapId!==target.mapId||intent.targetId!==target.id||Math.hypot(position.x-target.x,position.y-target.y)>maximumDistance)return false;
      calls++;return s.dispatch(event('accept',1)).ok;
    }
    const intent={type:'accept',targetId:'npc-pescador'};
    const target={id:'npc-pescador',x:5,y:5,mapId:'vila-mares'};
    const ctx={target,mapId:'vila-mares',verifiedActor:actorId,position:{x:5,y:5}};
    equal(host(intent,{...ctx,position:{x:10,y:10}}),false);equal(host(intent,{...ctx,verifiedActor:'qa-player-b'}),false);equal(host(intent,{...ctx,mapId:'cais-enseada'}),false);
    equal(calls,0);equal(host(intent,ctx),true);equal(calls,1);
  }]
 ];
 return tests;
}
class Skip extends Error{}
export async function run(adapter,{quiet=false}={}){
 let passed=0,failed=0,skipped=0,failures=[];
 for(const [name,test] of harness(adapter)){
  try{await test();passed++;if(!quiet)console.log('PASS '+name);}
  catch(e){if(e instanceof Skip){skipped++;if(!quiet)console.log('SKIP '+name+': '+e.message);}else{failed++;failures.push(name);if(!quiet)console.error('FAIL '+name+': '+e.message);}}
 }
 return {passed,failed,skipped,failures};
}
async function selfCheck(){
 // Verify negative fixtures trigger specific checks rather than just crashing.
 const cases=[
  ['alvo ausente',a=>{let m=a.world.data.maps.find(m=>m.id==='costa-piscinas');m.entities=m.entities.filter(e=>e.id!=='caixa-praia');},'world: IDs'],
  ['entrada bloqueada',a=>{let d=a.world.data.maps[0].doors[0];d.toEntry={x:0,y:0};},'world: IDs'],
  ['farol sem gate',a=>{let d=a.world.data.maps.find(m=>m.id==='costa-piscinas').doors.find(d=>d.toMapId==='farol-interior');delete d.requires;},'world: IDs'],
  ['aceita evento de identidade falsa',a=>{const orig=a.quest.createQuestSession;a.quest.createQuestSession=(...args)=>{const s=orig(...args);return {...s,dispatch(e){return s.dispatch({...e,actorId:args[0].actorId});}};};},'quest: rejeitar identidade'],
  ['sobrescreve save inválido',a=>{a.quest.save=(st,scope,s)=>{st.setItem(key(scope),JSON.stringify(s));return true;};},'storage: corrompido']
 ];
 for(const [name,mutate,expected] of cases){
  const a={...reference,world:{...reference.world,data:clone(reference.world.data)},quest:{...reference.quest}};
  mutate(a);const r=await run(a,{quiet:true});
  asser(r.failures.some(x=>x.startsWith(expected)),'negative fixture escaped: '+name);
  console.log('DETECTED intentional negative: '+name);
 }
}
export async function main(args=process.argv.slice(2)){
 let ad=reference;
 if(args[0]==='--adapter'){
  if(!args[1])throw new Error('Missing reviewed adapter module path');
  ad=(await import(pathToFileURL(resolve(args[1])).href)).default;
  asser(ad?.quest&&ad?.world,'adapter lacks required quest/world interfaces');
  asser(ad.label,'adapter needs explicit label');
 }else if(args.length&&args[0]!=='--self-test')throw new Error('Usage: node qa.mjs [--self-test|--adapter ./reviewed.mjs]');
 console.log('CANDIDATE: '+ad.label);
 const r=await run(ad);console.log(JSON.stringify(r));
 if(ad===reference)console.log('SKIP real Duet core and world: not imported; this run tests the synthetic contract fixtures only.');
 console.log('SKIP browser UI, physical Android, deployment and real-account integration: separate checks required.');
 if(args[0]==='--self-test'){await selfCheck();console.log('Negative fixture detection passed.');}
 if(r.failed)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
