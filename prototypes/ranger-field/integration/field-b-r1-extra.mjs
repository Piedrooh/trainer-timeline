import assert from 'node:assert/strict';
import {createField,STEP} from '../motion/index.js';
import {campo,casa,plain} from '../motion/tests/helpers.js';
const walk=(f,n,dx,dy)=>{let e=[];for(let i=0;i<n;i++)e.push(...f.tick(STEP,{dx,dy}).events);return e;};
const make=(m,x,y,opts={})=>createField({maps:[m],start:{mapId:m.id,x,y},companion:null,...opts});
const river=()=>plain(10,5,{id:'river',materials:{rows:Array(5).fill('ccccffcccc'),legend:{c:'ground',f:'deepWater'}},safePoints:[{x:24,y:40}]});
const probes=[
['ordinary opposite margin begins safely; restored margin routes to declared safe point and revokes',()=>{
 const m=river();const fresh=make(m,136,40);assert.deepEqual(fresh.status().returnPermit,[]);assert.equal(fresh.moveTo({x:24,y:40}).complete,false);
 const restored=make(m,136,40,{start:{mapId:'river',x:136,y:40,restored:true}});
 assert.deepEqual(restored.status().returnPermit,['cross-deep-water']);assert.deepEqual(restored.status().abilities,[]);
 assert.ok(restored.status().returnPath.length>0);assert.equal(restored.moveTo({x:24,y:40}).complete,true);walk(restored,400,0,0);
 assert.ok(Math.abs(restored.snapshotView().actor.x-24)<.001);assert.deepEqual(restored.status().returnPermit,[]);
 assert.equal(restored.moveTo({x:136,y:40}).complete,false);
}],
['restore invalid unknown door ID rejected; return identity only trusted host can supply',()=>{
 const a=campo(),b=casa();a.doors[0].requiresAbility='key';b.doors[0].requiresAbility='key';
 assert.throws(()=>createField({maps:[a,b],start:{mapId:b.id,x:72,y:104,returnDoorId:'porta-casa'},companion:null}),e=>e.code==='bad-start');
 const f=createField({maps:[a,b],start:{mapId:b.id,x:72,y:104,returnDoorId:'porta-saida'},companion:null});assert.deepEqual(f.status().returnPermit,['key']);
 walk(f,60,0,1);assert.equal(f.snapshotView().mapId,a.id);assert.deepEqual(f.status().returnPermit,[]);walk(f,20,0,0);walk(f,60,0,-1);assert.equal(f.snapshotView().mapId,a.id);
}],
['quest callback cannot mutate blocker, including deletion (reentrant)',()=>{
 const a=campo(),b=casa();a.doors[0].requiresSteps=['test-step'];let f,seen=[];
 f=createField({maps:[a,b],start:{mapId:a.id,x:56,y:70},companion:null,canPassQuestGate(){seen.push(f.setBlocker('wall',{x:180,y:20,w:8,h:8}),f.setBlocker('wall',null));return false;}});
 assert.equal(f.setBlocker('wall',{x:180,y:20,w:8,h:8}).ok,true);walk(f,5,0,-1);
 assert.deepEqual(seen.map(x=>x.reason),['busy','busy'],JSON.stringify(seen));
 assert.equal(f.setBlocker('wall',null).ok,true);
}],
['invalid dt cannot cancel route; extreme finite dt capped; malformed target preserves route',()=>{
 const m=river(),f=make(m,24,24);assert.ok(f.moveTo({x:24,y:56}).ok);const old=f.status().route;
 assert.equal(f.tick(NaN,{dx:1,dy:0}).ignored,true);assert.deepEqual(f.status().route,old);assert.equal(f.moveTo({x:NaN,y:20}).ok,false);assert.deepEqual(f.status().route,old);
 const r=f.tick(Number.MAX_VALUE,{dx:0,dy:1});assert.equal(r.steps,15);assert.ok(Number.isFinite(r.droppedTime));assert.equal(f.tick(STEP,{dx:0,dy:1}).steps,1);
}],
['rejected async gate callback must fail closed without unhandled rejection',async()=>{
 const a=campo(),b=casa();a.doors[0].requiresSteps=['test-step'];const seen=[];const on=e=>seen.push(e.message);process.on('unhandledRejection',on);
 try{const f=createField({maps:[a,b],start:{mapId:a.id,x:56,y:70},companion:null,canPassQuestGate:()=>Promise.reject(new Error('host rejected'))});walk(f,5,0,-1);await new Promise(r=>setImmediate(r));assert.equal(f.snapshotView().mapId,a.id);assert.deepEqual(seen,[]);}finally{process.off('unhandledRejection',on);}
}],
['safePoint declared in solid must fail closed (map authoring validation)',()=>{
 const m=river();m.collision.rows[2]='.#........';assert.throws(()=>make(m,136,40,{start:{mapId:'river',x:136,y:40,restored:true}}),e=>['bad-safe-point','bad-world'].includes(e.code));
}]
];let pass=0,fail=0;for(const [name,fn] of probes){try{await fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.error('FAIL '+name+': '+e.message);}}console.log(JSON.stringify({pass,fail}));if(fail)process.exitCode=1;
