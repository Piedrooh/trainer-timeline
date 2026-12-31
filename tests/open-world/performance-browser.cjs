// Browser regression with synthetic Firestore + sprite data only. No production network.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../..');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAACACAYAAAAClekiAAAAX0lEQVR4nO3UIRJAUBhGUSxOEixVkGyOTFAEN5wb38x/5qVvGDQ+H+Z9Pd8OjmW73UxffwAAqJI9ADQAFbIHgAagQvYA0ABUyB4AGoAK2QNAA1AhewBoACpkDwAN4P8uQ8IgmXtwG7cAAAAASUVORK5CYII=','base64');
const xml='<AnimData><Anims>'+['Walk','Idle'].map(n=>`<Anim><Name>${n}</Name><FrameWidth>16</FrameWidth><FrameHeight>16</FrameHeight><Durations><Duration>8</Duration></Durations></Anim>`).join('')+'</Anims></AnimData>';
const val=x=>Array.isArray(x)?{arrayValue:{values:x.map(val)}}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const doc=(id,o)=>({name:'synthetic/'+id,fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]))});

// Actual Chromium frame measurements, synthetic roster, fixed seed, no production network.
// This is a CI runner, not an Android hardware or GPU benchmark.
const count=Number(process.env.ROSTER||500);
assert([30,100,300,500].includes(count));
const synthetic=Array.from({length:count},(_,i)=>doc('perf-'+i,{dex:114,nome:'Tangela',apelido:'Synthetic '+i,area:'centro',nature:['Timid','Jolly','Hardy','Calm','Adamant'][i%5],regiao:'kanto',tipos:['grass'],f:15}));
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),cors={'access-control-allow-origin':'*'};
   if(u.hostname==='firestore.googleapis.com'){assert.equal(r.request().method(),'GET');return r.fulfill({headers:cors,json:{documents:u.pathname.endsWith('/time')?synthetic:[]}});}
   if(u.hostname==='raw.githubusercontent.com'&&u.pathname.startsWith('/PMDCollab/SpriteCollab/master/sprite/'))return u.pathname.endsWith('.xml')?r.fulfill({headers:cors,contentType:'application/xml',body:xml}):r.fulfill({headers:cors,contentType:'image/png',body:png});
   if(u.hostname!=='test.local')return r.abort();const f=path.join(dir,u.pathname);if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();
  });
  await p.addInitScript(()=>{window.TTFB={init(){},quem(cb){cb({uid:'A'});}};let seed=0x174cf23;Math.random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};});
  await p.goto('https://test.local/rancho.html?hora=9&clima=limpo&rancho-teste&medir#centro');
  await p.waitForFunction(n=>{const s=window.ranchoV3Teste?.snapshot();return s&&Object.keys(s.residents).filter(id=>id.startsWith('x-perf-')).length===n;},count,{timeout:90000});
  await p.locator('.medidor').waitFor({timeout:60000});
  const visible=()=>p.evaluate(()=>ranchoV3Teste.visible().filter(x=>typeof x.id==='string'&&x.id.startsWith('x-perf-')).length);
  // Let all creation and render work settle before timing.
  await p.waitForTimeout(5000);
  const rows=[];
  for(let i=0;i<30;i++){
    await p.waitForTimeout(1000);
    const v=await p.locator('.medidor').textContent();
    const m=/^(\d+) fps · código ([\d.]+) ms\/quadro .* · pior quadro (\d+) ms · leveza (\d+) · (\d+) no mapa/.exec(v||'');
    if(m)rows.push({fps:+m[1],js:+m[2],worst:+m[3],light:+m[4],map:+m[5]});
  }
  assert(rows.length>=20,'insufficient samples');
  assert.equal(await p.evaluate(()=>Object.keys(ranchoV3Teste.snapshot().residents).filter(id=>id.startsWith('x-perf-')).length),count);
  assert.deepEqual(errors,[]);
  const med=(k)=>{const a=rows.map(x=>x[k]).sort((a,b)=>a-b);return a[Math.floor(a.length/2)];};
  console.log('METRICS '+JSON.stringify({syntheticRoster:count,syntheticOnMap:await visible(),samples:rows.length,medianFps:med('fps'),medianReportedJsMs:med('js'),maxWorstFrameMs:Math.max(...rows.map(x=>x.worst)),medianOnMap:med('map'),lightLevels:[...new Set(rows.map(x=>x.light))]}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
