const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),workspace=path.dirname(root),mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png',webp:'image/webp',woff2:'font/woff2',svg:'image/svg+xml'};
const serv=http.createServer((q,r)=>{let p=path.resolve(root,'.'+new URL(q.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){r.writeHead(404).end();return;}r.setHeader('Content-Type',mime[p.split('.').pop()]||'application/octet-stream');fs.createReadStream(p).pipe(r);});
function field(x){return Array.isArray(x)?{arrayValue:{values:x.map(field)}}:typeof x==='number'?{integerValue:String(x)}:typeof x==='boolean'?{booleanValue:x}:{stringValue:String(x)};}
const roster=[{id:'qa-magikarp',dex:129,nome:'Magikarp',apelido:'Karpy',area:'lago',tipos:['water'],f:1,nature:'Hardy',regiao:'kanto'},{id:'qa-feebas',dex:349,nome:'Feebas',apelido:'Feeby',area:'lago',tipos:['water'],f:1,nature:'Hardy',regiao:'hoenn'}];
const docs=roster.map(({id,...doc})=>({name:'qa/time/'+id,fields:Object.fromEntries(Object.entries(doc).map(([k,v])=>[k,field(v)]))}));
(async()=>{
 await new Promise(ok=>serv.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+serv.address().port;
 let c=(await import(path.join(workspace,'dojo-action-v3/.qa/node_modules/@sparticuz/chromium/build/index.js'))).default,executablePath=await c.executablePath(),b=await chromium.launch({executablePath,args:c.args,headless:true});
 let errors=[];
 async function open(touch){
  const x=await b.newContext({viewport:touch?{width:390,height:844}:{width:1280,height:900},hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,serviceWorkers:'block'}),p=await x.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin===url)return route.continue();
   if(u.hostname==='firestore.googleapis.com'&&u.pathname.includes('/documents/'))return route.fulfill({contentType:'application/json',body:JSON.stringify({documents:u.pathname.endsWith('/time')?docs:[]})});
   if(u.hostname==='raw.githubusercontent.com'&&/PMDCollab\/SpriteCollab/.test(u.pathname)){
    const m=u.pathname.match(/\/sprite\/(0129|0349)\/([^/]+)$/);
    if(m){let p=m[2]==='Walk-Anim.png'?path.join(workspace,'dojo-action-v3/walk-assets',m[1]+'.png'):path.join(workspace,'dojo-prototype-isolated/assets',m[1],m[2]);
     if(fs.existsSync(p))return route.fulfill({path:p,contentType:p.endsWith('.xml')?'text/xml':'image/png',headers:{'Access-Control-Allow-Origin':'*'}});
    }
   }
   return route.abort();
  });
  await p.addInitScript(()=>{if(window!==parent)return;localStorage.setItem('reserva-eu','piedro');window.TTFB={init(){},quem(fn){window.__switchQA=fn;fn({uid:'dojo-qa-a'});}};});
  await p.goto(url+'/rancho.html?rancho-teste#dojo');await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:dojo-qa-a',null,{timeout:30000});
  await p.waitForTimeout(500);
  return {x,p};
 }
 async function enter(p,touch){
  const map=p.locator('.mural-bt');await map.scrollIntoViewIfNeeded();
  await (touch?map.tap():map.click());const act=p.locator('.dojo-manual');await act.waitFor({state:'visible'});await (touch?act.tap():act.click());
  await p.waitForSelector('dialog.dojo-manual-dialog[open] iframe');let f=p.frameLocator('iframe[title="Dojo de ação"]');
  await f.locator('#setup[open]').waitFor({state:'visible',timeout:20000});
  const frame=p.frames().find(x=>x.url().includes('/dojo/arena.html'));assert(frame);return {f,frame};
 }
 try{
  for(const touch of [false,true]){
   let {x,p}=await open(touch),before=await p.evaluate(()=>JSON.stringify(ranchoV3Teste.trainer())),snapshot=await p.evaluate(()=>JSON.stringify(ranchoV3Teste.snapshot())),tkey=await p.evaluate(()=>localStorage.getItem('pokeranch-torneio-v1:'+ranchoV3Teste.scope()));
   assert.equal(await p.locator('.reserva .ir').count(),13);
   const {f,frame}=await enter(p,touch);
   await f.locator('#divisionSelect').selectOption('low');const options=await f.locator('#pSelect option').evaluateAll(els=>els.map(e=>e.value));assert(options.includes('m:x-qa-magikarp')&&options.includes('m:x-qa-feebas'),JSON.stringify(options));
   await f.locator('#pSelect').selectOption('m:x-qa-magikarp');await f.locator('#eSelect').selectOption('m:x-qa-feebas');
   assert.equal(await f.locator('#pPick input').count(),3,'Magikarp legal repertoire only');await f.locator('#start').click();
   await f.locator('.move').first().waitFor({state:'visible'});await frame.waitForFunction(()=>window.__ACTION_DOJO_TEST__&&__ACTION_DOJO_TEST__.getBattle().p[0].hp===95);
   await p.waitForTimeout(400);const vis=await frame.evaluate(async()=>{
    const c=document.getElementById('arena'),g=c.getContext('2d'),bg=document.createElement('canvas');bg.width=352;bg.height=208;const im=new Image();im.src=window.DOJO_ASSETS.map;await im.decode();bg.getContext('2d').drawImage(im,180,126,352,208,0,0,352,208);
    return __ACTION_DOJO_TEST__.getBattle().p.map(a=>{let xx=Math.round(a.pos.x-16),yy=Math.round(a.pos.y-32),x=g.getImageData(xx,yy,32,29).data,y=bg.getContext('2d').getImageData(xx,yy,32,29).data,d=0;for(let i=0;i<x.length;i+=4)if(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2])>70)d++;return d;});
   });assert(vis.every(v=>v>20),'sprites not visible '+vis);
   if(touch){
    const joy=await f.locator('#joystick').boundingBox(),dash=await f.locator('#dash').boundingBox(),center={x:joy.x+joy.width/2,y:joy.y+joy.height/2},session=await x.newCDPSession(p);
    const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    assert(dash.y+dash.height<=844,'dash must fit first viewport '+JSON.stringify(dash));
    let start=await frame.evaluate(()=>__ACTION_DOJO_TEST__.getBattle().p[0].pos);
    await send('touchStart',[{x:center.x+joy.width*.24,y:center.y,id:1}]);await p.waitForTimeout(180);
    await send('touchStart',[{x:center.x+joy.width*.24,y:center.y,id:1},{x:dash.x+dash.width/2,y:dash.y+dash.height/2,id:2}]);await p.waitForTimeout(250);
    const state=await frame.evaluate(()=>({p:__ACTION_DOJO_TEST__.getBattle().p[0],t:__ACTION_DOJO_TEST__.getBattle().time,input:__ACTION_DOJO_TEST__.getInput()}));assert(state.p.pos.x>start.x+9&&state.p.dashReady>state.t&&state.input.dx>.5,JSON.stringify(state));await send('touchEnd',[]);
   }else{
    await f.locator('#joystick').focus();const initial=await frame.evaluate(()=>__ACTION_DOJO_TEST__.getBattle().p[0].pos);await p.keyboard.down('d');await p.keyboard.down('w');await p.waitForTimeout(220);await p.keyboard.up('d');await p.keyboard.up('w');const after=await frame.evaluate(()=>__ACTION_DOJO_TEST__.getBattle().p[0].pos);assert(after.x>initial.x+3&&after.y<initial.y-3);
   }
   // The actual ranch remains stationary while the embedded battle runs; no new medal/tournament state.
   assert.equal(await p.evaluate(()=>JSON.stringify(ranchoV3Teste.trainer())),before);
   assert.equal(await p.evaluate(()=>JSON.stringify(ranchoV3Teste.snapshot())),snapshot);
   assert.equal(await p.evaluate(()=>localStorage.getItem('pokeranch-torneio-v1:'+ranchoV3Teste.scope())),tkey);
   if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,touch?'dojo-mobile.png':'dojo-desktop.png')});
   await p.locator('.dojo-manual-close').click();await p.waitForFunction(()=>!document.querySelector('dialog.dojo-manual-dialog'));assert.equal(p.frames().length,1);
   await p.locator('[data-ir="lago"]').click();await p.waitForFunction(()=>ranchoV3Teste.entrada()?.id==='gruta-da-nascente');assert.equal(await p.locator('.reserva .ir').count(),13);
   await p.locator('[data-ir="dojo"]').click();await enter(p,touch);await p.evaluate(()=>__switchQA({uid:'dojo-qa-b'}));await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:dojo-qa-b'&&!document.querySelector('dialog.dojo-manual-dialog'));assert.equal(p.frames().length,1);
   // Start the pre-existing mural tournament, not the new manual battle. Verify its own eight-member bracket.
   await p.locator('.mural-bt').scrollIntoViewIfNeeded();await p.locator('.mural-bt').click();await p.locator('.acoes.menu-nome .ops button:not(.dojo-manual)').first().click();await p.waitForFunction(()=>{const x=JSON.parse(localStorage.getItem('pokeranch-torneio-v1:'+ranchoV3Teste.scope())||'{}');return x.at&&x.at.ids.length===8;},null,{timeout:15000});assert.equal(await p.locator('dialog.dojo-manual-dialog').count(),0);
   console.log('PASS real rancho',touch?'mobile multi-touch':'desktop keyboard',', two real roster sprites visible',vis,', 13 habitats, no state mutation, exit, account switch, Lago entrance intact');await x.close();
  }
  assert.deepEqual(errors,[]);console.log('No JavaScript errors.');
 }finally{await b.close();serv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;serv.close();});
