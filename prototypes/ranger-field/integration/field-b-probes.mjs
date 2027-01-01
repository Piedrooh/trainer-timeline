// Independent native FIELD-B probes; original FIELD-03 test remains unchanged.
import assert from 'node:assert/strict';
import {fixture,footClear,mapOf,dist} from './fixture.mjs';
import {native} from './field-b-adapter.mjs';
const f=fixture(),m=mapOf(f),step=1/60;
const make=(x,y,extra={},config={})=>native(f,{x,y,...extra},config);
const view=s=>s.snapshotView(),pos=s=>view(s).actor;
const near=(a,b,d=.05)=>assert.ok(Math.abs(a-b)<=d,a+' != '+b);
function walk(s,n,dx,dy){const ev=[];for(let i=0;i<n;i++)ev.push(...s.tick(step,{dx,dy}).events);return ev;}
const tests=[
['native cap and 8-direction equal speed',()=>{
 const a=make(16,8),b=make(16,8),c=make(16,8);
 const r=a.tick(.5,{dx:1,dy:0});assert.equal(r.steps,15);near(r.droppedTime,.25);
 b.tick(.25,{dx:1,dy:1});walk(c,15,1,0);
 near(dist({x:16,y:8},pos(a)),18);near(dist({x:16,y:8},pos(b)),18);near(pos(c).x,pos(a).x);assert.equal(pos(b).direction,1);
}],
['wall at high speed; exact contact',()=>{
 const s=make(112,24,{}, {player:{id:'qa-player',speed:4000,footprint:{left:4,right:4,up:4,down:4}}});
 const r=s.tick(1.5,{dx:1,dy:0});assert.equal(r.steps,15);near(pos(s).x,124);assert.ok(footClear(m,pos(s)));
}],
['corner no seam and no teleport',()=>{
 const s=make(120,88);for(let i=0;i<60;i++){walk(s,1,1,1);assert.ok(footClear(m,pos(s)));assert.ok(pos(s).x<=124.05&&pos(s).y<=92.05);}
}],
['grass passable; trunk solid; canopy independent',()=>{
 let s=make(40,56);walk(s,36,1,0);assert.equal(view(s).material,'tallGrass');walk(s,60,1,0);assert.ok(pos(s).x>112); 
 s=make(160,68);walk(s,30,1,0);near(pos(s).x,172);assert.ok(footClear(m,pos(s)));
 s=make(160,40);walk(s,30,1,0);assert.ok(pos(s).x>190);
}],
['house solid',()=>{const s=make(224,48);walk(s,60,1,0);near(pos(s).x,236);assert.ok(footClear(m,pos(s)));}],
['cliff closed; continuous stair ascent/descent',()=>{
 let s=make(208,144);walk(s,42,1,0);near(pos(s).x,220);assert.equal(pos(s).level,0);
 s=make(232,208);walk(s,42,0,-1);assert.ok(pos(s).y<176);assert.equal(pos(s).level,1);assert.ok(pos(s).zOffset>0);
 walk(s,42,0,1);assert.equal(pos(s).level,0);assert.ok(pos(s).y>192);
}],
['shallow water allowed',()=>{const s=make(32,180);walk(s,36,1,0);assert.equal(view(s).material,'shallowWater');assert.ok(pos(s).x>64);}],
['optional gate: dry initial start gets no return permit',()=>{
 const s=make(328,224);assert.deepEqual(s.status().abilities,[]);assert.deepEqual(s.status().returnPermit,[]);
}],
['optional gate: no capability cannot enter deep water',()=>{
 const s=make(80,180);walk(s,60,1,0);assert.ok(pos(s).x<96,'entered deep water at '+pos(s).x+' material '+view(s).material+' permit '+s.status().returnPermit);
}],
['optional gate: no capability cannot enter room',()=>{
 const s=make(328,224);const e=walk(s,30,1,0);assert.equal(view(s).mapId,'qa-field',JSON.stringify(e));assert.ok(e.some(x=>x.type==='door-refused'));
}],
['known Dive enters deep water; losing ability permits escape without teleport',()=>{
 const s=make(80,180,{abilities:['dive']});walk(s,45,1,0);assert.equal(view(s).material,'deepWater');const before=pos(s);
 s.setAbilities([]);assert.deepEqual(pos(s),before);walk(s,60,-1,0);assert.equal(view(s).material,'shallowWater');assert.deepEqual(s.status().abilities,[]);
 // After reaching dry/walkable shore retain no global gate entitlement.
 assert.deepEqual(s.status().returnPermit,[]);
}],
['natural door sequence, retained input cannot bounce, return without Dive',()=>{
 const s=make(328,224,{abilities:['dive']});const e=walk(s,20,1,0);assert.equal(view(s).mapId,'qa-room');assert.equal(e.filter(x=>x.type==='map-changed').length,1);
 // Release input during cooldown; wait then step left into the actual return trigger.
 s.setAbilities([]);walk(s,20,0,0);const back=walk(s,30,-1,0);assert.equal(view(s).mapId,'qa-field');assert.equal(back.filter(x=>x.type==='map-changed').length,1);
 assert.ok(footClear(m,pos(s)));assert.equal(back.find(x=>x.type==='map-changed').sequence,2);
}],
['native path safe, bounded each tick',()=>{
 const s=make(112,24);assert.ok(s.moveTo({x:200,y:24}).ok);
 let prev=pos(s);for(let i=0;i<120;i++){walk(s,1,0,0);const p=pos(s);assert.ok(dist(prev,p)<=1.35);assert.ok(footClear(m,p));prev=p;}
 assert.ok(dist({x:112,y:24},prev)>1);
}],
['snapshot actor and camera focus, fraction preserved',()=>{
 const s=make(40.5,10.25);const v=view(s);assert.equal(v.actor.x,40.5);assert.equal(v.actor.y,10.25);assert.deepEqual(v.actors,[]);assert.deepEqual(v.camera,{x:40.5,y:10.25,zoom:1});
}]
];
let pass=0,fail=0;for(const [name,fn] of tests){try{fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.error('FAIL '+name+': '+e.message);}}console.log(JSON.stringify({pass,fail}));if(fail)process.exitCode=1;
