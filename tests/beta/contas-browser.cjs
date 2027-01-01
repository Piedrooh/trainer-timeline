// Uma conta, um rancho (Bruno, 31/12: "Estão cruzando infos"): troca de login no mesmo aparelho, com páginas abertas. Dados sintéticos; nada sai para a rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const dir=path.resolve(process.env.RAIZ||path.resolve(__dirname,'../..')),origin='https://test.local',foto=process.env.FOTO,cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAACACAYAAAAClekiAAAAX0lEQVR4nO3UIRJAUBhGUSxOEixVkGyOTFAEN5wb38x/5qVvGDQ+H+Z9Pd8OjmW73UxffwAAqJI9ADQAFbIHgAagQvYA0ABUyB4AGoAK2QNAA1AhewBoACpkDwAN4P8uQ8IgmXtwG7cAAAAASUVORK5CYII=','base64');
const xml='<AnimData><Anims>'+['Walk','Idle'].map(n=>`<Anim><Name>${n}</Name><FrameWidth>16</FrameWidth><FrameHeight>16</FrameHeight><Durations><Duration>8</Duration></Durations></Anim>`).join('')+'</Anims></AnimData>';
const val=x=>typeof x==='boolean'?{booleanValue:x}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const doc=(name,o)=>({name:'projects/p/databases/(default)/documents/'+name,updateTime:'t',fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]))});
const sum=createHash('sha256').update('dono@example.com').digest('hex');
// cada conta tem um card com um Pokémon só seu
const donos={D:['novo1','p1',155,'Cyndaquil','Brasa'],C:['teste9','p9',152,'Chikorita','Folha']};
const cartao=u=>doc('betaUsers/'+u+'/cards/'+donos[u][0],{gameId:'platinum',trainerName:'T'+u,trainerId:'1',portrait:'dawn-platinum',createdAt:'2026-12-31',updatedAt:'2026-12-31',revision:'r1',pokemonCount:1});
const bicho=u=>doc('betaUsers/'+u+'/cards/'+donos[u][0]+'/versions/r1/pokemon/'+donos[u][1],{id:donos[u][1],dex:donos[u][2],species:donos[u][3],nickname:donos[u][4],nature:'Timid',shiny:false,habitat:'jardim',form:'',order:0});
const CONTAS={D:{uid:'D',email:'Dono@example.com',emailVerified:true,displayName:'Dono'},C:{uid:'C',email:'teste@example.com',emailVerified:true,displayName:'Teste'}};
const T='hora=9&clima=limpo&rancho-teste';
const SO=process.env.SO;
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});let falhas=0;
 async function cena(nome,inicio,fn){if(SO&&!nome.startsWith(SO))return;
  const ctx=await browser.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'}),erros=[],B={docs:new Map(),n:0,legado:0,apagados:[]};
  await ctx.route('**/*',async r=>{const q=r.request(),u=new URL(q.url());
   if(u.hostname==='firestore.googleapis.com'){if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    const p=decodeURIComponent(u.pathname).split('/documents')[1]||'',tk=(q.headers().authorization||'').replace(/^Bearer t-/,'');
    if(q.method()==='POST'){const ws=q.postDataJSON().writes;if(ws.every(w=>w.delete)){for(const w of ws){const k=w.delete.split('/documents')[1];assert(k.startsWith('/betaUsers/'+tk+'/cards/'+donos[tk][0]),'apagou fora do card: '+k);B.apagados.push(k);}return r.fulfill({headers:cors,json:{}});}
     const w=ws[0],k=w.update.name.split('/documents')[1],o=B.docs.get(k),c=w.currentDocument;assert.equal(k,'/ranchSaves/'+tk,'gravou fora da própria conta');
     if(c.exists===false&&o)return r.fulfill({status:409,headers:cors,json:{}});if(c.updateTime&&(!o||o.updateTime!==c.updateTime))return r.fulfill({status:400,headers:cors,json:{}});
     const ut='2026-12-31T00:00:'+String(++B.n).padStart(2,'0')+'Z';B.docs.set(k,{...w.update,updateTime:ut});return r.fulfill({headers:cors,json:{writeResults:[{updateTime:ut}]}});}
    if(q.method()!=='GET'){B.legado++;return r.abort();}
    if(p.startsWith('/ranchSaves/')){assert.equal(p,'/ranchSaves/'+tk,'leu o progresso de outra conta');const o=B.docs.get(p);return o?r.fulfill({headers:cors,json:o}):r.fulfill({status:404,headers:cors,json:{}});}
    if(p.startsWith('/betaUsers/')){assert(p.startsWith('/betaUsers/'+tk+'/'),'leu os cards de outra conta: '+p);const some=k=>B.apagados.includes(k),base='/betaUsers/'+tk+'/cards/'+donos[tk][0];
     if(p===base)return some(base)?r.fulfill({status:404,headers:cors,json:{}}):r.fulfill({headers:cors,json:cartao(tk)});
     const l=p.endsWith('/pokemon')?[bicho(tk)]:p.endsWith('/versions')?[doc('betaUsers/'+tk+'/cards/'+donos[tk][0]+'/versions/r1',{createdAt:'x'})]:[cartao(tk)];
     return r.fulfill({headers:cors,json:{documents:l.filter(d=>!some(d.name.split('/documents')[1]))}});}
    return r.fulfill({headers:cors,json:{documents:[]}});}
   if(u.hostname==='raw.githubusercontent.com'&&u.pathname.includes('/SpriteCollab/master/sprite/'))return u.pathname.endsWith('.xml')?r.fulfill({headers:cors,contentType:'text/xml',body:xml}):r.fulfill({headers:cors,contentType:'image/png',body:png});
   if(u.origin!==origin)return r.abort();let f=path.join(dir,decodeURIComponent(u.pathname));if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   if(/beta-data\.js$|[\\/]tt\.[0-9a-f]{8}\.(home|ranch|card)\.js$/.test(f))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace(/8e76cbb45f3c575fbf4a82839d0d87188bc6490a730a8c9f7984041e70938281/g,sum)});
   return r.fulfill({path:f});});
  // o login é um só para todas as páginas do navegador, como no Google de verdade
  await ctx.addInitScript(([contas,ini])=>{if(localStorage.getItem('login-de-mentira')===null)localStorage.setItem('login-de-mentira',ini);
   const l=[],ve=()=>{const c=contas[localStorage.getItem('login-de-mentira')];return c?{...c,getIdToken:async()=>'t-'+c.uid}:null;};let at=ve(),k=at&&at.uid;
   const olha=()=>{const n=ve(),m=n&&n.uid;if(m===k)return;at=n;k=m;l.forEach(f=>f(at));};
   addEventListener('storage',e=>{if(e.key==='login-de-mentira')olha();});
   window.TTFB={init(){},quem(cb){l.push(cb);setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{},sair:async()=>{localStorage.setItem('login-de-mentira','');olha();}};
   window.troca=c=>{localStorage.setItem('login-de-mentira',c);olha();};},[CONTAS,inicio]);
  const nova=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));return p;};
  try{await fn(nova,B,ctx);assert.deepEqual(erros,[]);assert.equal(B.legado,0,'mexeu nos cards de sempre');console.log('OK '+nome);}
  catch(e){falhas++;console.error('FALHOU '+nome,e.message||e,erros);if(foto)for(const [i,p] of ctx.pages().entries())await p.screenshot({path:foto+'/falhou-'+nome.replace(/\W+/g,'-').slice(0,40)+'-'+i+'.jpg',type:'jpeg',quality:50}).catch(()=>{});}
  await ctx.close();}
 const scope=(p,s)=>p.waitForFunction(x=>window.ranchoV3Teste&&ranchoV3Teste.scope()===x&&ranchoV3Teste.persistence().fresh,s,{timeout:40000}),ids=p=>p.evaluate(()=>Object.keys(ranchoV3Teste.snapshot().residents));
 const abre=(p,q)=>p.goto(origin+'/rancho.html?'+(q?q+'&':'')+T+'#jardim');
 const daConta=async(p,c)=>{await scope(p,c==='D'?'pokeranch-v3:D':'pokeranch-v3:beta:C');const r=await ids(p);
  if(c==='D'){assert(r.length>60&&r.includes('umbreon')&&r.includes('x-novo1:p1'),'faltou morador da dona: '+r.length);assert(!r.includes('x-teste9:p9'),'Pokémon da conta de teste no rancho da dona');}
  else assert.deepEqual(r,['x-teste9:p9'],'a conta de teste vê moradores de outra conta');};
 const tira=async(p,n)=>{if(foto)await p.screenshot({path:foto+'/'+n+'.jpg',type:'jpeg',quality:60});};

 for(const q of ['conta=beta',''])await cena('conta de teste abre '+(q?'a porta da conta vinculada':'o endereço de sempre')+': vai para o rancho dela','C',async nova=>{const p=await nova();await abre(p,q);await daConta(p,'C');await tira(p,'teste-'+(q?'porta':'direto'));});
 await cena('rancho da dona aberto, login de teste entra por outra aba','D',async(nova,B)=>{
  const a=await nova();await a.goto(origin+'/beta/');await a.waitForSelector('a.chap[data-legacy-id]');await abre(a,'conta=beta');await daConta(a,'D');
  await a.evaluate(()=>{let n=3;while(n--)ranchoV3Teste.brinca('umbreon');});await a.evaluate(()=>ranchoV3Teste.sincroniza());const antes=await a.evaluate(()=>localStorage.getItem('pokeranch-v3:D')&&ranchoV3Teste.snapshot().residents.umbreon.plays);
  const b=await nova();await b.goto(origin+'/beta/');await b.waitForSelector('a.chap[data-legacy-id]');await b.evaluate(()=>troca('C'));
  await b.waitForSelector('button.tile');await b.waitForFunction(()=>document.querySelector('#chapters').hidden);assert.equal(await b.getAttribute('#ranch-link','href'),'../rancho.html?beta=1');
  await daConta(a,'C');await tira(a,'depois-da-troca');
  await a.evaluate(()=>ranchoV3Teste.brinca('x-teste9:p9'));await a.evaluate(()=>ranchoV3Teste.sincroniza());
  // volta para a dona: tudo no lugar, no aparelho e na conta
  await b.evaluate(()=>troca('D'));await a.waitForURL(/\/beta\/$/);await abre(a,'conta=beta');await daConta(a,'D');assert.equal(await a.evaluate(()=>ranchoV3Teste.snapshot().residents.umbreon.plays),antes);
  assert.deepEqual([...B.docs.keys()].sort(),['/ranchSaves/C','/ranchSaves/D']);});
 await cena('ida e volta entre as contas, seis vezes, na mesma janela','D',async(nova,B)=>{const p=await nova();let n=0;
  for(const c of ['D','C','D','C','D','C','D']){await p.goto(origin+'/beta/');await p.evaluate(x=>troca(x),c);await p.reload();await p.waitForSelector(c==='D'?'a.chap[data-legacy-id]':'button.tile');
   await p.click('#show-mine');await p.waitForSelector('button.tile[data-card-id="'+donos[c][0]+'"]');assert.equal(await p.locator('button.tile[data-card-id]').count(),1);
   const h=await p.getAttribute('#ranch-link','href');assert.equal(h,'../rancho.html?'+(c==='D'?'conta=beta':'beta=1'));await abre(p,h.split('?')[1]);await daConta(p,c);
   const quem=c==='D'?'umbreon':'x-teste9:p9';await p.evaluate(i=>ranchoV3Teste.brinca(i),quem);await p.evaluate(()=>ranchoV3Teste.sincroniza());n++;
   assert.equal(await p.evaluate(i=>ranchoV3Teste.snapshot().residents[i].plays,quem),Math.ceil(n/2),'o progresso da conta '+c);}
  const k=await p.evaluate(()=>({D:localStorage.getItem('pokeranch-v3:D'),C:localStorage.getItem('pokeranch-v3:beta:C'),sobra:localStorage.getItem('pokeranch-v3:C')}));
  assert(!k.D.includes('x-teste9'),'save da dona com Pokémon do teste');assert(!k.C.includes('umbreon'),'save do teste com Pokémon da dona');assert.equal(k.sobra,null);});
 await cena('quem sai da conta: a porta do beta volta para a entrada, e a visita segue aberta','D',async nova=>{const p=await nova();await p.goto(origin+'/beta/');await p.waitForSelector('a.chap[data-legacy-id]');await abre(p,'conta=beta');await daConta(p,'D');
  await p.evaluate(()=>troca(''));await p.waitForURL(/\/beta\/$/);await p.waitForSelector('#login-screen:not([hidden])');await abre(p,'conta=beta');await p.waitForURL(/\/beta\/$/);
  await abre(p,'');await scope(p,'pokeranch-v3:visitante');const r=await ids(p);assert(r.length>60&&!r.includes('x-novo1:p1'));
  // entra com a página já aberta: os Pokémon dos cards do beta vêm junto
  await p.evaluate(()=>troca('D'));await daConta(p,'D');});
 await cena('dona num aparelho que nunca abriu o beta: o rancho de sempre já vem completo','D',async nova=>{const p=await nova();await abre(p,'');await daConta(p,'D');});
 await cena('Trainer Cards de sempre: só a dona edita, e a tela inicial diz de quem é a conta','C',async nova=>{const p=await nova();
  await p.goto(origin+'/regiao/johto.html');await p.waitForTimeout(1500);assert.equal(await p.locator('.tt-lapis,.tt-mais-bt').count(),0);assert(await p.isHidden('.tt-quem'));
  await p.goto(origin+'/index.html');await p.waitForFunction(()=>/Estes cards são de outra conta/.test(document.querySelector('.tt-st').textContent));assert.match(await p.evaluate(()=>document.querySelector('.tt-st a').href),/\/beta\/$/);await p.evaluate(()=>{const d=document.querySelector('.tt-central').closest('details');if(d)d.open=true;});await tira(p,'inicio-conta-de-teste');
  await p.evaluate(()=>troca('D'));await p.waitForFunction(()=>/já aparecem nos cards/.test(document.querySelector('.tt-st').textContent));
  await p.goto(origin+'/regiao/johto.html');await p.waitForSelector('.tt-lapis',{state:'attached'});assert.match(await p.textContent('.tt-quem'),/Editando como Dono/);});
 // o caso do Bruno: a mesma conta, com um card de teste criado no beta antes do vínculo
 for(const junto of [false,true])await cena('excluir o card de teste da própria conta'+(junto?', com o Pokémon dele de companheiro':'')+': os 17 e o progresso ficam','D',async(nova,B)=>{const p=await nova();p.on('dialog',d=>d.accept());await p.addInitScript(()=>localStorage.setItem('reserva-eu','piedro'));
  await p.goto(origin+'/beta/');await p.waitForSelector('a.chap[data-legacy-id]');await abre(p,'conta=beta');await daConta(p,'D');
  await p.evaluate(j=>{for(let i=0;i<4;i++)ranchoV3Teste.brinca('umbreon');ranchoV3Teste.brinca('x-novo1:p1');ranchoV3Teste.treina('ampharos','umbreon');ranchoV3Teste.treina('x-novo1:p1','togekiss');if(j&&!ranchoV3Teste.segue('x-novo1:p1'))throw new Error('não virou companheiro');},junto);await p.evaluate(()=>ranchoV3Teste.sincroniza());
  const le=()=>p.evaluate(()=>{const s=ranchoV3Teste.snapshot(),f=x=>!x.startsWith('x-novo1');return JSON.stringify([Object.keys(s.residents).filter(f).sort().map(k=>{const r=s.residents[k];return [k,r.home,r.plays,r.wins,r.losses];}),s.residents.umbreon.plays,Object.values(s.bonds).filter(b=>f(b.a)&&f(b.b)).map(b=>[b.a,b.b,b.value>0])]);});const antes=await le();
  await p.goto(origin+'/beta/');await p.waitForSelector('a.chap[data-legacy-id]');await p.click('button.tile[data-card-id="novo1"]');await p.click('#delete-card');await p.waitForFunction(()=>!document.querySelector('button.tile[data-card-id]')&&!document.querySelector('#catalog-screen').hidden);
  assert.equal(await p.locator('a.chap[data-legacy-id]').count(),17);assert(B.apagados.includes('/betaUsers/D/cards/novo1'));
  for(let i=0;i<2;i++){await abre(p,'conta=beta');await scope(p,'pokeranch-v3:D');await p.evaluate(()=>ranchoV3Teste.sincroniza());assert.equal(await le(),antes,'mudou algo dos 17 cards');assert.deepEqual(await p.evaluate(()=>ranchoV3Teste.visible().filter(w=>/^x-novo1/.test(w.id)||w.follow)),[]);assert.equal(await p.evaluate(()=>ranchoV3Teste.morador('x-novo1:p1')||null),null);}
  await p.evaluate(()=>ranchoV3Teste.brinca('umbreon'));assert.equal(await p.evaluate(()=>ranchoV3Teste.segue(ranchoV3Teste.visible().find(w=>w.id&&!w.hidden).id)),true,'não dá para chamar outro companheiro');await tira(p,'depois-de-excluir');});
 await browser.close();process.exitCode=falhas?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
