'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
async function qa(browser,desktop){
 const c=await browser.newContext({viewport:desktop?{width:1280,height:800}:{width:844,height:460},hasTouch:!desktop,isMobile:!desktop,serviceWorkers:'block'}),p=await c.newPage(),errors=[];
 try{
 p.on('pageerror',e=>errors.push(e.message));
 await c.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
 await p.addInitScript(()=>{let seed=91823;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'INPUT03-TEST'});}};window.input03=[];Object.defineProperty(navigator,'getGamepads',{value:()=>window.input03,configurable:true});});
 await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});
 await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste'+(desktop?'':'&modo-jogo')+'#campo');await p.bringToFront();
 await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:INPUT03-TEST'&&ranchoV3Teste.trainer()&&ranchoV3Teste.visible().length>1);await p.clock.runFor(900);await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now()+1500)));
 const pad=(axes=[0,0],down=[])=>({index:0,id:desktop?'Xbox Wireless Controller':'DualSense Wireless Controller',mapping:'standard',connected:true,axes,buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:down.includes(i)?1:0}))});
 const set=async(pads,ms=150)=>{await p.evaluate(v=>window.input03=v,pads);await p.clock.runFor(ms);};
 const neutral=()=>set([pad()]),press=async(i,ms=150)=>{await neutral();await set([pad([0,0],[i])],ms);};
 const stick=async(x,y)=>{await neutral();await set([pad([x,y])]);};
 const state=()=>p.evaluate(()=>ranchoV3Teste.roda());
 const focus=()=>p.evaluate(()=>{const e=document.activeElement,r=e.closest('.gp-roda');return !!r&&(e.classList.contains('pr-faz')?getComputedStyle(e.querySelector('i')).outlineWidth==='3px'&&getComputedStyle(e.querySelector('b')).color==='rgb(255, 255, 255)':getComputedStyle(e).outlineWidth==='3px');});
 const fixture=await p.evaluate(()=>{const T=ranchoV3Teste,E=T.trainer(),actors=T.visible().filter(W=>!W.hidden),ok=(x,y)=>T.pode(x,y)&&!actors.some(W=>Math.hypot(W.x-x,W.y-y)<60);let m=null,md=1e9;for(let x=100;x<610;x+=8)for(let y=100;y<340;y+=8){if(ok(x,y)&&ok(x+15,y)&&Math.hypot(x-352,y-220)<md){md=Math.hypot(x-352,y-220);m=[x,y];}}if(!m)return null;T.vai(...m);for(const w of actors.filter(w=>w.id&&!w.follow)){if(T.poe(w.id,m[0]+15,m[1],'para',60,0))return {id:w.id,x:m[0],y:m[1]};}return null;});
 assert(fixture,'nearby actual Pokémon fixture');
 await neutral();await press(0);await p.clock.runFor(200);
 let s=await state();assert(s&&s.id===fixture.id,'actual closest Pokémon selected '+JSON.stringify([fixture,s]));assert(s.acao&&await focus(),'visible initial selection including after mobile pointer modality');
 const order=await p.evaluate(()=>{const r=document.querySelector('.gp-roda');return [...r.querySelectorAll('.pr-faz'),...r.querySelectorAll('.pr-nome[role=button]')].map(e=>e.dataset.gpKey);});assert(order.length>=2,'multiple real actions');
 // Every offered action can be selected using released D-pad edges, in a complete cycle.
 for(let i=0;i<order.length;i++){assert.equal((await state()).acao,order[i]);assert(await focus());if(process.env.FOTO)await p.screenshot({path:path.join(process.env.FOTO,(desktop?'pc':'mobile')+'-'+i+'.png')});await press(15);}
 assert.equal((await state()).acao,order[0],'D-pad wrap');
 await press(14);assert.equal((await state()).acao,order.at(-1));await stick(1,0);assert.equal((await state()).acao,order[0]);
 // Analog cycle reaches all same targets, regardless of rotated physical wheel layout.
 for(let i=0;i<order.length;i++){assert.equal((await state()).acao,order[i]);await stick(0,1);}assert.equal((await state()).acao,order[0]);await stick(0,-1);assert.equal((await state()).acao,order.at(-1));
 // The exact action survives dynamic rebuilding of the wheel (asynchronous portraits and action availability).
 await p.evaluate(()=>ranchoV3Teste.rodaReconstroi());assert.equal((await state()).acao,order.at(-1));assert(await focus());
 // Confirm each offered control exactly once without invoking world effects: capture real clicked target.
 // This checks actual button identity; real action semantics below use original uncancelled callbacks.
 await p.evaluate(()=>{window.chosen=[];window.spyRoda=e=>{const b=e.target.closest('.gp-roda [data-gp-key]');if(!b)return;window.chosen.push(b.dataset.gpKey);e.stopImmediatePropagation();e.preventDefault();};document.addEventListener('click',window.spyRoda,true);});
 for(const key of order){for(let j=0;j<order.length&&(await state()).acao!==key;j++)await press(15);assert.equal((await state()).acao,key);await press(0,450);assert.equal(await p.evaluate(()=>window.chosen.at(-1)),key);assert.equal(await p.evaluate(k=>window.chosen.filter(x=>x===k).length,key),1,'one edge one click');}
 // A disappearing action must not silently become a different confirmed action.
 for(let j=0;j<order.length&&(await state()).acao!=='seguir';j++)await press(15);
 assert.equal((await state()).acao,'seguir');await neutral();
 await p.evaluate(q=>{ranchoV3Teste.vai(q.x+160,q.y);ranchoV3Teste.rodaReconstroi();},fixture);await p.clock.runFor(100);
 assert.equal((await state()).id,fixture.id);assert.equal((await state()).acao,null,'removed action clears selection rather than choosing substitute');
 const before=await p.evaluate(()=>window.chosen.length);await press(0);assert.equal(await p.evaluate(()=>window.chosen.length),before,'A only establishes a new selection');
 await press(1);assert.equal(await state(),null,'B/circle returns without action');await neutral();
 await p.evaluate(q=>{document.removeEventListener('click',window.spyRoda,true);ranchoV3Teste.vai(q.x,q.y);ranchoV3Teste.poe(q.id,q.x+15,q.y,'para',60,0);},fixture);
 await p.clock.runFor(100);await press(0);assert.equal((await state()).id,fixture.id);
 // Actual action and real outcome: only this Pokémon follows; then release it. No click spy.
 for(let j=0;j<8&&(await state()).acao!=='seguir';j++)await press(15);assert.equal((await state()).acao,'seguir');await press(0,350);await p.clock.runFor(900);
 assert(await p.evaluate(id=>ranchoV3Teste.morador(id).segue,fixture.id),'real Vem comigo applies to bound Pokémon');
 await neutral();await p.evaluate(q=>ranchoV3Teste.poe(q.id,q.x+15,q.y,'para',60,0),fixture);await p.clock.runFor(100);await press(0);assert.equal((await state()).id,fixture.id);
 const junto=await p.evaluate(()=>[...document.querySelectorAll('.gp-roda .pr-faz'),...document.querySelectorAll('.gp-roda .pr-nome[role=button]')].map(e=>e.dataset.gpKey));assert(junto.includes('soltar'));
 // Follower wheel: reach every additional offered action, including a legal move if present.
 const vi=new Set();for(let i=0;i<junto.length;i++){vi.add((await state()).acao);await stick(1,0);}assert.deepEqual([...vi].sort(),junto.slice().sort());
 for(let j=0;j<8&&(await state()).acao!=='ficha';j++)await press(15);assert.equal((await state()).acao,'ficha');await press(0);await p.clock.runFor(250);assert.equal(await p.locator('#rancho-ficha[open]').count(),1,'A opens exact existing Ficha');
 await press(1);await p.clock.runFor(100);assert.equal(await p.locator('#rancho-ficha[open]').count(),0,'B closes Ficha');await neutral();
 assert.equal((await state()).id,fixture.id,'Ficha returns focus to same existing wheel');
 for(let j=0;j<8&&(await state()).acao!=='soltar';j++)await stick(1,0);assert.equal((await state()).acao,'soltar');await press(0);await p.clock.runFor(200);
 assert.equal(await p.evaluate(id=>ranchoV3Teste.morador(id).segue,fixture.id),false,'real Até logo releases exact Pokémon');
 await neutral();
 assert.deepEqual(errors,[]);console.log('OK INPUT-03 '+(desktop?'Xbox desktop':'DualSense mobile')+': '+order.join(', ')+' — every action, D-pad/analog cycle, stable focus, single confirmation, cancel.');
 }finally{await c.close();}
}
module.exports=async b=>{await qa(b,true);await qa(b,false);};
if(require.main===module)(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{await module.exports(b);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
