// Entrada, Trainer Cards, editor e a caixa do Pokémon com as peças do kit (UI-01, onda b). Só dados sintéticos; nada sai para a rede nem é gravado.
// BASE=pasta de outra cópia do site compara a arte dos 17 cards, dos 41 modelos e da abertura: tem de ser a mesma. FOTO=pasta guarda as telas; SO=nome roda um tamanho só.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const raiz=path.resolve(__dirname,'../..'),BASE=process.env.BASE,foto=process.env.FOTO,O='https://test.local';
const T={'em-pe':[390,844,1],pequeno:[320,568,1],deitado:[844,390,1],tablet:[820,1100,1],pc:[1280,760,0]};
const val=x=>typeof x==='boolean'?{booleanValue:x}:typeof x==='number'?{integerValue:String(x)}:{stringValue:String(x)};
const doc=(n,o)=>({name:'projects/p/databases/(default)/documents/'+n,updateTime:'t',fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]))});
const sum=createHash('sha256').update('dono@example.com').digest('hex');
const mons=[[155,'Cyndaquil','Brasa','Timid',0],[277,'Swellow','Ventania do Campo Grande','Jolly',0],[310,'Manectric','Trovoada','Hasty',1],[181,'Ampharos','','Modest',0]];
const card=u=>doc('betaUsers/'+u+'/cards/novo1',{gameId:'platinum',trainerName:'Treinador de Teste',trainerId:'04816',portrait:'dawn-platinum',createdAt:'2026-12-31',updatedAt:'2026-12-31',revision:'r1',pokemonCount:mons.length});
const pokes=u=>mons.map((m,i)=>doc('betaUsers/'+u+'/cards/novo1/versions/r1/pokemon/p'+i,{id:'p'+i,dex:m[0],species:m[1],nickname:m[2],nature:m[3],shiny:!!m[4],habitat:i?'auto':'jardim',form:'',order:i}));
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});let falhas=0;
 const abre=async(pasta,[w,h,toque],uid,op={})=>{const erros=[],gravou=[],ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:!!toque,isMobile:!!toque,deviceScaleFactor:toque?2:1,serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
   if(u.hostname==='firestore.googleapis.com'){if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});if(r.request().method()!=='GET'){gravou.push(u.pathname);return r.abort();}
    if(op.cai)return r.abort();const q=decodeURIComponent(u.pathname);return r.fulfill({headers:cors,json:!q.includes('/betaUsers/')||uid==='V'?{documents:[]}:q.endsWith('/pokemon')?{documents:pokes(uid)}:{documents:[card(uid)]}});}
   if(u.origin!==O)return r.abort();let f=path.join(pasta,decodeURIComponent(u.pathname));if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   if(f.endsWith('beta-data.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace(/new Set\(\['[0-9a-f]{64}'\]\)/,"new Set(['"+sum+"'])")});return r.fulfill({path:f});});
  await p.addInitScript(([uid,recusa])=>{let s=91823;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);const l=[],at=uid?{uid,email:uid==='D'?'Dono@example.com':'nova@example.com',emailVerified:true,displayName:uid==='D'?'Dono':'Nova',getIdToken:async()=>'t'}:null;
   window.TTFB={init(){},quem(cb){l.push(cb);setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{if(recusa)throw Object.assign(new Error('x'),{code:'auth/network-request-failed'});},sair:async()=>{}};},[uid,op.recusa]);
  await p.goto(O+'/beta/');return {p,ctx,erros,gravou};};
 const fim=async o=>{assert.deepEqual(o.erros,[]);assert.deepEqual(o.gravou,[],'nada foi gravado');await o.ctx.close();};
 // cada controle à vista: dentro da tela, com 44 px para o dedo, texto inteiro; e a página não anda para o lado
 const confere=(p,onde)=>p.evaluate(onde=>{const ruim=[],W=document.documentElement.clientWidth,raiz=document.querySelector('dialog[open]')||document.querySelector('#signed-in:not([hidden])')||document.querySelector('#login-screen');
   if(document.documentElement.scrollWidth>W)ruim.push('a página anda para o lado: '+document.documentElement.scrollWidth+'>'+W);
   for(const e of raiz.querySelectorAll('button,a,summary,input:not(.pr-chave),select:not(.sr-only),.pr-h2,.pr-h3,.nome,small,.pr-rotulo')){const q=e.getBoundingClientRect();if(!q.width||!q.height||getComputedStyle(e).visibility==='hidden'||e.closest('.pr-leitor,#card-preview'))continue;const t=(e.id||e.className||e.tagName)+' "'+(e.textContent||'').trim().slice(0,24)+'"';
    if(q.left<-1||q.right>W+1)ruim.push('fora '+t+' '+Math.round(q.left)+'..'+Math.round(q.right));if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&!/INPUT|SELECT/.test(e.tagName))ruim.push('cortado '+t);
    if(/BUTTON|^A$|SUMMARY|INPUT|SELECT/.test(e.tagName)&&(q.height<43.5||q.width<43.5)&&e.type!=='hidden')ruim.push('pequeno '+t+' '+Math.round(q.width)+'x'+Math.round(q.height));}
   if(raiz.id==='login-screen')for(const e of raiz.querySelectorAll('.login-logo,button,.auth-error')){const q=e.getBoundingClientRect();if(q.height&&(q.top<-1||q.bottom>innerHeight+1))ruim.push('fora da altura '+(e.id||e.className)+' '+Math.round(q.top)+'..'+Math.round(q.bottom));}
   // cada ícone à vista contra o fundo em que está
   for(const e of raiz.querySelectorAll('.ico')){const c=getComputedStyle(e).backgroundColor;let f=e.parentElement;while(f&&/rgba\(0, 0, 0, 0\)/.test(getComputedStyle(f).backgroundColor))f=f.parentElement;if(e.getBoundingClientRect().width&&f&&getComputedStyle(f).backgroundColor===c)ruim.push('ícone sem contraste '+e.className+' em '+(f.id||f.className||f.tagName));}
   for(const [a,c] of [['.picked-detail','#change-species'],['.barra .pr-h3','.barra small'],['.brand','.pr-dir']])raiz.querySelectorAll(a).forEach((x,i)=>{const y=raiz.querySelectorAll(c)[i];if(!y)return;const q=document.createRange();q.selectNodeContents(x);const r=q.getBoundingClientRect(),z=y.getBoundingClientRect();if(r.width&&z.width&&r.right>z.left+1&&r.bottom>z.top&&r.top<z.bottom)ruim.push('encosta '+a+' em '+c);});
   return ruim.map(x=>onde+': '+x);},onde);
 const tira=async(p,n)=>{await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);if(foto)await p.screenshot({path:foto+'/'+n+'.jpg',type:'jpeg',quality:82});};
 const lista=p=>p.waitForFunction(()=>document.querySelectorAll('#games-grid .tile').length>0||/ainda não criou|Ainda não foi/.test(document.getElementById('catalog-status').textContent),null,{timeout:20000});
 for(const [n,t] of Object.entries(T).filter(([n])=>!process.env.SO||process.env.SO===n)){const ruim=[],ve=async(p,q)=>{await tira(p,'b-'+n+'-'+q);ruim.push(...await confere(p,q));};try{
  let o=await abre(raiz,t,'',{recusa:1}),p=o.p;await p.waitForSelector('#google-login:not([disabled])');await p.waitForTimeout(700);await ve(p,'entrada');await p.click('#google-login');await p.waitForSelector('#login-error:not([hidden])');await ve(p,'entrada-sem-rede');
  await p.evaluate(()=>document.querySelector('#login-screen .get-app').click());await ve(p,'baixar');await p.click('#app-dialog button');await fim(o);
  o=await abre(raiz,t,'D');p=o.p;await p.waitForSelector('a.chap[data-legacy-id]');assert.equal(await p.locator('a.chap[data-legacy-id]').count(),17);await ve(p,'meus');
  await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await ve(p,'meus-fim');await p.click('#show-games');await p.evaluate(()=>scrollTo(0,0));assert.equal(await p.locator('button.tile').count(),41);await ve(p,'jogos');
  await p.fill('#game-search','zzz');await ve(p,'busca-vazia');await p.fill('#game-search','');await p.click('#account-menu summary');await ve(p,'conta');await p.keyboard.press('Escape');
  await p.click('#show-mine');await p.click('button.tile[data-card-id="novo1"]');await p.waitForSelector('#editor-screen:not([hidden])');assert.equal(await p.textContent('#editor-heading'),'Editar card');assert(await p.isHidden('.top .titulo'));await p.evaluate(()=>scrollTo(0,0));await ve(p,'editor');
  await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await ve(p,'editor-fim');
  // nada do formulário fica preso atrás da barra de baixo
  assert(await p.evaluate(()=>document.querySelector('.preview-box').getBoundingClientRect().bottom<=document.querySelector('.footerbar').getBoundingClientRect().top+1),'fim do editor atrás da barra');
  await p.click('#pokemon-rows .edit >> nth=0');await ve(p,'pokemon');assert.equal(await p.inputValue('#nickname'),'Brasa');await p.click('#change-species');await p.fill('#species-search','char');await ve(p,'pokemon-busca');await p.click('.species-result >> nth=0');
  // Shiny responde ao teclado e ao toque, e a cor acompanha
  const cor=()=>p.evaluate(()=>getComputedStyle(document.getElementById('shiny')).backgroundColor),c0=await cor();await p.focus('#shiny');await p.keyboard.press('Space');assert(await p.isChecked('#shiny'));await p.waitForTimeout(200);assert.notEqual(await cor(),c0);
  await p.click('#commit-pokemon');assert(await p.evaluate(()=>!document.getElementById('pokemon-dialog').open));assert.match(await p.textContent('#pokemon-rows'),/Charmander/);assert(await p.evaluate(()=>document.getElementById('editor-state').classList.contains('dirty')));
  p.once('dialog',d=>d.accept());await p.click('#back-to-catalog');await p.waitForSelector('#catalog-screen:not([hidden])');assert(await p.isHidden('#back-to-catalog'));
  await p.click('#show-games');await p.click('button.tile >> nth=0');await ve(p,'novo');await p.click('#save-card');await ve(p,'novo-sem-nome');await p.click('#add-pokemon');await ve(p,'pokemon-novo');await p.click('#commit-pokemon');assert(await p.isVisible('#pokemon-error'));await ve(p,'pokemon-erro');
  await p.keyboard.press('Escape');await p.click('#cancel-editor');await fim(o);
  o=await abre(raiz,t,'V');p=o.p;await lista(p);await p.click('#show-mine');await ve(p,'conta-nova');await fim(o);
  o=await abre(raiz,t,'N',{cai:1});p=o.p;await p.waitForFunction(()=>document.querySelector('#catalog-status button'),null,{timeout:30000});await ve(p,'lista-sem-rede');await fim(o);
  assert.deepEqual(ruim,[]);console.log('OK telas '+n);}catch(e){falhas++;console.error('FALHOU telas '+n,e.message.slice(0,6000),ruim);}}
 // a arte que não pode mudar: mesmo desenho, letra, cor e medida nas duas cópias
 if(BASE&&(!process.env.SO||process.env.SO==='pc'||process.env.SO==='em-pe'))for(const n of process.env.SO?[process.env.SO]:['em-pe','pc']){try{const t=T[n],med={};for(const [q,pasta] of [['antes',BASE],['agora',raiz]]){
   let o=await abre(pasta,t,''),p=o.p;await p.waitForSelector('#google-login:not([disabled])');await p.waitForTimeout(900);
   const le=s=>p.evaluate(s=>{const r=s==='chap'?[...document.getElementById('chapters').shadowRoot.querySelectorAll('a.chap')]:[...document.querySelectorAll(s)],out=[];for(const x of r)for(const e of [x,...x.querySelectorAll('*')]){const c=getComputedStyle(e),o={};for(const k of c)if(!k.startsWith('--')&&!/^(transform$|perspective-origin|transform-origin|animation|transition|cursor|-webkit-tap|touch-action|user-select|-webkit-user)/.test(k))o[k]=c.getPropertyValue(k);out.push([e.tagName+'.'+(e.getAttribute('class')||''),o]);}return out;},s);
   const M=med[q]={abertura:await le('#login-screen .login-logo,#login-screen .google,#login-screen .title-field>img,#login-screen .title-light,#login-screen .title-shade'),lugar:await p.evaluate(()=>['.login-logo','.google'].map(s=>{const r=document.querySelector('#login-screen '+s).getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round);})),cards:{}};await o.ctx.close();
   o=await abre(pasta,t,'D');p=o.p;await p.waitForSelector('a.chap[data-legacy-id]');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(600);M.chap=await le('chap');
   await p.click('#show-games');for(let i=0;i<41;i++){await p.evaluate(i=>document.querySelectorAll('button.tile')[i].click(),i);await p.fill('#trainer-name','Teste');M.cards[i]=await le('#card-preview .legacy-card');p.once('dialog',d=>d.accept());await p.click('#cancel-editor');await p.waitForSelector('#catalog-screen:not([hidden])');}await o.ctx.close();}
  const dif=(a,c,nome)=>{assert.equal(c.length,a.length,nome+': peças');a.forEach(([e,x],i)=>{const d=Object.keys(x).filter(k=>x[k]!==c[i][1][k]);if(d.length)throw new Error(nome+' '+e+': '+d.slice(0,8).map(k=>k+' '+x[k]+' -> '+c[i][1][k]).join('; '));});};
  const A=med.antes,C=med.agora;dif(A.chap,C.chap,'17 cards');assert(A.chap.length>100);for(let i=0;i<41;i++)dif(A.cards[i],C.cards[i],'modelo '+i);assert.deepEqual(C.lugar,A.lugar,'placa e botão no mesmo lugar');dif(A.abertura,C.abertura,'abertura');console.log('OK arte igual '+n+': '+A.chap.length+' peças nos 17 cards, 41 modelos e a abertura');}catch(e){falhas++;console.error('FALHOU arte '+n,e.message.slice(0,3000));}}
 await b.close();process.exit(falhas?1:0);})().catch(e=>{console.error(e);process.exit(1);});
