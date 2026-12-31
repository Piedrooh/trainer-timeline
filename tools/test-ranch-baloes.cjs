/* Retratos nos balões: node tools/test-ranch-baloes.cjs */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),R=path.resolve(__dirname,'..');
const F=require('../ficha/ficha.js'),src=fs.readFileSync(R+'/tools/tt.js','utf8'),css=fs.readFileSync(R+'/tools/tt.css','utf8'),linha=n=>src.match(new RegExp('  var '+n+'=[^\\n]*'))[0];
const c=vm.createContext({});vm.runInContext(['BAL','ITEM','ROSTO'].map(linha).join('\n'),c);
// toda emoção dos balões tem rosto; objetos ficam com o ícone
const emo=[...new Set([...Object.keys(c.BAL),'nota','coracao'])];for(const e of emo)assert(c.ROSTO[e]&&c.ROSTO[e].every(x=>F.EMO.includes(x)&&!['Normal','Sad','Pain','Teary-Eyed','Crying'].includes(x)),e);
for(const o of ['bola','laco','jardim','goma-1'])assert(!c.ROSTO[o]);
assert.ok(/\.balao\.rt\{width:var\(--rt,30px\)/.test(css)&&/setProperty\('--rt',RT\+'px'\)/.test(src));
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
/* nitidez: cada pixel do retrato (40) ocupa um número inteiro de pixels da tela em qualquer PC ou celular (Bruno, 31/12: "quebrados é no PC mesmo") */
{const corpo=src.match(/function ladoRosto\(z\)\{.*\}/)[0];
 for(const dpr of [1,1.25,1.5,1.75,2,2.625,3])for(let z=.6;z<4;z+=.05){const [f,liso]=new Function('window',corpo+';return ladoRosto('+z+');')({devicePixelRatio:dpr});
  if(!liso){const n=f*z*dpr/40;assert.ok(Math.abs(n-Math.round(n))<1e-9&&n>.999);}assert.ok(f>17&&f<=40.02,'lado '+f);if(z*dpr>=.9999)assert.equal(liso,0);}}
console.log('ok nitidez');
