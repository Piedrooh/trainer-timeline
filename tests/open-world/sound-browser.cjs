// O som de ambiente toca de verdade: mede o volume que sai do áudio do navegador ao trocar de área, ao voltar e depois de a aba ficar escondida. Só dados sintéticos, sem rede.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||chromium.executablePath(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});try{
 const ctx=await b.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await ctx.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));
 await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(stage,u.pathname);if(u.hostname==='firestore.googleapis.com')return r.fulfill({json:{documents:[]},headers:{'access-control-allow-origin':'*'}});if(u.hostname==='test.local'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.abort();});
 await p.addInitScript(()=>{window.TTFB={init(){},quem(cb){cb({uid:'A'});}};window.medidores=[];const liga=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(d,...a){const c=this.context;if(d===c.destination){if(!c.medidor){c.medidor=c.createAnalyser();c.medidor.fftSize=16384;liga.call(c.medidor,c.destination);window.medidores.push(c.medidor);}d=c.medidor;}return liga.call(this,d,...a);};
  let oculta=false;Object.defineProperty(document,'hidden',{get:()=>oculta});Object.defineProperty(document,'visibilityState',{get:()=>oculta?'hidden':'visible'});window.esconde=v=>{oculta=v;document.dispatchEvent(new Event('visibilitychange'));};});
 await p.goto('https://test.local/rancho.html?hora=10&clima=limpo&rancho-teste#campo');await p.waitForFunction(()=>ranchoV3Teste.scope()==='pokeranch-v3:A');
 // mediana de dez janelas: passos e gritos soltos não contam, só um som contínuo passa
 const volume=async()=>{const v=[];for(let i=0;i<10;i++){v.push(await p.evaluate(()=>window.medidores.reduce((s,m)=>{const d=new Float32Array(m.fftSize);m.getFloatTimeDomainData(d);return s+Math.sqrt(d.reduce((a,x)=>a+x*x,0)/d.length);},0)));await p.waitForTimeout(120);}return v.sort((a,b)=>a-b)[5];},log=[];
 const ouve=async nome=>{let v=0;for(let i=0;i<8&&v<1e-4;i++){await p.waitForTimeout(500);v=await volume();}log.push(nome+' '+v.toFixed(4));assert(v>1e-4,nome+' sem som: '+log.join(', '));};
 const vai=a=>p.locator('[data-ir='+a+']').first().evaluate(x=>x.click());
 assert.equal(await p.evaluate(()=>window.medidores.length),0,'mudo até alguém ligar');await p.locator('.reserva .som').click();
 await ouve('campo');for(const a of ['vulcao','montanha','vulcao','campo']){await vai(a);await p.waitForTimeout(2200);await ouve(a);}
 await p.evaluate(()=>esconde(true));await p.waitForTimeout(1500);await p.evaluate(()=>esconde(false));await ouve('campo, de volta à aba');
 await p.locator('.reserva .som').click();await p.waitForTimeout(2500);assert(await volume()<1e-4,'desligado fica mudo');await p.locator('.reserva .som').click();await ouve('campo, ligado de novo');
 assert.deepEqual(erros,[]);console.log('OK: '+log.join(', ')+'.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
