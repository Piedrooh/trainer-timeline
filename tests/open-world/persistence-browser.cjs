// Browser regression with synthetic Firestore + sprite data only. No production network.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../..');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAACACAYAAAAClekiAAAAX0lEQVR4nO3UIRJAUBhGUSxOEixVkGyOTFAEN5wb38x/5qVvGDQ+H+Z9Pd8OjmW73UxffwAAqJI9ADQAFbIHgAagQvYA0ABUyB4AGoAK2QNAA1AhewBoACpkDwAN4P8uQ8IgmXtwG7cAAAAASUVORK5CYII=','base64');
const xml='<AnimData><Anims>'+['Walk','Idle'].map(n=>`<Anim><Name>${n}</Name><FrameWidth>16</FrameWidth><FrameHeight>16</FrameHeight><Durations><Duration>8</Duration></Durations></Anim>`).join('')+'</Anims></AnimData>';
const val=x=>Array.isArray(x)?{arrayValue:{values:x.map(val)}}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const doc=(id,o)=>({name:'synthetic/'+id,fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]))});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
 let phase='initial';p.on('pageerror',e=>errors.push(e.message));
 await ctx.route('**/*',r=>{const u=new URL(r.request().url()),cors={'access-control-allow-origin':'*'};
  if(u.hostname==='firestore.googleapis.com'){assert.equal(r.request().method(),'GET');if(phase==='offline')return r.abort();const isTime=u.pathname.endsWith('/time');return r.fulfill({headers:cors,json:{documents:isTime?[doc('new',{dex:114,nome:'Tangela',apelido:'Synthetic',area:'jardim',nature:'Timid',regiao:'kanto',tipos:['grass'],f:15})]:phase==='initial'?[]:[doc('evolution',{original:'Spyro',dex:149,nome:'Dragonite',apelido:'Synthetic Evo',area:'vale',nature:'Jolly',regiao:'kanto',tipos:['dragon','flying'],f:15})]}});}
  if(u.hostname==='raw.githubusercontent.com'&&u.pathname.startsWith('/PMDCollab/SpriteCollab/master/sprite/')){if(phase==='offline')return r.abort();return u.pathname.endsWith('.xml')?r.fulfill({headers:cors,contentType:'application/xml',body:xml}):r.fulfill({headers:cors,contentType:'image/png',body:png});}
  if(u.hostname!=='test.local')return r.abort();const f=path.join(dir,u.pathname);if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
 await p.addInitScript(()=>{window.TTFB={init(){},quem(cb){window.changeAccount=id=>cb({uid:id});cb({uid:'A'});}}});
 await p.clock.install({time:new Date('2026-12-31T12:00:00Z')});
 const url='https://test.local/rancho.html?hora=9&clima=limpo&rancho-teste#jardim',ready=()=>p.waitForFunction(()=>window.ranchoV3Teste?.scope()==='pokeranch-v3:A');
 const snap=()=>p.evaluate(()=>ranchoV3Teste.snapshot()),go=async()=>{await p.reload();await ready();};
 await p.goto(url);await ready();assert((await snap()).residents['x-new']);
 phase='evolution';await go();assert.equal((await snap()).residents.dratini.home,'vale');await p.clock.runFor(1800);
 const diary=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pokeranch-diario-v1:pokeranch-v3:A')||'{"events":[]}').events.filter(e=>e.type==='evolution'&&e.people.some(x=>x.id==='dratini')).length);
 assert.equal(await diary(),1);
 phase='offline';await go();assert((await snap()).residents['x-new']);assert.equal((await snap()).residents.dratini.home,'vale');assert.equal(await p.evaluate(()=>ranchoV3Teste.persistence().fresh),false);assert.equal(await diary(),1);
 p.clock.setSystemTime(new Date('2027-01-01T12:00:00Z'));phase='evolution';await go();await p.clock.runFor(1800);assert.equal(await diary(),1);
 const future='{"version":4,"residents":{"old":{"xp":42}}}';await p.evaluate(v=>{localStorage.setItem('pokeranch-v3:B',v);changeAccount('B');},future);assert.equal(await p.evaluate(()=>ranchoV3Teste.persistence().writable),false);assert(await p.locator('.ranch-save-warning[role=alert]').isVisible());await p.clock.runFor(25000);assert(await p.locator('.ranch-save-warning').isVisible());assert.equal(await p.evaluate(()=>localStorage.getItem('pokeranch-v3:B')),future);await p.evaluate(()=>changeAccount('A'));assert.equal(await p.locator('.ranch-save-warning').count(),0);
 assert.deepEqual(errors,[]);console.log('OK: mobile viewport, synthetic addition, evolution, warm cache offline, no duplicate diary across days, future save protected.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
