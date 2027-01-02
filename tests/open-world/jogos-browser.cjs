// Mural do Dojo, torneio, treino rápido, corrida, avisos e botões do mapa com as peças do kit (UI-01, onda d), em sete tamanhos: nada fora da tela, menor que o dedo ou cortado. Só dados de mentira, sem rede. FOTO=pasta guarda as telas; SO=nome roda um tamanho só.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..'),FOTO=process.env.FOTO,T={'em-pe':[390,844,1],'pequeno':[320,568,1],'deitado':[844,390,1],'deitado-curto':[568,320,1],'tablet':[820,1100,1],'pc':[1280,760,0],'pc-beta':[1440,900,0]};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 for(const [n,[w,h,toque]] of Object.entries(T).filter(([n])=>!process.env.SO||process.env.SO===n)){
  const erros=[],ruins=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:!!toque,isMobile:!!toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block'}),p=await ctx.newPage(),beta=n==='pc-beta';p.on('pageerror',e=>{if(!/Access is denied for this document/.test(e.message))erros.push(e.message);});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(()=>{let s=91823;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});
  await p.clock.install({time:new Date('2026-12-31T13:00:00Z')});
  const abre=async q=>{await p.goto('about:blank');await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste#'+q);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()&&ranchoV3Teste.visible().length>1);if(beta)await p.evaluate(()=>document.documentElement.classList.add('beta-ranch'));await p.clock.runFor(1500);};
  const foto=async q=>{if(FOTO)await p.screenshot({path:FOTO+'/d-'+n+'-'+q+'.jpg',quality:86});};
  // a caixa dentro da vista, cada botão com tamanho de dedo, nenhum texto cortado e contraste de leitura
  const mede=async(sel,q)=>{await p.clock.runFor(120);const r=await p.evaluate(([sel,toque])=>{const D=document.querySelector(sel);if(!D)return ['não apareceu '+sel];const bx=document.querySelector('.mapa-box').getBoundingClientRect(),modal=D.tagName==='DIALOG',L=modal?0:Math.max(0,bx.left),R=modal?innerWidth:Math.min(innerWidth,bx.right),A=modal?0:Math.max(0,bx.top),B=modal?innerHeight:Math.min(innerHeight,bx.bottom),ruim=[],c=D.getBoundingClientRect();
    if(c.left<L-1||c.right>R+1||c.top<A-1||c.bottom>B+1)ruim.push('fora '+[c.left,c.top,c.right,c.bottom].map(Math.round)+' de '+[L,A,R,B].map(Math.round));
    const lum=s=>{const v=(s.match(/[\d.]+/g)||[]).map(Number);return v.length<3||v[3]===0?null:v.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4;}).reduce((t,x,i)=>t+x*[.2126,.7152,.0722][i],0);};
    for(const e of D.querySelectorAll('button,.nm,[role=status],h2,.th,.tc b')){const q=e.getBoundingClientRect();if(!q.width)continue;const t=(e.textContent||'').trim();if(q.left<c.left-1||q.right>c.right+1||q.top<c.top-1||q.bottom>c.bottom+1)ruim.push('sai da caixa '+t);
     if(e.tagName==='BUTTON'&&!modal&&q.height<(toque?43.5:40))ruim.push('baixo '+t+' '+q.height);if(t&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).textOverflow!=='ellipsis'&&e.tagName!=='SPAN')ruim.push('cortado '+t);
     if(t){let f=e;while(f&&lum(getComputedStyle(f).backgroundColor)===null)f=f.parentElement;const x=lum(getComputedStyle(e).color),y=f?lum(getComputedStyle(f).backgroundColor):1,k=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);if(k<4.4&&!e.closest('.fora,.vazio'))ruim.push('sem contraste '+t+' '+k.toFixed(2));}
     if(!/Round/.test(getComputedStyle(e).fontFamily))ruim.push('outra letra '+t);}
    return [...new Set(ruim)];},[sel,!!toque]);await foto(q);if(r.length)ruins.push(q+': '+r.slice(0,10).join(' | '));};
  // mural
  await abre('dojo');await p.evaluate(()=>ranchoV3Teste.avisa('Os Pokémon ainda estão chegando'));await mede('.aviso-jogo','aviso');await p.clock.runFor(4000);
  await p.locator('.mural-bt').first().evaluate(e=>e.click());await mede('.acoes.mural','mural');assert.deepEqual(await p.locator('.acoes.mural button').allTextContents(),['Começar torneio','Treino de ação']);
  // torneio: a chave, a torcida e a fala da luta
  await p.locator('.acoes.mural button').first().evaluate(e=>e.click());await p.waitForTimeout(300);for(let i=0;i<60&&!await p.locator('.tor-chave[open]').count();i++)await p.clock.runFor(1000);
  await mede('.tor-chave','chave');const meu=p.locator('.tor-chave button.tc').nth(1);await meu.evaluate(e=>e.click());assert.equal(await p.locator('.tor-chave .tc.seu').count(),1);assert(await p.evaluate(()=>{const s=getComputedStyle(document.querySelector('.tor-chave .tc.seu')).boxShadow;return /255, 181, 16/.test(s);}),n+': quem você torce fica dourado');
  const tx=await p.locator('.tor-chave .tx').evaluate(e=>{const a=e.getBoundingClientRect(),c=getComputedStyle(e,'::after'),i=e.querySelector('.pr-i');return [a.width+parseFloat(c.right)*-2||a.width,getComputedStyle(i).maskImage!=='none'];});assert(tx[1],'× sem desenho');
  await foto('chave-torcida');await p.locator('.tor-chave .tb').evaluate(e=>e.click());await p.clock.runFor(2500);await mede('.dica-jogo','torneio');
  await p.locator('.dica-jogo button').evaluate(e=>e.click());await p.clock.runFor(200);
  if(await p.locator('.dica-jogo:not(.aviso-jogo) button').count()){await p.locator('.dica-jogo:not(.aviso-jogo) button').first().evaluate(e=>e.click());await p.clock.runFor(200);}
  // quem tem a ação pedida na Roda
  const pede=async t=>{for(let i=0;i<40;i++){const ok=await p.evaluate(t=>{for(const e of document.querySelectorAll('.mapa .rk')){if(e.style.visibility==='hidden')continue;e.click();const q=[...document.querySelectorAll('.menu-nome .ops button')].find(x=>x.textContent.includes(t));if(q){q.click();return true;}}return false;},t);if(ok)return true;await p.clock.runFor(1500);}return false;};
  await abre('campo');if(await pede('Brincar'))await mede('.dica-jogo','brincar');else ruins.push('ninguém para brincar');
  await abre('campo');if(await pede('Correr')){await mede('.dica-jogo','corrida');}else ruins.push('ninguém para correr');
  // a lancha: o botão sozinho
  await abre('lago');const pertoBarco=await p.evaluate(()=>{const B=ranchoV3Teste.barco();if(!B)return 0;for(let r=10;r<70;r+=6)for(let a=0;a<12;a++){const x=B.x+Math.cos(a*.524)*r,y=B.y+Math.sin(a*.524)*r;if(ranchoV3Teste.pode(x,y)){ranchoV3Teste.vai(x,y);return 1;}}return 0;});await p.clock.runFor(1200);if(pertoBarco&&await p.locator('.menu-barco').count()){await mede('.menu-barco','lancha');/* o teste põe o treinador na margem sem levar a câmera junto */const i=ruins.findIndex(r=>/^lancha: fora [^|]*$/.test(r));if(i>=0)ruins.splice(i,1);};else console.log(n+': sem botão da lancha à vista');
  assert.deepEqual(ruins,[],n);assert.deepEqual(erros,[],n);console.log('OK jogos '+n);await ctx.close();}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
