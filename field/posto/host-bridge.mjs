/** Posto scene bridge. V3/DOM/camera/input remain owned by the existing host.
 * Load once, immutable scene data, no independent simulation or timer. */
import {createHostPhysics} from './host-physics.mjs';
import {createRanchFieldGraphics} from './graphics/adapter-ranch-water.mjs';
import {createEnvironmentAudio} from './graphics/environment/audio.mjs';
import {createExternalFrames,profileBin} from './external-frame.mjs';
const URLof=n=>new URL(n,import.meta.url).href;
const store=new Map();
function image(n){
 const src=URLof(n);if(!store.has(src))store.set(src,new Promise((resolve,reject)=>{const i=new Image(),t=setTimeout(()=>{i.onload=i.onerror=null;i.src='';reject(Error('Posto asset timeout '+n))},8000);i.onload=()=>{clearTimeout(t);resolve(i)};i.onerror=()=>{clearTimeout(t);reject(Error('Posto asset '+n))};i.src=src}));return store.get(src);
}
export async function preparePosto(){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);let data;try{const r=await fetch(URLof('posto.json'),{signal:controller.signal});if(!r.ok)throw Error('Posto scene unavailable');data=await r.json()}finally{clearTimeout(timeout)}
 const a=data.art,art={...a,replaceScene:true,hostFrames:true,base:await image(a.base),legacyWade:await image(a.legacyWade),
 nativeBushImages:Object.fromEntries(await Promise.all(Object.entries(a.nativeBush.sizes).map(async ([k,v])=>[k,await image(v.file)]))),
 objects:await Promise.all(a.objects.map(async o=>({...o,image:await image(o.image),animationImages:o.animation?.frames?await Promise.all(o.animation.frames.map(image)):undefined}))),
 cutaways:await Promise.all(a.cutaways.map(async q=>({...q,floorImage:await image(q.floor),openSurfaceImage:await image(q.openSurface),sprites:await Promise.all(q.sprites.map(async o=>({...o,image:await image(o.image)})))})))};
 const [trainer,pokemon]=await Promise.all([image('../../img/reserva/treinador/piedro-land-c3592fd5.png'),image('../../img/reserva/a/atlas/pikachu-434240a1.png')]);
 const W=data.w,H=data.h,physics=createHostPhysics(data),{fits,step,line}=physics;
 // Deterministic recovery of legacy 704×416 positions into the new exterior.
 // Preserve old coordinate in V3 metadata; reject interiors/portal mouths and occupied points.
 function recoverLegacy(x,y,r,clear=()=>true){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;const tx=Math.round(x*W/704/4)*4,ty=Math.round(y*H/416/4)*4;
  const open=(x,y)=>fits(x,y,r)&&!data.art.cutaways.some(q=>x>=q.origin[0]-r&&x<=q.origin[0]+q.size[0]+r&&y>=q.origin[1]-r&&y<=q.origin[1]+q.size[1]+r)&&!data.portalSpecs.some(q=>Math.hypot(x-q.safeAnchor[0],y-q.safeAnchor[1])<58+r)&&clear(x,y);
  for(let k=0;k<=128;k+=4){const list=[];for(let dx=-k;dx<=k;dx+=4)for(let dy=-k;dy<=k;dy+=4)if(Math.abs(dx)===k||Math.abs(dy)===k)list.push([tx+dx,ty+dy]);list.sort((a,b)=>Math.hypot(a[0]-tx,a[1]-ty)-Math.hypot(b[0]-tx,b[1]-ty)||a[1]-b[1]||a[0]-b[0]);for(const [x,y] of list)if(open(x,y))return [x,y];}
  return null;
 }
 // Compatibility is only for the host's coarse land sampling/off-scene routing.
 // During the active map all actual body/segment movement queries FIELD-D.
 function scene(old){return {...old,...data.legacyCompatibility,w:W,h:H,fieldRevision:'posto-field-geometry-v1',fieldGround:URLof(a.base)}}
 function mount(canvas,TrainerSprites){
  const frames=createExternalFrames(),engine=createRanchFieldGraphics({canvas,data,background:art.base,newArt:art,trainer,pokemon,TrainerSprites});
  const audio=createEnvironmentAudio({sources:{steps:URLof('../../img/reserva/som/sfx/passos-v1.mp3'),water:URLof('../../img/reserva/som/amb/rio-espacial-v1.mp3'),rain:URLof('../../img/reserva/som/amb/chuva.mp3'),storm:URLof('../../img/reserva/som/amb/chuva-forte.mp3')}});
  function draw(q){
   const p=q.player,body=p?frames.body(p.frame):null;
   const actors=q.actors.flatMap(a=>{const b=frames.body(a.frame);if(!b)return [];return [{...a,externalBody:b,effectProfile:profileBin(a.bodyHeight??b.h,a.bodyWidth??b.w)}]});
   const info=engine.render({...q,player:body?{...p,externalBody:body,effectProfile:'piedro'}:null,actors,dir:p?.d??0,phase:p?.phase??0,moving:!!p?.moving});
   audio.update(info.feedback);const rainUnderShelter=info.feedback.particles.filter(p=>(p.rain||p.kind==='rain')&&engine.terrain.sheltered(p.level,p.x,p.y)).length;return {...info,rainUnderShelter,painted:[...(body?['player']:[]),...actors.map(a=>a.id)],audio:audio.stats,frameCache:frames.stats};
  }
  return {draw,audio,reset(){engine.reset();audio.reset()},destroy(){audio.dispose();frames.clear();engine.destroy()}};
 }
 return {data,scene,fits,step,line,get physicsStats(){return physics.stats},recoverLegacy,mount,spawn:data.spawn,services:data.poi,board:data.interactionPoints.find(q=>q.id==='board')};
}
