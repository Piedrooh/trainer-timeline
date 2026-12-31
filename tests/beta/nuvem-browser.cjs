// Progresso na conta (Bruno, 31/12): dois aparelhos com o mesmo login. Firestore de mentira na memória, com a regra de updateTime; nada sai para a rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const dir=path.resolve(__dirname,'../..'),origin='https://test.local',foto=process.env.FOTO,sum=createHash('sha256').update('dono@example.com').digest('hex');
const T='hora=9&clima=limpo&rancho-teste',cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});let falhas=0;
 function banco(){return {docs:new Map(),n:0,puts:0,modo:'',espera:0};}
 async function aparelho(B,who,opt={}){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),erros=[];
  await ctx.route('**/*',async r=>{const q=r.request(),u=new URL(q.url());
   if(u.hostname==='firestore.googleapis.com'){if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    const p=decodeURIComponent(u.pathname).split('/documents')[1]||'',token=(q.headers().authorization||'').replace(/^Bearer t-/,'');
    const nuvem=p.startsWith('/ranchSaves/')||p.startsWith(':commit')||p.startsWith('/:commit');
    if(nuvem&&B.modo==='fora')return r.abort();if(nuvem&&B.modo==='negado')return r.fulfill({status:403,headers:cors,json:{}});if(nuvem&&B.espera)await new Promise(f=>setTimeout(f,B.espera));
    if(q.method()==='POST'){const w=q.postDataJSON().writes[0],k=w.update.name.split('/documents')[1],o=B.docs.get(k),c=w.currentDocument;assert.equal(k,'/ranchSaves/'+token,'gravou fora da própria conta');
     if(c.exists===false&&o)return r.fulfill({status:409,headers:cors,json:{}});if(c.updateTime&&(!o||o.updateTime!==c.updateTime))return r.fulfill({status:400,headers:cors,json:{}});
     B.puts++;const ut='2026-12-31T00:00:0'+(++B.n)+'Z';B.docs.set(k,{...w.update,updateTime:ut});return r.fulfill({headers:cors,json:{writeResults:[{updateTime:ut}]}});}
    if(p.startsWith('/ranchSaves/')){assert.equal(p,'/ranchSaves/'+token,'leu outra conta');const o=B.docs.get(p);return o?r.fulfill({headers:cors,json:o}):r.fulfill({status:404,headers:cors,json:{}});}
    return r.fulfill({headers:cors,json:{documents:[]}});}
   if(u.origin!==origin)return r.abort();let f=path.join(dir,decodeURIComponent(u.pathname));if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   if(f.endsWith('beta-data.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace(/new Set\(\['[0-9a-f]{64}'\]\)/,"new Set(['"+sum+"'])")});
   return r.fulfill({path:f});});
  const p=await ctx.newPage();p.on('pageerror',e=>erros.push(e.message));p.erros=erros;
  if(opt.dica)await p.addInitScript(()=>{try{localStorage.setItem('pokeranch-vinculada','1');}catch(e){}});
  await p.addInitScript(w=>{const at=w.uid?{uid:w.uid,email:w.email,emailVerified:true,displayName:'X',getIdToken:async()=>'t-'+w.uid}:null;window.TTFB={init(){},quem(cb){setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{},sair:async()=>{}};},who);
  p.abre=async()=>{await p.goto('about:blank');await p.goto(origin+'/rancho.html?'+(opt.beta?'beta=1&':'')+T+'#jardim');await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()&&ranchoV3Teste.persistence().fresh,undefined,{timeout:40000});if(opt.pronto)await p.waitForFunction(()=>ranchoV3Teste.nuvem().estado,undefined,{timeout:40000});};
  p.brinca=(id,n)=>p.evaluate(([i,n])=>{let a;while(n--)a=ranchoV3Teste.brinca(i);return a;},[id,n]);
  // duas vezes: a primeira pode só esperar uma rodada que já estava andando
  p.sobe=le=>p.evaluate(l=>ranchoV3Teste.sincroniza(l).then(()=>ranchoV3Teste.sincroniza(l)).then(()=>ranchoV3Teste.nuvem()),le);
  p.de=id=>p.evaluate(i=>{const r=ranchoV3Teste.snapshot().residents[i];return r&&[r.plays,Math.round(r.affinity)];},id);
  p.fim=()=>ctx.close();return p;}
 async function cena(nome,fn){const B=banco();try{await fn(B);console.log('OK '+nome);}catch(e){falhas++;console.error('FALHOU '+nome,e);}}
 const D={uid:'D',email:'dono@example.com'},V={uid:'V',email:'outra@example.com'};
 await cena('celular joga, computador abre igual; os dois jogam sem se ver e nada some',async B=>{
  const cel=await aparelho(B,D,{pronto:1}),pc=await aparelho(B,D,{dica:1});await cel.abre();await cel.brinca('umbreon',3);let e=await cel.sobe();assert.equal(e.estado,'ok');assert.equal(e.chave,'pokeranch-v3:D');const u=await cel.de('umbreon');assert(u[0]>=3);
  await cel.locator('.diario-btn').click();await cel.getByText(/Salvo na sua conta às \d\d:\d\d/).waitFor();if(foto)await cel.screenshot({path:foto+'/diario-conta.jpg',type:'jpeg',quality:75});await cel.locator('.rancho-diario .diario-x').click();
  await pc.abre();assert.deepEqual(await pc.de('umbreon'),u,'o computador recebe a amizade do celular');
  // cada um joga sem ver o outro
  await pc.brinca('togekiss',4);await cel.brinca('umbreon',2);await pc.sobe(false);await cel.sobe(false);
  assert.equal((await cel.de('togekiss'))[0],4,'juntou no meio do jogo');assert.equal((await cel.de('umbreon'))[0],u[0]+2);
  e=await pc.sobe();assert.equal(e.estado,'ok');assert.deepEqual([(await pc.de('togekiss'))[0],(await pc.de('umbreon'))[0]],[4,u[0]+2]);
  assert.equal(await pc.evaluate(()=>ranchoV3Teste.scope()),'pokeranch-v3:D');
  // nada mudou: nenhuma gravação a mais
  const n=B.puts;await pc.sobe(false);await pc.sobe(true);assert(B.puts-n<=1,'gravou à toa: '+(B.puts-n));
  // aparelho limpo depois
  const novo=await aparelho(B,D,{pronto:1});await novo.abre();assert.equal((await novo.de('togekiss'))[0],4);assert.deepEqual([...cel.erros,...pc.erros,...novo.erros],[]);await cel.fim();await pc.fim();await novo.fim();});
 await cena('quem já tinha save no aparelho não perde nada ao ligar a conta',async B=>{
  const a=await aparelho(B,D,{pronto:1}),b=await aparelho(B,D,{pronto:1});B.modo='fora';await a.abre();await a.brinca('umbreon',5);await b.abre();await b.brinca('ampharos',6);let e=await a.sobe();assert.equal(e.texto,'Salvo só neste aparelho por enquanto');await b.sobe();assert.equal(B.puts,0);
  B.modo='';await a.abre();assert.equal((await a.de('umbreon'))[0],5);await b.abre();assert.deepEqual([(await b.de('umbreon'))[0],(await b.de('ampharos'))[0]],[5,6]);await a.sobe();assert.equal((await a.de('ampharos'))[0],6);assert.deepEqual([...a.erros,...b.erros],[]);await a.fim();await b.fim();});
 await cena('sem a regra publicada, o rancho segue no aparelho',async B=>{B.modo='negado';const p=await aparelho(B,D);await p.abre();await p.brinca('umbreon',2);const e=await p.sobe();assert.equal(e.parada,true);await p.abre();assert.equal((await p.de('umbreon'))[0],2);assert.deepEqual(p.erros,[]);await p.fim();});
 await cena('conta lenta: abre com o do aparelho e junta quando chega',async B=>{const a=await aparelho(B,D,{pronto:1});await a.abre();await a.brinca('umbreon',3);await a.sobe();assert(B.puts>0);const b=await aparelho(B,D,{dica:1});B.espera=8000;await b.abre();assert.equal((await b.de('umbreon')||[0])[0],0);await b.brinca('togekiss',1);
  await b.waitForFunction(()=>ranchoV3Teste.nuvem().estado==='ok',undefined,{timeout:40000});assert.deepEqual([(await b.de('umbreon'))[0],(await b.de('togekiss'))[0]],[3,1]);assert.deepEqual(b.erros,[]);await a.fim();await b.fim();});
 await cena('save de versão mais nova na conta não é tocado',async B=>{B.docs.set('/ranchSaves/D',{name:'x',updateTime:'z',fields:{version:{integerValue:'2'},data:{bytesValue:'AA=='}}});const p=await aparelho(B,D);await p.abre();await p.brinca('umbreon',1);const e=await p.sobe();assert.equal(e.estado,'futuro');assert.equal(B.puts,0);await p.fim();});
 await cena('conta nova no beta salva na conta dela; visita e outra conta no rancho do dono, só no aparelho',async B=>{
  const n=await aparelho(B,V,{beta:true});await n.goto(origin+'/rancho.html?beta=1&'+T+'#jardim');await n.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:beta:V',undefined,{timeout:40000});await n.evaluate(()=>0);const e=await n.sobe();assert.equal(e.chave,'pokeranch-v3:beta:V');assert.deepEqual(n.erros,[]);
  // o treinador escolhido vai junto
  await n.evaluate(()=>localStorage.setItem('reserva-eu:beta:V','solana'));await n.sobe(false);const m=await aparelho(B,V,{beta:true});await m.abre();assert.equal(await m.evaluate(()=>localStorage.getItem('reserva-eu:beta:V')),'solana');await m.fim();await n.fim();
  B.docs.clear();B.puts=0;for(const w of [V,{}]){const p=await aparelho(B,w);await p.abre();await p.brinca('umbreon',2);const q=await p.sobe();assert.equal(q.chave,null);assert.equal(B.puts,0);assert.deepEqual(p.erros,[]);await p.fim();}});
 await browser.close();process.exitCode=falhas?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
