// FIELD-E-R3 narrow bridge for static, compatible authored maps only. No conversion of unknown effects.
import {validateWorld,exportRender,exportMotion,exportHost,measureAtlas,questsFrom,storyFrom} from '../map-tools/index.js';
import {checkMap,checkAtlas} from '../render/index.js';
import {compileMap,createField} from '../motion/index.js';
import {createInteractionAdapter} from './interaction-adapter.mjs';
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const must=(ok,msg)=>{if(!ok)throw new TypeError('FIELD-E bridge: '+msg);};
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const ids=a=>a.map(x=>x.id).sort();
const foot=({x,y,level})=>({x,y,level});
const questShape=doc=>questsFrom(doc).map(q=>({...q,requires:{quests:q.requires?.quests??[],flags:q.requires?.flags??[]},setsFlags:q.setsFlags??[]}));
const mapOf=(maps,id)=>maps.find(m=>m.id===id);
// measureAtlas supplies dimensions, not image placement. A technical raster has disjoint tiles and sprites.
export function syntheticExportAtlas(art,createCanvas){
 const atlas=measureAtlas(art),tileRows=Math.ceil(atlas.tiles/atlas.tileColumns),strip=tileRows*atlas.tileSize;
 for(const s of Object.values(atlas.sprites))s.y+=strip;
 const canvas=createCanvas(Math.max(atlas.tileSize*atlas.tileColumns,...Object.values(atlas.sprites).map(s=>s.x+s.w)),Math.max(strip,...Object.values(atlas.sprites).map(s=>s.y+s.h)));
 const ctx=canvas.getContext('2d');
 const color=i=>'rgb('+[45+(i*59)%190,45+(i*79)%190,45+(i*103)%190].join(',')+')';
 for(let i=1;i<atlas.tiles;i++){ctx.fillStyle=color(i);ctx.fillRect(i%atlas.tileColumns*atlas.tileSize,Math.floor(i/atlas.tileColumns)*atlas.tileSize,atlas.tileSize,atlas.tileSize);}
 let n=20;for(const s of Object.values(atlas.sprites)){ctx.fillStyle=color(++n);ctx.fillRect(s.x,s.y,s.w,s.h);}
 checkAtlas(atlas);return {atlas:freeze(atlas),image:canvas};
}
// Validate again immediately before export; only exact supported semantics allowed.
// Source and outputs are cloned/frozen; no dynamic NPC moves or hidden blockers in this static bridge.
export function prepareExportWorld(source,{createCanvas}){
 const b=structuredClone(source),report=validateWorld(b);
 must(report.ok,'validation '+report.findings.filter(f=>f.severity==='erro').map(f=>f.code).join(','));
 const a=exportRender(b),m=exportMotion(b),h=exportHost(b);
 const issues=[...a.issues,...m.issues,...h.issues];
 must(!issues.length,'unsupported '+issues.map(i=>i.code).join(','));
 must(same(ids(b.maps),ids(a.maps))&&same(ids(a.maps),ids(m.maps))&&same(ids(m.maps),ids(h.maps)),'map ID mismatch');
 const {atlas,image}=syntheticExportAtlas(b.art,createCanvas);
 for(const raw of b.maps){
  const ar=mapOf(a.maps,raw.id),ph=mapOf(m.maps,raw.id),host=mapOf(h.maps,raw.id);
  for(const x of [ar,ph,host])must(x.width===raw.width&&x.height===raw.height,'map extent mismatch '+raw.id);
  must(ar.cellSize===raw.cellSize&&ph.cellSize===raw.cellSize,'cell mismatch '+raw.id);
  must(ar.elevation.zPerLevel===ph.elevation.levelHeight&&ph.elevation.levelHeight===raw.levelHeight,'height mismatch '+raw.id);
  for(const l of raw.levels)must(ar.elevation.levels[l.level]===l.rise,'rise mismatch '+raw.id);
  must(same(ids(raw.doors),ids(ph.doors))&&same(ids(ph.doors),ids(host.doors)),'door mismatch '+raw.id);
  for(const d of raw.doors){
   const p=ph.doors.find(x=>x.id===d.id),q=host.doors.find(x=>x.id===d.id);
   must(same(d.trigger,p.trigger)&&same(d.to,p.to)&&same(d.arrival,p.arrival)&&p.enter===d.enter,'door geometry mismatch '+d.id);
   must(same(d.requiresSteps??[],p.requiresSteps??[])&&same(p.requiresSteps??[],q.requiresSteps??[])&&d.requiresAbility===p.requiresAbility&&p.requiresAbility===q.requiresAbility,'gate mismatch '+d.id);
  }
  for(const e of raw.entities.filter(e=>e.interactions)){
   const t=[...host.objects,...host.actors].filter(x=>x.id===e.id);
   must(t.length===1&&same(foot(t[0]),foot(e))&&t[0].requiresAbility===e.requiresAbility,'interaction mismatch '+e.id);
   must(same(h.roles[raw.id][e.id],e.interactions),'role mismatch '+e.id);
   must(e.role==='npc'?a.sprites[e.id]===e.sprite:ar.objects.some(o=>o.id===e.id&&same(foot(o),foot(e))),'draw target mismatch '+e.id);
  }
  checkMap(ar,atlas);compileMap(ph);
 }
 const frozen=freeze({source:b,render:a,motion:m,host:h,atlas,report});
 return {...frozen,image};
}
// Static NPCs are native B blockers + authoritative host-facing objects (not duplicated as state actors).
// Their renderer actors are the very same exported host entries. Dynamic scenes must get a new adapter.
export function openExportWorld(prepared,{gate,definition,catalog,validateCatalog,abilities=[],speed=72,start=prepared.motion.start,fieldFactory=createField,playerFootprint=prepared.motion.player.footprint,companionFootprint=undefined,interactionFootprint=prepared.motion.player.footprint}){
 const {motion,host,source}=prepared;
 must(Boolean(definition)!==Boolean(catalog),'choose V1 or V2');
 if(catalog){
  must(Boolean(source.story)&&typeof validateCatalog==='function'&&validateCatalog(catalog).ok===true,'V2 needs validated story/catalog');
  const projected=storyFrom(catalog,source.story.requirements);
  must(same(projected.flags,source.story.flags)&&same(questShape(projected.quests),questShape(host.quests)),'V2 catalog/export mismatch');
 }else must(!source.story&&same(questShape(definition),questShape(host.quests)),'V1 definition/export mismatch');
 const field=fieldFactory({maps:motion.maps,start,player:{...motion.player,speed,footprint:playerFootprint},companion:motion.companion?{...motion.companion,speed,...(companionFootprint===undefined?{}:{footprint:companionFootprint})}:null,abilities,terrain:motion.terrain,canPassQuestGate:gate});
 for(const b of motion.blockers)must(field.setBlocker(b.id,b.rect,b.mapId).ok,'blocker refused '+b.id);
 const hostMaps=freeze(host.maps.map(m=>({...m,objects:[...m.objects,...m.actors]})));
 const current=()=>mapOf(hostMaps,field.snapshotView().mapId),world={state:()=>({...field.snapshotView(),returnPermit:field.status().returnPermit}),map:current,tick:field.tick,stop:field.cancelMove};
 world.clearInteractionPath=createInteractionAdapter({field,maps:motion.maps,worldMap:current,definition,catalog,validateCatalog,footprint:interactionFootprint});
 const renderState=()=>{const state=world.state(),m=current(),raw=mapOf(source.maps,m.id),objects=structuredClone(m.objectStates);
  // Exact gate state is a host decision, never inferred from visuals. Only authored closed leaf is toggled.
  for(const d of raw.doors.filter(d=>d.entityId&&d.requiresSteps?.length))if(objects[d.entityId]?.state==='fechado'&&gate({mapId:m.id,doorId:d.id,requiresSteps:d.requiresSteps})===true)objects[d.entityId]={state:'aberto'};
  return {...state,actors:[...state.actors,...m.actors],objects};
 };
 return {field,world,renderState};
}
