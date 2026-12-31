/* PokéRanch opening: map scenery from Campo, no account/roster data.
   Local PMD sheets appear immediately; a bounded sample from the full
   Pokédex can replace those visitors with community PMD sheets on arrival. */
(()=>{'use strict';
const login=document.querySelector('#login-screen'),scene=login?.querySelector('.title-field'),actors=scene?.querySelector('.title-actors');
if(!login||!scene||!actors)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// Feet positions [x, y, strolls]. Portrait shows only the yard between the house and the sign.
const WIDE=[[480,285,0],[422,283,0],[540,214,0],[597,224,1],[642,280,0],[616,190,0]],TALL=[[517,199,0],[552,206,1],[613,190,0],[641,207,0]];
const isTall=()=>login.clientWidth/login.clientHeight<.8;
let slots=isTall()?TALL:WIDE;
const anchor=document.querySelector('.beta-walker-anchor');
const local=(anchor?.dataset.walk||'').split(',').filter(Boolean).map(v=>{
 const p=v.split('|'),id=p[0].split('/').pop().replace(/\.png$/,'');return {id,walk:p[0],ww:+p[1],wh:+p[2],wn:+p[3],idle:p[4],iw:+p[5],ih:+p[6],in:+p[7],ms:+p[8]};
}).filter(p=>p.ww&&p.wh&&p.wn&&p.iw&&p.ih&&p.in&&!/^(carvanha|clawitzer|wishiwashi|miraidon|darmanitan|cetitan|mamoswine|melmetal|kingambit|salamence)/.test(p.id));
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function layout(){const w=login.clientWidth,h=login.clientHeight;if(!w||!h)return;const portrait=isTall(),s=Math.ceil(Math.max(w/768,h/480)),fit=(v,min)=>Math.round(Math.max(min,Math.min(0,v)));
 // Portrait: the visitors' yard ends right above the wooden sign. Landscape: every visitor stays inside, also on a phone lying down.
 const sign=login.querySelector('.login-logo').getBoundingClientRect().top-login.getBoundingClientRect().top;
 const x=portrait?Math.round(w/2-574*s):fit(Math.min((w-768*s)/2,w-672*s),w-768*s),y=portrait?fit(sign-210*s,h-480*s):fit(Math.min((h-480*s)*.24,h-300*s),h-480*s);
 if(active&&slots!==(portrait?TALL:WIDE)){slots=portrait?TALL:WIDE;play();}
 scene.style.transform='translate('+x+'px,'+y+'px) scale('+s+')';}
let generation=0,active=false;
if(typeof ResizeObserver!=='undefined')new ResizeObserver(layout).observe(login);
login.querySelector('.login-logo').addEventListener('load',layout);
function visible(){return !login.hidden&&login.getClientRects().length>0;}
async function decode(url,isRemote){
 let src=url;
 if(isRemote){const r=await ttPmdFetch(url);src=URL.createObjectURL(await r.blob());}
 try{const im=new Image();im.src=src;await im.decode();return im;}
 finally{if(isRemote)URL.revokeObjectURL(src);}
}
function pack(im,w,h,n,rows,ms){
 if(!Number.isInteger(w)||!Number.isInteger(h)||!Number.isInteger(n)||w<8||h<8||w>104||h>112||n<1||n>40||im.naturalWidth<w*n||rows.some(r=>(r+1)*h>im.naturalHeight))throw Error('sheet');
 const c=document.createElement('canvas');c.width=w*n;c.height=h*rows.length;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
 rows.forEach((r,i)=>ctx.drawImage(im,0,r*h,w*n,h,0,i*h,w*n,h));
 const pixels=ctx.getImageData(0,0,c.width,c.height).data;let bottom=0,top=h;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(pixels[(y*c.width+x)*4+3]>96){bottom=Math.max(bottom,y%h);top=Math.min(top,y%h);}
 if(top>=h)throw Error('empty');
 return {url:c.toDataURL('image/png'),w,h,n,pad:h-1-bottom,ms:Math.max(120,Math.min(8000,ms))};
}
async function localSprite(p,walk){
 const im=await decode(walk?p.walk:p.idle,false);
 const w=walk?p.ww:p.iw,h=walk?p.wh:p.ih,n=walk?p.wn:p.in;
 return pack(im,w,h,n,walk?[2,6]:[0],walk?n*135:n*p.ms);
}
function parseAnimations(xml){
 const doc=new DOMParser().parseFromString(xml,'text/xml');if(doc.querySelector('parsererror'))throw Error('xml');
 const anims={};for(const e of doc.querySelectorAll('Anim')){const t=k=>e.querySelector(k)?.textContent||'',name=t('Name');if(!name)continue;
 const copy=t('CopyOf');anims[name]=copy||{name,w:+t('FrameWidth'),h:+t('FrameHeight'),dur:[...e.querySelectorAll('Durations Duration')].map(d=>+d.textContent)};}
 return name=>{let a=anims[name],i=0;while(typeof a==='string'&&i++<9)a=anims[a];if(!a||typeof a==='string'||!/^[A-Za-z0-9_-]+$/.test(a.name)||!a.dur.length)throw Error('animation');return a;};
}
async function remoteSprite(row,walk){
 const base=ttCorpo({dex:row[0],fm:row[6]||'',shiny:false,f:row[5]});
 const r=await ttPmdFetch(base+'AnimData.xml'),a=parseAnimations(await r.text())(walk?'Walk':'Idle');
 if(a.w>104||a.h>112||a.w<8||a.h<8||a.dur.length>40)throw Error('size');
 const im=await decode(base+a.name+'-Anim.png',true),rows=Math.floor(im.naturalHeight/a.h);
 if(walk&&rows<7)throw Error('walk directions');
 const d=a.dur.reduce((x,y)=>x+(Number.isFinite(y)&&y>0?y:8),0);
 return pack(im,a.w,a.h,a.dur.length,walk?[2,6]:[rows>=8?1:0],d*1000/60);
}
function paint(el,s,slot,id,remote){
 const inner=el.firstElementChild;el.dataset.species=id;el.dataset.source=remote?'pokedex':'local';inner.style.width=s.w+'px';inner.style.height=s.h+'px';
 inner.style.backgroundImage='url("'+s.url+'")';inner.style.setProperty('--title-count',s.n);inner.style.setProperty('--title-end',-s.w*s.n+'px');inner.style.setProperty('--title-time',s.ms+'ms');inner.style.setProperty('--title-pad',s.pad+'px');inner.style.setProperty('--title-row',-s.h+'px');
 el.classList.toggle('title-walking',!!slot[2]&&!reduced.matches);
 el.classList.add('ready');
}
function stillCurrent(g){return g===generation&&visible();}
async function play(){
 const g=++generation;actors.replaceChildren();
 const placed=slots.map(slot=>{const e=document.createElement('div');e.className='title-actor';e.style.left=slot[0]+'px';e.style.top=slot[1]+'px';e.style.zIndex=slot[1];const i=document.createElement('i');i.className='title-creature';e.append(i);actors.append(e);return e;});
 const choices=shuffle(local).slice(0,slots.length);const ids=new Set(choices.map(p=>p.id.replace(/-s$/,'')));
 // The local lottery does not wait for the network and is independent of the player's Pokémon.
 const ready=Promise.all(choices.map(async(p,i)=>{
  try{const s=await localSprite(p,!!slots[i][2]);if(stillCurrent(g))paint(placed[i],s,slots[i],p.id,false);}catch{}
 }));
 // Broaden the selection to the universal Pokédex, with only six image requests
 // at a time, and up to two retries per missing species. No sprites are fetched for
 // authenticated screens. Very large species and aquatic-only fish are skipped
 // to fit this dry Campo scene; all small/medium species and forms can be chosen.
 await new Promise(r=>setTimeout(r,600));
 if(!stillCurrent(g)||typeof ttEspecies!=='function'||typeof ttPmdFetch!=='function')return;
 try{
  const fish=new Set([72,73,116,117,118,119,129,131,170,171,211,223,224,226,230,318,319,320,321,339,340,349,350,366,367,368,369,370,456,457,458,535,550,592,593,594,602,603,604,690,691,692,693,746,779,846,847,883,902,904,963,964,976,978]);
  const all=await ttEspecies();if(!stillCurrent(g)||!Array.isArray(all))return;
  const universe=shuffle(all.filter(r=>Array.isArray(r)&&Number.isInteger(r[0])&&r[5]&1&&r[3]>0&&r[3]<=28&&(!r[6]||/^\d{4}$/.test(r[6]))&&!fish.has(r[0])));
  let cursor=0;const selected=new Set();
  const next=()=>{while(cursor<universe.length){const r=universe[cursor++],id=String(r[4]||'');if(id&&!ids.has(id)&&!selected.has(r[0])){selected.add(r[0]);return r;}}return null;};
  await ready;
  await Promise.all(placed.map(async(el,i)=>{
   for(let attempt=0;attempt<3&&stillCurrent(g);attempt++){
    const row=next();if(!row)return;
    try{
     const s=await Promise.race([remoteSprite(row,!!slots[i][2]),new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),9000))]);
     if(!stillCurrent(g))return;const id=row[4];if([...actors.children].some(other=>other!==el&&other.dataset.species===id))continue;
     el.classList.remove('ready');await new Promise(r=>setTimeout(r,reduced.matches?0:250));if(stillCurrent(g))paint(el,s,slots[i],id,true);return;
    }catch{}
   }
  }));
 }catch{}
}
function sync(){const v=visible();if(v&&!active){slots=isTall()?TALL:WIDE;active=true;layout();play();}else if(!v&&active){active=false;generation++;actors.replaceChildren();}}
new MutationObserver(sync).observe(login,{attributes:true,attributeFilter:['hidden','style']});addEventListener('resize',layout,{passive:true});sync();
})();
