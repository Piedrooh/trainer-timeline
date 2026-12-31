/* Retratos nos balões: node tools/test-ranch-baloes.cjs */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),R=path.resolve(__dirname,'..');
const F=require('../ficha/ficha.js'),src=fs.readFileSync(R+'/tools/tt.js','utf8'),css=fs.readFileSync(R+'/tools/tt.css','utf8'),linha=n=>src.match(new RegExp('  var '+n+'=[^\\n]*'))[0];
const c=vm.createContext({});vm.runInContext(['BAL','ITEM','ROSTO','RT'].map(linha).join('\n'),c);
// toda emoção dos balões tem rosto; objetos ficam com o ícone
const emo=[...new Set([...Object.keys(c.BAL),'nota','coracao'])];for(const e of emo)assert(c.ROSTO[e]&&c.ROSTO[e].every(x=>F.EMO.includes(x)&&!['Normal','Sad','Pain','Teary-Eyed','Crying'].includes(x)),e);
for(const o of ['bola','laco','jardim','goma-1'])assert(!c.ROSTO[o]);
assert.equal(+css.match(/\.balao\.rt\{width:(\d+)px/)[1],c.RT);
// o treino e o torneio usam o quadro do ícone como tempo do toque
assert.equal((src.match(/balao\(W,'raiva',1\)/g)||[]).length,2);
// carga: uma folha por morador, pedida uma vez; sem rede fica no ícone
(async()=>{const pedidos=[];global.Image=class{set src(u){pedidos.push(u);setTimeout(()=>/falha/.test(u)?this.onerror():this.onload(),1);}};let rede=true;
  global.fetch=async()=>{if(!rede)throw 1;return {ok:true,json:async()=>JSON.parse(fs.readFileSync(R+'/ficha/retratos.json'))};};const T=()=>new Promise(r=>setTimeout(r,15));
  const r=F.criaRetratos(''),pk={id:'pikachu'};let av=0;assert.equal(r.agora(pk,['Angry'],()=>av++),null);await T();r.agora(pk,['Angry'],()=>av++);await T();assert(av>=2);
  const q=r.agora(pk,['Angry']);assert.equal(q.nome,'Angry');assert.match(q.css,/background-position:100% 33/);for(let i=0;i<20;i++)r.agora(pk,['Happy']);assert.equal(pedidos.length,1);
  assert.equal(r.agora({id:'__proto__'},['Happy']),null);
  const n={id:'x',ret:'https://h/0001/Normal.png'};r.agora(n,['Happy']);await T();assert.equal(r.agora(n,['Happy']).nome,'Happy');
  const f={id:'y',ret:'https://h/falha/Normal.png'};r.agora(f,['Happy']);await T();r.agora(f,['Happy']);await T();assert.equal(r.agora(f,['Happy']),null);
  rede=false;const s=F.criaRetratos('');assert.equal(s.agora(pk,['Happy']),null);await T();assert.equal(s.agora(pk,['Happy']),null);
  console.log('ok retratos nos balões:',emo.length,'emoções');})().catch(e=>{console.error(e);process.exit(1);});
