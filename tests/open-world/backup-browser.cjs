// Backup do rancho no painel do Diário: exporta num perfil, importa num perfil limpo. Só dados sintéticos, sem rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 const erros=[],abre=async(conta,mapa,hora)=>{const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true}),p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
  await p.addInitScript(c=>{window.TTFB={init(){},quem(cb){cb({uid:c});}};},conta);await p.clock.install({time:new Date('2026-12-31T'+hora+'Z')});await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste#'+mapa);await p.waitForFunction(c=>ranchoV3Teste.scope()==='pokeranch-v3:'+c,conta);return p;};
 const painel=async p=>{await p.locator('.diario-btn').click();await p.clock.runFor(300);return p.locator('.diario-backup');};
 const A=await abre('A','campo','13:00:00');await A.clock.runFor(20000);const ra=await painel(A);if(process.env.FOTO)await A.screenshot({path:process.env.FOTO+'/backup-rodape.png'});
 const [d]=await Promise.all([A.waitForEvent('download'),ra.getByRole('button',{name:'Exportar'}).click()]);assert.match(d.suggestedFilename(),/^pokeranch-backup-\d{4}-\d\d-\d\d\.json$/);const texto=fs.readFileSync(await d.path(),'utf8'),v=JSON.parse(texto);
 // o segundo aparelho abre depois: o jogo corta horários no futuro, e um relógio atrasado mudaria o "último encontro"
 const B=await abre('B','lago','13:05:00'),rb=await painel(B),manda=async t=>{await B.locator('.rancho-diario input[type=file]').setInputFiles({name:'b.json',mimeType:'application/json',buffer:Buffer.from(t)});},guardado=()=>B.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 const antes=await guardado();for(const [t,msg] of [['{"a":1}',/não é um backup/],[JSON.stringify({...v,version:9}),/versão mais nova/]]){await manda(t);await rb.getByText(msg).waitFor();assert.equal(await guardado(),antes);}
 await manda(texto);await rb.getByRole('button',{name:'Trocar rancho'}).waitFor();if(process.env.FOTO)await B.screenshot({path:process.env.FOTO+'/backup-confirma.png'});
 await Promise.all([B.waitForEvent('load'),rb.getByRole('button',{name:'Trocar rancho'}).click()]);await B.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:B');
 // o relógio anda enquanto a página abre; fora os medidores que mudam com o tempo, tudo tem de sair igual
 const fixo=s=>Object.fromEntries(Object.entries(s.residents).map(([k,r])=>[k,[r.home,r.xp,r.wins,r.losses,r.affinity,r.plays]]));
 const s=await B.evaluate(()=>ranchoV3Teste.snapshot());assert.deepEqual(fixo(s),fixo(v.partes['pokeranch-v3']));assert.deepEqual(s.bonds,v.partes['pokeranch-v3'].bonds);assert(await B.evaluate(()=>!!localStorage.getItem('pokeranch-v3:B:recovery:0')),'o rancho que estava aqui ficou guardado');
 assert.deepEqual(erros,[]);console.log('OK: exporta, recusa arquivo ruim e do futuro sem mudar nada, importa em outro perfil e guarda o anterior.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
