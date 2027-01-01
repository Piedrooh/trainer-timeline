// Single canonical geometry source for FIELD-03, no game art/data copied.
import {fixture,clone,mapOf,within} from './fixture.mjs';
import {toMaps} from './field-b-adapter.mjs';
import {renderMap,syntheticAtlas} from './unified-geometry.mjs';

const base=fixture(),field=mapOf(base),room=mapOf(base,'qa-room');
const entry=(id,x,y,toMapId,ax,ay,requires=[])=>({id,at:{x,y},radius:6,toMapId,arrival:{x:ax,y:ay,level:0},requires});
export function unifiedFixture(){
 const vila={...clone(field),id:'vila-mares',doors:[
  entry('vila-costa',352,224,'costa-piscinas',24,224),
  entry('vila-observatorio',352,32,'observatorio-mare',24,48)]};
 const costa={...clone(field),id:'costa-piscinas',doors:[
  entry('costa-vila',8,224,'vila-mares',328,224),
  entry('costa-farol',352,224,'farol-interior',24,48)]};
 const farol={...clone(room),id:'farol-interior',doors:[entry('farol-costa',8,48,'costa-piscinas',328,224)]};
 const observatorio={...clone(room),id:'observatorio-mare',doors:[entry('observatorio-vila',8,48,'vila-mares',328,32)]};
 const domains=[vila,costa,farol,observatorio],targets={
  'vila-mares':[{id:'npc-pescador',x:24,y:24,level:0}],
  'costa-piscinas':[{id:'caixa-praia',x:40,y:56,level:0},{id:'componente-litoral',x:88,y:56,level:0},{id:'componente-dive',x:120,y:180,level:0,requiresAbility:'dive'}],
  'farol-interior':[{id:'mecanismo-farol',x:64,y:48,level:0}],
  'observatorio-mare':[{id:'npc-pesquisador',x:64,y:48,level:0}]
 };
 const motionMaps=toMaps({maps:domains}).map(m=>{
  const d=m.doors.find(q=>q.id==='costa-farol');
  if(d)d.requiresSteps=['peca-a','peca-b'];
  // Host targets and native collision objects inhabit the same fixture; targets are non-solid markers in this test.
  m.objects.push(...targets[m.id]);
  return m;
 });
 const renderMaps=domains.map(domain=>{
  const m=renderMap(domain,{bHeight:true}),p=m.layers.find(l=>l.id==='plateau');
  // A-R1 surface + face + ramp projections, derived from the same domain rectangles.
  m.layers=m.layers.filter(l=>l!==p);
  if(domain.elevation.plateaus.length){
   const high=domain.elevation.plateaus[0],stair=domain.elevation.stairs[0];
   p.role='surface';p.frontY=high.y+high.h;delete p.anchorY;m.layers.push(p);
   const grid=fn=>Array.from({length:domain.width*domain.height/256},(_,i)=>fn((i%(domain.width/16))*16+8,Math.floor(i/(domain.width/16))*16+8));
   m.layers.push({id:'plateau-face',role:'face',level:0,anchorY:high.y+high.h+16,grid:grid((x,y)=>y>=high.y+high.h&&y<high.y+high.h+16&&x>=high.x&&x<high.x+high.w&&!within(stair,x,y)?4:0)});
   m.layers.push({id:'plateau-stair',role:'surface',level:0,ramp:stair.id,frontY:stair.y+stair.h,grid:grid((x,y)=>within(stair,x,y)?4:0)});
  }
  m.objects.push(...targets[domain.id].map(t=>({id:t.id,x:t.x,y:t.y,level:t.level,parts:[{id:'marker',sprite:'target-marker'}]})));
  return m;
 });
 return {domains,motionMaps,renderMaps,targets,footprint:{left:4,right:4,up:4,down:4},speed:72};
}
export function unifiedAtlas(){
 const {atlas,image}=syntheticAtlas();
 atlas.sprites['target-marker']={x:192,y:48,w:12,h:16,anchor:[6,16]};
 for(let y=48;y<64;y++)for(let x=192;x<204;x++)image.data.set([230,130,40,255],(y*image.width+x)*4);
 return {atlas,image};
}
