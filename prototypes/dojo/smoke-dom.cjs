/* DOM-only smoke test for the bundled HTML, without claiming Chromium/canvas rendering.
   Install linkedom as an independent dev dependency and set NODE_PATH if needed. */
const fs=require('fs'),assert=require('node:assert/strict'),vm=require('vm'),{performance}=require('perf_hooks');
const link=require('linkedom');
const html=fs.readFileSync(__dirname+'/PokeRanch-Dojo-prototipo-final.html','utf8');
assert(!/<script[^>]+src\s*=/i.test(html));assert(!/<link[^>]+href\s*=\s*["']https?:/i.test(html));assert.equal((html.match(/<script>/g)||[]).length,4);
const {document}=link.parseHTML(html);const game=document.getElementById('arena');game.getContext=()=>({imageSmoothingEnabled:false});
// Linkedom doesn't select the first option automatically as native browsers do.
Object.defineProperty(document.getElementById('direction'),'value',{value:'auto',writable:true});
const setup=document.getElementById('setup');setup.showModal=()=>{setup.setAttribute('open','')};setup.close=()=>{setup.removeAttribute('open')};
const timerHandles=new Set();let frames=0;
const ctx={document,console,performance,Image:class{constructor(){this.complete=false;this.naturalWidth=0}},requestAnimationFrame:()=>++frames,cancelAnimationFrame(){},setTimeout:(f,ms)=>{const t=setTimeout(()=>{timerHandles.delete(t);f()},ms);timerHandles.add(t);return t;},clearTimeout:t=>{clearTimeout(t);timerHandles.delete(t)}};
ctx.window=ctx;ctx.globalThis=ctx;
vm.createContext(ctx);
for(const [,source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(source,ctx,{timeout:2000});
const test=ctx.__DOJO_TEST__;assert(test);assert(document.getElementById('playerHud').textContent.includes('Minun'));assert(document.getElementById('enemyHud').textContent.includes('Garchomp'));assert(document.querySelectorAll('#moves button').length===4);assert(document.getElementById('intent').textContent.includes('anuncia'));
(async()=>{
 let battle=test.getBattle();assert.equal(battle.turn,1);const initial=battle.snapshot();
 await test.choose({kind:'move',key:'protect'});assert.equal(test.getBattle().history.length,1);assert(document.getElementById('log').textContent.includes('Protect'));
 test.start(initial.p[0].key==='minun'?{player:'magikarp',enemy:'feebas',seed:17}:{player:'minun',enemy:'garchomp',seed:94});
 assert(document.getElementById('playerHud').textContent.includes('Magikarp'));assert(document.querySelectorAll('#moves button').length===3);await test.choose({kind:'move',key:'splash'});assert(document.getElementById('log').textContent.includes('Splash'));
 test.start({player:'minun',enemy:'garchomp',seed:94});test.beginTiming();assert.equal(document.getElementById('timing').hidden,false);const pending=test.getTiming();assert(pending);test.finishTiming(pending.profile.windup+1);
 await new Promise(r=>setTimeout(r,1600));assert(test.getBattle().history.length===1);assert.equal(test.getBattle().history[0].player.timing,'late');assert.equal(document.getElementById('timing').hidden,true);
 console.log('PASS: actual bundled HTML parsed and executed, initial HUD/intent/4 moves, Protect action, Magikarp 3 moves/Splash, timed dodge overlay and late result, all scripts inline. DOM simulation only.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{for(const t of timerHandles)clearTimeout(t)});
