// Nome, apelido e forma dos Trainer Cards: o texto aparece como foi escrito, e o endereço da imagem só aceita formatos conhecidos.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8');
const pega=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,a);return src.slice(i,j);};
const c={TT_BASE:'../',TT_SC:'https://sc.test/',INFO:{d3:false}};vm.createContext(c);
vm.runInContext(pega('function ttDex(n)','/* leitura aberta pela API REST')+pega('  function esc(t)','  function secao()')+pega('  function retratoAdd(p)','  /* monta o card do zero'),c);
// todas as espécies e formas do editor continuam com o mesmo endereço, menos as que usam a versão com os 16 rostos
const alt={45:'0001',68:'0002',80:'0003',107:'0001',124:'0001',295:'0001',365:'0002',681:'0001',1008:'0001'};let trocados=0,corpos=0;
const cor=[45,80,124,295,365];   // andam na cor do rosto; shiny e formas seguem na folha de sempre
const esp=JSON.parse(fs.readFileSync(path.join(root,'especies.json'),'utf8'));let n=0;
for(const e of esp)for(const shiny of [false,true]){
  const fm=e[6]||'',p={dex:e[0],nome:e[1],sid:e[4],f:e[5],fm,shiny},sh=shiny&&(p.f&8);
  const fr=fm||alt[e[0]]||'';if(fr!==fm)trocados++;
  const pasta=('000'+e[0]).slice(-4)+(fr?'/'+fr+(sh?'/0001':''):(sh?'/0000/0001':''));
  assert.equal(c.ttRetrato(p),/^[a-z]/.test(fm)?'../img/avulsas/ret-'+e[0]+'-'+fm+'.png':'https://sc.test/portrait/'+pasta+'/Normal.png');
  const shc=shiny&&(p.f&4),fc=fm||(!shc&&cor.includes(e[0])?alt[e[0]]:'');if(fc!==fm)corpos++;
  if(!/^[a-z]/.test(fm))assert.equal(c.ttCorpo(p),'https://sc.test/sprite/'+('000'+e[0]).slice(-4)+(fc?'/'+fc+(shc?'/0001':''):(shc?'/0000/0001':''))+'/');
  if(!(/^[a-z]/.test(fm)&&e[4]==='mewtwo')){assert.equal(c.ttSprite3(p,'ani'),'https://play.pokemonshowdown.com/sprites/ani/'+e[4]+'.gif');assert(c.spriteAdd(p).includes('/'+e[4]+'.gif"'));}
  assert(c.retratoAdd(p).includes('alt="'+(shiny?'Shiny ':'')+e[1]+'"'));n++;
}
assert.equal(trocados,18);assert.equal(corpos,5);assert.equal(c.ttPasta(80,'',false),'0080');
assert.equal(c.ttDex('25'),'0025');assert.equal(c.ttDex(1025),'1025');
// fora do formato: endereço neutro, e o texto continua texto
const x={dex:'a',nome:'A & "B" <C>',sid:'a "b"',fm:'a "b"',f:15,shiny:true};
assert.equal(c.ttRetrato(x),'https://sc.test/portrait/0000/0000/0001/Normal.png');
assert.equal(c.ttSprite3(x,'ani'),'https://play.pokemonshowdown.com/sprites/ani/0.gif');
assert(c.retratoAdd(x).includes('alt="Shiny A &amp; &quot;B&quot; &lt;C&gt;"'));assert(!c.spriteAdd(x).includes('a "b"'));
console.log('OK: '+n+' combinações de espécie, forma e shiny com o mesmo endereço; texto fora do formato não vira página.');
