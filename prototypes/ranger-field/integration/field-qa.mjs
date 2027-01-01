// Adapter-driven FIELD acceptance probes; no Duet API assumed.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fixture,state,actor,clone,footClear,mapOf,materialAt,dist,storage,context} from './fixture.mjs';
import {reference} from './reference.mjs';
const aok=(x,msg)=>assert.ok(x,msg),eq=(a,b,msg)=>assert.deepEqual(a,b,msg);
const approx=(a,b,t,msg)=>aok(Math.abs(a-b)<=t,msg+': '+a+' vs '+b);
class Skip extends Error{}
const need=(x,msg)=>{if(!x)throw new Skip(msg);return x;};

export function tests(adapter){
 const f=fixture(),m=mapOf(f);
 const make=(x,y,extra={})=>need(adapter.motion?.create,'motion adapter unavailable')(clone(f),{x,y,...extra});
 const tick=(s,dt,dx,dy)=>{s.tick(dt,{dx,dy});return s.snapshot().actor;};
 const frame=(s,v={width:320,height:240})=>need(adapter.render?.capture,'render adapter unavailable')(clone(f),s,v);
 const sample=(fr,x,y)=>need(fr.ownerAtWorld,'no actual pixel-owner diagnostics (visual probe pending)')(x,y);
 const host=(c=context(),store=storage())=>need(adapter.host?.create,'host adapter unavailable')(clone(f),{context:c},store);
 const event=(h,type,targetId)=>h.intent({type,targetId});
 const guide=h=>h.setLocation({mapId:'qa-field',x:40,y:40});
 const marker=h=>h.setLocation({mapId:'qa-field',x:80,y:56});
 const progress=h=>h.snapshot().quest;
 const ok=r=>aok(r?.ok,JSON.stringify(r));
 const refuse=r=>{eq(r?.ok,false);eq(r.effects??[],[]);eq(r.rewardNotice??null,null);};
 const accepted=h=>{guide(h);ok(event(h,'accept','qa-guide'));marker(h);ok(event(h,'inspect','qa-marker'));guide(h);};
 return [
 ['fixture: dimensions, layer/door IDs and safe arrivals',()=>{
  for(const map of f.maps){
   eq(map.cellSize,16);eq(map.width%16,0);eq(map.height%16,0);
   const ids=map.doors.map(d=>d.id);eq(new Set(ids).size,ids.length);
   for(const d of map.doors){const dest=mapOf(f,d.toMapId);aok(dest,'absent map');aok(footClear(dest,d.arrival,f.footRadius),'unsafe landing');aok(dest.doors.every(x=>dist(d.arrival,x.at)>x.radius),'landing on trigger');}
  }
 }],
 ['motion: normalized diagonal vs cardinal, stable fixed-step chunking',()=>{
  let one=make(16,8),two=make(16,8),chunk=make(16,8);
  const x=tick(one,.5,1,0),d=tick(two,.5,1,1);
  const start={x:16,y:8},dy=dist(start,d),dx=dist(start,x);
  approx(dx,f.speed*.5,1,'configured fixture cardinal speed');approx(dx,dy,1,'diagonal should not gain speed');aok(d.x>16&&d.y>8,'not diagonal');
  for(let i=0;i<30;i++)tick(chunk,1/60,1,0);
  approx(chunk.snapshot().actor.x,x.x,1,'elapsed-time partition affects travel');
 }],
 ['motion: long dt sweep avoids tunneling thin wall',()=>{
  const s=make(112,24),p=tick(s,1.5,1,0);
  aok(p.x<=128-f.footRadius+0.05&&p.x>=112,'crossed or teleported through wall: '+p.x);aok(footClear(m,p,f.footRadius),'foot inside wall');
 }],
 ['motion: diagonal corner does not cut through both solids',()=>{
  let s=make(120,88);for(let i=0;i<30;i++){const p=tick(s,1/60,1,1);aok(p.x<=124.05&&p.y<=92.05,'crossed inner corner: '+JSON.stringify(p));aok(footClear(m,p,f.footRadius),'foot overlaps corner');}
 }],
 ['motion: grass passes; trunk collision independent of canopy',()=>{
  let s=make(40,56);tick(s,.6,1,0);
  eq(s.snapshot().material,'tallGrass');aok(s.snapshot().actor.x>64,'entered blocked grass');tick(s,.6,1,0);aok(s.snapshot().actor.x>112,'cannot leave tall grass');
  s=make(160,68);const hit=tick(s,.8,1,0);aok(hit.x<=172.05&&hit.x>160,'trunk not solid or wrong footprint');aok(footClear(m,hit,f.footRadius));
  s=make(160,40);aok(tick(s,.5,1,0).x>190,'canopy incorrectly acts as solid');
 }],
 ['motion: house wall cannot be traversed',()=>{
  const s=make(224,48),p=tick(s,1,1,0);aok(p.x<=236.05,'crossed building');aok(footClear(m,p,f.footRadius));
 }],
 ['motion: level only changes at staircase; secure descent',()=>{
  let s=make(208,144);const p=tick(s,.7,1,0);aok(p.x<224,'entered plateau through cliff');eq(p.level,0);
  s=make(232,208);const t=tick(s,.7,0,-1);aok(t.y<176,'stair inaccessible');eq(t.level,1);aok(t.zOffset>0,'elevation not separated in snapshot');
  const down=tick(s,.7,0,1);eq(down.level,0);aok(down.y>192,'could not descend');
 }],
 ['motion: shallow allowed, deep requires capability',()=>{
  let s=make(32,180);tick(s,.6,1,0);eq(s.snapshot().material,'shallowWater');aok(s.snapshot().actor.x>64,'shallow blocks');
  s=make(80,180);const p=tick(s,1,1,0);aok(p.x<96,'entered deep water without Dive');
  s=make(80,180,{abilities:['dive']});tick(s,.5,1,0);eq(s.snapshot().material,'deepWater');
 }],
 ['motion: no snap to target; foot safe throughout',()=>{
  const s=make(112,24);need(s.requestPath,'no cursor/path adapter; route-following pending').call(s,200,24);
  let before=s.snapshot().actor;
  for(let i=0;i<60;i++){const p=tick(s,1/60,0,0);aok(dist(before,p)<=f.speed/60+.15,'waypoint teleported: '+dist(before,p));aok(footClear(m,p,f.footRadius),'route inside obstacle');before=p;}
  aok(dist({x:112,y:24},before)>1,'path never moved');
 }],
 ['motion: gated optional door, one transition, safe return without ability',()=>{
  let s=make(352,224);need(s.transition,'no explicit transition operation; native directional doors need separate probe');eq(s.transition('qa-door-in').ok,false);
  s=make(352,224,{abilities:['dive']});ok(s.transition('qa-door-in'));let snap=s.snapshot();eq(snap.mapId,'qa-room');eq(snap.transitions,1);
  aok(footClear(mapOf(f,'qa-room'),snap.actor,f.footRadius));eq(s.transition('qa-door-out').ok,false,'arrival overlaps exit trigger');
  need(s.setAbilities,'no way to simulate ability loss').call(s,[]);tick(s,.2,-1,0);ok(s.transition('qa-door-out'));snap=s.snapshot();
  eq(snap.mapId,'qa-field');eq(snap.transitions,2);aok(footClear(m,snap.actor,f.footRadius));eq(s.transition('qa-door-in').ok,false,'returned into same trigger');eq(s.snapshot().transitions,2);
 }],
 ['render: pure snapshot and fixture; deterministic order for actors at equal depth',()=>{
  const s=state(80,56,{actors:[actor(90,56,{id:'qa-npc-z'}),actor(72,56,{id:'qa-npc-a'})]}),before=clone(s),world=fixture(),worldBefore=clone(world);
  const cap=need(adapter.render?.capture,'render adapter unavailable'),v={width:320,height:240};
  const p=cap(world,s,v);eq(s,before,'render changed snapshot');eq(world,worldBefore,'render mutated world');
  const other={...clone(s),actors:[...s.actors].reverse()},q=cap(world,other,v);
  const ids=fr=>fr.commands.filter(x=>x.kind==='actor').map(x=>x.id);
  eq(new Set(ids(p)),new Set(['qa-player','qa-npc-a','qa-npc-z']));eq(ids(p),ids(q),'unstable depth tie');
 }],
 ['render: integer scale/anchor; clamp camera; no changes to native fractional feet',()=>{
  let s=state(40.5,50.25,{camera:{x:-30,y:-50,zoom:2}}),before=clone(s),v={width:320,height:240},p=frame(s,v);
  eq(p.camera.x,0);eq(p.camera.y,0);eq(p.camera.zoom,2);eq(p.smoothing,false);eq(s,before);
  for(const c of p.commands)aok(Object.values(c.screen).every(Number.isInteger),'fractional screen pixel '+c.id);
  const draw=p.commands.find(x=>x.id==='qa-player'&&x.kind==='actor');eq(draw.anchor,{x:81,y:101},'foot snap or wrong anchor');
  const shadow=p.commands.find(x=>x.id==='shadow:qa-player');eq(shadow.anchor,draw.anchor,'shadow detaches from feet');
  s=state(300,140,{camera:{x:10000,y:10000,zoom:2}});p=frame(s,v);eq(p.camera.x,384-160);eq(p.camera.y,256-120);
 }],
 ['render: elevation projected separately from physical feet',()=>{
  const s=state(260,140,{actor:actor(260,140,{level:1,zOffset:8}),camera:{x:200,y:100,zoom:2}}),before=clone(s),p=frame(s);
  const d=p.commands.find(x=>x.id==='qa-player'&&x.kind==='actor'),sh=p.commands.find(x=>x.id==='shadow:qa-player');
  eq(d.anchor,{x:120,y:64},'incorrect elevated projection');eq(sh.anchor,d.anchor);eq(s,before,'changed physics');
 }],
 ['render pixels: tall grass masks ONLY lower body, not root/collision',()=>{
  const s=state(80,56),p=frame(s);
  eq(sample(p,80,36),'qa-player','torso/head covered');eq(sample(p,80,52),'grass','legs float over foreground');
  eq(s.actor.x,80);eq(s.actor.y,56);
 }],
 ['render pixels: canopy occlusion behind tree and actor visible in front',()=>{
  const back=frame(state(184,50,{camera:{x:120,y:0,zoom:2}})),front=frame(state(184,88,{camera:{x:120,y:0,zoom:2}}));
  eq(sample(back,184,34),'canopy','behind tree should be occluded');eq(sample(front,184,68),'qa-player','in-front actor incorrectly occluded');
 }],
 ['render pixels: shallow water only lower-body coverage',()=>{
  const p=frame(state(72,180,{camera:{x:0,y:120,zoom:2}}));
  eq(sample(p,72,160),'qa-player');eq(sample(p,72,176),'water','water plane not foreground');
 }],
 ['host: offer is not quest progress; proximity/map/type/envelope validated',()=>{
  const h=host();guide(h);ok(event(h,'dialogue','qa-guide'));eq(progress(h).events.length,0);
  refuse(event(h,'inspect','qa-marker'));refuse(h.intent({type:'accept',targetId:'qa-guide',actorId:'other',sequence:77}));
  h.setLocation({mapId:'qa-room',x:40,y:40});refuse(event(h,'accept','qa-guide'));
  h.setLocation({mapId:'qa-field',x:200,y:200});refuse(event(h,'accept','qa-guide'));eq(progress(h).events.length,0);
  guide(h);ok(event(h,'accept','qa-guide'));eq(progress(h).events.length,1);eq(progress(h).status,'active');
 }],
 ['host: no modal fact, movement flushed; stale dialogue callback rejected',()=>{
  const c=context(),h=host(c);h.setInput({dx:1,dy:0});h.modalChange({session:c.session,mode:'fala',dialogueId:'qa-talk'});
  eq(h.snapshot().input,{dx:0,dy:0});h.setInput({dx:1,dy:1});eq(h.snapshot().input,{dx:0,dy:0});
  h.modalChange({session:c.session,mode:'livre',dialogueId:'stale'});eq(h.snapshot().modal?.dialogueId,'qa-talk','stale close dismissed current dialogue');
  h.modalChange({session:'old-context',mode:'livre',dialogueId:'qa-talk'});eq(h.snapshot().modal?.dialogueId,'qa-talk','wrong context closed dialogue');
  h.modalChange({session:c.session,mode:'livre',dialogueId:'qa-talk'});eq(h.snapshot().modal,null);eq(h.snapshot().input,{dx:0,dy:0});eq(progress(h).events.length,0);
 }],
 ['host: reward only after durable grant; write failure and replay silent',()=>{
  const c=context(),st=storage(),h=host(c,st);accepted(h);const before=clone(progress(h));st.fail();
  refuse(event(h,'claim','qa-guide'));eq(progress(h),before,'failed write mutated state');eq(h.snapshot().rewardNotice??null,null);
  st.fail(false);const r=event(h,'claim','qa-guide');ok(r);eq(r.effects.filter(x=>x.type==='rewardGranted').length,1);eq(r.rewardNotice.session,c.session);aok(typeof r.rewardNotice.id==='string');eq(progress(h).ledger.length,1);
  refuse(event(h,'claim','qa-guide'));eq(progress(h).ledger.length,1);
  const reload=host(c,st);eq(progress(reload).ledger.length,1);eq(reload.snapshot().rewardNotice??null,null,'reload replayed notice');
 }],
 ['host: same-session two stale readers only one durable grant/notice (sequential simulation)',()=>{
  const c=context(),st=storage(),a=host(c,st);accepted(a);const b=host(c,st);guide(b);
  const first=event(a,'claim','qa-guide'),second=event(b,'claim','qa-guide');
  eq([first,second].flatMap(x=>x.effects??[]).filter(x=>x.type==='rewardGranted').length,1);
  eq([first,second].filter(x=>x.rewardNotice).length,1);eq(progress(host(c,st)).ledger.length,1);
 }],
 ['host: context switch clears modal/input, protects account; leaving field does not abandon',()=>{
  const A=context(),B=context('qa-account-b','qa-run-b'),st=storage(),h=host(A,st);guide(h);ok(event(h,'accept','qa-guide'));
  h.setLocation({mapId:'qa-room',x:24,y:48});eq(progress(h).status,'active');guide(h);
  h.modalChange({session:A.session,mode:'fala',dialogueId:'qa-old'});h.switchContext(B);eq(h.snapshot().context.session,B.session);
  eq(h.snapshot().modal,null);eq(h.snapshot().input,{dx:0,dy:0});eq(progress(h).status,'available');
  h.modalChange({session:A.session,mode:'fala',dialogueId:'qa-old'});eq(h.snapshot().modal,null,'old callback activated new session');
  h.switchContext(A);eq(progress(h).status,'active');
 }]
 ];
}
async function run(adapter,quiet=false){
 let passed=0,failed=0,skipped=0,failures=[];
 for(const [name,fn] of tests(adapter)){
  try{await fn();passed++;if(!quiet)console.log('PASS '+name);}
  catch(e){if(e instanceof Skip){skipped++;if(!quiet)console.log('SKIP '+name+': '+e.message);}
   else{failed++;failures.push(name);if(!quiet)console.error('FAIL '+name+': '+e.message);}}
 }
 return {passed,failed,skipped,failures};
}
async function selfTest(){
 const cases=[
 ['diagonal faster',a=>{const create=a.motion.create;a.motion.create=(...args)=>{const s=create(...args);return {...s,tick(dt,i){s.tick(i.dx&&i.dy?dt*Math.SQRT2:dt,i);}};};},'motion: normalized diagonal'],
 ['wall tunnel',a=>{const create=a.motion.create;a.motion.create=(f,o)=>{const s=create(f,o);let cheat=false;return {...s,tick(dt,i){if(dt>1&&i.dx>0)cheat=true;s.tick(dt,i);},snapshot(){const r=s.snapshot();if(cheat)r.actor.x=200;return r;}};};},'motion: long dt'],
 ['grass mask missing',a=>{const cap=a.render.capture;a.render.capture=(...args)=>{const p=cap(...args);return {...p,ownerAtWorld(x,y){return p.ownerAtWorld(x,y)==='grass'?'qa-player':p.ownerAtWorld(x,y);}};};},'render pixels: tall'],
 ['front tree mask wrong',a=>{const cap=a.render.capture;a.render.capture=(...args)=>{const p=cap(...args);return {...p,ownerAtWorld(x,y){if(x===184&&y===68)return 'canopy';return p.ownerAtWorld(x,y);}};};},'render pixels: canopy'],
 ['return incorrectly requires Dive',a=>{const create=a.motion.create;a.motion.create=(...args)=>{const s=create(...args);return {...s,transition(id){return id==='qa-door-out'?{ok:false}:s.transition(id);}};};},'motion: gated'],
 ['reward falsely announced on failure',a=>{const create=a.host.create;a.host.create=(...args)=>{const h=create(...args);return {...h,intent(i){const r=h.intent(i);return !r.ok&&i.type==='claim'?{...r,rewardNotice:{id:'fake',session:'fake'}}:r;}};};},'host: reward only'],
 ['camera outside world',a=>{const cap=a.render.capture;a.render.capture=(...args)=>{const p=cap(...args);return {...p,camera:{...p.camera,x:-99}};};},'render: integer']
 ];
 for(const [label,mutate,expected] of cases){
  const a={...reference,motion:{...reference.motion},render:{...reference.render},host:{...reference.host}};
  mutate(a);const r=await run(a,true);aok(r.failures.some(x=>x.startsWith(expected)),'negative fixture escaped: '+label);console.log('DETECTED intentional negative: '+label);
 }
}
export async function main(args=process.argv.slice(2)){
 let ad=reference;
 if(args[0]==='--adapter'){aok(args[1],'provide reviewed adapter');ad=(await import(pathToFileURL(resolve(args[1])).href)).default;aok(ad?.label,'adapter must identify candidate/provenance');}
 else if(args.length&&args[0]!=='--self-test')throw new Error('node field-qa.mjs [--self-test|--adapter ./reviewed.mjs]');
 console.log('CANDIDATE: '+ad.label);
 const r=await run(ad);console.log(JSON.stringify(r));
 if(ad===reference)console.log('SKIP real FIELD-A/B/C: only synthetic reference and QA validation ran.');
 console.log('SKIP browser, touchscreen/joystick, DPR, visual fidelity, performance and private source comparison; actual playtest required.');
 if(args[0]==='--self-test'){await selfTest();console.log('Synthetic negative detection passed.');}
 if(r.failed)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
