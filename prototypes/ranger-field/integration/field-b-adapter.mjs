// Reviewed FIELD-B shape adapter; does not simulate motion or fabricate transitions.
import {createField} from '../motion/index.js';
import {within} from './fixture.mjs';
const chars={shortGrass:'.',tallGrass:'t',shallowWater:'s',deepWater:'d',stone:'p',stairs:'e',ground:'g'};
export function toMaps(f){
 return f.maps.map(map=>{
  const rows=fn=>Array.from({length:map.height/16},(_,y)=>Array.from({length:map.width/16},(_,x)=>fn(x*16+8,y*16+8)).join(''));
  const doors=map.doors.map(d=>{
   const dest=f.maps.find(m=>m.id===d.toMapId),back=dest.doors.find(b=>b.toMapId===map.id);
   if(!back||d.requires.length>1)throw Error('ambiguous fixture door');
   // Native arrival belongs to destination doorway, not the source. Axis-aligned rectangle
   // is the circumscribed trigger square of the fixture's six-pixel radius.
   const dx=d.at.x-back.arrival.x,dy=d.at.y-back.arrival.y;
   if((dx===0)===(dy===0)) throw Error('fixture door not cardinal');
   return {id:d.id,trigger:{x:d.at.x-d.radius,y:d.at.y-d.radius,w:2*d.radius,h:2*d.radius},
    enter:dx>0?'E':dx<0?'W':dy>0?'S':'N',arrival:{x:back.arrival.x,y:back.arrival.y},to:{mapId:dest.id,doorId:back.id},...(d.requires.length?{requires:d.requires[0]}:{})};
  });
  return {schemaVersion:1,id:map.id,width:map.width,height:map.height,cellSize:16,
   // Preserve arbitrary pixel solid boundaries as native objects rather than rounding to cells.
   collision:{rows:rows(()=>'.')},
   elevation:{levelHeight:16,rows:rows((x,y)=>String(map.elevation.plateaus.find(r=>within(r,x,y))?.level??0)),
    stairs:map.elevation.stairs.map(s=>{if(s.axis!=='vertical')throw Error('unsupported fixture stair axis');return {id:s.id,up:'N',from:s.from,to:s.to,cx:s.x/16,cy:s.y/16,cw:s.w/16,ch:s.h/16};})},
   materials:{rows:rows((x,y)=>chars[map.materials.regions.find(r=>within(r,x,y))?.material??map.materials.default]),legend:Object.fromEntries(Object.entries(chars).map(([k,v])=>[v,k]))},
   access:{deepWater:'dive'},objects:map.collision.solids.map(({id,x,y,w,h})=>({id,solid:{x,y,w,h}})),doors,layers:[]};
 });
}
export function native(f,o,options={}){
 const r=f.footRadius;
 return createField({maps:toMaps(f),start:{mapId:o.mapId??'qa-field',x:o.x,y:o.y,direction:0},
  player:{id:'qa-player',speed:f.speed,footprint:{left:r,right:r,up:r,down:r}},
  companion:null,abilities:o.abilities??[],...options});
}
export function create(f,o){
 const field=native(f,o);
 return {tick:(dt,i)=>field.tick(dt,i),snapshot:()=>field.snapshotView(),requestPath:(x,y)=>field.moveTo({x,y}),setAbilities:a=>field.setAbilities(a)};
}
export default {label:'Actual FIELD-B 6917916 (native dt cap; native directional doors, no direct transition API); A/C absent',motion:{create}};
