// O rancho no WebKit, o motor do Safari: abre os 13 mapas em pé, deitado e no computador, os painéis, o som e a abertura do beta.
// Só dados sintéticos, sem rede. MOTOR=chromium abre no motor do Chrome, para comparar. TELA=em-pe|deitado|computador roda uma parte; FOTO=pasta guarda as telas. Não substitui um iPhone de verdade.
const motor=process.env.MOTOR||'webkit',navegador=require('playwright')[motor],fs=require('node:fs'),path=require('node:path');
const stage=process.env.RAIZ||path.resolve(__dirname,'../..'),FOTO=process.env.FOTO,TELA=process.env.TELA;
const MAPAS=['campo','centro','floresta','dojo','celeiro','jardim','escura','lago','montanha','neve','vale','vulcao','usina'];
const TELAS={'em-pe':[390,844,true],'deitado':[844,390,true],'computador':[1280,800,false]};
(async()=>{const b=await navegador.launch();let falhas=0;console.log(motor+' '+b.version());
 for(const [n,[w,h,toque]] of Object.entries(TELAS).filter(([n])=>!TELA||TELA===n)){
  const erros=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:toque,isMobile:toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block'}),p=await ctx.newPage();
  p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|access control|ERR_FAILED/i.test(m.text()))erros.push('console: '+m.text());});
  /* no WebKit o teste também intercepta as imagens blob:, e barrar uma delas daria um erro que o jogo não tem */await ctx.route(u=>u.protocol!=='blob:',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(()=>{if(location.protocol==='about:')return;localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});
  const cena=async(nome,fn)=>{erros.length=0;try{await fn();if(erros.length)throw Error(erros.slice(0,3).join(' | '));console.log('OK '+n+': '+nome);}catch(e){falhas++;console.error('FALHOU '+n+': '+nome+' :: '+e.message.slice(0,500));}if(FOTO)await p.screenshot({path:FOTO+'/'+motor+'-'+n+'-'+nome.replace(/\W+/g,'-')+'.jpg',type:'jpeg',quality:60,scale:'css'}).catch(()=>{});};
  const vai=async m=>{await p.goto('about:blank');await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&aves=0&rancho-teste#'+m);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.visible().length>0,null,{timeout:30000});await p.waitForTimeout(900);};
  for(const m of MAPAS)await cena('mapa '+m,async()=>{await vai(m);const r=await p.evaluate(()=>{const q=document.querySelector('.mapa').getBoundingClientRect();return {w:q.width,h:q.height,anda:ranchoV3Teste.visible().filter(W=>!W.hidden).length,sobra:document.documentElement.scrollWidth-innerWidth};});if(!r.w||!r.h||!r.anda)throw Error('mapa vazio '+JSON.stringify(r));if(r.sobra>1)throw Error('página mais larga que a tela em '+r.sobra+' px');});
  for(const [nome,s] of [['painel do Diario','.diario-btn'],['painel das Expedicoes','.exped-btn']])await cena(nome,async()=>{await vai('campo');const x=p.locator(s).first();toque?await x.tap():await x.click();await p.waitForSelector('dialog[open]',{timeout:8000});await p.waitForTimeout(500);});
  await cena('som liga e toca',async()=>{await vai('campo');const x=p.locator('.reserva .som').first();toque?await x.tap():await x.click();await p.waitForTimeout(3000);if(await x.getAttribute('aria-pressed')!=='true')throw Error('o botão não ligou');});
  await cena('abertura do beta',async()=>{await p.goto('https://test.local/beta/index.html');await p.waitForTimeout(3000);if(!await p.locator('#login-screen').count())throw Error('sem abertura');});
  await ctx.close();
 }
 await b.close();console.log(falhas?falhas+' falha(s)':'Tudo certo');if(falhas)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
