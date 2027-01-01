// Actual STORY-C initial + STORY-B-R1 + B-R2 + D03-R2. Synthetic scene; no V1 migration or production.
import assert from 'node:assert/strict';
import * as story from '../story-progression/index.js';
import {createStoryHost} from '../story-host/index.js';
import {createField,STEP} from '../motion/index.js';
import {plain} from '../motion/tests/helpers.js';
import {createFieldInput} from '../host/index.js';
import {page} from '../host/tests/dom.js';
import {mountQuestUI} from '../ui/quest-ui.js';
import {actionRegistry,createInteractionAdapter} from './interaction-adapter.mjs';

const mapId='qa-story-map',who={scope:'conta-teste-v2-field',actorId:'qa-player'},guide='qa-guide',shared='qa-shared',idle='qa-idle';
const place=id=>({targetId:id,mapId}),q=(id,title,target,step)=>({id,revision:1,kind:'side',chapterId:null,title,requires:{quests:[],flags:[]},repeatPolicy:'once',accept:place(target),steps:[step],claim:place(target),rewards:[{id:'reward-'+id,kind:'decorationUnlock',itemId:'item-'+id,grant:'once'}],setsFlags:[]});
const catalog={schemaVersion:2,id:'qa-story',flags:[],chapters:[],quests:[
 q('qa-collect','Physical test',guide,{id:'pick',type:'collect',targets:[shared],mapId,requires:[],text:'Collect'}),
 q('qa-talk','Dialogue test',shared,{id:'talk',type:'dialogue',targets:[shared],mapId,requires:[],text:'Talk'})
]};
assert.equal(story.validateCatalog(catalog).ok,true);
const line=(label,type)=>({lines:[label],choices:[{label,type}]}),talk=(kind)=>[
 ...(kind==='dialogue'?[{when:[{status:['accepted','active']},{stepId:'talk',not:true}],...line('Contar','dialogue')}]:[]),
 {when:[{status:['available','abandoned']}],...line('Aceitar','accept')},
 {when:[{status:['rewardPending']}],...line('Receber','claim')},
 {lines:['Sem novidades.']}
];
const content={names:{[guide]:'Guia',[shared]:'Amigo',[idle]:'Visitante'},quests:{'qa-collect':{talk:{[guide]:talk('physical')}},'qa-talk':{talk:{[shared]:talk('dialogue')}}},
 idle:{[idle]:[{lines:['Boa manhã.']}]},menu:{lines:['Sobre o quê?'],leave:'Nada'},rewards:{},notices:{'path-blocked':'Sem alcance.','ability-missing':'Sem habilidade.','out-of-range':'Mais perto.','saved-elsewhere':'Atualizado.'}};
const idleDialogue=[{mapId,targetId:idle}];
const geometry=()=>plain(8,5,{id:mapId,materials:{rows:Array(5).fill('ccfccccc'),legend:{c:'ground',f:'deepWater'}},objects:[
 {id:guide,x:24,y:64,level:0},{id:shared,x:53,y:40,level:0},{id:idle,x:53,y:8,level:0}
]});
const foot=(x,y,level=0)=>({x,y,level}),rawStore=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
function locks(){const q=new Map();return {request(name,options,fn){const p=(q.get(name)??Promise.resolve()).then(()=>{if(options.signal?.aborted)throw options.signal.reason;return fn({name,mode:options.mode});});q.set(name,p.catch(()=>{}));return p;}};}
const flush=async()=>{for(let i=0;i<6;i++)await new Promise(r=>setImmediate(r));};
let serial=0;
function scene({x=27,y=32,abilities=[],store=rawStore(),lock=locks(),m=geometry()}={}){
 const pg=page(),f=createField({maps:[m],start:{mapId:m.id,x,y},player:{id:who.actorId},companion:null,abilities}),input=createFieldInput();
 let held=[...abilities],view;const outcomes=[],notices=[],queries=[];
 const adapter=createInteractionAdapter({field:f,maps:[m],worldMap:()=>m,catalog,validateCatalog:story.validateCatalog,idleDialogue});
 const world={state:()=>({...f.snapshotView(),returnPermit:f.status().returnPermit}),map:()=>m,tick:f.tick,stop:f.cancelMove,
 clearInteractionPath:q=>{queries.push(q);return adapter(q);}};
 const host=createStoryHost({story,catalog,content,root:pg.root,world,input,storage:store,locks:lock,identity:()=>who,abilities:()=>held,newId:p=>p+'-qa-'+(++serial),
  mountQuestUI(r,c){const ui=mountQuestUI(r,c);return {render(v){view=v;notices.push(v.rewardNotice??null);ui.render(v);},destroy:ui.destroy};},
  onOutcome:o=>outcomes.push(o),report:e=>{throw e;}});
 host.bind(pg.win);
 const mode=()=>pg.root.dataset.ilhaUi,$=s=>{const el=pg.root.querySelector(s);return el&&!el.closest('[hidden]')?el:null;};
 function frame(n=1){for(let i=0;i<n;i++){host.tick(STEP);pg.pass(1000/60);}}
 function go(x,y){const r=f.moveTo({x,y});assert.equal(r.complete,true);for(let i=0;f.status().route&&i<2000;i++)frame();assert.ok(Math.hypot(f.snapshotView().actor.x-x,f.snapshotView().actor.y-y)<.001);}
 async function press(){pg.pass(700);const b=$('.iq-acao');assert.ok(b,'no visible offer '+JSON.stringify(view.interaction));b.click();await flush();return outcomes.at(-1);}
 function options(){for(let i=0;mode()==='fala'&&!$('.iq-opcoes')&&i<20;i++)$('.iq-segue').click();return [...pg.root.querySelectorAll('.iq-opcao')].filter(b=>!b.closest('[hidden]'));}
 async function answer(label){const b=options().find(b=>b.textContent===label);assert.ok(b,'no choice '+label);pg.pass(700);b.click();await flush();return outcomes.at(-1);}
 function close(){pg.pass(700);pg.key('Escape');}
 return {f,m,host,world,adapter,queries,store,lock,press,answer,close,mode,go,frame,notice:()=>view.notice,view:()=>view,notices,outcomes,
  save:()=>JSON.parse(store.getItem(story.storageKey(who.scope))??'null'),ability:list=>{held=[...list];f.setAbilities(held);host.sync();},destroy:()=>host.destroy()};
}
const probe=(s,action,target=shared,to=foot(53,40),over={})=>s.adapter({mapId:s.m.id,from:foot(s.f.snapshotView().actor.x,s.f.snapshotView().actor.y),to,targetId:target,action,...over});
const cases=[
 ['exact V2 registry mixed roles and authored idle map',()=>{
  const r=actionRegistry({catalog,validateCatalog:story.validateCatalog,idleDialogue});assert.deepEqual([...r.get(mapId+'\0'+shared)].sort(),['accept','claim','collect','dialogue']);
  assert.deepEqual([...r.get(mapId+'\0'+idle)],['dialogue']);assert.equal(r.has('elsewhere\0'+idle),false);
  assert.throws(()=>actionRegistry({catalog:{...catalog,schemaVersion:1},validateCatalog:story.validateCatalog}),/catalog/);
 }],
 ['same target dialogue crosses canal; collect denied, unregistered action never falls back to dialogue',()=>{
  const s=scene();try{
   assert.equal(probe(s,'dialogue'),true);assert.equal(probe(s,'accept'),true);assert.equal(probe(s,'claim'),true);assert.equal(probe(s,'collect'),false);
   for(const action of ['inspect','interact','walk',undefined,null])assert.equal(probe(s,action),false);
   assert.equal(probe(s,'collect',shared,foot(53,40),{role:'dialogue'}),false);
   s.ability(['cross-deep-water']);assert.equal(probe(s,'collect'),true);
  }finally{s.destroy();}
 }],
 ['inspect/interact exact actions also use physical policy; authored target on boundary rejected',()=>{
  const m=geometry(),f=createField({maps:[m],start:{mapId:m.id,x:27,y:32},player:{id:who.actorId},companion:null});const c=structuredClone(catalog);c.quests[0].steps.push({id:'inspect',type:'inspect',targets:[shared],mapId,requires:[],text:'Inspect'},{id:'use',type:'interact',targets:[shared],mapId,requires:[],text:'Use'});
  const make=map=>createInteractionAdapter({field:f,maps:[m],worldMap:()=>map,catalog:c,validateCatalog:story.validateCatalog,idleDialogue});const run=(a,action,to=foot(53,40))=>a({mapId,from:foot(27,32),to,targetId:shared,action});
  const a=make(m);for(const action of ['inspect','interact'])assert.equal(run(a,action),false);f.setAbilities(['cross-deep-water']);for(const action of ['inspect','interact'])assert.equal(run(a,action),true);
  const boundary={...m,objects:m.objects.map(t=>t.id===shared?{...t,x:m.width}:t)};assert.equal(run(make(boundary),'dialogue',foot(m.width,40)),false);
 }],
 ['explicit idle dialogue only at authored map/target, source/end/bounds spoof rejected',()=>{
  const s=scene();try{assert.equal(probe(s,'dialogue',idle,foot(53,8)),true);assert.equal(probe(s,'collect',idle,foot(53,8)),false);
   assert.equal(probe(s,'dialogue',shared,foot(53,40),{from:foot(53,40)}),false);assert.equal(probe(s,'dialogue',shared,foot(24,40)),false);
   assert.equal(probe(s,'dialogue',shared,foot(s.m.width,40)),false);assert.equal(probe(s,'dialogue',shared,foot(53,40),{mapId:'other-map'}),false);
  }finally{s.destroy();}
 }],
 ['actual D03 dialogue/accept/claim across water for same mixed target; physical no-Dive blocked; legitimate collect + reward only once',async()=>{
  const s=scene();try{
   assert.equal(s.view().interaction.targetId,shared);assert.equal(s.view().interaction.type,'dialogue');
   assert.equal((await s.press()).ok,true);assert.equal((await s.answer('Aceitar')).ok,true);await flush();
   assert.equal(s.save().quests.find(q=>q.questId==='qa-talk').runs.at(-1).phase,'accepted');
   await s.press();assert.equal((await s.answer('Contar')).ok,true);await flush();
   await s.press();assert.equal((await s.answer('Receber')).ok,true);await flush();assert.equal(s.save().ledger.length,1);if(s.mode()==='ganho')s.close();
   s.go(24,64);assert.equal(s.view().interaction.targetId,guide);await s.press();assert.equal((await s.answer('Aceitar')).ok,true);await flush();
   s.go(27,32);const before=JSON.stringify(s.save()),bad=await s.host.worldFact({type:'collect',targetId:shared});
   assert.equal(bad.reason,'path-blocked');assert.equal(JSON.stringify(s.save()),before);assert.equal(s.notice()?.text,'Sem alcance.');
   const forged=await s.host.worldFact({type:'inspect',targetId:shared});assert.equal(forged.reason,'not-eligible');assert.equal(JSON.stringify(s.save()),before);
   assert.equal(s.queries.some(q=>q.targetId===shared&&q.action==='collect'),true);
   s.ability(['cross-deep-water']);assert.equal(s.view().interaction.type,'collect');assert.equal((await s.press()).ok,true);await flush();
   assert.equal(s.save().quests.find(q=>q.questId==='qa-collect').runs.at(-1).progress[0].stepId,'pick');
   s.go(24,64);await s.press();assert.equal((await s.answer('Receber')).ok,true);await flush();
   assert.equal(s.save().ledger.length,2);assert.equal(s.notices.filter(Boolean).length,2);
   if(s.mode()==='ganho')s.close();const raw=JSON.stringify(s.save());const replay=await s.host.worldFact({type:'collect',targetId:shared});assert.equal(replay.ok,false);assert.equal(JSON.stringify(s.save()),raw);
   const re=scene({store:s.store,lock:s.lock,x:24,y:64});try{assert.equal(re.save().ledger.length,2);assert.equal(re.notices.filter(Boolean).length,0);assert.equal(re.mode(),'livre');}finally{re.destroy();}
  }finally{s.destroy();}
 }],
 ['emergency blocks mixed dialogue and physical; actual host refuses world fact',async()=>{
  const s=scene({x:40,y:40,abilities:['cross-deep-water']});try{s.ability([]);assert.ok(s.f.status().returnPermit.length);assert.equal(probe(s,'dialogue'),false);assert.equal(probe(s,'collect'),false);assert.equal(s.view().interaction,null);assert.equal((await s.host.worldFact({type:'collect',targetId:shared})).ok,false);}finally{s.destroy();}
 }]
];let pass=0,fail=0;for(const [name,fn] of cases){try{await fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.error('FAIL '+name+': '+e.stack);}}console.log(JSON.stringify({pass,fail}));if(fail)process.exitCode=1;
