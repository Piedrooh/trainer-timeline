// Unified actual-module smoke: B-R2 + C-R1 + D01-R1 + D03-R2 + A-R1.
// Independent scene, dependency-injected Canvas and minimal DOM. No production data.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {createField,STEP} from '../motion/index.js';
import {createFieldHost,createFieldInput} from '../host/index.js';
import {content} from '../host/content/ilha-farol.js';
import {page,engine} from '../host/tests/dom.js';
import {mountQuestUI} from '../ui/quest-ui.js';
import * as core from '../d01/index.js';
import {createFieldRenderer,createCamera,chooseZoom,followCamera,viewSize} from '../render/index.js';
import {Soft} from '../render/tests/tela-soft.js';
import {createInteractionAdapter} from './interaction-adapter.mjs';
import {unifiedFixture,unifiedAtlas} from './unified-fixture.mjs';

const definition=JSON.parse(readFileSync(new URL('../d01/fixtures/ilha-farol.json',import.meta.url),'utf8'));
const who={scope:'qa-unified',actorId:'qa-player'},F=unifiedFixture(),{atlas,image:softImage}=unifiedAtlas();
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
 let host,held=[...abilities],events=[],renderer=null,renderMapId=null,camera=null,view,frames=0;const root=page(),input=createFieldInput(),canvas=createCanvas(320,240),outcomes=[],notices=[],lastActor=new Map(),phase=new Map();
 const field=createField({maps:F.motionMaps,start,player:{id:who.actorId,footprint:F.footprint,speed:F.speed},
  companion:{id:'qa-companion',footprint:F.footprint,speed:F.speed},abilities:held,canPassQuestGate:q=>host?.canPassQuestGate(q)===true});
 const currentMap=()=>F.motionMaps.find(m=>m.id===field.snapshotView().mapId);
 const world={state:field.snapshotView,map:currentMap,tick(dt,i){const r=field.tick(dt,i);events.push(...r.events);return r;},stop:field.cancelMove,
  clearInteractionPath:createInteractionAdapter({field,maps:F.motionMaps,worldMap:currentMap,definition,footprint:F.footprint})};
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
  const r=renderer.render({...s,actor,actors,camera},{time:frames*1000/60});const trainer=r.list.find(x=>x.id===who.actorId);
  assert.ok(trainer,'trainer missing draw item');assert.equal(trainer.z,0,'duplicate height');assert.equal(r.list.filter(x=>x.id===who.actorId).length,1);
  assert.equal(canvas.getContext('2d').imageSmoothingEnabled,false);assert.equal(JSON.stringify(field.snapshotView()),before,'render mutated world');
  stats.frames++;stats.draws+=r.draws;stats.maps.add(s.mapId);stats.cuts.add(trainer.cut);
  return r;
 };
 host=createFieldHost({core,definition,content,root:root.root,world,input,storage:store,locks:lock,identity:()=>who,abilities:()=>held,newId:p=>p+'-unified-'+(++serial),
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
  save:()=>core.load(store,who.scope).snapshot,close(){host.destroy();renderer?.destroy();},render:screenshot,input,pixel};
}
async function full(){
 const s=scene({abilities:['dive']});let b,c;
 try{
  s.frame();assert.equal(s.save(),null);await s.press();assert.equal(s.save(),null,'opening dialogue wrote fact');await s.answer('Eu ajudo');await s.answer('O que você viu?');s.lines();
  assert.equal(s.save().progress[0].stepId,'pista');assert.equal(s.mode(),'livre');
  // B real directional movement across grass, near trunk and cliff; A redraws every frame.
  s.go(80,56);assert.deepEqual(s.pixel(80,36),[230,60,70,255]);assert.deepEqual(s.pixel(80,52),[30,150,70,255]);s.go(40,56);s.input.stick(1,0);s.frame(60);s.input.stickEnd();assert.ok(s.field.snapshotView().actor.x>100);
  s.go(184,50);assert.deepEqual(s.pixel(184,34),[0,85,40,255]);s.go(184,88);assert.deepEqual(s.pixel(184,68),[230,60,70,255]);if(native&&process.env.FIELD_SCREENSHOT)writeFileSync(process.env.FIELD_SCREENSHOT,s.canvas.toBuffer('image/png'));s.go(160,68);s.input.stick(1,0);s.frame(25);s.input.stickEnd();assert.equal(s.field.snapshotView().actor.x,172);
  s.go(232,96);s.input.stick(0,1);s.frame(60);s.input.stickEnd();assert.equal(s.field.snapshotView().actor.y,108);assert.equal(s.field.snapshotView().actor.level,0);
  s.go(232,208);s.go(232,144);assert.equal(s.field.snapshotView().actor.level,1);s.go(232,208);assert.equal(s.field.snapshotView().actor.level,0);
  s.go(72,180);assert.equal(s.field.snapshotView().material,'shallowWater');assert.ok(s.render().list.find(x=>x.id===who.actorId).cut>0);
  s.go(120,180);assert.equal(s.field.snapshotView().material,'deepWater');s.ability([]);assert.ok(s.field.status().returnPermit.length);assert.equal(s.field.status().abilities.length,0);
  s.go(72,180);assert.deepEqual(s.field.status().returnPermit,[]);
  s.through('vila-costa','costa-piscinas');
  // UI had offered a real collectible, then ability is lost before the next UI sync.
  s.ability(['dive']);s.go(120,180);assert.equal(s.view().interaction.targetId,'componente-dive');
  const beforeLoss=JSON.stringify(s.save());s.ability([],{sync:false});const refused=await s.press();assert.equal(refused.reason,'path-blocked');assert.equal(JSON.stringify(s.save()),beforeLoss);assert.equal(s.view().notice.text,'Não dá para alcançar daqui.');
  s.go(72,180);assert.deepEqual(s.field.status().returnPermit,[]);
  // Closed farol before facts: walk to actual trigger (not teleport) and observe refusal.
  const denied=s.field.moveTo({doorId:'costa-farol'});assert.equal(denied.complete,true);
  for(let i=0;s.field.status().route&&i<5000;i++)s.frame();
  assert.equal(s.field.snapshotView().mapId,'costa-piscinas');assert.ok(s.events.some(e=>e.type==='door-refused'&&e.doorId==='costa-farol'));
  // Collect through actual D03 buttons; authoritative C/B proximity, no debug dispatch.
  s.go(40,56);assert.equal((await s.press()).ok,true);s.lines();s.go(88,56);assert.equal((await s.press()).ok,true);s.lines();
  assert.deepEqual(s.save().progress.map(x=>x.stepId),['pista','peca-a','peca-b']);
  s.through('costa-farol','farol-interior');s.go(64,48);assert.equal((await s.press()).ok,true);s.lines();
  s.through('farol-costa','costa-piscinas');s.through('costa-vila','vila-mares');s.through('vila-observatorio','observatorio-mare');s.go(64,48);
  await s.press();await s.answer('Contar o que houve');assert.equal(s.host.status().quest.rewardClaimable,true);
  // New tab starts at the actually reached physical position; world location fixture is external to D01 persistence.
  const snap=s.field.snapshotView();b=scene({store:s.store,lock:s.lock,start:{mapId:snap.mapId,x:snap.actor.x,y:snap.actor.y,direction:snap.actor.direction,returnDoorId:s.field.status().returnDoorId}});
  await b.press();
  // Real UI buttons, both callbacks queued before locks finish. Only own durable effect gets reward notice.
  await s.answer('Receber',false);await b.answer('Receber',false);await flush();await flush();
  assert.equal(s.save().ledger.length,1);assert.equal(s.save().run.phase,'completed');
  assert.equal([...s.outcomes,...b.outcomes].flatMap(x=>x.effects??[]).filter(e=>e.type==='rewardGranted').length,1);
  assert.equal([...s.notices,...b.notices].filter(Boolean).length,1);assert.equal([s.mode(),b.mode()].filter(m=>m==='ganho').length,1);
  c=scene({store:s.store,lock:s.lock,start:{mapId:snap.mapId,x:snap.actor.x,y:snap.actor.y}});c.frame();
  assert.equal(c.host.status().quest.status,'completed');assert.equal(c.mode(),'livre');assert.equal(c.notices.filter(Boolean).length,0);
  console.log('PASS actual end-to-end: walk/grass/trunk/plateau/stairs/water/return, gated doors, real UI accept/pieces/repair/report/claim, two tabs, reload');
  assert.deepEqual([...stats.maps].sort(),['costa-piscinas','farol-interior','observatorio-mare','vila-mares']);
 }finally{c?.close();b?.close();s.close();}
}
await full();
stats.frameMs.sort((a,b)=>a-b);
console.log(JSON.stringify({canvas:native?'native @napi-rs/canvas':'software Canvas',dom:engine,frames:stats.frames,draws:stats.draws,meanDraws:stats.draws/stats.frames,frameCpuP50Ms:stats.frameMs[Math.floor(stats.frameMs.length*.5)],frameCpuP95Ms:stats.frameMs[Math.floor(stats.frameMs.length*.95)],mapIds:[...stats.maps],animations:[...stats.animations],waterCuts:[...stats.cuts]}));
