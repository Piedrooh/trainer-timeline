// Percorre o beta inteiro com contas de mentira e um Firestore em memória; tira telas e mede o que está quebrado. Só para a branch de QA.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const dir=path.resolve(__dirname,'../..'),SITE='https://test.local',origin=SITE+'/trainer-timeline',foto=process.env.FOTO,parte=process.env.PARTE||'';
const val=x=>typeof x==='boolean'?{booleanValue:x}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const F=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]));
const R='projects/pokeranch-521a1/databases/(default)/documents/';
function banco(){const m=new Map();let n=1;return {m,poe(p,o){m.set(p,{name:R+p,updateTime:'t'+n++,fields:F(o)});},
 trata(r){const u=new URL(r.request().url()),me=r.request().method(),cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
  if(me==='OPTIONS')return r.fulfill({status:204,headers:cors});
  const full=decodeURIComponent(u.pathname),rel=full.split('/documents')[1]?.replace(/^[\/]/,'')||'';
  if(me==='POST'&&/:commit$/.test(full)){for(const w of JSON.parse(r.request().postData()).writes){const nm=(w.update?.name||w.delete).split('/documents/')[1];if(w.delete)m.delete(nm);else m.set(nm,{name:R+nm,updateTime:'t'+n++,fields:w.update.fields});}return r.fulfill({headers:cors,json:{}});}
  if(me!=='GET')return r.fulfill({status:403,headers:cors,json:{}});
  if(rel.split('/').length%2===0){const d=m.get(rel);return d?r.fulfill({headers:cors,json:d}):r.fulfill({status:404,headers:cors,json:{}});}
  const ds=[...m].filter(([k])=>k.startsWith(rel+'/')&&!k.slice(rel.length+1).includes('/')).map(x=>x[1]);
  return r.fulfill({headers:cors,json:ds.length?{documents:ds}:{}});}};}
const esp=JSON.parse(fs.readFileSync(dir+'/especies.json')),sum=createHash('sha256').update('dono@example.com').digest('hex');
const pega=(d,f='')=>esp.find(e=>e[0]===d&&(e[6]||'')===f);
function card(b,uid,id,gameId,portrait,nome,dexes){b.poe(`betaUsers/${uid}/cards/${id}`,{gameId,trainerName:nome,trainerId:'12345',portrait,createdAt:'2026-12-31T10:0'+id.length,updatedAt:'x',revision:'r1',pokemonCount:dexes.length});
 dexes.forEach((d,i)=>{const e=pega(d);b.poe(`betaUsers/${uid}/cards/${id}/versions/r1/pokemon/p${i}`,{id:'p'+i,dex:d,species:e[1],nickname:i%2?'Apelido'+i:'',nature:'Timid',shiny:i===2,habitat:'auto',form:'',order:i});});}
const C={uid:'C',email:'nova@example.com',nome:'Conta Nova da Silva'},D={uid:'D',email:'Dono@example.com',nome:'Dono'};
const TELAS={pc:{viewport:{width:1366,height:768}},pcg:{viewport:{width:1920,height:1080}},cel:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'},celp:{viewport:{width:360,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2},deit:{viewport:{width:844,height:390},isMobile:true,hasTouch:true},tab:{viewport:{width:820,height:1180},isMobile:true,hasTouch:true}};
(async()=>{const browser=await chromium.launch();
 async function cena(nome,tela,who,b,fn){
  if(parte&&nome!==parte&&nome+'-'+tela!==parte)return;
  const ctx=await browser.newContext({...TELAS[tela],serviceWorkers:'block'}),log=new Set(),tag=nome+'-'+tela;let k=0;
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());
   if(u.hostname==='firestore.googleapis.com')return b.trata(r);
   if(/googleapis|firebaseapp|google\.com$/.test(u.hostname))return r.abort();
   if(u.origin!==SITE)return r.continue();
   if(!u.pathname.startsWith('/trainer-timeline/')){log.add('FORA DO SITE '+u.pathname);return r.fulfill({status:404,body:''});}
   let f=path.join(dir,decodeURIComponent(u.pathname.slice(17)));if(f.endsWith('/'))f+='index.html';
   if(!fs.existsSync(f)||!fs.statSync(f).isFile()){log.add('404 '+u.pathname);return r.fulfill({status:404,body:''});}
   if(f.endsWith('beta-data.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace(/new Set\(\['[0-9a-f]{64}'\]\)/,"new Set(['"+sum+"'])")});
   return r.fulfill({path:f});});
  const p=await ctx.newPage();p.on('pageerror',e=>log.add('ERRO '+(e.stack||e.message).slice(0,400)));p.on('console',m=>{if(['error','warning'].includes(m.type()))log.add(m.type()+' '+m.text().slice(0,250));});
  p.on('requestfailed',q=>{if(!/google|firebase/.test(q.url()))log.add('falhou '+q.url().slice(0,160)+' '+q.failure()?.errorText);});p.on('response',q=>{if(q.status()>=400&&!/firestore/.test(q.url())&&!q.url().startsWith(SITE))log.add(q.status()+' '+q.url().slice(0,160));});
  p.on('dialog',d=>{log.add('caixa: '+d.message());d.accept().catch(()=>{});});
  await p.addInitScript(w=>{const l=[];let at=w.sem?null:{uid:w.uid,email:w.email,emailVerified:true,displayName:w.nome,getIdToken:async()=>'t-'+w.uid};
   try{if(sessionStorage.saiu)at=null;}catch(e){}
   window.TTFB={init(){},quem(cb){l.push(cb);setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{},sair:async()=>{at=null;sessionStorage.saiu=1;l.forEach(f=>f(null));}};},who);
  const tira=async(n,o={})=>{await p.screenshot({path:`${foto}/${tag}-${String(++k).padStart(2,'0')}-${n}.jpg`,type:'jpeg',quality:o.q||62,scale:'css',fullPage:!!o.full}).catch(e=>log.add('foto '+e.message));
   const m=await p.evaluate(()=>{const r=[],vw=document.documentElement.clientWidth;if(document.documentElement.scrollWidth>vw+1)r.push('rolagem lateral '+document.documentElement.scrollWidth+'>'+vw);
    document.querySelectorAll('img').forEach(i=>{const b=i.getBoundingClientRect();if(b.width&&i.complete&&!i.naturalWidth&&i.getAttribute('src'))r.push('imagem quebrada '+i.src.slice(-70));});
    document.querySelectorAll('button,a,h1,h2,h3,label,span.name,b').forEach(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);if(!b.width||s.visibility==='hidden'||e.closest('.sr-only,.creditos,.legacy-card'))return;if(b.right>vw+2&&b.left<vw&&!e.closest('.irs,.card-scroll,.portrait-gallery'))r.push('sai da tela '+e.tagName+'.'+e.className+' "'+(e.textContent||'').trim().slice(0,30)+'"');if(e.scrollWidth>e.clientWidth+2&&s.overflow!=='visible'&&e.clientWidth)r.push('cortado '+e.tagName+'.'+e.className+' "'+(e.textContent||'').trim().slice(0,40)+'"');});return [...new Set(r)].slice(0,12);}).catch(e=>['medida '+e.message]);
   m.forEach(x=>log.add('['+n+'] '+x));};
  try{await fn(p,tira,log);}catch(e){log.add('PAROU '+(e.stack||e.message).slice(0,500));await tira('parou');}
  console.log('== '+tag);for(const l of log)console.log('   '+l);await ctx.close();}
 const cheia=()=>{const b=banco();card(b,'C','um','firered','red-frlg','Bruninho',[6,25,9,131,143,65,3]);card(b,'C','dois2','scarlet','juliana-scarlet','Ana Carolina de Souza Lima',[906,1000]);card(b,'D','novo1','platinum','dawn-platinum','Teste',[155]);return b;};
 // retratos de verdade
 const games=JSON.parse(fs.readFileSync(dir+'/beta/games.json'));const cheiaR=()=>{const b=cheia();for(const [k,v] of b.m){if(v.fields.gameId){v.fields.portrait.stringValue=games.find(g=>g.id===v.fields.gameId.stringValue).portraits[0].id;}}return b;};
 for(const t of ['pc','cel','deit'])await cena('login',t,{sem:1},banco(),async(p,tira)=>{await p.goto(origin+'/beta/');await p.waitForTimeout(2500);await tira('login');});
 for(const t of ['pc','cel','tab','celp'])await cena('cards',t,C,cheiaR(),async(p,tira,log)=>{
  await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.waitForTimeout(2000);await tira('jogos');await tira('jogos-inteiro',{full:true});
  await p.click('.avatar');await p.waitForTimeout(300);await tira('conta');await p.click('.avatar');
  await p.fill('#game-search','zz');await p.waitForTimeout(200);await tira('busca-vazia');await p.fill('#game-search','');
  await p.click('#show-mine');await p.waitForTimeout(800);await tira('meus');
  await p.click('button.tile[data-card-id=um]');await p.waitForTimeout(3500);await tira('editar');await tira('editar-inteiro',{full:true});
  await p.click('.poke-row .edit >> nth=1');await p.waitForTimeout(1500);await tira('pokemon');
  await p.click('#change-species');await p.fill('#species-search','char');await p.waitForTimeout(500);await tira('pokemon-busca');
  await p.click('.species-result >> nth=1');await p.waitForTimeout(1200);await tira('pokemon-escolhido');await p.click('#commit-pokemon');await p.waitForTimeout(1200);
  await p.click('#add-pokemon');await p.waitForTimeout(400);await tira('adicionar');await p.fill('#species-search','pikachu');await p.click('.species-result >> nth=0');await p.click('#commit-pokemon');await p.waitForTimeout(1200);await tira('editado');
  await p.click('#save-card');await p.waitForTimeout(1500);await tira('salvo');
  await p.click('#show-games');await p.click('button.tile >> nth=0');await p.waitForTimeout(1200);await tira('novo');await p.click('#save-card');await p.waitForTimeout(400);await tira('novo-sem-nome');
  await p.fill('#trainer-name','Voltar');await p.click('#add-pokemon');await p.goBack().catch(()=>{});await p.waitForTimeout(400);
  log.add('voltar com a caixa aberta: '+JSON.stringify(await p.evaluate(()=>[location.pathname,document.querySelector('#pokemon-dialog').open,!document.querySelector('#editor-screen').hidden])));
  await p.goBack().catch(()=>{});await p.waitForTimeout(400);log.add('voltar no editor: '+JSON.stringify(await p.evaluate(()=>[location.pathname,!document.querySelector('#editor-screen').hidden,!document.querySelector('#catalog-screen').hidden])));await tira('depois-do-voltar');});
 await cena('modelos','pc',C,cheiaR(),async(p,tira,log)=>{await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');
  const ids=await p.$$eval('button.tile',l=>l.map(x=>x.dataset.gameId));const vistos=new Set();
  const map=JSON.parse(fs.readFileSync(dir+'/beta/trainer-card-templates.json')).mapping;
  for(const id of ids){await p.click(`button.tile[data-game-id="${id}"]`);await p.waitForTimeout(250);
   if(!vistos.has(map[id].template)||['red','gold','emerald','diamond','sun'].includes(id)){vistos.add(map[id].template);await p.waitForTimeout(500);await p.fill('#trainer-name','Bruno Melo');await p.locator('#card-preview').screenshot({path:`${foto}/modelos-${id}.jpg`,type:'jpeg',quality:60});}
   await p.click('#back-to-catalog');await p.waitForTimeout(80);}});
 const T='hora=10&clima=limpo&rancho-teste';
 const pronto=(p,s)=>p.waitForFunction(x=>window.ranchoV3Teste&&ranchoV3Teste.scope()===x,s,{timeout:60000});
 const pronto2=(p)=>p.waitForFunction(()=>/conta=beta/.test(location.href)&&document.querySelectorAll('.reserva .rk').length>0,undefined,{timeout:60000});
 async function rancho(p,tira,log,t){
  await p.waitForTimeout(3500);await tira('posto');
  for(const a of (t==='pc'?['lago','vulcao','floresta','campo','dojo','jardim','celeiro']:['lago','vulcao','campo'])){await p.evaluate(x=>{document.querySelector('.ir[data-ir='+x+']').click();},a);await p.waitForTimeout(2600);await tira(a);}
  const bts=await p.$$eval('.reserva button',l=>l.filter(b=>b.offsetWidth).map(b=>b.className+'|'+(b.textContent||b.getAttribute('aria-label')||'').trim().slice(0,24)));log.add('botões: '+[...new Set(bts)].join(' ; ').slice(0,900));
  for(const s of ['.diario-btn','.exped-btn','.mapa-btn','.som','.zm','.tela']){const b=p.locator('.reserva '+s).first();if(!await b.count()||!await b.isVisible()){log.add('sem botão '+s);continue;}
   await b.click({timeout:4000}).catch(e=>log.add('clique '+s+' '+e.message.slice(0,200)));await p.waitForTimeout(1300);await tira('botao'+s.replace('.','-'));
   if(s==='.diario-btn'||s==='.exped-btn'||s==='.mapa-btn'){await p.keyboard.press('Escape');await p.waitForTimeout(500);if(await p.evaluate(()=>!!document.querySelector('dialog[open]'))){log.add(s+': Esc não fecha');await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));}}}
 }
 for(const t of ['pc','pcg','cel','deit','tab'])await cena('ranchonovo',t,C,cheiaR(),async(p,tira,log)=>{
  await p.goto(origin+'/rancho.html?beta=1&'+T);await p.waitForTimeout(700);await tira('carregando');await pronto(p,'pokeranch-v3:beta:C');log.add('moradores '+(await p.evaluate(()=>Object.keys(ranchoV3Teste.snapshot().residents).length)));await rancho(p,tira,log,t);});
 for(const t of ['pc','cel'])await cena('ranchovazio',t,C,banco(),async(p,tira,log)=>{await p.goto(origin+'/rancho.html?beta=1&'+T);await pronto(p,'pokeranch-v3:beta:C');await p.waitForTimeout(1200);await tira('aviso');await rancho(p,tira,log,t);});
 for(const t of ['pc','cel','celp','tab'])await cena('vinculada',t,D,cheiaR(),async(p,tira,log)=>{
  await p.goto(origin+'/index.html');await p.waitForTimeout(2500);await tira('inicio-de-sempre',{full:!process.env.SEMTUDO});
  await p.goto(origin+'/beta/');await p.waitForSelector('#chapters a.chap');await p.waitForTimeout(1800);await tira('meus');if(!process.env.SEMTUDO)await tira('meus-inteiro',{full:true});
  const n=()=>p.evaluate(()=>[...document.querySelector('#chapters').shadowRoot.querySelectorAll('a.chap')].filter(a=>a.offsetWidth).length+'+'+document.querySelectorAll('#games-grid .tile').length+' '+document.querySelector('#catalog-total').textContent);
  log.add('cards: '+await n());await p.fill('#game-search','johto');log.add('busca johto: '+await n());await p.fill('#game-search','');await p.click('#show-games');log.add('jogos: '+await n());await tira('jogos');await p.click('#show-mine');log.add('de volta: '+await n());
  log.add('fontes: '+await p.evaluate(()=>document.fonts.ready.then(()=>[...new Set([...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family))].join(', '))));
  await p.click('a.chap[data-legacy-id=piedro]');await p.waitForTimeout(2000);log.add('abriu '+p.url());await tira('card-piedro');
  log.add('fontes no card: '+await p.evaluate(()=>[...new Set([...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family))].join(', ')));
  await p.click('header .gbtn >> nth=1');await p.waitForTimeout(1500);log.add('capítulo anterior '+p.url());await tira('card-lumiose');
  await p.click('header .back');await p.waitForSelector('#chapters a.chap');await p.waitForTimeout(1200);log.add('seta '+p.url()+' cards '+await n());await tira('seta-voltou');
  const modo=()=>p.evaluate(()=>[matchMedia('(pointer:coarse)').matches,screen.width,screen.height,document.documentElement.className].join(' '));log.add('modo no beta '+await modo());
  await p.click('#ranch-link');await pronto2(p,'pokeranch-v3:D');log.add('modo no rancho '+await modo());log.add('rancho '+p.url());await p.waitForTimeout(2500);await tira('posto');});
 for(const t of ['pc','cel'])await cena('paginas',t,{sem:1},banco(),async(p,tira,log)=>{for(const r of ['johto','kanto','hisui','galar','unova-white','lumiose','sinnoh','alola']){await p.goto(origin+'/regiao/'+r+'.html');await p.waitForTimeout(1300);await tira(r);
  await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';document.querySelector('#card').scrollIntoView();});await p.waitForTimeout(900);await tira(r+'-card');}});
 await cena('fora','pc',D,cheiaR(),async(p,tira,log)=>{await p.goto(origin+'/regiao/piedro.html');await p.waitForTimeout(800);await p.click('header .back');await p.waitForTimeout(800);log.add('sem o beta a seta vai para '+p.url());});

 const rola=p=>p.evaluate(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,60));}scrollTo(0,0);await new Promise(r=>setTimeout(r,500));});
 for(const t of ['pc','cel'])await cena('casos',t,C,cheiaR(),async(p,tira,log)=>{
  let modo='';const F='https://firestore.googleapis.com/**';
  await p.route(F,r=>modo==='500'?r.fulfill({status:500,headers:{'access-control-allow-origin':'*'},json:{}}):modo==='403'&&/:commit$/.test(r.request().url())?r.fulfill({status:403,headers:{'access-control-allow-origin':'*'},json:{}}):modo==='fora'?r.abort():r.fallback());
  const est=()=>p.evaluate(()=>({url:location.search,tela:!document.querySelector('#login-screen').hidden?'login':!document.querySelector('#editor-screen').hidden?'editor':'catálogo',aviso:document.querySelector('#toast').hidden?'':document.querySelector('#toast').textContent,status:document.querySelector('#catalog-status').textContent,erro:document.querySelector('#editor-error').textContent,total:document.querySelector('#catalog-total').textContent,cards:document.querySelectorAll('#games-grid .tile.mine').length}));
  const diz=async n=>log.add(n+': '+JSON.stringify(await est()));
  modo='500';await p.goto(origin+'/beta/');await p.waitForTimeout(2500);await diz('banco com erro');await tira('banco-com-erro');
  modo='';await p.click('#catalog-status button');await p.waitForSelector('button.tile');await diz('tentou de novo');await rola(p);await tira('jogos-todos',{full:true});
  log.add('artes sem carregar: '+await p.evaluate(()=>[...document.querySelectorAll('.tile img')].filter(i=>!i.naturalWidth).length)+' de '+await p.evaluate(()=>document.querySelectorAll('.tile img').length));
  await p.goto(origin+'/beta/?card=um');await p.waitForSelector('#editor-screen:not([hidden])');await diz('link do card');await p.goBack().catch(()=>{});await p.waitForTimeout(500);log.add('voltar depois do link: '+p.url());
  await p.goto(origin+'/beta/?card=naoexiste');await p.waitForSelector('button.tile');await p.waitForTimeout(300);await diz('link de card que não existe');
  await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.click('#show-mine');await p.click('button.tile[data-card-id=dois2]');await p.fill('#trainer-name','Nome Que Não Salvou');modo='403';await p.click('#save-card');await p.waitForTimeout(1500);await diz('salvar negado');log.add('erro à vista: '+await p.evaluate(()=>{const b=document.querySelector('#editor-error').getBoundingClientRect();return b.top>50&&b.bottom<innerHeight-60;}));await tira('salvar-negado');
  modo='fora';await p.click('#save-card');await p.waitForTimeout(1500);await diz('salvar sem internet');modo='';await p.click('#save-card');await p.waitForTimeout(1500);await diz('salvou depois');
  await p.goForward().catch(()=>{});await p.waitForTimeout(300);await diz('avançar depois de salvar');
  await p.click('button.tile[data-card-id=dois2]');await p.click('#delete-card');await p.waitForTimeout(1500);await diz('excluiu');await tira('excluiu');
  await p.click('button.tile[data-card-id=um]');await p.fill('#trainer-name','Mudou');await p.click('#ranch-mini, #ranch-link >> visible=true').catch(e=>log.add('sem atalho do rancho no editor '+e.message.slice(0,80)));await p.waitForTimeout(1500);log.add('rancho a partir do editor: '+p.url());
  await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.click('.avatar');await p.click('#logout');await p.waitForTimeout(500);await diz('saiu');
  await p.goto(origin+'/rancho.html?beta=1');await p.waitForTimeout(3000);log.add('rancho sem login: '+p.url());await tira('rancho-sem-login');});
 const outro=async(p,log,b)=>{await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.click('#show-mine');await p.click('button.tile[data-card-id=um]');b.m.get('betaUsers/C/cards/um').fields.updatedAt.stringValue='outro aparelho';await p.fill('#trainer-name','Por cima');await p.click('#save-card');await p.waitForTimeout(1500);log.add('mudou em outro aparelho: '+await p.evaluate(()=>document.querySelector('#editor-error').textContent)+' | no banco: '+b.m.get('betaUsers/C/cards/um').fields.trainerName.stringValue);await p.click('#back-to-catalog');await p.click('button.tile[data-card-id=um]');await p.fill('#trainer-name','Agora sim');await p.click('#save-card');await p.waitForTimeout(1500);log.add('depois de reabrir: '+b.m.get('betaUsers/C/cards/um').fields.trainerName.stringValue);{const [p2]=[await p.context().newPage()];await p2.addInitScript(()=>{const at={uid:'C',email:'nova@example.com',emailVerified:true,displayName:'C',getIdToken:async()=>'t-C'};window.TTFB={init(){},quem(cb){setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{},sair:async()=>{}};});await p2.goto(origin+'/beta/');await p2.waitForSelector('button.tile');
   await p2.evaluate(async()=>{const l=await PokeRanchBeta.listCards(),c=l.find(x=>x.id==='um');c.pokemon[0].dex=5;c.pokemon[0].species='Charmeleon';await PokeRanchBeta.saveCard(c);});await p2.close();await p.bringToFront();await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.waitForTimeout(1200);
   await p.click('button.tile[data-card-id=um]');log.add('espécie trocada pelo rancho aparece no editor: '+await p.evaluate(()=>document.querySelector('.poke-row').textContent));await p.fill('#trainer-name','Depois da evolução');await p.click('#save-card');await p.waitForTimeout(1500);log.add('salvar depois da evolução: '+b.m.get('betaUsers/C/cards/um').fields.trainerName.stringValue+' '+await p.evaluate(()=>document.querySelector('#editor-error').textContent));}
  await p.click('button.tile[data-card-id=um]');await p.click('#add-pokemon');await p.fill('#species-search','mewtwo');await p.keyboard.press('Enter');log.add('Enter escolheu: '+await p.inputValue('#species-search')+' / '+await p.evaluate(()=>document.querySelector('#pokemon-error').textContent));};
 {const b=cheiaR();await cena('conflito','cel',C,b,(p,t,log)=>outro(p,log,b));}
 const muitos=()=>{const b=banco();card(b,'C','g1','red','red-rgb','Kanto Inteiro',[1,4,7,25,35,39,52,54,58,60,63,66,74,79,92,95,104,106,107,113,115,122,123,127,129,130,131,133,143,149,150,151]);card(b,'C','g22','champions','willem-champions','W',[658,700,887,906,911,1000,1007,1024]);
  const fm=esp.filter(e=>e[6]);let i=0;const alvo=fm.filter((_,n)=>n%5===0).slice(0,20);b.poe('betaUsers/C/cards/g333',{gameId:'legends-arceus',trainerName:'Formas',trainerId:'',portrait:'rei-pla',createdAt:'2026-12-31T10:09',updatedAt:'x',revision:'r1',pokemonCount:alvo.length});
  alvo.forEach((e,i)=>b.poe('betaUsers/C/cards/g333/versions/r1/pokemon/p'+i,{id:'p'+i,dex:e[0],species:e[1],nickname:'',nature:'Jolly',shiny:i%2===0,habitat:'auto',form:e[6],order:i}));card(b,'C','g4444','ultra-sun','elio-usum','Nome de Treinador Bem Comprido Para Testar o Card',[6,25,9,131,143,65,3,1]);['Hisuian Electrode','Galarian Darmanitan',"Galarian Farfetch'd",'Kangaskhan','Um Apelido Enorme Que Não Cabe Nunca','Crabominable','Fletchinder','Aço'].forEach((n,i)=>{b.m.get('betaUsers/C/cards/g4444/versions/r1/pokemon/p'+i).fields.nickname.stringValue=n;});return b;};
 for(const t of ['pc','cel'])await cena('cheio',t,C,muitos(),async(p,tira,log)=>{
  await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.click('#show-mine');await tira('meus');
  for(const id of ['g1','g333','g4444']){await p.click('button.tile[data-card-id='+id+']');await p.waitForTimeout(800);await rola(p);await p.waitForTimeout(2500);await tira('card-'+id,{full:true});await p.locator('#card-preview').screenshot({path:`${foto}/previa-${t}-${id}.png`}).catch(()=>{});log.add(id+' sem imagem: '+await p.evaluate(()=>[...document.querySelectorAll('.poke-row .sprite-placeholder')].map(x=>x.closest('.poke-row').textContent).join(', ')));log.add(id+' sem rosto no card: '+await p.evaluate(()=>[...document.querySelectorAll('.legacy-slot img')].filter(i=>!i.naturalWidth).map(i=>i.alt).join(', ')));await p.click('#back-to-catalog');}
  await p.goto(origin+'/rancho.html?beta=1&'+T);await pronto(p,'pokeranch-v3:beta:C');await p.waitForTimeout(3000);log.add('moradores '+await p.evaluate(()=>Object.keys(ranchoV3Teste.snapshot().residents).length));await tira('posto');
  for(const a of ['campo','lago','jardim','montanha']){await p.evaluate(x=>{document.querySelector('.ir[data-ir='+x+']').click();},a);await p.waitForTimeout(2500);await tira(a);}});
 await cena('creditos','cel',{sem:1},banco(),async(p,tira,log)=>{await p.goto(origin+'/beta/credits.html');await p.waitForTimeout(1200);await tira('creditos');await p.goto(origin+'/');await p.waitForTimeout(1500);await rola(p);await tira('inicio');});

 // Os Pokémon sorteados: abertura, os dois do botão do rancho e os que passeiam no fundo.
 TELAS.celg={...TELAS.cel,viewport:{width:412,height:785}};TELAS.celm={...TELAS.cel,viewport:{width:360,height:668}};TELAS.mini={viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:2};
 for(const t of ['pc','cel','celg','celm','celp','mini','tab','deit'])await cena('abertura',t,{sem:1},banco(),async(p,tira,log)=>{await p.goto(origin+'/beta/');await p.waitForSelector('.title-actor.ready',{state:'attached'});
  for(let r=0;r<3;r++){if(r)await p.evaluate(()=>{const l=document.querySelector('#login-screen');l.hidden=true;setTimeout(()=>{l.hidden=false;},50);});
   await p.waitForTimeout(1500);const local=await p.evaluate(()=>[...document.querySelectorAll('.title-actor.ready')].length);await p.waitForFunction(()=>[...document.querySelectorAll('.title-actor')].every(a=>a.dataset.source==='pokedex'),undefined,{timeout:9000}).catch(()=>{});await p.waitForTimeout(2500);
   log.add('à vista: '+await p.evaluate(()=>{const g=document.querySelector('.login-logo').getBoundingClientRect(),k=document.querySelector('#login-screen .get-app').getBoundingClientRect(),q=document.querySelector('#google-login').getBoundingClientRect();return [...document.querySelectorAll('.title-actor')].map(a=>{const b=a.firstElementChild.getBoundingClientRect(),x=(b.left+b.right)/2,y=a.getBoundingClientRect().top;const em=r=>x>r.left&&x<r.right&&y>r.top+12&&y-10<r.bottom;return (x<8||x>innerWidth-8||y<20||y>innerHeight)?'FORA('+Math.round(x)+','+Math.round(y)+')':em(g)||em(k)||em(q)?'ATRÁS('+Math.round(x)+','+Math.round(y)+')':'ok';}).join(' ');}));
   log.add('rodada '+r+': '+local+' de entrada; '+await p.evaluate(()=>[...document.querySelectorAll('.title-actor')].map(a=>a.dataset.species+(a.dataset.source==='pokedex'?'':'*')).join(', ')));log.add('placa '+await p.evaluate(()=>{const g=document.querySelector('.login-logo').getBoundingClientRect(),m=/translate\((-?\d+)px, *(-?\d+)px\) scale\((\d)/.exec(document.querySelector('.title-field').style.transform);return 'topo '+Math.round(g.top)+' mapa '+m.slice(1).join(',')+' piso '+Math.round((g.top+12-m[2])/m[3]);}));await tira('r'+r);}});
 for(const t of ['pc','cel','celp'])await cena('mascotes',t,C,cheiaR(),async(p,tira,log)=>{
  for(let r=0;r<8;r++){await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.waitForTimeout(700);const h=t==='pc'?190:180;
   log.add('r'+r+' '+await p.evaluate(()=>[...document.querySelectorAll('.ranch-mascot')].map(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return e.style.backgroundImage.split('/').pop().replace(/\W*$/,'')+' x'+Math.round(b.left)+'..'+Math.round(b.right)+' y'+Math.round(b.bottom)+' '+s.getPropertyValue('--mascot-x')+s.getPropertyValue('--mascot-y');}).join(' | ')));
   await p.screenshot({path:`${foto}/mascotes-${t}-r${r}.jpg`,type:'jpeg',quality:80,clip:{x:t==='pc'?380:0,y:85,width:t==='pc'?610:TELAS[t].viewport.width,height:t==='pc'?175:130}});}});
 await cena('passeio','pc',C,cheiaR(),async(p,tira,log)=>{
  await p.addInitScript(()=>{window.__saltos=[];const ims={},ult=new WeakMap();
   const pe=e=>{const s=e.style,u=/url\("?([^")]+)/.exec(s.backgroundImage)?.[1],w=parseFloat(s.width),h=parseFloat(s.height),m=/translate3d\((-?[\d.]+)px, *(-?[\d.]+)px/.exec(s.transform),q=/(-?[\d.]+)px (-?[\d.]+)px/.exec(s.backgroundPosition);if(!u||!m||!q)return null;
    const im=ims[u]||(ims[u]=Object.assign(new Image(),{src:u}));if(!im.complete||!im.naturalWidth)return null;const z=innerWidth<600?1.5:2,c=document.createElement('canvas');c.width=Math.round(w/z);c.height=Math.round(h/z);const g=c.getContext('2d');g.drawImage(im,+q[1]/z,q[2]/z);
    const d=g.getImageData(0,0,c.width,c.height).data;let b=-1;for(let k=3;k<d.length;k+=4)if(d[k]>96)b=Math.max(b,(k>>2)/c.width|0);return {u,b,y:+m[2]+(b+1)*z};};
   const f=()=>{document.querySelectorAll('.wk').forEach(e=>{const k=e.style.backgroundImage,a=ult.get(e);if(a&&a.k===k&&!a.espera)  {a.t=(a.t||0)+1;if(a.t%6===0){const n=pe(e);if(n)a.p=n;}return;}
     const n=pe(e);if(a&&n){if(n.b<0)window.__saltos.push([k.split('/').pop(),'VAZIO']);else if(a.p)window.__saltos.push([k.split('/').pop().replace(/\W*$/,''),Math.round(n.y-a.p.y)]);}ult.set(e,{k,p:n,espera:!n});});requestAnimationFrame(f);};requestAnimationFrame(f);});
  await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.click('#show-mine');for(let i=0;i<5;i++){await p.waitForTimeout(7000);await tira('t'+i);}log.add('trocas andar/parar: '+JSON.stringify(await p.evaluate(()=>window.__saltos)));log.add('quantos: '+await p.evaluate(()=>document.querySelectorAll('.wk').length));});
 for(const t of ['pc','cel'])await cena('app',t,{sem:1},banco(),async(p,tira,log)=>{
  await p.goto(origin+'/beta/');await p.waitForTimeout(1800);await tira('abertura');await p.click('#login-screen .get-app');await p.waitForTimeout(500);await tira('passos');log.add('passos: '+await p.evaluate(()=>[...document.querySelectorAll('#app-steps li')].map(l=>l.textContent).join(' / ')));await p.click('#app-dialog .save');
  log.add('fechou: '+await p.evaluate(()=>!document.querySelector('#app-dialog').open));
  await p.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});window.__chamou=0;e.prompt=async()=>{window.__chamou++;};window.dispatchEvent(e);});await p.click('#login-screen .get-app');log.add('com a janela do navegador: chamou '+await p.evaluate(()=>window.__chamou+', passos '+document.querySelector('#app-dialog').open));
  await p.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));log.add('depois de instalar some: '+await p.evaluate(()=>[...document.querySelectorAll('.get-app')].every(b=>b.hidden)));
  const c=await p.context().newCDPSession(p);await p.goto(origin+'/beta/');const m=await c.send('Page.getAppManifest');log.add('manifesto: '+m.url+' erros '+JSON.stringify(m.errors)+' id '+JSON.stringify((await c.send('Page.getAppId').catch(e=>e.message))));log.add('instalável: '+JSON.stringify((await c.send('Page.getInstallabilityErrors').catch(e=>e.message))));
  await p.goto(origin+'/regiao/kanto.html?beta=1');await p.waitForTimeout(500);log.add('manifesto no card do beta: '+await p.evaluate(()=>document.querySelector('link[rel=manifest]').href));await p.goto(origin+'/regiao/kanto.html');await p.waitForTimeout(500);log.add('fora do beta: '+await p.evaluate(()=>document.querySelector('link[rel=manifest]').href));});
 for(const t of ['pc','cel'])await cena('appmenu',t,C,cheiaR(),async(p,tira,log)=>{await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.click('.avatar');await p.waitForTimeout(300);await tira('menu');await p.click('.account-pop .get-app');await p.waitForTimeout(400);await tira('passos');log.add('menu fechou: '+await p.evaluate(()=>!document.querySelector('#account-menu').open));});

 TELAS.mini={viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:2};
 // 31/12 noite: celular pequeno, volta do card com login lento, troca de conta, toques dobrados, abertura longa e sem internet.
 await cena('mini','mini',C,cheiaR(),async(p,tira,log)=>{await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.waitForTimeout(1200);await tira('jogos');await p.click('.avatar');await p.waitForTimeout(300);await tira('conta');await p.click('.avatar');await p.click('#show-mine');await tira('meus');await p.click('button.tile[data-card-id=dois2]');await p.waitForTimeout(2000);await tira('editar',{full:true});await p.click('.poke-row .edit >> nth=0');await p.waitForTimeout(700);await tira('pokemon');log.add('foco ao editar: '+await p.evaluate(()=>document.activeElement.id));});
 await cena('mininicio','mini',{sem:1},banco(),async(p,tira,log)=>{await p.goto(origin+'/beta/');await p.waitForTimeout(3500);await tira('abertura');await p.click('#login-screen .get-app');await p.waitForTimeout(400);await tira('passos');});
 for(const t of ['pc','cel'])await cena('lento',t,D,cheiaR(),async(p,tira,log)=>{
  await p.addInitScript(()=>{const F=window.TTFB,q=F.quem,pr=F.pronto;F.quem=cb=>setTimeout(()=>q(cb),900);F.pronto=()=>new Promise(r=>setTimeout(()=>pr().then(r),900));});
  await p.goto(origin+'/beta/');for(const ms of [250,900]){await p.waitForTimeout(ms);await tira('entrada-'+ms);}
  const abre=()=>p.evaluate(()=>document.querySelector('#chapters').shadowRoot.querySelector('a.chap[data-legacy-id=kanto]').click());
  await p.waitForSelector('#chapters a.chap');await p.waitForTimeout(800);await p.evaluate(()=>scrollTo(0,900));await p.waitForTimeout(300);log.add('rolagem antes '+await p.evaluate(()=>scrollY));await abre();await p.waitForTimeout(1500);
  await p.click('header .back');for(const ms of [200,500,900,1200]){await p.waitForTimeout(ms);await tira('volta-'+ms);}log.add('rolagem depois da seta '+await p.evaluate(()=>scrollY));
  await p.evaluate(()=>scrollTo(0,900));await p.waitForTimeout(200);await abre();await p.waitForTimeout(1500);await p.goBack();await p.waitForTimeout(3000);log.add('rolagem depois do voltar do aparelho '+await p.evaluate(()=>scrollY)+' '+p.url());await tira('voltar-aparelho');});
 await cena('troca','cel',C,cheiaR(),async(p,tira,log)=>{
  await p.addInitScript(()=>{const F=window.TTFB,l=[];const q=F.quem;let vez=null;F.quem=cb=>{l.push(cb);q(u=>cb(vez||u));};window.__troca=u=>{vez=u&&{...u,emailVerified:true,getIdToken:async()=>'t'};l.forEach(f=>f(vez));};});
  await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');await p.click('#show-mine');await p.click('button.tile[data-card-id=um]');await p.fill('#trainer-name','Rascunho');await p.click('#add-pokemon');
  await p.evaluate(()=>window.__troca({uid:'E',email:'e@example.com',displayName:'Outra Pessoa'}));await p.waitForSelector('button.tile');await p.waitForTimeout(800);await tira('outra-conta');
  log.add('sobrou da conta antiga: '+await p.evaluate(()=>[document.body.innerHTML.includes('Bruninho'),document.querySelector('#trainer-name').value,document.querySelector('#pokemon-dialog').open,document.querySelector('#account-name').textContent].join(' | ')));
  await p.click('#show-mine');log.add('cards da outra: '+await p.evaluate(()=>document.querySelector('#catalog-status').textContent+document.querySelector('#catalog-total').textContent));await tira('outra-sem-cards');
  await p.evaluate(()=>window.__troca(null));await p.waitForTimeout(1500);await tira('saiu');});
 {const b=cheiaR();await cena('dobrado','cel',C,b,async(p,tira,log)=>{await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');
  await p.dblclick('button.tile[data-game-id=emerald]');await p.waitForTimeout(500);log.add('toque dobrado no jogo: '+await p.evaluate(()=>!document.querySelector('#editor-screen').hidden));
  await p.fill('#trainer-name','Um só');await p.click('#add-pokemon');await p.fill('#species-search','ralts');await p.click('.species-result >> nth=0');log.add('foco depois de escolher: '+await p.evaluate(()=>document.activeElement.id));await p.click('#commit-pokemon');await p.waitForTimeout(500);
  await p.evaluate(()=>{const f=document.querySelector('#save-card');f.click();f.click();});await p.waitForTimeout(2500);const cards=()=>[...b.m].filter(([k])=>/^betaUsers\/C\/cards\/[^/]+$/.test(k));log.add('cards no banco: '+cards().length+' (eram 2): '+cards().map(([k,v])=>v.fields.trainerName.stringValue+' '+JSON.stringify(v.fields.pokemonCount)).join('; '));await tira('salvou');
  for(let i=0;i<3;i++){await p.click('button.tile[data-card-id=um]');await p.waitForTimeout(150);await p.goBack();await p.waitForTimeout(250);}log.add('abre e volta 3x: '+p.url()+' '+await p.evaluate(()=>!document.querySelector('#catalog-screen').hidden));});}
 for(const t of ['pc','cel','celm','pcg','deit','tab'])await cena('longa',t,{sem:1},banco(),async(p,tira,log)=>{await p.goto(origin+'/beta/');await p.waitForTimeout(6000);
  const r=await p.evaluate(async()=>{const st={};for(let i=0;i<180;i++){[...document.querySelectorAll('.title-actor')].forEach((a,k)=>{const o=st[k]||(st[k]={sp:a.dataset.species,mudo:0,maxMudo:0,x:0,y:0,minx:1e9,maxx:-1e9,miny:1e9,maxy:-1e9,vazio:0});const x=parseFloat(a.style.left),y=parseFloat(a.style.top);if(x===o.x&&y===o.y){o.mudo++;o.maxMudo=Math.max(o.maxMudo,o.mudo);}else o.mudo=0;o.x=x;o.y=y;o.minx=Math.min(o.minx,x);o.maxx=Math.max(o.maxx,x);o.miny=Math.min(o.miny,y);o.maxy=Math.max(o.maxy,y);if(!a.classList.contains('ready'))o.vazio++;});await new Promise(r=>setTimeout(r,250));}return Object.values(st);});
  r.forEach(o=>log.add(o.sp+' andou x'+o.minx+'..'+o.maxx+' y'+o.miny+'..'+o.maxy+' parado no máximo '+o.maxMudo/4+'s sumido '+o.vazio));await tira('fim');});
 if(!parte||/^semrede/.test(parte)){ // servidor de verdade, com o service worker
  const http=require('node:http'),MT={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.gif':'image/gif','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
  const liga=()=>http.createServer((q,r)=>{let f=path.join(dir,decodeURIComponent(new URL(q.url,'http://x').pathname.replace('/trainer-timeline','')));if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream'});let b=fs.readFileSync(f);if(f.endsWith('beta-data.js'))b=b.toString().replace(/new Set\(\['[0-9a-f]{64}'\]\)/,"new Set(['"+sum+"'])");r.end(b);}).listen(8123);
  for(const [nome,who] of [['nova',C],['dono',D]]){const srv=liga();const ctx=await browser.newContext(TELAS.cel),p=await ctx.newPage(),B='http://localhost:8123/trainer-timeline',log=[];p.on('pageerror',e=>log.push('ERRO '+e.message));
   await p.addInitScript(w=>{const at={uid:w.uid,email:w.email,emailVerified:true,displayName:w.nome,getIdToken:async()=>'t'};window.TTFB={init(){},quem(cb){setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{},sair:async()=>{}};},who);const bb=cheiaR();await ctx.route('https://firestore.googleapis.com/**',r=>bb.trata(r));
   const foto1=async n=>{await p.screenshot({path:`${foto}/semrede-${nome}-${n}.jpg`,type:'jpeg',quality:62,scale:'css'}).catch(e=>log.push('foto '+e.message));log.push(n+': '+p.url()+' | '+(await p.evaluate(()=>document.body.innerText.slice(0,160).replace(/\s+/g,' ')).catch(()=>'?')));};
   await p.goto(B+'/beta/');await p.waitForTimeout(2500);log.push('sw só com o beta: '+await p.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length));await p.click('#ranch-link');await p.waitForTimeout(12000);log.push('sw depois do rancho: '+await p.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length));await foto1('rancho-com-rede');
   await ctx.unroute('https://firestore.googleapis.com/**');await ctx.setOffline(true);srv.closeAllConnections();await new Promise(r=>srv.close(r));
   await p.goto(B+'/beta/').catch(e=>log.push('beta sem rede: '+e.message.split('\n')[0]));await p.waitForTimeout(2500);log.push('conteúdo: '+(await p.content()).length+' '+(await p.content()).slice(0,300).replace(/\s+/g,' ')+' | '+await p.evaluate(async()=>JSON.stringify([!!navigator.serviceWorker.controller,document.readyState,await caches.match('/trainer-timeline/beta-sem-internet.html').then(r=>r?r.text():'').then(t=>t.length)])).catch(e=>e.message));await foto1('beta');
   await p.goto(B+(who===D?'/rancho.html?conta=beta':'/rancho.html?beta=1')).catch(e=>log.push(e.message.split('\n')[0]));await p.waitForTimeout(6000);await foto1('rancho');
   await p.goto(B+'/regiao/kanto.html?beta=1').catch(e=>log.push(e.message.split('\n')[0]));await p.waitForTimeout(1500);await foto1('card');
   console.log('== semrede '+nome);log.forEach(l=>console.log('   '+l));await ctx.close();}}
 await browser.close();})().catch(e=>{console.error(e);process.exitCode=1;});
