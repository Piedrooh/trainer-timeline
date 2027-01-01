// D01 R1 + D03 initial UI: regression probe for duplicated celebration, no duplicate durable reward.
// Requires reviewed source in a disposable combined checkout, Node and synthetic DOM only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {openQuestSession,withAccountLock} from '../core/index.js';import {mountQuestUI} from '../ui/quest-ui.js';import {fakeDom} from './fake-dom.mjs';import {makeStorage} from './fixture.mjs';
const definition=JSON.parse(readFileSync(new URL('../core/fixtures/ilha-farol.json',import.meta.url),'utf8'));
const storage=makeStorage(),scope='qa-account-a',actorId='qa-player-a',runId='qa-run-a',params={storage,scope,actorId,runId,definition};
const open=()=>openQuestSession(params).session;
const make=(s,type,mapId,targetId)=>{const sequence=s.snapshot().cursor.lastSequence+1;return {type,mapId,targetId,eventId:runId+'-qa-'+sequence,sequence,runId,actorId,payload:{}}};
const a=open();for(const ev of [['accept','vila-mares','npc-pescador'],['dialogue','vila-mares','npc-pescador'],['inspect','costa-piscinas','caixa-praia'],['collect','costa-piscinas','componente-litoral'],['interact','farol-interior','mecanismo-farol'],['dialogue','observatorio-mare','npc-pesquisador']])a.dispatch(make(a,...ev));
const b=open(),ev=make(a,'claim','observatorio-mare','npc-pesquisador');
const da=fakeDom(),db=fakeDom(),ua=mountQuestUI(da.root,{onIntent(){}}),ub=mountQuestUI(db.root,{onIntent(){}});
const view=s=>({quest:{...s.view(),id:'ilha-farol',title:'QA',reward:{name:'Luminária'}}});
ua.render(view(a));ub.render(view(b));
let tail=Promise.resolve();const locks={request(name,opts,f){const p=tail.then(()=>f({name,mode:opts.mode}));tail=p.catch(()=>{});return p;}};
const [r1,r2]=await Promise.all([withAccountLock({locks,scope},()=>a.dispatch(ev)),withAccountLock({locks,scope},()=>b.dispatch(ev))]);ua.render(view(a));ub.render(view(b));
console.log(JSON.stringify({effects:[r1.effects,r2.effects],secondReason:r2.reason,ledger:a.snapshot().ledger.length,uiA:da.root.dataset.ilhaUi,uiB:db.root.dataset.ilhaUi}));
assert.equal(r1.effects.filter(e=>e.type==='rewardGranted').length,1);
assert.deepEqual(r2.effects,[]);assert.equal(r2.reason,'already-committed');assert.equal(a.snapshot().ledger.length,1);
assert.equal(da.root.dataset.ilhaUi,'ganho');assert.notEqual(db.root.dataset.ilhaUi,'ganho','D03 celebrates even though stale tab received no reward effect');
