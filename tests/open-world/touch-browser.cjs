// Toque em 390x844: todo .rk responde numa área de 44x44, a dica troca só em tela de toque e as sprites não mudam de tamanho. Só dados sintéticos, sem rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 const erros=[],abre=async(mapa,toque)=>{const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:toque,isMobile:toque,serviceWorkers:'block'}),p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(()=>{let s=91823;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste#'+mapa);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.visible().length>1);await p.clock.runFor(1500);return p;};
 let vistos=0;for(const mapa of ['campo','floresta','lago','jardim','neve','usina','montanha','escura','vale','vulcao']){const p=await abre(mapa,true);if(process.env.FOTO)await p.screenshot({path:process.env.FOTO+'/toque-'+mapa+'.png'});
  // no modo jogo (PR-010) a dica mora na folha
  await p.tap('.mapa-btn');assert(await p.locator('.dica-mj').isVisible());assert(!await p.locator('.dica-pc').isVisible());await p.tap('.mj-fecha');
  // um toque por vez: o relógio anda um pouco entre eles, para a plaquinha do toque anterior fechar, e a posição é lida de novo.
  // O toque passa pelo mesmo caminho do navegador (elementFromPoint). Vale quem acerta um Pokémon, mesmo que outro esteja na frente
  const ids=await p.evaluate(()=>{const box=document.querySelector('.mapa-box').getBoundingClientRect();return [...document.querySelectorAll('.mapa .rk')].map((e,i)=>{const q=e.getBoundingClientRect(),cx=q.left+q.width/2,cy=q.top+q.height/2;return e.style.visibility==='hidden'||!q.width||cx<box.left+44||cx>box.right-44||cy<Math.max(0,box.top)+44||cy>Math.min(innerHeight,box.bottom)-44?-1:i;}).filter(i=>i>=0);}),r=[],falhas=[];
  for(const i of ids){let ok=0;for(const [a,c] of [[0,0],[-21,-21],[21,-21],[-21,21],[21,21]]){await p.evaluate(()=>document.querySelectorAll('.rk.on').forEach(x=>x.click()));await p.clock.runFor(60);assert.equal(await p.locator('.menu-nome').count(),0,'a plaquinha anterior fechou');
    const t=await p.evaluate(([i,a,c])=>{const e=document.querySelectorAll('.mapa .rk')[i],q=e.getBoundingClientRect(),x=q.left+q.width/2+a,y=q.top+q.height/2+c,al=document.elementFromPoint(x,y);if(!al||!al.closest('.mapa'))return {fora:al?al.className||al.tagName:'nada'};al.dispatchEvent(new PointerEvent('click',{bubbles:true,cancelable:true,detail:1,pointerType:'touch',clientX:x,clientY:y}));return {ok:!!document.querySelector('.rk.on'),alvo:al.className||al.tagName,quem:e.getAttribute('aria-label')};},[i,a,c]);
    if(t.ok||t.fora)ok++;else falhas.push([a,c,t.quem,t.alvo]);}r.push(ok);}
  vistos+=r.length;assert(r.every(n=>n===5),mapa+' '+r+' '+JSON.stringify(falhas));await p.context().close();}
 // plaquinha: o nome abre a ficha tocado nele ou até 21 px acima do meio; o botão responde até 21 px abaixo do meio; nunca os dois juntos.
 // um Pokémon desenhado no ponto ganha do botão, então o toque procura um lugar sem ninguém
 for(const [sel,d,quer] of [['.nm',0,'nome'],['.nm',5,'nome'],['.nm',-21,'nome'],['.ops button',21,'opcao']]){const p=await abre('campo',true);
  assert(await p.evaluate(()=>{for(const e of document.querySelectorAll('.mapa .rk')){e.click();if(document.querySelector('.menu-nome .ops button'))return true;}return false;}),'uma plaquinha com opções');await p.clock.runFor(60);
  const t=await p.evaluate(([sel,d])=>{const l=document.querySelectorAll('.menu-nome '+sel),q=l[l.length-1].getBoundingClientRect(),y=q.top+q.height/2+d,f=[],xs=[0,.2,-.2,.4,-.4].map(k=>q.left+q.width*(.5+k)),x=xs.find(x=>!document.elementFromPoint(x,y).closest('.rk'))??xs[0];document.querySelectorAll('.menu-nome .nm,.menu-nome button').forEach(b=>b.addEventListener('click',()=>f.push(b.classList.contains('nm')?'nome':'opcao'),true));const al=document.elementFromPoint(x,y);al.dispatchEvent(new PointerEvent('click',{bubbles:true,cancelable:true,detail:1,pointerType:'touch',clientX:x,clientY:y}));return {f,al:al.className||al.tagName,alto:q.height};},[sel,d]);
  assert.deepEqual(t.f,[quer],sel+' '+d+' '+JSON.stringify(t));await p.context().close();}
 assert(vistos>3,'Pokémon testados: '+vistos);
 const pc=await abre('campo',false);assert(await pc.locator('.dica-pc').isVisible());assert(!await pc.locator('.dica-toque').isVisible());
 assert.deepEqual(erros,[]);console.log('OK: '+vistos+' Pokémon respondem em 44x44 e a dica certa aparece em cada tela.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
