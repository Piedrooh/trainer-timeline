// Actual E-R3 exports + A/B/C/D01 and STORY-C/B/D03. Completely synthetic, no assets or live save.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {loadWorld,withStory,validateWorld,exportRender,exportHost,exportMotion} from '../map-tools/index.js';
import {prepareExportWorld,openExportWorld} from './field-e-bridge.mjs';
import {createFieldRenderer,createCamera,chooseZoom,followCamera,viewSize} from '../render/index.js';
import {STEP} from '../motion/index.js';
import {createFieldHost,createFieldInput,locateTarget} from '../host/index.js';
import {createStoryHost} from '../story-host/index.js';
import * as core from '../d01/index.js';
import * as story from '../story-progression/index.js';
import {page} from '../host/tests/dom.js';
import {mountQuestUI} from '../ui/quest-ui.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const fixture=new URL('../map-tools/fixtures/mundo-prova/',import.meta.url);
const original=()=>loadWorld(fileURLToPath(new URL('mundo.json',fixture)));
// Optional isolated F/G/H integration. The default remains the exact older E harness.
const FGH=process.env.FIELD_FGH==='1';
let fgh=null;
if(FGH){
 const [motion,geometry,geometryBridge,actorProfiles,effectKit,rendererKit,adapter]=await Promise.all([
  import('../motion/index.js'),import('../geometry/index.js'),import('../geometry-bridge/index.js'),
  import('../actor-profiles/index.js'),import('../effects/index.js'),import('../render/index.js'),import('./field-fgh-adapter.mjs')]);
 const bodies=JSON.parse((await import('node:fs')).readFileSync(new URL('../actor-profiles/data/bodies.json',import.meta.url),'utf8'));
 // One registered species row (main bf9b922 especies.json); H's real measured metadata, no private residents or sprites.
 const profileCatalog=actorProfiles.createCatalog({bodies,species:[[25,'Pikachu',['electric'],4,'pikachu',15]]});
 const effectsCatalog={schemaVersion:1,width:128,height:96,covers:{'moita-no-pe':{frames:2,pace:6,sizes:[{x:0,y:0,cap:6,mid:4,h:7,base:2},{x:0,y:14,cap:6,mid:4,h:12,base:3}]}},
 steps:{poeira:{x:0,y:40,w:8,h:6,frames:4,frameMs:70,anchor:[4,5]},folhas:{x:0,y:48,w:10,h:8,frames:4,frameMs:80,anchor:[5,7]},respingo:{x:0,y:58,w:12,h:8,frames:3,frameMs:90,anchor:[6,6]}}};
 const effectsImage=createCanvas(128,96),ctx=effectsImage.getContext('2d');
 ctx.fillStyle='#245629';ctx.fillRect(0,0,32,7);ctx.fillRect(0,14,32,12);
 ctx.fillStyle='#42b23a';ctx.fillRect(0,7,32,7);ctx.fillRect(0,26,32,12);
 for(const [i,s] of Object.values(effectsCatalog.steps).entries()){ctx.fillStyle=['#ac914b','#7cab32','#87badd'][i];ctx.fillRect(s.x,s.y,s.w*s.frames,s.h);}
 const artProfile={footWidth:12,leg:6,body:12,coverMax:6,cycle:12,footfalls:[0,.5],spread:4,accepts:{cover:true,steps:true,shade:true,water:true}};
 const visualByActor={trainer:artProfile,companion:artProfile,guia:artProfile};
 const source=()=>{
  const b=original();b.world.terrain.tallGrass={...b.world.terrain.tallGrass,cover:'foot-effect',coverEffect:'moita-no-pe'};
  for(const m of b.maps)for(const g of m.planeGroups)g.planes=g.planes.filter(p=>p.role!=='strips');
  b.maps.find(m=>m.id==='gruta-prova').entities.find(e=>e.id==='mecanismo').interactions=['interact'];
  return b;
 };
 const options={motion,geometry,geometryBridge,actorProfiles,profileCatalog,effectKit,rendererKit,createCanvas,effectsCatalog,effectsImage,visualByActor,
  companionRequest:{dex:25,collision:{use:'circle',radius:2}},playerChoice:{use:'circle',radius:3}};
 fgh={adapter,options,source};
}

const raw=original(),storyData=JSON.parse((await import('node:fs')).readFileSync(new URL('historia-prova.json',fixture),'utf8'));
const compatible=()=>{
 const b=original();
 // Explicit authored derivative for the older runtime: remove unsupported optional visual policies,
 // and unused inspect affordance (E's one-button issue). Original checked and rejected below.
 for(const t of Object.values(b.world.terrain))delete t.stepEffect;
 for(const m of b.maps)delete m.actorShade;
 b.maps.find(m=>m.id==='gruta-prova').entities.find(e=>e.id==='mecanismo').interactions=['interact'];
 return b;
};
assert.equal(validateWorld(raw).ok,true);
assert.deepEqual(exportRender(raw).issues.map(i=>i.code),['no-step-effects','no-actor-shade']);
assert.deepEqual(exportHost(raw).issues.map(i=>i.code),['one-button']);
assert.throws(()=>prepareExportWorld(raw,{createCanvas}),/unsupported.*no-step-effects.*no-actor-shade.*one-button/);
const authored=compatible();
assert.equal(validateWorld(authored).ok,true);
const storyBundle=withStory(compatible(),storyData);
assert.equal(validateWorld(storyBundle).ok,true);
let bad=structuredClone(storyBundle);Object.assign(bad.maps[0].doors.find(d=>d.level===1).trigger,{x:320,w:144});
assert.equal(validateWorld(bad).ok,false);assert.throws(()=>prepareExportWorld(bad,{createCanvas}),/validation/);
assert.ok(validateWorld(bad).findings.some(f=>f.code==='door-level'));assert.throws(()=>exportMotion(bad),/outro andar/);
bad=structuredClone(storyBundle);delete bad.story.requirements['achar-concha'];
assert.ok(validateWorld(bad).findings.some(f=>f.code==='gate-undefined'));assert.throws(()=>prepareExportWorld(bad,{createCanvas}),/gate-undefined/);
bad=structuredClone(storyBundle);bad.story.requirements['achar-concha'].push({...bad.story.requirements['achar-concha'][0],not:true});
assert.ok(validateWorld(bad).findings.some(f=>f.code==='requirement-impossible'));assert.throws(()=>prepareExportWorld(bad,{createCanvas}),/requirement-impossible/);
console.log('PASS original unsupported visual policies refused; bad door level, undefined gate, contradictory requirement refused');
const prepared1=prepareExportWorld(authored,{createCanvas}),prepared2=prepareExportWorld(storyBundle,{createCanvas});
const fgh1=FGH?fgh.adapter.prepareFghWorld(fgh.source(),{createCanvas}):null,fgh2=FGH?fgh.adapter.prepareFghWorld(withStory(fgh.source(),storyData),{createCanvas}):null;
if(FGH){assert.equal(fgh1.delegated.length,3);assert.ok(Object.isFrozen(fgh1.original.maps[0].grids.material));}
assert.ok(Object.isFrozen(prepared2.motion.maps[0].collision.rows));assert.ok(Object.isFrozen(prepared2.host.maps[0].objects));
const main='concha-perdida',q1=raw.world.quests[0];
const definition={schemaVersion:1,id:q1.id,revision:1,destinationId:'qa-valley',title:'Technical shell',giverId:'guia',availability:{type:'always'},repeatPolicy:'once',accept:q1.accept,steps:q1.steps.map(s=>({...s,policy:'any',text:s.id})),claim:q1.claim,reward:{id:'qa-reward',kind:'decorationUnlock',itemId:'qa-shell'}};
assert.equal(core.validateDefinition(definition).ok,true);
const catalog={schemaVersion:2,id:'qa-export-story',flags:storyData.flags,chapters:[],quests:storyData.quests.map(q=>({...q,revision:1,kind:'side',chapterId:null,title:q.id,requires:{quests:[],flags:[],...q.requires},repeatPolicy:'once',steps:q.steps.map(s=>({...s,text:s.id})),rewards:[{id:'reward-'+q.id,kind:'decorationUnlock',itemId:'item-'+q.id,grant:'once'}],setsFlags:q.setsFlags??[]}))};
assert.equal(story.validateCatalog(catalog).ok,true);
if(FGH){
 const opts={...fgh.options,definition,gate:()=>false,session:'arrival-probe'},start={mapId:'vale-prova',x:200,y:318,direction:0};
 assert.throws(()=>fgh.adapter.openFghWorld(fgh1,{...opts,start}),/invalid spawn/);
 const arrival=fgh.adapter.prepareFghArrival(fgh1,{...opts,start});
 assert.equal(arrival.view().status,'recovering');
 assert.deepEqual(arrival.view().locks,{doors:false,interaction:false,progress:false});
 assert.throws(()=>fgh.adapter.openFghWorld(fgh1,{...opts,arrival}),/arrival not done/);
 assert.throws(()=>fgh.adapter.openFghWorld(fgh1,{...opts,arrival,session:'other'}),/wrong arrival token/);
 let n=0;while(arrival.view().status==='recovering'&&n++<1000){assert.equal(arrival.view().locks.progress,false);arrival.step(2);}
 assert.equal(arrival.view().status,'done');const a=arrival.view().at;
 const live=fgh.adapter.openFghWorld(fgh1,{...opts,arrival});assert.equal(live.field.snapshotView().actor.x,a.x);assert.equal(live.field.snapshotView().actor.y,a.y);
 assert.equal(live.playerProfile.radius,3);assert.equal(live.companionProfile.collision.radius,2);assert.equal(live.companionProfile.status,'real');assert.equal(live.companionProfile.body.lw,20);assert.ok(Object.isFrozen(live.companionProfile.anchor.feet));live.destroy();assert.throws(()=>fgh.adapter.openFghWorld(fgh1,{...opts,arrival}),/wrong arrival token/);
 assert.throws(()=>fgh.adapter.openFghWorld(fgh1,{...opts,playerChoice:{use:'circle',radius:8}}),/only supports sides/);
 console.log('PASS safe recovery before host mount, stale arrival/session rejected, H profile unchanged, larger unsupported interaction profile refused');
}
const wrongCatalog=structuredClone(catalog);wrongCatalog.quests[0].steps[0].targets=['invented-target'];
assert.throws(()=>openExportWorld(prepared2,{catalog:wrongCatalog,validateCatalog:story.validateCatalog,gate:()=>false}),/catalog\/export mismatch/);
const wrongDef=structuredClone(definition);wrongDef.steps[0].targets=['invented-target'];assert.throws(()=>openExportWorld(prepared1,{definition:wrongDef,gate:()=>false}),/definition\/export mismatch/);
const say=(label,type)=>({name:'Guia',lines:[label],choices:[{label,intent:{type,targetId:'guia'}}]});
const notices={'path-blocked':'Sem alcance.','ability-missing':'Sem habilidade.','out-of-range':'Mais perto.','door-closed':'Porta fechada.'};
const content1={title:definition.title,reward:{name:'Concha'},labels:{},notices,talk(id,{status,done}){
 if(status==='available')return say('Aceitar','accept');
 if(status==='rewardPending')return say('Receber','claim');
 if(!done.has('ouvir-guia'))return say('Contar','dialogue');
 return {name:'Guia',lines:['Sem novidades.']};
},after:()=>null,look:()=>null};
const line=(label,type)=>({lines:[label],choices:[{label,type}]});
const content2={names:{guia:'Guia'},quests:{[main]:{talk:{guia:[
 {when:[{status:['accepted','active']},{stepId:'ouvir-guia',not:true}],...line('Contar','dialogue')},
 {when:[{status:['available','abandoned']}],...line('Aceitar','accept')},
 {when:[{status:['rewardPending']}],...line('Receber','claim')},{lines:['Sem novidades.']}
]}},'segunda-concha':{talk:{guia:[{when:[{status:['available','abandoned']}],...line('Aceitar segunda','accept')},{when:[{status:['rewardPending']}],...line('Receber segunda','claim')}]}}},idle:{},menu:{lines:['Sobre o quê?'],leave:'Nada'},rewards:{},notices};
const store=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
function locks(){const q=new Map();return {request(name,options,fn){const p=(q.get(name)??Promise.resolve()).then(()=>{if(options.signal?.aborted)throw options.signal.reason;return fn({name,mode:options.mode});});q.set(name,p.catch(()=>{}));return p;}};}
let serial=0;
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));};
function scene(v2){
 const prep=v2?prepared2:prepared1,pg=page(),input=createFieldInput(),storage=store(),scope='conta-teste-export-'+(v2?'v2':'v1'),who={scope,actorId:prep.motion.player.id};let host,held=[],view,renderer,renderId,camera;
 const events=[],outcomes=[],rewards=[],count={frames:0,draws:0,maps:new Set()},canvas=createCanvas(320,240);
 const gate=q=>host?.canPassQuestGate(q)===true;
 const common={gate,definition:v2?undefined:definition,catalog:v2?catalog:undefined,validateCatalog:story.validateCatalog};const integrated=FGH?fgh.adapter.openFghWorld(v2?fgh2:fgh1,{...fgh.options,...common,session:scope}):null;
 const {field,world,renderState}=integrated??openExportWorld(prep,common);
 const tick=world.tick;world.tick=(dt,i)=>{const r=tick(dt,i);events.push(...r.events);return r;};
 const options={root:pg.root,world,input,storage,locks:locks(),identity:()=>who,abilities:()=>held,reach:prep.host.interactionReach,newId:p=>p+'-export-'+(++serial),onOutcome:r=>outcomes.push(r),report:e=>{throw e;},
 mountQuestUI(r,c){const ui=mountQuestUI(r,c);return {render(v){view=v;rewards.push(v.rewardNotice??null);ui.render(v);},destroy:ui.destroy};}};
 host=v2?createStoryHost({...options,story,catalog,content:content2,requirements:prep.source.story.requirements}):createFieldHost({...options,core,definition,content:content1});
 host.bind(pg.win);
 function render(){
  const s=renderState(),before=JSON.stringify(field.snapshotView()),map=prep.render.maps.find(m=>m.id===s.mapId);
  if(FGH){if(renderId!==map.id){renderId=map.id;camera=createCamera({zoom:chooseZoom(canvas.width,canvas.height,map)});}camera=followCamera(camera,{...s.actor,moving:s.actor.animation==='walk'},STEP,viewSize(canvas.width,canvas.height,camera.zoom),map);const r=integrated.draw(canvas,{time:count.frames*1000/60,camera});assert.equal(JSON.stringify(field.snapshotView()),before);assert.equal(canvas.getContext('2d').imageSmoothingEnabled,false);assert.ok(r.actors.some(a=>a.id==='trainer'));assert.ok(Object.isFrozen(r.actors));count.frames++;count.draws+=r.draws;count.maps.add(s.mapId);count.foot=(count.foot??0)+r.actors.filter(a=>a.cover==='foot-effect').length;count.tint=(count.tint??0)+r.actors.filter(a=>a.tinted).length;count.steps=(count.steps??0)+r.steps;if(process.env.FIELD_TEST_GC==='1'&&count.frames%60===0)globalThis.gc?.();return r;}
  if(renderId!==map.id){renderer?.destroy();renderId=map.id;camera=createCamera({zoom:chooseZoom(canvas.width,canvas.height,map)});renderer=createFieldRenderer({canvas,map,atlas:prep.atlas,image:prep.image,createCanvas,sprites:{...prep.render.sprites,trainer:'treinador',companion:'companheiro'}});}
  camera=followCamera(camera,{...s.actor,moving:s.actor.animation==='walk'},STEP,viewSize(canvas.width,canvas.height,camera.zoom),map);
  const r=renderer.render({...s,camera},{time:count.frames*1000/60});
  const trainer=r.list.find(x=>x.id==='trainer');assert.ok(trainer);assert.equal(trainer.z,0);assert.equal(JSON.stringify(field.snapshotView()),before);
  assert.equal(canvas.getContext('2d').imageSmoothingEnabled,false);
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;assert.ok(pixels.some((x,i)=>i%4===3&&x===255),'rendered image empty');
  count.frames++;count.draws+=r.draws;count.maps.add(s.mapId);return r;
 }
 function frame(){host.tick(STEP);render();pg.pass(1000/60);}
 function route(target){const r=field.moveTo(target);assert.equal(r.complete,true,'no route '+JSON.stringify(target)+' '+JSON.stringify(r));for(let i=0;i<5000&&field.status().route;i++)frame();assert.equal(field.status().route,null,'stalled');}
 function go(x,y){route({x,y});assert.ok(Math.hypot(field.snapshotView().actor.x-x,field.snapshotView().actor.y-y)<.001);}
 function door(id,dest){route({doorId:id});assert.equal(field.snapshotView().mapId,dest);}
 const mode=()=>pg.root.dataset.ilhaUi,$=s=>{const x=pg.root.querySelector(s);return x&&!x.closest('[hidden]')?x:null;};
 async function press(){pg.pass(700);const b=$('.iq-acao');assert.ok(b,'no visible action '+JSON.stringify(view.interaction));b.click();await flush();return outcomes.at(-1);}
 async function answer(label){for(let i=0;mode()==='fala'&&!$('.iq-opcoes')&&i<20;i++)$('.iq-segue').click();const b=[...pg.root.querySelectorAll('.iq-opcao')].find(x=>x.textContent===label&&!x.closest('[hidden]'));assert.ok(b,'no choice '+label);pg.pass(700);b.click();await flush();assert.equal(outcomes.at(-1).ok,true);return outcomes.at(-1);}
 function ability(a,{sync=true}={}){held=[...a];field.setAbilities(held);if(sync)host.sync();}
 function rejectOld(){if(!FGH)return;const before=Buffer.from(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data);const pose=JSON.stringify(field.snapshotView());assert.throws(()=>integrated.draw(canvas,{time:Math.max(0,(count.frames-2)*1000/60),camera}),/late render request/);assert.deepEqual(Buffer.from(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data),before);assert.throws(()=>integrated.draw(canvas,{time:count.frames*1000/60,camera:{...camera,zoom:0}}));assert.deepEqual(Buffer.from(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data),before);assert.equal(JSON.stringify(field.snapshotView()),pose);}
 return {field,world,host,go,door,rejectOld,route,frame,press,answer,events,rewards,outcomes,mode,view:()=>view,render,renderState,ability,count,save:()=>v2?JSON.parse(storage.getItem(story.storageKey(scope))??'null'):core.load(storage,scope).snapshot,close(){host.destroy();renderer?.destroy();integrated?.destroy();}};
}
async function journey(v2){
 const s=scene(v2);try{
  s.frame();if(FGH){s.go(80,200);assert.equal(s.render().actors.find(a=>a.id==='trainer').cover,'foot-effect');s.go(216,304);const shade=s.render().actors.find(a=>a.id==='trainer');assert.equal(shade.cover,null);assert.equal(shade.tinted,true);s.rejectOld();}s.go(168,152);
  if(!v2)assert.equal(locateTarget({world:s.world,actorId:'trainer',targetId:'guia',abilities:[]}).ok,true);
  assert.ok(s.render().list.some(x=>x.id==='guia'),'static NPC absent from actual drawlist');
  const raw=s.save();await s.press();assert.deepEqual(s.save(),raw);await s.answer('Aceitar');await s.press();await s.answer('Contar');
  // Free entrance accesses only the lower chamber, not the gated mechanism.
  s.door('boca-gruta','gruta-prova');assert.equal(s.field.moveTo({x:120,y:56}).complete,false);s.field.cancelMove();
  s.door('saida-gruta','vale-prova');
  s.route({doorId:'portao-mirante'});assert.equal(s.field.snapshotView().mapId,'vale-prova');assert.ok(s.events.some(e=>e.type==='door-refused'&&e.doorId==='portao-mirante'));
  assert.equal(s.renderState().objects.portao.state,'fechado');
  if(v2){
    s.go(280,216);assert.equal(s.field.moveTo({x:376,y:232}).complete,false);s.field.cancelMove();s.ability(['mergulho']);s.go(328,216);assert.equal(s.field.snapshotView().material,'deepWater');
    s.ability([]);assert.ok(s.field.status().returnPermit.length);assert.equal(s.view().interaction,null);s.go(280,216);assert.deepEqual(s.field.status().returnPermit,[]);
    s.ability(['mergulho']);s.go(376,232);assert.equal(s.view().interaction.targetId,'concha-funda');
  }else{s.go(440,168);assert.equal(s.view().interaction.targetId,'concha-margem');}
  assert.equal((await s.press()).ok,true);await flush();
  assert.equal(s.renderState().objects.portao.state,'aberto');s.door('portao-mirante','gruta-prova');s.go(120,56);assert.equal(s.view().interaction.targetId,'mecanismo');assert.equal((await s.press()).ok,true);
  // Gruta has two physically disconnected rooms; return from the upper room through its own free door.
  assert.equal(s.field.moveTo({doorId:'saida-gruta'}).complete,false);s.field.cancelMove();
  s.door('fundo-gruta','vale-prova');s.go(168,152);
  if(v2&&process.env.GUARDED_HOST==='1'){const row=s.host.journal().side.find(q=>q.questId===main),before=JSON.stringify(s.save());assert.equal(row.rewardClaimable,true);assert.equal((await s.host.command({...row,type:'abandon'})).reason,'not-eligible');assert.equal(JSON.stringify(s.save()),before);}
  await s.press();await s.answer('Receber');
  if(v2){assert.equal(s.host.journal().side.find(q=>q.questId==='segunda-concha').status,'available');assert.ok(s.host.journal().flags.includes('concha-devolvida'));}
  assert.equal(s.save().ledger.length,1);assert.equal(s.rewards.filter(Boolean).length,1);assert.equal(s.mode(),'ganho');
  assert.deepEqual([...s.count.maps].sort(),['gruta-prova','vale-prova']);
  if(FGH){assert.ok(s.count.foot>0,'no foot effects rendered');assert.ok(s.count.tint>0,'no tint rendered');assert.ok(s.count.steps>0,'no footsteps rendered');}
  console.log('PASS '+(v2?'STORY V2':'FIELD-C V1')+' actual exported route/quest/return '+JSON.stringify({...s.count,maps:[...s.count.maps]}));
 }finally{s.close();}
}
if(process.env.FIELD_JOURNEY!=='v2')await journey(false);
if(process.env.FIELD_JOURNEY!=='v1')await journey(true);

if(FGH)console.log('FGH maxRSS KiB',process.resourceUsage().maxRSS);
