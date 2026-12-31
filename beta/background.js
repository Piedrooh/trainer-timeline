/* Choose two genuine idle PMD sprites for the banner; leave the remaining
   verified Alpha walking pool to the existing walker runtime. No account data. */
(()=>{
 'use strict';
 const anchor=document.querySelector('.beta-walker-anchor');
 if(!anchor)return;
 const pool=anchor.dataset.walk.split(',').filter(Boolean);
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 const picks=pool.splice(0,2);anchor.dataset.walk=pool.join(',');
 picks.forEach((entry,i)=>{
   const p=entry.split('|'),w=+p[5],h=+p[6],frames=+p[7],ms=+p[8];
   const k=Math.max(1,Math.min(3,Math.round(100/h))),row=i;
   const selectors=i?'.mascot-sprigatito':'.mascot-pikachu';
   document.querySelectorAll(selectors).forEach(el=>{
     el.classList.add('mascot-random');el.style.width=w*k+'px';el.style.height=h*k+'px';
     el.style.backgroundImage='url("'+p[4]+'")';el.style.backgroundRepeat='no-repeat';
     el.style.backgroundSize=(w*frames*k)+'px '+(h*2*k)+'px';el.style.backgroundPosition='0 '+(-row*h*k)+'px';
     // Pés na mesma linha e corpo encostado na borda de fora, qualquer que seja a sobra vazia da folha.
     const im=new Image();im.onload=()=>{try{
       const c=document.createElement('canvas');c.width=w*frames;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,-row*h);
       const d=g.getImageData(0,0,c.width,h).data;let x0=w,x1=-1,y1=-1;
       for(let y=0;y<h;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>96){y1=y;x0=Math.min(x0,x%w);x1=Math.max(x1,x%w);}
       if(y1<0)return;el.style.setProperty('--mascot-y',(h-1-y1)*k+'px');el.style.setProperty('--mascot-x',(i?w-1-x1:-x0)*k+'px');el.style.setProperty('--mascot-body',(x1-x0+1)*k+'px');
     }catch{}};im.src=p[4];
     el.style.setProperty('--mascot-frames',frames);el.style.setProperty('--mascot-time',frames*ms+'ms');el.style.setProperty('--mascot-end',(-w*frames*k)+'px');
   });
 });
})();
