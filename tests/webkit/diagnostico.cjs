// Separa erro do jogo de diferença do teste: relógio de verdade, sprites de verdade do SpriteCollab, sem nenhuma conta real.
// MOTOR=webkit|chromium. FOTO=pasta guarda as telas.
const motor=process.env.MOTOR||'webkit',navegador=require('playwright')[motor],fs=require('node:fs'),path=require('node:path');
const stage=path.resolve(__dirname,'../..'),FOTO=process.env.FOTO;
const campo=x=>Array.isArray(x)?{arrayValue:{values:x.map(campo)}}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const doc=(id,o)=>({name:'synthetic/'+id,fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,campo(v)]))});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAACACAYAAAAClekiAAAAX0lEQVR4nO3UIRJAUBhGUSxOEixVkGyOTFAEN5wb38x/5qVvGDQ+H+Z9Pd8OjmW73UxffwAAqJI9ADQAFbIHgAagQvYA0ABUyB4AGoAK2QNAA1AhewBoACpkDwAN4P8uQ8IgmXtwG7cAAAAASUVORK5CYII=','base64');
(async()=>{const b=await navegador.launch();console.log(motor+' '+b.version());
 const abre=async(w,h,toque,cards,falsas)=>{const erros=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:toque,isMobile:toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block'}),p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>{if(/^DIAG/.test(m.text()))console.log('  '+m.text());});
  /* no WebKit o teste também intercepta as imagens blob:, e barrar uma delas daria um erro que o jogo não tem */await ctx.route(u=>u.protocol!=='blob:',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname),cors={'access-control-allow-origin':'*'};
   if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:u.pathname.endsWith('/time')?cards:[]},headers:cors});
   if(u.hostname==='raw.githubusercontent.com'){if(falsas&&u.pathname.endsWith('.png'))return r.fulfill({headers:cors,contentType:'image/png',body:png});return r.continue();}
   if(u.hostname!=='test.local'||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   if(/tt\.[0-9a-f]{8}\.ranch\.js$/.test(f)){const t=fs.readFileSync(f,'utf8');return r.fulfill({contentType:'application/javascript',body:t.replace('MONTA_CARD=monta;',"{var M0=monta;monta=function(q){return M0(q).then(function(m){console.log('DIAG montou '+q.nome+' '+m.at[1]+'x'+m.at[2]);return m;},function(e){console.log('DIAG NAO montou '+q.nome+': '+(e&&(e.name+' '+e.message+' tipo '+e.type)||e));throw e;});};}MONTA_CARD=monta;")});}
   return r.fulfill({path:f});});
  await p.addInitScript(()=>{if(location.protocol==='about:')return;localStorage.setItem('reserva-eu','piedro');localStorage.setItem('tt-offline-ok','1');window.TTFB={init(){},quem(cb){cb({uid:'A'});}};});
  return {p,ctx,erros,vai:async(m,q='')=>{await p.goto('about:blank');await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&aves=0&rancho-teste'+q+'#'+m);await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.visible().length>0,null,{timeout:30000});await p.waitForTimeout(900);}};};
 const foto=(p,n)=>FOTO&&p.screenshot({path:FOTO+'/diag-'+motor+'-'+n+'.jpg',type:'jpeg',quality:60,scale:'css'}).catch(()=>{});
 const passo=async(n,f)=>{try{console.log('## '+n);await f();}catch(e){console.log('  ERRO '+e.message.slice(0,400));}};
 const novo=[doc('new',{dex:114,nome:'Tangela',apelido:'Teste',area:'jardim',nature:'Timid',regiao:'kanto',tipos:['grass'],f:15}),doc('evo',{dex:6,nome:'Charizard',apelido:'Outro',area:'vulcao',nature:'Bold',regiao:'kanto',tipos:['fire','flying'],f:14})];
 for(const falsas of [false,true])await passo('Pokémon do [+], folha '+(falsas?'de mentira':'de verdade'),async()=>{const o=await abre(390,844,true,novo,falsas);await o.vai('jardim');await o.p.waitForTimeout(7000);
  console.log('  residentes '+JSON.stringify(await o.p.evaluate(()=>['x-new','x-evo'].map(i=>!!ranchoV3Teste.morador(i)))),'erros '+JSON.stringify(o.erros));await foto(o.p,'mais-'+(falsas?'mentira':'verdade'));
  // cada passo que a folha percorre, um por um
  console.log('  passos '+JSON.stringify(await o.p.evaluate(async()=>{const s='https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/0114/Walk-Anim.png',out={};const t=async(n,f)=>{try{out[n]=await f();}catch(e){out[n]='ERRO '+(e&&(e.name||e.type)+' '+(e.message||''));}};let r,bl;
   await t('fetch',async()=>{r=await fetch(s,{mode:'cors',credentials:'omit'});return r.status+' '+r.type+' '+r.headers.get('content-type');});
   await t('caches',async()=>{const c=await caches.open('diag');await c.put(s,r.clone());const q=await c.match(s);return (await q.blob()).size;});
   await t('blob',async()=>{bl=await r.blob();return bl.size+' '+bl.type;});
   const im=(u,c)=>new Promise((ok,no)=>{const i=new Image();if(c)i.crossOrigin='anonymous';i.onload=()=>ok(i.width+'x'+i.height);i.onerror=no;i.src=u;});
   await t('imagem blob com crossOrigin',()=>im(URL.createObjectURL(bl),1));await t('imagem blob sem crossOrigin',()=>im(URL.createObjectURL(bl)));await t('imagem direta',()=>im(s,1));return out;})));await o.ctx.close();});
 await passo('arte das Expedições',async()=>{const o=await abre(390,844,true,[],false);await o.vai('campo');await o.p.locator('.exped-btn').first().tap();await o.p.waitForSelector('.exped-cena');
  for(const ms of [500,2500,6000]){await o.p.waitForTimeout(ms);console.log('  +'+ms+' '+JSON.stringify(await o.p.evaluate(()=>[...document.querySelectorAll('.exped-cena')].slice(0,2).map(c=>[...c.querySelectorAll('img,canvas')].map(e=>e.tagName==='IMG'?['img',e.currentSrc.split('/').pop(),e.complete,e.naturalWidth]:(()=>{try{const d=e.getContext('2d').getImageData(0,0,e.width,Math.ceil(e.height/3)).data;let n=0,q=new Set();for(let i=0;i<d.length;i+=400){if(d[i+3])n++;q.add(d[i]+','+d[i+1]+','+d[i+2]);}return ['canvas',e.width,e.height,'pintados '+n,'cores '+q.size];}catch(x){return ['canvas',x.message];}})())))));await foto(o.p,'expedicoes-'+ms);}
  console.log('  erros '+JSON.stringify(o.erros));await o.ctx.close();});
 await passo('painéis com relógio de verdade',async()=>{const o=await abre(390,844,true,[],false);await o.vai('campo');await o.p.locator('.diario-btn').first().tap();await o.p.waitForTimeout(900);const ret=s=>o.p.locator(s).first().evaluate(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round);});console.log('  Diário '+await ret('#rancho-diario'));
  await o.vai('dojo');await o.p.locator('.mural-bt').first().evaluate(e=>e.click());await o.p.waitForTimeout(400);await o.p.locator('.acoes.mural button').first().evaluate(e=>e.click());await o.p.waitForSelector('.tor-chave[open]',{timeout:60000});await o.p.waitForTimeout(600);console.log('  chave '+await ret('.tor-chave'));await foto(o.p,'chave');
  await o.p.locator('.tor-chave .tb').evaluate(e=>e.click());for(const ms of [1000,2500,4000]){await o.p.waitForTimeout(ms);if(await o.p.locator('.dica-jogo').count())console.log('  fala do torneio '+await ret('.dica-jogo')+' caixa '+await ret('.mapa-box'));}await foto(o.p,'torneio');console.log('  erros '+JSON.stringify(o.erros));await o.ctx.close();});
 await b.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
