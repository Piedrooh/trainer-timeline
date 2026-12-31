// Miniaturas de clima do quadro "Hoje no rancho": recortes do próprio mapa, com o clima do jogo por cima. Nada é desenhado aqui.
// Uso, na raiz, com o site servido em http://localhost:8140:  PLAYWRIGHT=<playwright-core/index.mjs> CHROMIUM=<executável> node tools/quadro_clima.mjs
// Grava img/reserva/fx/quadro-clima-<hash>.webp e troca QUADRO_IMG e QUADRO_CEL em tools/tt.js. Refazer quando um mapa mudar. Depois: python3 tools/pwa.py
import {readFileSync,writeFileSync,readdirSync,unlinkSync} from 'node:fs';import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT||'playwright-core');
// [área, clima, hora, lado do recorte em px do mapa, centro x, centro y (0 a 1); sem centro, procura o trecho com mais pingos]
const L=[['floresta','chuva',13,46],['campo','chuva',13,46],['jardim','chuva',13,46],['dojo','chuva',13,46],['escura','chuva',13,46],
 ['lago','chuva',13,46],['usina','tempestade',13,46],['vale','areia',13,56,.1,.6],['montanha','areia',13,56],['neve','granizo',13,46],
 ['floresta','neblina',7,64,.35,.4],['escura','neblina',7,64,.4,.4],['lago','neblina',7,72,.2,.2],['montanha','neblina',7,64,.4,.5],['floresta','sol',11,52,.3,.3],
 ['campo','sol',11,52,.2,.3],['jardim','sol',11,52,.4,.4],['dojo','sol',11,52,.3,.3],['usina','sol',11,52,.2,.3],['lago','sol',11,64,.5,.5]];
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']}),c=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2,serviceWorkers:'block'}),fotos=[];
async function foto(n){const [a,q,h]=L[n],p=await c.newPage();await p.route(u=>!u.href.startsWith('http://localhost'),r=>r.abort());
 await p.goto(`http://localhost:8140/rancho.html?rancho-teste&hora=${h+.4}&clima=${q}#${a}`);await p.waitForSelector('.rk',{state:'attached'});await p.waitForTimeout(2200);
 await p.addStyleTag({content:'.reserva .rk,.reserva .saida,.reserva .sombra,.reserva .alvo{visibility:hidden!important}'});
 const cena=await p.evaluate(()=>{const m=document.querySelector('.reserva .mapa'),v=document.querySelector('.reserva .visor').getBoundingClientRect(),r=m.getBoundingClientRect();return {k:r.width/m.querySelector('img.chao').width,x:Math.max(v.x,r.x)+14,y:Math.max(v.y,r.y)+14,w:Math.min(v.right,r.right),h:Math.min(v.bottom,r.bottom)};});
 const f=[];for(let i=0;i<3;i++){await p.waitForTimeout(300);f.push((await p.screenshot({clip:{x:cena.x,y:cena.y,width:cena.w-cena.x-14,height:cena.h-cena.y-14}})).toString('base64'));}
 fotos[n]={f,k:cena.k};await p.close();}
const fila=L.map((_,n)=>n);await Promise.all([1,2,3,4].map(async()=>{while(fila.length)await foto(fila.shift());}));
const p=await c.newPage();
const url=await p.evaluate(async({L,fotos})=>{const T=112,out=document.createElement('canvas');out.width=T*5;out.height=T*Math.ceil(L.length/5);const g=out.getContext('2d');g.imageSmoothingQuality='high';
 for(let n=0;n<L.length;n++){const [,q,,lado,cx,cy]=L[n],S=Math.round(lado*fotos[n].k*2);let best=null;
  for(const f of fotos[n].f){const im=new Image();im.src='data:image/png;base64,'+f;await im.decode();const W=im.naturalWidth,H=im.naturalHeight;
   if(cx!==undefined){best={im,x:W*cx-S/2,y:H*cy-S/2};break;}
   const v=document.createElement('canvas');v.width=W;v.height=H;const t=v.getContext('2d',{willReadFrequently:true});t.drawImage(im,0,0);const d=t.getImageData(0,0,W,H).data,I=new Float64Array((W+1)*(H+1));
   for(let y=0;y<H;y++){let s=0;for(let x=0;x<W;x++){const i=(y*W+x)*4,R=d[i],G=d[i+1],B=d[i+2];s+=q==='granizo'?(B>235&&R<190&&G>190?1:0):q==='areia'?0:(Math.min(R,G,B)>200?1:0);I[(y+1)*(W+1)+x+1]=I[y*(W+1)+x+1]+s;}}
   for(let y=Math.round(H*.1);y+S<H*.92;y+=10)for(let x=Math.round(W*.06);x+S<W*.94;x+=10){const s=I[(y+S)*(W+1)+x+S]-I[y*(W+1)+x+S]-I[(y+S)*(W+1)+x]+I[y*(W+1)+x];if(!best||s>best.s)best={im,x,y,s};}}
  g.drawImage(best.im,Math.max(0,Math.min(best.im.naturalWidth-S,best.x)),Math.max(0,Math.min(best.im.naturalHeight-S,best.y)),S,S,n%5*T,Math.floor(n/5)*T,T,T);}
 return out.toDataURL('image/webp',.86);},{L,fotos});
await b.close();
const dado=Buffer.from(url.split(',')[1],'base64'),dir='img/reserva/fx/',nome='quadro-clima-'+createHash('md5').update(dado).digest('hex').slice(0,8)+'.webp';
for(const f of readdirSync(dir))if(/^quadro-clima-.*\.webp$/.test(f))unlinkSync(dir+f);
writeFileSync(dir+nome,dado);
const js=readFileSync('tools/tt.js','utf8'),novo=js.replace(/var QUADRO_IMG='[^']*',QUADRO_CEL=\[[^\]]*\];/,`var QUADRO_IMG='${nome}',QUADRO_CEL=[${L.map(l=>`'${l[0]} ${l[1]}'`).join(',')}];`);
if(novo===js&&!js.includes(nome))throw Error('QUADRO_IMG não encontrado');writeFileSync('tools/tt.js',novo);console.log(nome,dado.length,'bytes');
