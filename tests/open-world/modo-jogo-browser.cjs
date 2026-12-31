// Modo jogo do celular (PR-010): o mapa cobre a tela, a folha, o toque, a câmera, os painéis por cima e o computador sem mudança.
// Só dados sintéticos, sem rede. SO=em-pe|deitado|pequeno|resto roda uma parte só. RAIZ e PAG testam outra pasta ou página, como a de teste. FOTO=pasta guarda as telas; BASE=pasta com a main compara o computador ponto a ponto.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=process.env.RAIZ||path.resolve(__dirname,'../..'),FOTO=process.env.FOTO,BASE=process.env.BASE,SO=process.env.SO,PAG=process.env.PAG||'rancho.html';
const T={'em-pe':[390,844],'deitado':[844,390],'pequeno':[360,740]};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 const abre=async({w,h,toque=true,mapa='campo',eu='piedro',raiz=stage,q=''})=>{const erros=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:toque,isMobile:toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block'}),p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(raiz,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(eu=>{let s=91823;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);if(eu)localStorage.setItem('reserva-eu',eu);localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){window.changeAccount=uid=>cb({uid});cb({uid:'A'});}};},eu);
  await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});await p.goto('https://test.local/'+PAG+'?hora=10&clima=limpo&rancho-teste'+q+'#'+mapa);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.visible().length>1);await p.clock.runFor(1500);return {p,erros,ctx};};
 const foto=async(p,n)=>{if(FOTO)await p.screenshot({path:FOTO+'/'+n+'.jpg',quality:85});};
 const ret=(p,s)=>p.locator(s).first().evaluate(e=>{const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height};});
 // todo botão visível do modo: 44 px ou mais, e inteiro dentro da tela (na folha, dentro da largura)
 const mede=async(p,s,n,rola)=>{const l=await p.evaluate(([s,rola])=>[...document.querySelectorAll(s)].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!=='hidden').map(e=>{const r=e.getBoundingClientRect();return [e.className||e.textContent.trim().slice(0,20),Math.round(r.width*10)/10,Math.round(r.height*10)/10,r.left>=-.5&&r.right<=innerWidth+.5&&(rola||r.top>=-.5&&r.bottom<=innerHeight+.5)];}),[s,rola]);assert(l.length,n+': nenhum botão em '+s);const ruim=l.filter(x=>x[1]<44||x[2]<44||!x[3]);assert.deepEqual(ruim,[],n+' '+s);return l.length;};
 // um painel aberto fica por cima do mapa: o meio dele e o botão de fechar respondem ao toque
 const porCima=async(p,s,x,n)=>{await p.waitForSelector(s);await p.clock.runFor(300);const r=await p.evaluate(([s,x])=>{const d=document.querySelector(s),q=d.getBoundingClientRect(),c=x&&document.querySelector(x).getBoundingClientRect(),em=(a,b)=>{const e=document.elementFromPoint(a,b);return !!e&&(d===e||d.contains(e));};return [em((Math.max(0,q.left)+Math.min(innerWidth,q.right))/2,(Math.max(0,q.top)+Math.min(innerHeight,q.bottom))/2),!x||em(c.left+c.width/2,c.top+c.height/2),q.left>=-1&&q.right<=innerWidth+1&&q.top>=-1&&q.bottom<=innerHeight+1];},[s,x]);assert.deepEqual(r,[true,true,true],n+': '+s+' por cima do mapa');};
 const eu=p=>p.evaluate(()=>{const t=ranchoV3Teste.trainer(),r=document.querySelector('.eu').getBoundingClientRect(),x=document.querySelector('.mapa-box');return {x:t.x,y:t.y,cx:(r.left+r.width/2)/innerWidth,cy:(r.top+r.height/2)/innerHeight,sl:x.scrollLeft,st:x.scrollTop};});

 for(const [n,[w,h]] of Object.entries(T).filter(([n])=>!SO||SO===n)){const {p,erros,ctx}=await abre({w,h});
  assert(await p.evaluate(()=>document.documentElement.classList.contains('modo-jogo')),n+': modo ligado');
  const cobre=()=>p.evaluate(()=>{const r=document.querySelector('.mapa-box').getBoundingClientRect(),m=document.querySelector('.mapa').getBoundingClientRect();return [r.left,r.top,r.width-innerWidth,r.height-innerHeight,m.left<=.5&&m.top<=.5&&m.right>=innerWidth-.5&&m.bottom>=innerHeight-.5,(scrollTo(0,99),scrollY===0)];});
  assert.deepEqual(await cobre(),[0,0,0,0,true,true],n+': o mapa cobre a tela');
  const esc=(await ret(p,'.mapa')).w/704;assert(n==='deitado'?esc>1.15&&esc<1.25:esc>1.7&&esc<2.1,n+': escala '+esc);
  await foto(p,n+'-mapa');await mede(p,'.mj-hud button',n);assert.equal(await p.locator('.mj-hud button:visible').count(),4,n+': nome, Expedições, Diário e Som');
  const hb=await Promise.all(['.exped-btn','.diario-btn','.som'].map(s=>ret(p,s)));assert(n==='deitado'?hb[0].t===hb[2].t&&hb[0].r<hb[1].l&&hb[1].r<hb[2].l:hb[0].l===hb[2].l&&hb[0].b<hb[1].t&&hb[1].b<hb[2].t,n+': botões em fila');
  // sem nome cortado nos redondos, e nada do que saiu
  assert(await p.evaluate(()=>[...document.querySelectorAll('.mj-hud .comandos>button')].every(b=>b.scrollWidth<=b.clientWidth+1&&getComputedStyle(b).fontSize==='0px')),n+': botões redondos só com o ícone');
  // anda por toque, e a câmera vai junto
  let a=await eu(p),andou=0,camera=0;for(let i=0;i<14&&(andou<150||!camera);i++){const q=(n==='deitado'?[[.45,.62],[.45,.3],[.43,.12],[.45,.75]]:[[.25,.5],[.5,.72],[.72,.45],[.5,.28],[.3,.65],[.68,.62]])[i%(n==='deitado'?4:6)];await p.touchscreen.tap(w*q[0],h*q[1]);await p.clock.runFor(1600);const d=await eu(p);andou+=Math.hypot(d.x-a.x,d.y-a.y);camera=camera||Math.abs(d.sl-a.sl)>20||Math.abs(d.st-a.st)>20;a=d;if(await p.locator('#rancho-ficha[open],.rancho-ficha[open]').count())await p.keyboard.press('Escape');}
  assert(andou>60,n+': o treinador anda por toque '+andou);assert(camera,n+': a câmera segue');assert(a.cx>0&&a.cx<1&&a.cy>0&&a.cy<1,n+': treinador na tela '+JSON.stringify(a));
  // folha: botões, fechar longe do link de volta, 13 áreas
  await p.clock.runFor(8000);await p.tap('.mapa-btn');await porCima(p,'#mj-folha','.mj-fecha',n);await foto(p,n+'-folha');await mede(p,'#mj-folha button,#mj-folha a,#mj-folha summary',n,true);
  const v=await ret(p,'.mj-topo .voltar'),x=await ret(p,'.mj-fecha');assert(v.r<=x.l,n+': fechar não encosta em Trainer Timeline');assert.equal(await p.locator('#mj-folha .ir').count(),13);assert(await p.locator('.dica-toque').isVisible());
  await p.tap('.mj-fecha');assert.equal(await p.locator('#mj-folha[open]').count(),0);await p.tap('.mapa-btn');await p.touchscreen.tap(w*.2,n==='deitado'?h*.6:h*.08);assert.equal(await p.locator('#mj-folha[open]').count(),0,n+': tocar fora fecha');
  for(const d of await p.evaluate(()=>[...document.querySelectorAll('.ir')].map(e=>e.dataset.ir))){await p.tap('.mapa-btn');await p.tap('.ir[data-ir='+d+']');await p.clock.runFor(400);assert.deepEqual(await p.evaluate(()=>[location.hash,document.querySelector('#mj-folha[open]'),document.querySelector('.comandos h1 span').textContent===document.querySelector('.ir[aria-pressed=true]').textContent]),['#'+d,null,true],n+': '+d);assert.deepEqual(await cobre(),[0,0,0,0,true,true],n+': '+d+' cobre a tela');}
  // Mapa da reserva de dentro da folha
  await p.tap('.mapa-btn');await p.tap('.mj-mapa');await porCima(p,'#rancho-mapa','.mapa-x',n);assert.equal(await p.locator('#mj-folha[open]').count(),0);await foto(p,n+'-mapa-da-reserva');await p.tap('.mapa-x');assert.equal(await p.locator('#rancho-mapa[open]').count(),0);
  for(const [bt,d] of [['.exped-btn','#rancho-exped'],['.diario-btn','#rancho-diario']]){await p.tap(bt);await porCima(p,d,d+' .diario-x',n);await foto(p,n+d.replace('#rancho','')); await p.tap(d+' .diario-x');assert.equal(await p.locator(d+'[open]').count(),0);}
  await p.tap('.som');assert.equal(await p.getAttribute('.som','aria-pressed'),'true');await p.tap('.som');
  // Hoje no rancho, no Posto
  const area=async d=>{await p.tap('.mapa-btn');await p.tap('.ir[data-ir='+d+']');await p.clock.runFor(1200);};
  await area('centro');await p.locator('.quadro-bt').evaluate(e=>e.click());await porCima(p,'.quadro-hoje','.quadro-hoje .diario-x',n);await foto(p,n+'-quadro');await p.tap('.quadro-hoje .diario-x');
  // plaquinha: os redondos saem da frente, tudo com 44 px, e o nome abre a ficha
  await area('campo');let abriu=0;for(let i=0;i<12&&!abriu;i++){abriu=await p.evaluate(()=>{for(const e of document.querySelectorAll('.mapa .rk')){const r=e.getBoundingClientRect();if(e.style.visibility==='hidden'||!r.width||r.left<0||r.right>innerWidth||r.top<60||r.bottom>innerHeight)continue;e.click();if(document.querySelector('.menu-nome .nm[role=button]')&&document.querySelector('.menu-nome button'))return 1;}return 0;});if(!abriu)await p.clock.runFor(4000);}
  if(abriu){await p.clock.runFor(200);await foto(p,n+'-plaquinha');await mede(p,'.menu-nome button,.menu-nome .nm',n);assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.som')).pointerEvents),'none');await p.locator('.menu-nome .nm').evaluate(e=>e.click());await porCima(p,'.rancho-ficha','.rancho-ficha .diario-x',n);await foto(p,n+'-ficha');await p.tap('.rancho-ficha .diario-x');}else assert(n!=='em-pe','nenhum Pokémon à vista');
  // jardinagem
  await area('jardim');let g=0;for(let i=0;i<60&&!g;i++){await p.clock.runFor(2500);g=await p.evaluate(()=>{const q=document.querySelector('.garden-panel');if(q&&!q.hidden)return 1;const W=[...document.querySelectorAll('.mapa .rk')].find(e=>e.querySelector('.garden-leaf'));if(W)W.click();const z=document.querySelector('.garden-panel');return z&&!z.hidden?1:0;});}
  assert(g,n+': painel do jardim apareceu');await porCima(p,'.garden-panel','.garden-close',n);await foto(p,n+'-jardim');await mede(p,'.garden-panel button',n);
  const gp=await ret(p,'.garden-panel'),som=await ret(p,'.exped-btn'),d0=await ret(p,'.som');assert(gp.r<=Math.min(som.l,d0.l)+1||gp.b<=som.t,n+': jardim não cobre os botões');await p.tap('.garden-close');
  // torneio do Dojo
  await area('dojo');await p.locator('.mural-bt').first().evaluate(e=>e.click());await p.waitForSelector('.menu-nome button');await foto(p,n+'-mural');await mede(p,'.menu-nome button',n);await p.locator('.menu-nome button').first().evaluate(e=>e.click());await p.waitForTimeout(300);
  for(let i=0;i<60&&!await p.locator('.tor-chave[open]').count();i++)await p.clock.runFor(1000);await porCima(p,'.tor-chave',null,n);await foto(p,n+'-torneio');
  // avisos: toast e save
  const dj=await ret(p,'.dica-jogo'),nb=await ret(p,'.mapa-btn');assert(dj.t>=nb.b||dj.l>=nb.r,n+': o aviso do torneio não fica embaixo do nome '+JSON.stringify([dj,nb]));await ctx.close();
  const s=await abre({w,h});await s.p.evaluate(()=>dispatchEvent(new Event('appinstalled')));await s.p.evaluate(()=>{localStorage.setItem('pokeranch-v3:B','{"version":4,"residents":{"old":{"xp":42}}}');changeAccount('B');});await s.p.waitForSelector('.ranch-save-warning');
  for(const q of ['.toast','.ranch-save-warning'])await porCima(s.p,q,null,n);await foto(s.p,n+'-avisos');const tt=await ret(s.p,'.toast'),bs=await ret(s.p,'.som'),be=await ret(s.p,'.exped-btn'),av=await ret(s.p,'.ranch-save-warning'),nm=await ret(s.p,'.mapa-btn');assert(tt.r<=Math.min(bs.l,be.l),n+': toast não cobre os botões');assert(av.t>=nm.b,n+': aviso abaixo do nome');
  assert.deepEqual(erros.concat(s.erros),[],n);await s.ctx.close();console.log('OK '+n+': '+w+'x'+h+', escala '+esc.toFixed(2));
 }
 if(SO&&SO!=='resto')return;
 // conta sem treinador: a folha escolhe
 {const {p,erros,ctx}=await abre({w:390,h:844,eu:''});assert.equal(await p.locator('.eu').count(),0);await p.tap('.mapa-btn');await p.tap('.eu-bt[data-eu=solana]');await p.tap('.mj-fecha');assert.equal(await p.locator('.eu').count(),1);assert.deepEqual(erros,[]);await ctx.close();}
 // girar o celular: segue cobrindo a tela
 {const {p,ctx}=await abre({w:390,h:844});await p.setViewportSize({width:844,height:390});await p.clock.runFor(500);const r=await ret(p,'.mapa-box');assert.deepEqual([r.l,r.t,r.w,r.h],[0,0,844,390]);const e=await eu(p);assert(e.cx>0&&e.cx<1&&e.cy>0&&e.cy<1,'girou e perdeu o treinador');await ctx.close();}
 // descanso de tela e computador não entram no modo
 {const {p,erros,ctx}=await abre({w:1280,h:800,toque:false});assert.deepEqual(await p.evaluate(()=>[document.documentElement.className.includes('modo-jogo'),!!document.querySelector('.mj-hud,.mj-folha'),document.querySelector('.comandos').parentNode.className,document.querySelector('.areas').parentNode.className]),[false,false,'visor','painel']);assert.deepEqual(erros,[]);
  if(BASE){const tira=async raiz=>{const r=raiz===stage?{p,ctx}:await abre({w:1280,h:800,toque:false,raiz});await r.p.clock.pauseAt(new Date('2026-12-31T13:01:00Z'));await r.p.evaluate(()=>document.querySelectorAll('.mapa').forEach(e=>e.style.visibility='hidden'));return r.p.screenshot({animations:'disabled',fullPage:true});};
   const novo=await tira(stage),velho=await tira(BASE);if(FOTO){fs.writeFileSync(FOTO+'/pc-depois.png',novo);fs.writeFileSync(FOTO+'/pc-antes.png',velho);}
   const dif=await p.evaluate(async([a,b])=>{const le=async s=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,c.width,c.height);},A=await le(a),B=await le(b);if(A.width!==B.width||A.height!==B.height)return -1;let n=0;for(let i=0;i<A.data.length;i+=4)if(Math.abs(A.data[i]-B.data[i])+Math.abs(A.data[i+1]-B.data[i+1])+Math.abs(A.data[i+2]-B.data[i+2])>6)n++;return n;},[novo.toString('base64'),velho.toString('base64')]);
   assert.equal(dif,0,'computador: '+dif+' pontos diferentes da main');console.log('OK computador 1280x800 igual ao da main, ponto a ponto (menos os bichos andando)');}
  await ctx.close();}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
