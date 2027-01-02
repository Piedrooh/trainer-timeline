const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
const mobile=process.env.MOBILE==='1';
const ctx=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1024,height:720},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
await ctx.route('**/*',r=>{let u=new URL(r.request().url()),n=u.pathname.slice(1);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname!=='test.local')return r.abort();for(const d of [stage]){let f=path.join(d,n);if(n&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});}return r.abort()});
await p.clock.install();await p.addInitScript(()=>{let seed=91823;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);window.TTFB={init(){},quem(cb){const l=window.ouvem=window.ouvem||[];l.push(cb);window.changeAccount=uid=>l.forEach(f=>f({uid}));cb({uid:'A'});}}});
const url='https://test.local/rancho.html?hora=9&clima=limpo&rancho-teste';
const go=async a=>p.locator('[data-ir='+a+']').evaluate(x=>x.click()),read=()=>p.evaluate(()=>({s:ranchoV3Teste.snapshot(),v:ranchoV3Teste.visible()})),snap=async id=>(await read()).s.residents[id];
await p.goto(url+'#campo');await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A');
let count=Object.keys((await read()).s.residents).length;assert(count>70);
// RIVAL-01: actual browser host, synthetic account/save. This invokes the real encontro()
// on the local QA-only entry to verify persistence and Nature reactions, not random pathfinding.
await go('campo');
const pair=['wyrdeer','ambipom'],pairKey=JSON.stringify(pair.slice().sort());
await p.evaluate(({pair,pairKey})=>{let s=ranchoV3Teste.snapshot(),t=Date.now();s.follow='';for(const r of Object.values(s.residents)){r.area=r.home;r.target=null;r.position=null;r.nextTrip=t+600000;r.legReady=0;}
 s.bonds[pairKey]={a:pair[0],b:pair[1],value:-27,last:t-120001,meetings:5,fieldConflicts:5,fieldAt:t-120001};
 localStorage.setItem('pokeranch-v3:RIVAL',JSON.stringify(s));s.bonds[pairKey]={a:pair[0],b:pair[1],value:-33,last:t-120001,meetings:6};localStorage.setItem('pokeranch-v3:RIVAL_OLD',JSON.stringify(s));changeAccount('RIVAL');},{pair,pairKey});
await p.waitForFunction(({pair})=>ranchoV3Teste.scope()==='pokeranch-v3:RIVAL'&&pair.every(id=>ranchoV3Teste.visible().some(w=>w.id===id&&!w.hidden)),{pair});
let got=await p.evaluate(({pair,pairKey})=>{let random=Math.random;Math.random=()=>.5;try{const result=ranchoV3Teste.encontro(...pair),bond=ranchoV3Teste.snapshot().bonds[pairKey];return {result,bond,reaction:ranchoV3Teste.tipoEncontro(...pair),relation:ranchoV3Teste.relacao(...pair)};}finally{Math.random=random;}},{pair,pairKey});
assert(got.result);assert.equal(got.bond.value,-33);assert.equal(got.bond.naturalRival,true);assert.equal(got.bond.fieldConflicts,6);assert.deepEqual(got.reaction,['musica','raiva']);assert.equal(got.relation[2],"rival");
await p.evaluate(()=>changeAccount('RIVAL_OLD'));await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:RIVAL_OLD');
const legacy=await p.evaluate(({pair,pairKey})=>{let random=Math.random;Math.random=()=>.5;try{return {bond:ranchoV3Teste.snapshot().bonds[pairKey],reaction:ranchoV3Teste.tipoEncontro(...pair),relation:ranchoV3Teste.relacao(...pair)};}finally{Math.random=random;}},{pair,pairKey});
assert.equal(legacy.bond.value,-33);assert.equal(legacy.bond.naturalRival,undefined);assert.deepEqual(legacy.reaction,['batalha','batalha']);assert.equal(legacy.relation[2],"rival");
await p.evaluate(()=>changeAccount('RIVAL'));await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:RIVAL');
assert.equal((await read()).s.bonds[pairKey].naturalRival,true,'origin survives account/save reload');
assert.deepEqual(errors,[]);console.log('OK: actual Chromium ranch host: new natural rival, legacy rival reaction unchanged, scoped save and origin persistence.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
