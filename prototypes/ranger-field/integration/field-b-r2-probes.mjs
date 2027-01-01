// Actual FIELD-B R2 + FIELD-C R1 + D01-R1, synthetic geometry and intent-only UI stub.
// No asset, production account, browser or UI claim.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createField,STEP} from '../motion/index.js';
import {plain,campo,casa} from '../motion/tests/helpers.js';
import {createFieldHost,createFieldInput,locateTarget} from '../host/index.js';
import {content} from '../host/content/ilha-farol.js';
import * as core from '../d01/index.js';
const definition=JSON.parse(readFileSync(new URL('../d01/fixtures/ilha-farol.json',import.meta.url),'utf8'));
const who={scope:'qa-account',actorId:'qa-player'},runId='qa-run';
const foot=(x,y,level=0)=>({x,y,level}),query=(f,a,b,targetId='test-target',mapId=f.snapshotView().mapId)=>f.clearInteractionPath({mapId,from:a,to:b,targetId});
const walk=(f,n,dx,dy)=>{for(let i=0;i<n;i++)f.tick(STEP,{dx,dy});};
const make=(m,x,y,opts={})=>createField({maps:[m],start:{mapId:m.id,x,y},player:{id:who.actorId},companion:null,...opts});
const river=()=>plain(8,5,{id:'costa-piscinas',materials:{rows:Array(5).fill('ccfccccc'),legend:{c:'ground',f:'deepWater'}}});
const world=(f,m,objects)=>({state:()=>f.snapshotView(),map:()=>({...m,objects}),clearInteractionPath:f.clearInteractionPath,tick:f.tick,stop:f.cancelMove});
async function hostScene({m=river(),x=27,y=40,target=foot(53,40),required=false,abilities=[]}={}){
 const id='componente-litoral',f=make(m,x,y,{abilities}),obj={id,...target,...(required?{requiresAbility:'cross-deep-water'}:{})},w=world(f,m,[obj]);
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const locks={request:async(name,options,cb)=>cb({name,mode:options.mode})};
 const open=core.openQuestSession({storage,definition,...who,runId});assert.equal(open.ok,true);
 const session=open.session;await core.withAccountLock({locks,scope:who.scope},()=>{
  for(const [sequence,type] of [[1,'accept'],[2,'dialogue']])assert.equal(session.dispatch({eventId:'qa-init-'+sequence,runId,sequence,type,actorId:who.actorId,mapId:'vila-mares',targetId:'npc-pescador',payload:{}}).ok,true);
 });
 let ui,view,serial=0;const outcomes=[];
 const host=createFieldHost({core,definition,content,root:{},world:w,input:createFieldInput(),storage,locks,identity:()=>who,abilities:()=>abilities,
  mountQuestUI(root,callbacks){ui=callbacks;return {render(v){view=v;},destroy(){}};},newId:p=>p+'-qa-'+(++serial),onOutcome:o=>outcomes.push(o)});
 return {f,w,storage,host,view:()=>view,async press(){ui.onIntent({type:'collect',targetId:id});await new Promise(r=>setImmediate(r));return outcomes.at(-1);},
  hasPart:()=>core.load(storage,who.scope).snapshot.progress.some(p=>p.stepId==='peca-b')};
}
const cases=[
['same-level wall/corner/cliff blocks, straight clear, source and target boundary checked',()=>{
 const m=plain(8,5,{id:'qa-map',collision:{rows:['........','..#.....','..#.....','........','........']}}),f=make(m,24,24);
 assert.equal(query(f,foot(24,24),foot(56,24)),false);assert.equal(query(f,foot(24,8),foot(56,8)),true);
 assert.equal(query(f,foot(24,8),foot(56,40)),false);assert.equal(query(f,foot(24,8),foot(-1,8)),false);
 assert.equal(query(f,foot(24,8),foot(56,8,1)),false);
 const a=campo(),g=createField({maps:[a,casa()],start:{mapId:a.id,x:216,y:40},companion:null});
 assert.equal(query(g,foot(216,40),foot(232,40,1)),false);
}],
['closed quest gate denies transfer and reentrant mutation; later valid callback enables line',()=>{
 const a=campo(),b=casa();a.doors[0].requiresSteps=['test-step'];
 let f,ready=false,seen=[];f=createField({maps:[a,b],start:{mapId:a.id,x:56,y:70},companion:null,canPassQuestGate:q=>{seen.push(f.setBlocker('test-block',null));return ready;}});
 f.setBlocker('test-block',{x:180,y:120,w:8,h:8});walk(f,5,0,-1);assert.equal(f.snapshotView().mapId,a.id);assert.ok(seen.length);assert.ok(seen.every(x=>x.reason==='busy'));ready=true;walk(f,60,0,-1);assert.equal(f.snapshotView().mapId,b.id);
}],
['emergency permission blocks all interaction (independent of queried source) and revokes at shore',()=>{
 const m=river(),f=make(m,27,40,{abilities:['cross-deep-water']});assert.equal(f.moveTo({x:40,y:40}).complete,true);walk(f,60,0,0);
 f.setAbilities([]);assert.ok(f.status().returnPermit.length);assert.equal(query(f,foot(24,40),foot(16,40)),false);
 assert.equal(f.moveTo({x:24,y:40}).complete,true);walk(f,120,0,0);assert.deepEqual(f.status().returnPermit,[]);assert.equal(query(f,foot(24,40),foot(16,40)),true);
}],
['actual C refuses collectible across solid wall',async()=>{
 const m=river();m.collision.rows=Array(5).fill('..#.....');
 const s=await hostScene({m});try{const r=await s.press();assert.equal(r.reason,'path-blocked');assert.equal(s.hasPart(),false);}finally{s.host.destroy();}
}],
['actual C accepts ordinary valid collectible on same shore',async()=>{
 const s=await hostScene({target:foot(24,48)});try{const r=await s.press();assert.equal(r.ok,true);assert.equal(s.hasPart(),true);}finally{s.host.destroy();}
}],
['actual C blocks water-gated collectible with requiresAbility (even if LOS clear)',async()=>{
 const s=await hostScene({required:true});try{assert.equal(query(s.f,foot(27,40),foot(53,40)),true);const r=await s.press();assert.equal(r.reason,'ability-missing');assert.equal(s.hasPart(),false);}finally{s.host.destroy();}
}],
['actual C permits legitimate Dive and guarded target',async()=>{
 const s=await hostScene({required:true,abilities:['cross-deep-water']});try{const r=await s.press();assert.equal(r.ok,true);assert.equal(s.hasPart(),true);}finally{s.host.destroy();}
}],
['actual C no-Dive unguarded collectible on far shore: should not grant unreachable pickup',async()=>{
 const s=await hostScene();try{assert.equal(query(s.f,foot(27,40),foot(53,40)),true);assert.notEqual(s.f.moveTo({x:53,y:40}).complete,true);const r=await s.press();assert.equal(r.ok,false,JSON.stringify({r,progress:s.hasPart(),distance:26}));assert.equal(s.hasPart(),false);}finally{s.host.destroy();}
}],
['bounds: endpoint exactly map.width is out-of-grid and should be rejected',()=>{
 const m=plain(8,5,{id:'qa-map'}),f=make(m,120,40);
 assert.equal(query(f,foot(120,40),foot(128,40)),false);
}]
];let pass=0,fail=0;for(const [n,fn] of cases){try{await fn();pass++;console.log('PASS '+n);}catch(e){fail++;console.error('FAIL '+n+': '+e.message);}}console.log(JSON.stringify({pass,fail}));if(fail)process.exitCode=1;
