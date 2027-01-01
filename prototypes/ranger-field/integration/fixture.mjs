// Original synthetic geometry; NO Ranger/PMD art, data or game files.
export const speed=72,footRadius=4,cellSize=16;
export const box=(x,y,w,h)=>({x,y,w,h});
export const within=(r,x,y)=>x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h;
export const clone=x=>JSON.parse(JSON.stringify(x));
const field={
 schemaVersion:1,id:'qa-field',width:384,height:256,cellSize,
 collision:{solids:[
  {id:'wall',...box(128,16,16,80)},
  {id:'corner',...box(112,96,16,16)},
  {id:'trunk',...box(176,56,16,24)},
  {id:'house',...box(240,16,64,64)}
 ]},
 elevation:{plateaus:[{id:'high',level:1,...box(224,112,96,64)}],stairs:[{id:'stair',from:0,to:1,...box(224,176,16,16),axis:'vertical'}]},
 materials:{default:'shortGrass',regions:[
  {material:'tallGrass',...box(64,32,48,48)},
  {material:'shallowWater',...box(48,144,48,80)},
  {material:'deepWater',...box(96,144,48,80)},
  {material:'stairs',...box(224,176,16,16)},
  {material:'stone',...box(224,112,96,64)}
 ]},
 objects:[
  {id:'tree',kind:'tree',anchor:{x:184,y:80},canopy:box(160,24,48,48),trunk:box(176,56,16,24)},
  {id:'building',kind:'house',anchor:{x:272,y:80},bounds:box(240,16,64,64)}
 ],
 layers:[
  {id:'ground',kind:'base'},{id:'grass',kind:'foregroundMask',region:box(64,32,48,48)},
  {id:'water',kind:'foregroundMask',region:box(48,144,48,80)},{id:'objects',kind:'footOrdered'},
  {id:'shadows',kind:'shadow'}
 ],
 doors:[{id:'qa-door-in',at:{x:352,y:224},radius:6,toMapId:'qa-room',arrival:{x:24,y:48,level:0},requires:['dive']}]
};
const room={schemaVersion:1,id:'qa-room',width:96,height:80,cellSize,collision:{solids:[]},elevation:{plateaus:[],stairs:[]},
 materials:{default:'ground',regions:[]},objects:[],layers:[{id:'ground',kind:'base'}],
 doors:[{id:'qa-door-out',at:{x:8,y:48},radius:6,toMapId:'qa-field',arrival:{x:328,y:224,level:0},requires:[]}]};
export function fixture(){return clone({maps:[field,room],speed,footRadius,cellSize,
  quest:{id:'qa-mission',giver:{id:'qa-guide',mapId:'qa-field',x:40,y:40},marker:{id:'qa-marker',mapId:'qa-field',x:80,y:56},rewardId:'qa-token',range:12}
 });}
export function materialAt(map,x,y){return map.materials.regions.find(r=>within(r,x,y))?.material??map.materials.default;}
export const levelAt=(map,x,y)=>map.elevation.plateaus.find(r=>within(r,x,y))?.level??0;
export const mapOf=(f,id='qa-field')=>f.maps.find(m=>m.id===id);
export function actor(x,y,extra={}){return {id:'qa-player',x,y,level:0,zOffset:0,direction:0,animation:'idle',...extra};}
export function state(x,y,extra={}){
 return {mapId:'qa-field',width:384,height:256,actor:actor(x,y),actors:[],camera:{x:0,y:0,zoom:2},material:materialAt(field,x,y),...extra};
}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function footClear(map,a,r=footRadius){
 if(a.x-r<0||a.y-r<0||a.x+r>map.width||a.y+r>map.height)return false;
 return !map.collision.solids.some(o=>{
  const x=Math.max(o.x,Math.min(a.x,o.x+o.w)),y=Math.max(o.y,Math.min(a.y,o.y+o.h));
  return Math.hypot(a.x-x,a.y-y)<r-1e-8;
 });
}
// Injectable memory store, not a copy of project persistence.
export function storage(){
 const data=new Map();let writes=0,failed=false;
 return {read(k){return data.has(k)?clone(data.get(k)):null;},write(k,v){if(failed)return false;data.set(k,clone(v));writes++;return true;},
  fail(v=true){failed=v;},get writes(){return writes;}};
}
export const context=(scope='qa-account-a',runId='qa-run-a')=>({scope,runId,actorId:'qa-actor-'+scope,session:scope+':'+runId});
