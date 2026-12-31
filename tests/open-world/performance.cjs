/* Deterministic regression and a population stress benchmark, synthetic residents only.
 * The SHA256 goldens record the original 558fea3784fab9e54f8c1268527f7bb0f687b616
 * engine's exact ordered journey trace and persisted snapshot (also verified unchanged against
 * PR-002 d14a67bc3b24d5c599fafc6d4f9cd09d6ceafa1f before integrating). The active-roster
 * reference is from PR-002 itself. Preserved for --baseline historical verification.
 * Navigation PR-008 intentionally changes journeys. The live regression compares
 * the SAME new motor with the original slow cardinality scan, so occupancy, RNG,
 * trace and saves must still be exactly equivalent. No FPS claim is made.
 */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict'),{performance}=require('perf_hooks');
const base=path.resolve(__dirname,'../..'),src=fs.readFileSync(path.join(base,'tools/tt.js'),'utf8');
const engine=fs.readFileSync(path.join(base,'tools/ranch-v3-engine.js'),'utf8');
assert(src.includes(engine),'runtime must embed the tested source');
const html=fs.readFileSync(path.join(base,'rancho.html'),'utf8'),data=JSON.parse(html.match(/id="reserva-dados">(.*?)<\/script>/s)[1]);
const profiles=new Function(src.slice(src.indexOf('var PERFIS ='),src.indexOf('  var worldGraph='))+';return PERFIS;')();
const graph=Object.fromEntries(Object.entries(data.cenas).map(([a,v])=>[a,Object.values(v.saidas).map(v=>v[0])]));
const homes=Object.keys(graph),natures=Object.keys(profiles),make=new Function(engine+';return RanchV3')();
assert.equal(homes.length,13);assert.equal(natures.length,25);

function run(build,n,dense){
  let t=1e9,seed=91823,rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  const sim=build(profiles,{world:graph,now:()=>t,random:rnd});
  const mons=Array.from({length:n},(_,i)=>({id:'m'+i,a:dense?'centro':homes[i%homes.length],nature:natures[i%25]}));
  mons.forEach(m=>sim.state(m));
  let moves=0,start=performance.now(),trace=crypto.createHash('sha256');
  for(let j=0;j<120;j++){
    t+=30000;let h=(6+j/6)%24;
    for(const m of mons){
      let r=sim.state(m);sim.tick(m,{activity:sim.routine(m,h),hour:h});
      let next=sim.trip(m,h>=21,h);if(next){assert(sim.arrive(m,next));moves++;trace.update(String(j)+'|'+m.id+'|'+next+'\n');}
      assert.equal(r.home,m.a);
    }
  }
  const snapshot=sim.snapshot();assert.equal(Object.keys(snapshot.residents).length,n);
  return {ms:performance.now()-start,moves,trace:trace.digest('hex'),snapshot:crypto.createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')};
}

const goldens=[
  [false,100,178,'93ea9f6775c193635c51c36656c12247a0b42e7f8ee40cfd8f88ab3eb3124376','a8d50da647e9004540e1a54617a8670121cf660e3a285ef4249488d159b537f5'],
  [false,300,374,'970926c3f01e0cbc2dbf711d2dd1ba9c46e2ceee13794b457069bb0f4dba560f','817b9e4e170dcac943a9e980730107e953d9068f1a102e729f47adf40de7c19c'],
  [false,500,668,'600a05e983cefb650c630f73d2aa6babe004da61e9ec6c608b951b473ec38852','7a6accb92faa955a3f9a214dc35c0e7d7963dbc55eb62cdb026f3f2f396e1312'],
  [true,100,2748,'5b632d8ce8428b39ce7f6fa4d475d5abd6aa0a8a52ce5130dd8653aba5f538f0','981a19a33359b7b28a3cbe68870817e7396eeba81375e3970a340e856180a0cf'],
  [true,300,7070,'b66c875e0e4529e0759e17cf012537576e04c74185371441aac9f8fa32bc1443','d604c2f0d0734a7d25ab02059b051c96d015c784543df88c836a5597843b9ee4'],
  [true,500,11818,'4f0dc94e352e294bc47767ef6c291be85ef6b3c1479273a19d365440a6be6308','b5c28d85fdcff4ae5f075eee9e980e3d1cc9580eea8903467db428b46356d643']
];
const i=process.argv.indexOf('--baseline'),historical=i<0?null:new Function(fs.readFileSync(process.argv[i+1],'utf8')+';return RanchV3')();
// Replace only the O(1) cardinality limit with its old logically equivalent scan.
// This keeps every new navigation rule, threshold and random draw in the reference.
const marker="function limit(){var open=Object.keys(edges).filter(function(a){return closed.indexOf(a)<0;}).length||1;return Math.max(cap,Math.ceil(activeCount/open)+1);}";
const slowMarker="function limit(){var n=0;for(var id in data.residents)if(active(id))n++;var open=Object.keys(edges).filter(function(a){return closed.indexOf(a)<0;}).length||1;return Math.max(cap,Math.ceil(n/open)+1);}";
assert.equal(engine.split(marker).length,2,'reference substitution must match exactly one limit()');
const slow=new Function(engine.replace(marker,slowMarker)+';return RanchV3')();
for(const [dense,n,moves,trace,snapshot] of goldens){
  if(historical){const r=run(historical,n,dense);assert.deepEqual([r.moves,r.trace,r.snapshot],[moves,trace,snapshot]);}
  const reference=run(slow,n,dense),r=run(make,n,dense);
  assert.deepEqual([r.moves,r.trace,r.snapshot],[reference.moves,reference.trace,reference.snapshot]);
  console.log(dense?'dense':'distributed',n,'residents,',r.moves,'legs,',Math.round(r.ms),'ms, slow reference',Math.round(reference.ms),'ms');
}
// Cardinality must reset on every load, count accepted IDs only, and not increment on
// repeated state() calls or permanent habitat migration.
{
  const sim=make(profiles,{world:{campo:['centro'],centro:['campo']},cap:1,now:()=>1e9,random:()=>.4});
  const mons=Array.from({length:5},(_,i)=>({id:'check'+i,a:'campo',nature:'Hardy'}));
  mons.forEach(m=>sim.state(m));assert(sim.crowded(mons[0]));
  const snap=sim.snapshot();for(let i=0;i<10;i++)sim.state(mons[0]);assert(sim.crowded(mons[0]));
  sim.load({version:3,residents:{[mons[0].id]:snap.residents[mons[0].id]}});
  assert(!sim.crowded(mons[0]));mons.slice(1).forEach(m=>sim.state(m));assert(sim.crowded(mons[0]));
  sim.load({...snap,residents:{...snap.residents,constructor:snap.residents[mons[0].id],invalid:null}});
  assert.equal(Object.keys(sim.snapshot().residents).length,5);assert(sim.crowded(mons[0]));
  sim.state({...mons[1],a:'centro'});assert.equal(Object.keys(sim.snapshot().residents).length,5);
  sim.load(snap);assert(sim.crowded(mons[0]));
  sim.load(null);assert(!sim.crowded(mons[0]));
}
console.log('OK: exact ordered journey traces and save snapshots, 100–500 synthetic residents, both distributed and densely concentrated, no population cap.');

// Account/roster switching and inactive history: trace each movement, each map's
// occupancy, sampled crowding decisions and the exact snapshot at each step.
function runActiveRoster(build){
  let t=1e9,seed=76521,rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  const sim=build(profiles,{world:graph,cap:2,now:()=>t,random:rnd});
  const A=Array.from({length:180},(_,i)=>({id:'A'+i,a:i%4?'centro':homes[i%homes.length],nature:natures[i%25]}));
  const B=Array.from({length:24},(_,i)=>({id:'B'+i,a:homes[i%homes.length],nature:natures[i%25]}));
  let active,saveA,moves=0,trace=crypto.createHash('sha256');
  function choose(list,raw=list){active=list;sim.setRoster(raw);}
  choose(A.slice(0,100));A.slice(0,179).forEach(m=>sim.state(m));sim.state(A[100]).xp=42;
  assert.equal(Object.keys(sim.snapshot().residents).length,179);
  const start=performance.now();
  for(let j=0;j<120;j++){
    t+=30000;let h=(6+j/6)%24;
    switch(j){
      case 15: choose(A.filter((_,i)=>i%4===0).concat(A[179]));break;
      case 30: choose(A);assert.equal(sim.state(A[100]).xp,42);break;
      case 40: assert(sim.follow(A[1]));assert(sim.accompany(A[1],'neve'));break;
      case 45: sim.release(A[1]);sim.sendHome(A[1]);saveA=sim.snapshot();sim.load(null);choose(B);break;
      case 60: assert.equal(Object.keys(sim.snapshot().residents).length,B.length);sim.load(saveA);assert.equal(sim.pop('centro'),0);choose(A.slice(0,80));assert.equal(sim.state(A[100]).xp,42);break;
      case 75: choose([]);break;
      case 76: active=A;sim.setRoster(null);break;
      case 90: choose(A.filter((_,i)=>i%3===0),A.filter((_,i)=>i%3===0).concat(A[0],{id:'constructor',a:'centro'},{id:'npc',npc:true,a:'centro'},null));break;
      case 101: choose(A);break;
    }
    for(const m of active){
      const r=sim.state(m);sim.tick(m,{activity:sim.routine(m,h),hour:h});
      const next=sim.trip(m,h>=21,h);if(next){assert(sim.arrive(m,next));moves++;trace.update(j+'|'+m.id+'|'+next+'\n');}
      assert.equal(r.home,m.a);
    }
    if(j===75)for(const a of homes)assert.equal(sim.pop(a),0);
    trace.update(JSON.stringify([homes.map(a=>sim.pop(a)),active.slice(0,5).map(m=>sim.crowded(m)),sim.snapshot()]));
  }
  const snap=sim.snapshot();assert.equal(Object.keys(snap.residents).length,A.length);assert.equal(snap.residents[A[100].id].xp,42);
  return {ms:performance.now()-start,moves,trace:trace.digest('hex'),snapshot:crypto.createHash('sha256').update(JSON.stringify(snap)).digest('hex')};
}
const rosterGolden=[1847,'6310711f995511e5ab15f4d7b68daae1da05f9e5ae680bd3f58fe15759ccb73c','ebdfa3ecea9f1b7d02cf12dabd55ebd33d63db4ba19b8bfdc2ee2dfa558a96a8'];
if(historical){const r=runActiveRoster(historical);assert.deepEqual([r.moves,r.trace,r.snapshot],rosterGolden);console.log('OK: historical pre-navigation goldens unchanged');}
const activeGolden=runActiveRoster(make),activeReference=runActiveRoster(slow);
assert.deepEqual([activeGolden.moves,activeGolden.trace,activeGolden.snapshot],[activeReference.moves,activeReference.trace,activeReference.snapshot]);
console.log('active roster / account switches:',Math.round(activeGolden.ms),'ms, slow reference',Math.round(activeReference.ms),'ms');

// Roster size may include unregistered IDs and the save may contain inactive
// history. Count only their intersection. Exclude the companion from pop(),
// but retain it in the cardinality used by the balancing threshold.
{
  const sim=make(profiles,{world:{campo:['centro'],centro:['campo']},cap:1,now:()=>1e9,random:()=>.4});
  const a=Array.from({length:5},(_,i)=>({id:'a'+i,a:'campo',nature:'Hardy'}));
  const b=Array.from({length:10},(_,i)=>({id:'b'+i,a:'centro',nature:'Hardy'}));
  const history=Array.from({length:30},(_,i)=>({id:'history'+i,a:'centro',nature:'Hardy'}));
  const pending=Array.from({length:30},(_,i)=>({id:'pending'+i,a:'centro',nature:'Hardy'}));
  a.concat(history).forEach(m=>sim.state(m));sim.state(history[0]).xp=99;
  sim.setRoster(a.concat(b,pending,a[0],{id:'npc',npc:true,a:'centro'},{id:'constructor',a:'campo'},null));
  assert.equal(sim.pop('centro'),0);assert.equal(sim.pop('campo'),5);assert(sim.crowded(a[0]));
  assert(sim.follow(a[1]));assert.equal(sim.pop('campo'),4);assert(!sim.crowded(a[0]));sim.release(a[1]);assert(sim.crowded(a[0]));
  b.forEach(m=>sim.state(m));assert(!sim.crowded(a[0]));assert.equal(sim.pop('centro'),10);
  const save=sim.snapshot();sim.setRoster(a);assert.equal(sim.pop('centro'),0);assert(sim.crowded(a[0]));
  sim.setRoster(a.concat([history[0]]));assert.equal(sim.pop('centro'),1);assert.equal(sim.state(history[0]).xp,99);
  sim.setRoster([]);assert.equal(sim.pop('campo'),0);assert.equal(sim.pop('centro'),0);
  sim.setRoster(null);assert.equal(sim.pop('campo'),5);assert.equal(sim.pop('centro'),40);
  // Account load precedes setRoster; cardinality uses the old roster until
  // the original call to setRoster. No previous resident remains.
  sim.setRoster(b);sim.load(null);b.forEach(m=>sim.state(m));assert.equal(Object.keys(sim.snapshot().residents).length,b.length);
  sim.load(save);assert.equal(sim.pop('campo'),0);assert.equal(sim.pop('centro'),10);sim.setRoster(a);
  assert(sim.crowded(a[0]));assert.equal(sim.pop('centro'),0);assert.equal(sim.snapshot().residents[history[0].id].xp,99);
  sim.load({...save,residents:{...save.residents,constructor:save.residents[a[0].id],invalid:null}});
  assert(sim.crowded(a[0]));assert.equal(Object.keys(sim.snapshot().residents).length,45);
}
console.log('OK: roster intersection, pending/duplicate/ineligible IDs, active/inactive history, companion, registration and account-switch cardinality.');
