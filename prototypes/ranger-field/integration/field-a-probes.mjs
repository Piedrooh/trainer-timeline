import assert from 'node:assert/strict';
import {fixture,state,clone,actor,mapOf} from './fixture.mjs';
import {draw,renderMap,syntheticAtlas} from './field-a-adapter.mjs';
import {native} from './field-b-adapter.mjs';
import {DIRECTIONS,chooseZoom,createCamera,followCamera,viewSize,quantizeCamera,buildDrawList,waterAt} from '../render/index.js';
import {DIRECTIONS as BDIR} from '../motion/index.js';
const f=fixture(),v={width:320,height:240},red=[230,60,70,255],legs=[240,210,20,255],water=[30,100,220,255];
const item=(r,id='qa-player')=>r.output.list.find(x=>x.id===id);
const probes=[
['A/B direction enum identical',()=>assert.deepEqual(DIRECTIONS,BDIR.map(x=>x.name))],
['camera follows actor focus and clamps viewport; input immutable',()=>{
 const map=renderMap(mapOf(f)),snap=actor(40.5,50.25),before=clone(snap),cam=createCamera({zoom:2});
 const a=followCamera(cam,{...snap,moving:false},1/60,viewSize(320,240,2),map);
 assert.equal(a.x,0);assert.equal(a.y,0);assert.equal(cam.started,false);assert.deepEqual(snap,before);
 const b=followCamera(a,{x:9999,y:9999,direction:2,moving:true},1/60,viewSize(320,240,2),map);assert.equal(b.x,224);assert.equal(b.y,136);
 for(const [w,h] of [[390,780],[844,390],[1280,720],[1536,730]]){
  const zoom=chooseZoom(w,h,map);assert.ok(Number.isInteger(zoom));const view=viewSize(w,h,zoom);assert.ok(view.w<=map.width&&view.h<=map.height);
 }
}],
['actual drawList quantization; fraction intact, no smoothing, software pixels match',()=>{
 const s=state(40.5,50.25,{camera:{x:0,y:0,zoom:2}}),before=clone(s),r=draw(f,s,v);
 const i=item(r);assert.deepEqual(i.foot,{x:41,y:50});assert.deepEqual(s,before);
 assert.equal(r.canvas.getContext().imageSmoothingEnabled,false);
 assert.deepEqual(r.px(41,36),red);assert.deepEqual(r.px(41,48),legs);
 for(const b of r.commands)assert.ok(Object.values(b.screen).every(Number.isInteger));
 const frac=draw(f,{...s,camera:{x:.5,y:.5,zoom:2}},v);assert.deepEqual(frac.output.sub,{x:1,y:1});
}],
['depth order stable despite actor list permutation; actual output pixels match',()=>{
 const s=state(80,56,{actors:[actor(81,56,{id:'npc-z'}),actor(79,56,{id:'npc-a'})]}),before=clone(s);
 const a=draw(f,s,v),b=draw(f,{...s,actors:[...s.actors].reverse()},v);
 assert.deepEqual(a.output.list.map(x=>x.id),b.output.list.map(x=>x.id));assert.deepEqual(a.canvas.data,b.canvas.data);assert.deepEqual(s,before);
}],
['shallow water clips source boot pixels and sinks remaining body, actual software raster',()=>{
 const dry=draw(f,state(72,120,{camera:{x:0,y:80,zoom:2}}),v),wet=draw(f,state(72,180,{camera:{x:0,y:120,zoom:2}}),v);
 assert.equal(item(dry).cut,0);assert.equal(item(wet).cut,4);assert.equal(item(wet).body.h,20);
 assert.deepEqual(dry.px(72,118),legs);assert.deepEqual(wet.px(72,178),red);assert.deepEqual(wet.px(72,180),water);
}],
['actual B dry/walk snapshots -> A renderer, no duplicate trainer, camera focus conversion',()=>{
 const b=native(f,{x:16,y:12},{companion:{id:'qa-companion'}});
 for(let k=0;k<40;k++){b.tick(1/60,{dx:1,dy:0});const s=b.snapshotView(),before=clone(s),r=draw(f,s,v,{focus:true,bHeight:true});
  assert.deepEqual(s,before);assert.equal(r.output.list.filter(x=>x.kind==='actor'&&x.id===s.actor.id).length,1);assert.equal(r.output.list.filter(x=>x.kind==='actor'&&x.id==='qa-companion').length,1);
  assert.equal(item(r).z,0);assert.equal(item(r).moving,true);assert.equal(r.cam.zoom,2);
 }
}],
['actual B stairs -> render depth continuous and no double height lift',()=>{
 const b=native(f,{x:232,y:204});let prev=-Infinity,up=0;
 for(let k=0;k<55;k++){b.tick(1/60,{dx:0,dy:-1});const s=b.snapshotView(),r=draw(f,s,v,{focus:true,bHeight:true}),it=item(r);
  assert.equal(it.z,0,'double lift at '+JSON.stringify(s.actor));assert.equal(it.foot.y,Math.round(s.actor.y));
  if(s.actor.level===1)up++;
  if(prev!==-Infinity)assert.ok(Math.abs(it.depth-prev)<=3,'depth jump '+prev+' -> '+it.depth);
  prev=it.depth;
 }
 assert.ok(up>0);assert.equal(b.snapshotView().actor.level,1);
}],
['actual B swim -> A fallback idle and deep source clipping (fallback is limitation)',()=>{
 const b=native(f,{x:80,y:180,abilities:['dive']});for(let i=0;i<45;i++)b.tick(1/60,{dx:1,dy:0});const s=b.snapshotView(),r=draw(f,s,v,{focus:true,bHeight:true}),it=item(r);
 assert.equal(s.actor.animation,'swim');assert.equal(s.material,'deepWater');assert.equal(it.moving,false);assert.ok(it.cut>4);assert.equal(it.wet,true);
}],
['explicit phase affects sprite frame, no phase in actual motion snapshot',()=>{
 const a=state(40,50,{actor:actor(40,50,{animation:{name:'walk',phase:0}})}),c=clone(a);c.actor.animation.phase=.75;
 const one=draw(f,a,v),two=draw(f,c,v);assert.notEqual(item(one).body.sx,item(two).body.sx);
 const b=native(f,{x:16,y:12});b.tick(1/60,{dx:1,dy:0});assert.equal(typeof b.snapshotView().actor.animation,'string');
}],
['physical plateau north entry forbidden by actual B, renderer only displays its snapshot',()=>{
 const b=native(f,{x:232,y:96});for(let k=0;k<60;k++)b.tick(1/60,{dx:0,dy:1});const s=b.snapshotView(),r=draw(f,s,v,{focus:true,bHeight:true});
 assert.equal(s.actor.level,0);assert.equal(s.actor.zOffset,0);assert.ok(s.actor.y<=108.05);assert.equal(item(r).z,0);
 // Overlapping render projections are separate from physical map positions: A never grants a level change.
 const impossible={...clone(s),actor:{...s.actor,x:232,y:140,level:0,zOffset:0}};const q=draw(f,impossible,v,{focus:true,bHeight:true});
 assert.equal(impossible.actor.level,0);assert.equal(item(q).z,0);
 // This state is intentionally impossible on B's fixture; appearance is not evidence of walkability.
 assert.ok(q.output.list.findIndex(i=>i.id==='plateau')<q.output.list.findIndex(i=>i.id==='qa-player'));
}],
['actual B door swap requires render remount using matching geometry',()=>{
 const b=native(f,{x:328,y:224,abilities:['dive']});for(let k=0;k<20;k++)b.tick(1/60,{dx:1,dy:0});const s=b.snapshotView();
 assert.equal(s.mapId,'qa-room');const r=draw(f,s,{width:160,height:160},{focus:true,bHeight:true});
 assert.equal(r.map.width,s.width);assert.equal(r.map.height,s.height);assert.equal(item(r).id,s.actor.id);
}]
];
let pass=0,fail=0;for(const [name,fn] of probes){try{fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.error('FAIL '+name+': '+e.message);}}console.log(JSON.stringify({pass,fail}));if(fail)process.exitCode=1;
