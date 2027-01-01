// Narrow, ORIGINAL FIELD integration adapter. No motion simulation, no production wiring.
// B-R2 compiled geometry and status are authoritative; C supplies canonical scene and target positions.
import {compileMap, DEFAULT_FOOTPRINT} from '../motion/index.js';

const physical=new Set(['collect','inspect','interact']);
const talk=new Set(['accept','claim','dialogue']);
const isId=v=>typeof v==='string'&&v.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const coord=(p,m)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<m.width&&p.y<m.height&&Number.isInteger(p.level);
const equalFoot=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.level===b?.level;
const key=(mapId,targetId)=>mapId+'\0'+targetId;
const validProfile=p=>p&&['left','right','up','down'].every(k=>Number.isFinite(p[k])&&p[k]>0&&p[k]<8&&Number.isInteger(16*p[k]));

// Only authoritative definition roles; no role accepted from query or UI. Mixed dialogue/physical fails closed.
export function roleRegistry(definition){
 const roles=new Map();
 const set=(mapId,id,role)=>{
  if(typeof mapId!=='string'||typeof id!=='string')throw new TypeError('invalid target role');
  const k=key(mapId,id),old=roles.get(k);
  roles.set(k,old===undefined||old===role?role:'mixed');
 };
 set(definition.accept.mapId,definition.accept.targetId,'dialogue');
 set(definition.claim.mapId,definition.claim.targetId,'dialogue');
 for(const s of definition.steps)for(const id of s.targets)set(s.mapId,id,s.type==='dialogue'?'dialogue':physical.has(s.type)?'physical':'unknown');
 return roles;
}


// V2: exact authorized actions for a trusted map+target. Contact offers use dialogue; accept/claim
// themselves retain their distinct action IDs. A target may be both physical and conversational.
export function actionRegistry({catalog,validateCatalog,idleDialogue=[]}){
 if(catalog?.schemaVersion!==2||typeof validateCatalog!=='function'||validateCatalog(catalog)?.ok!==true)throw new TypeError('invalid V2 catalog');
 if(!Array.isArray(idleDialogue))throw new TypeError('invalid authored idle dialogue');
 const actions=new Map();
 const set=(mapId,id,action)=>{
  if(!isId(mapId)||!isId(id)||(!talk.has(action)&&!physical.has(action)))throw new TypeError('invalid target action');
  const k=key(mapId,id);
  if(!actions.has(k))actions.set(k,new Set());
  actions.get(k).add(action);
 };
 for(const q of catalog.quests){
  for(const type of ['accept','claim']){
   const p=q[type];set(p.mapId,p.targetId,type);set(p.mapId,p.targetId,'dialogue');
  }
  for(const s of q.steps)for(const id of s.targets)set(s.mapId,id,s.type);
 }
 for(const p of idleDialogue){
  if(!p||Object.keys(p).length!==2||!Object.hasOwn(p,'mapId')||!Object.hasOwn(p,'targetId'))throw new TypeError('invalid authored idle dialogue');
  set(p.mapId,p.targetId,'dialogue');
 }
 return actions;
}

// Exact segment against open Minkowski-expanded box, with B's asymmetric rectangular footprint.
// Touching a face without crossing is allowed (small tolerance only for numeric error).
export function crossesMaterial(a,b,box,p){
 const epsilon=1e-7;
 let lo=0,hi=1;
 for(const [v,d,min,max] of [
  [a.x,b.x-a.x,box.x0-p.right+epsilon,box.x1+p.left-epsilon],
  [a.y,b.y-a.y,box.y0-p.down+epsilon,box.y1+p.up-epsilon]
 ]){
  if(d===0){if(v<=min||v>=max)return false;continue;}
  const t=(min-v)/d,u=(max-v)/d;
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  if(lo>=hi)return false;
 }
 return lo<hi;
}

// Use B's actual compiled cellGate objects, not a guessed material name or duplicated walk engine.
// Physical interactions require a continuous short swept segment free of inaccessible *material*.
// Solid obstacles, levels, quest gates and return state are checked separately by B.clearInteractionPath.
function materialClear(compiled,a,b,p,held){
 const T=compiled.width/compiled.cols;
 const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-p.left)/T));
 const y0=Math.max(0,Math.floor((Math.min(a.y,b.y)-p.up)/T));
 const x1=Math.min(compiled.cols-1,Math.floor((Math.max(a.x,b.x)+p.right)/T));
 const y1=Math.min(compiled.rows-1,Math.floor((Math.max(a.y,b.y)+p.down)/T));
 for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){
  const gate=compiled.cellGate[cy*compiled.cols+cx];
  if(gate&&!held.has(gate.requires)&&crossesMaterial(a,b,gate,p))return false;
 }
 return true;
}

/**
 * maps are the SAME trusted fixtures used by createField. Rebuild on map-definition replacement.
 * worldMap() must return the currently active trusted fixture + target positions, not UI data.
 * footprint must exactly match player config passed to B; defaults to B's published default.
 * V1: definition is D01-R1. V2: catalog + validated STORY-B validateCatalog, explicit idleDialogue
 * [{mapId,targetId}] and STORY-C's exact action from current fact/offer. Never wire the UI to this query.
 * Return is a boolean function for world.clearInteractionPath.
 */
export function createInteractionAdapter({field,maps,worldMap,definition,catalog,validateCatalog,idleDialogue=[],footprint=DEFAULT_FOOTPRINT}){
 if(!field||typeof field.clearInteractionPath!=='function'||typeof field.snapshotView!=='function'||typeof field.status!=='function'||typeof worldMap!=='function'||!validProfile(footprint))throw new TypeError('invalid field adapter configuration');
 if(Boolean(definition)===Boolean(catalog))throw new TypeError('provide exactly one V1 definition or V2 catalog');
 const profile={...footprint},v2=Boolean(catalog),roles=v2?actionRegistry({catalog,validateCatalog,idleDialogue}):roleRegistry(definition),compiled=new Map();
 for(const source of maps){
  if(compiled.has(source.id))throw new TypeError('duplicate map');
  compiled.set(source.id,compileMap(source));
 }
 return (query)=>{
  try{
   const {mapId,from,to,targetId,action}=query??{},m=compiled.get(mapId),current=worldMap(),s=field.snapshotView(),status=field.status();
   if(!m||!current||current.id!==mapId||s.mapId!==mapId||s.width!==m.width||s.height!==m.height||current.width!==m.width||current.height!==m.height)return false;
   if(!coord(from,m)||!coord(to,m)||!equalFoot(from,s.actor)||typeof targetId!=='string')return false;
   const registered=roles.get(key(mapId,targetId));
   // STORY-C sends action from its validated current fact/offer. An action absent/unknown for
   // this exact map+target cannot fall back to dialogue. V1 keeps prior conservative role logic.
   const role=v2?(registered?.has(action)?(physical.has(action)?'physical':'dialogue'):null):registered;
   if(role!=='dialogue'&&role!=='physical')return false;
   const targets=[...(s.actors??[]),...(current.objects??[])].filter(t=>t.id===targetId);
   if(targets.length!==1||!equalFoot(to,targets[0]))return false;
   if(!Array.isArray(status.abilities)||!Array.isArray(status.returnPermit)||status.returnPermit.length)return false;
   if(field.clearInteractionPath({mapId,from,to,targetId})!==true)return false;
   return role==='dialogue'||materialClear(m,from,to,profile,new Set(status.abilities));
  }catch{return false;}
 };
}
