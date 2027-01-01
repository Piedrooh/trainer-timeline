// Saída das trilhas: ninguém parado ou dormindo ali segura o treinador (falha rara do joystick, 31/12). Só dados sintéticos, sem rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.env.RAIZ||path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});let falhas=0;try{
 const abre=async(mapa,ctx)=>{ctx=ctx||await b.newContext({viewport:{width:1000,height:760},serviceWorkers:'block'});const erros=[],p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(dir,decodeURIComponent(u.pathname));if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(()=>{localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});
  await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste#'+mapa);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.visible().length>1);await p.waitForTimeout(900);return {p,ctx,erros};};
 const saidas=p=>p.evaluate(()=>[...document.querySelectorAll('.saida')].map(e=>({l:e.className.match(/s([LRTB])\b/)[1],x:parseFloat(e.style.left),y:parseFloat(e.style.top)})));
 const quem=p=>p.evaluate(()=>ranchoV3Teste.visible().filter(W=>W.id&&!W.hidden&&!W.follow&&W.state!=='voo').map(W=>W.id));
 const cena=async(nome,fn)=>{try{await fn();console.log('OK '+nome);}catch(e){falhas++;console.error('FALHOU '+nome+': '+e.message);}};
 const DENTRO={L:[1,0],R:[-1,0],T:[0,1],B:[0,-1]},FORA={L:'ArrowLeft',R:'ArrowRight',T:'ArrowUp',B:'ArrowDown'},LONGE={L:26,R:26,T:16,B:22};
 const mapas=(process.env.MAPAS||'campo,usina,centro,floresta,dojo,lago,jardim,escura,celeiro,montanha,vale,neve,vulcao').split(',');
 for(const mapa of mapas)await cena('saídas: '+mapa,async()=>{let S=null,n=0;
  for(let k=0;!S||k<S.length;k++){const o=await abre(mapa),{p}=o;S=S||await saidas(p);assert(S.length,'sem saídas');const s=S[k];/* uma página nova por saída */
   const [ix,iy]=DENTRO[s.l],ids=(await quem(p)).concat('');/* sem Pokémon no mapa, serve uma das pessoas */
   // a reta livre mais perto do meio da trilha; quem dorme fica nela, entre o treinador e a borda
   const pos=await p.evaluate(({ids,s,ix,iy,g})=>{const T=ranchoV3Teste,ponto=(d,k)=>[s.x+ix*d+iy*k,s.y+iy*d+ix*k];for(const g0 of [g+6,g,g-6])for(let k=0;k<30;k+=1)for(const q of [1,-1]){let ok=1;for(let d=g0;d>=6&&ok;d-=2)if(!T.pode(...ponto(d,k*q)))ok=0;if(!ok)continue;const de=ponto(g0,k*q),em=ponto(g-13,k*q);T.vai(...de);const id=ids.find(i=>T.poe(i,em[0],em[1],i?'dorme':'para',60));return id==null?{vazio:1}:{id:id||'pessoa',k:k*q,de};}return {torta:1};},{ids,s,ix,iy,g:LONGE[s.l]});
   if(pos.vazio){console.log('  '+mapa+': de dia não há ninguém aqui');await o.ctx.close();continue;}
   if(pos.torta){console.log('  '+mapa+' '+s.l+': a trilha não tem trecho reto até a borda, fica de fora');await o.ctx.close();continue;}
   n++;await p.keyboard.down(FORA[s.l]);const foi=await p.waitForFunction(m=>location.hash!=='#'+m,mapa,{timeout:3000}).then(()=>1,()=>0);await p.keyboard.up(FORA[s.l]);
   assert(foi,'preso na saída '+s.l+' por '+JSON.stringify(pos)+' '+JSON.stringify(await p.evaluate(()=>ranchoV3Teste.trainer())));await p.waitForTimeout(150);assert.deepEqual(o.erros,[]);await o.ctx.close();}
  console.log('  '+mapa+': '+n+' de '+S.length+' saídas provadas');});
 await cena('quem levou cutucão na boca da trilha sai andando',async()=>{const o=await abre('campo'),{p}=o,s=(await saidas(p)).find(s=>s.l==='L'),id=await p.evaluate(({ids,x,y})=>ids.find(i=>ranchoV3Teste.poe(i,x,y,'para',.1,25)),{ids:await quem(p),x:s.x+18,y:s.y});
  assert(await p.waitForFunction(({id,s})=>{const W=ranchoV3Teste.visible().find(W=>W.id===id);return !W||Math.hypot(W.x-s.x,W.y-s.y)>58;},{id,s},{timeout:12000}).then(()=>1,()=>0),'continuou na saída');assert.deepEqual(o.erros,[]);await o.ctx.close();});
 await cena('quem chegou com o mapa fechado aparece do lado de dentro',async()=>{const o=await abre('campo'),{p}=o,s=(await saidas(p)).find(s=>s.l==='L'),x=s.x+18,ids=await quem(p);
  const id=await p.evaluate(({ids,x,y})=>{window.fica=setInterval(()=>ranchoV3Teste.poe(window.qual,x,y,'para',60),300);return window.qual=ids.find(i=>ranchoV3Teste.poe(i,x,y,'para',60));},{ids,x,y:s.y});
  const marca=`"x":${x},"y":${s.y}`;assert(await p.waitForFunction(m=>Object.values(localStorage).some(v=>v.replace(/\s/g,'').includes(m)),marca,{timeout:22000}).then(()=>1,()=>0),'a posição não foi guardada');await p.close();
  const q=await abre('campo',o.ctx),W=await q.p.evaluate(id=>ranchoV3Teste.visible().find(W=>W.id===id),id);assert(!W||Math.hypot(W.x-s.x,W.y-s.y)>=58,'abriu na saída '+JSON.stringify(W));assert.deepEqual(q.erros,[]);await o.ctx.close();});
}finally{await b.close();}if(falhas)process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1});
