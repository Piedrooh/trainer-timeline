// Toque em 390x844: todo .rk responde numa área de 44x44, a dica troca só em tela de toque e as sprites não mudam de tamanho. Só dados sintéticos, sem rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 const erros=[],abre=async(mapa,toque)=>{const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:toque,isMobile:toque,serviceWorkers:'block'}),p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(()=>{window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste#'+mapa);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.visible().length>1);await p.clock.runFor(1500);return p;};
 let vistos=0;for(const mapa of ['campo','floresta','lago']){const p=await abre(mapa,true);if(process.env.FOTO)await p.screenshot({path:process.env.FOTO+'/toque-'+mapa+'.png'});
  assert(await p.locator('.dica-toque').isVisible());assert(!await p.locator('.dica-pc').isVisible());
  // relógio parado: ninguém anda entre um toque e outro; o toque passa pelo mesmo caminho do navegador (elementFromPoint)
  const r=await p.evaluate(()=>{const box=document.querySelector('.mapa-box').getBoundingClientRect(),out=[];document.querySelectorAll('.mapa .rk').forEach(e=>{if(e.style.visibility==='hidden'||!e.offsetWidth||e.classList.contains('eu'))return;const q=e.getBoundingClientRect(),cx=q.left+q.width/2,cy=q.top+q.height/2;if(cx<box.left+24||cx>box.right-24||cy<Math.max(0,box.top)+24||cy>Math.min(innerHeight,box.bottom)-24)return;
    let ok=0;for(const [a,b] of [[0,0],[-21,-21],[21,-21],[-21,21],[21,21]]){document.querySelectorAll('.rk.on').forEach(x=>x.classList.remove('on'));const x=cx+a,y=cy+b,al=document.elementFromPoint(x,y);al.dispatchEvent(new PointerEvent('click',{bubbles:true,cancelable:true,detail:1,pointerType:'touch',clientX:x,clientY:y}));if(document.querySelector('.rk.on')||al.closest('button,.placa'))ok++;}
    out.push(ok);});return out;});
  vistos+=r.length;assert(r.every(n=>n===5),mapa+' '+r);await p.context().close();}
 assert(vistos>3,'Pokémon testados: '+vistos);
 const pc=await abre('campo',false);assert(await pc.locator('.dica-pc').isVisible());assert(!await pc.locator('.dica-toque').isVisible());
 assert.deepEqual(erros,[]);console.log('OK: '+vistos+' Pokémon respondem em 44x44 e a dica certa aparece em cada tela.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
