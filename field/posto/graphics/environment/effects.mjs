/** Runtime of non-physical terrain feedback. Consumes resolved FIELD-F snapshots; never affects movement. */
import {footPoint} from '../effects-r2/src/steps.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hits=(view,b)=>b.dx<view.x+view.w&&b.dx+b.w>view.x&&b.dy<view.y+view.h&&b.dy+b.h>view.y;
const seqRank=4.5;
export function createFieldEnvironment({terrain,map,seed=321,maxRain=72,maxGround=96,audioRange=185,emitters=[]}){
 let rng=seed>>>0,particles=[],marks=[],leafs=[],rainCount=0,groundCount=0,states=new Map(),last=0,frameId=0,rainBudget=0,lastOther=-Infinity,lastTrainer=-Infinity,lastTrainerTransition=-Infinity,lastAmb=-Infinity,amb={waterGain:0,waterPan:0,rainGain:0},scope=null,lastInterior=null;
 function random(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/2**32}
 function reset(){particles=[];marks=[];leafs=[];rainCount=groundCount=0;states.clear();last=0;rainBudget=0;lastOther=lastTrainer=lastTrainerTransition=lastAmb=-Infinity;amb={waterGain:0,waterPan:0,rainGain:0};scope=null;rng=seed>>>0;}
 function add(kind,x,y,s,time,ttl,extra={}){
  const rain=kind==='rain';if((rain?rainCount:groundCount)>=(rain?maxRain:maxGround))return;
  particles.push({kind,id:'env-'+frameId++,x:Math.floor(x),y:Math.floor(y),level:s.level,depth:s.depth,born:time,ttl,...extra});if(rain)rainCount++;else groundCount++;
 }
 function mark(x,y,s,time,trainer,dir,raining){
  if(!s.inside||s.water||s.material!=='sand')return;
  const cap=trainer?24:16;const group=marks.filter(q=>q.trainer===trainer);
  if(group.length>=cap){const oldest=group[0];marks.splice(marks.indexOf(oldest),1)}
  marks.push({kind:'footprint',id:'env-mark-'+frameId++,x:Math.floor(x),y:Math.floor(y),level:s.level,depth:-Infinity,born:time,ttl:raining?2200:4600,dir,trainer});
 }
 // R28 step tufo: intact native atlas, world-fixed, 3×266.7ms, rear layer.
 function leaf(x,y,s,time,trainer){
  if(!s.inside||s.water||s.material!=='grass')return;
  const group=leafs.filter(q=>q.trainer===trainer);if(group.length>=12)leafs.splice(leafs.indexOf(group[0]),1);
  leafs.push({kind:'grass-step',id:'env-leaf-'+frameId++,x:Math.round(x),y:Math.round(y),level:s.level,depth:-Infinity,born:time,ttl:800,trainer});
 }
 function emitGround(kind,x,y,s,time,extra={}){if(s.inside)add(kind,x,y,s,time,kind==='ripple'?440:kind==='splash'?300:kind==='drop'?210:210,extra)}
 function update({session,mapId,time,actors,fieldFrame,view,listener,raining=0,sound=false,hidden=false,interior=null,reducedMotion=false}){
  if(interior!==lastInterior){lastInterior=interior;lastAmb=-Infinity}
  const current=JSON.stringify([session,mapId]);if(current!==scope||time<last){reset();scope=current;last=time;}
  if(hidden){reset();return {events:[],particles:[],ambience:{waterGain:0,waterPan:0,rainGain:0},stats:{rain:0,ground:0,tracked:0}};}
  const dt=clamp(time-last,0,100);last=time;if(reducedMotion){particles=[];marks=[];leafs=[];rainCount=groundCount=rainBudget=0;}marks=marks.filter(p=>time-p.born<p.ttl);leafs=leafs.filter(p=>time-p.born<p.ttl);
  // Expired effects removed (including when camera moved; all coordinates remain world anchored).
  const impacts=[],kept=[];for(const p of particles){
   if(time-p.born>=p.ttl){if(p.kind==='rain')impacts.push(p)}
   else if(p.kind!=='rain'||raining>0)kept.push(p);
  }
  particles=kept;rainCount=groundCount=0;for(const p of particles)if(p.kind==='rain')rainCount++;else groundCount++;for(const p of impacts){const s=terrain.sample(p.x,p.y,p.level);if(raining>0&&s.inside&&!s.sheltered)emitGround(s.water?'ripple':'drop',p.x,p.y,s,time,{rain:true})}
  if(raining>0&&!reducedMotion){
   const rate=clamp(Math.sqrt(view.w*view.h)/10,8,34)*clamp(raining,.1,1.4);
   rainBudget=Math.min(8,rainBudget+rate*dt/1000);
   while(rainBudget>=1){rainBudget-=1;
    // Sample visible world region. A sheltered impact never creates either streak or floor splash.
    for(let attempt=0;attempt<4;attempt++){const x=view.x+random()*view.w,y=view.y+random()*view.h,s=terrain.rainSurface(x,y);if(s.inside&&!s.sheltered){add('rain',x,y,s,time,240+random()*130);break;}}
   }
  } else rainBudget=0;
  const seen=new Set(),candidates=[];
  for(const a of actors){
   const f=fieldFrame.actors.get(a.id),p=states.get(a.id);seen.add(a.id);
   if(!f||a.hidden||a.npc||!f.contact){states.delete(a.id);continue;}
   const end=terrain.sample(a.x,a.y-1,a.level),near=Math.hypot(a.x-listener.x,a.y-listener.y),trainer=a.id===listener.id,
     moved=p&&p.level===a.level&&f.walked>0.02&&Math.hypot(a.x-p.x,a.y-p.y)<=Math.max(3,dt*.18+2);
   const stride=a.stride??(trainer?23.2:17),s=p&&p.level===a.level?p:{x:a.x,y:a.y,level:a.level,acc:stride*.5,foot:0,markAcc:stride*.25,markFoot:0,wet:end.water,active:false};
   if(!moved){if(!p||p.level!==a.level||f.walked>64||time-(s.lastMove??time)>350){s.acc=stride*.5;s.foot=0;s.markAcc=stride*.25;s.markFoot=0;s.active=false;}
    s.x=a.x;s.y=a.y;s.wet=end.water;s.level=a.level;states.set(a.id,s);continue;}
   if(!s.active){s.acc=stride*.5;s.foot=0;s.markAcc=stride*.25;s.markFoot=0;}s.active=true;s.lastMove=time;
   const dx=a.x-s.x,dy=a.y-s.y,dist=Math.hypot(dx,dy),prior=s.acc;
   // Two actual ground contacts per walking cycle. Footprints follow the
   // alternating foot positions, independently of spaced audio cues.
   const markStride=stride/2,markPrior=s.markAcc??markStride/2;
   if(!reducedMotion&&(trainer||near<105))for(let need=markStride-markPrior;need<=dist+1e-9;need+=markStride){
    const at=clamp(need/dist,0,1),x=s.x+dx*at,y=s.y+dy*at,footIndex=s.markFoot++,fp=footPoint(x,y,a.direction??0,footIndex,trainer?5:3);
    const foot=terrain.sample(fp.x,fp.y-1,a.level);
    const mat=terrain.sample(x,y-1,a.level).material;
    if(mat==='sand')mark(fp.x,fp.y-1,foot,time,trainer,a.direction??0,raining);
    if(mat==='grass'){const aFoot=footPoint(x,y,a.direction??0,footIndex,4);leaf(aFoot.x,aFoot.y,terrain.sample(aFoot.x,aFoot.y-1,a.level),time,trainer);}
   }
   s.markAcc=(markPrior+dist)%markStride;
   // Exact threshold position within actual movement segment, not the nominal movement input.
   if((!s.wet&&end.water)||(s.wet&&!end.water)){const q=!s.wet?end:terrain.sample(s.x,s.y-1,s.level);const x=!s.wet?a.x:s.x,y=(!s.wet?a.y:s.y)-1;if(!reducedMotion){emitGround('splash',x,y,q,time,{transition:true});emitGround('ripple',x,y,q,time,{transition:true});}
    if(sound&&(trainer||near<audioRange)){const gain=trainer?.12:.042*(1-near/audioRange)**2;if(gain>=.003)candidates.push({id:a.id,trainer,material:'water',gain,pan:clamp((x-listener.x)/audioRange,-1,1),pitch:1,distance:near,transition:true});}
   }
   for(let need=stride-prior;need<=dist+1e-9;need+=stride){
    const at=clamp(need/dist,0,1),x=s.x+dx*at,y=s.y+dy*at,fpt=footPoint(x,y,a.direction??0,s.foot++,trainer?5:3),
      ground=terrain.sample(x,y-1,a.level);
    if(!reducedMotion&&ground.water){emitGround('ripple',x,y-1,ground,time);emitGround('splash',x,y-1,ground,time);}
    else if(ground.material==='sand'){/* footprints are emitted at actual alternating contacts above */}
    else if(!reducedMotion&&(ground.footstep==='dirt'||ground.footstep==='snow'))emitGround(ground.footstep==='snow'?'snow':'dust',fpt.x,fpt.y-1,ground,time);
    if(sound&&(trainer||near<audioRange)){const gain=trainer?.125:(.04)*(1-near/audioRange)**2;if(gain>=.003)candidates.push({id:a.id,trainer,material:ground.footstep,gain,pan:clamp((x-listener.x)/audioRange,-1,1),pitch:trainer?1:clamp(1.11-(a.radius??7)*.007,.83,1.13),distance:near});}
   }
   s.acc=(prior+dist)%stride;s.x=a.x;s.y=a.y;s.wet=end.water;s.level=a.level;states.set(a.id,s);
  }
  for(const id of states.keys())if(!seen.has(id))states.delete(id);
  const events=[];if(sound){candidates.sort((a,b)=>Number(b.trainer)-Number(a.trainer)||Number(!!b.transition)-Number(!!a.transition)||b.gain-a.gain||a.id.localeCompare(b.id));for(const c of candidates){
   if(c.trainer&&((c.transition&&time-lastTrainerTransition>=180)||(!c.transition&&time-lastTrainer>=180))){events.push(c);lastTrainer=time;if(c.transition)lastTrainerTransition=time}
   else if(!c.trainer&&time-lastOther>=135){events.push(c);lastOther=time}
  }}
  else{lastTrainer=lastTrainerTransition=lastOther=-Infinity}
  if(!sound){amb={waterGain:0,waterPan:0,rainGain:0};lastAmb=-Infinity}
  else if(time-lastAmb>=200){const q=terrain.shoreline(listener.x,listener.y,listener.level||0);let source={id:'shoreline',gain:q.gain,pan:q.pan};
   for(const e of emitters){if(e.kind!=='water'||e.outsideOnly&&interior)continue;const dist=Math.hypot(listener.x-e.x,listener.y-e.y),gain=e.gain*Math.max(0,1-dist/e.range)**2;
    if(gain>source.gain)source={id:e.id,gain,pan:clamp((e.x-listener.x)/e.range,-.65,.65)};}
   amb={waterGain:source.gain,waterPan:source.pan,waterSource:source.gain>0?source.id:null,rainKind:raining>1?'storm':'rain',rainGain:clamp(raining,0,1)*(terrain.sheltered(listener.level||0,listener.x,listener.y)?.035:.12)};lastAmb=time}
  return {events,particles:[...marks,...leafs,...particles],ambience:{...amb},stats:{rain:rainCount,ground:groundCount,footprints:marks.length,grassSteps:leafs.length,tracked:states.size}};
 }
 return {update,reset};
}
/** Original 1-bit-style environmental pixels (not proprietary sprite reconstruction). */
export function createEnvironmentAtlas(createCanvas,grassSheet=null){
 const sw=18,sh=22,frames=4,kinds=['rain','drop','splash','ripple','dust','snow'],canvas=createCanvas(sw*frames,sh*kinds.length),g=canvas.getContext('2d');
 g.imageSmoothingEnabled=false;
 for(const [row,kind] of kinds.entries())for(let frame=0;frame<frames;frame++){
  const X=frame*sw,Y=row*sh,rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(X+x,Y+y,w,h)};
  if(kind==='rain'){rect(8,5,1,9,'rgba(186,218,236,.75)');rect(7,4,1,3,'rgba(190,224,243,.45)');rect(9,14,1,2,'rgba(220,239,250,.6)');}
  else if(kind==='ripple'){const r=3+frame*2,c='rgba(203,235,246,'+(0.78-frame*.15)+')';rect(9-r,11,r*2,1,c);rect(9-r,14,r*2,1,c);rect(8-r,12,1,2,c);rect(9+r,12,1,2,c);}
  else if(kind==='drop'||kind==='splash'){const r=2+frame,c='rgba(210,238,248,'+(0.88-frame*.17)+')';rect(9-r,11-frame,1,2,c);rect(9+r,11-frame,1,2,c);rect(9,8-frame,1,2,c);rect(7-frame,15,5+frame*2,1,c);}
  else {const col=kind==='snow'?'rgba(245,254,255,.68)':'rgba(191,159,98,.55)';rect(6-frame,14,3,2,col);rect(10+frame,13-frame,2,2,col);rect(8,12-frame,2,2,col);}
 }
 // Original small sole impression at native pixels, fade through 4 frames.
 const stamp=9,footprints=createCanvas(stamp*frames,stamp*8),fg=footprints.getContext('2d');fg.imageSmoothingEnabled=false;
 const sole=[[0,-2],[1,-2],[0,-1],[1,-1],[0,0],[-1,1],[0,1],[1,1],[-1,2],[0,2],[1,2],[0,3]];
 for(let d=0;d<8;d++)for(let f=0;f<frames;f++){
  const angle=-d*Math.PI/4,alpha=[.82,.62,.42,.21][f];
  fg.fillStyle='rgba(181,165,107,'+alpha+')';
  for(const [x,y] of sole){const dx=Math.round(x*Math.cos(angle)-y*Math.sin(angle)),dy=Math.round(x*Math.sin(angle)+y*Math.cos(angle));fg.fillRect(f*stamp+4+dx,d*stamp+4+dy,1,1)}
 }
 return {canvas,sw,sh,frames,kinds,footprints,stamp,grassSheet};
}
export function environmentItems(frame,view,time,texture,terrain=null){
 const {canvas,sw,sh,frames,kinds}=texture,out=[];
 for(const p of frame.particles){if(p.kind==='grass-step'){
   if(!texture.grassSheet)continue;const f=Math.min(2,Math.floor((time-p.born)/(8000/30))),b={image:texture.grassSheet,sx:f*16,sy:0,w:16,h:16,dx:p.x-8,dy:p.y-16};
   if(hits(view,b))out.push({id:p.id,kind:'environment',level:p.level,rank:seqRank,depth:p.depth,seq:0,blits:[b]});continue;
 }if(p.kind==='footprint'){
   const age=clamp((time-p.born)/p.ttl,0,.999),f=Math.floor(age*frames),dir=((Math.round(p.dir)%8)+8)%8,k=texture.stamp;
   const b={image:texture.footprints,sx:f*k,sy:dir*k,w:k,h:k,dx:p.x-4,dy:p.y-4};
   if(hits(view,b))out.push({id:p.id,kind:'environment',level:p.level,rank:2,depth:-Infinity,seq:0,blits:[b]});continue;
  }const a=clamp((time-p.born)/p.ttl,0,.999),rain=p.kind==='rain',f=rain?0:Math.floor(a*frames),row=kinds.indexOf(p.kind);if(row<0)continue;
  const dx=p.x-9+(rain?Math.round((1-a)*-6):0),dy=p.y-15-(rain?Math.round((1-a)*34):0);if(rain&&terrain&&terrain.sheltered(p.level,dx+8,dy+10))continue;const b={image:canvas,sx:f*sw,sy:row*sh,w:sw,h:sh,dx,dy};
  if(hits(view,b))out.push({id:p.id,kind:'environment',level:p.level,rank:seqRank,depth:p.depth,seq:0,blits:[b]});
 }
 return out;
}
