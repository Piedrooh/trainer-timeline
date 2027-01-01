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
    if(nuvem&&B.modo==='fora')return r.abort();const perde=B.modo==='sem-resposta'&&q.method()==='POST';if(nuvem&&B.modo==='negado')return r.fulfill({status:403,headers:cors,json:{}});if(nuvem&&B.espera)await new Promise(f=>setTimeout(f,B.espera));
    if(q.method()==='POST'){const w=q.postDataJSON().writes[0],k=w.update.name.split('/documents')[1],o=B.docs.get(k),c=w.currentDocument;assert.equal(k,'/ranchSaves/'+token,'gravou fora da própria conta');
     if(c.exists===false&&o)return r.fulfill({status:409,headers:cors,json:{}});if(c.updateTime&&(!o||o.updateTime!==c.updateTime))return r.fulfill({status:400,headers:cors,json:{}});
     B.puts++;const ut='2026-12-31T00:00:0'+(++B.n)+'Z';B.docs.set(k,{...w.update,updateTime:ut});if(perde)return r.abort();return r.fulfill({headers:cors,json:{writeResults:[{updateTime:ut}]}});}
    if(p.startsWith('/ranchSaves/')){assert.equal(p,'/ranchSaves/'+token,'leu outra conta');const o=B.docs.get(p);return o?r.fulfill({headers:cors,json:o}):r.fulfill({status:404,headers:cors,json:{}});}
    return r.fulfill({headers:cors,json:{documents:[]}});}
   if(u.origin!==origin)return r.abort();let f=path.join(dir,decodeURIComponent(u.pathname));if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   if(f.endsWith('beta-data.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace(/new Set\(\['[0-9a-f]{64}'\]\)/,"new Set(['"+sum+"'])")});
   return r.fulfill({path:f});});
  const p=await ctx.newPage();
  if(opt.dica)await ctx.addInitScript(()=>{try{localStorage.setItem('pokeranch-vinculada','1');}catch(e){}});
  await ctx.addInitScript(w=>{const at=w.uid?{uid:w.uid,email:w.email,emailVerified:true,displayName:'X',getIdToken:async()=>'t-'+w.uid}:null;window.TTFB={init(){},quem(cb){setTimeout(()=>cb(at),0);},pronto:async()=>at,entrar:async()=>{},sair:async()=>{}};},who);
  const prepara=p=>{p.on('pageerror',e=>erros.push(e.message));p.erros=erros;
  p.abre=async()=>{await p.goto('about:blank');await p.goto(origin+'/rancho.html?'+(opt.beta?'beta=1&':'')+T+'#jardim');await p.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()&&ranchoV3Teste.persistence().fresh,undefined,{timeout:40000});if(opt.pronto)await p.waitForFunction(()=>ranchoV3Teste.nuvem().estado,undefined,{timeout:40000});};
  p.brinca=(id,n)=>p.evaluate(([i,n])=>{let a;while(n--)a=ranchoV3Teste.brinca(i);return a;},[id,n]);
  // duas vezes: a primeira pode só esperar uma rodada que já estava andando
  p.sobe=le=>p.evaluate(l=>ranchoV3Teste.sincroniza(l).then(()=>ranchoV3Teste.sincroniza(l)).then(()=>ranchoV3Teste.nuvem()),le);
  p.de=id=>p.evaluate(i=>{const r=ranchoV3Teste.snapshot().residents[i];return r&&[r.plays,Math.round(r.affinity)];},id);
  p.fim=()=>ctx.close();p.outra=async()=>prepara(await ctx.newPage());return p;};
  return prepara(p);}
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
 await cena('conta nova no beta salva na conta dela; visita no rancho do dono, só no aparelho',async B=>{
  const n=await aparelho(B,V,{beta:true});await n.goto(origin+'/rancho.html?beta=1&'+T+'#jardim');await n.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:beta:V',undefined,{timeout:40000});await n.evaluate(()=>0);const e=await n.sobe();assert.equal(e.chave,'pokeranch-v3:beta:V');assert.deepEqual(n.erros,[]);
  // o treinador escolhido vai junto
  await n.evaluate(()=>localStorage.setItem('reserva-eu:beta:V','solana'));await n.sobe(false);const m=await aparelho(B,V,{beta:true});await m.abre();assert.equal(await m.evaluate(()=>localStorage.getItem('reserva-eu:beta:V')),'solana');await m.fim();await n.fim();
  B.docs.clear();B.puts=0;for(const w of [{}]){const p=await aparelho(B,w);await p.abre();await p.brinca('umbreon',2);const q=await p.sobe();assert.equal(q.chave,null);assert.equal(B.puts,0);assert.deepEqual(p.erros,[]);await p.fim();}
  // outra conta conectada não fica no rancho do dono: vai para o dela (tests/beta/contas-browser.cjs)
  const o=await aparelho(B,V);await o.goto(origin+'/rancho.html?'+T);await o.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()==='pokeranch-v3:beta:V',undefined,{timeout:40000});assert.match(o.url(),/beta=1/);await o.fim();});
 await cena('os dois abertos ao mesmo tempo: somam sem reabrir o mapa nem fechar o Diário',async B=>{const cel=await aparelho(B,D,{pronto:1}),pc=await aparelho(B,D,{pronto:1});await cel.abre();await pc.abre();await pc.sobe();await cel.sobe();
  await pc.locator('.diario-btn').click();const el=await pc.locator('.mapa-box button').first().elementHandle(),u=(await pc.de('umbreon'))[0],t=(await pc.de('togekiss'))[0];
  for(let i=1;i<=3;i++){await cel.brinca('umbreon',2);await pc.brinca('togekiss',1);await cel.sobe(false);await pc.sobe(false);await cel.sobe(false);assert.deepEqual([(await pc.de('umbreon'))[0],(await pc.de('togekiss'))[0]],[u+2*i,t+i]);}
  assert(await el.evaluate(x=>x.isConnected),'o mapa reabriu');assert(await pc.locator('.rancho-diario').isVisible(),'o Diário fechou');await cel.sobe();assert.deepEqual([(await cel.de('umbreon'))[0],(await cel.de('togekiss'))[0]],[u+6,t+3]);
  // o treino de ação do Dojo também vai: laço, vitória, amizade e Diário
  const laco=await cel.evaluate(()=>ranchoV3Teste.treina('ampharos','umbreon'));await cel.sobe(false);await pc.sobe('junta');
  const no=await pc.evaluate(()=>{const s=ranchoV3Teste.snapshot(),b=Object.values(s.bonds).find(b=>[b.a,b.b].sort().join()==='ampharos,umbreon');return [b.value,s.residents.ampharos.wins,s.dojo.length];});assert.equal(no[0],laco);assert(no[1]>=1);assert(no[2]>=1);assert(await pc.evaluate(()=>{const d=JSON.parse(localStorage.getItem('pokeranch-diario-v2:pokeranch-v3:D'));return d.events.some(e=>e[0]==='dojo'&&e[1].map(i=>d.ids[i][0]).sort().join()==='ampharos,umbreon');}),'a lembrança do treino não chegou');
  await pc.waitForFunction(()=>/venceu uma batalha contra/.test(document.querySelector('.rancho-diario').innerText),undefined,{timeout:8000});assert.deepEqual([...cel.erros,...pc.erros],[]);await cel.fim();await pc.fim();});
 await cena('PC parado e aberto: abrir o Diário mostra o que o celular acabou de fazer',async B=>{const pc=await aparelho(B,D,{pronto:1}),cel=await aparelho(B,D,{pronto:1});await pc.abre();await pc.sobe();await cel.abre();await cel.evaluate(()=>ranchoV3Teste.treina('ampharos','umbreon'));await cel.sobe(false);
  await pc.locator('.diario-btn').click();await pc.waitForFunction(()=>/venceu uma batalha contra/.test(document.querySelector('.rancho-diario').innerText)&&/Salvo na sua conta às/.test(document.querySelector('.rancho-diario').innerText),undefined,{timeout:8000});assert.deepEqual([...pc.erros,...cel.erros],[]);await pc.fim();await cel.fim();});
 await cena('duas janelas do mesmo navegador não apagam uma à outra',async B=>{const a=await aparelho(B,D,{pronto:1});await a.abre();const b=await a.outra();await b.abre();await a.brinca('umbreon',3);await a.sobe(false);await b.brinca('togekiss',2);await b.sobe(false);await b.waitForTimeout(800);await a.sobe(false);await a.waitForTimeout(800);
  const n=await aparelho(B,D,{pronto:1});await n.abre();assert.deepEqual([(await n.de('umbreon'))[0],(await n.de('togekiss'))[0]],[3,2]);assert.deepEqual([...a.erros,...n.erros],[]);await a.fim();await n.fim();});
 await cena('gravou, mas a resposta se perdeu: nada some nem dobra',async B=>{const a=await aparelho(B,D,{pronto:1});await a.abre();await a.sobe();B.modo='sem-resposta';await a.brinca('umbreon',3);assert.equal((await a.sobe(false)).estado,'local');B.modo='';await a.brinca('umbreon',1);assert.equal((await a.sobe(false)).estado,'ok');assert.equal((await a.de('umbreon'))[0],4);assert.deepEqual(a.erros,[]);await a.fim();});
 await cena('save deste aparelho estragado: vale o da conta, e o rancho em branco nunca sobe',async B=>{const a=await aparelho(B,D,{pronto:1});await a.abre();await a.brinca('umbreon',5);await a.sobe();
  await a.goto(origin+'/robots-vazio').catch(()=>{});const b=await a.outra();await b.addInitScript(()=>{try{if(!sessionStorage.feito){sessionStorage.feito=1;localStorage.setItem('pokeranch-v3:D','{estragado');localStorage.removeItem('pokeranch-v3:D:last-good');localStorage.removeItem('pokeranch-v3:D:daily');localStorage.setItem('pokeranch-vinculada','1');}}catch(e){}});await b.abre();assert.equal((await b.de('umbreon'))[0],5);await b.sobe();
  const n=await aparelho(B,D,{pronto:1});await n.abre();assert.equal((await n.de('umbreon'))[0],5);assert.deepEqual([...b.erros,...n.erros],[]);await a.fim();await n.fim();});
 await cena('save deste aparelho de versão mais nova: ninguém passa por cima, nem ele sobe',async B=>{const a=await aparelho(B,D,{pronto:1});await a.abre();await a.brinca('umbreon',2);await a.sobe();const n0=B.puts,novo='{"version":4,"residents":{"x":{"xp":9}}}';
  const b=await aparelho(B,D);await b.addInitScript(v=>{try{localStorage.setItem('pokeranch-v3:D',v);localStorage.setItem('pokeranch-vinculada','1');}catch(e){}},novo);await b.abre();const e=await b.sobe();assert.equal(e.parada,true);assert.equal(await b.evaluate(()=>localStorage.getItem('pokeranch-v3:D')),novo);assert.equal(B.puts,n0);await a.fim();await b.fim();});
 await cena('backup importado vale para a conta, também no aparelho que ficou aberto; janela velha não apaga nada',async B=>{const a=await aparelho(B,D,{pronto:1});await a.abre();await a.brinca('umbreon',2);await a.sobe();const n2=(await a.de('umbreon'))[0];
  await a.locator('.diario-btn').click();const [d]=await Promise.all([a.waitForEvent('download'),a.locator('.diario-backup').getByRole('button',{name:'Exportar'}).click()]),texto=fs.readFileSync(await d.path());await a.locator('.rancho-diario .diario-x').click();
  // outra janela aberta antes, que fecha depois de a conta já ter mais
  const velha=await a.outra();await velha.abre();await a.brinca('umbreon',4);await a.sobe();await velha.close();await a.abre();assert.equal((await a.de('umbreon'))[0],n2+4);
  const pc=await aparelho(B,D,{pronto:1});await pc.abre();assert.equal((await pc.de('umbreon'))[0],n2+4);
  await a.locator('.diario-btn').click();await a.locator('.rancho-diario input[type=file]').setInputFiles({name:'b.json',mimeType:'application/json',buffer:texto});await a.getByText(/no lugar do rancho da sua conta, em todos os aparelhos/).waitFor();if(foto)await a.screenshot({path:foto+'/backup-conta.jpg',type:'jpeg',quality:75});
  await Promise.all([a.waitForEvent('load'),a.getByRole('button',{name:'Trocar rancho'}).click()]);await a.waitForFunction(()=>window.ranchoV3Teste&&ranchoV3Teste.scope()&&ranchoV3Teste.nuvem().estado==='ok',undefined,{timeout:40000});assert.equal((await a.de('umbreon'))[0],n2);
  await pc.brinca('umbreon',1);/* o que o aparelho aberto fez nesse meio tempo não traz o rancho antigo de volta */await pc.sobe(true);assert.equal((await pc.de('umbreon'))[0],n2);await a.sobe(true);assert.equal((await a.de('umbreon'))[0],n2);assert.deepEqual([...a.erros,...velha.erros,...pc.erros],[]);await a.fim();await pc.fim();});
 await browser.close();process.exitCode=falhas?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
