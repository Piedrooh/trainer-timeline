// A Roda (menu do Pokémon): o lugar de cada ação, sem navegador. Em qualquer ponto da tela tudo cabe e nada se cobre. node tools/test-ranch-roda.cjs
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),raiz=path.resolve(__dirname,'..');
const js=fs.readFileSync(raiz+'/tools/tt.js','utf8'),css=fs.readFileSync(raiz+'/ui/pr-ui.css','utf8'),i=js.indexOf('/* RODA_START'),f=js.indexOf('/* RODA_END */');
assert(i>0&&f>i);const bloco=js.slice(i,f),roda=new Function(bloco+';return roda;')();
// o kit é a fonte: se a pasta dele estiver aqui, a conta tem de ser a mesma
const kit=raiz+'/prototypes/ui-system/pr-roda.js',so=t=>t.replace(/export function/,'function').replace(/\s+/g,' ').trim();
if(fs.existsSync(kit)){const k=fs.readFileSync(kit,'utf8');assert.equal(so(bloco),so(k.slice(0,k.indexOf('/* RODA_END */'))),'tools/tt.js e o kit têm a mesma roda');assert.equal(css,fs.readFileSync(raiz+'/prototypes/ui-system/pr-ui.css','utf8'),'ui/pr-ui.css é a cópia do kit');}
const larg=[70,92,64,62,62,104];let casos=0,viu={};
for(const [W,H] of [[320,568],[360,740],[390,844],[844,390],[568,320],[1100,650]])for(let n=0;n<=6;n++)for(const corpo of [12,40,90])for(let a=0;a<=10;a++)for(let b=0;b<=10;b++){
  const x=W*a/10,y=H*b/10,l=larg.slice(0,n).map((v,k)=>({l:v,a:k===5?88:74})),nome={l:130,a:44},c={e:x-8,c:y-8,d:W-x-8,b:H-y-8},r=roda(l,nome,c,corpo),onde=`${W}x${H} n${n} corpo ${corpo} em ${x},${y}`;casos++;
  const q=r.itens.map((p,k)=>({...p,...l[k]}));for(const p of q.concat({...r.nome,...nome}))assert(p.x-p.l/2>=-c.e-.5&&p.x+p.l/2<=c.d+.5&&p.y>=-c.c-.5&&p.y+p.a<=c.b+.5,'fora: '+onde);
  q.forEach((p,k)=>q.slice(k+1).forEach(o=>assert(Math.hypot(p.x-o.x,p.y-o.y)>=54,'botões um no outro: '+onde)));
  for(const p of q)assert(Math.hypot(Math.max(0,Math.abs(p.x-r.nome.x)-65),Math.max(0,r.nome.y-(p.y+26),p.y+26-(r.nome.y+44)))>=25,'nome em cima de ação: '+onde);
  viu[n]=(viu[n]||0)+1;}
// a tela antiga recebe só variáveis: nada do kit alcança quem não tem .pr
for(const r of css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/(?:^|})\s*([^{}@]+){/g))for(const s of r[1].split(/,(?![^(]*\))/))if(!/^\s*(from|to|\d+%)\s*$/.test(s))assert(/^\s*\.pr(?![a-z])/.test(s),'seletor fora do kit: '+s);
const html=fs.readFileSync(raiz+'/rancho.html','utf8');assert(/<html lang="pt-BR" class="pr-base">/.test(html));assert(html.indexOf('ui/pr-ui.css')<html.indexOf('href="tt.'),'o kit entra antes do estilo do rancho');
// toda cor do kit usada no rancho existe
const tem=new Set([...(css+fs.readFileSync(raiz+'/ui/pr-icones.css','utf8')).matchAll(/(--pr-[\w-]+)\s*:/g)].map(m=>m[1]));for(const a of ['tools/tt.css','rancho-ui.css','ficha/ficha.css','mapa-reserva/mapa.css','expedicoes/expedicoes.css','beta-ranch-ui.css','ui/pr-icones.css'])for(const m of fs.readFileSync(raiz+'/'+a,'utf8').matchAll(/var\((--pr-[\w-]+)/g))assert(tem.has(m[1]),a+': '+m[1]);
console.log('OK: roda em '+casos+' posições, de 0 a 6 ações; kit sem seletor solto; todas as cores existem');
