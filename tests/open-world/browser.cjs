const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
await require('./gamepad-browser.cjs')(b);
await require('./radial-gamepad-browser.cjs')(b);
await require('./dojo-gamepad-browser.cjs')(b);
const ctx=await b.newContext({viewport:{width:1024,height:720},serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
await ctx.route('**/*',r=>{let u=new URL(r.request().url()),n=u.pathname.slice(1);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname!=='test.local')return r.abort();for(const d of [stage]){let f=path.join(d,n);if(n&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});}return r.abort()});
await p.clock.install();await p.addInitScript(()=>{let seed=91823;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);window.TTFB={init(){},quem(cb){const l=window.ouvem=window.ouvem||[];l.push(cb);window.changeAccount=uid=>l.forEach(f=>f({uid}));cb({uid:'A'});}}});
const url='https://test.local/rancho.html?hora=9&clima=limpo&rancho-teste';
const go=async a=>p.locator('[data-ir='+a+']').evaluate(x=>x.click()),read=()=>p.evaluate(()=>({s:ranchoV3Teste.snapshot(),v:ranchoV3Teste.visible()})),snap=async id=>(await read()).s.residents[id];
await p.goto(url+'#campo');await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A');
let count=Object.keys((await read()).s.residents).length;assert(count>70);
let id='ambipom';
await p.evaluate(id=>{let s=ranchoV3Teste.snapshot();for(let r of Object.values(s.residents)){r.nextTrip=Date.now()+600000;r.legReady=0;}let r=s.residents[id];r.nextTrip=1;r.energy=100;r.curiosity=100;r.target='jardim';r.position={area:'campo',x:525,y:285,d:2};localStorage.setItem('pokeranch-v3:WALK',JSON.stringify(s));changeAccount('WALK')},id);
let saw=false;
for(let i=0;i<240;i++){await p.clock.runFor(250);let {s,v}=await read();if(v.find(w=>w.id===id)?.trip)saw=true;if(s.residents[id].area==='centro'){console.log('visible departure:',(i+1)/4,'seconds');break;}}
assert(saw,'visible walker must show route');assert.equal((await snap(id)).area,'centro');
await go('centro');assert.equal((await read()).v.filter(w=>w.id===id&&!w.hidden).length,1);
await go('campo');assert.equal((await read()).v.filter(w=>w.id===id&&!w.hidden).length,0);
await go('dojo');await p.clock.runFor(35000);assert.equal((await snap(id)).area,'jardim');
await go('jardim');assert.equal((await read()).v.filter(w=>w.id===id&&!w.hidden).length,1);
await p.reload();await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A');await p.evaluate(()=>changeAccount('WALK'));assert.equal((await snap(id)).area,'jardim');
await p.evaluate(id=>{let s=ranchoV3Teste.snapshot(),r=s.residents[id];r.nextTrip=1;r.visitUntil=0;r.legReady=0;r.target='campo';localStorage.setItem('pokeranch-v3:BACK',JSON.stringify(s));changeAccount('BACK')},id);
await go('dojo');await p.clock.runFor(38000);assert.equal((await snap(id)).area,'campo');console.log('multi-hop return persisted');
for(const a of Object.keys(await p.evaluate(()=>ranchoV3Teste.graph()))){await go(a);let vis=(await read()).v.filter(w=>w.id&&!w.hidden);assert.equal(new Set(vis.map(w=>w.id)).size,vis.length);assert(vis.every(w=>Number.isFinite(w.x)&&Number.isFinite(w.y)),'finite positions');}
assert.equal(Object.keys((await read()).s.residents).length,count);
await p.evaluate(()=>changeAccount('A'));assert.equal((await snap(id)).area,'campo');
await go('dojo');await p.evaluate(()=>{window.fx=0;new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(e=>{if(e.className==='faisca')fx++}))).observe(document.body,{childList:true,subtree:true})});
for(let i=0;i<18;i++){await p.clock.runFor(2500);if((await read()).s.dojo.length)break;}
assert((await read()).s.dojo.length>0,'dojo completes fight');assert((await read()).v.filter(w=>w.id&&!w.hidden).every(w=>Number.isFinite(w.x)&&Number.isFinite(w.y)));
// A real midnight entry with a legitimately saved daytime visitor in the Posto.
const beforeNight=await read();
const visitors=Object.entries(beforeNight.s.residents).filter(([id,r])=>r.home!=='centro').slice(0,5).map(([id])=>id);
assert.equal(visitors.length,5);
await p.evaluate(({s,visitors})=>{s.follow='';for(const id of visitors){const r=s.residents[id];r.area='centro';r.target='campo';r.position={area:'centro',x:300,y:200,d:2};r.affinity=41;r.xp=13;r.nextTrip=Date.now()+120000;r.legReady=Date.now()+20000;}localStorage.setItem('pokeranch-v3:NIGHT',JSON.stringify(s));},{s:beforeNight.s,visitors});
await p.goto(url.replace('hora=9','hora=0.5')+'#centro');await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A');
await p.evaluate(()=>changeAccount('NIGHT'));await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:NIGHT');
let afterNight=await read();
for(const id of visitors){const r=afterNight.s.residents[id];assert.equal(r.area,r.home);assert.equal(r.home,beforeNight.s.residents[id].home);assert.equal(r.affinity,41);assert.equal(r.xp,13);assert(!afterNight.v.some(w=>w.id===id&&!w.hidden),'no overnight visitor visible in Posto');}
await p.reload();await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A');await p.evaluate(()=>changeAccount('NIGHT'));await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:NIGHT');
afterNight=await read();for(const id of visitors)assert.equal(afterNight.s.residents[id].area,afterNight.s.residents[id].home);
assert.deepEqual(errors,[]);console.log('OK: 13 maps, visible trip, multi-hop, uniques, reload, account scopes, Dojo, midnight visitor return; no runtime errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
