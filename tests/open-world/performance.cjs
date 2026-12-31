/* Deterministic regression and a population stress benchmark, synthetic residents only.
 * The SHA256 goldens record the original 558fea3784fab9e54f8c1268527f7bb0f687b616
 * engine's exact ordered journey trace and persisted snapshot. No FPS claim is made.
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
const i=process.argv.indexOf('--baseline'),baseline=i<0?null:new Function(fs.readFileSync(process.argv[i+1],'utf8')+';return RanchV3')();
const trials=baseline?3:1;
for(const [dense,n,moves,trace,snapshot] of goldens){
  const times=[],before=[];
  for(let j=0;j<trials;j++){
    if(baseline){const r=run(baseline,n,dense);assert.deepEqual([r.moves,r.trace,r.snapshot],[moves,trace,snapshot]);before.push(r.ms);}
    const r=run(make,n,dense);assert.deepEqual([r.moves,r.trace,r.snapshot],[moves,trace,snapshot]);times.push(r.ms);
  }
  times.sort((a,b)=>a-b);before.sort((a,b)=>a-b);
  console.log(dense?'dense':'distributed',n,'residents,',moves,'legs,',Math.round(times[times.length>>1]),'ms'+(baseline?', baseline '+Math.round(before[before.length>>1])+'ms':''));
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
