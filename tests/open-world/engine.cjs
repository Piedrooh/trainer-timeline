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
for(const count of [30,100,300,500]){
 let sim=c.RanchV3(c.PERFIS,opts),homes=Object.keys(graph),arr=Array.from({length:count},(_,i)=>({id:'m'+i,a:homes[i%homes.length],nature:Object.keys(c.PERFIS)[i%25]}));
 arr.forEach(m=>sim.state(m));let start=performance.now(),moves=0;
 for(let j=0;j<120;j++){t+=30000;let h=(6+j/6)%24;arr.forEach(m=>{let r=sim.state(m);sim.tick(m,{activity:sim.routine(m,h),hour:h});let n=sim.trip(m,h>=21,h);if(n){assert(graph[r.area].includes(n));assert(sim.arrive(m,n));moves++;}assert.equal(r.home,m.a);});}
 assert.equal(Object.keys(sim.snapshot().residents).length,count);console.log(count,'residents, 120 ticks,',moves,'legs,',Math.round(performance.now()-start),'ms');
}
console.log('OK: 13 habitats, reciprocal legs, multi-hop, no friendship routing, residence migration, 25 Natures, water restrictions, Dojo history and uncapped population.');
