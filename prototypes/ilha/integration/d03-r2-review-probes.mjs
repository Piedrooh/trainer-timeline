// D01-R1 + D03-R2. Actual reviewed cores; minimal DOM + storage/lock/host mocks.
// No browser, no production writes. Exit 1 if a regression persists.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openQuestSession,withAccountLock} from '../core/index.js';
import {mountQuestUI} from '../ui/quest-ui.js';
import {fakeDom} from './fake-dom.mjs';
import {makeStorage} from './fixture.mjs';
const definition=JSON.parse(readFileSync(new URL('../core/fixtures/ilha-farol.json',import.meta.url),'utf8'));
const offer={id:'qa-claim',name:'QA',lines:['Receber?'],choices:[{label:'Receber',intent:{type:'claim',targetId:'npc-pesquisador'}}]};
const questView=s=>({...s.view(),id:'ilha-farol',title:'QA',reward:{name:'Luminária'}});
const options=(scope='qa-account-a',runId='qa-run-a')=>({scope,runId,actorId:'qa-actor-'+scope,storage:makeStorage(),definition});
const open=o=>{const r=openQuestSession(o);assert(r.ok,r.reason);return r.session;};
function event(s,type,mapId,targetId){
 const {cursor,run}=s.snapshot(),sequence=cursor.lastSequence+1;
 return {type,mapId,targetId,eventId:run.runId+'-qa-'+sequence,sequence,runId:run.runId,actorId:run.actorId,payload:{}};
}
function ready(o){
 const s=open(o);
 for(const e of [['accept','vila-mares','npc-pescador'],['dialogue','vila-mares','npc-pescador'],['inspect','costa-piscinas','caixa-praia'],['collect','costa-piscinas','componente-litoral'],['interact','farol-interior','mecanismo-farol'],['dialogue','observatorio-mare','npc-pesquisador']])assert(s.dispatch(event(s,...e)).ok);
 return s;
}
const claim=s=>s.dispatch(event(s,'claim','observatorio-mare','npc-pesquisador'));
const token=s=>s.snapshot().scope+':'+s.snapshot().run.runId;
const vm=(s,dialogue=null,extra={})=>({session:token(s),quest:questView(s),dialogue,rewardNotice:null,...extra});
const notice=(s,r)=>r.ok&&r.effects.some(e=>e.type==='rewardGranted')?{id:s.snapshot().cursor.eventIds.at(-1),session:token(s)}:null;
function serialLocks(){
 const q=new Map();
 return {request(name,options,fn){const p=(q.get(name)||Promise.resolve()).then(()=>fn({name,mode:options.mode}));q.set(name,p.catch(()=>{}));return p;}};
}
const tests=[];
function check(name,fn){tests.push([name,fn]);}
check('two own claim clicks, only authoritative committing tab should celebrate',async()=>{
 const o=options(),a=ready(o),b=open(o),locks=serialLocks(),da=fakeDom(),db=fakeDom();
 const tabs=[{s:a,dom:da},{s:b,dom:db}],results=[];
 for(const t of tabs){
  t.ui=mountQuestUI(t.dom.root,{onIntent:i=>{
   assert.deepEqual(i,{type:'claim',targetId:'npc-pesquisador'});
   t.reply=withAccountLock({locks,scope:o.scope},()=>claim(t.s));
  }});t.ui.render(vm(t.s,offer));
 }
 // Both really click Receive while still pending; same deterministic eventId/sequence, same scope+run.
 for(const t of tabs)t.dom.root.querySelector('.iq-opcao').click();
 for(const t of tabs){
  const r=await t.reply;results.push(r);
  // Sole celebration authority: this callback's own durable rewardGranted, not claimed view or previous intent.
  t.ui.render(vm(t.s,null,{rewardNotice:notice(t.s,r)}));
 }
 const result={grants:results.map(r=>r.effects.filter(e=>e.type==='rewardGranted').length),reasons:results.map(r=>r.reason??'ok'),ledger:a.snapshot().ledger.length,modes:tabs.map(t=>t.dom.root.dataset.ilhaUi)};
 console.log('  '+JSON.stringify(result));assert.deepEqual(result.grants,[1,0]);assert.equal(result.ledger,1);assert.equal(result.reasons[1],'already-committed');
 assert.equal(result.modes[0],'ganho');assert.equal(result.modes[1],'livre','loser also celebrated despite no durable grant effect');
});
check('observer tab without own claim should not celebrate same scope/run refresh',()=>{
 const o=options(),a=ready(o),b=open(o),{root}=fakeDom(),got=[];
 const u=mountQuestUI(root,{onIntent:i=>got.push(i)});u.render(vm(b));
 assert(claim(a).ok);u.render(vm(open(o)));assert.equal(root.dataset.ilhaUi,'livre');assert.deepEqual(got,[]);u.destroy();
});
check('failed write remains pending, later own retry in same session celebrates once',()=>{
 const o=options(),s=ready(o),{root,advance}=fakeDom(),r=[];
 const u=mountQuestUI(root,{onIntent:i=>{assert.equal(i.type,'claim');const v=claim(s);r.push(v);u.render(vm(s,null,{rewardNotice:notice(s,v),notice:v.ok?null:{id:'qa-fail',text:'Tente de novo'}}));}});
 u.render(vm(s,offer));o.storage.failWrites();root.querySelector('.iq-opcao').click();
 assert.deepEqual(r[0],{ok:false,reason:'write-failed',effects:[]});assert.equal(root.dataset.ilhaUi,'livre');assert(s.view().rewardClaimable);
 advance(700);o.storage.failWrites(false);u.render(vm(s,{...offer,id:'qa-retry'}));root.querySelector('.iq-opcao').click();
 assert(r[1].ok);assert.equal(root.dataset.ilhaUi,'ganho');assert.equal(s.snapshot().ledger.length,1);root.querySelector('.iq-carta').click();u.render(vm(s));assert.equal(root.dataset.ilhaUi,'livre');u.destroy();
});
check('failed claim cannot be inherited when account and run context switch',()=>{
 const o=options(),a=ready(o),bopts=options('qa-account-b','qa-run-b'),b=ready(bopts),{root}=fakeDom(),r=[];
 assert(claim(b).ok);
 const u=mountQuestUI(root,{onIntent:i=>{const v=claim(a);r.push(v);u.render(vm(a,null,{rewardNotice:notice(a,v)}));}});
 u.render(vm(a,offer));o.storage.failWrites();root.querySelector('.iq-opcao').click();assert.equal(r[0].reason,'write-failed');assert.equal(root.dataset.ilhaUi,'livre');
 u.render(vm(b));assert.equal(root.dataset.ilhaUi,'livre','account B already paid must not celebrate');
 o.storage.failWrites(false);assert(claim(open(o)).ok);u.render(vm(open(o)));assert.equal(root.dataset.ilhaUi,'livre','return to A after external claim must rebaseline');u.destroy();
});
check('failed claim then external same-session claim should not celebrate without own durable grant',()=>{
 const o=options(),a=ready(o),b=open(o),{root}=fakeDom(),r=[];
 const u=mountQuestUI(root,{onIntent:()=>{const v=claim(a);r.push(v);u.render(vm(a,null,{rewardNotice:notice(a,v),notice:{id:'failed',text:'Não foi possível'}}));}});
 u.render(vm(a,offer));o.storage.failWrites();root.querySelector('.iq-opcao').click();assert.equal(r[0].reason,'write-failed');assert.equal(root.dataset.ilhaUi,'livre');
 o.storage.failWrites(false);assert(claim(b).ok);u.render(vm(open(o)));
 assert.equal(root.dataset.ilhaUi,'livre','failed pending request falsely celebrates later external claim in same context');
});
check('old dialogue answer must not emit after modal callback switches session',()=>{
 const a=ready(options()),b=ready(options('qa-account-b','qa-run-b')),{root}=fakeDom();let current='a',got=[],modals=[];
 const u=mountQuestUI(root,{onIntent:i=>got.push({current,i}),onModalChange:m=>{modals.push(m);if(m.reason==='answer'){current='b';u.render(vm(b));}}});
 u.render(vm(a,offer));root.querySelector('.iq-opcao').click();
 assert.equal(root.dataset.ilhaUi,'livre');assert.deepEqual(got,[],'stale A intent emitted against B during reentrant modal callback');
});
check('modal callback once and before intent while ordinary same-session choice',()=>{
 const s=ready(options()),{root}=fakeDom(),order=[];
 const u=mountQuestUI(root,{onIntent:i=>order.push(i),onModalChange:m=>order.push(m)});
 const v=vm(s,offer);u.render(v);u.render(v);root.querySelector('.iq-opcao').click();
 assert.deepEqual(order,[{mode:'fala',previousMode:'livre',dialogueId:'qa-claim',reason:'host'},{mode:'livre',previousMode:'fala',dialogueId:'qa-claim',reason:'answer'},{type:'claim',targetId:'npc-pesquisador'}]);u.destroy();
});

check('notice id and session are deduplicated across rerender/remount; reload without notice stays quiet',()=>{
 const o=options(),s=ready(o),{root}=fakeDom(),got=[];
 const u=mountQuestUI(root,{onIntent:i=>got.push(i)});u.render(vm(s,offer));
 // Actual claim result, event generated within same local host; in a real host this is in the account lock.
 const r=claim(s),rewardNotice=notice(s,r);assert(r.ok&&rewardNotice);
 const v=vm(s,null,{rewardNotice});u.render(v);assert.equal(root.dataset.ilhaUi,'ganho');
 root.querySelector('.iq-carta').click();for(let i=0;i<5;i++)u.render(v);assert.equal(root.dataset.ilhaUi,'livre');
 const b=ready(options('qa-account-b','qa-run-b'));assert(claim(b).ok);
 u.render(vm(b,null,{rewardNotice}));assert.equal(root.dataset.ilhaUi,'livre','mismatched notice session ignored');
 u.render(v);assert.equal(root.dataset.ilhaUi,'livre','switch out and in does not replay same notice');
 u.destroy();
 const next=mountQuestUI(root,{onIntent:i=>got.push(i)});next.render(v);assert.equal(root.dataset.ilhaUi,'livre','remount same root dedupes');next.destroy();
 const reload=fakeDom(),fresh=mountQuestUI(reload.root,{onIntent:i=>got.push(i)});fresh.render(vm(open(o)));assert.equal(reload.root.dataset.ilhaUi,'livre','new mount with stored claimed status and no notice is quiet');
 assert.deepEqual(got,[]);fresh.destroy();
});
check('bad notices and missing view session ignored; correct host confirmation still wins',()=>{
 const o=options(),s=ready(o),{root}=fakeDom(),u=mountQuestUI(root,{onIntent(){}});
 const r=claim(s),valid=notice(s,r);
 for(const rewardNotice of [undefined,null,true,{},'qa',{id:'',session:token(s)},{id:1,session:token(s)},{id:valid.id,session:'qa-other:run'},{id:valid.id}]){
  u.render(vm(s,null,{rewardNotice}));assert.equal(root.dataset.ilhaUi,'livre','bad notice presented: '+JSON.stringify(rewardNotice));
 }
 u.render({quest:questView(s),rewardNotice:valid});assert.equal(root.dataset.ilhaUi,'livre','no view context');
 u.render(vm(s,null,{rewardNotice:valid}));assert.equal(root.dataset.ilhaUi,'ganho');u.destroy();
});
check('answer stale even if modal callback changes A-to-B-to-A generation',()=>{
 const a=ready(options()),b=ready(options('qa-account-b','qa-run-b')),{root}=fakeDom(),got=[];
 const u=mountQuestUI(root,{onIntent:i=>got.push(i),onModalChange:m=>{if(m.reason==='answer'){u.render(vm(b));u.render(vm(a));}}});
 u.render(vm(a,offer));root.querySelector('.iq-opcao').click();assert.deepEqual(got,[]);assert.equal(root.dataset.ilhaUi,'livre');u.destroy();
});
check('abandon confirmation cannot cross session swap from modal callback',()=>{
 const o=options(),a=open(o),b=open(options('qa-account-b','qa-run-b'));
 for(const s of [a,b])assert(s.dispatch(event(s,'accept','vila-mares','npc-pescador')).ok);
 const {root}=fakeDom(),got=[];
 const u=mountQuestUI(root,{onIntent:i=>got.push(i),onModalChange:m=>{if(m.previousMode==='diario'&&m.reason==='player')u.render(vm(b));}});
 u.render(vm(a));root.querySelector('.iq-chip').click();
 const abandon=()=>root.querySelector('.iq-pe').querySelectorAll('button').find(x=>x.textContent==='Largar');
 abandon().click();abandon().click();assert.deepEqual(got,[]);assert.equal(root.dataset.ilhaUi,'livre');u.destroy();
});
check('old answer discarded if modal callback destroys/remounts new UI',()=>{
 const a=ready(options()),b=ready(options('qa-account-b','qa-run-b')),{root}=fakeDom(),got=[],got2=[];
 let n;const u=mountQuestUI(root,{onIntent:i=>got.push(i),onModalChange:m=>{if(m.reason==='answer'){u.destroy();n=mountQuestUI(root,{onIntent:i=>got2.push(i)});n.render(vm(b,offer));}}});
 u.render(vm(a,offer));root.querySelector('.iq-opcao').click();assert.deepEqual(got,[]);assert.deepEqual(got2,[]);assert.equal(root.dataset.ilhaUi,'fala');n.destroy();
});
let failures=0;for(const [name,fn] of tests){try{await fn();console.log('PASS '+name);}catch(e){failures++;console.log('FAIL '+name+': '+e.message);}}
console.log(JSON.stringify({tests:tests.length,failures}));if(failures)process.exitCode=1;
