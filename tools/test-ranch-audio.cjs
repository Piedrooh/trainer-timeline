/* Memória do som do rancho, com um AudioContext instrumentado: só o ambiente do mapa atual fica decodificado. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=process.env.TT?fs.readFileSync(process.env.TT,'utf8'):fs.readFileSync(path.join(__dirname,'tt.js'),'utf8'),corta=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>0&&j>i,'trecho não encontrado: '+a);return src.slice(i,j);};
const TAXA=48000,SEG={'chuva-forte':21.8,chuva:149.9,fogueira:125.4,gotas:51.8,grilos:172.6,'rio-espacial-v1':20.1,rio:113.5,sapos:78.7,sinos:83,trovao:68.6,'vento-arvores':57.6,'vento-forte':56,vento:73.5,zumbido:21.3};
const vivos=new Set(),baixou={},ouve={};let falha=null,agora=0,timers=[],id=0,acs=[];
const param=()=>({value:0,setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},cancelScheduledValues(){}});
const no=()=>({gain:param(),pan:param(),connect(){},disconnect(){}});
class AudioContext{constructor(){this.state='running';this.destination={};this.fontes=new Set();acs.push(this);}get currentTime(){return agora/1000;}suspend(){this.state='suspended';return Promise.resolve();}resume(){this.state='running';return Promise.resolve();}
 createGain(){return no();}createStereoPanner(){return no();}createBiquadFilter(){return no();}createBufferSource(){const F=this.fontes;return {buffer:null,playbackRate:param(),connect(){},disconnect(){},start(){F.add(this);},stop(){F.delete(this);}};}
 decodeAudioData(b,ok){ok({nome:b.nome,duration:SEG[b.nome],bytes:SEG[b.nome]*TAXA*4});}}
const doc={hidden:false,addEventListener(e,f){(ouve[e]=ouve[e]||[]).push(f);}};
const ctx=vm.createContext({console,Math,JSON,Object,Promise,Number,Infinity,AudioContext,document:doc,localStorage:{getItem:()=>'1'},DESC:false,D:{w:704,h:416,somv:'t'},DOJO_MANUAL:null,EXPL:null,CEU:{dormir:true,tipo:null},ATUAL:null,agua:[],T:16,EU:{x:8,y:8},vx0:0,vy0:0,vw:320,vh:240,performance:{now:()=>agora},setTimeout(f,ms){timers.push({id:++id,t:agora+(ms||0),f});return id;},clearTimeout(i){timers=timers.filter(x=>x.id!==i);},
 fetch:u=>{const nome=u.match(/([a-z0-9-]+)\.mp3/)[1];baixou[nome]=(baixou[nome]||0)+1;if(falha===nome){falha=null;return Promise.reject(new Error('rede'));}return Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve({nome})});}});
ctx.window=ctx;vm.runInContext(corta("  var SOMERRO='',SOM=false;try{SOM=","  /* Passos ambientais")+corta('  var waterAudio=(function(){',"  document.addEventListener('visibilitychange',function(){if(document.hidden)waterAudio.reset();});")+corta('  var AMB={centro:','  /* bandos de pássaros'),ctx);
const micro=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const passa=async ms=>{const fim=agora+ms;while(agora<fim){agora+=100;for(const x of timers.filter(x=>x.t<=agora)){timers.splice(timers.indexOf(x),1);x.f();}if(!doc.hidden)ctx.waterAudio.update(agora);await micro();}};
const memoria=async()=>{const l=await Promise.all(Object.values(ctx.BUF));return {nomes:l.map(b=>b.nome).sort(),mb:l.reduce((a,b)=>a+b.bytes,0)/1048576};};
const AGUA={lago:1,campo:1,jardim:1,escura:1,vale:1};let pico=0;
const vai=async a=>{ctx.ATUAL=a;ctx.agua=AGUA[a]?[[0,0]]:[];ctx.ambiente();await passa(8000);const m=await memoria(),quer=Object.keys(ctx.TOCA).concat(AGUA[a]?['rio-espacial-v1']:[]).sort();assert.deepEqual(m.nomes,quer,'só o som de '+a+' na memória');pico=Math.max(pico,m.mb);return m;};
(async()=>{
  for(const a of ['campo','lago','vale','montanha','neve','vulcao','usina'])await vai(a);
  const fim=await memoria();const so=await vai('campo');assert.equal(acs.length,1);
  // volta rápida: sair e voltar antes de o som antigo acabar não repete download nem perde o loop
  const antes=baixou['vento-arvores'];ctx.ATUAL='usina';ctx.agua=[];ctx.ambiente();await passa(300);ctx.ATUAL='campo';ctx.agua=[[0,0]];ctx.ambiente();await passa(8000);assert.equal(baixou['vento-arvores'],antes);assert(ctx.TOCA['vento-arvores'].s);
  // sair antes de o arquivo chegar também não deixa nada para trás
  ctx.ATUAL='vulcao';ctx.agua=[];ctx.ambiente();ctx.ATUAL='celeiro';ctx.ambiente();await passa(8000);assert.deepEqual((await memoria()).nomes,['grilos']);
  // aba escondida: o contexto de áudio não é pausado (a pausa saiu até se saber por que o som parou num navegador de mesa)
  await vai('campo');const ac=acs[0];doc.hidden=true;(ouve.visibilitychange||[]).forEach(f=>f());await micro();assert.equal(ac.state,'running');doc.hidden=false;(ouve.visibilitychange||[]).forEach(f=>f());await micro();assert.equal(ac.state,'running');assert(ctx.TOCA['vento-arvores'].s&&ac.fontes.has(ctx.TOCA['vento-arvores'].s),'o loop continua');
  // rede falha uma vez ao voltar a uma área que já saiu da memória: a passada seguinte tenta de novo e o som toca
  falha='fogueira';ctx.ATUAL='vulcao';ctx.agua=[];ctx.ambiente();await passa(500);assert(!ctx.TOCA.fogueira,'a falha não fica presa');ctx.ambiente();await passa(3000);assert(ctx.TOCA.fogueira.s&&ac.fontes.has(ctx.TOCA.fogueira.s));await vai('campo');
  // som desligado: tudo sai
  ctx.SOM=false;ctx.ambiente();await passa(8000);assert.equal((await memoria()).nomes.length,0);
  console.log('OK: depois de 7 áreas só o ambiente do mapa atual fica decodificado ('+fim.mb.toFixed(1)+' MB na última, pico de '+pico.toFixed(1)+' MB num mapa só), volta rápida sem baixar de novo, som que falha volta na passada seguinte, som desligado libera tudo.');
})().catch(e=>{console.error(e);process.exitCode=1});
