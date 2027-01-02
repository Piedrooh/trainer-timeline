'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
async function qa(browser,desktop){
 const c=await browser.newContext({viewport:desktop?{width:1280,height:800}:{width:844,height:460},hasTouch:!desktop,isMobile:!desktop,serviceWorkers:'block'}),p=await c.newPage(),errors=[];
 try{
 p.on('pageerror',e=>errors.push(e.message));
 await c.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
 await p.addInitScript(()=>{if(window===parent){let seed=91823;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'DOJO-INPUT02-TEST'});}};window.input02=[];}Object.defineProperty(navigator,'getGamepads',{value:()=>parent.input02,configurable:true});});
 await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});
 await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste'+(desktop?'':'&modo-jogo')+'#dojo');await p.bringToFront();
 await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:DOJO-INPUT02-TEST'&&ranchoV3Teste.trainer());
 await p.clock.runFor(1200);await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now()+2000)));
 const pad=(axes=[0,0],down=[],id=desktop?'Xbox Wireless Controller':'DualSense Wireless Controller',index=0)=>({index,id,mapping:'standard',connected:true,axes,buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:down.includes(i)?1:0}))});
 const set=async(pads,ms=120)=>{await p.evaluate(v=>window.input02=v,pads);await p.clock.runFor(ms);};
 const neutral=()=>set([pad()],180),press=async(i,ms=120)=>{await neutral();await set([pad([0,0],[i])],ms);};
 const wait=async(test,name,ms=5000)=>{for(let t=0;t<ms;t+=100){if(await test())return;await p.clock.runFor(100);}assert(await test(),name);};
 const count=s=>p.locator(s).count();
 // Actual board interaction via A, positioning only through the existing localhost test seam.
 const near=()=>p.evaluate(()=>{const el=document.querySelector('.mural-bt');ranchoV3Teste.vai(parseInt(el.style.left)+24,parseInt(el.style.top)+68);});
 await near();await neutral();await press(0);await wait(()=>count('.mural .dojo-manual'),'A opens board');
 const dir=await p.evaluate(()=>{const a=document.activeElement.getBoundingClientRect(),b=document.querySelector('.dojo-manual').getBoundingClientRect(),x=b.x+b.width/2-a.x-a.width/2,y=b.y+b.height/2-a.y-a.height/2;return Math.abs(x)>Math.abs(y)?x>0?15:14:y>0?13:12;});
 await press(dir);assert(await p.evaluate(()=>document.activeElement.classList.contains('dojo-manual')),'D-pad focuses manual training');
 await press(0);await wait(()=>count('.dojo-manual-dialog[open] iframe'),'A opens training');
 await wait(()=>p.evaluate(()=>{const f=document.querySelector('.dojo-manual-dialog iframe');return !!f?.contentWindow.__ACTION_DOJO_TEST__&&!!f.contentDocument.querySelector('.fs .f');}),'real iframe ready',20000);
 const f=p.frames().find(x=>x.url().includes('/dojo/arena.html'));assert(f);
 await neutral();
 // First action on mobile may only establish focus; choose an actual opponent with an additional released A.
 await press(0);await p.clock.runFor(300);
 if(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()==='escolha')){await neutral();await press(0);await p.clock.runFor(300);}
 assert.equal(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()),'luta','controller chose rival');
 await neutral();await p.clock.runFor(1500);
 assert.equal(await f.locator('.bt[data-a="soco"] .kb').textContent(),desktop?'RB':'R1');assert.equal(await f.locator('.bt[data-a="dash"] .kb').textContent(),desktop?'LB':'L1');
 const snap=()=>f.evaluate(()=>{const b=__ACTION_DOJO_TEST__.luta();return {p:b.p[0].pos,events:b.events.filter(e=>e.side===0),move:b.p[0].moves.map(m=>m.key),t:b.time};});
 await f.evaluate(()=>{const b=__ACTION_DOJO_TEST__.luta();b.aiEnabled=false;});
 let a=await snap();await set([pad([0,-1])],250);let z=await snap();assert(z.p.y<a.p.y-2,'actual Pokémon movement');await neutral();
 // Diagonal vector, dash with concurrent stick, and basic hit; no trainer input ever leaks from the frame.
 await set([pad([1,1],[4])],180);assert((await snap()).events.some(e=>e.kind==='dash'),'LB/L1 dodge');await neutral();await p.clock.runFor(1400);
 await press(5,350);assert((await snap()).events.some(e=>e.kind==='swing'),'RB/R1 basic hit');await neutral();
 // Four exact move slots and Protect (only a legitimate equipped move), actual engine windup events.
 const moves=await f.evaluate(()=>{let b=__ACTION_DOJO_TEST__.luta();return b.p[0].moves.map(m=>m.key);});
 assert(moves.length>0);
 for(let i=0;i<moves.length;i++){await p.clock.runFor(4500);await press(i);await p.clock.runFor(180);assert((await snap()).events.some(e=>e.kind==='windup'&&e.move===moves[i]),'face button slot '+i+' '+moves[i]);await neutral();}
 // Existing synthetic engine fixture sets only a legal test move, as existing dojo QA does, for defense route.
 await f.evaluate(()=>{const b=__ACTION_DOJO_TEST__.luta();b.p[0].moves=[{key:'protect',ready:0}];});
 await p.clock.runFor(4500);await press(0);await p.clock.runFor(300);assert(await f.evaluate(()=>{const b=__ACTION_DOJO_TEST__.luta();return b.p[0].protectUntil>b.time;}),'Protect activates existing guard');await neutral();
 // An edge queued during hitstop must be discarded if the controller disconnects before the engine advances.
 await p.clock.runFor(4500);const old=(await snap()).events.filter(e=>e.kind==='windup').length;await f.evaluate(()=>__ACTION_DOJO_TEST__.parada(.7));await press(0);await set([]);await p.clock.runFor(1000);assert.equal((await snap()).events.filter(e=>e.kind==='windup').length,old,'disconnect clears pending physical action');
 await neutral(); // Disconnect clears movement; reconnect while held is inert until released.
 await set([pad([1,0])],180);await set([]);a=await snap();await p.clock.runFor(200);z=await snap();assert(Math.abs(z.p.x-a.p.x)<1,'disconnect stops movement');
 await set([pad([-1,0])],220);assert(Math.abs((await snap()).p.x-z.p.x)<1,'held reconnect does not move');await neutral();
 // Force only the end condition (the existing Dojo QA fixture); use physical input for result/replay.
 const before=await p.evaluate(()=>ranchoV3Teste.snapshot().dojo.length);
 await set([pad([0,0],[0])],150);await f.evaluate(()=>__ACTION_DOJO_TEST__.luta().p[1].hp=0);
 await set([pad([0,0],[0])],2600);assert.equal(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()),'fim','held attack cannot confirm result');
 assert.equal(await p.evaluate(()=>ranchoV3Teste.snapshot().dojo.length),before+1,'the existing combat result persisted exactly once');
 await neutral();await p.clock.runFor(500);await press(0);await p.clock.runFor(250);
 if(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()==='fim')){await neutral();await press(0);await p.clock.runFor(300);}
 assert.equal(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()),'luta','A replays from real result panel');
 await neutral();await p.clock.runFor(1300);
 // Menu/Options abandons fight, held cannot close next screen. B then returns to ranch.
 await press(9,250);assert.equal(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()),'escolha');await set([pad([0,0],[9])],400);assert(await count('.dojo-manual-dialog'),'held Menu cannot leave selection');
 await neutral();await p.clock.runFor(600);await press(1);await wait(async()=>!(await count('.dojo-manual-dialog')),'B returns from choice to ranch');
 // Tournament is the actual existing spectator event, not an invented action tournament.
 await neutral();await near();await press(0);await wait(()=>count('.mural .dojo-manual'),'board reopened');await press(0);await neutral();
 await wait(()=>count('.tor-chave[open]'),'tournament bracket opens',45000);
 // Start button is initially focused, move to a participant via D-pad. Confirm highlights selection.
 const choiceDir=await p.evaluate(()=>{const a=document.activeElement.getBoundingClientRect(),b=[...document.querySelectorAll('.tor-chave .tc:not([disabled])')].find(e=>e.tagName==='BUTTON').getBoundingClientRect(),x=b.x+b.width/2-a.x-a.width/2,y=b.y+b.height/2-a.y-a.height/2;return Math.abs(x)>Math.abs(y)?x>0?15:14:y>0?13:12;});
 await press(choiceDir);assert(await p.evaluate(()=>document.activeElement.matches('.tc')),'bracket focus participant');await press(0);assert(await p.evaluate(()=>ranchoV3Teste.torneio().seu),'select cheer target');
 // Native focus via controller directional nav may take multiple steps to start; no DOM activation.
 for(let i=0;i<5&&!await p.evaluate(()=>document.activeElement.matches('.tb'));i++)await press(13);
 assert(await p.evaluate(()=>document.activeElement.matches('.tb')),'bracket start focus');await press(0);await neutral();await wait(async()=>!(await count('.tor-chave[open]')),'start bracket');
 // Pause and resume are real persisted tournament operations.
 await press(1);await wait(()=>p.evaluate(()=>ranchoV3Teste.torneio()===null),'B pauses tournament');
 await neutral();await near();await press(0);await wait(()=>count('.mural'),'continue board');assert(/Continuar/.test(await p.locator('.mural .um').textContent()));await press(0);await neutral();await wait(()=>count('.tor-chave[open]'),'resume bracket',45000);
 await press(0);await neutral();await wait(async()=>!(await count('.tor-chave[open]')),'resume match');
 // Actual tournament runs to next bracket; skip is offered only when existing button says Pular.
 let wins=0,torcidas=0;
 for(let i=0;i<140;i++){const q=await p.evaluate(()=>({t:ranchoV3Teste.torneio(),brilha:!!document.querySelector('.brilha'),skip:[...document.querySelectorAll('.dica-jogo button')].some(b=>b.textContent==='Pular'||b.textContent==='Ver a chave'),panel:!!document.querySelector('.tor-chave[open]')}));if(!q.t)break;wins=q.t.win.length;if(wins===7&&q.panel)break;if(q.panel)await press(0);else if(q.brilha){await set([pad([0,0],[0])],100);torcidas++;}else if(q.skip)await press(2);else await p.clock.runFor(800);await neutral();}
 assert.equal(wins,7,'actual tournament completed all seven bracket matches');
 assert(torcidas>0,'controller applied a cheer during actual fight');
 await press(1);await neutral();assert.deepEqual(errors,[]);
 console.log('OK Dojo controller '+(desktop?'Xbox/desktop':'DualSense/mobile')+': actual action battle, '+moves.length+' equipped moves, dodge/basic/Protect, disconnect, exit, bracket selection/resume, '+wins+' wins.');
 }finally{await c.close();}
}
module.exports=async b=>{await qa(b,true);await qa(b,false);};
if(require.main===module)(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{await module.exports(b);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
