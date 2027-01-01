/* A ligação do rancho com a conta (NUVEM_START em tt.js) com janelas e aparelhos de mentira: a conta, o aparelho e o relógio de cada janela são simulados. */
const assert=require('assert/strict');
const fs=require('fs'),vm=require('vm');const R=__dirname+'/';
const src=fs.readFileSync(R+'tt.js','utf8'),eng=fs.readFileSync(R+'ranch-v3-engine.js','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw Error(a);return src.slice(i,j);};
const code=eng+cut('/* DIARY_CORE_START','/* DIARY_CORE_END */')+cut('/* V3_SAVE_GUARD_START */','/* V3_SAVE_GUARD_END */')+cut('/* BACKUP_CORE_START','/* BACKUP_CORE_END */')+cut('/* NUVEM_CORE_START','/* NUVEM_CORE_END */')
 +'var V3saveWritable=true;function limpaAvisoSaveV3(){}function avisoSaveV3(){AVISO++;}var AVISO=0,V3lastSave=0;'
 +cut('  function salvaV3(){','  /* NUVEM_START')+cut('/* NUVEM_START','/* NUVEM_END */')+cut('  function contaV3(uid){','  function posicoesV3(){');
const cloud=()=>({doc:null,n:0,puts:0,gets:0,off:false,log:[]});
const disk=(cap)=>({m:new Map(),wins:[],cap:cap||Infinity});
const win=function(cloud,disk,uid,opt={}){
 const L={},docL={};const w={open:true,hidden:false};
 const ls={getItem:k=>disk.m.has(k)?disk.m.get(k):null,setItem:(k,v)=>{v=String(v);if(disk.full&&disk.full(k,v))throw Error('quota');const old=disk.m.get(k);disk.m.set(k,v);if(old!==v)disk.wins.forEach(o=>{if(o!==w&&o.open)setTimeout(()=>o.open&&(o.L.storage||[]).forEach(f=>f({key:k,newValue:v})),1);});},removeItem:k=>{disk.m.delete(k);}};
 const mons=opt.mons||['a','b','c'].map(i=>({id:i,nature:'Hardy',a:'campo',r:i+' · Sp'+i,nm:i+' · Sp'+i,diarySpecies:'Sp'+i}));
 const DT=opt.Date||Date;
 const c=vm.createContext({console:{warn(){}, error:console.error},setTimeout,clearTimeout,setInterval(){},Promise,localStorage:ls,Date:DT,
  document:{get hidden(){return w.hidden;},addEventListener:(k,f)=>(docL[k]=docL[k]||[]).push(f)},addEventListener:(k,f)=>(L[k]=L[k]||[]).push(f),
  DESC:false,BETA_MODE:!!opt.beta,VINC:!opt.beta,JOGO:null,TOR:null,DOJO_MANUAL:null,EXPL:null,EU:null,CENA:null,ENCF:null,MENU:null,ATUAL:null,GEN:'piedro',FICHA:null,mapaUI:null,diarioUI:null,quadroStore:null,diarioPasso:null,
  V3rosterReady:true,V3rosterFresh:true,V3ready:false,V3scope:null,V3pendingUid:undefined,D:{mons},posicoesV3(){},fechaDojoManual(){},fechaExpedConta(){},painelAberto:()=>!!w.painel,betaTrainerKey:()=>'reserva-eu',marcaEu(){},criaEu(){},
  PokeRanchBeta:{linked:async()=>true,saveGet:async()=>{await 0;if(cloud.off)throw Error('net');cloud.gets++;if(cloud.wait)await new Promise(f=>setTimeout(f,cloud.wait));return cloud.doc&&{...cloud.doc};},
   savePut:async(text,tr,before)=>{await 0;if(cloud.off)throw Error('net');if((cloud.doc?cloud.doc.updateTime:null)!==(before||null))throw Object.assign(Error('c'),{code:'conflict'});cloud.puts++;cloud.doc={text,trainer:tr,updateTime:'u'+(++cloud.n)};cloud.log.push(opt.name);return cloud.doc.updateTime;}}});
 vm.runInContext(code.replace('/* NUVEM_START',()=>'var V3=RanchV3({Hardy:[50,50,50,50,20]},{world:{campo:["centro"],centro:["campo"]}});var diarioStore=RanchDiaryStore({storage:localStorage});\n/* NUVEM_START'),c);
 Object.assign(w,{L,docL,c,mons,m:i=>mons.find(m=>m.id===i),V3:()=>c.V3,
  open_:async()=>{c.contaV3(opt.beta?'beta:'+uid:uid);for(let i=0;i<800&&!c.V3ready;i++)await new Promise(f=>setTimeout(f,10));},
  sync:m=>c.nuvemSincroniza(m||'sobe'),close(){if(w.closed)return;c.salvaV3();c.diarioStore.flush();w.open=false;w.closed=1;disk.wins=disk.wins.filter(x=>x!==w);},
  r:i=>c.V3.snapshot().residents[i],st:()=>c.NUVEM.estado,ev:()=>c.diarioStore.entries()});
 disk.wins.push(w);return w;};
const S=ms=>new Promise(f=>setTimeout(f,ms));
const ganha=(w,n,a='a')=>{for(let i=0;i<n;i++)w.c.V3.finishDojo(w.m(a),w.m(a==='b'?'c':'b'),3);};
const naConta=C=>JSON.parse(C.doc.text).partes;
(async()=>{
 { // janela velha fecha por cima do que a outra já tinha salvo na conta: reabrir soma, nunca apaga
  const C=cloud(),d=disk(),A=win(C,d,'U');await A.open_();await A.sync();const B=win(C,d,'U');await B.open_();ganha(A,5);await A.sync();A.close();B.close();
  assert.equal(naConta(C)['pokeranch-v3'].residents.a.wins,5);const N=win(C,d,'U');await N.open_();await S(20);
  assert.equal(N.r('a').wins,5);assert.equal(naConta(C)['pokeranch-v3'].residents.a.wins,5);const M=win(C,disk(),'U');await M.open_();assert.equal(M.r('a').wins,5);}
 { // aparelho sem espaço: a conta recebeu, o aparelho não; ao reabrir vale a conta
  const C=cloud(),d=disk(),A=win(C,d,'U');await A.open_();await A.sync();d.full=k=>k==='pokeranch-v3:U';ganha(A,5);await A.sync();A.close();d.full=null;
  const N=win(C,d,'U');await N.open_();await S(20);assert.equal(N.r('a').wins,5);assert.equal(naConta(C)['pokeranch-v3'].residents.a.wins,5);}
 { // duas janelas com companheiros diferentes não ficam gravando uma em resposta à outra
  const C=cloud(),d=disk(),A=win(C,d,'U');await A.open_();A.c.V3.follow(A.m('a'));await A.sync();const B=win(C,d,'U');await B.open_();const p=C.puts;B.c.V3.follow(B.m('b'));await B.sync();
  await S(2500);assert.equal(C.puts-p,1);assert.equal(A.c.V3.snapshot().follow,'a');assert.equal(B.c.V3.snapshot().follow,'b');A.open=B.open=false;}
 { // idem em dois aparelhos
  const C=cloud(),A=win(C,disk(),'U'),B=win(C,disk(),'U');await A.open_();await A.sync();await B.open_();A.c.V3.follow(A.m('a'));B.c.V3.follow(B.m('b'));await A.sync();const p=C.puts;for(let i=0;i<5;i++){await B.sync('junta');await A.sync('junta');}assert(C.puts-p<=2,String(C.puts-p));}
 { // aparelho aberto e parado não desfaz a estrela tirada nem o arquivo do Diário; o que ele ganhou de verdade continua somando
  const C=cloud(),A=win(C,disk(),'U'),B=win(C,disk(),'U');await A.open_();A.c.diarioStore.record('play',[A.m('a')],'campo');A.c.diarioStore.record('train',[A.m('b')],'campo');const play=()=>A.ev().find(e=>e.type==='play');
  A.c.diarioStore.favorite(play().id);await A.sync();await B.open_();assert.equal(B.ev().filter(e=>e.favorite).length,1);
  A.c.diarioStore.favorite(play().id);await A.sync();await B.sync('junta');await A.sync('junta');assert.equal(A.ev().filter(e=>e.favorite).length,0);assert.equal(B.ev().filter(e=>e.favorite).length,0);
  A.c.diarioStore.arquiva(A.ev());await A.sync();await B.sync('junta');await A.sync('junta');assert.equal(A.ev().length,0);assert.equal(B.ev().length,0);
  ganha(B,2);ganha(A,3,'b');await A.sync();await B.sync('junta');await A.sync('junta');for(const w of [A,B]){assert.equal(w.r('a').wins,2);assert.equal(w.r('b').wins,3);}}
 { // o que ele tirou sem rede, logo antes de fechar, continua tirado ao reabrir
  const C=cloud(),d=disk(),A=win(C,d,'U');await A.open_();A.c.diarioStore.record('play',[A.m('a')],'campo');A.c.diarioStore.favorite(A.ev()[0].id);await A.sync();A.c.salvaV3();C.off=true;A.c.diarioStore.favorite(A.ev()[0].id);A.close();C.off=false;
  const N=win(C,d,'U');await N.open_();await S(20);assert.equal(N.ev()[0].favorite,false);assert.equal(N.st(),'ok');}
 { // trocar uma favorita por outra também sobe
  const C=cloud(),A=win(C,disk(),'U');await A.open_();A.c.diarioStore.record('play',[A.m('a')],'campo');A.c.diarioStore.record('train',[A.m('b')],'campo');const [x,y]=A.ev();A.c.diarioStore.favorite(x.id);await A.sync();const p=C.puts;A.c.diarioStore.favorite(x.id);A.c.diarioStore.favorite(y.id);await A.sync();assert.equal(C.puts-p,1);}
 { // backup importado: vale para a conta e para o outro aparelho, mesmo aberto e parado
  const C=cloud(),d=disk(),A=win(C,d,'U'),B=win(C,disk(),'U');await A.open_();await A.sync();const velho=d.m.get('pokeranch-v3:U');ganha(A,5);await A.sync();await B.open_();assert.equal(B.r('a').wins,5);
  A.c.nuvemTroca('pokeranch-v3:U',1);A.c.V3ready=false;A.open=false;d.m.set('pokeranch-v3:U',velho);const N=win(C,d,'U');await N.open_();await S(20);
  assert.equal(naConta(C)['pokeranch-v3'].residents.a.wins,0);assert(!d.m.has('pokeranch-nuvem-troca:pokeranch-v3:U'));await B.sync('junta');assert.equal(B.r('a').wins,0);await N.sync('junta');assert.equal(N.r('a').wins,0);}
 { // idem quando os Pokémon do outro aparelho, aberto sozinho, fizeram algo nesse meio tempo: o rancho trocado não volta pela soma; depois disso os dois somam como sempre
  for(const relogio of [0,-864e5]){const C=cloud(),d=disk(),dB=disk(),Atras=class extends Date{constructor(...a){a.length?super(...a):super(Date.now()+relogio);}static now(){return Date.now()+relogio;}},A=win(C,d,'U'),B=win(C,dB,'U');await A.open_();await A.sync();const velho=d.m.get('pokeranch-v3:U');ganha(A,5);await A.sync();await B.open_();assert.equal(B.r('a').wins,5);
   const troca=async(j,D)=>{j.c.nuvemTroca('pokeranch-v3:U',1);j.c.V3ready=false;j.open=false;d.m.set('pokeranch-v3:U',velho);const N=win(C,d,'U',{Date:D||Date});await N.open_();await S(20);return N;};
   const N=await troca(A);B.c.diarioStore.record('play',[B.m('b')],'campo');ganha(B,1,'b');await B.sync();await N.sync('junta');for(const w of [B,N]){assert.equal(w.r('a').wins,0);assert.equal(w.r('b').wins,0);}assert.equal(naConta(C)['pokeranch-v3'].residents.a.wins,0);
   ganha(B,2);ganha(N,3,'b');await N.sync();await B.sync();await N.sync('junta');for(const w of [B,N]){assert.equal(w.r('a').wins,2);assert.equal(w.r('b').wins,3);}
   // trocar outra vez, com o relógio deste aparelho atrasado, também vale; e um aparelho que nunca viu a conta continua somando o que tem
   const M=await troca(N,Atras);ganha(B,1,'c');await B.sync('junta');assert.equal(B.r('a').wins,0);assert.equal(B.r('c').wins,0);assert.equal(M.r('b').wins,0);
   const novo=disk();C.off=true;const P=win(C,novo,'U');await P.open_();ganha(P,4,'c');C.off=false;await P.sync('junta');assert.equal(P.r('c').wins,4);await M.sync('junta');assert.equal(M.r('c').wins,4);}}
 { // o treinador trocado no celular não volta por causa do PC parado
  const C=cloud(),d=disk(),A=win(C,disk(),'U'),B=win(C,d,'U');await A.open_();await A.sync();A.c.localStorage.setItem('reserva-eu','piedro');await A.sync();await B.open_();await B.sync();
  A.c.localStorage.setItem('reserva-eu','solana');await A.sync();await B.sync('junta');ganha(B,1);await B.sync();assert.equal(C.doc.trainer,'solana');}
 { // rodapé: volta a dizer que está salvo quando não falta nada, e não promete quando parou de vez
  const C=cloud(),A=win(C,disk(),'U');await A.open_();await A.sync();C.off=true;await A.sync('junta');assert.match(A.c.nuvemTexto(),/só neste aparelho/);C.off=false;await A.sync('sobe');assert.match(A.c.nuvemTexto(),/^Salvo na sua conta às/);
  const o=JSON.parse(C.doc.text);o.partes['pokeranch-parte-nova']={};C.doc={...C.doc,text:JSON.stringify(o),updateTime:'z'};await A.sync('junta');assert.match(A.c.nuvemTexto(),/Atualize a página/);
  const D=cloud(),B=win(D,disk(),'U');await B.open_();await B.sync();D.doc={...D.doc,text:'{',updateTime:'z'};await B.sync('junta');assert.match(B.c.nuvemTexto(),/^Não deu para salvar na sua conta/);}
 { // o que ele faz sobe em segundos, sem esperar a rodada de 30 s
  const C=cloud(),A=win(C,disk(),'U');await A.open_();await A.sync();const p=C.puts;A.c.V3.play(A.m('a'));await S(4600);assert.equal(C.puts-p,1);}
 console.log('OK: janela velha, aparelho sem espaço, janelas e aparelhos juntos, estrela, arquivo, backup, treinador e rodapé.');process.exit();
})().catch(e=>{console.error(e);process.exit(1);});
