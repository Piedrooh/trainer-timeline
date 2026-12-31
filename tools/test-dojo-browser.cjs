/* Treino de ação do Dojo dentro do rancho, no Chromium: abre pelo mural, luta com teclado ou com joystick e botões, grava uma vez, sai, e fecha ao trocar de conta.
   Uso: node tools/test-dojo-browser.cjs [pc|celular|deitado|pequeno]  (sem nada, roda os quatro). CHROMIUM=caminho para outro navegador; FOTO=pasta para guardar as telas. */
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT||'playwright');
const root=path.resolve(process.env.RAIZ||path.join(__dirname,'..')),mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png',webp:'image/webp',woff2:'font/woff2',svg:'image/svg+xml',mp3:'audio/mpeg'};
const serv=http.createServer((q,r)=>{const p=path.resolve(root,'.'+decodeURIComponent(new URL(q.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){r.writeHead(404).end();return;}r.setHeader('Content-Type',mime[p.split('.').pop()]||'application/octet-stream');fs.createReadStream(p).pipe(r);});
const MODOS={pc:{viewport:{width:1280,height:800}},celular:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2},deitado:{viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2},pequeno:{viewport:{width:320,height:568},hasTouch:true,isMobile:true,deviceScaleFactor:2}};
const quais=process.argv.slice(2).filter(k=>MODOS[k]);
async function roda(b,url,modo){
 const toque=modo!=='pc',erros=[],x=await b.newContext({...MODOS[modo],serviceWorkers:'block',locale:'pt-BR',timezoneId:'America/Sao_Paulo'}),p=await x.newPage();p.on('pageerror',e=>erros.push(e.message));
 await p.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():/firestore\.googleapis\.com.*\/documents\//.test(r.request().url())?r.fulfill({contentType:'application/json',body:'{"documents":[]}'}):r.abort());
 await p.addInitScript(()=>{if(window!==parent)return;localStorage.setItem('reserva-eu','piedro');const l=[];window.__troca=v=>l.forEach(f=>f(v));window.TTFB={init(){},quem(fn){l.push(fn);fn({uid:'dojo-qa-a'});}};});
 await p.goto(url+'/rancho.html?rancho-teste&hora=10&clima=limpo#dojo');await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:dojo-qa-a',null,{timeout:30000});await p.waitForTimeout(400);
 const foto=async n=>{if(process.env.FOTO){fs.mkdirSync(process.env.FOTO,{recursive:true});await p.screenshot({path:path.join(process.env.FOTO,`dojo-${modo}-${n}.jpg`),type:'jpeg',quality:70});}};
 const entra=async()=>{await p.evaluate(()=>document.querySelector('.mural-bt').click());await p.waitForSelector('.dojo-manual');await p.evaluate(()=>document.querySelector('.dojo-manual').click());await p.waitForSelector('dialog.dojo-manual-dialog[open] iframe[title="Dojo de ação"]');
  await p.waitForFunction(()=>{const f=document.querySelector('.dojo-manual-dialog iframe');return f.contentWindow.__ACTION_DOJO_TEST__&&f.contentDocument.querySelector('.pn .fs .f');},null,{timeout:20000});return p.frames().find(f=>f.url().includes('/dojo/arena.html'));};
 const guarda=()=>p.evaluate(()=>{const s=ranchoV3Teste.snapshot();return {dojo:s.dojo.length,treinos:s.dojo,res:s.residents,bonds:Object.values(s.bonds),chaves:Object.keys(localStorage).sort()};});
 let antes=await guarda();let f=await entra();
 const cheia=await p.evaluate(()=>{const r=document.querySelector('.dojo-manual-dialog').getBoundingClientRect();return [r.left,r.top,r.width-innerWidth,r.height-innerHeight].map(Math.round);});assert.deepEqual(cheia,[0,0,0,0],'tela cheia');
 /* o painel e os botões cabem na tela */
 const cabe=async q=>{const r=await f.evaluate(q=>[...document.querySelectorAll(q)].map(n=>{const r=n.getBoundingClientRect();return [r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,n.className+' '+(n.dataset.a||'')];}).filter(r=>!r[0]),q);assert.deepEqual(r,[],'fora da tela em '+modo);};
 await p.waitForTimeout(500);await cabe('.pn,.pn button');await foto('escolha');
 const cartao=f.locator('.fs .f').first();await (toque?cartao.tap():cartao.click());await f.waitForFunction(()=>__ACTION_DOJO_TEST__.tela()==='luta');await p.waitForTimeout(1300);await cabe('.pl,.bt,#sai,#joy');
 const sobre=await f.evaluate(()=>{const c=[...document.querySelectorAll('.bt')].map(n=>{const r=n.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width/2,n.dataset.a];}),l=[];c.forEach((a,i)=>c.slice(i+1).forEach(b=>{if(Math.hypot(a[0]-b[0],a[1]-b[1])<a[2]+b[2]-1)l.push(a[3]+'/'+b[3]);}));return l;});assert.deepEqual(sobre,[],'botões encostados');
 const x0=await f.evaluate(()=>__ACTION_DOJO_TEST__.luta().p[0].pos);
 if(toque){
  /* dois dedos: joystick segurado e esquiva ao mesmo tempo */
  const j=await f.locator('#joy').boundingBox(),d=await f.locator('.bt[data-a="dash"]').boundingBox(),s=await x.newCDPSession(p),toca=(type,touchPoints)=>s.send('Input.dispatchTouchEvent',{type,touchPoints}),a={x:j.x+64+36,y:j.y+64,id:1};
  await toca('touchStart',[a]);await p.waitForTimeout(150);await toca('touchStart',[a,{x:d.x+d.width/2,y:d.y+d.height/2,id:2}]);await p.waitForTimeout(150);
  const e=await f.evaluate(()=>({v:__ACTION_DOJO_TEST__.entrada(),d:__ACTION_DOJO_TEST__.luta().events.some(e=>e.kind==='dash'&&e.side===0)}));assert(e.v.dx>.5&&e.d,'joystick e esquiva juntos '+JSON.stringify(e));await toca('touchEnd',[]);assert.deepEqual(await f.evaluate(()=>__ACTION_DOJO_TEST__.entrada()),{dx:0,dy:0});
 }else{await p.keyboard.down('d');await p.waitForTimeout(260);await p.keyboard.up('d');const e=await f.evaluate(()=>__ACTION_DOJO_TEST__.luta().p[0].pos);assert(e.x>x0.x+4,'teclado anda');await p.keyboard.press('Space');await p.waitForTimeout(80);assert(await f.evaluate(()=>__ACTION_DOJO_TEST__.luta().events.some(e=>e.kind==='dash'&&e.side===0)),'espaço esquiva');}
 if(toque){ /* os botões mudam no meio da luta (Transform, por exemplo) e o dedo continua no joystick */
  const j=await f.locator('#joy').boundingBox(),s=await x.newCDPSession(p),toca=(type,touchPoints)=>s.send('Input.dispatchTouchEvent',{type,touchPoints}),a={x:j.x+64+36,y:j.y+64,id:1};
  await toca('touchStart',[a]);await f.evaluate(()=>{const b=__ACTION_DOJO_TEST__.luta();b.p[0].moves=b.p[0].moves.slice(0,1);});await f.waitForFunction(()=>document.querySelectorAll('.bt').length===3);await toca('touchMove',[{...a,x:j.x+64-36}]);await p.waitForTimeout(80);assert((await f.evaluate(()=>__ACTION_DOJO_TEST__.entrada())).dx<-.5,'joystick segue o dedo depois de trocar os botões');
  await toca('touchEnd',[]);assert.deepEqual(await f.evaluate(()=>__ACTION_DOJO_TEST__.entrada()),{dx:0,dy:0},'joystick solto');
  if(modo==='celular'){await toca('touchStart',[a]);await p.setViewportSize({width:844,height:390});await p.waitForTimeout(300);await toca('touchEnd',[]);assert.deepEqual(await f.evaluate(()=>__ACTION_DOJO_TEST__.entrada()),{dx:0,dy:0},'virar o celular não prende o joystick');await cabe('.pl,.bt,#sai,#joy');await p.setViewportSize(MODOS[modo].viewport);await p.waitForTimeout(300);await cabe('.pl,.bt,#sai,#joy');}
 }
 /* sair no meio não grava nada */
 await f.evaluate(()=>document.getElementById('sai').click());assert.equal(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()),'escolha');assert.equal((await guarda()).dojo,antes.dojo);
 /* toque dobrado no × e dedo ainda batendo no fim: nenhum dos dois sai do treino sem querer */
 const toca2=async(x,y)=>toque?p.touchscreen.tap(x,y):p.mouse.click(x,y),meio=async q=>{const r=await f.locator(q).boundingBox();return [r.x+r.width/2,r.y+r.height/2];};
 await f.evaluate(()=>document.querySelector('.fs .f').click());await f.waitForFunction(()=>__ACTION_DOJO_TEST__.tela()==='luta');await p.waitForTimeout(400);let m=await meio('#sai');await toca2(...m);await toca2(...m);await p.waitForTimeout(150);assert(await p.evaluate(()=>!!document.querySelector('.dojo-manual-dialog')),'toque dobrado no × saiu do treino');assert.equal(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()),'escolha');
 await p.waitForTimeout(500);m=await meio('#sai');await toca2(...m);await p.waitForFunction(()=>!document.querySelector('.dojo-manual-dialog'),null,{timeout:3000});f=await entra();await p.waitForTimeout(400);
 /* sair logo depois de vencer mostra o fim e a vitória fica gravada */
 {const n=(await guarda()).dojo;await f.evaluate(()=>document.querySelector('.fs .f').click());await f.waitForFunction(()=>__ACTION_DOJO_TEST__.tela()==='luta');await p.waitForTimeout(1200);await f.evaluate(()=>{__ACTION_DOJO_TEST__.luta().p[1].hp=0;});await f.waitForFunction(()=>__ACTION_DOJO_TEST__.luta().result);await f.evaluate(()=>document.getElementById('sai').click());await f.waitForFunction(()=>__ACTION_DOJO_TEST__.tela()==='fim'&&document.querySelectorAll('.lin').length===2,null,{timeout:3000});assert.equal((await guarda()).dojo,n+1,'vitória gravada');await p.waitForTimeout(350);await cabe('.pn,.pn button');await f.evaluate(()=>document.querySelectorAll('.bs button')[1].click());antes=await guarda();}
 /* golpes: cada um com nome, e trocar um deles não passa da tela */
 if(await f.evaluate(()=>!!document.querySelector('.esc .gp:not(:disabled)'))){const nome=await f.evaluate(()=>{const g=document.querySelector('.esc .gp:not(:disabled)');g.click();return g.textContent;});await p.waitForTimeout(300);await cabe('.pn,#sai');const novo=await f.evaluate(()=>{const g=document.querySelector('.gt .gp');g.click();return g.textContent;});assert(novo&&novo!==nome&&await f.evaluate(n=>[...document.querySelectorAll('.esc .gp')].some(g=>g.textContent===n),novo),'golpe trocado');}
 await p.waitForTimeout(350);await cabe('.pn,.pn button');
 /* trocar quem treina pelo quadro: os laços do novo aparecem, e o × sai de primeira */
 await f.evaluate(()=>document.querySelector('.quem').click());await f.evaluate(()=>[...document.querySelectorAll('.gr .f')].find(n=>/Aurum/.test(n.textContent)).click());await f.waitForFunction(()=>/Aurum/.test(document.querySelector('.quem')?.textContent)&&[...document.querySelectorAll('.fs .f')].some(n=>/rival/.test(n.getAttribute('aria-label')||'')),null,{timeout:4000});
 /* voltar do aparelho: na luta volta para a escolha, na escolha sai; e se o navegador fechar o painel sozinho, o rancho retoma */
 const volta=()=>p.evaluate(()=>document.querySelector('.dojo-manual-dialog').dispatchEvent(new Event('cancel',{cancelable:true})));
 await f.evaluate(()=>document.querySelector('.fs .f').click());await f.waitForFunction(()=>__ACTION_DOJO_TEST__.tela()==='luta');await volta();assert.equal(await f.evaluate(()=>__ACTION_DOJO_TEST__.tela()),'escolha');await volta();await p.waitForFunction(()=>!document.querySelector('.dojo-manual-dialog'));
 f=await entra();await p.evaluate(()=>document.querySelector('.dojo-manual-dialog').close());await p.waitForFunction(()=>!document.querySelector('.dojo-manual-dialog'));f=await entra();await p.waitForTimeout(400);
 /* uma luta inteira, jogada pelos botões */
 await f.evaluate(()=>document.querySelector('.fs .f').click());await f.waitForFunction(()=>__ACTION_DOJO_TEST__.tela()==='luta');
 await f.evaluate(()=>{const T=__ACTION_DOJO_TEST__;window.__joga=setInterval(()=>{const b=T.luta();if(!b||b.result||T.tela()!=='luta')return;const [p,o]=b.p,k=(k,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k})),l=Math.hypot(o.pos.x-p.pos.x,o.pos.y-p.pos.y)>24;k('d',l&&o.pos.x>p.pos.x+5);k('a',l&&o.pos.x<p.pos.x-5);k('s',l&&o.pos.y>p.pos.y+5);k('w',l&&o.pos.y<p.pos.y-5);T.pede(o.cast&&o.cast.impactAt-b.time<.22?'dash':'soco');},50);});
 await p.waitForTimeout(4000);await foto('luta');await f.waitForFunction(()=>__ACTION_DOJO_TEST__.tela()==='fim'&&document.querySelectorAll('.lin').length===2,null,{timeout:110000});await f.evaluate(()=>clearInterval(__joga));await p.waitForTimeout(1300);await cabe('.pn,.pn button');await foto('fim');
 const depois=await guarda(),t=depois.treinos.at(-1);assert.equal(depois.dojo,antes.dojo+1,'gravou uma vez');const sobe=id=>depois.res[id].affinity-(antes.res[id]?antes.res[id].affinity:20);assert(sobe(t.winner)>0&&sobe(t.winner)===sobe(t.loser),'amizade igual para os dois '+sobe(t.winner)+' '+sobe(t.loser));
 const laco=depois.bonds.find(q=>[q.a,q.b].includes(t.winner)&&[q.a,q.b].includes(t.loser));assert(laco&&Math.abs(laco.value)>=4);await p.waitForFunction(n=>Object.keys(localStorage).some(k=>/^pokeranch-diario/.test(k)&&localStorage[k].includes('"dojo"')),null,{timeout:8000});assert.deepEqual(depois.chaves.filter(k=>!antes.chaves.includes(k)&&!/^pokeranch-(v3|diario|nuvem|quadro)/.test(k)),[],'nenhum save novo');
 /* resultado repetido ou inventado não conta */
 await f.evaluate(([a,z])=>{for(const o of [{luta:1,vencedor:a,perdedor:z},{luta:2,vencedor:a,perdedor:a},{luta:2,vencedor:'ninguém',perdedor:z}])parent.postMessage({type:'pokeranch-dojo-resultado-v1',rounds:3,...o},location.origin);},[t.winner,t.loser]);await p.waitForTimeout(250);assert.equal((await guarda()).dojo,antes.dojo+1);
 await f.evaluate(()=>[...document.querySelectorAll('.bs button')].at(-1).click());await p.waitForFunction(()=>!document.querySelector('.dojo-manual-dialog'));assert.equal(p.frames().length,1);
 /* trocar de conta fecha o treino; Escape também */
 f=await entra();await p.waitForTimeout(200);await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('.dojo-manual-dialog'));
 if(modo==='pc'){await entra();await p.evaluate(()=>__troca({uid:'dojo-qa-b'}));await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:dojo-qa-b'&&!document.querySelector('.dojo-manual-dialog'));}
 assert.deepEqual(erros,[]);console.log('PASS',modo);await x.close();
}
(async()=>{
 await new Promise(ok=>serv.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+serv.address().port,b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-gpu']});
 try{for(const m of quais.length?quais:Object.keys(MODOS))await roda(b,url,m);}finally{await b.close();serv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;serv.close();});
