// D01 negative follow-ups: actual reviewed D01 module, no world, no UI, no account data.
// Run after combining D01 only in an isolated checkout. Exit 1 on a confirmed regression.
import {readFileSync} from 'node:fs';
import {createQuestSession,openQuestSession,save,load} from '../core/index.js';
import {makeStorage} from './fixture.mjs';
const definition=JSON.parse(readFileSync(new URL('../core/fixtures/ilha-farol.json',import.meta.url),'utf8'));
const who={scope:'qa-account-a',actorId:'qa-player-a',runId:'qa-run-a'};
const events={
 accept:['accept','vila-mares','npc-pescador'],pista:['dialogue','vila-mares','npc-pescador'],
 a:['inspect','costa-piscinas','caixa-praia'],b:['collect','costa-piscinas','componente-litoral'],
 restaurar:['interact','farol-interior','mecanismo-farol'],relato:['dialogue','observatorio-mare','npc-pesquisador'],
 claim:['claim','observatorio-mare','npc-pesquisador']
};
function init(){
 const storage=makeStorage(),opts={storage,definition,...who},open=()=>openQuestSession(opts).session;
 const envelope=(s,n)=>{
  const snap=s.snapshot(),sequence=snap.cursor.lastSequence+1,[type,mapId,targetId]=events[n];
  return {eventId:snap.run.runId+'-ev-'+sequence,runId:snap.run.runId,sequence,type,mapId,targetId,actorId:who.actorId,payload:{}};
 };
 return {storage,open,send:(s,n)=>s.dispatch(envelope(s,n)),saved:()=>load(storage,who.scope).snapshot};
}
const tests=[
 ['stale tabs, identical claim ID must not emit reward twice',()=>{
  const {open,send,saved}=init();const a=open();
  for(const f of ['accept','pista','a','b','restaurar','relato'])send(a,f);
  const b=open(),first=send(a,'claim'),second=send(b,'claim');
  const granted=[first,second].flatMap(r=>r.effects).filter(e=>e.type==='rewardGranted').length;
  return {ok:granted===1&&saved().ledger.length===1,granted,ledger:saved().ledger.length};
 }],
 ['manual batched stale writer must not rewrite divergent history under colliding IDs',()=>{
  const {storage,open,send,saved}=init();const a=open();
  send(a,'accept');send(a,'pista');
  const stale=createQuestSession({definition,...who,snapshot:a.snapshot()});
  send(a,'a');send(stale,'b');send(stale,'a');
  const result=save(storage,who.scope,stale.snapshot());
  return {ok:result.ok===false&&saved().progress.at(-1).stepId==='peca-a',result,progress:saved().progress};
 }],
 ['direct save must not change run actor identity within same scope/run',()=>{
  const {storage,open,send,saved}=init();const a=open();send(a,'accept');send(a,'pista');
  const stale=createQuestSession({definition,...who,snapshot:a.snapshot()});send(stale,'a');send(stale,'b');
  const snapshot=stale.snapshot();snapshot.run.actorId='qa-other-actor';
  const result=save(storage,who.scope,snapshot);
  return {ok:result.ok===false&&saved().run.actorId===who.actorId,result,actor:saved().run.actorId};
 }]
];
let failures=0;
for(const [name,fn] of tests){
 const result=fn();if(!result.ok)failures++;
 console.log((result.ok?'PASS ':'FAIL ')+name+' '+JSON.stringify(result));
}
console.log(JSON.stringify({tests:tests.length,failures}));
if(failures)process.exitCode=1;
