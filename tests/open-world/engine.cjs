require('./gamepad.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path'),{performance}=require('perf_hooks');
const base=path.resolve(__dirname,'../..'),source=fs.readFileSync(base+'/tools/tt.js','utf8'),engine=fs.readFileSync(base+'/tools/ranch-v3-engine.js','utf8');
const html=fs.readFileSync(base+'/rancho.html','utf8'),D=JSON.parse(html.match(/id="reserva-dados">(.*?)<\/script>/s)[1]);
assert(source.includes(engine));
const c={};vm.runInNewContext(engine+'\n'+source.slice(source.indexOf('var PERFIS ='),source.indexOf('  var worldGraph=')),c);
const graph=Object.fromEntries(Object.entries(D.cenas).map(([a,v])=>[a,Object.values(v.saidas).map(v=>v[0])]));
assert.equal(Object.keys(graph).length,13);
let t=1e9;const opts={world:graph,now:()=>t,random:()=>0.4};let sim=c.RanchV3(c.PERFIS,opts);
const m={id:'one',a:'campo',nature:'Adamant'},f={id:'friend',a:'jardim',nature:'Jolly'};
let r=sim.state(m);r.curiosity=100;r.energy=100;t=r.nextTrip+1;
assert.equal(sim.route(m,'campo','jardim').join(','),'centro,jardim');
assert.equal(sim.route(m,'campo','neve'),null);
assert.equal(sim.route({...m,a:'neve'},'montanha','neve').join(','),'neve');
assert.equal(sim.route(m,'campo','vulcao'),null);assert.equal(sim.arrive(m,'montanha'),false);
for(let i=0;i<5;i++){sim.encounter(m,f,'alegria','amor');t+=46000;}
const snapshot=sim.snapshot();let noFriends=JSON.parse(JSON.stringify(snapshot));noFriends.bonds={};
let independent=c.RanchV3(c.PERFIS,{...opts,initial:noFriends});
assert.equal(sim.trip(m,false,9,'limpo'),independent.trip(m,false,9,'limpo'));
r.target='jardim';assert.equal(sim.trip(m,false,9,'limpo'),'centro');
assert(sim.arrive(m,'centro',[320,200]));assert.equal(r.home,'campo');assert.equal(r.position.area,'centro');
assert.equal(sim.trip(m,false,9,'limpo'),null);t=r.legReady+1;
assert.equal(sim.trip(m,false,9,'limpo'),'jardim');assert(sim.arrive(m,'jardim'));assert.equal(r.target,null);
assert.equal(sim.trip(m,false,11,'limpo'),null);t=r.legReady+1;
assert.equal(sim.trip(m,false,18,'limpo'),'centro');assert(sim.arrive(m,'centro'));t=r.legReady+1;
assert.equal(sim.trip(m,true,22,'limpo'),'campo');assert(sim.arrive(m,'campo'));assert.equal(r.home,'campo');assert.equal(r.area,'campo');
sim.finishDojo(m,f,4);let copy=c.RanchV3(c.PERFIS,{...opts,initial:sim.snapshot()});let e=copy.state({...m,a:'vale'});
assert.equal(e.home,'vale');assert.equal(e.area,'vale');assert.equal(e.wins,1);assert.equal(e.xp,12);assert.equal(e.target,null);
assert.equal(copy.trip({id:'water',a:'lago',n:1,nature:'Hardy'},false,9),null);
assert.equal(copy.pilot({id:'bird',a:'floresta',v:1}),true);
for(const nature of Object.keys(c.PERFIS)){const n={id:nature,a:'campo',nature};const r=copy.state(n);t+=60e3;copy.tick(n,{activity:'rest',hour:12});assert(r.energy>=78);for(let h of [2,7,12,16,19,23])assert(['idle','walk','rest','sleep','return'].includes(copy.routine(n,h)));}
// Regression: a reserved multi-hop destination must not get dropped when it is already
// at the balancing threshold. The threshold guides new journeys, not committed ones.
{let clock=1e9,world={campo:['centro'],centro:['campo','jardim'],jardim:['centro']};
 let sim=c.RanchV3(c.PERFIS,{world,cap:2,now:()=>clock,random:()=>0.4});
 let traveler={id:'traveler',a:'campo',nature:'Jolly'},r=sim.state(traveler);
 r.target='jardim';r.energy=r.curiosity=100;r.nextTrip=1;
 // Reserve a destination, then a crowd arrives there before the traveler leaves.
 for(let i=0;i<5;i++)sim.state({id:'garden'+i,a:'jardim',nature:'Hardy'});
 assert.equal(sim.trip(traveler,false,9,'limpo'),'centro');
 assert.equal(r.target,'jardim');
 assert(sim.arrive(traveler,'centro'));clock=r.legReady+1;
 // Reload en route and retain the destination despite high density.
 sim=c.RanchV3(c.PERFIS,{world,cap:2,now:()=>clock,random:()=>0.4,initial:sim.snapshot()});
 r=sim.state(traveler);assert.equal(sim.trip(traveler,false,9,'limpo'),'jardim');
 assert(sim.arrive(traveler,'jardim'));assert.equal(r.target,null);assert.equal(r.home,'campo');
 // Night/low energy still override the previous reservation and send it home.
 r.target='centro';r.energy=20;clock=r.legReady+1;
 assert.equal(sim.trip(traveler,true,22,'limpo'),'centro');assert.equal(r.target,'campo');
}
// Companion (phase 4): outside the population count, no trips while following, free entry, normal way home.
{let t2=1e9,s=c.RanchV3(c.PERFIS,{world:graph,now:()=>t2,random:()=>0.4}),k={id:'comp',a:'campo',nature:'Jolly'},w={id:'fish',a:'lago',n:1,nature:'Hardy'};
 let q=s.state(k);s.state(w);const before=s.pop('campo');assert.equal(s.pilot(w),false);assert(s.follow(w));assert(s.accompany(w,'dojo'));assert.equal(s.state(w).area,'dojo');assert.equal(s.trip(w,false,9),null);assert.equal(s.release(w),false);s.sendHome(w);assert.equal(s.state(w).area,'lago');assert(s.follow(w));assert.equal(s.release(w),true);assert(s.follow(k));assert(s.following(k));assert.equal(s.pop('campo'),before-1);
 q.energy=q.curiosity=100;q.nextTrip=1;t2+=1e6;assert.equal(s.trip(k,false,9,'limpo'),null);
 assert(s.accompany(k,'neve'));assert.equal(q.area,'neve');assert.equal(q.home,'campo');assert.equal(s.trip(k,true,22),null);
 let again=c.RanchV3(c.PERFIS,{world:graph,now:()=>t2,initial:s.snapshot()});assert(again.following(k));assert.equal(again.state(k).area,'neve');
 assert(s.release(k));assert(!s.following(k));assert.equal(q.target,'campo');t2+=6000;assert.equal(s.trip(k,false,9,'limpo'),s.route(k,'neve','campo')[0]);
 s.follow(k);assert(s.follow({id:'other',a:'jardim',nature:'Calm'}));assert(!s.following(k));s.sendHome(k);assert.equal(q.area,'campo');
 const a0=q.affinity;let gains=[],last=a0;for(let i=0;i<9;i++){s.play(k);gains.push(q.affinity-last);last=q.affinity;}assert.deepEqual(gains.slice(0,5),[4,3,2,1,1]);assert.equal(s.play(k),'sono');t2+=700000;s.play(k);assert.equal(q.affinity-last>=1,true);
 // Walking together: one point per half minute, only for the companion, never above 100, and nothing leaks to the next one.
 {const o={id:'other',a:'jardim',nature:'Calm'},v=()=>s.state(k).affinity;s.follow(null);let b0=v();for(let i=0;i<4000;i++)s.stroll(k,.016);assert.equal(v(),b0);
  s.follow(k);for(let i=0;i<299;i++)s.stroll(k,.1);assert.equal(v(),b0);s.stroll(k,.1);s.stroll(k,.1);assert.equal(v(),b0+1);for(let i=0;i<601;i++)s.stroll(k,.1);assert.equal(v(),b0+3);
  for(let i=0;i<290;i++)s.stroll(k,.1);s.follow(o);const o0=s.state(o).affinity;for(let i=0;i<290;i++)s.stroll(o,.1);assert.equal(s.state(o).affinity,o0);assert(!s.stroll(k,.1));assert(!s.stroll(o,NaN));
  s.follow(k);q.affinity=100;for(let i=0;i<700;i++)s.stroll(k,.1);assert.equal(v(),100);const sn=JSON.stringify(s.snapshot());assert(!/walked/.test(sn));s.sendHome(k);}}
{ // Team gathering: members are held where they were called, nobody else comes in, and everyone goes home when the trainer leaves.
 let t3=1e9,s=c.RanchV3(c.PERFIS,{...opts,now:()=>t3}),a={id:'ga',a:'vulcao',nature:'Hardy'},b={id:'gb',a:'campo',nature:'Jolly'},n={id:'gn',a:'lago',nature:'Calm',n:1},o={id:'go',a:'campo',nature:'Rash'};
 [a,b,n,o].forEach(m=>s.state(m));s.gather('centro');assert(s.hold(a,'centro'));assert(s.hold(b,'centro'));assert(!s.hold({id:'x',a:'campo',npc:1},'centro'));
 t3+=9e6;assert.equal(s.trip(a,false,12,'limpo'),null);assert.equal(s.state(a).area,'centro');
 const q=s.state(o);q.target='jardim';q.energy=100;q.comfort=100;q.legReady=0;assert.equal(s.trip(o,false,12,'limpo'),null);assert.equal(q.target,'jardim');
 const snap=s.snapshot();assert.equal(snap.residents.ga.area,'vulcao');assert.equal(snap.residents.gb.position,null);
 s.follow(b);s.disperse();assert.equal(s.state(a).area,'vulcao');assert.equal(s.state(b).area,'centro');s.release(b);
 q.legReady=0;assert.equal(s.trip(o,false,12,'limpo'),'centro');
 s.gather('lago');assert(s.hold(n,'lago'));s.disperse();assert.equal(s.state(n).area,'lago');}
for(const count of [30,100,300,500]){
 let sim=c.RanchV3(c.PERFIS,opts),homes=Object.keys(graph),arr=Array.from({length:count},(_,i)=>({id:'m'+i,a:homes[i%homes.length],nature:Object.keys(c.PERFIS)[i%25]}));
 arr.forEach(m=>sim.state(m));let start=performance.now(),moves=0;
 for(let j=0;j<120;j++){t+=30000;let h=(6+j/6)%24;arr.forEach(m=>{let r=sim.state(m);sim.tick(m,{activity:sim.routine(m,h),hour:h});let n=sim.trip(m,h>=21,h);if(n){assert(graph[r.area].includes(n));assert(sim.arrive(m,n));moves++;}assert.equal(r.home,m.a);});}
 assert.equal(Object.keys(sim.snapshot().residents).length,count);console.log(count,'residents, 120 ticks,',moves,'legs,',Math.round(performance.now()-start),'ms');
}
// RIVAL-01: real engine, evidence/cooldown, older rivalries and provenance lifecycle.
{const A={id:'prankster',nature:'Naughty',pe:'ar',a:'campo'},B={id:'reserved',nature:'Quiet',pe:'tr',a:'campo'},context={field:true,area:'campo'};let t=1e9;
 const options={world:graph,now:()=>t,random:()=>.3};let sim=c.RanchV3(c.PERFIS,options),scores=[];
 for(let i=0;i<6;i++){sim.encounter(A,B,'alegria','raiva',context);scores.push(sim.bond(A,B).value);t+=120000;}
 assert.deepEqual(scores,[-6,-12,-15,-21,-27,-33]);let b=sim.bond(A,B);assert.equal(b.fieldConflicts,6);assert.equal(b.naturalRival,true);assert.equal(b.naturalAt,b.last);
 sim=c.RanchV3(c.PERFIS,{...options,initial:sim.snapshot()});b=sim.bond(B,A);assert.equal(b.naturalRival,true);assert.equal(b.fieldConflicts,6);
 sim.encounter(A,B,'alegria','musica',context);b=sim.bond(A,B);assert.equal(b.value,-27);assert.equal(b.naturalRival,false);assert.equal(b.naturalAt,b.last);assert.equal(b.fieldConflicts,4);
 t+=50000;sim.training(A,B,2,false);assert(sim.bond(A,B).value<=-30);assert.equal(sim.bond(A,B).naturalRival,false);
 sim=c.RanchV3(c.PERFIS,options);for(let i=0;i<20;i++){sim.encounter(A,B,'alegria','raiva',{field:false,area:'campo'});t+=120000;}
 assert.equal(sim.bond(A,B).value,-15);assert.equal(sim.bond(A,B).fieldAt,undefined);assert.equal(sim.bond(A,B).naturalRival,undefined);
 sim=c.RanchV3(c.PERFIS,options);sim.encounter(A,B,'alegria','raiva',context);t+=45000;sim.encounter(A,B,'alegria','raiva',context);assert.equal(sim.bond(A,B).fieldConflicts,1);t+=120000;sim.encounter(A,B,'alegria','raiva',context);assert.equal(sim.bond(A,B).fieldConflicts,2);
 sim=c.RanchV3(c.PERFIS,options);for(let i=0;i<8;i++){sim.training(A,B,2,false);t+=4000;}assert.equal(sim.bond(A,B).value,-32);assert.equal(sim.bond(A,B).naturalRival,undefined);
 let old=sim.snapshot();sim=c.RanchV3(c.PERFIS,{...options,initial:old});assert.equal(sim.bond(A,B).value,-32);assert.equal(sim.bond(A,B).naturalRival,undefined);
}
console.log('OK: 13 habitats, reciprocal legs, multi-hop, no friendship routing, residence migration, 25 Natures, water restrictions, Dojo history, natural rivalry provenance and uncapped population.');
