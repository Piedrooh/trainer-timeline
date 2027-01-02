// Versão nova publicada com o jogo aberto, com service worker de verdade: o rancho avisa e espera; início e cards recarregam.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const dir=path.resolve(__dirname,'../..'),mime={html:'text/html; charset=utf-8',js:'application/javascript',mjs:'application/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',woff2:'font/woff2',png:'image/png',webp:'image/webp',svg:'image/svg+xml',gif:'image/gif',mp3:'audio/mpeg'};
let versao=0;
const server=http.createServer((q,r)=>{const n=decodeURIComponent(new URL(q.url,'http://l').pathname),f=path.resolve(dir,'.'+(n==='/'?'/index.html':n));if(!f.startsWith(dir+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}
 r.writeHead(200,{'content-type':mime[path.extname(f).slice(1)]||'application/octet-stream','cache-control':'no-cache'});if(n==='/sw.js')r.end(fs.readFileSync(f,'utf8').replace(/CACHE='tt-/,"CACHE='tt-teste"+versao+'-'));else fs.createReadStream(f).pipe(r);});
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const o='http://127.0.0.1:'+server.address().port;let b;try{b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
 for(const [pag,avisa] of [['/rancho.html#campo',true],['/index.html',false],['/regiao/kanto.html',false]]){
  const ctx=await b.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();let cargas=0;await ctx.route('**/*',r=>new URL(r.request().url()).origin===o?r.continue():r.abort());
  await p.goto(o+pag);await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  p.on('load',()=>cargas++);versao++;await p.evaluate(()=>{window.antes=1;navigator.serviceWorker.getRegistration().then(r=>r.update());});
  if(avisa){const a=p.locator('.toast',{hasText:'Versão nova disponível'});await a.waitFor({timeout:60000});await p.waitForTimeout(2500);assert.equal(cargas,0,'o rancho não recarrega sozinho');assert.equal(await p.evaluate(()=>window.antes),1);assert.equal(await a.count(),1);
   if(process.env.FOTO)await p.screenshot({path:process.env.FOTO+'/aviso-versao-nova.png'});await a.getByRole('button',{name:'Atualizar'}).click();await p.waitForFunction(()=>window.antes===undefined);assert.equal(await p.locator('.toast',{hasText:'Versão nova'}).count(),0);}
  else{await p.waitForFunction(()=>window.antes===undefined,null,{timeout:60000});await p.waitForTimeout(1500);assert.equal(cargas,1,pag+' recarrega uma vez');}
  await ctx.close();}
 console.log('OK: rancho avisa e espera; início e card recarregam uma vez.');
}finally{if(b)await b.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
