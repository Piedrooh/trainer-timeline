// Conta vinculada (Bruno, 31/12): entra no beta e encontra os cards e o rancho que já tinha. Dados sintéticos; nada sai para a rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const dir=path.resolve(__dirname,'../..'),origin='https://test.local',foto=process.env.FOTO;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAACACAYAAAAClekiAAAAX0lEQVR4nO3UIRJAUBhGUSxOEixVkGyOTFAEN5wb38x/5qVvGDQ+H+Z9Pd8OjmW73UxffwAAqJI9ADQAFbIHgAagQvYA0ABUyB4AGoAK2QNAA1AhewBoACpkDwAN4P8uQ8IgmXtwG7cAAAAASUVORK5CYII=','base64');
const xml='<AnimData><Anims>'+['Walk','Idle'].map(n=>`<Anim><Name>${n}</Name><FrameWidth>16</FrameWidth><FrameHeight>16</FrameHeight><Durations><Duration>8</Duration></Durations></Anim>`).join('')+'</Anims></AnimData>';
const val=x=>Array.isArray(x)?{arrayValue:{values:x.map(val)}}:typeof x==='boolean'?{booleanValue:x}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const doc=(name,o)=>({name:'projects/p/databases/(default)/documents/'+name,updateTime:'t',fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]))});
const sum=createHash('sha256').update('dono@example.com').digest('hex');
const card=doc('betaUsers/D/cards/novo1',{gameId:'platinum',trainerName:'Teste',trainerId:'1',portrait:'dawn-platinum',createdAt:'2026-12-31',updatedAt:'2026-12-31',revision:'r1',pokemonCount:1});
const poke=doc('betaUsers/D/cards/novo1/versions/r1/pokemon/p1',{id:'p1',dex:155,species:'Cyndaquil',nickname:'Brasa',nature:'Timid',shiny:false,habitat:'jardim',form:'',order:0});
const novo=doc('time/new',{regiao:'kanto',dex:25,nome:'Pikachu',sid:'pikachu',tipos:['electric'],area:'jardim',shiny:false,f:15,fm:'',apelido:'Faisca',nature:'Jolly',fam:'ag',criado:1});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});let falhas=0;
 async function cena(nome,who,opt,fn){
  const celular=opt.celular!==false,ctx=await browser.newContext({viewport:celular?{width:390,height:844}:{width:1280,height:860},isMobile:celular,hasTouch:celular,serviceWorkers:'block'}),errors=[],gravou=[];
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
   if(u.hostname==='firestore.googleapis.com'){if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});if(r.request().method()!=='GET'){gravou.push(u.pathname);return r.abort();}
    const p=decodeURIComponent(u.pathname);if(p.includes('/betaUsers/')){assert(p.includes('/betaUsers/'+who.uid+'/'),'leu a área de outra conta: '+p);if(opt.negado)return r.fulfill({status:403,headers:cors,json:{}});
     return r.fulfill({headers:cors,json:who.uid!=='D'?{}:p.endsWith('/pokemon')?{documents:[poke]}:{documents:[card]}});}
    return r.fulfill({headers:cors,json:{documents:p.endsWith('/time')?[novo]:[]}});}
   if(u.hostname==='raw.githubusercontent.com'&&u.pathname.includes('/SpriteCollab/master/sprite/'))return u.pathname.endsWith('.xml')?r.fulfill({headers:cors,contentType:'text/xml',body:xml}):r.fulfill({headers:cors,contentType:'image/png',body:png});
   if(u.origin!==origin)return r.abort();let f=path.join(dir,decodeURIComponent(u.pathname));if(f.endsWith('/'))f+='index.html';
   if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   if(f.endsWith('beta-data.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace(/new Set\(\['[0-9a-f]{64}'\]\)/,"new Set(['"+sum+"'])")});
   return r.fulfill({path:f});});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(w=>{const l=[];let at=w.uid?{uid:w.uid,email:w.email,emailVerified:true,displayName:w.nome,getIdToken:async()=>'t-'+w.uid}:null;
   window.TTFB={init(){},quem(cb){l.push(cb);setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{},sair:async()=>{at=null;l.forEach(f=>f(null));}};window.sair=()=>TTFB.sair();},who);
  try{await fn(p,ctx);assert.deepEqual(errors,[]);assert.deepEqual(gravou,[],'nada pode ser gravado só por entrar');console.log('OK '+nome);}
  catch(e){falhas++;console.error('FALHOU '+nome,e,errors);if(foto)await p.screenshot({path:foto+'/falhou-'+nome.replace(/\W+/g,'-')+'.jpg',type:'jpeg',quality:50}).catch(()=>{});}
  await ctx.close();}
 const D={uid:'D',email:'Dono@example.com',nome:'Dono'},C={uid:'C',email:'nova@example.com',nome:'Nova'},Z={};
 const T='hora=9&clima=limpo&rancho-teste',scope=(p,s)=>p.waitForFunction(x=>window.ranchoV3Teste&&ranchoV3Teste.scope()===x,s,{timeout:40000}),ids=p=>p.evaluate(()=>Object.keys(ranchoV3Teste.snapshot().residents));
 const tira=async(p,n)=>{if(foto)await p.screenshot({path:foto+'/'+n+'.jpg',type:'jpeg',quality:70});};
 for(const celular of [true,false])await cena('vinculada: cards e rancho de sempre, '+(celular?'celular':'computador'),D,{celular},async p=>{
  await p.goto(origin+'/beta/');await p.waitForSelector('a.chap[data-legacy-id]');
  assert.equal(await p.locator('a.chap[data-legacy-id]').count(),17);assert.equal(await p.locator('button.tile[data-card-id="novo1"]').count(),1);
  assert.equal(await p.getAttribute('#show-mine','aria-pressed'),'true');
  // com a mesma cara da página inicial: retrato do treinador, região, jogo e idade
  assert.match(await p.textContent('a.chap[data-legacy-id=johto]'),/Johto.*HeartGold.*18–20 anos/s);assert(await p.evaluate(()=>{const i=document.querySelector('#chapters').shadowRoot.querySelector('[data-legacy-id=johto] img');return i.naturalWidth>0&&!/covers/.test(i.src);}));
  await p.waitForTimeout(500);await tira(p,'beta-'+(celular?'celular':'computador'));
  for(const h of await p.locator('a.chap[data-legacy-id]').evaluateAll(l=>l.map(a=>a.href)))assert(fs.existsSync(path.join(dir,new URL(h).pathname)),h);
  assert.equal(await p.getAttribute('#ranch-link','href'),'../rancho.html?conta=beta');
  // o card abre sem sair do beta: a seta e os outros capítulos continuam nele; fora do beta, a seta segue para a página inicial
  await p.click('a.chap[data-legacy-id=piedro]');await p.waitForURL(/regiao\/piedro\.html\?beta=1#card$/);await p.click('header a[aria-label^="Capítulo anterior"]');await p.waitForURL(/regiao\/lumiose\.html\?beta=1$/);
  await p.click('header .back');await p.waitForURL(/\/beta\/$/);await p.waitForSelector('a.chap[data-legacy-id]');
  await p.goto(origin+'/regiao/piedro.html');assert.match(await p.evaluate(()=>document.querySelector('header .back').href),/\/index\.html$/);
  // o voltar do aparelho fecha o card que está sendo editado e fica no beta
  await p.goto(origin+'/beta/');await p.click('button.tile[data-card-id="novo1"]');await p.goBack();await p.waitForSelector('#catalog-screen:not([hidden])');assert.match(p.url(),/\/beta\/$/);assert(await p.isHidden('#editor-screen'));
  await p.goto(origin+'/rancho.html?beta=1&'+T+'#jardim');await p.waitForURL(/conta=beta/);assert(!/beta=1/.test(p.url())&&p.url().endsWith('#jardim'));
  await scope(p,'pokeranch-v3:D');const r=await ids(p);assert(r.length>60,'só '+r.length);assert(r.includes('x-new')&&r.includes('x-novo1:p1')&&r.includes('umbreon'));
  assert.match(await p.getAttribute('.reserva .voltar','href'),/beta\/$/);await p.waitForTimeout(1500);await tira(p,'rancho-'+(celular?'celular':'computador'));
  // a ficha leva ao card certo: o do beta na página do beta, o de sempre na página da região
  for(const [id,re] of [['x-novo1:p1',/\/beta\/\?card=novo1$/],['togekiss',/\/regiao\/johto\.html$/]]){
   const href=await p.evaluate(i=>ranchoV3Teste.fichaDe(i),id);assert.match(String(href),re,id+': '+href);}
  // o progresso é o mesmo por qualquer porta
  await p.evaluate(()=>{window.chaves=Object.keys(localStorage);});
  assert((await p.evaluate(()=>window.chaves)).every(k=>!k.includes('beta:D')),'não abre um save separado');
  await p.goto(origin+'/rancho.html?'+T+'#jardim');await scope(p,'pokeranch-v3:D');assert((await ids(p)).includes('x-novo1:p1'),'também pelo endereço de sempre');
  await Promise.all([p.waitForEvent('load'),p.evaluate(()=>{setTimeout(sair,0);})]);   // sair recarrega
 });
 await cena('conta nova: começa vazia e separada',C,{},async p=>{
  await p.addInitScript(()=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('pokeranch-vinculada','1');}});
  await p.goto(origin+'/beta/');await p.waitForSelector('button.tile');assert.equal(await p.locator('a.tile').count(),0);assert.equal(await p.getAttribute('#show-games','aria-pressed'),'true');
  assert.equal(await p.getAttribute('#ranch-link','href'),'../rancho.html?beta=1');assert.equal(await p.evaluate(()=>localStorage.getItem('pokeranch-vinculada')),null);
  await p.goto(origin+'/rancho.html?beta=1&'+T+'#jardim');await scope(p,'pokeranch-v3:beta:C');assert.deepEqual(await ids(p),[]);assert(/beta=1/.test(p.url()));});
 await cena('visita sem login, com a marca no aparelho',Z,{},async p=>{
  await p.addInitScript(()=>localStorage.setItem('pokeranch-vinculada','1'));
  await p.goto(origin+'/rancho.html?'+T+'#jardim');await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.persistence().fresh&&ranchoV3Teste.scope()!==null,undefined,{timeout:40000});const r=await ids(p);assert(r.includes('x-new')&&!r.includes('x-novo1:p1'));});
 await cena('banco do beta fora: o rancho de sempre abre',D,{negado:true},async p=>{
  await p.addInitScript(()=>localStorage.setItem('pokeranch-vinculada','1'));
  await p.goto(origin+'/rancho.html?'+T+'#jardim');await scope(p,'pokeranch-v3:D');const r=await ids(p);assert(r.length>60&&r.includes('x-new')&&!r.includes('x-novo1:p1'));});
 await browser.close();process.exitCode=falhas?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
