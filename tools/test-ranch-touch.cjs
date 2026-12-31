/* Folga de toque do rancho (PR-009 item 8): a conta das áreas. O toque de verdade, com layout, está em tests/open-world/touch-browser.cjs. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8'),c=vm.createContext({Math});vm.runInContext(src.slice(src.indexOf('/* TOQUE_START'),src.indexOf('/* TOQUE_END */')),c);
const R=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
const p=R(100,100,20,26);for(const [x,y,ok] of [[110,113,1],[88,91,1],[132,135,1],[87,113,0],[133,113,0],[110,90,0],[110,136,0]])assert.equal(c.folgaDedo(p,x,y),!!ok,x+','+y);
assert(c.folgaDedo(R(0,0,90,80),1,79)&&!c.folgaDedo(R(0,0,90,80),91,40),'sprite grande não cresce');
const vale=(l,x)=>{const n={};for(let y=0;y<200;y++){const b=c.botaoDedo(l.filter(q=>1),x,y);if(b)n[b]=(n[b]||0)+1;}return n;};
const uma=vale([{b:'a',r:R(0,60,60,36)},{b:'b',r:R(60,60,60,36)}],30);assert(uma.a>=44&&!uma.b);
const duas=vale([{b:'a',r:R(0,60,120,36)},{b:'golpe',r:R(0,96,120,36)}],30);assert(duas.a>=44&&duas.golpe>=44,JSON.stringify(duas));
assert.equal(c.botaoDedo([{b:'a',r:R(0,60,120,36)},{b:'golpe',r:R(0,96,120,36)}],30,97),'golpe','quem está desenhado no ponto ganha');assert.equal(c.botaoDedo([{b:'x',r:R(0,0,0,0)}],0,0),null);
const css=fs.readFileSync(path.join(__dirname,'../rancho-ui.css'),'utf8'),py=fs.readFileSync(path.join(__dirname,'paginas.py'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../rancho.html'),'utf8');
for(const t of [py,html])assert(t.includes('<span class="dica-pc">Use as setas, WASD ou toque no mapa.</span><span class="dica-toque">Toque no mapa para andar.</span>'));assert(/@media\(pointer:coarse\)\{\.dica-pc\{display:none\}\.dica-toque\{display:inline\}\}/.test(css));
console.log('OK: 44x44 em volta de cada Pokémon, 44 px por botão em uma ou duas fileiras, desenho visível ganha, dica de toque só em tela de toque.');
