/* Synthetic-only regression for save guards/account boundaries; actual ranch entry UI and Chromium. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const http=require('http'),dir=path.resolve(__dirname,'../..'),pwa=process.env.PWA==='1';
(async()=>{let server,origin='https://test.local';if(pwa){server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.join(dir,u.pathname==='/'?'index.html':u.pathname);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.ogg':'audio/ogg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Content-Length':fs.statSync(f).size});fs.createReadStream(f).pipe(res);}catch(e){res.writeHead(400).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;}const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
const c=await b.newContext({viewport:{width:1280,height:720},serviceWorkers:pwa?'allow':'block'}),p=await c.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
await c.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.origin!==origin)return r.abort();if(pwa)return r.continue();let f=path.join(dir,u.pathname);if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
await p.clock.install();await p.addInitScript(()=>{let seed=91823;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('reserva-eu','piedro');window.TTFB={init(){},quem(cb){const l=window.ouvem=window.ouvem||[];l.push(cb);window.changeAccount=uid=>l.forEach(f=>f({uid}));cb({uid:'A'});}};});
const url=origin+'/rancho.html?hora=9&clima=limpo&rancho-teste#vale',key=a=>'pokeranch-expedicoes-v1:pokeranch-v3:'+a;
await p.goto(url);await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.entrada());if(pwa)await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:45000});
async function entry(account,raw,wait=true){
 await p.evaluate(([account,key,raw])=>{if(raw!==null)localStorage.setItem(key,raw);changeAccount(account);},[account,key(account),raw]);
 await p.waitForFunction(()=>ranchoV3Teste.entrada()?.id==='galerias-dos-fosseis');
 await p.evaluate(()=>{ranchoV3Teste.vai(268,108);ranchoV3Teste.segue('garchomp-s')});
 for(let i=0;i<50;i++){await p.clock.runFor(300);let x=await p.evaluate(()=>ranchoV3Teste.entrada());if(x?.pil==='Cavar'&&x.comp?.d<60)break;}
 await p.waitForFunction(()=>ranchoV3Teste.entrada()?.pil==='Cavar'&&ranchoV3Teste.entrada().comp?.d<100);
 await p.locator('.menu-exped button').dispatchEvent('click');if(wait)await p.clock.runFor(2800);
}
const future='{"version":2,"expedicoes":{"other":{"new":true}}}';
await entry('FUTURE',future);
let actual=await p.evaluate(k=>localStorage.getItem(k),key('FUTURE'));
console.log('future bytes before/after',future,actual);assert.equal(actual,future,'future save overwritten');
assert.equal(await p.evaluate(()=>Explorar.aberta()),false,'future save should fail closed');
const corrupt='{"version":1,"expedicoes":{"galerias-dos-fosseis":{"visitou":1,"descobertas":{"amonite":{"em":"bad"}}}}}';
await entry('CORRUPT',corrupt);assert.equal(await p.evaluate(k=>localStorage.getItem(k),key('CORRUPT')),corrupt);assert.equal(await p.evaluate(()=>Explorar.aberta()),false);
await entry('VALID',null);await p.waitForFunction(()=>Explorar.atual()?.jogo?.fase==='livre');const before=await p.evaluate(k=>localStorage.getItem(k),key('VALID'));assert(before);
await p.evaluate(()=>changeAccount('OTHER'));await p.clock.runFor(1000);assert.equal(await p.evaluate(()=>Explorar.aberta()),false,'account switch left previous visit open');
assert.equal(await p.evaluate(k=>localStorage.getItem(k),key('VALID')),before);assert.equal(await p.evaluate(k=>localStorage.getItem(k),key('OTHER')),null);
// Loading transition has a visible touch-sized exit; cancel before aoEntrar writes.
await entry('CANCEL',null,false);assert(await p.locator('.ex-sai').isVisible());await p.locator('.ex-sai').click();await p.clock.runFor(1000);assert.equal(await p.evaluate(()=>Explorar.aberta()),false);
assert.equal(await p.evaluate(k=>localStorage.getItem(k),key('CANCEL')),null);

// Rapid close/reopen in the same frame must leave exactly one animation request.
await p.evaluate(()=>{const req=window.requestAnimationFrame.bind(window),can=window.cancelAnimationFrame.bind(window);window.qaRaf=new Set();window.requestAnimationFrame=function(f){if(f.name!=='gira')return req(f);let id=req(t=>{qaRaf.delete(id);f(t)});qaRaf.add(id);return id;};window.cancelAnimationFrame=function(id){qaRaf.delete(id);can(id);};});
await p.locator('.exped-btn').click();await p.waitForSelector('.exped-card');let pending=await p.evaluate(()=>{for(let i=0;i<4;i++){document.querySelector('.exped-x').click();document.querySelector('.exped-btn').click();}return qaRaf.size;});assert.equal(pending,1,'duplicate panel RAF');await p.locator('.exped-x').click();assert.equal(await p.evaluate(()=>qaRaf.size),0);
if(pwa){assert(await p.evaluate(async()=>!!await caches.match('/img/expedicoes/mapas/galerias.json',{ignoreSearch:true})));await c.setOffline(true);await p.reload();await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A'&&ranchoV3Teste.entrada());await entry('OFFLINE',null);await p.waitForFunction(()=>Explorar.atual()?.jogo?.fase==='livre');let home=await p.evaluate(()=>ranchoV3Teste.snapshot().residents['garchomp-s'].home);await p.locator('.ex-sai').click();await p.clock.runFor(2400);assert.equal(await p.evaluate(()=>Explorar.aberta()),false);assert.equal(await p.evaluate(()=>ranchoV3Teste.snapshot().residents['garchomp-s'].home),home);assert.equal(await p.evaluate(()=>ranchoV3Teste.snapshot().follow),'garchomp-s');await c.setOffline(false);console.log('OK PWA warm reload offline, entry, return, same home and companion');}
assert.deepEqual(errors,[]);console.log('OK future/corrupt bytes, scoped cancel, valid visit and RAF');
}finally{await b.close();if(server)await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
