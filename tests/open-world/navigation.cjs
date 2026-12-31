/* Behavior regression, same clock/RNG and true portal collision masks on both engines.
 * This models off-screen updates at 5s intervals (not browser movement or FPS).
 */
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{performance}=require('perf_hooks');
const base=path.resolve(__dirname,'../..'),src=fs.readFileSync(path.join(base,'tools/tt.js'),'utf8');
const engine=fs.readFileSync(path.join(base,'tools/ranch-v3-engine.js'),'utf8');
assert(src.includes(engine));
const D=JSON.parse(fs.readFileSync(path.join(base,'rancho.html'),'utf8').match(/id="reserva-dados">(.*?)<\/script>/s)[1]);
const mapCode=src.slice(src.indexOf('var PERFIS ='),src.indexOf('  var camasAtuais={};'));
const maps=new Function('D','T','atob','Uint8Array',mapCode+';return {profiles:PERFIS,graph:worldGraph,canTravel:canTravelV3,portals:portalCandidates};')(D,D.t,s=>Buffer.from(s,'base64').toString('latin1'),Uint8Array);
const {profiles,graph,canTravel,portals}=maps,homes=Object.keys(graph),natures=Object.keys(profiles);
const make=new Function(engine+';return RanchV3;')();
const rng=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),epoch=Date.UTC(2027,0,4);
const closed=['celeiro','neve','vulcao','usina','escura'];
const mon=(id,a,nature,n=0)=>({id,a,nature,lw:24,k:1.1,n});
assert.equal(homes.length,13);assert.equal(natures.length,25);

function simulate(build,mons,h0,h1,{seed=7,snap,dia=0,reopen=false,weather='limpo'}={}){
  let t=epoch+dia*864e5+h0*36e5;
  const sim=build(profiles,{world:graph,canTravel,now:()=>t,random:rng(seed),initial:snap});
  sim.setRoster(mons);
  const per=new Map(),minBuckets=new Map();let totalStarts=0,visits=0,longs=0,legs=0;
  for(const m of mons){sim.state(m);if(reopen)sim.tick(m,{offline:true,activity:'rest'});per.set(m.id,{starts:0,visits:0,longs:0,legs:0,minEnergy:100});}
  for(;t<epoch+dia*864e5+h1*36e5;t+=5000){
    const h=(t-epoch-dia*864e5)/36e5,no=h<5.5||h>=20.5,wx=typeof weather==='function'?weather(h):weather;
    for(const m of mons){
      const r=sim.state(m),p=per.get(m.id),routine=sim.routine(m,h),de=r.area;
      sim.tick(m,{activity:no?'sleep':routine==='return'?'walk':routine,hour:h,weather:wx});
      const x=sim.trip(m,no,h,wx);
      if(x){
        assert(!m.n,'swimmers do not travel');assert(graph[de].includes(x),'an unauthorised jump');const entry=portals(m,x,de)[0];assert(entry&&canTravel(m,de,x));assert(sim.route(m,de,r.target)?.length);
        if(de===m.a&&r.target!==m.a){p.starts++;totalStarts++;p.minEnergy=Math.min(p.minEnergy,r.energy);if(sim.route(m,de,r.target).length>1){p.longs++;longs++;}}
        assert(sim.arrive(m,x,entry));legs++;p.legs++;const b=Math.floor((t-epoch-dia*864e5)/6e4);minBuckets.set(b,(minBuckets.get(b)||0)+1);
        if(x!==m.a&&!r.target){assert(!closed.includes(x),'closed destination '+x);p.visits++;visits++;}
        if(x!==m.a&&x!=='celeiro')assert(!closed.includes(x),'restricted transit '+x);
      }
      assert.equal(r.home,m.a);
    }
  }
  return {sim,snap:sim.snapshot(),per,totalStarts,visits,longs,legs,peakMinute:Math.max(0,...minBuckets.values()),maxLegsPerHour:Math.max(...[...per.values()].map(p=>p.legs/(h1-h0)))};
}
function measure(build){
  const dense=Array.from({length:13},(_,i)=>mon('f'+i,'floresta',natures[i*2%25])).concat(homes.slice(0,12).map((a,i)=>mon('o'+i,a,natures[i])));
  const distributed=Array.from({length:96},(_,i)=>mon('p'+i,homes[i%homes.length],natures[i%25],i%homes.length===homes.indexOf('lago')&&i%2===0?1:0));
  const D=simulate(build,dense,8,10),P=simulate(build,distributed,14,18),E=simulate(build,distributed,16,21);
  for(const m of distributed)assert.equal(E.sim.state(m).area,m.a);
  let solo=[],longs=0,caseiroLongs=0,session=[],firstSession=[],soloExplore=[];
  for(const n of natures){
    const m=mon('x','campo',n),R=simulate(build,[m],14,18,{seed:n.length*97+3});
    solo.push(R.totalStarts);if(profiles[n][3]>=65){longs+=R.longs;soloExplore.push([n,R.totalStarts,R.longs]);}else caseiroLongs+=R.longs;
    firstSession.push(simulate(build,[m],15,15+20/60,{seed:3}).totalStarts);
    let snap,F;
    for(let day=0;day<10;day++){F=simulate(build,[m],15,15.5,{snap,dia:day,reopen:day>0,seed:day*17+3});snap=F.snap;}
    session.push(F.totalStarts);
  }
  const longByOrigin={};for(const a of ['centro','campo','floresta','lago','montanha','jardim'])for(const n of natures.filter(n=>profiles[n][3]>=65)){
    const R=simulate(build,[mon('x',a,n)],14,18,{seed:a.length*97+n.length});longByOrigin[a]=(longByOrigin[a]||0)+R.longs;
  }
  return {D:{legs:D.legs,starts:D.totalStarts,maxLegsPerHour:D.maxLegsPerHour,florestaLegsPerHour:Math.max(...[...D.per.entries()].filter(([id])=>id.startsWith('f')).map(([,p])=>p.legs/2)),peakMinute:D.peakMinute},
    P:{legs:P.legs,starts:P.totalStarts,visits:P.visits,longs:P.longs,peakMinute:P.peakMinute},E:{legs:E.legs,peakMinute:E.peakMinute},
    solo:{min:Math.min(...solo),max:Math.max(...solo),total:solo.reduce((a,b)=>a+b,0),explorers:soloExplore,longs,caseiroLongs},firstSession:{min:Math.min(...firstSession),max:Math.max(...firstSession)},
    session:{min:Math.min(...session),max:Math.max(...session),zero:session.filter(n=>!n).length,total:session.reduce((a,b)=>a+b,0)},longByOrigin};
}
const idx=process.argv.indexOf('--baseline'),baseline=idx>0?new Function(fs.readFileSync(process.argv[idx+1],'utf8')+';return RanchV3;')():null;
const start=performance.now(),metrics=measure(make);console.log('CURRENT',JSON.stringify(metrics));
let before=baseline?measure(baseline):null;if(before)console.log('BASELINE',JSON.stringify(before));
console.log('measurement_ms',Math.round(performance.now()-start));
if(process.argv.includes('--measure-only'))process.exit(0);
assert(metrics.D.maxLegsPerHour<=18,'crowded habitat must not ping-pong every minute');
assert(metrics.solo.min>=2&&metrics.solo.max<=16,'afternoon travel is occasional across all Natures');
assert(metrics.session.min>=1&&metrics.session.max<=3,'short repeated sessions have a few departures, not dozens or none forever');
assert(Object.values(metrics.longByOrigin).every(n=>n>0),'explorers need real multi-hop visits even from several-exit maps');
assert(metrics.P.peakMinute<40&&metrics.E.peakMinute<40,'avoid aggregate bursts including evening in a 96-resident collection');
assert.equal(metrics.solo.caseiroLongs,0,'short-range caseiros remain short-range when not crowded');
assert(metrics.firstSession.min>0&&metrics.firstSession.max<=2,'an initial 20 min session allows an occasional visit');
if(before)assert(metrics.P.starts<=before.P.starts*1.75,'no several-fold increase in visits');

for(const a of homes)for(const b of graph[a])for(let w=17;w<=78;w++)assert(canTravel({lw:w,k:1},a,b),a+b+w);
const all=[];homes.forEach(a=>natures.forEach((n,i)=>{if(i%3===0)all.push(mon(a+n,a,n,a==='lago'&&i%2===0?1:0));}));
let night=simulate(make,all,16,21);for(const m of all)assert.equal(night.sim.state(m).area,m.a,'home at night: '+m.id);
for(const w of ['tempestade','granizo','areia'])assert.equal(simulate(make,[mon('x','campo','Rash')],15,15.5,{weather:w}).totalStarts,0,'no new severe-weather departures');

let t=1e9,S=make(profiles,{world:graph,canTravel,now:()=>t,random:rng(1)}),m=mon('recover','campo','Jolly'),r=S.state(m);
Object.assign(r,{curiosity:0,energy:38,comfort:82,routine:'walk',nextTrip:0,affinity:41,xp:12,wins:1});
const old=S.snapshot(),recovered=simulate(make,[m],15,15+25/60,{snap:old});assert(recovered.totalStarts>0,'an exhausted old save should eventually travel again');
assert.deepEqual([recovered.snap.version,recovered.snap.residents.recover.affinity,recovered.snap.residents.recover.xp,recovered.snap.residents.recover.wins,recovered.snap.residents.recover.home],[3,41,12,1,'campo']);
// A reserved departure from a closed home is still blocked by severe weather.
{const world={neve:['campo'],campo:['neve','centro'],centro:['campo']},V=make(profiles,{world,now:()=>t,random:()=>.4});const q=mon('snow','neve','Jolly'),s=V.state(q);s.target='campo';s.nextTrip=0;assert.equal(V.trip(q,false,15,'granizo'),null);assert.equal(s.target,null);assert.equal(s.home,'neve');}
const patterns=new Set();for(const n of natures){let q='';for(let h=0;h<24;h+=1/12)q+=S.routine(mon(n,'campo',n),h)[0];patterns.add(q);}assert(patterns.size>=6,'Nature-specific daily schedule');

{
 const world={campo:['centro'],centro:['campo','jardim'],jardim:['centro']},V=make(profiles,{world,now:()=>t,random:()=>.4,cap:1});
 const mons=Array.from({length:13},(_,i)=>mon('crowd'+i,'campo','Jolly'));V.setRoster(mons);mons.forEach(x=>V.state(x));
 const q=mons[0],s=V.state(q);s.nextTrip=1;s.target='centro';s.energy=100;s.curiosity=100;
 assert.equal(V.pop('centro'),1);assert(V.crowded(q));assert(V.arrive(q,'centro'));assert.equal(V.pop('centro'),1);assert.equal(V.pop('campo'),12);
 assert(s.visitUntil-t>=420000,'crowded visit must not bounce home');t=s.visitUntil+1;assert.equal(V.trip(q,false,15,'limpo'),null);assert.equal(s.target,null);
 V.setRoster([q]);t=s.nextTrip+1;assert.equal(V.trip(q,false,15,'limpo'),'campo');assert(V.arrive(q,'campo'));
 const next=s.nextTrip;assert(next-t>600000,'rare post-return cooldown');const copy=make(profiles,{world,now:()=>t,random:()=>.4,cap:1,initial:V.snapshot()});assert.equal(copy.state(q).nextTrip,next,'reload must not truncate long cooldown');
}
console.log('OK: navigation invariants, actual portal geometry, rare session cadence, congestion, multi-hop, weather, old save, night and preserved cooldown.');
