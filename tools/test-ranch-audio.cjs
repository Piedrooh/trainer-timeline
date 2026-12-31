/* Memória, emenda e pausa do som do rancho, com um AudioContext instrumentado: só os trechos que tocam ficam abertos, um entra no ponto em que o outro sai e download que falha tenta de novo até tocar. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=process.env.TT?fs.readFileSync(process.env.TT,'utf8'):fs.readFileSync(path.join(__dirname,'tt.js'),'utf8'),corta=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>0&&j>i,'trecho não encontrado: '+a);return src.slice(i,j);};
const TAXA=48000,Z=JSON.parse(src.match(/var TRECHOS=(\{.*?\});/)[1]),Q=1152/44100,tam=(n,i)=>(Math.floor(Z[n][1]*(i+1)/Z[n][2])-Math.floor(Z[n][1]*i/Z[n][2]))*1.28;
const baixou={},tocou=[],ouve={};let agora=0,timers=[],id=0,acs=[];
const param=()=>({value:0,setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},cancelScheduledValues(){}});
const no=()=>({gain:param(),pan:param(),connect(){},disconnect(){}});
class AudioContext{constructor(){this.state='running';this.destination={};this.fontes=new Set();acs.push(this);}get currentTime(){return agora/1000;}suspend(){this.state='suspended';return Promise.resolve();}resume(){this.state='running';return Promise.resolve();}
 createGain(){return no();}createStereoPanner(){return no();}createBiquadFilter(){return no();}createBufferSource(){const F=this.fontes,no={buffer:null,playbackRate:param(),connect(){},disconnect(){},start(t,o){F.add(this);tocou.push({nome:this.buffer.nome,t,o,fim:1e9,no:this});this.reg=tocou[tocou.length-1];},stop(t){this.reg.fim=t===undefined?agora/1000:t;}};return no;}
 decodeAudioData(b,ok){const m=b.nome.match(/^(.*)-[0-9a-f]{6}-(\d+)$/),d=m?tam(m[1],+m[2])+8*Q:20.1;ok({nome:b.nome,duration:d,bytes:d*TAXA*4});}}
const doc={hidden:false,addEventListener(e,f){(ouve[e]=ouve[e]||[]).push(f);}};
const ctx=vm.createContext({console,Math,JSON,Object,Promise,Number,Infinity,AudioContext,document:doc,localStorage:{getItem:()=>'1'},DESC:false,D:{w:704,h:416,somv:'t'},DOJO_MANUAL:null,EXPL:null,CEU:{dormir:true,tipo:null},ATUAL:null,agua:[],T:16,EU:{x:8,y:8},vx0:0,vy0:0,vw:320,vh:240,performance:{now:()=>agora},setTimeout(f,ms){timers.push({id:++id,t:agora+(ms||0),f});return id;},clearTimeout(i){timers=timers.filter(x=>x.id!==i);},
 fetch:u=>{const nome=u.match(/([a-z0-9-]+)\.mp3/)[1];baixou[nome]=(baixou[nome]||0)+1;return Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve({nome})});}});
ctx.window=ctx;vm.runInContext(corta("  var SOMERRO='',SOM=false;try{SOM=","  /* Passos ambientais")+corta('  var waterAudio=(function(){',"  document.addEventListener('visibilitychange',function(){if(document.hidden)waterAudio.reset();});")+corta('  var AMB={centro:','  /* bandos de pássaros'),ctx);
const micro=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const passa=async ms=>{const fim=agora+ms;while(agora<fim){agora+=100;for(const x of timers.filter(x=>x.t<=agora)){timers.splice(timers.indexOf(x),1);x.f();}for(const F of acs.map(a=>a.fontes))for(const f of [...F])if(f.reg.fim<=agora/1000){F.delete(f);if(f.onended)f.onended();}if(!doc.hidden)ctx.waterAudio.update(agora);await micro();}};
const memoria=async()=>{const l=await Promise.all(Object.values(ctx.BUF)),v=new Set(l);for(const n of Object.keys(ctx.TOCA)){ctx.TOCA[n].s.forEach(x=>v.add(x[0].buffer));(ctx.TOCA[n].c||[]).forEach(b=>v.add(b));}acs.forEach(a=>a.fontes.forEach(f=>v.add(f.buffer)));return {nomes:[...new Set([...v].map(b=>b.nome.replace(/-[0-9a-f]{6}-\d+$/,'')))].sort(),mb:[...v].reduce((a,b)=>a+b.bytes,0)/1048576};};
const AGUA={lago:1,campo:1,jardim:1,escura:1,vale:1};let pico=0;
const vai=async a=>{ctx.ATUAL=a;ctx.agua=AGUA[a]?[[0,0]]:[];ctx.ambiente();await passa(8000);const m=await memoria(),quer=Object.keys(ctx.TOCA).concat(AGUA[a]?['rio-espacial-v1']:[]).sort();assert.deepEqual(m.nomes,quer,'só o som de '+a+' na memória');pico=Math.max(pico,m.mb);return m;};
(async()=>{
  for(const a of ['campo','lago','vale','montanha','neve','vulcao','usina'])await vai(a);
  // 12 minutos numa noite de chuva na Floresta: sem buraco, sem salto na gravação e sem encher a memória
  ctx.CEU.tipo='chuva';ctx.ATUAL='floresta';ctx.agua=[];ctx.ambiente();const de=tocou.length;for(let k=0;k<36;k++){await passa(20000);pico=Math.max(pico,(await memoria()).mb);}
  const por={};tocou.slice(de).forEach(x=>{const m=x.nome.match(/^(.*)-[0-9a-f]{6}-(\d+)$/);if(m)(por[m[1]]=por[m[1]]||[]).push({...x,i:+m[2]});});assert.deepEqual(Object.keys(por).sort(),['chuva','grilos','vento-arvores']);
  for(const n in por){const l=por[n];assert(l.length>50,n);for(let k=1;k<l.length;k++){const a=l[k-1],b=l[k],N=Z[n][2];assert.equal(b.i,(a.i+1)%N);
    assert(Math.abs(b.o-4*Q)<1e-9);assert(Math.abs((a.o+b.t-a.t)-(4*Q+tam(n,a.i)))<1e-6,n+': os dois estão no mesmo ponto da gravação');assert(a.fim>b.t+Q);assert(a.o+a.fim-a.t<=tam(n,a.i)+8*Q);}}
  assert(pico<20,'pico de memória '+pico);ctx.CEU.tipo=null;
  // sair antes de o arquivo chegar não deixa nada para trás
  ctx.ATUAL='vulcao';ctx.agua=[];ctx.ambiente();ctx.ATUAL='celeiro';ctx.ambiente();await passa(8000);assert.deepEqual((await memoria()).nomes,['grilos']);
  // aba escondida ou coberta por outra janela: o som continua (31/12: ficou mudo no navegador do Bruno)
  await vai('campo');const ac=acs[0];doc.hidden=true;(ouve.visibilitychange||[]).forEach(f=>f());await micro();assert.equal(ac.state,'running');doc.hidden=false;
  // som desligado: tudo sai; ligado de novo, volta
  ctx.SOM=false;ctx.ambiente();await passa(8000);assert.equal((await memoria()).nomes.length,0);
  ctx.SOM=true;ctx.ambiente();await passa(3000);assert(ctx.TOCA['vento-arvores'].s.length);assert.equal(acs.length,1);
  // um trecho que falha uma vez, uma rede que trava e uma rede em que os trechos nunca chegam: nos três o som toca sozinho
  ctx.agua=[];const fetchBom=ctx.fetch,outro=async(f,ms)=>{ctx.ATUAL='celeiro';ctx.CEU.dormir=false;ctx.ambiente();await passa(4000);ctx.fetch=f;ctx.ATUAL='dojo';ctx.ambiente();await passa(ms);ctx.fetch=fetchBom;return ctx.TOCA['vento-arvores'];};
  let n=0,o=await outro(u=>++n===1?Promise.reject(new TypeError('rede')):fetchBom(u),4000);assert(o.s.length&&!o.int,'tentou de novo');
  n=0;o=await outro(u=>++n===1?new Promise(()=>{}):fetchBom(u),19000);assert(o.s.length&&!o.int,'a rede travou e ele tentou de novo');
  o=await outro(u=>/trechos/.test(u)?Promise.resolve({ok:false}):fetchBom(u),8000);assert(o.s.length&&o.int,'tocou a gravação inteira');
  ctx.ATUAL='celeiro';ctx.ambiente();await passa(4000);assert.equal((await memoria()).nomes.length,0,'a gravação inteira também é solta');
  console.log('OK: emendas no ponto certo em 12 min, só os trechos que tocam abertos (pico de '+pico.toFixed(1)+' MB), toca com a aba escondida, som desligado libera tudo, download que falha tenta de novo.');
})().catch(e=>{console.error(e);process.exitCode=1});
