// FIELD-A-R1 + FIELD-F-R2: adapt native Campo pilot images to their immutable atlas contract.
// This module is intentionally visual-only. It does not replace motion, map collision, or the account model.
import {createFieldRenderer,createCamera,followCamera,viewSize,quantizeCamera,elevationAt,levelOffset} from './render/index.js';
import {createFieldEffects,createRenderBridge} from './effects-r2/index.js';
import {createRanchWade} from './environment/ranch-wade.mjs?v=4';
import {prepareTerrain,createTerrainSampler} from './environment/terrain.mjs';
import {createFieldEnvironment,createEnvironmentAtlas,environmentItems} from './environment/effects.mjs';

const mk=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
const W=im=>im.naturalWidth||im.width,H=im=>im.naturalHeight||im.height;
const dims=(im,w,h,name)=>{if(!im||W(im)!==w||H(im)!==h)throw Error(name+' deve medir '+w+' × '+h)};
const contains=(regions,x,y)=>regions.some(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);
const maskRows=(b64,w,h,g=4)=>{const b=b64?Uint8Array.from(atob(b64),c=>c.charCodeAt(0)):null;let n=0;return Array.from({length:h/g},()=>Array.from({length:w/g},()=>{const k=n++;return b&&((b[k>>3]>>(7-(k&7)))&1)?'2':'0'}).join(''))};
const frameNames=n=>Object.fromEntries([['idle',[0]],['walk',Array.from({length:n},(_,i)=>i)],...Array.from({length:n},(_,i)=>['frame'+i,[i]])]);
function pack({data,background,sceneImages,trainer,pokemon,newArt,createCanvas}){
 const w=data.w,h=data.h,T=w%16===0&&h%16===0?16:4;
 if(!Number.isInteger(w/T)||!Number.isInteger(h/T))throw Error('Mapa precisa de lados múltiplos de 4 px');
 const base=newArt?.base||background,over=newArt?.foreground;
 dims(base,w,h,'Chão');if(over)dims(over,w,h,'Camada frontal');
 // One packed atlas, T×T map tiles occupy contiguous rows; index 0 intentionally transparent.
 const AW=Math.ceil(Math.max(1024,w)/T)*T,cols=AW/T,tiles=cols*(1+(over?2:1)*h/T),tileEnd=tiles/cols*T;
 const sprites={},jobs=[],objects=[],animated=[],cutaways=[];
 let x=0,y=tileEnd,row=0;
 function place(name,width,height,props,draw){
   if(width>AW||width<1||height<1)throw Error('Sprite inválido '+name);
   if(x+width>AW){y+=row;x=0;row=0}
   const r={x,y,w:width,h:height,...props};sprites[name]=r;jobs.push({r,draw});
   x+=width;row=Math.max(row,height);return name;
 }
 const old=Array.isArray(data.objs)?data.objs:[];
 if(!newArt?.replaceScene){
  old.forEach((o,i)=>{
   if(!o.size||!o.sp||!sceneImages[o.sp[0]])return;
   const im=sceneImages[o.sp[0]],[width,height]=o.size,name='old-'+i;
   const dep=Math.round(o.z),ox=Math.round(o.x),oy=Math.round(o.y);
   place(name,width,height,{anchor:[0,dep-oy]},(g,r)=>g.drawImage(im,o.sp[1],o.sp[2],width,height,r.x,r.y,width,height));
   objects.push({id:'old-'+i,x:ox,y:dep,level:0,parts:[{id:'a',sprite:name}]});
  });
 }
 (newArt?.objects||[]).forEach((o,i)=>{
  const name='native-'+i,im=o.image,width=W(im),height=H(im), ax=Math.round(o.anchorX??width/2),ay=Math.round(o.anchorY??height);
  const sx=Math.round(o.x),sy=Math.round(o.y),dy=Math.round(o.depth??0),room=(newArt?.cutaways||[]).find(q=>q.buildingId===o.id);
  if(o.animationImages?.length){
   if(!Number.isFinite(o.animation?.frameMs)||o.animation.frameMs<=0)throw Error('Invalid object animation');
   const parts=o.animationImages.map((f,k)=>{dims(f,width,height,name);const n=name+'-f'+k;place(n,width,height,{anchor:[ax,ay]},(g,r)=>g.drawImage(f,0,0,width,height,r.x,r.y,width,height));return {id:'a',sprite:n,depth:dy,when:'f'+k}});
   objects.push({id:name,x:sx,y:sy,level:0,parts});animated.push({id:name,sourceId:o.id,count:parts.length,frameMs:o.animation.frameMs});
  }else{place(name,width,height,{anchor:[ax,ay]},(g,r)=>g.drawImage(im,0,0,width,height,r.x,r.y,width,height));objects.push({id:name,x:sx,y:sy,level:0,parts:[{id:'a',sprite:name,depth:dy,...(room?{when:'closed'}:{})}]});}
 });
 // Prepack room sprites and base overlays; use FIELD-A object states, not a second renderer.
 for(const q of newArt?.cutaways||[]){
   const ext=(newArt.objects||[]).findIndex(o=>o.id===q.buildingId);if(ext<0)throw Error('Cutaway missing exterior building '+q.id);
   const [X,Y]=q.origin,[w,h]=q.size;dims(q.floorImage,w,h,q.id+' floor');
   const packImage=(n,img)=>{const w=W(img),h=H(img);place(n,w,h,{anchor:[0,0]},(g,r)=>g.drawImage(img,0,0,w,h,r.x,r.y,w,h));return n};
   const floor=packImage('room-'+q.id+'-floor',q.floorImage),surface=packImage('room-'+q.id+'-surface',q.openSurfaceImage),furniture=[];
   for(const [k,o] of q.sprites.entries()){
     const n='room-'+q.id+'-furniture-'+k,im=o.image,width=W(im),height=H(im);
     place(n,width,height,{anchor:[Math.round(o.anchorX??0),Math.round(o.anchorY??height)]},(g,r)=>g.drawImage(im,0,0,width,height,r.x,r.y,width,height));
     objects.push({id:n,x:Math.round(o.x),y:Math.round(o.y),level:0,parts:[{id:'a',sprite:n,when:'open'}]});furniture.push(n);
   }
   cutaways.push({id:q.id,origin:q.origin,size:q.size,door:q.door,exterior:'native-'+ext,floor,surface,surfaceOrigin:q.openSurfaceOrigin,furniture});
 }
 // Shadow is a neutral multiply mask (not an opaque black silhouette).
 place('sombra-pe',16,6,{anchor:[8,3]},(g,r)=>{g.fillStyle='rgba(76,76,76,.35)';g.beginPath();g.ellipse(r.x+8,r.y+3,7,2,0,0,Math.PI*2);g.fill()});
 for(const [name,w,h,rx,ry] of [['sombra-pe-2',12,4,5,1.5],['sombra-pe-3',8,4,3,1]])place(name,w,h,{anchor:[w/2,h/2]},(g,r)=>{g.fillStyle='rgba(76,76,76,.35)';g.beginPath();g.ellipse(r.x+w/2,r.y+h/2,rx,ry,0,0,Math.PI*2);g.fill()});
 const trainerFrames=Math.floor(W(trainer)/32);
 if(trainerFrames<7||H(trainer)<320)throw Error('Folha do Piedro inválida');
 place('piedro',trainerFrames*32,320,{frame:[32,40],anchor:[16,36],directions:8,leg:10,body:34,shadow:'sombra-pe',animations:frameNames(trainerFrames)},(g,r)=>g.drawImage(trainer,0,0,r.w,320,r.x,r.y,r.w,320));
 const p=data.pikachu?.w||[32,40,4,[8,10,8,10],[14,13,14,12,12,12,14,13],0];
 const pw=p[0],ph=p[1],pn=p[2],pa=Math.max(...p[4].map(v=>ph-v)),pheight=pa+Math.max(...p[4]);
 // Different native foot anchors by direction become a single anchored sprite sheet; no scaling.
 place('pikachu',pw*pn,pheight*8,{frame:[pw,pheight],anchor:[Math.round(pw/2),pa],directions:8,leg:Math.min(8,pa),body:pa,shadow:'sombra-pe',animations:frameNames(pn)},(g,r)=>{
  for(let d=0;d<8;d++)for(let f=0;f<pn;f++){const source=d%p[4].length,offset=pa-(ph-p[4][source]);g.drawImage(pokemon,f*pw,(p[5]||0)+source*ph,pw,ph,r.x+f*pw,r.y+d*pheight+offset,pw,ph)}
 });
 const atlasImage=createCanvas(AW,y+row),g=atlasImage.getContext('2d');g.imageSmoothingEnabled=false;
 const grid=(im,top,transparent=false)=>{
  const a=[];g.drawImage(im,0,top,w,h);
  // Foreground is sparse. Skip empty tiles rather than create every transparent chunk.
  let pixels=null;if(transparent&&typeof g.getImageData==='function')pixels=g.getImageData(0,top,w,h).data;
  for(let Y=0;Y<h;Y+=T)for(let X=0;X<w;X+=T){
   let nonempty=!pixels;
   if(pixels) outer:for(let yy=Y;yy<Y+T;yy++)for(let xx=X;xx<X+T;xx++)if(pixels[(yy*w+xx)*4+3]){nonempty=true;break outer;}
   a.push(nonempty?(top+Y)/T*cols+X/T:0);
  }return a;
 };
 const layers=[{id:'floor',level:0,role:'ground',grid:grid(base,T)}];
 if(over)layers.push({id:'front',level:0,role:'foreground',grid:grid(over,T+h,true)});
 jobs.forEach(({r,draw})=>draw(g,r));
 const atlas={tileSize:T,tileColumns:cols,tiles,sprites};
 const terrainData=prepareTerrain({data,newArt,T,contains,createCanvas});
 const map={id:data.scene||'campo-piloto',schemaVersion:1,width:w,height:h,cellSize:T,elevation:{levels:{0:0}},layers,objects,materials:terrainData.materials};
 return {atlas,map,atlasImage,animated,cutaways,terrain:createTerrainSampler({map,...terrainData})};
}

function fxSetup({newArt,createCanvas,map,atlasImage,terrain}){
 const shade=newArt?.shadeAreas||[],bush=newArt?.bush,step=newArt?.step;
 const native=newArt?.nativeBushImages;
 const names=['a03','a04','a05'],parts=native?names.map(name=>({name,im:native[name],w:newArt.nativeBush.sizes[name].w})):[],pw=parts.reduce((n,q)=>Math.max(n,W(q.im)),0);
 let bw=bush?W(bush):0,bh=bush?H(bush):0,sw=step?W(step):0,sh=step?H(step):0;
 if(bush&&bw<3)throw Error('Moita precisa de pelo menos 3 px');
 const effectImage=createCanvas(Math.max(1,bw,sw,pw),Math.max(1,bh*2+sh+parts.length*16)),g=effectImage.getContext('2d');g.imageSmoothingEnabled=false;
 const covers={},steps={},tufts={};
 if(bush){g.drawImage(bush,0,bh);const cap=Math.floor((bw-1)/2),mid=bw-2*cap;covers.bush={frames:1,pace:4,sizes:[{x:0,y:0,cap,mid,h:bh,base:Math.min(3,bh-1)}]};}
 if(step){g.drawImage(step,0,bh*2);steps.dust={x:0,y:bh*2,w:sw,h:sh,frames:1,frameMs:180,anchor:[Math.floor(sw/2),Math.floor(sh/2)]}}
 if(parts.length){const pieces=parts.map((q,i)=>{const y=bh*2+sh+i*16;dims(q.im,q.w*3,16,q.name);g.drawImage(q.im,0,y);return {x:0,y,w:q.w}});tufts.alto={frames:3,frameMs:8000/30,h:16,rise:21,cut:13,pieces};}
 const rules={ground:{cover:'none'},shortGrass:{cover:'none'},dirt:{cover:'none'},wood:{cover:'none'},stone:{cover:'none'},snow:{cover:'none'},grass:parts.length?{cover:'grass',tuft:'alto',height:21}:{cover:bush?'foot-effect':'none',...(bush?{coverEffect:'bush'}:{})},water:{cover:'waterline',submerge:'legs'},deep:{cover:'waterline',submerge:'body'}};
 const trainerReach=newArt?.effectsProfile?.piedro?.grassReach??21;
 if(!Number.isInteger(trainerReach)||trainerReach<1||trainerReach>21)throw Error('Perfil de alcance da grama inválido');
 const profile=(footWidth,leg,body,cycle,width,shoulder)=>({footWidth,leg,body,coverMax:leg,cycle,footfalls:[.25,.75],spread:6,width,shoulder,accepts:{cover:true,steps:true,shade:true,water:true}});
 const profiles={piedro:profile(14,10,34,23.2,16,trainerReach),pikachu:profile(12,8,24,20,25,14)};
 if(newArt?.hostFrames)for(let h=4;h<=128;h+=4)for(let w=4;w<=64;w+=4){const sh=Math.max(2,Math.min(21,Math.floor(h*.5)));profiles['host-'+h+'-'+w]=profile(w,Math.max(1,Math.min(10,Math.floor(h*.28))),h,20,w,sh)}
 const effects=createFieldEffects({catalog:{schemaVersion:1,width:effectImage.width,height:effectImage.height,covers,steps,tufts},rules,profiles});
 const bridge=createRenderBridge({effects,map,image:atlasImage,effectsImage:effectImage,createCanvas,maxTints:256});
 const material=(x,y,level=0)=>terrain.sample(Math.round(x),Math.round(y)-1,level).effectMaterial;
 return {effects,bridge,material,shaded:(x,y)=>contains(shade,x,y),hasBush:!!bush};
}

/**
 * A/F render adapter. `newArt` uses loaded Image/Canvas instances (not filenames):
 * {base, foreground?, replaceScene:true, objects:[{image,x,y,anchorX?,anchorY?,depth?}],
 *  grassAreas:[{x,y,w,h}], shadeAreas:[...], bush?, step?, waterRows?, waterCellSize?}.
 * All added graphics must align with supplied map and its independently validated collision.
 * Constructor prepares atlas once; render does not mutate actor or map data.
 */
export function createRanchFieldGraphics({canvas,data,background,sceneImages=[],trainer,pokemon,TrainerSprites,newArt=null,createCanvas=mk}){
 const fixed=pack({data,background,sceneImages,trainer,pokemon,newArt,createCanvas});
 const {map,atlas,atlasImage,terrain,animated,cutaways}=fixed,fx=fxSetup({newArt,createCanvas,map,atlasImage,terrain});
 const wade=createRanchWade({terrain,image:newArt.legacyWade,pikachu:data.pikachu,atlas,createCanvas});
 const environment=createFieldEnvironment({terrain,map,emitters:newArt?.audioEmitters||[]}),environmentAtlas=createEnvironmentAtlas(createCanvas,newArt?.nativeBushImages?.a03??null);
 const renderer=createFieldRenderer({canvas,map,atlas,image:atlasImage,createCanvas,maxChunks:160});
 let clock=TrainerSprites.clock(),last=null,camera=createCamera({ahead:14,lift:12}),session='campo-private-1';
 function render({player,actors=[],dir=0,phase=0,moving=false,time=0,camX,camY,zoom=1,follow=false,raining=0,sound=false,hidden=false,reducedMotion=false}){
  // TrainerSprites.step is the existing original idle/walk timing; 8-way A sheet supports idle without extra pose rows.
  const f=player?TrainerSprites.step(clock,time,{gender:'piedro',dir,moving,phase,input:moving,noIdle2:true}):null;
  const a=player?{id:'player',sprite:'piedro',x:player.x,y:player.y,level:player.level??0,direction:dir,zOffset:player.zOffset??0,animation:{name:'frame'+f.col,phase:0}}:null;
  const rest=actors.map((p,i)=>({id:p.id||'pokemon-'+(p.i??i),sprite:'pikachu',x:p.x,y:p.y,level:p.level??0,direction:p.d??0,zOffset:p.zOffset??0,animation:{name:'frame'+(p.run?Math.floor(time/145+(p.i??i))%(data.pikachu?.w?.[2]||4):0),phase:0}}));
  const had=last??time;last=time;
  if(follow&&a)camera=followCamera({...camera,zoom}, {...a,moving}, Math.min(.1,Math.max(0,(time-had)/1000)), viewSize(canvas.width,canvas.height,zoom),map);
  else camera={...camera,x:camX??0,y:camY??0,zoom};
  const objectStates=Object.fromEntries(animated.map(o=>[o.id,{state:"f"+(reducedMotion?0:Math.floor(time/o.frameMs)%o.count)}]));
  const interior=a&&cutaways.find(q=>a.x>q.origin[0]&&a.x<q.origin[0]+q.size[0]&&a.y>=q.origin[1]&&a.y<q.door.y)||null;
  for(const q of cutaways){const open=q===interior;objectStates[q.exterior]={state:open?'open':'closed'};for(const id of q.furniture)objectStates[id]={state:open?'open':'closed'};}
  const floorItems=interior?[{n:interior.surface,at:interior.surfaceOrigin},{n:interior.floor,at:interior.origin}].map((o,i)=>{const sp=atlas.sprites[o.n];return {id:o.n,kind:'ground',level:0,depth:-Infinity,rank:0,seq:100000+i,blits:[{image:atlasImage,sx:sp.x,sy:sp.y,w:sp.w,h:sp.h,dx:o.at[0],dy:o.at[1]}]}}):[];
  const state={actor:a,actors:rest,camera,mapId:map.id,objects:objectStates};
  const fieldInputs=[...(a?[a]:[]),...rest].map((p,i)=>{const source=a&&i===0?player:actors[i-(a?1:0)];return {id:p.id,x:p.x,y:p.y,level:p.level,elevation:elevationAt(map,p.level,p.x,p.y),jump:Math.max(0,p.zOffset-levelOffset(map,p.level,p.x,p.y)),grounded:source.grounded!==false&&!source.hidden&&!source.npc,direction:p.direction,profile:source.effectProfile??p.sprite,material:fx.material(p.x,p.y,p.level),shaded:fx.shaded(p.x,p.y),hidden:!!source.hidden,npc:!!source.npc,radius:source.r??7,stride:p.id==='player'?23.2:17}});
  const frame=fx.effects.update({session,mapId:map.id,time,actors:fieldInputs});
  const extraGrass=fx.bridge.frame(frame,session,{reducedMotion}),q=quantizeCamera(camera,camera.zoom),v={x:q.ix,y:q.iy,w:Math.ceil(canvas.width/camera.zoom)+1,h:Math.ceil(canvas.height/camera.zoom)+1};
  const feedback=environment.update({session,mapId:map.id,time,actors:fieldInputs,fieldFrame:frame,view:v,listener:a?{...a,id:'player'}:{id:'spectator',x:v.x+v.w/2,y:v.y+v.h/2,level:0},raining,sound,hidden,reducedMotion,interior:interior?.id??null});
  const inputsById=new Map(fieldInputs.map(a=>[a.id,a]));
 const framesById=new Map([...(a?[[a.id,player.externalBody]]:[]),...rest.map((p,i)=>[p.id,actors[i].externalBody])]);
 const extra={...extraGrass,actorBody:(p,it)=>{const body=framesById.get(p.id);return body?{...it,body,blits:[body]}:it},dry:()=>true,shadow:(id,b)=>wade.wet(inputsById.get(id))?null:extraGrass.shadow(id,b),actors(items){return extraGrass.actors(items).map(it=>wade.apply(it,inputsById.get(it.id),time))},items(view){return [...floorItems,...extraGrass.items(view),...environmentItems(feedback,view,time,environmentAtlas,terrain)]}};
  const r=renderer.render(state,{time,extra});
  return {...r,interior:interior?.id??null,objectAnimations:animated.map(o=>({...o,frame:reducedMotion?0:Math.floor(time/o.frameMs)%o.count})),coverage:a?(wade.wet(fieldInputs[0])?'legacy-wade':frame.actors.get('player')?.cover?.kind||'none'):'none',legacyRing:r.list.find(x=>x.id==='player')?.legacyRing===true,legacyCut:r.list.find(x=>x.id==='player')?.cut||0,playerMaterial:player?terrain.sample(player.x,player.y-1,player.level??0).footstep:null,shaded:player?fx.shaded(player.x,player.y):false,actorCount:frame.actors.size,tints:fx.bridge.tints,feedback,shelterSource:terrain.shelterSource};
 }
 return {render,reset(){fx.effects.reset();environment.reset();clock=TrainerSprites.clock();camera=createCamera({ahead:14,lift:12});last=null;session+='r'},destroy(){environment.reset();renderer.destroy()},map,atlas,terrain,get chunks(){return renderer.chunks}};
}
