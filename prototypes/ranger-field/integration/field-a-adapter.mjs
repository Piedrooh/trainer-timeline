// FIELD-A actual renderer, independently colored synthetic primitives. Software Canvas only.
import {buildDrawList,createCamera,followCamera,viewSize,quantizeCamera,createFieldRenderer,checkMap} from '../render/index.js';
import {Soft} from '../render/tests/tela-soft.js';
import {within,mapOf} from './fixture.mjs';
const palette={'ground':[120,180,100,255],water:[30,100,220,255],deep:[20,60,150,255],grass:[30,150,70,255],canopy:[0,85,40,255],trunk:[100,50,20,255],house:[200,170,100,255],'qa-player':[230,60,70,255],npc:[70,80,230,255],legs:[240,210,20,255],stone:[165,150,120,255]};
function fill(image,x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)image.data.set(c,(j*image.width+i)*4);}
export function syntheticAtlas(){
 const image=new Soft(256,256),sprites={};
 for(const [i,name] of ['ground','water','deep','stone'].entries())fill(image,(i+1)*16,0,16,16,palette[name]);
 for(const [i,name] of ['qa-player','npc'].entries()){
  const x=16+i*32,y=32;
  for(let d=0;d<8;d++)for(let k=0;k<2;k++){fill(image,x+k*12,y+d*24,12,24,palette[name]);if(name==='qa-player')fill(image,x+k*12,y+d*24+20,12,4,palette.legs);}
  sprites[name]={x,y,w:24,h:192,frame:[12,24],anchor:[6,24],leg:8,body:13,animations:{idle:[0],walk:[1,0]},shadow:'shadow',ring:false};
 }
 sprites['test-grass']={x:96,y:32,w:16,h:8,frame:[16,8],variants:{g:[0]},frames:1};
 fill(image,96,32,16,8,palette.grass);
 sprites.canopy={x:112,y:32,w:48,h:48,anchor:[24,56]};fill(image,112,32,48,48,palette.canopy);
 sprites.trunk={x:160,y:32,w:16,h:24,anchor:[8,24]};fill(image,160,32,16,24,palette.trunk);
 sprites.house={x:112,y:96,w:64,h:64,anchor:[32,64]};fill(image,112,96,64,64,palette.house);
 sprites.shadow={x:184,y:32,w:8,h:2,anchor:[4,1]};
 // White multiply shade preserves palette identity, but exercises renderer shade path.
 fill(image,184,32,8,2,[255,255,255,255]);
 return {image,atlas:{schemaVersion:1,tileSize:16,tileColumns:16,tiles:16,sprites}};
}
export function renderMap(source,{bHeight=true}={}){
 const rows=fn=>Array.from({length:source.height/16},(_,y)=>Array.from({length:source.width/16},(_,x)=>fn(x*16+8,y*16+8)).join(''));
 const region=(x,y)=>source.materials.regions.find(r=>within(r,x,y))?.material??source.materials.default;
 const leveled=(x,y)=>source.elevation.plateaus.some(r=>within(r,x,y));
 const grid=fn=>Array.from({length:source.width*source.height/256},(_,i)=>fn((i%(source.width/16))*16+8,Math.floor(i/(source.width/16))*16+8));
 const chars={shortGrass:'g',tallGrass:'t',shallowWater:'s',deepWater:'d',stone:'p',stairs:'e',ground:'c'};
 const objects=source.objects.map(o=>({id:o.id,x:o.anchor.x,y:o.anchor.y,level:0,parts:o.kind==='tree'?[{id:'trunk',sprite:'trunk'},{id:'canopy',sprite:'canopy'}]:[{id:'house',sprite:'house'}]}));
 return {schemaVersion:1,id:source.id,width:source.width,height:source.height,cellSize:16,
 elevation:{levels:{0:0,1:16},...(bHeight?{zPerLevel:16}:{}),ramps:source.elevation.stairs.map(s=>({id:s.id,axis:'y',fromLevel:s.from,toLevel:s.to,x:s.x,y:s.y,w:s.w,h:s.h}))},
 materials:{legend:Object.fromEntries(Object.entries(chars).map(([k,v])=>[v,k])),levels:{0:rows((x,y)=>chars[region(x,y)]),1:rows((x,y)=>leveled(x,y)?'p':'.')}},
 objects,shades:[],layers:[
 {id:'ground',role:'ground',level:0,grid:grid((x,y)=>region(x,y)==='shallowWater'?2:region(x,y)==='deepWater'?3:1)},
 {id:'plateau',role:'ground',level:1,anchorY:112,grid:grid((x,y)=>leveled(x,y)?4:0)},
 {id:'grass',role:'strips',level:0,sprite:'test-grass',pitch:4,rows:rows((x,y)=>region(x,y)==='tallGrass'?'g':'.')}
 ]};
}
export function draw(f,s,v,{focus=false,bHeight=false,time=0}={}){
 const map=renderMap(mapOf(f,s.mapId),{bHeight}),{image,atlas}=syntheticAtlas();
 const zoom=focus?2:s.camera.zoom,cam=focus?followCamera(createCamera({zoom}),{...s.actor,moving:s.actor.animation==='walk'},1/60,viewSize(v.width,v.height,zoom),map):s.camera;
 const state={...s,camera:cam},sprites=Object.fromEntries([s.actor,...s.actors].map(a=>[a.id,a.id==='qa-player'?'qa-player':'npc']));
 const canvas=new Soft(v.width,v.height),renderer=createFieldRenderer({canvas,map,atlas,image,sprites,createCanvas:(w,h)=>new Soft(w,h)});
 const output=renderer.render(state,{time});renderer.destroy();
 const q=quantizeCamera(cam,zoom),px=(x,y)=>canvas.at((x-q.ix)*zoom-q.subX,(y-q.iy)*zoom-q.subY);
 return {state,map,atlas,output,canvas,px,cam,commands:output.list.flatMap(it=>it.blits?.map(b=>({kind:it.kind,id:it.id,screen:{x:(b.dx-q.ix)*zoom-q.subX,y:(b.dy-q.iy)*zoom-q.subY,w:b.w*zoom,h:b.h*zoom},...(it.foot?{anchor:{x:(it.foot.x-q.ix)*zoom-q.subX,y:(it.foot.y-q.iy)*zoom-q.subY}}:{})}))??[])};
}
export function capture(f,s,v){
 const r=draw(f,s,v);
 return {camera:r.cam,commands:r.commands,smoothing:r.canvas.getContext().imageSmoothingEnabled,
 ownerAtWorld(x,y){const c=r.px(x,y);return Object.keys(palette).find(k=>palette[k].every((v,i)=>v===c[i]))??'unknown';}};
}
export default {label:'Actual FIELD-A 5860553 + independent synthetic colored atlas + reviewed software Canvas; no browser, no host',render:{capture}};
