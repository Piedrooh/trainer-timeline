// "Reduzir movimento" ligado no sistema: some o enfeite, o jogo continua. Só dados sintéticos, sem rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 for(const reducedMotion of ['reduce','no-preference']){
  const calmo=reducedMotion==='reduce',ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.clock.install();await p.addInitScript(()=>{let s=91823;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});
  await p.goto('https://test.local/rancho.html?hora=10&clima=chuva&rancho-teste#campo');await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A');
  await p.locator('.eu-bt').first().evaluate(e=>e.click());await p.clock.runFor(1200);
  const eu=()=>p.evaluate(()=>ranchoV3Teste.trainer()),vis=()=>p.evaluate(()=>ranchoV3Teste.visible().filter(w=>w.id&&!w.hidden));
  // tecla: tenta as quatro direções, porque o ponto de chegada pode estar encostado numa borda
  let andou=0;for(const k of ['ArrowRight','ArrowLeft','ArrowDown','ArrowUp']){const a=await eu();await p.keyboard.down(k);await p.clock.runFor(350);await p.keyboard.up(k);const c=await eu();andou=Math.max(andou,Math.hypot(c.x-a.x,c.y-a.y));if(andou>8)break;}
  assert(andou>8,reducedMotion+': o treinador anda por tecla ('+andou+' px)');
  // toque: um ponto do mapa à vista, longe de qualquer Pokémon e onde dá para pisar
  const alvo=await p.evaluate(()=>{const m=document.querySelector('.reserva .mapa').getBoundingClientRect(),x=document.querySelector('.mapa-box').getBoundingClientRect(),S=m.width/document.querySelector('.reserva .mapa').offsetWidth,e=ranchoV3Teste.trainer(),L=ranchoV3Teste.visible().filter(w=>w.id&&!w.hidden);
   for(let r=48;r<200;r+=12)for(let a=0;a<16;a++){const X=e.x+Math.cos(a*.3927)*r,Y=e.y+Math.sin(a*.3927)*r,u=m.left+X*S,v=m.top+Y*S;if(u<x.left+20||u>x.right-20||v<Math.max(0,x.top)+60||v>Math.min(innerHeight,x.bottom)-20||!ranchoV3Teste.pode(X,Y)||L.some(w=>Math.hypot(w.x-X,w.y-14-Y)<60))continue;const q=document.elementFromPoint(u,v);if(q&&q.closest('.mapa')&&!q.closest('button'))return [u,v];}return null;});
  assert(alvo,'há um ponto livre para tocar');const t0=await eu();await p.touchscreen.tap(...alvo);await p.clock.runFor(1500);const t1=await eu();
  // no modo jogo do celular (PR-010) quem anda é o joystick: o toque no chão não move o treinador
  assert(Math.hypot(t1.x-t0.x,t1.y-t0.y)<.5,reducedMotion+': o toque no chão não anda no modo jogo');
  const c=await ctx.newCDPSession(p),j=await p.locator('.mapa-box .mj-joy').boundingBox(),jx=j.x+j.width/2,jy=j.y+j.height/2,dedo=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});let joy=0;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=await eu();await dedo('touchStart',jx,jy);await dedo('touchMove',jx+dx*40,jy+dy*40);await p.clock.runFor(350);await dedo('touchEnd');await p.clock.runFor(60);const d=await eu();joy=Math.max(joy,Math.hypot(d.x-a.x,d.y-a.y));if(joy>8)break;}
  assert(joy>8,reducedMotion+': o treinador anda pelo joystick ('+joy+' px)');
  // simulação
  // andar pode ter levado o treinador por uma trilha: a conta é sempre no Campo
  await p.locator('[data-ir=campo]').evaluate(x=>x.click());await p.clock.runFor(1500);const v0=await vis();let mexeu=0,v1=[];for(let i=0;i<10&&!mexeu;i++){await p.clock.runFor(2000);v1=await vis();mexeu=v1.filter(w=>{const a=v0.find(x=>x.id===w.id);return a&&Math.hypot(a.x-w.x,a.y-w.y)>3;}).length;}
  assert(mexeu>0,reducedMotion+': um Pokémon muda de lugar em 20 s '+JSON.stringify([v0,v1]).slice(0,900));
  // plaquinha com opções
  let ops=0;for(const n of await p.locator('.reserva .rk[data-morador]').count().then(c=>[...Array(c).keys()])){await p.locator('.reserva .rk[data-morador]').nth(n).evaluate(e=>e.click());await p.clock.runFor(60);ops=await p.locator('.menu-nome button').count();if(ops)break;}
  assert(ops>0,reducedMotion+': a plaquinha abre com opções');
  // clima: só o enfeite some
  assert.equal(await p.locator('.cena > canvas.clima').count()>0,!calmo,'clima só sem Reduzir movimento');
  if(calmo){for(const a of ['lago','usina']){await p.locator('[data-ir='+a+']').evaluate(x=>x.click());await p.clock.runFor(3000);assert.equal(await p.locator('.agua-viva,.ondinha,.estalo,canvas.clima').count(),0,'sem partículas em '+a);}
   // Dojo: nenhuma luta espera por um efeito que não vem
   await p.locator('[data-ir=dojo]').evaluate(x=>x.click());let l=0;for(let i=0;i<30&&!l;i++){await p.clock.runFor(2500);l=await p.evaluate(()=>ranchoV3Teste.snapshot().dojo.length);}assert(l>0,'a luta do Dojo termina');}
  assert.deepEqual(errors,[]);await ctx.close();}
 console.log('OK: com Reduzir movimento, tecla, joystick, simulação, plaquinha e Dojo funcionam; clima, água, ondas e estalos ficam parados.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
