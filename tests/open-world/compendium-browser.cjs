// Actual ranch entry, synthetic auth, no production calls. Optionally supply fixture assets in a sparse checkout.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../..'),fallback=process.env.POKERANCH_ASSETS||'',remote=process.env.PMD_FIXTURE||'',origin='https://test.local',foto=process.env.FOTO;
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
const xml='<AnimData><Anims>'+['Walk','Idle'].map(n=>'<Anim><Name>'+n+'</Name><FrameWidth>16</FrameWidth><FrameHeight>16</FrameHeight><Durations><Duration>8</Duration></Durations></Anim>').join('')+'</Anims></AnimData>';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAACACAYAAAAClekiAAAAX0lEQVR4nO3UIRJAUBhGUSxOEixVkGyOTFAEN5wb38x/5qVvGDQ+H+Z9Pd8OjmW73UxffwAAqJI9ADQAFbIHgAagQvYA0ABUyB4AGoAK2QNAA1AhewBoACpkDwAN4P8uQ8IgmXtwG7cAAAAASUVORK5CYII=','base64');
const now=Date.UTC(2026,11,31,14),scope=u=>'pokeranch-v3:beta:'+u,key=u=>'pokeranch-expedicoes-v1:'+scope(u);
const record=(name,id,species,em=now)=>({em,com:{id,nome:name,especie:species}});
const pearl={visitou:now,descobertas:{'perola-de-agua-doce':record('Gota','x-card:p7','Squirtle')}};
const fossil={visitou:now,descobertas:{amonite:record('Areia','x-old:p1','Sandshrew',now+1000)}};
const A=JSON.stringify({version:1,expedicoes:{'gruta-da-nascente':pearl}});
const A2=JSON.stringify({version:1,expedicoes:{'gruta-da-nascente':pearl,'galerias-dos-fosseis':fossil}});
const future='{"version":2,"expedicoes":{}}';
const val=v=>typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:{stringValue:String(v)};
const doc=(name,obj)=>({name:'projects/p/databases/(default)/documents/'+name,updateTime:'t',fields:Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,val(v)]))});
const roster={A:[[7,'Squirtle','Maré'],[4,'Charmander','Fagulha'],[1,'Bulbasaur','Broto']],B:[]};
const contentType=f=>({'.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.html':'text/html'})[path.extname(f)]||'application/octet-stream';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});let errors=[],catalogBlocked=false,fetches=[];
 async function make(opt={}){
   const c=await b.newContext({viewport:opt.viewport||{width:1440,height:900},hasTouch:!!opt.touch,isMobile:!!opt.touch,reducedMotion:opt.reduced?'reduce':'no-preference',serviceWorkers:'block',locale:'pt-BR'});
   await c.route('**/*',async r=>{
    let q=r.request(),u=new URL(q.url());fetches.push(u.pathname);
    if(u.hostname==='firestore.googleapis.com'){
      if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
      const k=decodeURIComponent(u.pathname).split('/documents')[1]||'',who=(q.headers().authorization||'').replace(/^Bearer t-/,'');
      // Cloud save intentionally unavailable; local registered discoveries remain authoritative for this test.
      if(k.startsWith('/ranchSaves/'))return r.fulfill({status:404,headers:cors,json:{}});
      if(q.method()==='POST')return r.fulfill({status:403,headers:cors,json:{}});
      if(k.startsWith('/betaUsers/')){
       assert(k.startsWith('/betaUsers/'+who+'/'),'cross-account access '+k);const mons=roster[who]||[];
       if(k.endsWith('/cards')||k.endsWith('/cards/card')){
        const h=doc('betaUsers/'+who+'/cards/card',{gameId:'heartgold',trainerName:'Treinador QA',trainerId:'',portrait:'ethan-heartgold',createdAt:'2026-12-31',updatedAt:'2026-12-31',revision:'r1',pokemonCount:mons.length});
        return r.fulfill({headers:cors,json:k.endsWith('/cards')?{documents:mons.length?[h]:[]}:h});
       }
       if(k.endsWith('/pokemon'))return r.fulfill({headers:cors,json:{documents:mons.map(([dex,species,nickname],i)=>doc(k.slice(1)+'/p'+dex,{id:'p'+dex,dex,species,nickname,nature:'Timid',shiny:false,habitat:'centro',form:'',order:i}))}});
      }
      return r.fulfill({headers:cors,json:{documents:[]}});
    }
    if(u.hostname==='raw.githubusercontent.com'&&u.pathname.includes('/SpriteCollab/master/sprite/')){
      const rel=u.pathname.split('/sprite/')[1]||'',f=path.resolve(remote,rel);
      if(remote&&f.startsWith(path.resolve(remote)+path.sep)&&fs.existsSync(f))return r.fulfill({path:f,headers:cors,contentType:u.pathname.endsWith('.xml')?'text/xml':'image/png'});
      return r.fulfill({headers:cors,contentType:u.pathname.endsWith('.xml')?'text/xml':'image/png',body:u.pathname.endsWith('.xml')?xml:png});
    }
    if(u.origin!==origin)return r.abort();
    if(u.pathname==='/qa-tab')return r.fulfill({contentType:'text/html',body:'<!doctype html><title>QA storage tab</title>'});
    if(catalogBlocked&&u.pathname.endsWith('/expedicoes/catalogo.json'))return r.fulfill({status:503,body:''});
    let rel=decodeURIComponent(u.pathname).slice(1);if(rel.endsWith('/'))rel+='index.html';
    let f=path.join(dir,rel);if((!fs.existsSync(f)||!fs.statSync(f).isFile())&&fallback)f=path.join(fallback,rel);
    if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
    return r.fulfill({path:f,contentType:contentType(f)});
   });
   await c.addInitScript(({A,future})=>{
     if(!localStorage.getItem('qa-seed')){localStorage.setItem('qa-seed','1');localStorage.setItem('qa-login','A');localStorage.setItem('pokeranch-expedicoes-v1:pokeranch-v3:beta:A',A);localStorage.setItem('pokeranch-expedicoes-v1:pokeranch-v3:beta:B',future);}
     let at=localStorage.getItem('qa-login'),listeners=[];
     const user=()=>at?{uid:at,email:at+'@qa.invalid',emailVerified:true,displayName:'Treinador QA',getIdToken:async()=> 't-'+at}:null;
     const swap=x=>{at=x;localStorage.setItem('qa-login',x);listeners.forEach(cb=>cb(user()));};
     addEventListener('storage',e=>{if(e.key==='qa-login'&&e.newValue!==at){at=e.newValue;listeners.forEach(cb=>cb(user()));}});
     window.TTFB={init(){},quem(cb){listeners.push(cb);setTimeout(()=>cb(user()),0)},pronto:async()=>user(),entrar:async()=>{},sair:async()=>swap('')};
     window.troca=swap;window.expWrites=0;
     const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(k).startsWith('pokeranch-expedicoes-v1:'))window.expWrites++;return set.call(this,k,v);};
   },{A,future});
   return c;
 }
 const open=async(p,u='A')=>{await p.goto(origin+'/rancho.html?beta=1&rancho-teste&hora=12&clima=limpo&leve=1#centro',{waitUntil:'domcontentloaded'});await p.waitForFunction(x=>window.ranchoV3Teste&&ranchoV3Teste.scope()===x&&ranchoV3Teste.persistence().fresh,scope(u),{timeout:30000}).catch(async e=>{console.error('scope diagnostic',await p.evaluate(()=>({url:location.href,scope:window.ranchoV3Teste?.scope(),p:window.ranchoV3Teste?.persistence()})),errors);throw e;});console.log('ranch ready',u);};
 const comp=async p=>{await p.locator('.diario-btn').click();await p.waitForSelector('#rancho-diario[open]');await p.locator('[data-tab=comp]').click();};
 const textOf=p=>p.locator('.diario-content').innerText();
 const raw=(p,u)=>p.evaluate(k=>localStorage.getItem(k),key(u));
 const click=async(p,tab)=>p.locator('[data-comp='+tab+']').click();
 try{
   const c=await make(),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await open(p);
   const start=fetches.length;await comp(p);await p.locator('.comp-open').first().waitFor();
   assert.equal(await p.locator('.comp-open').count(),1);assert.match(await textOf(p),/Pérola de água doce/);assert.match(await textOf(p),/Gota.*Squirtle/);assert.match(await textOf(p),/31 de dezembro/);
   assert.doesNotMatch(await textOf(p),/Maré|Amonite|Folha dourada/);
   assert(!fetches.slice(start).some(x=>/\/img\/expedicoes\/(amonite|folha)\.png$/.test(x)),'hidden item art fetched in Compêndio');
   assert.equal(await raw(p,'A'),A);assert.equal(await p.evaluate(()=>expWrites),0);
   if(foto){await p.locator('.comp-art img').first().evaluate(im=>im.decode());await p.waitForTimeout(350);await p.screenshot({path:path.join(foto,'Compendio-real-desktop.png')});}
   await p.locator('.comp-open').first().focus();await p.keyboard.press('Enter');await p.locator('.comp-detail').waitFor();assert.match(await textOf(p),/Rosada e lisa/);assert.match(await textOf(p),/Gota.*Squirtle/);assert.equal(await p.evaluate(()=>document.activeElement.className),'diario-page comp-back');
   if(foto){await p.locator('.comp-detail img').evaluate(im=>im.decode());await p.screenshot({path:path.join(foto,'Compendio-real-detalhe.png')});}
   await p.locator('.comp-back').click();assert.equal(await p.locator('.comp-open').count(),1);
   await click(p,'medals');assert.match(await textOf(p),/Nenhuma medalha conquistada/);
   await click(p,'trophies');assert.match(await textOf(p),/Nenhum troféu conquistado/);
   await p.locator('[data-tab=mem]').click();assert(await p.locator('.diario-mem').isVisible());await p.locator('[data-tab=rival]').click();assert(await p.locator('.diario-riv').isVisible());
   await p.locator('[data-tab=comp]').click();await click(p,'relics');
   // A second window changes the same account: open Compêndio refreshes without reopening.
   const other=await c.newPage();await other.goto(origin+'/qa-tab');await other.evaluate(([k,v])=>localStorage.setItem(k,v),[key('A'),A2]);
   await p.waitForFunction(()=>document.querySelectorAll('.comp-open').length===2);assert.match(await textOf(p),/Amonite/);assert.equal(await raw(p,'A'),A2);
   await p.locator('.diario-x').click();await comp(p);await p.waitForFunction(()=>document.querySelectorAll('.comp-open').length===2);assert.equal(await raw(p,'A'),A2);assert.equal(await p.evaluate(()=>expWrites),0);console.log('desktop, cross-window refresh, re-open passed');
   // Different account, future save: no prior account content and no modifications.
   await other.evaluate(()=>troca('B'));await p.waitForURL(/\/beta\//);await open(p,'B');await comp(p);await p.getByText('Não deu para ler suas relíquias').waitFor();assert.doesNotMatch(await textOf(p),/Pérola|Amonite|Gota/);assert.equal(await raw(p,'B'),future);
   await other.evaluate(()=>troca('A'));await p.waitForURL(/\/beta\//);await open(p);await comp(p);await p.waitForFunction(()=>document.querySelectorAll('.comp-open').length===2);assert.equal(await raw(p,'A'),A2);
   await other.evaluate(()=>troca(''));await p.waitForURL(/\/beta\//,{timeout:15000});assert.equal(await p.locator('#rancho-diario[open]').count(),0);
   await c.close();
   // Actual phone viewport/touch and reduced-motion; no horizontal overflow.
   const m=await make({viewport:{width:390,height:844},touch:true,reduced:true}),mobile=await m.newPage();mobile.on('pageerror',e=>errors.push(e.message));await open(mobile);
   await mobile.locator('.diario-btn').tap();await mobile.locator('[data-tab=comp]').tap();await mobile.locator('.comp-open').waitFor();assert.equal(await mobile.locator('.comp-open').count(),1);
   for(const w of [390,320,844]){
    await mobile.setViewportSize({width:w,height:w>500?390:844});
    assert(await mobile.evaluate(()=>{const d=document.querySelector('#rancho-diario'),c=d.querySelector('.diario-content');return d.getBoundingClientRect().width<=innerWidth+.5&&c.scrollWidth<=c.clientWidth+1;}),'overflow '+w);
   }
   await mobile.setViewportSize({width:390,height:844});
   if(foto){await mobile.locator('.comp-art img').first().evaluate(im=>im.decode());await mobile.waitForTimeout(300);await mobile.screenshot({path:path.join(foto,'Compendio-real-mobile.png')});}
   await mobile.locator('[data-comp=medals]').tap();if(foto)await mobile.screenshot({path:path.join(foto,'Compendio-real-medalhas-mobile.png')});assert.match(await textOf(mobile),/Nenhuma medalha/);
   await m.close();
   // Catalog failure with retry. No false discoveries or database calls.
   catalogBlocked=true;const f=await make(),q=await f.newPage();q.on('pageerror',e=>errors.push(e.message));await open(q);await comp(q);await q.getByText('Não deu para abrir o compêndio').waitFor({timeout:20000});assert.equal(await raw(q,'A'),A);
   catalogBlocked=false;await q.getByRole('button',{name:'Tentar novamente'}).click();await q.locator('.comp-open').waitFor();assert.equal(await q.locator('.comp-open').count(),1);assert.equal(await raw(q,'A'),A);
   await f.close();
   assert.deepEqual(errors,[]);
   console.log('OK Compêndio browser: actual ranch/diary, earned-only sprites/history/date, detail keyboard, tabs, read-only, two-window refresh, re-open, account switch/logout, future save, touch/resize/landscape/reduced motion, unavailable catalog retry.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
