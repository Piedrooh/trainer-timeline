// Actual D03 source, minimal DOM simulation; not browser or mobile certification.
import assert from 'node:assert/strict';
import {mountQuestUI} from '../ui/quest-ui.js';
import {runUiContract} from './ui-contract.mjs';
import {fakeDom} from './fake-dom.mjs';
import {openQuestSession} from '../core/index.js';
import {makeStorage} from './fixture.mjs';
import {readFileSync} from 'node:fs';

const intent={type:'inspect',targetId:'caixa-praia'};
const view={interaction: {...intent,eventId:'forged',mapId:'forged',sequence:99}};
const q=(extra={})=>({id:'ilha-farol',title:'QA',status:'active',steps:[],rewardClaimed:false,rewardClaimable:false,reward:{name:'Luminária',kind:'Decoração'},...extra});
const dialogue=(id='qa-dialogue',choices=[])=>({id,name:'QA',lines:['Uma fala'],choices});
const click=(root,cls)=>{const e=root.querySelector(cls);assert(e,'no '+cls);e.click();};
const pick=(root,text)=>{const b=root.querySelectorAll('.iq-opcao').find(x=>x.textContent===text);assert(b,'no '+text);b.click();};
const tests=[];
function check(name,fn){tests.push([name,fn]);}
check('Dot UI probe against actual D03',async()=>{
 const {root}=fakeDom();
 await runUiContract({root,mountQuestUI,view,locate:r=>r.querySelector('.iq-acao'),expectedIntent:intent});
});
check('first dialogue ignored without intent, same view stays shut',()=>{
 const {root}=fakeDom(),got=[],u=mountQuestUI(root,{onIntent:i=>got.push(i)});
 const v={dialogue:dialogue('qa-dialogue',[{label:'Agora não'}])};u.render(v);pick(root,'Agora não');
 assert.equal(root.dataset.ilhaUi,'livre');u.render(v);assert.equal(root.dataset.ilhaUi,'livre');assert.deepEqual(got,[]);u.destroy();
});
check('synthetic Escape restores focus and movement keys stop during dialogue',()=>{
 const {root,doc,key}=fakeDom();const outside=doc.createElement('button');doc.body.append(outside);outside.focus();
 const got=[],u=mountQuestUI(root,{onIntent:i=>got.push(i)});u.render({dialogue:dialogue('qa-focus',[{label:'Sim'},{label:'Não'}])});
 assert.equal(doc.activeElement.textContent,'Sim');const e=key('ArrowDown');assert(e.stopped&&e.defaultPrevented);assert.equal(doc.activeElement.textContent,'Não');
 key('Escape');assert.equal(doc.activeElement,outside);assert.equal(root.dataset.ilhaUi,'livre');assert.deepEqual(got,[]);u.destroy();
});
check('same quest after q=null does not celebrate completed account B',()=>{
 const {root}=fakeDom(),u=mountQuestUI(root,{onIntent(){}});
 u.render({quest:q()});u.render({quest:null});u.render({quest:q({status:'completed',rewardClaimed:true})});
 assert.notEqual(root.dataset.ilhaUi,'ganho','false reward celebration after clearing quest/context');
});
check('throttled repeat must not clear closed-dialogue latch',()=>{
 const {root}=fakeDom(),got=[],u=mountQuestUI(root,{onIntent:i=>got.push(i)});
 const v={interaction:{type:'dialogue',targetId:'npc-pescador'},dialogue:dialogue('qa-dialogue',[{label:'Agora não'}])};
 u.render({interaction:v.interaction});click(root,'.iq-acao');u.render(v);pick(root,'Agora não');
 assert.equal(root.dataset.ilhaUi,'livre');click(root,'.iq-acao');assert.equal(got.length,1,'second intent should be throttled');
 u.render(v);assert.equal(root.dataset.ilhaUi,'livre','stale host view reopens despite throttled intent');
});
check('stale option after destroy must not mutate root/mounted mode',()=>{
 const {root}=fakeDom(),got=[],u=mountQuestUI(root,{onIntent:i=>got.push(i)});
 u.render({dialogue:dialogue('qa-dialogue',[{label:'Aceitar',intent:{type:'accept',targetId:'npc-pescador'}}])});
 const old=root.querySelector('.iq-opcao');u.destroy();assert.equal(root.dataset.ilhaUi,undefined);
 const next=mountQuestUI(root,{onIntent:i=>got.push(i)});next.render({dialogue:dialogue('qa-new')});
 assert.equal(root.dataset.ilhaUi,'fala');old.click();assert.deepEqual(got,[]);
 assert.equal(root.dataset.ilhaUi,'fala','stale onclick changed new mount mode');
});
check('actual D01 + actual D03; synthetic host/position, complete 4 paths',()=>{
 const definition=JSON.parse(readFileSync(new URL('../core/fixtures/ilha-farol.json',import.meta.url),'utf8'));
 const plans=[['caixa-praia','componente-litoral'],['componente-litoral','caixa-praia'],['caixa-praia','componente-dive'],['componente-dive','caixa-praia']];
 const targetMap={'npc-pescador':'vila-mares','npc-pesquisador':'observatorio-mare','caixa-praia':'costa-piscinas','componente-litoral':'costa-piscinas','componente-dive':'costa-piscinas','mecanismo-farol':'farol-interior'};
 const targetType={'npc-pescador':'dialogue','npc-pesquisador':'dialogue','caixa-praia':'inspect','componente-litoral':'collect','componente-dive':'collect','mecanismo-farol':'interact'};
 for(const [route,order] of plans.entries()){
  const {root,advance}=fakeDom(),storage=makeStorage(),scope='qa-account-'+route,actorId='qa-actor-'+route,runId='qa-run-'+route;
  const opts={definition,storage,scope,actorId,runId},session=openQuestSession(opts).session;
  let target='npc-pescador',serial=0,dlg=null,u,got=[],accepted=[];
  function render(r=null){const token=scope+':'+runId;u.render({session:token,rewardNotice:r?.ok&&r.effects.some(e=>e.type==='rewardGranted')?{id:session.snapshot().cursor.eventIds.at(-1),session:token}:null,quest:{...session.view(),id:'ilha-farol',title:'QA',reward:{name:'Luminária',kind:'Decoração'}},interaction:target?{type:targetType[target],targetId:target}:null,dialogue:dlg});}
  function offer(choices=[]){dlg=dialogue('qa-talk-'+(++serial),choices);}
  function onIntent(i){
   assert.deepEqual(Object.keys(i).sort(),['targetId','type']);got.push(i);
   // No synthetic UI actor/map facts. Host chooses targetMap from the current nearby target.
   if(i.targetId!=='ilha-farol')assert.equal(i.targetId,target,'wrong synthetic proximity');
   if(i.type==='dialogue'&&i.targetId==='npc-pescador'&&session.view().status==='available'){
    offer([{label:'Aceitar',intent:{type:'accept',targetId:target}},{label:'Agora não'}]);render();return;
   }
   const sequence=session.snapshot().cursor.lastSequence+1;
   const r=session.dispatch({eventId:runId+'-qa-'+sequence,sequence,runId,actorId,type:i.type,mapId:targetMap[target],targetId:i.targetId,payload:{}});
   assert(r.ok,JSON.stringify(r));accepted.push(i.type);dlg=null;
   if(i.type==='accept')offer([{label:'Ouvir',intent:{type:'dialogue',targetId:target}}]);
   else if(i.type==='dialogue'&&i.targetId==='npc-pesquisador')offer([{label:'Receber',intent:{type:'claim',targetId:target}}]);
   else if(i.type==='dialogue')offer();render(r);
  }
  u=mountQuestUI(root,{onIntent});render();click(root,'.iq-acao');pick(root,'Agora não');assert.equal(session.view().status,'available');advance(700);
  click(root,'.iq-acao');pick(root,'Aceitar');advance(700);pick(root,'Ouvir');click(root,'.iq-segue');
  // pause and resume via actual journal buttons, no quest progress on close.
  click(root,'.iq-chip');root.querySelectorAll('button').find(b=>b.textContent==='Pausar').click();
  root.querySelectorAll('button').find(b=>b.textContent==='Retomar').click();click(root,'.iq-chip');
  for(const t of [...order,'mecanismo-farol','npc-pesquisador']){target=t;advance(700);render();click(root,'.iq-acao');}
  pick(root,'Receber');assert.equal(session.view().rewardClaimed,true);assert.equal(session.snapshot().ledger.length,1);assert.equal(root.dataset.ilhaUi,'ganho');
  assert.deepEqual(accepted,['accept','dialogue','pause','resume',...order.map(t=>targetType[t]),'interact','dialogue','claim']);click(root,'.iq-carta');u.destroy();
 }
});
let failures=0;for(const [name,fn] of tests){try{await fn();console.log('PASS '+name);}catch(e){failures++;console.log('FAIL '+name+': '+e.message);}}
console.log(JSON.stringify({tests:tests.length,failures}));if(failures)process.exitCode=1;
