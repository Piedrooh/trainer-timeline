// Regression: a saved afternoon visitor must not sleep in Posto on a midnight reopen.
// Exact production simulation, spawn filter, sleep gate and world update; DOM/rendering
// callbacks are stubbed, not a browser/device test. No account or cloud data.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const source=fs.readFileSync(process.env.NIGHT_SOURCE||root+'/tools/tt.js','utf8');
const engine=fs.readFileSync(process.env.NIGHT_ENGINE||root+'/tools/ranch-v3-engine.js','utf8');
assert(source.includes(engine));
const D=JSON.parse(fs.readFileSync(root+'/rancho.html','utf8').match(/id="reserva-dados">(.*?)<\/script>/s)[1]);
const graph=Object.fromEntries(Object.entries(D.cenas).map(([a,c])=>[a,Object.values(c.saidas).map(v=>v[0])]));
const homeAreas=Object.keys(graph);assert.equal(homeAreas.length,13);
const make=new Function(engine+';return RanchV3')();
const clock=2e9,opts={world:graph,now:()=>clock,random:()=>.4};
const create=(initial)=>make({}, {...opts,initial});
const stage=(m,sim,area='centro')=>{const r=sim.state(m);Object.assign(r,{area,target:'campo',position:{area,x:300,y:200,d:2},visitUntil:clock+90000,legReady:clock+5000,nextTrip:clock+100000,affinity:41,xp:13,wins:2,losses:1,energy:52,comfort:69,lastEvent:'play'});};
const spawnSource=source.match(/var lista=D\.mons\.filter\(function\(m\)\{[\s\S]*?\}\);/)[0];
const catchup=source.slice(source.indexOf('    ceu(nome);\n    ',source.indexOf('function abre(nome,de,semSalvar)'))+'    ceu(nome);\n'.length,source.indexOf('    terra=[];',source.indexOf('function abre(nome,de,semSalvar)')));
const spawn=(V3,mons,nome,no)=>new Function('V3','D','nome','V3ready','DESC','CEU','CAMA','ttCamaHabitat',catchup+'\n'+spawnSource+';return lista;')(V3,{mons},nome,true,false,{dormir:no},{},(m,c)=>c);
const mons=Array.from({length:500},(_,i)=>({id:'resident-'+i,a:homeAreas.filter(a=>a!=='centro')[i%12],nature:'Jolly'}));
let sim=create();sim.setRoster(mons);for(const m of mons)stage(m,sim);
const saved=sim.snapshot();sim=create(saved);sim.setRoster(mons);
assert.equal(spawn(sim,mons,'centro',false).length,500,'daytime visits retained');
assert.equal(spawn(sim,mons,'centro',true).length,0,'night reopen must not spawn saved visitors in Posto');
for(const m of mons){const r=sim.state(m);assert.equal(r.area,m.a);assert.equal(r.home,m.a);assert.equal(r.target,null);assert.equal(r.position,null);assert.equal(r.visitUntil,0);assert.equal(r.legReady,0);assert(r.nextTrip>=clock+600000);assert.deepEqual([r.affinity,r.xp,r.wins,r.losses,r.energy,r.comfort,r.lastEvent],[41,13,2,1,52,69,'play']);}
for(const a of homeAreas)assert.equal(spawn(sim,mons,a,true).length,mons.filter(m=>m.a===a).length);
assert.equal(Object.keys(sim.snapshot().residents).length,500);
assert.equal(create(sim.snapshot()).state(mons[0]).area,mons[0].a);
const native={id:'native',a:'centro'},comp={id:'companion',a:'lago',n:1},held={id:'held',a:'campo'};
sim=create();sim.state(native);sim.follow(comp);sim.accompany(comp,'centro');sim.hold(held,'centro');
assert.deepEqual(spawn(sim,[native,comp,held],'centro',true).map(m=>m.id),['native','companion','held']);
sim.release(comp);sim.disperse();assert.equal(sim.state(held).area,'campo');
const newlyMoved={id:'change',a:'vale'};stage(newlyMoved,sim);assert(sim.settleNight(newlyMoved));assert.equal(sim.state(newlyMoved).home,'vale');

// Run the actual host tick and sleep branch with controlled actor state.
const host=source.slice(source.indexOf('  function atualizaMundoV3(){'),source.indexOf('    function prioridades(',source.indexOf('  function atualizaMundoV3(){')));
const sleep=source.slice(source.indexOf('    if(!W.viagem&&!W.casa&&!W.luta&&!W.m.npc)'),source.indexOf('    if(!W.viagem&&W.casa&&!W.luta)',source.indexOf('    if(!W.viagem&&!W.casa&&!W.luta&&!W.m.npc)')));
function runHost(V3,mons,area,actors,no=true){
 const moved=[],removed=[],added=[],ctx={V3,D:{mons},ws:actors,V3ready:true,ATUAL:area,CEU:{dormir:no,tipo:'limpo'},document:{hidden:false},DOJO_MANUAL:false,quadroVisita(){},hora:()=>no?0.5:14,V3moods:{},climaDe:()=> 'limpo',DESC:false,TOR:false,performance:{now:()=>0},ENCF:null,camasAtuais:{},ttCamaHabitat:(m,c)=>c,diarioUI:null,V3lastSave:Date.now(),salvaV3(){},posicoesV3(){},diarioEvento(){},portalCandidates:()=>[[100,100]],removeMoradorV3(W){removed.push(W.m.id);actors.splice(actors.indexOf(W),1);},criaMoradorAtual(m){added.push(m.id);actors.push({m,el:{dataset:{}}});return true;},iniciaViagemV3(W,to){moved.push([W.m.id,to]);W.viagem=to;return true;},folha(){},naArena:()=>false};
 vm.runInNewContext(host+'\nfunction sleepGate(W){'+sleep+'}\nthis.run=atualizaMundoV3;',ctx);
 return {ctx,moved,removed,added};
}
const a={id:'live',a:'campo',z:true},off={id:'offscreen',a:'jardim'},stay={id:'resident',a:'centro'};
sim=create();for(const m of [a,off])stage(m,sim);sim.state(a).legReady=0;sim.state(stay);
const W={m:a,el:{dataset:{}},st:'dorme',dormindo:1},X={m:stay,el:{dataset:{}},st:'para'};
let H=runHost(sim,[a,off,stay],'centro',[W,X]);H.ctx.sleepGate(W);H.ctx.sleepGate(X);
assert.equal(W.dormindo,0,'visible visitor wakes to return');assert.equal(X.dormindo,1,'home resident sleeps normally');
H.ctx.run();assert.deepEqual(H.moved,[['live','campo']]);assert.equal(sim.state(a).area,'centro','visible departure is not teleported');assert.equal(sim.state(off).area,'jardim','offscreen resident returns');
assert(sim.arrive(a,'campo'));W.viagem=null;H.ctx.run();assert(H.removed.includes('live'));assert(!H.removed.includes('resident'));
sim=create();stage(a,sim);const blocked={m:a,el:{dataset:{}},st:'para',portalFailures:6};H=runHost(sim,[a],'centro',[blocked]);H.ctx.run();assert.equal(sim.state(a).area,'campo');assert.deepEqual(H.removed,['live']);
sim=create();stage(a,sim);H=runHost(sim,[a],'campo',[]);H.ctx.run();assert.equal(sim.state(a).area,'campo');assert.deepEqual(H.added,['live'],'night home arrival spawns in the right habitat');
sim=create();stage(a,sim);H=runHost(sim,[a],'centro',[{m:a,el:{dataset:{}},st:'para'}],false);H.ctx.run();assert.equal(sim.state(a).area,'centro','no forced daytime relocation');
console.log('OK: midnight reopen of 500 visitors, 13 habitats, save metadata, day visits, native Posto resident, companion, gathered team, live departure, blocked route recovery, offscreen arrival, and no double spawn.');
