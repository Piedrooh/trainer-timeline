// Cópia do persistence-browser.cjs no WebKit que acompanha a volta sem internet segundo a segundo.
// Browser regression with synthetic Firestore + sprite data only. No production network.
const NAV=require('playwright')[process.env.MOTOR||'webkit'],fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const dir=path.resolve(__dirname,'../..');
const pwa=process.env.PWA==='1',desktop=process.env.DESKTOP==='1';
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'};
const serve=async()=>{
 const server=http.createServer((req,res)=>{
  try{
   const u=new URL(req.url,'http://localhost'),name=decodeURIComponent(u.pathname)==='/'?'/index.html':decodeURIComponent(u.pathname);
   const file=path.resolve(dir,'.'+name);
   if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':fs.statSync(file).size});
   fs.createReadStream(file).pipe(res);
  }catch(e){res.writeHead(400);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return server;
};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAACACAYAAAAClekiAAAAX0lEQVR4nO3UIRJAUBhGUSxOEixVkGyOTFAEN5wb38x/5qVvGDQ+H+Z9Pd8OjmW73UxffwAAqJI9ADQAFbIHgAagQvYA0ABUyB4AGoAK2QNAA1AhewBoACpkDwAN4P8uQ8IgmXtwG7cAAAAASUVORK5CYII=','base64');
const xml='<AnimData><Anims>'+['Walk','Idle'].map(n=>`<Anim><Name>${n}</Name><FrameWidth>16</FrameWidth><FrameHeight>16</FrameHeight><Durations><Duration>8</Duration></Durations></Anim>`).join('')+'</Anims></AnimData>';
const val=x=>Array.isArray(x)?{arrayValue:{values:x.map(val)}}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const doc=(id,o)=>({name:'synthetic/'+id,fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]))});
(async()=>{const server=pwa?await serve():null;let browser,PC;try{const origin=server?'http://127.0.0.1:'+server.address().port:'https://test.local';browser=process.env.PERFIL?{close:()=>PC&&PC.close(),newContext:async o=>PC=await NAV.launchPersistentContext(process.env.PERFIL,o)}:await NAV.launch();
 const ctx=await browser.newContext({viewport:desktop?{width:1440,height:900}:{width:390,height:844},isMobile:!desktop,hasTouch:!desktop,serviceWorkers:pwa?'allow':'block'}),p=await ctx.newPage(),errors=[];
 let phase='initial';p.on('console',m=>{if(/^DIAG/.test(m.text()))console.log('OFF '+phase+' '+m.text());});p.on('pageerror',e=>errors.push(e.message));
 await ctx.route(u=>u.protocol!=='blob:',r=>{const u=new URL(r.request().url()),cors={'access-control-allow-origin':'*'};
  if(u.hostname==='firestore.googleapis.com'){assert.equal(r.request().method(),'GET');if(phase==='offline')return r.abort();const isTime=u.pathname.endsWith('/time');return r.fulfill({headers:cors,json:{documents:isTime?[doc('new',{dex:114,nome:'Tangela',apelido:'Synthetic',area:'jardim',nature:'Timid',regiao:'kanto',tipos:['grass'],f:15})]:phase==='initial'?[]:[doc('evolution',{original:'Spyro',dex:149,nome:'Dragonite',apelido:'Synthetic Evo',area:'vale',nature:'Jolly',regiao:'kanto',tipos:['dragon','flying'],f:15})]}});}
  if(u.hostname==='raw.githubusercontent.com'&&u.pathname.startsWith('/PMDCollab/SpriteCollab/master/sprite/')){if(phase==='offline')return r.abort();return u.pathname.endsWith('.xml')?r.fulfill({headers:cors,contentType:'application/xml',body:xml}):r.fulfill({headers:cors,contentType:'image/png',body:png});}
  if(u.origin!==origin)return r.abort();if(pwa)return r.continue();const f=path.join(dir,u.pathname);if(/tt\.[0-9a-f]{8}\.ranch\.js$/.test(f))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace('MONTA_CARD=monta;',"{var M0=monta;monta=function(q){return M0(q).then(function(m){console.log('DIAG montou '+q.nome);return m;},function(e){console.log('DIAG NAO montou '+q.nome+': '+(e&&(e.name+' '+e.message+' '+(e.type||''))||e));throw e;});};}MONTA_CARD=monta;")});if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
 await p.addInitScript(()=>{window.TTFB={init(){},quem(cb){const l=window.ouvem=window.ouvem||[];l.push(cb);window.changeAccount=id=>l.forEach(f=>f({uid:id}));cb({uid:'A'});}}});
 await p.clock.install({time:new Date('2026-12-31T12:00:00Z')});
 const url=origin+'/rancho.html?hora=9&clima=limpo&rancho-teste#jardim',ready=()=>p.waitForFunction(()=>window.ranchoV3Teste?.scope()==='pokeranch-v3:A');
 const snap=()=>p.evaluate(()=>ranchoV3Teste.snapshot()),go=async()=>{await p.reload();await ready();};
 await p.goto(url);await ready();assert((await snap()).residents['x-new']);
 phase='evolution';await go();assert.equal((await snap()).residents.dratini.home,'vale');await p.clock.runFor(1800);
 // o diário grava no formato v2: [tipo, [índices em ids], ...]
 const diary=()=>p.evaluate(()=>{const v=JSON.parse(localStorage.getItem('pokeranch-diario-v2:pokeranch-v3:A')||'{"ids":[],"events":[]}');return v.events.filter(e=>e[0]==='evolution'&&e[1].some(i=>v.ids[i][0]==='dratini')).length;});
 assert.equal(await diary(),1);
 if(pwa){await p.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:45000});assert.equal(await p.evaluate(async()=>!!(await caches.match('/rancho.html'))),true);await ctx.setOffline(true);}
 await new Promise(r=>setTimeout(r,Number(process.env.ESPERA||0)));const olha0=async n=>console.log('OFF '+n+' '+JSON.stringify(await p.evaluate(async()=>{const r=JSON.parse(localStorage.getItem('pokeranch-public-roster-v1:pokeranch-521a1')||'null'),c=await caches.open('tt-pmd-1');return {edicoes:r&&r.edicoes.length,folhas:(await c.keys()).map(q=>q.url.split('/sprite/')[1])};})));await olha0('antes de cair a internet');phase='offline';await go();const olha=async n=>console.log('OFF '+n+' '+JSON.stringify(await p.evaluate(async()=>{const r=JSON.parse(localStorage.getItem('pokeranch-public-roster-v1:pokeranch-521a1')||'null'),c=await caches.open('tt-pmd-1'),k=(await c.keys()).map(q=>q.url.split('/sprite/')[1]),x={};for(const q of await c.keys()){const s=await c.match(q);try{x[q.url.split('/sprite/')[1]]=(await s.blob()).size;}catch(e){x[q.url.split('/sprite/')[1]]='ERRO '+e.message;}}const m=ranchoV3Teste.morador('dratini');return {time:r&&r.time.length,edicoes:r&&r.edicoes.length,folhas:x,dratini:m&&m.a};})));await new Promise(r=>setTimeout(r,3000));await olha('depois de 3 s');assert((await snap()).residents['x-new']);assert.equal((await snap()).residents.dratini.home,'vale');assert.equal(await p.evaluate(()=>ranchoV3Teste.persistence().fresh),false);assert.equal(await diary(),1);
 if(pwa)await ctx.setOffline(false);p.clock.setSystemTime(new Date('2027-01-01T12:00:00Z'));phase='evolution';await go();await p.clock.runFor(1800);assert.equal(await diary(),1);
 const future='{"version":4,"residents":{"old":{"xp":42}}}';await p.evaluate(v=>{localStorage.setItem('pokeranch-v3:B',v);changeAccount('B');},future);assert.equal(await p.evaluate(()=>ranchoV3Teste.persistence().writable),false);assert(await p.locator('.ranch-save-warning[role=alert]').isVisible());await p.clock.runFor(25000);assert(await p.locator('.ranch-save-warning').isVisible());assert.equal(await p.evaluate(()=>localStorage.getItem('pokeranch-v3:B')),future);await p.evaluate(()=>changeAccount('A'));assert.equal(await p.locator('.ranch-save-warning').count(),0);
 assert.deepEqual(errors,[]);console.log('OK: '+(desktop?'desktop':'mobile')+' viewport, '+(pwa?'real service worker, network offline reload, ':'')+'synthetic addition, evolution, warm cache offline, no duplicate diary across days, future save protected.');
 }finally{if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}})().catch(e=>{console.error(e);process.exitCode=1;});
