// Actual FIELD-B R2 + FIELD-C R1 + D01-R1, synthetic geometry and intent-only UI stub.
// No asset, production account, browser or UI claim.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createField,STEP} from '../motion/index.js';
import {plain,campo,casa} from '../motion/tests/helpers.js';
import {createFieldHost,createFieldInput,locateTarget} from '../host/index.js';
import {content} from '../host/content/ilha-farol.js';
import * as core from '../d01/index.js';
import {createInteractionAdapter,crossesMaterial} from './interaction-adapter.mjs';
const definition=JSON.parse(readFileSync(new URL('../d01/fixtures/ilha-farol.json',import.meta.url),'utf8'));
const who={scope:'qa-account',actorId:'qa-player'},runId='qa-run';
const foot=(x,y,level=0)=>({x,y,level}),query=(f,a,b,targetId='test-target',mapId=f.snapshotView().mapId)=>f.clearInteractionPath({mapId,from:a,to:b,targetId});
const walk=(f,n,dx,dy)=>{for(let i=0;i<n;i++)f.tick(STEP,{dx,dy});};
const make=(m,x,y,opts={})=>createField({maps:[m],start:{mapId:m.id,x,y},player:{id:who.actorId},companion:null,...opts});
const river=()=>plain(8,5,{id:'costa-piscinas',materials:{rows:Array(5).fill('ccfccccc'),legend:{c:'ground',f:'deepWater'}}});
const world=(f,m,objects,def=definition,footprint)=>{const worldMap=()=>({...m,objects});return {state:()=>f.snapshotView(),map:worldMap,clearInteractionPath:createInteractionAdapter({field:f,maps:[m],worldMap,definition:def,footprint}),tick:f.tick,stop:f.cancelMove};};
async function hostScene({m=river(),x=27,y=40,target=foot(53,40),required=false,abilities=[],id='componente-litoral'}={}){
 const f=make(m,x,y,{abilities}),obj={id,...target,...(required?{requiresAbility:'cross-deep-water'}:{})},w=world(f,m,[obj]);
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const locks={request:async(name,options,cb)=>cb({name,mode:options.mode})};
 const open=core.openQuestSession({storage,definition,...who,runId});assert.equal(open.ok,true);
 const session=open.session;await core.withAccountLock({locks,scope:who.scope},()=>{
  for(const [sequence,type] of [[1,'accept'],[2,'dialogue']])assert.equal(session.dispatch({eventId:'qa-init-'+sequence,runId,sequence,type,actorId:who.actorId,mapId:'vila-mares',targetId:'npc-pescador',payload:{}}).ok,true);
 });
 let ui,view,serial=0;const outcomes=[];
 const host=createFieldHost({core,definition,content,root:{},world:w,input:createFieldInput(),storage,locks,identity:()=>who,abilities:()=>abilities,
  mountQuestUI(root,callbacks){ui=callbacks;return {render(v){view=v;},destroy(){}};},newId:p=>p+'-qa-'+(++serial),onOutcome:o=>outcomes.push(o)});
 return {f,w,storage,host,view:()=>view,async press(extra={}){ui.onIntent({type:'collect',targetId:id,...extra});await new Promise(r=>setImmediate(r));return outcomes.at(-1);},
  hasPart:()=>core.load(storage,who.scope).snapshot.progress.some(p=>p.stepId==='peca-b')};
}
const cases=[
 ['physical same shore actual C + D01, repeat accepted once',async()=>{
  const s=await hostScene({target:foot(24,48)});try{const r=await s.press();assert.equal(r.ok,true);assert.equal(s.hasPart(),true);const raw=s.storage.getItem(core.storageKey(who.scope));await s.press();assert.equal(s.storage.getItem(core.storageKey(who.scope)),raw);assert.equal(core.load(s.storage,who.scope).snapshot.progress.filter(x=>x.stepId==='peca-b').length,1);}finally{s.host.destroy();}
 }],
 ['unguarded far shore no Dive refused by actual C before durable progress',async()=>{
  const s=await hostScene();try{assert.equal(query(s.f,foot(27,40),foot(53,40)),true);const before=s.f.snapshotView(),status=s.f.status(),raw=s.storage.getItem(core.storageKey(who.scope));const r=await s.press();assert.equal(r.reason,'path-blocked');assert.equal(s.hasPart(),false);assert.equal(s.storage.getItem(core.storageKey(who.scope)),raw);assert.deepEqual(s.f.snapshotView(),before);assert.deepEqual(s.f.status(),status);}finally{s.host.destroy();}
 }],
 ['required or unguarded far shore with Dive passes actual C',async()=>{
  for(const required of [true,false]){const s=await hostScene({required,abilities:['cross-deep-water']});try{assert.equal((await s.press()).ok,true);assert.equal(s.hasPart(),true);}finally{s.host.destroy();}}
 }],
 ['target ability separate from geometry: same shore required Dive refused',async()=>{
  const s=await hostScene({target:foot(24,48),required:true});try{assert.equal((await s.press()).reason,'ability-missing');assert.equal(s.hasPart(),false);}finally{s.host.destroy();}
 }],
 ['physical same deep water with ability valid, without ability emergency fail closed',()=>{
  const m=river(),f=make(m,40,24,{abilities:['cross-deep-water']}),w=world(f,m,[{id:'componente-litoral',...foot(40,40)}]);
  const q={mapId:m.id,from:foot(40,24),to:foot(40,40),targetId:'componente-litoral'};
  assert.equal(w.clearInteractionPath(q),true);f.setAbilities([]);assert.ok(f.status().returnPermit.length);assert.equal(w.clearInteractionPath(q),false);
 }],
 ['intentional dialogue across deep channel remains visible/reachable by actual C proximity',()=>{
  const m={...river(),id:'vila-mares'},f=make(m,27,40),w=world(f,m,[{id:'npc-pescador',...foot(53,40)}]);
  const r=locateTarget({world:w,actorId:who.actorId,targetId:'npc-pescador'});assert.equal(r.ok,true);assert.equal(r.distance,26);
 }],
 ['actual C physical target on map upper edge denied, both from/to half-open',async()=>{
  const s=await hostScene({x:120,target:foot(128,40)});try{assert.equal((await s.press()).reason,'path-blocked');assert.equal(s.hasPart(),false);
   assert.equal(s.w.clearInteractionPath({mapId:'costa-piscinas',from:foot(128,40),to:foot(128,40),targetId:'componente-litoral'}),false);
  }finally{s.host.destroy();}
 }],
 ['query cannot spoof from/to, target role, unknown/mixed role or duplicate ID',()=>{
  const m=river(),f=make(m,27,40),obj={id:'componente-litoral',...foot(53,40)},w=world(f,m,[obj]),q={mapId:m.id,from:foot(27,40),to:foot(53,40),targetId:obj.id};
  assert.equal(w.clearInteractionPath({...q,role:'dialogue'}),false);
  assert.equal(w.clearInteractionPath({...q,from:foot(53,40)}),false);
  assert.equal(w.clearInteractionPath({...q,to:foot(24,40)}),false);
  const valid={id:obj.id,...foot(24,40)},q2={...q,to:foot(24,40)},mixed=structuredClone(definition);mixed.steps.push({type:'dialogue',mapId:m.id,targets:[obj.id]});
  assert.equal(world(f,m,[valid],mixed).clearInteractionPath(q2),false);
  assert.equal(world(f,m,[{...valid,id:'unknown'}]).clearInteractionPath({...q2,targetId:'unknown'}),false);
  assert.equal(world(f,m,[valid,valid]).clearInteractionPath(q2),false);
  assert.equal(world(f,m,[valid]).clearInteractionPath(q2),true);
 }],
 ['non-water missing material capability also blocks physical; dialogue not blocked solely by material',()=>{
  const m=river();m.materials={rows:Array(5).fill('cctccccc'),legend:{c:'ground',t:'tallGrass'}};m.access={tallGrass:'field-skill'};
  const f=make(m,27,40),w=world(f,m,[{id:'componente-litoral',...foot(53,40)}]),q={mapId:m.id,from:foot(27,40),to:foot(53,40),targetId:'componente-litoral'};
  assert.equal(w.clearInteractionPath(q),false);f.setAbilities(['field-skill']);assert.equal(w.clearInteractionPath(q),true);
 }],
 ['actual asymmetric footprint touches material face without crossing',()=>{
  const box={x0:32,y0:0,x1:48,y1:80},p={left:5,right:5,up:4,down:2};
  assert.equal(crossesMaterial(foot(27,12),foot(27,60),box,p),false);
  assert.equal(crossesMaterial(foot(27.01,12),foot(27.01,60),box,p),true);
  assert.equal(crossesMaterial(foot(27,12),foot(53,60),box,p),true);
  // Same physical B footprint override as used by adapter.
  const m=river(),profile={left:3,right:3,up:4,down:2},f=make(m,29,24,{player:{id:who.actorId,footprint:profile}}),
   w=world(f,m,[{id:'componente-litoral',...foot(29,48)}],definition,profile);
  assert.equal(w.clearInteractionPath({mapId:m.id,from:foot(29,24),to:foot(29,48),targetId:'componente-litoral'}),true);
 }],
 ['B LOS still blocks physical wall and emergency even when ability confirmed',async()=>{
  const m=river();m.collision.rows=Array(5).fill('..#.....');const s=await hostScene({m,abilities:['cross-deep-water']});
  try{assert.equal((await s.press()).reason,'path-blocked');assert.equal(s.hasPart(),false);}finally{s.host.destroy();}
 }]
];let pass=0,fail=0;for(const [n,fn] of cases){try{await fn();pass++;console.log('PASS '+n);}catch(e){fail++;console.error('FAIL '+n+': '+e.message);}}console.log(JSON.stringify({pass,fail}));if(fail)process.exitCode=1;
