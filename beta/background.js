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
     el.style.setProperty('--mascot-frames',frames);el.style.setProperty('--mascot-time',frames*ms+'ms');el.style.setProperty('--mascot-end',(-w*frames*k)+'px');
   });
 });
})();
