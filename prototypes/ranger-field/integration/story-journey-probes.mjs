// Unified actual-module smoke: B-R2 + C-R1 + D01-R1 + D03-R2 + A-R1.
// Independent scene, dependency-injected Canvas and minimal DOM. No production data.
import assert from 'node:assert/strict';

import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {createField,STEP} from '../motion/index.js';
import {createFieldInput} from '../host/index.js';
import {createStoryHost} from '../story-host/index.js';
import {storyFixture} from './story-journey-fixture.mjs';
import {page,engine} from '../host/tests/dom.js';
import {mountQuestUI} from '../ui/quest-ui.js';
import * as story from '../story-progression/index.js';
import {createFieldRenderer,createCamera,chooseZoom,followCamera,viewSize} from '../render/index.js';
import {Soft} from '../render/tests/tela-soft.js';
import {createInteractionAdapter} from './interaction-adapter.mjs';
import {unifiedFixture,unifiedAtlas} from './unified-fixture.mjs';

const A={scope:'conta-teste-v2-journey-a',actorId:'qa-player'},B={scope:'conta-teste-v2-journey-b',actorId:'qa-player'},F=unifiedFixture(),{atlas,image:softImage}=unifiedAtlas();
const {catalog,content,scenes,requirements}=storyFixture(F);
assert.equal(story.validateCatalog(catalog).ok,true);
const require=createRequire(import.meta.url);let native=null;
try{if(!process.env.FIELD_SOFT)native=require('@napi-rs/canvas');}catch{}
const createCanvas=native?native.createCanvas:(w,h)=>new Soft(w,h);
const image=native?(()=>{const c=createCanvas(softImage.width,softImage.height),g=c.getContext('2d'),d=g.createImageData(c.width,c.height);d.data.set(softImage.data);g.putImageData(d,0,0);return c;})():softImage;
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
function locks(){const q=new Map();return {request(name,options,fn){const p=(q.get(name)??Promise.resolve()).then(()=>{if(options.signal?.aborted)throw options.signal.reason;return fn({name,mode:options.mode});});q.set(name,p.catch(()=>{}));return p;}};}
const flush=()=>new Promise(resolve=>setImmediate(resolve)),near=(p,q,t=1e-4)=>Math.hypot(p.x-q.x,p.y-q.y)<=t;
const stats={frames:0,draws:0,frameMs:[],maps:new Set(),animations:new Set(),cuts:new Set()};
let serial=0;
function scene({store=storage(),lock=locks(),start={mapId:'vila-mares',x:24,y:48},abilities=[]}={}){
 let host,who=A,held=[...abilities],events=[],renderer=null,renderMapId=null,camera=null,view,frames=0;const root=page(),input=createFieldInput(),canvas=createCanvas(320,240),outcomes=[],notices=[],lastActor=new Map(),phase=new Map();
 const field=createField({maps:F.motionMaps,start,player:{id:who.actorId,footprint:F.footprint,speed:F.speed},
  companion:{id:'qa-companion',footprint:F.footprint,speed:F.speed},abilities:held,canPassQuestGate:q=>host?.canPassQuestGate(q)===true});
 const currentMap=()=>F.motionMaps.find(m=>m.id===field.snapshotView().mapId);
 const world={state:()=>({...field.snapshotView(),returnPermit:field.status().returnPermit}),map:currentMap,tick(dt,i){const r=field.tick(dt,i);events.push(...r.events);return r;},stop:field.cancelMove,
  clearInteractionPath:createInteractionAdapter({field,maps:F.motionMaps,worldMap:currentMap,catalog,validateCatalog:story.validateCatalog,footprint:F.footprint})};
 const screenshot=()=>{
  const s=field.snapshotView(),before=JSON.stringify(s),m=F.renderMaps.find(x=>x.id===s.mapId);
  assert.equal(m.width,s.width);assert.equal(m.height,s.height);
  if(renderMapId!==s.mapId){renderer?.destroy();renderMapId=s.mapId;lastActor.clear();phase.clear();camera=createCamera({zoom:chooseZoom(canvas.width,canvas.height,m)});renderer=createFieldRenderer({canvas,map:m,atlas,image,createCanvas,sprites:{'qa-player':'qa-player','qa-companion':'npc'}});}
  const animated=a=>{
   assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y)&&a.x>=0&&a.y>=0&&a.x<m.width&&a.y<m.height,'invalid physical foot');
   const prev=lastActor.get(a.id);const d=prev?Math.hypot(a.x-prev.x,a.y-prev.y):0;assert.ok(d<=F.speed*STEP*1.25+0.01,'teleport '+d);
   const next=((phase.get(a.id)??0)+d/24)%1;phase.set(a.id,next);lastActor.set(a.id,a);stats.animations.add(a.animation);
   return {...a,animation:{name:a.animation,phase:next}};
  };
  const actor=animated(s.actor),actors=s.actors.map(animated);camera=followCamera(camera,{...s.actor,moving:s.actor.animation==='walk'},STEP,viewSize(canvas.width,canvas.height,camera.zoom),m);
  const presence=new Map(host.scene(s.mapId).map(t=>[t.id,t.present]));
  const r=renderer.render({...s,actor,actors,camera,objects:Object.fromEntries([...presence].map(([id,present])=>[id,{state:present?'visible':'hidden'}]))},{time:frames*1000/60});const trainer=r.list.find(x=>x.id===who.actorId);
  assert.ok(trainer,'trainer missing draw item');assert.equal(trainer.z,0,'duplicate height');assert.equal(r.list.filter(x=>x.id===who.actorId).length,1);
  assert.equal(canvas.getContext('2d').imageSmoothingEnabled,false);assert.equal(JSON.stringify(field.snapshotView()),before,'render mutated world');
  stats.frames++;stats.draws+=r.draws;stats.maps.add(s.mapId);stats.cuts.add(trainer.cut);
  return r;
 };
 host=createStoryHost({story,catalog,content,scenes,requirements,root:root.root,world,input,storage:store,locks:lock,identity:()=>who,abilities:()=>held,newId:p=>p+'-unified-'+(++serial),
  mountQuestUI(el,callbacks){const u=mountQuestUI(el,callbacks);return {render(v){view=v;notices.push(v.rewardNotice??null);u.render(v);},destroy:u.destroy};},onOutcome:o=>outcomes.push(o),report:e=>{throw e;}});
 host.bind(root.win);
 function frame(n=1){for(let i=0;i<n;i++){const t=performance.now();host.tick(STEP);screenshot();frames++;stats.frameMs.push(performance.now()-t);root.pass(1000/60);}}
 function route(target){const r=field.moveTo(target);assert.equal(r.complete,true,'unreachable authored target '+JSON.stringify(target)+' '+JSON.stringify(r));for(let i=0;field.status().route&&i<5000;i++)frame();assert.equal(field.status().route,null,'route stalled');}
 function go(x,y){route({x,y});assert.ok(near(field.snapshotView().actor,{x,y}),'did not reach');}
 function through(doorId,to){route({doorId});assert.equal(field.snapshotView().mapId,to,'gate not traversed '+doorId);}
 const mode=()=>root.root.dataset.ilhaUi,button=s=>{const e=root.root.querySelector(s);return e&&!e.closest('[hidden]')?e:null;};
 async function press(){root.pass(700);const b=button('.iq-acao');assert.ok(b,'no real D03 visible action '+JSON.stringify(view.interaction));b.click();await flush();return outcomes.at(-1);}
 function lines(){for(let i=0;mode()==='fala'&&!button('.iq-opcoes');i++){assert.ok(i<20,'dialogue lines stalled');const b=button('.iq-segue');assert.ok(b);b.click();}}
 async function answer(label,wait=true){lines();root.pass(700);const b=[...root.root.querySelectorAll('.iq-opcao')].find(x=>x.textContent===label&&!x.closest('[hidden]'));assert.ok(b,'no visible real choice '+label);b.click();if(wait)await flush();return outcomes.at(-1);}
 function ability(list,{sync=true}={}){held=[...list];const r=field.setAbilities(held);if(sync)host.sync();return r;}
 function pixel(x,y){const r=screenshot(),px=(x-r.view.x)*r.zoom-r.sub.x,py=(y-r.view.y)*r.zoom-r.sub.y;assert.ok(px>=0&&py>=0&&px<canvas.width&&py<canvas.height,'pixel outside viewport');return native?[...canvas.getContext('2d').getImageData(px,py,1,1).data]:canvas.at(px,py);}
 return {field,world,host,root,frame,go,through,press,answer,lines,ability,mode,view:()=>view,notices,outcomes,events,store,lock,canvas,
  save:()=>JSON.parse(store.getItem(story.storageKey(who.scope))??'null'),swap(person,{sync=true}={}){who=person;if(sync)host.sync();},command(type,id){const q=[...host.journal().main,...host.journal().side].find(q=>q.questId===id);return host.command({type,questId:id,runId:q.runId,session:q.session});},close(){host.destroy();renderer?.destroy();},render:screenshot,input,pixel};
}
const row=(s,id)=>[...s.host.journal().main,...s.host.journal().side].find(q=>q.questId===id), step=(s,id,n)=>row(s,id).steps.find(x=>x.id===n).status;
const main='qa-main',side='qa-side';
const presence=s=>s.host.scene('costa-piscinas').find(o=>o.id==='componente-dive').present;
const visible=s=>s.render().list.some(o=>o.id==='componente-dive:marker');
const flushAll=async()=>{for(let i=0;i<5;i++)await flush();};
async function talk(s,label){await s.press();assert.equal((await s.answer(label)).ok,true);await flushAll();}
async function full(){
 const s=scene({abilities:['dive']});let b,c;
 try{
  s.frame();assert.equal(s.save(),null);assert.equal(presence(s),false);
  await talk(s,'Aceitar');await talk(s,'Contar');assert.equal(presence(s),true);assert.equal(step(s,main,'pista'),'done');
  s.go(72,24);await talk(s,'Aceitar');assert.equal(row(s,side).status,'accepted');assert.equal(s.host.journal().activeQuestId,main);
  assert.equal((await s.command('pause',main)).ok,true);assert.equal(row(s,main).status,'paused');assert.equal((await s.command('select',side)).ok,true);
  s.go(80,56);assert.deepEqual(s.pixel(80,36),[230,60,70,255]);assert.deepEqual(s.pixel(80,52),[30,150,70,255]);
  s.go(184,50);assert.deepEqual(s.pixel(184,34),[0,85,40,255]);s.go(184,88);assert.deepEqual(s.pixel(184,68),[230,60,70,255]);
  s.go(232,96);s.input.stick(0,1);s.frame(60);s.input.stickEnd();assert.equal(s.field.snapshotView().actor.y,108);assert.equal(s.field.snapshotView().actor.level,0);
  s.go(232,208);s.go(232,144);assert.equal(s.field.snapshotView().actor.level,1);s.go(232,208);assert.equal(s.field.snapshotView().actor.level,0);
  s.through('vila-costa','costa-piscinas');s.go(40,56);assert.equal((await s.press()).ok,true);await flushAll();
  assert.equal(step(s,side,'side-inspect'),'done');assert.notEqual(step(s,main,'peca-a'),'done');assert.equal(row(s,main).status,'paused');
  assert.equal((await s.command('resume',main)).ok,true);assert.equal((await s.command('select',main)).ok,true);
  assert.equal((await s.press()).ok,true);await flushAll();assert.equal(step(s,main,'peca-a'),'done');assert.equal(step(s,side,'side-inspect'),'done');
  // Physically walk to gate; before Dive piece required it must refuse.
  const denied=s.field.moveTo({doorId:'costa-farol'});assert.equal(denied.complete,true);for(let i=0;s.field.status().route&&i<5000;i++)s.frame();
  assert.equal(s.field.snapshotView().mapId,'costa-piscinas');assert.ok(s.events.some(e=>e.type==='door-refused'&&e.doorId==='costa-farol'));
  s.go(72,180);assert.equal(s.field.snapshotView().material,'shallowWater');s.go(120,180);assert.equal(s.field.snapshotView().material,'deepWater');assert.equal(visible(s),true);
  // On a live active quest, change account before the next frame. Scene queries/render must not expose old contextual item.
  const activeRow=row(s,main),accountA=JSON.stringify(s.save());
  s.swap(B,{sync:false});assert.deepEqual(s.host.journal().main,[]);assert.equal(presence(s),false);assert.equal(visible(s),false);
  s.host.sync();assert.equal(s.view().quest,null);assert.equal(s.view().interaction,null);assert.equal(s.save(),null);
  assert.equal((await s.host.command({type:'pause',questId:main,runId:activeRow.runId,session:activeRow.session})).reason,'session-changed');
  s.swap(A);assert.equal(JSON.stringify(s.save()),accountA);assert.equal(presence(s),true);assert.equal(visible(s),true);
  assert.equal(s.view().interaction.targetId,'componente-dive');const before=JSON.stringify(s.save());s.ability([],{sync:false});assert.ok(s.field.status().returnPermit.length);
  assert.equal((await s.press()).reason,'returning');assert.equal(JSON.stringify(s.save()),before);s.go(72,180);assert.deepEqual(s.field.status().returnPermit,[]);
  s.ability(['dive']);s.go(120,180);assert.equal((await s.press()).ok,true);await flushAll();assert.equal(step(s,main,'peca-b'),'done');assert.equal(presence(s),false);assert.equal(visible(s),false);
  s.through('costa-farol','farol-interior');s.go(64,48);assert.equal((await s.press()).ok,true);await flushAll();assert.equal(step(s,main,'restaurar'),'done');
  s.through('farol-costa','costa-piscinas');s.through('costa-vila','vila-mares');s.go(72,24);await talk(s,'Receber');assert.equal(s.save().ledger.length,1);
  if(s.mode()==='ganho')s.root.key('Escape');
  s.through('vila-observatorio','observatorio-mare');s.go(64,48);await talk(s,'Contar');assert.equal(row(s,main).rewardClaimable,true);
  const snap=s.field.snapshotView(),start={mapId:snap.mapId,x:snap.actor.x,y:snap.actor.y};
  b=scene({store:s.store,lock:s.lock,start});await b.press();await s.press();await s.answer('Receber',false);await b.answer('Receber',false);await flushAll();
  assert.equal(s.save().ledger.length,2);assert.equal([...s.outcomes,...b.outcomes].flatMap(r=>r.effects??[]).filter(e=>e.type==='rewardGranted').length,2);
  assert.equal([...s.notices,...b.notices].filter(Boolean).length,2);assert.equal([s.mode(),b.mode()].filter(m=>m==='ganho').length,1);
  c=scene({store:s.store,lock:s.lock,start});c.frame();assert.equal(row(c,main).status,'completed');assert.equal(row(c,side).status,'completed');assert.equal(c.notices.filter(Boolean).length,0);assert.equal(c.mode(),'livre');
  const beforeReplay=JSON.stringify(c.save());await c.press();assert.ok(!c.view().dialogue?.choices?.some(x=>x.intent?.type==='claim'));c.lines();
  assert.equal(JSON.stringify(c.save()),beforeReplay);assert.equal(c.notices.filter(Boolean).length,0);
  const raw=JSON.stringify(c.save()),oldRow=row(c,main);
  c.swap(B,{sync:false});assert.deepEqual(c.host.journal().main,[]);assert.equal(c.host.status().session,null);assert.equal(presence(c),false);
  c.host.sync();assert.equal(row(c,main).status,'available');assert.equal(c.view().quest,null);assert.equal(c.save(),null);
  assert.equal((await c.host.command({type:'pause',questId:main,runId:oldRow.runId,session:oldRow.session})).reason,'session-changed');
  c.swap(A);assert.equal(JSON.stringify(c.save()),raw);assert.equal(row(c,side).status,'completed');assert.equal(c.notices.filter(Boolean).length,0);
  assert.deepEqual([...stats.maps].sort(),['costa-piscinas','farol-interior','observatorio-mare','vila-mares']);
  console.log('PASS actual V2 journey: two quests, shared target/selection/pause, story scene visibility, physical gate, Dive revocation/return, two distinct rewards/duplicate claim, reload, account switch & stale session');
 }finally{c?.close();b?.close();s.close();}
}
await full();
stats.frameMs.sort((a,b)=>a-b);console.log(JSON.stringify({canvas:native?'native @napi-rs/canvas':'software Canvas',dom:engine,frames:stats.frames,draws:stats.draws,frameCpuP50Ms:stats.frameMs[Math.floor(stats.frameMs.length*.5)],frameCpuP95Ms:stats.frameMs[Math.floor(stats.frameMs.length*.95)],maps:[...stats.maps],animations:[...stats.animations],waterCuts:[...stats.cuts]}));
