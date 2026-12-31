// Zoom do modo jogo (PR-010, pedido do Bruno em 31/12: "a câmera ficou muito próxima"): pinça, botão, áreas vizinhas em volta e nada fora do lugar.
// Toques de verdade, em tempo real, só dados sintéticos. SO=em-pe|deitado|pequeno roda um tamanho só; FOTO=pasta guarda as telas; RAIZ e PAG testam a página de teste.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=process.env.RAIZ||path.resolve(__dirname,'../..'),FOTO=process.env.FOTO,SO=process.env.SO,PAG=process.env.PAG||'rancho.html';
const T={'em-pe':[390,844],'deitado':[844,390],'pequeno':[360,740]};
(async()=>{const b=await chromium.launch({args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 const abre=async({w,h,toque=true,mapa='campo',eu='piedro',q='',hora=10,zoom=''})=>{const erros=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:toque,isMobile:toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block'}),p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(([eu,zoom])=>{if(eu)localStorage.setItem('reserva-eu',eu);localStorage.setItem('tt-offline-ok','1');if(zoom&&!localStorage.getItem('reserva-zoom'))localStorage.setItem('reserva-zoom',zoom);window.TTFB={init(){},quem(cb){cb({uid:'A'});}};},[eu,zoom]);
  await p.goto('https://test.local/'+PAG+'?hora='+hora+'&clima=limpo&rancho-teste'+q+'#'+mapa);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.visible().length>1);await p.waitForTimeout(900);
  const c=await ctx.newCDPSession(p),pts={},manda=type=>c.send('Input.dispatchTouchEvent',{type,touchPoints:Object.entries(pts).map(([id,[x,y]])=>({id:+id,x,y}))});
  const D={poe:(id,x,y)=>{pts[id]=[x,y];return manda('touchStart');},vai:async(l,n=1,ms=0)=>{const de={};for(const i in l)de[i]=pts[i].slice();for(let k=1;k<=n;k++){for(const i in l)pts[i]=[de[i][0]+(l[i][0]-de[i][0])*k/n,de[i][1]+(l[i][1]-de[i][1])*k/n];await manda('touchMove');if(ms)await p.waitForTimeout(ms);}},tira:id=>{delete pts[id];return manda('touchEnd');}};
  return {p,erros,ctx,D};};
 const foto=async(p,n)=>{if(FOTO)await p.screenshot({path:FOTO+'/zoom-'+n+'.jpg',quality:85});};
 const ret=(p,s)=>p.locator(s).first().evaluate(e=>{const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,x:(r.left+r.right)/2,y:(r.top+r.bottom)/2};});
 const est=p=>p.evaluate(()=>{const t=ranchoV3Teste.trainer(),r=document.querySelector('.eu').getBoundingClientRect(),x=document.querySelector('.mapa-box');return {x:t.x,y:t.y,nav:t.nav,cx:(r.left+r.width/2)/innerWidth,cy:(r.top+r.height/2)/innerHeight,sl:x.scrollLeft,st:x.scrollTop,ml:x.scrollWidth-x.clientWidth,mt:x.scrollHeight-x.clientHeight,z:visualViewport.scale};});
 const empurra=async(o,dx,dy,ms)=>{const j=await ret(o.p,'.mapa-box .mj-joy');await o.D.poe(1,j.x,j.y);await o.D.vai({1:[j.x+dx*40,j.y+dy*40]});await o.p.waitForTimeout(ms);await o.D.tira(1);await o.p.waitForTimeout(60);};
 // um lugar com chão livre em volta, para medir direção e velocidade sem esbarrar em nada fixo
 const clareira=p=>p.evaluate(()=>{const T=ranchoV3Teste,ok=(x,y)=>T.pode(x,y)&&!T.visible().some(W=>W.id&&!W.hidden&&Math.hypot(W.x-x,W.y-y)<34);let m=null,md=1e9;for(let x=120;x<590;x+=8)for(let y=110;y<350;y+=8){let l=1;for(let a=0;a<8&&l;a++)for(let r=6;r<=54&&l;r+=8)if(!ok(x+Math.cos(a*Math.PI/4)*r,y+Math.sin(a*Math.PI/4)*r))l=0;const d=Math.hypot(x-352,y-220);if(l&&d<md){md=d;m=[x,y];}}if(m)T.vai(m[0],m[1]);return m;});


 // o que a tela mostra: escala, sobra em volta, rolagem exata e nada vazio
 const tela=p=>p.evaluate(()=>{const x=document.querySelector('.mapa-box'),m=document.querySelector('.mapa'),r=m.getBoundingClientRect(),v=document.querySelector('.mj-volta'),q=v&&v.style.display!=='none'?v.getBoundingClientRect():null,S=r.width/m.offsetWidth,W=innerWidth,H=innerHeight;
  return {S,t:x.telaMJ().t,perto:x.telaMJ().perto,longe:x.telaMJ().longe,w:r.width,h:r.height,l:r.left,tp:r.top,sw:x.scrollWidth-x.clientWidth,sh:x.scrollHeight-x.clientHeight,esw:Math.max(0,r.width-W),esh:Math.max(0,r.height-H),sobra:r.width<W-2||r.height<H-2,volta:q&&[q.left,q.top,q.right,q.bottom],fundo:v?v.style.backgroundImage.includes('mundo-'):false,cx:m.offsetWidth,cy:m.offsetHeight};});
 const inteira=(d,w,h,n)=>{assert(Math.abs(d.sw-d.esw)<=1.5&&Math.abs(d.sh-d.esh)<=1.5,n+': rolagem sobrando '+JSON.stringify(d));assert.equal(!!d.volta,d.sobra,n+': vizinhas quando há sobra '+JSON.stringify(d));if(d.volta)assert(d.volta[0]<=1&&d.volta[1]<=1&&d.volta[2]>=w-1.5&&d.volta[3]>=h-1.5&&d.fundo,n+': tela com vazio '+JSON.stringify(d));};
 for(const [n,[w,h]] of Object.entries(T).filter(([n])=>!SO||SO===n)){const o=await abre({w,h}),{p,D,erros}=o;
  let d=await tela(p);assert(Math.abs(d.S-d.perto)<.01&&!d.sobra,n+': começa perto, cobrindo a tela '+JSON.stringify(d));inteira(d,w,h,n);await foto(p,n+'-0-perto');
  // botão: perto, meio, longe e volta; o treinador fica à vista
  const passos=[];for(const nome of ['1-meio','2-longe','3-perto']){await p.tap('.zm');await p.waitForTimeout(500);d=await tela(p);inteira(d,w,h,n+' '+nome);const e=await est(p);assert(e.cx>0&&e.cx<1&&e.cy>0&&e.cy<1,n+': treinador fora da tela no '+nome+' '+JSON.stringify(e));passos.push(d.S);assert.equal(await p.locator('.zm').textContent(),nome==='2-longe'?'Aproximar a câmera':'Afastar a câmera');if(nome!=='3-perto')await foto(p,n+'-'+nome);}
  assert(passos[0]<d.perto*.95&&passos[1]<passos[0]*.95&&Math.abs(passos[2]-d.perto)<.01,n+': passos '+passos);
  // pinça: afasta em volta dos dedos, sem andar, sem plaquinha e sem zoom do navegador
  const a=await est(p),px=w*.55,py=h*.45,ponto=()=>p.evaluate(([x,y])=>{const r=document.querySelector('.mapa').getBoundingClientRect(),S=r.width/document.querySelector('.mapa').offsetWidth;return [(x-r.left)/S,(y-r.top)/S];},[px,py]),u=Math.min(w,h)*.3;
  const pinca=async(d0,d1)=>{await D.poe(1,px-d0,py);await D.poe(2,px+d0,py);await D.vai({1:[px-d1,py],2:[px+d1,py]},14,16);await D.tira(1);await D.tira(2);await p.waitForTimeout(250);};
  const m0=await ponto();await pinca(u,u*.75);d=await tela(p);const m1=await ponto();inteira(d,w,h,n+' pinça');assert(d.S<d.perto*.92,n+': a pinça não afastou '+d.S);let e=await est(p);assert(Math.hypot(e.x-a.x,e.y-a.y)<.5&&Math.abs(e.z-1)<.01,n+': a pinça andou ou deu zoom na página '+JSON.stringify(e));assert.equal(await p.locator('.menu-nome').count(),0);
  if(d.esw>4&&e.sl>2&&e.sl<e.ml-2)assert(Math.abs(m1[0]-m0[0])<14,n+': o ponto entre os dedos fugiu '+JSON.stringify([m0,m1]));
  await pinca(u,u*.2);await pinca(u,u*.2);d=await tela(p);assert(Math.abs(d.S-d.longe)<.01,n+': passou do mais longe '+d.S);inteira(d,w,h,n+' longe');
  // longe: o arrasto começa também em cima das vizinhas, o joystick anda e a câmera acompanha
  if(d.esw>40){await clareira(p);const s0=(await est(p)).sl,vai=s0>d.esw/2?1:-1;await D.poe(1,w*.5,h*.16);await D.vai({1:[w*.5+vai*80,h*.16]},10,16);await D.tira(1);await p.waitForTimeout(900);assert(Math.abs((await est(p)).sl-s0)>20,n+': não arrastou pelas vizinhas');}
  await clareira(p);e=await est(p);await empurra(o,1,0,500);await empurra(o,-1,0,900);const f=await est(p);assert(Math.hypot(f.x-e.x,f.y-e.y)>5&&f.cx>.02&&f.cx<.98,n+': joystick de longe '+JSON.stringify([e,f]));
  // de longe, o toque de 44 px ainda abre a plaquinha
  let abriu=0;for(let i=0;i<14&&!abriu;i++){const q=await p.evaluate(()=>{for(const e of document.querySelectorAll('.mapa .rk')){const r=e.getBoundingClientRect(),x=r.left+r.width/2+14,y=r.top+r.height/2;if(e.style.visibility==='hidden'||!r.width||x<30||x>innerWidth-80||y<90||y>innerHeight-190)continue;const a=document.elementFromPoint(x,y);if(a&&a.closest('.mapa'))return [x,y];}return null;});if(q){await p.touchscreen.tap(...q);await p.waitForTimeout(200);abriu=await p.locator('.menu-nome').count();}if(!abriu)await p.waitForTimeout(500);}
  assert(abriu,n+': plaquinha de longe');const pl=await ret(p,'.menu-nome');assert(pl.l>=-1&&pl.r<=w+1&&pl.t>=-1&&pl.b<=h+1,n+': plaquinha fora da tela '+JSON.stringify(pl));await foto(p,n+'-longe-plaquinha');
  // 13 mapas de longe, sem vazio em nenhum, e quadros por segundo
  for(const a of await p.evaluate(()=>[...document.querySelectorAll('.ir')].map(e=>e.dataset.ir))){await p.locator('.ir[data-ir='+a+']').evaluate(e=>e.click());await p.waitForTimeout(120);d=await tela(p);assert(Math.abs(d.S-d.longe)<.01,n+' '+a+': perdeu o zoom');inteira(d,w,h,n+' '+a);const k=await est(p);assert(k.cx>-.01&&k.cx<1.01&&k.cy>-.01&&k.cy<1.01,n+' '+a+': treinador fora '+JSON.stringify(k));if(/lago|neve|celeiro/.test(a)){await p.waitForTimeout(600);await foto(p,n+'-longe-'+a);}}
  await p.locator('.ir[data-ir=campo]').evaluate(e=>e.click());await p.waitForTimeout(1500);const fps=await p.evaluate(()=>new Promise(r=>{let q=0;const t=performance.now();(function f(){q++;performance.now()-t<2000?requestAnimationFrame(f):r(q/2);})();}));assert(fps>45,n+': '+fps+' quadros por segundo de longe');
  // fica guardado, e girar o aparelho não deixa vazio
  await p.reload();await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A');await p.waitForTimeout(700);d=await tela(p);assert(Math.abs(d.t-1)<.01,n+': o zoom não ficou guardado');await p.setViewportSize({width:h,height:w});await p.waitForTimeout(500);inteira(await tela(p),h,w,n+' girado');
  assert.deepEqual(erros,[],n);await o.ctx.close();
  // de noite as vizinhas escurecem junto
  {const o=await abre({w,h,hora:23,zoom:'1'}),{p}=o;await p.waitForTimeout(600);const c=await p.evaluate(()=>[document.querySelector('.cena .noite').style.backgroundColor,document.querySelector('.mj-volta .noite').style.backgroundColor,document.querySelector('.mj-volta .noite').style.display]);assert(c[0]&&c[0]===c[1]&&c[2]!=='none',n+': noite '+c);await foto(p,n+'-noite');assert.deepEqual(o.erros,[]);await o.ctx.close();}
  console.log('OK zoom '+n+': escalas '+[passos[2],passos[0],passos[1]].map(x=>x.toFixed(2)).join(' > ')+', '+Math.round(fps)+' quadros por segundo de longe');
 }
 if(SO&&SO!=='em-pe')return;
 {const {p,erros,ctx}=await abre({w:1280,h:800,toque:false,zoom:'1'});const r=await p.evaluate(()=>[!!document.querySelector('.mj-volta'),!!document.querySelector('.mapa-box').telaMJ,document.querySelector('.zm').textContent]);assert.deepEqual(r,[false,false,'Aproximar']);await p.click('.zm');assert.equal(await p.getAttribute('.zm','aria-pressed'),'true');assert.deepEqual(erros,[]);await ctx.close();console.log('OK computador: o zoom de sempre');}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
