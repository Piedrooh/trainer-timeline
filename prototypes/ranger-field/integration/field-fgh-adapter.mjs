// Original F/G/H integration. Native modules are injected, pinned and patched only by the test checkout.
// This is an isolated technical field, not a real map, ranch migration, or species art mapping.
import {validateWorld,exportRender} from '../map-tools/index.js';
import {prepareExportWorld,openExportWorld} from './field-e-bridge.mjs';
const must=(ok,msg)=>{if(!ok)throw new TypeError('FIELD-FGH: '+msg);};
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const copy=x=>structuredClone(x);
const supportedVisual=new Set(['no-step-effects','no-foot-effect','no-actor-shade']);
const area=(maps,id)=>maps.find(m=>m.id===id);
const rect=p=>p.kind==='circle'?{left:p.radius,right:p.radius,up:p.radius,down:p.radius}:p.footprint;
const arrivals=new WeakMap();
const selectedProfile=(prepared,actorProfiles,playerChoice)=>playerChoice===undefined?{kind:'footprint',footprint:prepared.motion.player.footprint}:actorProfiles.resolveCollision({radius:0},playerChoice);
const identityOf=(profile,abilities)=>JSON.stringify({shape:profile.kind==='circle'?['circle',profile.radius]:['footprint',profile.footprint],abilities:[...abilities].sort()});
const validInteractionRect=p=>p&&['left','right','up','down'].every(k=>Number.isFinite(p[k])&&p[k]>0&&p[k]<8&&Number.isInteger(16*p[k]));
/** The old E exporter cannot represent terrain FX; delegate ONLY its three known visual policies
    to F. Validate the original and the explicit projection separately, never swallow other issues. */
export function prepareFghWorld(source,{createCanvas}){
 const original=copy(source),report=validateWorld(original);
 must(report.ok,'original invalid '+report.findings.filter(f=>f.severity==='erro').map(f=>f.code).join(','));
 const issues=exportRender(original).issues;must(issues.every(i=>supportedVisual.has(i.code)), 'unhandled render '+issues.filter(i=>!supportedVisual.has(i.code)).map(i=>i.code).join(','));
 const projection=copy(original);
 for(const t of Object.values(projection.world.terrain)){delete t.stepEffect;if(t.cover==='foot-effect'){t.cover='none';delete t.coverEffect;}}
 for(const m of projection.maps)delete m.actorShade;
 const prepared=prepareExportWorld(projection,{createCanvas});
 return Object.freeze({prepared:Object.freeze(prepared),original:freeze(original),delegated:freeze(copy(issues))});
}
/** Recover an existing legacy spawn using actual G/D, before any host exists. The token is
    identity-bound and only the final safe point can be passed into openFghWorld. No save writes. */
export function prepareFghArrival(bundle,{motion,geometry,geometryBridge,actorProfiles,playerChoice,session,start,abilities=[]}){
 must(typeof session==='string'&&session.length>0,'explicit scene session required');
 const prepared=bundle.prepared,profile=selectedProfile(prepared,actorProfiles,playerChoice);
 must(!profile.reason&&profile.kind==='circle','recovery requires opted-in circle');
 const gm=geometryBridge.createBridge({motion,geometry,maps:prepared.motion.maps});
 const rec=gm.recovery({mapId:start.mapId,profile,at:start,state:{abilities,blockers:prepared.motion.blockers.filter(b=>b.mapId===start.mapId).map(b=>b.rect)}});
 const token=Object.freeze({view:rec.view,step:distance=>rec.step(distance)});
 arrivals.set(token,{bundle,session,id:identityOf(profile,abilities),start:copy(start),rec});
 return token;
}
/** Construct the actual B field with optional G shapes chosen explicitly through H.
    Legacy host interaction material sweep is a conservative AABB, so this increment accepts
    only footprint sides below 8 px; larger opt-in circles fail closed before creating a field.
    No fallback for an invalid opt-in, no modifying an existing actor body or account. */
export function openFghWorld(bundle,{motion,geometry,geometryBridge,actorProfiles,profileCatalog,effectKit,rendererKit,
 createCanvas,effectsCatalog,effectsImage,visualByActor,companionRequest,playerChoice,
 gate,definition,catalog,validateCatalog,abilities=[],speed=72,start=bundle.prepared.motion.start,session,arrival}){
 must(typeof session==='string'&&session.length>0,'explicit scene session required');
 const {prepared,original}=bundle,gm=geometryBridge.createBridge({motion,geometry,maps:prepared.motion.maps});
 const playerProfile=selectedProfile(prepared,actorProfiles,playerChoice);
 must(!playerProfile.reason,'player collision '+playerProfile.reason);
 if(arrival!==undefined){
  const q=arrivals.get(arrival);
  must(q&&!q.opened&&q.bundle===bundle&&q.session===session&&q.id===identityOf(playerProfile,abilities),'wrong arrival token');
  const view=q.rec.view();must(view.status==='done'&&view.released,'arrival not done: host remains unmounted');
  start={mapId:q.start.mapId,x:view.at.x,y:view.at.y,direction:q.start.direction??0};
 }
 const playerRect=rect(playerProfile);
 must(validInteractionRect(playerRect),'physical interaction adapter only supports sides <8px in this pin');
 const companion=prepared.motion.companion;
 const resolved=companion?profileCatalog.resolve(companionRequest):null;
 must(!companion||companionRequest!==undefined,'companion profile required');
 must(!resolved?.collision.reason,'companion collision '+resolved?.collision.reason);
 const companionProfile=resolved?.collision;
 must(!companion||gm.companionFits(playerProfile,companionProfile),'companion footprint exceeds trainer');
 const findings=[...gm.validate(playerProfile),...(companion?gm.validate(companionProfile):[])];
 must(findings.length===0,'geometry '+JSON.stringify(findings));
 const currentBlockers=mapId=>prepared.motion.blockers.filter(b=>b.mapId===mapId).map(b=>b.rect);
 must(gm.locks({mapId:start.mapId,profile:playerProfile,at:start,state:{abilities,blockers:currentBlockers(start.mapId)}}).fits,'invalid spawn: recover to a declared safe point before host mounts');
 const live=openExportWorld(prepared,{gate,definition,catalog,validateCatalog,abilities,speed,start,
  fieldFactory:motion.createField,playerFootprint:gm.footprint(playerProfile),
  ...(companion?{companionFootprint:gm.footprint(companionProfile)}:{}),interactionFootprint:playerRect});
 const field=live.field,baseClear=live.world.clearInteractionPath;
 live.world.clearInteractionPath=query=>{
  const s=field.snapshotView(),status=field.status();
  if(status.returnPermit.length)return false;
  if(!gm.locks({mapId:s.mapId,profile:playerProfile,at:s.actor,state:{abilities:status.abilities,blockers:currentBlockers(s.mapId)}}).interaction)return false;
  return baseClear(query);
 };
 // Render metrics, especially cycle/leg/coverMax, are authored independently of collision.
 // H resolves the companion's locomotion and recorded anchor; this technical static actor
 // walks on B even if H says it CAN fly. Active flight and rendered fractional scale require a future adapter.
 const profileMap=copy(visualByActor);
 const ids=[prepared.motion.player.id,...(companion?[companion.id]:[]),...prepared.host.maps.flatMap(m=>m.actors.map(a=>a.id))];
 must(ids.every(id=>Object.hasOwn(profileMap,id)),'missing visual profile');
 const fx=effectKit.createFieldEffects({catalog:effectsCatalog,rules:effectKit.rulesFromWorld(original.world),profiles:profileMap});
 for(const map of prepared.render.maps){effectKit.checkExclusive(map,fx.rules);effectKit.planFromMap(area(original.maps,map.id));}
 const compiled=new Map(prepared.motion.maps.map(m=>[m.id,motion.compileMap(m)]));
 let renderer=null,bridge=null,renderId=null,canvasOwner=null,destroyed=false,lastTime=-Infinity;
 function draw(canvas,{time,camera}){
  must(!destroyed,'destroyed scene');must(Number.isFinite(time)&&time>=0&&time>=lastTime,'late render request');
  must(!canvasOwner||canvasOwner===canvas,'one canvas per scene');canvasOwner=canvas;
  // Snapshot and all static NPCs originate from the same trusted host/field state.
  const raw=live.renderState(),map=area(prepared.render.maps,raw.mapId),sourceMap=area(original.maps,raw.mapId),terrain=compiled.get(raw.mapId);
  const s=freeze({...copy(raw),camera:copy(camera??raw.camera),actors:raw.actors.map(a=>({...copy(a),material:a.material??terrain.materialAt(a.x,a.y)}))});
  rendererKit.checkCamera(s.camera); // validate before F advances; no stale/camera-rejected frame may modify F.
  const actors=effectKit.inputsFromMotion(s,{map:sourceMap,profiles:Object.fromEntries(ids.map(id=>[id,id]))});
  const f=fx.update({session,mapId:s.mapId,time,actors});
  if(renderId!==s.mapId){renderer?.destroy();renderId=s.mapId;
   renderer=rendererKit.createFieldRenderer({canvas,map,atlas:prepared.atlas,image:prepared.image,createCanvas,sprites:{...prepared.render.sprites,[prepared.motion.player.id]:'treinador',...(companion?{[companion.id]:'companheiro'}:{})}});
   bridge=effectKit.createRenderBridge({effects:fx,map,plan:effectKit.planFromMap(sourceMap),image:prepared.image,effectsImage,createCanvas});
  }
  const result=renderer.render(s,{time,extra:bridge.frame(f,session)});lastTime=time;
  // Never expose F's live frame, mutable Map or extra closures to UI. Diagnostics are detached data.
  return freeze({mapId:s.mapId,draws:result.draws,actors:[...f.actors.values()].map(a=>({id:a.id,cover:a.cover?.kind??null,dry:a.dry,tinted:!!a.tint})),steps:f.steps.length,list:result.list.map(i=>({id:i.id,kind:i.kind,level:i.level}))});
 }
 function destroy(){if(destroyed)return;destroyed=true;renderer?.destroy();fx.reset();}
 if(arrival!==undefined)arrivals.get(arrival).opened=true;
 return Object.freeze({...live,draw,destroy,playerProfile:freeze(copy(playerProfile)),companionProfile:resolved});
}
