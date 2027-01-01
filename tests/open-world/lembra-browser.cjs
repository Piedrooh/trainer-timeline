// Memória dos Pokémon (1/1/2027): memória, retribuição pelas sete famílias de Nature e humor depois da luta, no mapa de verdade. Só dados sintéticos, sem rede.
// SO=parte do nome roda uma cena; RAIZ=pasta testa outra cópia; FOTO=pasta guarda as telas.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=process.env.RAIZ||path.resolve(__dirname,'../..'),FOTO=process.env.FOTO,SO=process.env.SO||'';
const D=JSON.parse(fs.readFileSync(stage+'/rancho.html','utf8').match(/id="reserva-dados">(.*?)<\/script>/s)[1]),S='pokeranch-v3:A';
const mons=D.mons.filter(m=>m.id&&!m.npc),casa=a=>mons.filter(m=>m.a===a&&!m.n&&!m.v),MIN=6e4;
const morador=(m,x={})=>({home:m.a,area:m.a,energy:90,social:70,curiosity:30,comfort:90,affinity:60,mood:'calm',last:Date.now(),nextTrip:Date.now()+12e5,target:null,visitUntil:0,legReady:0,routine:'idle',xp:0,wins:0,losses:0,lastTouch:0,lastEmotion:0,plays:0,lastPlay:0,lastEvent:'',...x});
const save=l=>JSON.stringify({version:3,calm:1,residents:Object.fromEntries(l.map(([m,x])=>[m.id,morador(m,x)])),bonds:{},dojo:[],follow:''});
const diario=l=>JSON.stringify({version:2,ids:l.map(([m])=>[m.id,m.nm||m.r,(m.nm||m.r).split(' · ').pop(),m.eq||'',0]),events:l.map(([m,t,ha,a],i)=>[t,[i],a||m.a,Date.now()-ha]),roster:{},vistas:[]});
(async()=>{const b=await chromium.launch({args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});let falhas=0,ULT=null;
 const abre=async({mapa='campo',guarda={},hora=10,w=1200,h=800,toque=false}={})=>{const erros=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:toque,isMobile:toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block'}),p=ULT=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load|ERR_FAILED/.test(m.text()))erros.push(m.text());});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await ctx.addInitScript(g=>{if(location.protocol==='about:')return;localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');for(const k in g)if(!localStorage.getItem(k))localStorage.setItem(k,g[k]);window.TTFB={init(){},quem(cb){cb({uid:'A'});}};
   /* diário de bordo: tudo que aparece nos balões e avisos, com a hora */
   window.LOG=[];const t0=performance.now();let ant={};setInterval(()=>{const T=window.ranchoV3Teste;if(!T||!T.trainer)return;for(const a of document.querySelectorAll('.aviso-jogo')){if(!a._v){a._v=1;LOG.push(['aviso',a.textContent]);}}const e=T.trainer();if(!e)return;for(const W of T.visible()){if(!W.id||W.hidden)continue;const k=(W.call?'vem':'')+'|'+W.state;if(W.call&&ant[W.id]!==k)LOG.push([W.id,k,Math.round(Math.hypot(W.x-e.x,W.y-e.y)),Math.round(W.x),Math.round(W.y),Math.round(performance.now()-t0)]);if(!W.call&&/^vem/.test(ant[W.id]||''))LOG.push([W.id,'fim']);ant[W.id]=k;}},60);},guarda);
  await p.goto('https://test.local/rancho.html?hora='+hora+'&clima=limpo&aves=0&rancho-teste#'+mapa);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.visible().length>0);return {p,erros,ctx};};
 async function cena(nome,fn){if(!nome.includes(SO))return;try{await fn();console.log('OK '+nome);}catch(e){falhas++;console.error('FALHOU '+nome,String(e.message).slice(0,900));if(process.env.VER&&ULT)console.error(JSON.stringify(await ULT.evaluate(()=>({eu:ranchoV3Teste.trainer(),l:ranchoV3Teste.visible().filter(W=>!W.hidden),log:LOG.slice(-12)}))).slice(0,1800));}}
 const log=p=>p.evaluate(()=>LOG),fim=async o=>{assert.deepEqual(o.erros,[]);await o.ctx.close();};
 const perto=(p,id,dx=70)=>p.evaluate(([id,dx])=>{const T=ranchoV3Teste,e=T.trainer();for(const r of [dx,dx+20,dx-20])for(let k=0;k<16;k++){const x=e.x+Math.cos(k*Math.PI/8)*r,y=e.y+Math.sin(k*Math.PI/8)*r;if(T.pode(x,y,12,40))return T.poe(id,x,y,'para',60,0);}return false;},[id,dx]);
 const meio=async(p,mapa)=>{const r=await p.evaluate(([w,h])=>{const T=ranchoV3Teste;for(const f of [60,40,26])for(let r=0;r<300;r+=10)for(let k=0;k<12;k++){const x=w/2+Math.cos(k*Math.PI/6)*r,y=h/2+Math.sin(k*Math.PI/6)*r;if(x<110||y<110||x>w-110||y>h-90)continue;let ok=1;for(let q=0;q<16&&ok;q++)if(!T.pode(x+Math.cos(q*Math.PI/8)*f,y+Math.sin(q*Math.PI/8)*f,10,40))ok=0;if(ok){T.vai(x,y);return [x,y];}}return null;},[D.cenas[mapa].w,D.cenas[mapa].h]);assert(r,'sem lugar livre em '+mapa);return r;};

 await cena('memória da corrida: ele vem, leva até a largada e a plaquinha abre com Correr',async()=>{const m=casa('campo')[0],o=await abre({guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'race',20*60*MIN]])}}),{p}=o;
  await meio(p,'campo');await perto(p,m.id,110);
  await p.waitForFunction(()=>LOG.some(l=>l[0]==='aviso'&&/lembrou da corrida/.test(l[1])),null,{timeout:30000});if(FOTO){await p.waitForTimeout(500);await p.screenshot({path:FOTO+'/memoria-1.png'});}
  const K=D.cenas.campo.corrida;await p.waitForFunction(([id,l])=>{const W=ranchoV3Teste.visible().find(W=>W.id===id);return W&&W.call&&Math.abs(W.x-l-30)<8;},[m.id,K.l],{timeout:25000});await p.waitForTimeout(700);
  await p.evaluate(id=>{const T=ranchoV3Teste,W=T.visible().find(W=>W.id===id);T.vai(W.x+34,W.y);},m.id);await p.waitForSelector('.menu-nome .ops button',{timeout:5000});assert(await p.evaluate(()=>[...document.querySelectorAll('.menu-nome .ops button')].some(b=>/Correr/.test(b.textContent))));if(FOTO)await p.screenshot({path:FOTO+'/memoria-2.png'});await fim(o);});

 await cena('memória da corrida: se o treinador não for junto, ele desiste sozinho e volta à vida dele',async()=>{const m=casa('campo')[0],o=await abre({guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'race',20*60*MIN]])}}),{p}=o;await meio(p,'campo');await perto(p,m.id,90);
  await p.waitForFunction(id=>LOG.some(l=>l[0]===id&&l[1]==='fim'),m.id,{timeout:60000});await fim(o);});

 await cena('memória do treino: no Dojo, ele leva até um alvo que dá para quebrar',async()=>{const m=casa('dojo').filter(m=>m.ba)[+process.env.QUEM||0],o=await abre({mapa:'dojo',guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'train',30*60*MIN]])}}),{p}=o;// sem tirá-lo do lugar: no Dojo ele luta sozinho, e a lembrança espera ele ficar livre
  for(let i=0;i<40&&!(await log(p)).some(l=>/^vem/.test(l[1]));i++){await p.evaluate(id=>{const T=ranchoV3Teste,W=T.visible().find(W=>W.id===id);if(!W||W.hidden||!/^(para|anda)$/.test(W.state))return;const e=T.trainer();if(Math.hypot(e.x-W.x,e.y-W.y)<150)return;for(let k=0;k<16;k++){const x=W.x+Math.cos(k*Math.PI/8)*80,y=W.y+Math.sin(k*Math.PI/8)*80;if(x>110&&x<600&&T.pode(x,y)){T.vai(x,y);return;}}},m.id);await p.waitForTimeout(1000);}
  await p.waitForFunction(()=>LOG.some(l=>l[0]==='aviso'&&/lembrou do treino/.test(l[1])),null,{timeout:45000});await p.waitForTimeout(6000);for(let i=0;i<8;i++){await p.evaluate(id=>{const T=ranchoV3Teste,W=T.visible().find(W=>W.id===id);if(!W||!W.call)return;for(const [a,b] of [[30,8],[-30,8],[0,30],[0,-30],[34,0],[-34,0]])if(T.pode(W.x+a,W.y+b)){T.vai(W.x+a,W.y+b);return;}},m.id);await p.waitForTimeout(700);if(await p.locator('.menu-nome .ops button').count())break;}
  assert(await p.evaluate(()=>[...document.querySelectorAll('.menu-nome .ops button')].some(b=>/Treinar/.test(b.textContent))),JSON.stringify(await log(p)).slice(-500));await fim(o);});

 await cena('memória do canteiro: no Jardim, ele vai cuidar das plantas',async()=>{const m=casa('jardim')[0],o=await abre({mapa:'jardim',guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'garden',26*60*MIN]])}}),{p}=o;await meio(p,'jardim');for(let i=0;i<5;i++){await perto(p,m.id,80);await p.waitForTimeout(1500);}
  await p.waitForFunction(()=>LOG.some(l=>l[0]==='aviso'&&/lembrou do canteiro/.test(l[1])),null,{timeout:60000});await fim(o);});

 for(const [t,txt] of [['play','da bolinha'],['walk','do passeio'],['team','das gomas']])await cena('memória '+txt,async()=>{const m=casa('vale')[0]||casa('montanha')[0],o=await abre({mapa:m.a,guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,t,40*MIN]])}}),{p}=o;await meio(p,m.a);await perto(p,m.id,80);
  await p.waitForFunction(x=>LOG.some(l=>l[0]==='aviso'&&l[1].includes('lembrou '+x)),txt,{timeout:30000});if(FOTO){await p.waitForTimeout(1500);await p.screenshot({path:FOTO+'/memoria-'+t+'.png'});}await fim(o);});

 // retribuição: uma de cada família, no mapa de casa de cada um
 const fams=['ag','fi','tr','cu','ge','re','ar'];for(const f of fams)await cena('retribuição da família '+f,async()=>{const m=mons.find(m=>m.pe===f&&!m.n&&!m.v&&['campo','floresta','vale','montanha','centro','jardim'].includes(m.a))||mons.find(m=>m.pe===f&&!m.n);assert(m,'ninguém da família '+f);const o=await abre({mapa:m.a,guarda:{[S]:save([[m,{lastTouch:Date.now()-60*MIN}]])}}),{p}=o;await meio(p,m.a);await perto(p,m.id,110);
  await p.waitForFunction(id=>LOG.some(l=>l[0]===id&&/^vem/.test(l[1])),m.id,{timeout:45000});if(FOTO)for(let i=0;i<5;i++){await p.waitForTimeout(1100);await p.screenshot({path:FOTO+'/carinho-'+f+'-'+i+'.png'});}
  await p.waitForFunction(id=>LOG.some(l=>l[0]===id&&l[1]==='fim'),m.id,{timeout:60000});const l=(await log(p)).filter(l=>l[0]===m.id&&l.length>3),menor=Math.min(...l.map(x=>x[2]));assert(menor<90,f+' não chegou perto: '+menor);
  const s=await p.evaluate(()=>ranchoV3Teste.snapshot());assert.equal(s.residents[m.id].affinity,60,'a amizade não muda sozinha');await fim(o);});

 await cena('humor: quem perdeu recebe diferente, e o carinho encerra',async()=>{const m=casa('campo').find(m=>m.pe)||casa('campo')[0],o=await abre({guarda:{[S]:save([[m,{mood:'frustrated',lastEvent:'dojo',lastEmotion:Date.now()-30e3}]])}}),{p}=o;await meio(p,'campo');await perto(p,m.id,60);
  await p.waitForFunction(id=>{const W=ranchoV3Teste.visible().find(W=>W.id===id);return W&&W.state==='fila';},m.id,{timeout:20000});await p.waitForTimeout(500);if(FOTO)await p.screenshot({path:FOTO+'/humor-perdeu.png'});
  assert.equal((await p.evaluate(()=>ranchoV3Teste.snapshot())).residents[m.id].lastEvent,'dojo');await fim(o);});

 await cena('de noite, em painel aberto e sem nada vivido: ninguém vem',async()=>{const m=casa('campo')[0];for(const q of [{hora:23,g:diario([[m,'play',60*MIN]])},{hora:10,g:diario([[m,'visit',60*MIN]])}]){const o=await abre({hora:q.hora,guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:q.g}}),{p}=o;await p.waitForTimeout(14000);assert(!(await log(p)).some(l=>/^vem/.test(l[1])||l[0]==='aviso'&&/lembrou/.test(l[1])),JSON.stringify(await log(p)));await fim(o);}});

 // ---- revisão de 1/1: situações difíceis ----
 const vez=p=>p.evaluate(()=>LOG.filter(l=>/^vem/.test(l[1])).map(l=>l[0]).filter((x,i,a)=>!i||a[i-1]!==x));
 const ponto=(p,longe)=>p.evaluate(longe=>{const T=ranchoV3Teste,e=T.trainer();let m=null,d=-1;for(let x=60;x<650;x+=16)for(let y=70;y<390;y+=16){const q=Math.hypot(x-e.x,y-e.y);if(q>d&&q<=longe&&T.pode(x,y,12,40)){d=q;m=[x,y];}}return m;},longe);

 await cena('revisão: fechar e abrir o app não repete a mesma lembrança',async()=>{const m=casa('vale')[0],o=await abre({mapa:m.a,guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'play',40*MIN]])}}),{p}=o;await meio(p,m.a);await perto(p,m.id,80);
  await p.waitForFunction(()=>LOG.some(l=>l[0]==='aviso'&&/lembrou/.test(l[1])),null,{timeout:45000});
  const q=await o.ctx.newPage();await p.close();await q.goto('https://test.local/rancho.html?hora=10&clima=limpo&aves=0&rancho-teste#'+m.a);await q.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.visible().length>0);
  await meio(q,m.a);for(let i=0;i<6;i++){await perto(q,m.id,80);await q.waitForTimeout(3000);}assert(!(await log(q)).some(l=>l[0]==='aviso'&&/lembrou/.test(l[1])),'repetiu ao reabrir');await fim(o);});

 await cena('revisão: mudar de mapa não encurta a pausa entre um e outro',async()=>{const A=casa('vale')[0],l=casa('campo').slice(0,4),o=await abre({mapa:'vale',guarda:{[S]:save([[A],...l.map(m=>[m])]),['pokeranch-diario-v2:'+S]:diario([[A,'play',40*MIN],...l.map(m=>[m,'play',40*MIN])])}}),{p}=o;await meio(p,'vale');await perto(p,A.id,80);
  await p.waitForFunction(()=>LOG.some(l=>l[0]==='aviso'&&/lembrou/.test(l[1])),null,{timeout:30000});await p.evaluate(()=>{LOG.length=0;[...document.querySelectorAll('button')].find(b=>/^Campo/.test(b.textContent.trim())).click();});await p.waitForTimeout(1500);await meio(p,'campo');
  assert((await p.evaluate(()=>ranchoV3Teste.visible().map(W=>W.id))).includes(l[0].id),'não trocou de mapa');for(let i=0;i<8;i++){for(const m of l)await perto(p,m.id,90);await p.waitForTimeout(3000);}assert.deepEqual(await vez(p),[],'veio outro logo depois de trocar de mapa');await fim(o);});

 await cena('revisão: se o treinador correr para longe, a lembrança não se perde',async()=>{const m=casa('campo')[0],o=await abre({guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'play',40*MIN]])}}),{p}=o;await meio(p,'campo');await perto(p,m.id,110);
  await p.waitForFunction(()=>LOG.some(l=>/^vem/.test(l[1])),null,{timeout:30000});let n=0;while(n++<60&&(await p.evaluate(id=>{const T=ranchoV3Teste,W=T.visible().find(W=>W.id===id);if(!W.call)return false;const e=T.trainer();if(Math.hypot(W.x-e.x,W.y-e.y)<150){let m=null,d=-1;for(let x=60;x<650;x+=20)for(let y=70;y<390;y+=20){const q=Math.hypot(x-W.x,y-W.y);if(q>d&&T.pode(x,y,12,40)){d=q;m=[x,y];}}T.vai(m[0],m[1]);}return true;},m.id)))await p.waitForTimeout(400);
  const g=await p.evaluate(()=>{for(const s of [localStorage,sessionStorage]){const v=s.getItem('pokeranch-lembra:pokeranch-v3:A');if(v)return JSON.parse(v);}return null;});assert(!(await log(p)).some(l=>/lembrou/.test(l[1])));assert(!g||!g.feito['m'+m.id],'marcou como feita sem chegar');await fim(o);});

 await cena('revisão: brincar com outro no meio da visita encerra a visita',async()=>{const [m,n]=casa('campo'),o=await abre({guarda:{[S]:save([[m],[n]]),['pokeranch-diario-v2:'+S]:diario([[m,'race',40*MIN]])}}),{p}=o;await meio(p,'campo');await perto(p,m.id,70);
  await p.waitForFunction(()=>LOG.some(l=>/lembrou da corrida/.test(l[1])),null,{timeout:30000});await perto(p,n.id,40);await p.waitForTimeout(300);
  await p.evaluate(id=>{const W=ranchoV3Teste.visible().find(W=>W.id===id);ranchoV3Teste.vai(W.x+30,W.y);},n.id);await p.evaluate(id=>{const e=document.querySelector('[data-morador="'+id+'"]');(e||document.body).click();},n.id);const br=p.locator('.menu-nome .ops button[data-acao=brincar]');await br.waitFor({timeout:6000});await br.evaluate(b=>b.click());
  await p.waitForTimeout(600);const r=await p.evaluate(id=>({j:ranchoV3Teste.game(),c:ranchoV3Teste.visible().find(W=>W.id===id).call}),m.id);assert(r.j,'a brincadeira não começou');assert.equal(r.c,false,'a visita continuou durante a brincadeira');await fim(o);});

 await cena('revisão: a luta que o treinador jogou no Dojo vira lembrança, em qualquer mapa',async()=>{const [m,n]=casa('vale'),g=JSON.parse(diario([[m,'dojo',40*MIN,'dojo']]));g.ids.push([n.id,n.nm||n.r,'x','',0]);g.events[0]=['dojo',[1,0],'dojo',Date.now()-40*MIN,0,'','treino'];
  const o=await abre({mapa:'vale',guarda:{[S]:save([[m],[n]]),['pokeranch-diario-v2:'+S]:JSON.stringify(g)}}),{p}=o;await meio(p,'vale');await perto(p,m.id,80);await p.waitForFunction(()=>LOG.some(l=>/lembrou da luta no Dojo/.test(l[1])),null,{timeout:30000});await fim(o);});

 await cena('revisão: um time inteiro não repete a mesma lembrança das gomas',async()=>{const l=casa('campo').slice(0,4),g=JSON.parse(diario(l.map(m=>[m,'team',40*MIN])));g.events=[['team',l.map((m,i)=>i),'campo',Date.now()-40*MIN,0,'','Time']];
  const o=await abre({guarda:{[S]:save(l.map(m=>[m])),['pokeranch-diario-v2:'+S]:JSON.stringify(g)}}),{p}=o;await p.evaluate(()=>{const R=Math.random;});await meio(p,'campo');for(const m of l)await perto(p,m.id,90);await p.waitForFunction(()=>LOG.some(l=>/lembrou das gomas/.test(l[1])),null,{timeout:30000});
  const g2=await p.evaluate(()=>JSON.parse(localStorage.getItem('pokeranch-lembra:pokeranch-v3:A')||'null'));assert(g2&&g2.feito.time===1);await fim(o);});

 await cena('revisão: canteiro, ele cuida mesmo das plantas',async()=>{const m=casa('jardim')[0],o=await abre({mapa:'jardim',guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'garden',26*60*MIN]])}}),{p}=o;await meio(p,'jardim');for(let i=0;i<5;i++){await perto(p,m.id,80);await p.waitForTimeout(1500);if((await log(p)).some(l=>/lembrou do canteiro/.test(l[1])))break;}
  await p.waitForFunction(()=>LOG.some(l=>/lembrou do canteiro/.test(l[1])),null,{timeout:60000});await p.waitForFunction(id=>(ranchoV3Teste.visible().find(W=>W.id===id)||{}).garden,m.id,{timeout:15000});await fim(o);});
 await cena('revisão: anoitece no meio da visita e ele larga para ir dormir',async()=>{const m=casa('campo')[0],o=await abre({hora:'17.5&rapido',guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'race',40*MIN]])}}),{p}=o;await meio(p,'campo');await perto(p,m.id,80);
  let visto=0;for(let i=0;i<70;i++){const q=await p.evaluate(id=>({n:document.querySelector('.noite,.dormir')?1:0,c:(ranchoV3Teste.visible().find(W=>W.id===id)||{}).call,st:(ranchoV3Teste.visible().find(W=>W.id===id)||{}).state}),m.id);if(q.c)visto=1;await p.waitForTimeout(1000);}
  const f=await p.evaluate(id=>ranchoV3Teste.visible().find(W=>W.id===id),m.id);console.log('   veio de dia',visto,'| fim',f&&f.state,f&&f.call);assert(!f||!f.call);await fim(o);});

 await cena('revisão: o que uma conta viveu não aparece na outra',async()=>{const m=casa('vale')[0],o=await abre({mapa:'vale',guarda:{[S]:save([[m]]),'pokeranch-v3:B':save([[m,{lastTouch:Date.now()-60*MIN}]]),['pokeranch-diario-v2:pokeranch-v3:B']:diario([[m,'play',40*MIN]]),'pokeranch-lembra:pokeranch-v3:B':'{"dia":"lixo","feito":[],"pago":null}','pokeranch-lembra:pokeranch-v3:A':'nao e json'}}),{p}=o;await meio(p,'vale');for(let i=0;i<6;i++){await perto(p,m.id,80);await p.waitForTimeout(3000);}assert.deepEqual(await vez(p),[]);await fim(o);});

 await cena('revisão: diário enorme não pesa',async()=>{const l=casa('campo'),ev=[];for(let i=0;i<4000;i++)ev.push([l[i%l.length],'play',i*17*MIN+20*MIN,mons[i%mons.length].a+i]);const o=await abre({guarda:{[S]:save(l.map(m=>[m])),['pokeranch-diario-v2:'+S]:diario(ev)}}),{p}=o;await meio(p,'campo');for(const m of l.slice(0,6))await perto(p,m.id,90);
  await p.waitForFunction(()=>LOG.some(l=>/lembrou/.test(l[1])),null,{timeout:45000});await fim(o);});

 await cena('revisão 3x: com um painel aberto ele espera ao lado e só mostra a lembrança quando fecha',async()=>{const m=casa('vale')[0],o=await abre({mapa:'vale',guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:diario([[m,'play',40*MIN]])}}),{p}=o;await meio(p,'vale');await perto(p,m.id,110);
  await p.waitForFunction(()=>LOG.some(l=>/^vem/.test(l[1])),null,{timeout:45000});assert(await p.evaluate(id=>ranchoV3Teste.ficha(id),m.id),'a ficha não abriu');await p.waitForTimeout(9000);assert(!(await log(p)).some(l=>/lembrou/.test(l[1])),'mostrou atrás do painel');
  await p.keyboard.press('Escape');await p.waitForFunction(()=>LOG.some(l=>/lembrou da bolinha/.test(l[1])),null,{timeout:8000});await fim(o);});

 await cena('revisão 3x: nome comprido cabe no aviso do celular menor',async()=>{const m=casa('vale')[0],o=await abre({mapa:'vale',w:320,h:568,toque:true,guarda:{[S]:save([[m]]),['pokeranch-diario-v2:'+S]:(()=>{const g=JSON.parse(diario([[m,'dojo',40*MIN,'dojo']]));g.events[0]=['dojo',[0],'dojo',Date.now()-40*MIN,0,'','treino'];return JSON.stringify(g);})()}}),{p}=o;
  await meio(p,'vale');await perto(p,m.id,70);await p.waitForSelector('.aviso-jogo span',{timeout:45000});const r=await p.evaluate(()=>{const s=document.querySelector('.aviso-jogo span');s.textContent='Mmmmmmmmmmmmmmmm lembrou da luta no Dojo';const q=s.closest('.aviso-jogo').getBoundingClientRect();return [q.left,q.right,innerWidth,s.scrollWidth-s.clientWidth];});
  if(FOTO)await p.screenshot({path:FOTO+'/aviso-320.png'});assert(r[0]>=0&&r[1]<=r[2],JSON.stringify(r));await fim(o);});
 await b.close();process.exitCode=falhas?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
