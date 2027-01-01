/* PokéRanch opening: real Campo collision tiles plus the full house silhouette.
   Visitors are a random sample of public/local PMD assets, never user roster data. */
(()=>{'use strict';
const login=document.querySelector('#login-screen'),scene=login?.querySelector('.title-field'),actors=scene?.querySelector('.title-actors');
if(!login||!scene||!actors)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const GRID=["..........................................##", "..#...........###..........................#", ".###..........###..........................#", "..##...........##...........###########..###", ".......................####.###########...##", "........................##..############..##", "............................############..##", ".........................###############...#", ".......................#################....", ".......................################.....", ".......................###..################", "...............###..###....###........######", "###............###..#####.###........#####..", "###.............##..#########........###....", "##..............##....#######.........##....", "........................#...........###.....", ".....................................##.....", "............................................", "............................................", "............................................", "............###.............................", "........#...#####...........................", "......#~~~#....##............##########.....", "....#~~~~~~#.................###############", "#...#~~~~~~#...............#################", "#....#####........##########################"];
const HOUSE={left:481,top:53,right:663,bottom:176}; // Campo house + 32px title padding
// Every visitor's patch stays in view: beside the sign in landscape, above it in portrait.
// y stops at 300: below that the field is already treetops.
const WIDE=[
 {home:[440,290],bounds:[396,274,505,300]},
 {home:[430,264],bounds:[400,236,480,300]},
 {home:[540,235],bounds:[480,212,563,288]},
 {home:[597,242],bounds:[564,218,629,300]},
 {home:[642,280],bounds:[630,270,710,300]},
 {home:[570,290],bounds:[505,276,615,300]},
];
// A phone on its side shows a short, narrow strip of the same field.
const SHORT=[
 {home:[472,290],bounds:[452,274,508,300]},
 {home:[470,250],bounds:[448,228,500,270]},
 {home:[540,235],bounds:[500,212,563,272]},
 {home:[597,242],bounds:[564,218,629,268]},
 {home:[642,280],bounds:[616,270,654,300]},
 {home:[568,288],bounds:[516,274,608,300]},
];
const TALL=[
 {home:[512,232],bounds:[480,210,546,270]},
 {home:[568,228],bounds:[540,210,612,250]},
 {home:[562,264],bounds:[536,246,608,282]},
 {home:[632,280],bounds:[604,268,668,284]},
];
const isTall=()=>login.clientWidth/login.clientHeight<=.95; // celular dobrável aberto também é em pé
// Em celular baixo quase não sobra chão entre a casa e a placa: ali eles podem passar na frente da parede, sempre com os pés no chão.
const FRONT=236;
// Com a casa inteira no alto da tela, a placa cobre parte do caminho: os visitantes ficam entre a casa e ela.
const above=f=>f>=284?TALL:f<FRONT?[
 {home:[540,f-4],bounds:[516,180,566,f]},
 {home:[604,f-4],bounds:[580,180,630,f]},
 {home:[572,f-4],bounds:[548,180,598,f]},
]:[
 {home:[508,f-6],bounds:[480,190,540,f]},
 {home:[598,f-6],bounds:[572,190,616,f]},
 {home:[556,f-18],bounds:[530,190,584,f]},
];
let floor=284;
// edge: até onde a tela mostra o campo; quem andava na ponta direita saía de vista em tela menos larga.
let edge=768;
const trim=l=>l.map(z=>{const b=z.bounds.slice();b[2]=Math.min(b[2],edge-12);return {home:[Math.min(z.home[0],b[2]-4),z.home[1]],bounds:b};}).filter(z=>z.bounds[2]-z.bounds[0]>=24);
const pick=()=>trim(isTall()?above(floor):login.clientHeight<520?SHORT:WIDE);
let ZONES=pick();
// Independent local reserve, used only for unfilled slots if the public catalog is slow/offline.
const FALLBACK=[[1,"bulbasaur",0,0,40,40,[4,4,4,4,4,4]],[4,"charmander",240,0,32,32,[6,8,6,8]],[7,"squirtle",368,0,32,32,[12,8,12,8]],[10,"caterpie",496,0,32,32,[10,10,10]],[16,"pidgey",592,0,32,32,[6,4,4,4,4]],[37,"vulpix",752,0,32,40,[6,4,4,4,6]],[39,"jigglypuff",0,320,32,40,[6,4,4,4,6]],[52,"meowth",160,320,24,32,[6,10,6,10]],[133,"eevee",256,320,40,48,[4,4,4,4,6,2,2]],[152,"chikorita",536,320,24,32,[8,10,8,10]]];
const FALLBACK_URL='assets/title/visitors.webp?v=b3feccf6';
let fallbackImage;
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const rnd=(a,b)=>a+Math.random()*(b-a);
function layout(rebuild=true){const w=login.clientWidth,h=login.clientHeight;if(!w||!h)return;const portrait=isTall(),s=Math.ceil(Math.max(w/768,h/480)),fit=(v,min)=>Math.round(Math.max(min,Math.min(0,v)));
 const sign=login.querySelector('.login-logo').getBoundingClientRect().top-login.getBoundingClientRect().top;
 const x=portrait?Math.round(w/2-568*s):fit(Math.min((w-768*s)/2,w-672*s),w-768*s),y=portrait?Math.max(h-480*s,6-53*s,Math.round((h-480*s)*.15-31*s)):fit(Math.min((h-480*s)*.24,h-322*s),h-480*s);
 const chao=(sign-y)/s; // onde sobra espaço, os pés param antes da placa; em tela baixa, encostam no arco dela
 floor=portrait?Math.max(190,Math.min(284,Math.floor(chao>FRONT+6?chao:chao+12/s))):284;edge=Math.floor((w-x)/s);const zones=pick();if(JSON.stringify(zones)!==JSON.stringify(ZONES)){ZONES=zones;if(active&&rebuild){if(portrait===wasPortrait&&states.some(a=>a.assigned))settle();else play();}}
 wasPortrait=portrait;
 scene.style.transform='translate('+x+'px,'+y+'px) scale('+s+')';}
// A barra do navegador que abre ou fecha só muda o espaço: os mesmos visitantes continuam, sem novo sorteio.
function settle(){
 states.slice(ZONES.length).forEach(a=>a.el.remove());states.length=Math.min(states.length,ZONES.length);
 states.forEach((a,i)=>{a.zone=ZONES[i];if(!a.s)return;a.path=[];a.stuck=0;if(!a.assigned||!safe(a,a.x,a.y)){a.assigned=false;place(a,[a.x,a.y]);}a.el.classList.toggle('ready',a.assigned);render(a);});
}
let generation=0,active=false,wasPortrait=isTall(),states=[],raf=0,last=0;
if(typeof ResizeObserver!=='undefined')new ResizeObserver(layout).observe(login);
login.querySelector('.login-logo').addEventListener('load',layout);
function visible(){return !login.hidden&&login.getClientRects().length>0;}
function stillCurrent(g){return g===generation&&visible();}
async function decode(url,isRemote){
 let src=url;
 if(isRemote){const r=await ttPmdFetch(url);src=URL.createObjectURL(await r.blob());}
 try{const im=new Image();im.src=src;await im.decode();return im;}
 finally{if(isRemote)URL.revokeObjectURL(src);}
}
/* Keep the eight real Walk rows and the per-direction feet pivot. Never stretch pixels. */
function pack(im,w,h,n,dur,sx=0,sy=0){
 if(!Number.isInteger(w)||!Number.isInteger(h)||!Number.isInteger(n)||w<8||h<8||w>104||h>112||n<1||n>40||im.naturalWidth<sx+w*n||im.naturalHeight<sy+h*8)throw Error('sheet');
 const c=document.createElement('canvas');c.width=w*n;c.height=h*8;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
 ctx.drawImage(im,sx,sy,w*n,h*8,0,0,w*n,h*8);
 const px=ctx.getImageData(0,0,c.width,c.height).data;
 const pads=[];let maxHalf=2,maxHeight=2;
 for(let row=0;row<8;row++){
  let top=h,bottom=-1,lo=w,hi=-1;
  for(let y=0;y<h;y++)for(let x=0;x<c.width;x++)if(px[((row*h+y)*c.width+x)*4+3]>96){bottom=Math.max(bottom,y);top=Math.min(top,y);lo=Math.min(lo,x%w);hi=Math.max(hi,x%w);}
  if(bottom<0)throw Error('empty direction');
  pads.push(h-1-bottom);maxHeight=Math.max(maxHeight,bottom-top+1);maxHalf=Math.max(maxHalf,Math.abs(lo-w/2),Math.abs(hi-w/2));
 }
 return {url:c.toDataURL('image/png'),w,h,n,pads,half:Math.ceil(maxHalf),bodyH:maxHeight,
  radius:Math.min(9,Math.max(4,Math.ceil(maxHalf*.48))),dur:dur.map(v=>Math.max(45,Math.min(500,v)))};
}
async function reserveSprite(p){const im=await (fallbackImage||(fallbackImage=decode(FALLBACK_URL,false).catch(e=>{fallbackImage=null;throw e;})));const [,,x,y,w,h,d]=p;return pack(im,w,h,d.length,d.map(v=>v*1000/60),x,y);}
function parseAnimations(xml){
 const doc=new DOMParser().parseFromString(xml,'text/xml');if(doc.querySelector('parsererror'))throw Error('xml');
 const anims={};for(const e of doc.querySelectorAll('Anim')){const t=k=>e.querySelector(k)?.textContent||'',name=t('Name');if(!name)continue;
 const copy=t('CopyOf');anims[name]=copy||{name,w:+t('FrameWidth'),h:+t('FrameHeight'),dur:[...e.querySelectorAll('Durations Duration')].map(d=>+d.textContent)};}
 return name=>{let a=anims[name],i=0;while(typeof a==='string'&&i++<9)a=anims[a];if(!a||typeof a==='string'||!/^[A-Za-z0-9_-]+$/.test(a.name)||!a.dur.length)throw Error('animation');return a;};
}
async function remoteSprite(row){
 const base=ttCorpo({dex:row[0],fm:row[6]||'',shiny:false,f:row[5]});
 const r=await ttPmdFetch(base+'AnimData.xml'),a=parseAnimations(await r.text())('Walk');
 if(a.w>104||a.h>112||a.w<8||a.h<8||a.dur.length>40)throw Error('size');
 const im=await decode(base+a.name+'-Anim.png',true);
 return pack(im,a.w,a.h,a.dur.length,a.dur.map(v=>(Number.isFinite(v)&&v>0?v:8)*1000/60));
}
/* Only true ground cells from the ranch are passable. The explicit house box
   also rejects the body silhouette, even when its feet are outside the wall. */
function ground(x,y){const c=Math.floor((x-32)/16),r=Math.floor(y/16);return r>=0&&r<GRID.length&&c>=0&&c<GRID[r].length&&GRID[r][c]==='.';}
function safe(a,x,y){
 if(!a.s)return false;
 const s=a.s,b=a.zone.bounds;
 if(x<b[0]||y<b[1]||x>b[2]||y>b[3])return false;
 if(!ground(x,y)||!ground(x-s.radius,y)||!ground(x+s.radius,y)||!ground(x,y-3)||!ground(x,y+3))return false;
 if((ZONES.length>3||floor>=FRONT)&&x+s.half+2>HOUSE.left&&x-s.half-2<HOUSE.right&&y>HOUSE.top&&y-s.bodyH-2<HOUSE.bottom)return false;
 return true;
}
function segment(a,x,y,nx,ny){
 const n=Math.max(1,Math.ceil(Math.hypot(nx-x,ny-y)/3));
 for(let i=0;i<=n;i++)if(!safe(a,Math.round(x+(nx-x)*i/n),Math.round(y+(ny-y)*i/n)))return false;
 return true;
}
// moving: quem já está colado em outro (a troca de Pokémon muda o tamanho) ainda pode se afastar; sem isso os dois travavam.
function spacing(a,x,y,moving){
 return states.every(o=>{if(o===a||!o.s||!o.assigned)return true;const d=Math.hypot(o.x-x,o.y-y);
  return d>=Math.max(10,Math.min(23,(a.s.radius+o.s.radius)*1.1))||!!moving&&d>=Math.hypot(o.x-a.x,o.y-a.y);});
}
const directions=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];
function cells(a){
 const out=[];for(let r=0;r<GRID.length;r++)for(let c=0;c<GRID[r].length;c++){
  const x=40+c*16,y=8+r*16;if(safe(a,x,y))out.push({x,y,c,r,key:r*64+c});
 }return out;
}
function place(a,near){
 const cand=cells(a).filter(n=>spacing(a,n.x,n.y));
 cand.sort((u,v)=>Math.hypot(u.x-near[0],u.y-near[1])-Math.hypot(v.x-near[0],v.y-near[1]));
 const n=cand[0];if(!n)return false;a.x=n.x;a.y=n.y;a.assigned=true;return true;
}
function plan(a){
 // Quem está no caminho conta como obstáculo; depois de várias tentativas presas, passa por ele em vez de travar.
 const pass=a.stuck>6,graph=cells(a).filter(n=>pass||spacing(a,n.x,n.y,true)),lookup=new Map(graph.map(n=>[n.key,n]));
 const near=n=>{const l=Math.hypot(n.x-a.x,n.y-a.y)||1,k=Math.min(1,2/l);return pass||spacing(a,a.x+(n.x-a.x)*k,a.y+(n.y-a.y)*k,true);};
 const first=graph.filter(n=>segment(a,a.x,a.y,n.x,n.y)&&near(n)).sort((u,v)=>Math.hypot(u.x-a.x,u.y-a.y)-Math.hypot(v.x-a.x,v.y-a.y))[0];
 if(!first)return [];
 const q=[first],parents=new Map([[first.key,null]]),dist=new Map([[first.key,0]]);
 for(let k=0;k<q.length;k++){const cur=q[k],d=dist.get(cur.key);if(d>=7)continue;
  for(const [dx,dy] of directions){const n=lookup.get((cur.r+dy)*64+cur.c+dx);
   if(!n||parents.has(n.key)||!segment(a,cur.x,cur.y,n.x,n.y))continue;
   if(dx&&dy&&(!lookup.has(cur.r*64+cur.c+dx)||!lookup.has((cur.r+dy)*64+cur.c)))continue;
   parents.set(n.key,cur.key);dist.set(n.key,d+1);q.push(n);
  }
 }
 const candidates=q.filter(n=>dist.get(n.key)>=2&&spacing(a,n.x,n.y));
 const target=shuffle(candidates.length?candidates:q.slice(1))[0];if(!target)return [];
 const path=[];for(let n=target;n;n=lookup.get(parents.get(n.key)))path.unshift([n.x,n.y]);
 return path.filter((n,i)=>i||Math.hypot(n[0]-a.x,n[1]-a.y)>.01);
}
function render(a){
 if(!a.assigned||!a.s)return;
 const s=a.s,el=a.el,i=a.inner,dir=a.dir;el.style.left=Math.round(a.x)+'px';el.style.top=Math.round(a.y)+'px';el.style.zIndex=String(Math.round(a.y));el.dataset.moving=a.moving?'1':'0';
 i.style.setProperty('--title-pad',s.pads[dir]+'px');i.style.backgroundPosition=(-a.frame*s.w)+'px '+(-dir*s.h)+'px';
}
function paint(a,s,id,remote){
 const old=a.s,wasAssigned=a.assigned,near=wasAssigned?[a.x,a.y]:a.zone.home;a.s=s;a.assigned=false;
 if(!place(a,near)){a.s=old;a.assigned=wasAssigned;return false;}
 a.path=[];a.stuck=0;a.frame=0;a.frameTime=0;a.wait=rnd(.05,.36);a.moving=false;
 const el=a.el,inner=a.inner;el.dataset.species=id;el.dataset.source=remote?'pokedex':'local';el.dataset.bodyHalf=String(s.half);el.dataset.bodyHeight=String(s.bodyH);el.dataset.radius=String(s.radius);
 inner.style.width=s.w+'px';inner.style.height=s.h+'px';inner.style.backgroundImage='url("'+s.url+'")';render(a);el.classList.add('ready');return true;
}
function tick(t){
 if(!active||!visible()){raf=0;return;}
 raf=requestAnimationFrame(tick);
 if(!last){last=t;return;}
 if(t-last<28)return;
 const dt=Math.min(.09,(t-last)/1000);last=t;
 if(document.hidden||reduced.matches)return;
 for(const a of states){
  if(!a.assigned||!a.s)continue;
  if(a.wait>0){a.wait-=dt;a.moving=false;a.frame=0;render(a);continue;}
  if(!a.path.length){a.path=plan(a);if(!a.path.length){a.stuck++;a.wait=rnd(.25,.6);a.moving=false;render(a);continue;}}
  const [tx,ty]=a.path[0],dx=tx-a.x,dy=ty-a.y,len=Math.hypot(dx,dy);
  if(len<.02){a.path.shift();continue;}
  const amount=Math.min(len,a.speed*dt),nx=a.x+dx/len*amount,ny=a.y+dy/len*amount;
  if(!segment(a,a.x,a.y,nx,ny)||a.stuck<=6&&!spacing(a,nx,ny,true)){a.path=[];a.stuck++;a.wait=rnd(.18,.52);a.moving=false;a.frame=0;render(a);continue;}
  a.x=nx;a.y=ny;a.dir=(Math.round(Math.atan2(dx,dy)*4/Math.PI)+8)%8;
  // The sheet's second half is east→north→west. atan2(x,y) matches PMD rows.
  a.moving=true;a.frameTime+=dt*1000;
  while(a.frameTime>=a.s.dur[a.frame]){a.frameTime-=a.s.dur[a.frame];a.frame=(a.frame+1)%a.s.n;}
  if(amount===len){a.path.shift();if(!a.path.length){a.stuck=0;a.wait=rnd(.35,1.15);}}
  render(a);
 }
}
function deadline(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),ms);})]).finally(()=>clearTimeout(timer));}
async function play(){
 const g=++generation;actors.replaceChildren();
 const batch=ZONES.map(zone=>{const el=document.createElement('div');el.className='title-actor';const inner=document.createElement('i');inner.className='title-creature';el.append(inner);actors.append(el);return {el,inner,zone,x:0,y:0,s:null,assigned:false,path:[],dir:Math.floor(Math.random()*8),frame:0,frameTime:0,wait:0,speed:rnd(11,18),moving:false,stuck:0};});
 states=batch;
 const used=new Set(),claimed=new Set(),end=performance.now()+3500;
 // Select from the public Pokédex first. A visitor is painted exactly once;
 // a slower request never replaces an already visible visitor.
 try{
  if(typeof ttEspecies==='function'&&typeof ttPmdFetch==='function'){
   const all=await deadline(ttEspecies(),1500);if(!stillCurrent(g))return;
   const fish=new Set([72,73,116,117,118,119,129,131,170,171,211,223,224,226,230,318,319,320,321,339,340,349,350,366,367,368,369,370,456,457,458,535,550,592,593,594,602,603,604,690,691,692,693,746,779,846,847,883,902,904,963,964,976,978]);
   const universe=shuffle((Array.isArray(all)?all:[]).filter(r=>Array.isArray(r)&&Number.isInteger(r[0])&&r[5]&1&&r[3]>0&&r[3]<=28&&(!r[6]||/^\d{4}$/.test(r[6]))&&!fish.has(r[0])));
   let cursor=0;
   const next=()=>{while(cursor<universe.length){const r=universe[cursor++];if(r[4]&&!claimed.has(r[0])){claimed.add(r[0]);return r;}}return null;};
   await Promise.all(batch.map(async(a)=>{
    for(let attempt=0;attempt<3&&stillCurrent(g)&&performance.now()<end;attempt++){
     const row=next();if(!row)return;
     try{
      const s=await deadline(remoteSprite(row),Math.max(1,Math.min(1800,end-performance.now())));
      if(!stillCurrent(g))return;
      if(paint(a,s,row[4],true)){used.add(row[0]);return;}
     }catch{}
    }
   }));
  }
 }catch{}
 if(!stillCurrent(g))return;
 // Fall back only for empty slots, from a separate generic reserve. No personal
 // roster, no fade-out/swap, and no duplicate species across remote/local sources.
 const unused=shuffle(FALLBACK).filter(p=>!used.has(p[0]));
 await Promise.all(batch.filter(a=>!a.assigned).map(async(a)=>{
  while(unused.length&&stillCurrent(g)){
   const p=unused.shift();
   try{const s=await reserveSprite(p);if(stillCurrent(g)&&paint(a,s,p[1],false))return;}catch{}
  }
 }));
}
function sync(){const v=visible();if(v&&!active){active=true;layout(false);last=0;play();raf=requestAnimationFrame(tick);}else if(!v&&active){active=false;generation++;cancelAnimationFrame(raf);raf=0;states=[];actors.replaceChildren();}}
new MutationObserver(sync).observe(login,{attributes:true,attributeFilter:['hidden','style']});addEventListener('resize',layout,{passive:true});sync();
})();
