// INPUT-01 Chromium integration (synthetic standard gamepads only; no hardware claim).
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
async function gamepadQA(browser,{desktop=false,quadroOnly=false}={}){
 const ctx=await browser.newContext({viewport:desktop?{width:1280,height:800}:{width:844,height:460},hasTouch:!desktop,isMobile:!desktop,deviceScaleFactor:1,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
 try{
  p.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(()=>{let seed=91823;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'INPUT01-TEST'});}};window.input01=[];Object.defineProperty(navigator,'getGamepads',{value:()=>window.input01,configurable:true});});
  await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});
  await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste'+(desktop?'':'&modo-jogo')+'#campo');
  await p.bringToFront();
  await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:INPUT01-TEST'&&ranchoV3Teste.trainer()&&ranchoV3Teste.visible().length>1);
  await p.clock.runFor(900);
  // Real time between Playwright calls must not race a button edge or the simulated frame clock.
  await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now()+1500)));
  const pad=(axes=[0,0],down=[],id='Xbox Wireless Controller',index=0)=>({index,id,mapping:'standard',connected:true,axes,buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:down.includes(i)?1:0}))});
  const set=async(pads,ms=100)=>{await p.evaluate(v=>window.input01=v,pads);await p.clock.runFor(ms);};
  const neutral=async(id='Xbox Wireless Controller')=>set([pad([0,0],[],id)]);
  const pos=()=>p.evaluate(()=>ranchoV3Teste.trainer());
  const state=()=>p.evaluate(()=>ranchoV3Teste.gamepad());
  const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const panelBack=async(selector,label)=>{
    const diag=()=>p.evaluate(()=>({sample:ranchoV3Teste.gamepad(),focus:document.hasFocus(),active:document.activeElement?.outerHTML.slice(0,120),camera:!!document.querySelector('.mapa-box').camLivre,dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.id||d.className)}));
    await neutral();
    // The actual loop must observe a neutral sample in the new context before the button edge.
    for(let t=0;t<600&&!(await state()).armed;t+=50)await p.clock.runFor(50);
    assert((await state()).armed,label+' não rearmou após neutro '+JSON.stringify(await diag()));
    await set([pad([0,0],[1])]);
    // A single press, held until the UI settles. No retry/repress or synthetic DOM close.
    for(let t=0;t<300&&await p.locator(selector).count();t+=50)await p.clock.runFor(50);
    assert.equal(await p.locator(selector).count(),0,label+' '+JSON.stringify(await diag()));
    await neutral();
  };
  const quadro=async()=>{
    await p.locator('.quadro-bt').evaluate(e=>e.click());await p.clock.runFor(200);
    assert.equal(await p.locator('.quadro-hoje[open]').count(),1,'quadro real aberto');
    await panelBack('.quadro-hoje[open]','B fecha Hoje no rancho');
  };
  if(quadroOnly){
    await neutral();await set([pad([0,0],[1])]);await neutral();assert.equal((await state()).owner,0);
    await p.locator('[data-ir=centro]').evaluate(e=>e.click());await p.clock.runFor(500);
    // Repeated opens with a late world/camera transition: UI remains closable without motion.
    for(let i=0;i<4;i++){
      await p.evaluate(b=>document.querySelector('.mapa-box').camLivre=b,i%2===1);
      await p.clock.runFor(100);await quadro();
    }
    await p.evaluate(()=>document.querySelector('.mapa-box').camLivre=false);
    assert.deepEqual(errors,[]);console.log('OK INPUT-01 '+(desktop?'desktop':'mobile')+': Quadro real 4x, câmera livre, B único e neutro observado.');return;
  }

  const clareira=()=>p.evaluate(()=>{const T=ranchoV3Teste,E=T.trainer(),actors=T.visible().filter(W=>!(W.x===E.x&&W.y===E.y)&&!W.hidden),ok=(x,y)=>T.pode(x,y)&&!actors.some(W=>Math.hypot(W.x-x,W.y-y)<34);let m=null,md=1e9;for(let x=100;x<610;x+=8)for(let y=100;y<340;y+=8){let l=1;for(let a=0;a<8&&l;a++)for(let r=4;r<=42&&l;r+=8)if(!ok(x+Math.cos(a*Math.PI/4)*r,y+Math.sin(a*Math.PI/4)*r))l=0;const d=Math.hypot(x-352,y-220);if(l&&d<md){md=d;m=[x,y];}}if(m)T.vai(m[0],m[1]);return m;});
  assert(await clareira(),'campo com clareira para entrada física');
  await neutral();let a=await pos();
  await set([pad([1,0])],300);let b=await pos();
  assert(b.x-a.x>8&&Math.abs(b.y-a.y)<3,'move para direita pelo controle '+JSON.stringify([a,b,await state()]));
  assert.equal((await state()).owner,0);await neutral();let stopped=await pos();await p.clock.runFor(180);assert(delta(await pos(),stopped)<.7,'soltou, parou');
  assert(await clareira());a=await pos();await set([pad([1,1])],300);b=await pos();
  assert(b.x>a.x+5&&b.y>a.y+5&&delta(a,b)<30,'diagonal normalizada '+JSON.stringify([a,b]));await neutral();
  assert(await clareira());a=await pos();await set([pad([0,0],[14])],220);b=await pos();assert(b.x<a.x-7,'D-pad esquerdo funciona');await neutral();
  // Teclado e touch conservam prioridade, sem somar diagonal física, e rearmam somente após soltar.
  assert(await clareira());await p.keyboard.down('ArrowUp');await set([pad([1,0])],220);a=await pos();await p.clock.runFor(180);b=await pos();
  assert(b.y<a.y-5&&Math.abs(b.x-a.x)<3,'teclado prevalece sobre físico');await p.keyboard.up('ArrowUp');a=await pos();await p.clock.runFor(300);assert(delta(await pos(),a)<1,'físico mantido não retoma após teclado');await neutral();
  // Joystick de toque real por CDP, usando a mesma interface do teste existente.
  const j=await p.locator('.mapa-box .mj-joy').first().evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
  const cdp=await ctx.newCDPSession(p);assert(await clareira());a=await pos();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:j.x,y:j.y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:j.x-38,y:j.y}]});
  await set([pad([0,1])],250);b=await pos();await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert(b.x<a.x-5&&Math.abs(b.y-a.y)<3,'toque prevalece sobre físico '+JSON.stringify([a,b]));await p.clock.runFor(240);a=await pos();await p.clock.runFor(200);assert(delta(await pos(),a)<1,'físico mantido não retoma após toque');await neutral();
  // Menu HOME existente em modo jogo e fechamento pelo botão B sem atravessar o modal.
  await set([pad([0,0],[9])]);assert.equal(await p.locator('#mj-folha[open]').count(),1,'Menu abre áreas no HOME');await p.clock.runFor(240);
  a=await pos();await set([pad([1,0])],250);assert(delta(await pos(),a)<1,'movimento físico não atravessa modal');
  await neutral();await set([pad([0,0],[1])]);assert.equal(await p.locator('#mj-folha[open]').count(),0,'B fecha áreas');
  await set([pad([1,0],[1])],250);assert(delta(await pos(),a)<1,'botão/direção mantidos não retomam após modal');await neutral();
  // Contexto do mapa existente, aberto por toque/DOM, também reconhecido.
  await p.locator('.mapa-btn').evaluate(e=>e.click());await p.clock.runFor(60);
  await p.locator('.mj-mapa').evaluate(e=>e.click());await p.clock.runFor(200);assert.equal(await p.locator('#rancho-mapa[open]').count(),1);
  await panelBack('#rancho-mapa[open]','B fecha mapa real');
  // O Diário, ficha e catálogo de expedições usam os próprios callbacks de fechamento.
  await p.locator('.diario-btn').evaluate(e=>e.click());await p.clock.runFor(200);assert.equal(await p.locator('#rancho-diario[open]').count(),1);
  await panelBack('#rancho-diario[open]','B fecha diário real');
  const fichaId=await p.evaluate(()=>ranchoV3Teste.visible().find(W=>W.id&&!W.hidden)?.id);assert(fichaId);assert(await p.evaluate(i=>ranchoV3Teste.ficha(i),fichaId));
  await p.clock.runFor(250);assert.equal(await p.locator('#rancho-ficha[open]').count(),1);await panelBack('#rancho-ficha[open]','B fecha ficha real');
  await p.locator('.exped-btn').evaluate(e=>e.click());await p.clock.runFor(300);assert.equal(await p.locator('#rancho-exped[open]').count(),1);
  await panelBack('#rancho-exped[open]','B fecha catálogo real');
  // Camera guard and blur release: no physical movement during gesture/inertia.
  assert(await clareira());a=await pos();await p.evaluate(()=>document.querySelector('.mapa-box').camLivre=true);
  await set([pad([1,0])],230);assert(delta(await pos(),a)<1,'câmera livre bloqueia movimento físico');await p.evaluate(()=>document.querySelector('.mapa-box').camLivre=false);
  await p.clock.runFor(200);assert(delta(await pos(),a)<1,'retomar após câmera exige neutro');await neutral();
  await set([pad([1,0])],120);await p.evaluate(()=>window.dispatchEvent(new Event('blur')));a=await pos();await p.clock.runFor(180);assert(delta(await pos(),a)<1,'blur rearma o controle');await neutral();
  // Actual scene change via the existing area navigation, while stick held.
  await set([pad([1,0])],100);await p.locator('[data-ir=centro]').evaluate(e=>e.click());await p.clock.runFor(100);
  a=await pos();await p.clock.runFor(240);assert.equal(await p.evaluate(()=>location.hash),'#centro');assert(delta(await pos(),a)<1,'mudança de cena bloqueia direção mantida');await neutral();
  await quadro();
  await p.evaluate(()=>document.querySelector('.mapa-box').camLivre=true);await quadro();await p.evaluate(()=>document.querySelector('.mapa-box').camLivre=false);await neutral();
  await p.locator('[data-ir=campo]').evaluate(e=>e.click());await p.clock.runFor(250);await neutral();
  // A interage com Pokémon próximo; foco na roda e B volta, sem se mover. Fixar sinteticamente um morador.
  assert(await clareira());const id=await p.evaluate(()=>{const T=ranchoV3Teste,E=T.trainer();const w=T.visible().find(W=>W.id&&!W.hidden&&!W.follow);if(!w)return null;return T.poe(w.id,E.x+35,E.y,'para',60,0)?w.id:null;});assert(id,'morador para interagir');await p.clock.runFor(80);
  await set([pad([0,0],[0])]);assert.equal(await p.locator('.menu-nome').count(),1,'A abre roda de ações');assert(await p.evaluate(()=>document.querySelector('.menu-nome').contains(document.activeElement)));
  await set([pad([0,0],[0])],200);assert.equal(await p.locator('.menu-nome').count(),1,'A mantido não aciona a opção');
  await neutral();await set([pad([0,0],[1])]);assert.equal(await p.locator('.menu-nome').count(),0,'B fecha roda');await neutral();
  // Desconexão, reconexão com botão mantido, outro controle e mapping desconhecido.
  assert(await clareira());await set([pad([1,0])],140);await set([],100);a=await pos();
  await p.clock.runFor(200);assert(delta(await pos(),a)<.7,'desconectou, parou');
  await set([pad([1,0])],200);assert(delta(await pos(),a)<1,'reconectado com eixo mantido não anda');await neutral();await set([pad([1,0])],130);assert((await pos()).x>a.x+3);await neutral();
  a=await pos();await set([pad([0,0]),pad([1,0],[],'DualSense Wireless Controller',1)],200);assert(delta(await pos(),a)<1,'segundo controle não toma posse');await set([]);
  await neutral('DualSense Wireless Controller');a=await pos();await set([pad([1,0],[],'DualSense Wireless Controller')],180);assert((await pos()).x>a.x+3);assert.equal((await state()).profile,'playstation');await set([]);
  await set([{...pad([1,0],[0]),mapping:''}],180);assert.equal(await p.locator('.menu-nome').count(),0,'mapping não padrão sem ação');await set([]);
  // Modal desconhecido nunca é confirmado, nem físico move o campo.
  await p.evaluate(()=>{const d=document.createElement('dialog');d.id='input-nao-conhecido';d.innerHTML='<button>Não acionar</button>';window.inputClicks=0;d.firstChild.onclick=()=>window.inputClicks++;document.body.appendChild(d);d.showModal();});
  await neutral();a=await pos();await set([pad([1,0],[0])],220);assert.equal(await p.evaluate(()=>window.inputClicks),0);assert(delta(await pos(),a)<1);
  await p.evaluate(()=>{document.querySelector('#input-nao-conhecido').close();document.querySelector('#input-nao-conhecido').remove();});await p.clock.runFor(200);assert(delta(await pos(),a)<1,'sair de modal desconhecido exige neutro');await neutral();
  assert.deepEqual(errors,[],'sem erros de página');console.log('OK INPUT-01 Chromium: Xbox/DualSense standard sintéticos, movimento/diagonal/D-pad, teclado/toque, HOME/roda/escopos, desconectar/reconectar.');
 }finally{await ctx.close();}
}
module.exports=async function(browser){await gamepadQA(browser);await gamepadQA(browser,{desktop:true,quadroOnly:true});};
if(require.main===module)(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{await module.exports(b);}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
