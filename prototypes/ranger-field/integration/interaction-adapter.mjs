// Narrow, ORIGINAL FIELD integration adapter. No motion simulation, no production wiring.
// B-R2 compiled geometry and status are authoritative; C supplies canonical scene and target positions.
import {compileMap, DEFAULT_FOOTPRINT} from '../motion/index.js';

const physical=new Set(['collect','inspect','interact']);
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
 * Return is a boolean function for world.clearInteractionPath.
 */
export function createInteractionAdapter({field,maps,worldMap,definition,footprint=DEFAULT_FOOTPRINT}){
 if(!field||typeof field.clearInteractionPath!=='function'||typeof field.snapshotView!=='function'||typeof field.status!=='function'||typeof worldMap!=='function'||!validProfile(footprint))throw new TypeError('invalid field adapter configuration');
 const profile={...footprint},roles=roleRegistry(definition),compiled=new Map();
 for(const source of maps){
  if(compiled.has(source.id))throw new TypeError('duplicate map');
  compiled.set(source.id,compileMap(source));
 }
 return (query)=>{
  try{
   const {mapId,from,to,targetId}=query??{},m=compiled.get(mapId),current=worldMap(),s=field.snapshotView(),status=field.status();
   if(!m||!current||current.id!==mapId||s.mapId!==mapId||s.width!==m.width||s.height!==m.height||current.width!==m.width||current.height!==m.height)return false;
   if(!coord(from,m)||!coord(to,m)||!equalFoot(from,s.actor)||typeof targetId!=='string')return false;
   const role=roles.get(key(mapId,targetId));
   if(role!=='dialogue'&&role!=='physical')return false;
   const targets=[...(s.actors??[]),...(current.objects??[])].filter(t=>t.id===targetId);
   if(targets.length!==1||!equalFoot(to,targets[0]))return false;
   if(!Array.isArray(status.abilities)||!Array.isArray(status.returnPermit)||status.returnPermit.length)return false;
   if(field.clearInteractionPath({mapId,from,to,targetId})!==true)return false;
   return role==='dialogue'||materialClear(m,from,to,profile,new Set(status.abilities));
  }catch{return false;}
 };
}
