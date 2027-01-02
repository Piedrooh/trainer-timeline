// Os painéis do rancho (Diário, Hoje no rancho, ficha, Expedições, Mapa da reserva e a folha das áreas) em sete tamanhos: nada cortado, fora da tela ou menor que o dedo, o mapa à vista, teclado e foco. Só dados de mentira, sem rede. FOTO=pasta guarda as telas; SO=nome roda um tamanho só.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..'),FOTO=process.env.FOTO,T={'em-pe':[390,844,1],'pequeno':[320,568,1],'deitado':[844,390,1],'deitado-curto':[568,320,1],'tablet':[820,1100,1],'pc':[1280,760,0],'pc-beta':[1440,900,0]};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 for(const [n,[w,h,toque]] of Object.entries(T).filter(([n])=>!process.env.SO||process.env.SO===n)){
  const erros=[],ruins=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:!!toque,isMobile:!!toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block'}),p=await ctx.newPage(),beta=n==='pc-beta';p.on('pageerror',e=>{if(!/Access is denied for this document/.test(e.message))erros.push(e.message);/* a página em branco entre um mapa e outro */});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(()=>{let s=91823;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});
  await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});
  // lembranças de mentira, com os moradores que já estão no site
  const abre=async q=>{await p.goto('about:blank');await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste#'+q);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()&&ranchoV3Teste.visible().length>1);if(beta)await p.evaluate(()=>document.documentElement.classList.add('beta-ranch'));await p.clock.runFor(1500);};
  await abre('campo');const S=await p.evaluate(()=>ranchoV3Teste.scope());
  const gente=await p.evaluate(()=>['ampharos','gyarados-s','primeape','umbreon'].map(i=>{const m=ranchoV3Teste.morador(i);return m&&{id:i,name:m.nm,species:m.nm.split(' · ').pop()};}));assert(gente.every(Boolean),'moradores do teste');
  await ctx.addInitScript(([S,gente])=>{if(sessionStorage.semeado)return;sessionStorage.semeado=1;const t=+new Date('2026-12-31T12:40:00Z'),[A,B,C,G]=gente.map((g,i)=>({...g,card:['johto','hoenn','paldea-violet','kanto'][i],sprite:null})),X={id:'x-teste',name:'Um nome de treinador bem comprido · Charizard',species:'Charizard',card:'kanto',sprite:null},e=(type,people,area,m,favorite)=>({type,people,area,time:t-m*6e4,day:'2026-12-31',favorite:!!favorite,from:type==='team'?'Time de Johto':'',to:''});
   Object.keys(localStorage).filter(k=>/^pokeranch-diario/.test(k)).forEach(k=>localStorage.removeItem(k));
   localStorage.setItem('pokeranch-diario-v1:'+S,JSON.stringify({version:1,roster:{},events:[e('walk',[A],'campo',1,1),e('dojo',[C,B],'dojo',9),e('tourney',[B,C],'dojo',20),e('team',[A,B,C,G],'centro',31),e('encounter',[G,A],'montanha',44),e('play',[A],'campo',52),e('race',[X],'campo',70)]}));},[S,gente]);
  await abre('campo');
  const foto=async q=>{if(FOTO){await p.waitForTimeout(450);await p.screenshot({path:FOTO+'/c-'+n+'-'+q+'.jpg',quality:86});}};
  const mede=async(d,q,min)=>{await p.clock.runFor(400);await p.waitForTimeout(300);const r=await p.evaluate(([d,min,toque])=>{const D=document.querySelector(d+'[open]');if(!D)return {ruim:['não abriu']};const R=D.getBoundingClientRect(),W=innerWidth,H=innerHeight,ruim=[],nome=e=>(e.className||e.tagName)+' "'+(e.textContent||'').trim().slice(0,26)+'"';
    if(R.left<-1||R.right>W+1||R.top<-1||R.bottom>H+1)ruim.push('painel fora '+[R.left,R.top,R.right,R.bottom].map(Math.round));if(R.height<H*.22)ruim.push('painel baixo '+R.height);if(D.scrollWidth>D.clientWidth+1)ruim.push('painel rola para o lado');
    const rola=(e,eixo)=>{for(let q=e.parentElement;q&&D.contains(q);q=q.parentElement){const c=getComputedStyle(q)[eixo];if(c!=='visible')return q;}return null;};
    for(const e of D.querySelectorAll('button,a[href],input:not([hidden]),summary,h2,h3,strong,small,p,time,span,b')){if(!e.getClientRects().length||getComputedStyle(e).visibility==='hidden'||e.closest('.mapa-oculto,.creditos .foot,.mapa-janela')||e.matches('.diario-frame,.diario-sprite *'))continue;const q=e.getBoundingClientRect(),toca=e.matches('button,a[href],input,summary'),lado=rola(e,'overflowX');
     if(!q.width||!q.height)continue;const correLado=lado&&lado!==D&&lado.scrollWidth>lado.clientWidth+1;if(!correLado&&(q.left<R.left-1||q.right>R.right+1))ruim.push('fora '+nome(e));
     if(toca&&toque&&!e.matches('.mapa-hab')&&(q.width<(W<360?40:44)-.6||q.height<43.5))ruim.push('pequeno '+nome(e)+' '+Math.round(q.width)+'x'+Math.round(q.height));
     if(e.childElementCount===0&&e.textContent.trim()&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&getComputedStyle(e).textOverflow!=='ellipsis'&&!e.closest('.diario-sprite'))ruim.push('cortado '+nome(e));
     if(e.childElementCount===0&&e.textContent.trim()&&parseFloat(getComputedStyle(e).fontSize)<11.9&&!e.closest('.mapa-hab'))ruim.push('letra miúda '+nome(e));}
    for(const i of D.querySelectorAll('.pr-i')){const c=getComputedStyle(i);if(!i.getClientRects().length)continue;if((c.maskImage||c.webkitMaskImage||'none')==='none')ruim.push('ícone sem desenho '+i.className);let f=i.parentElement;while(f&&/rgba\(0, 0, 0, 0\)/.test(getComputedStyle(f).backgroundColor))f=f.parentElement;if(f&&getComputedStyle(f).backgroundColor===c.backgroundColor)ruim.push('ícone sem contraste '+i.className);}
    // quanto do mapa continua à vista
    const m=document.querySelector('.mapa-box').getBoundingClientRect(),L=Math.max(0,m.left),Q=Math.min(W,m.right),A=Math.max(0,m.top),B=Math.min(H,m.bottom),area=(Q-L)*(B-A),tapa=Math.max(0,Math.min(Q,R.right)-Math.max(L,R.left))*Math.max(0,Math.min(B,R.bottom)-Math.max(A,R.top));
    const x=D.querySelector('.diario-x,.mapa-x,.mj-fecha'),xr=x.getBoundingClientRect(),al=document.elementFromPoint(xr.left+xr.width/2,xr.top+xr.height/2);if(!x.contains(al))ruim.push('fechar coberto');
    return {ruim:[...new Set(ruim)],livre:area?1-tapa/area:0,foco:D.contains(document.activeElement)};},[d,min,!!toque]);
    // o desenho de cada miniatura cabe inteiro na caixa dele
    const miud=await p.evaluate(async d=>{const ruim=[];for(const f of document.querySelectorAll(d+'[open] .diario-frame')){const u=(f.style.backgroundImage.match(/url\("(.+)"\)/)||[])[1];if(!u||!f.getClientRects().length)continue;
      const im=new Image();await new Promise(r=>{im.onload=im.onerror=r;im.src=u;});if(!im.width){ruim.push('folha não abriu '+u);continue;}const s=parseFloat(f.style.backgroundSize)/im.width,w=Math.round(parseFloat(f.style.width)/s),h=Math.round(parseFloat(f.style.height)/s),y0=Math.round(-parseFloat(f.style.backgroundPositionY)/s),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(im,0,-y0);const D=g.getImageData(0,0,w,h).data;let b=[w,h,0,0];
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(D[(y*w+x)*4+3]>100)b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x+1),Math.max(b[3],y+1)];
      const q=f.getBoundingClientRect(),o=f.parentElement.getBoundingClientRect(),kx=q.width/w,ky=q.height/h;if(!b[2]||q.left+b[0]*kx<o.left-.6||q.left+b[2]*kx>o.right+.6||q.top+b[1]*ky<o.top-.6||q.top+b[3]*ky>o.bottom+.6)ruim.push('sprite cortado '+u.split('/').pop()+' '+b);}return ruim;},d);r.ruim.push(...new Set(miud));
    await foto(q);if(r.ruim.length)ruins.push(q+': '+r.ruim.slice(0,12).join(' | '));if(min&&r.livre<min)ruins.push(q+': o mapa some ('+r.livre.toFixed(2)+')');if(!r.foco)ruins.push(q+': o foco ficou fora');return r;};
  const esc=async(d)=>{await p.keyboard.press('Escape');await p.clock.runFor(60);assert.equal(await p.locator(d+'[open]').count(),0,n+': Esc fecha '+d);};
  const M=h<500?(w<600?0:.3):w<=700?(h<640?.08:.2):.3;
  // Diário
  const bt=p.locator('.diario-btn');await bt.evaluate(e=>e.click());await mede('#rancho-diario','diario',M);
  assert.equal(await p.locator('#rancho-diario .diario-entry').count(),7,n+': as sete lembranças');assert.match(await p.locator('.diario-date strong').textContent(),/^Hoje, 31 de dezembro/);
  const star=p.locator('.diario-star').nth(1);assert.equal(await star.getAttribute('aria-pressed'),'false');await star.click();assert.equal(await star.getAttribute('aria-pressed'),'true');assert(await star.locator('.pr-i').count(),n+': a estrela continua desenhada');await star.click();
  // com mouse, as setas e a rodinha levam a todos os filtros, e cada um responde ao clique de verdade (antes a fila só andava com o dedo e parava no Brincadeiras)
  const setas=()=>p.locator('.fila-seta').evaluateAll(l=>l.map(e=>getComputedStyle(e).display!=='none')),para=()=>p.waitForTimeout(700);
  if(toque)assert.deepEqual(await setas(),[false,false],n+': sem setas no toque');
  else{assert.deepEqual(await setas(),[false,true],n+': só a seta da direita no começo');if(FOTO)await foto('diario-fila-1');const vistos=new Set();
   for(let v=0;v<6;v++){for(const f of await p.locator('.diario-chip').all()){const q=await f.boundingBox(),d=await p.locator('#rancho-diario').boundingBox(),[a,b]=await setas();if(q.x<d.x+(a?48:4)||q.x+q.width>d.x+d.width-(b?48:4))continue;await p.mouse.click(q.x+q.width/2,q.y+q.height/2);if(await f.getAttribute('aria-pressed')==='true')vistos.add(await f.getAttribute('data-filter'));}
    if(v===1&&FOTO){await p.locator('[data-filter=play]').evaluate(e=>e.click());await foto('diario-fila-2');}
    if(!(await setas())[1])break;await p.locator('.fila-seta.depois').click();await para();}
   assert.equal(vistos.size,13,n+': filtros clicados com o mouse: '+[...vistos]);assert.deepEqual(await setas(),[true,false],n+': só a seta da esquerda no fim');if(FOTO)await foto('diario-fila-3');
   const q=await p.locator('.diario-filters').boundingBox();await p.mouse.move(q.x+q.width/2,q.y+20);await p.mouse.wheel(0,-3000);await para();assert.deepEqual(await setas(),[false,true],n+': a rodinha volta ao começo');await p.locator('[data-filter=all]').click();await p.clock.runFor(60);}
  await p.locator('[data-filter=favorite]').evaluate(e=>e.click());await p.clock.runFor(60);assert.equal(await p.locator('.diario-entry').count(),1);assert(await p.locator('.diario-date').isHidden());await p.locator('[data-filter=all]').evaluate(e=>e.click());
  await p.locator('[data-dia="-1"]').click();await p.clock.runFor(60);assert.match(await p.locator('.diario-date strong').textContent(),/^Ontem, /);await mede('#rancho-diario','diario-vazio');await p.locator('.diario-content .diario-page').click();await p.clock.runFor(60);assert.equal(await p.locator('.diario-entry').count(),7);
  await p.locator('[data-tab=rival]').click();await p.clock.runFor(60);await mede('#rancho-diario','rivais');const total=await p.locator('.diario-pair').count();assert(total>1,n+': rivais');await p.locator('#diario-busca').fill('zzzz');await p.clock.runFor(400);assert.equal(await p.locator('.diario-pair').count(),0);
  if(await p.locator('.diario-tabs').isVisible())await p.locator('[data-tab=mem]').click();await esc('#rancho-diario');assert(await p.evaluate(()=>document.activeElement.classList.contains('diario-btn')),n+': o foco volta ao botão');
  // Expedições
  await p.locator('.exped-btn').evaluate(e=>e.click());await p.waitForSelector('.exped-card');await mede('#rancho-exped','expedicoes',M);await p.locator('.exped-card').first().click();await p.clock.runFor(60);assert(await p.locator('.exped-mais').count());await mede('#rancho-exped','expedicao-aberta');await esc('#rancho-exped');
  // ficha: quem tem mais coisa para mostrar
  const ids=await p.evaluate(()=>ranchoV3Teste.visible().map(e=>e.id||e));await p.evaluate(()=>ranchoV3Teste.ficha('ampharos'));await p.waitForSelector('.rancho-ficha[open]');await p.waitForTimeout(500);await mede('#rancho-ficha','ficha',M);assert.equal(await p.locator('.fi-cor i').count(),5);assert(await p.locator('.fi-mem li').count()>1,n+': lembranças na ficha '+ids);
  if(n==='em-pe'||n==='pc'){await p.locator('#rancho-ficha').evaluate(e=>{e.scrollTop=1e5;});await foto('ficha-fim');}await esc('#rancho-ficha');
  // Hoje no rancho, no Posto
  await abre('centro');
  await p.locator('.quadro-bt').evaluate(e=>e.click());await mede('.quadro-hoje','quadro',M);await esc('.quadro-hoje');
  // áreas e Mapa da reserva
  await p.locator('.mapa-btn').evaluate(e=>e.click());await p.clock.runFor(200);if(await p.locator('#mj-folha[open]').count()){await mede('#mj-folha','areas');await p.locator('.mj-mapa').click();}
  await mede('#rancho-mapa','mapa');if(await p.locator('.mapa-zoom').isVisible()){await p.locator('.mapa-zoom').click();await mede('#rancho-mapa','mapa-tudo');}await p.keyboard.press('Escape');await p.clock.runFor(60);assert.equal(await p.locator('#rancho-mapa[open]').count(),0);
  await foto('rancho');assert.deepEqual(ruins,[],n);assert.deepEqual(erros,[],n);console.log('OK painéis '+n);await ctx.close();}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
