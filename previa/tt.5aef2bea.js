/* Trainer Timeline: aba ativa conforme a rolagem e entrada suave dos cartões */
(function(){
  var tabs=[].slice.call(document.querySelectorAll('.mtab'));
  if(tabs.length&&'IntersectionObserver' in window){
    var map={};tabs.forEach(function(t){map[t.getAttribute('href').slice(1)]=t;});
    var io=new IntersectionObserver(function(es){es.forEach(function(e){
      if(e.isIntersecting){tabs.forEach(function(t){t.classList.remove('on');});var t=map[e.target.id];if(t){t.classList.add('on');t.scrollIntoView({block:'nearest',inline:'nearest'});}}
    });},{rootMargin:'-40% 0px -55% 0px'});
    Object.keys(map).forEach(function(id){var s=document.getElementById(id);if(s)io.observe(s);});
    tabs[0].classList.add('on');
  }
})();
/* Mega evolução: a pedra embaixo do nome troca a sprite */
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.mstone');if(!b)return;
  var on=b.getAttribute('aria-pressed')!=='true',mon=b.closest('.mon'),im=mon&&mon.querySelector('.spr img'),sp=b.parentNode.querySelector('span:not(.chips)');
  b.setAttribute('aria-pressed',on);
  if(im){im.src=on?b.dataset.b:b.dataset.a;im.style.cssText=on?b.dataset.bs:b.dataset.as;mon.classList.add('mflash');setTimeout(function(){mon.classList.remove('mflash');},600);}
  var k=b.dataset.k||'Mega';
  if(sp)sp.textContent=on?(k==='Mega'?'Mega '+b.dataset.n:b.dataset.n+' Gigantamax'):b.dataset.n;
  if(mon)mon.classList.toggle('is-mega',on);
  b.setAttribute('aria-label',(on?'Voltar ao normal: ':(k==='Mega'?'Mega evoluir ':'Gigantamax '))+b.dataset.n);
});

/* Silvally: cada toque no disco troca o tipo (sprite e disco) */
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.mdisc');if(!b)return;
  var f=b.dataset.f.split('~').map(function(x){return x.split('|');}),i=(+b.dataset.i+1)%f.length,c=f[i];
  var mon=b.closest('.mon'),im=mon&&mon.querySelector('.spr img'),sp=b.parentNode.querySelector('span:not(.chips)');
  b.dataset.i=i;b.querySelector('img').src=c[4];b.title='Disco de memória: '+c[1];
  if(im){im.src=c[2];im.style.cssText=c[3];mon.classList.add('mflash');setTimeout(function(){mon.classList.remove('mflash');},400);}
  if(sp)sp.textContent=c[0]==='normal'?b.dataset.n:b.dataset.n+' tipo '+c[1];
});

/* início: lava lamp e, de vez em quando, um Pokémon passa correndo ao fundo */
(function(){
  var bg=document.querySelector('.home .bg');if(!bg)return;
  var lv=document.createElement('div');lv.className='lava';lv.innerHTML='<i></i><i></i><i></i><i></i>';bg.insertBefore(lv,bg.firstChild);
  var list=(bg.dataset.run||'').split(',').filter(Boolean);
  if(!list.length||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  var runs=document.createElement('div');runs.className='runs';runs.setAttribute('aria-hidden','true');bg.parentNode.insertBefore(runs,bg.nextSibling);
  function corre(){
    if(document.hidden)return agenda();
    var im=new Image();im.className='runner';im.alt='';
    im.onload=function(){
      var W=innerWidth,H=innerHeight,s=1.4+Math.random()*.5,w=Math.round(im.naturalWidth*s),h=Math.round(im.naturalHeight*s);
      im.style.width=w+'px';im.style.height=h+'px';
      var y=Math.round(H*(.3+Math.random()*.55)),dir=Math.random()<.5?1:-1,x0=dir>0?-w-20:W+20,x1=dir>0?W+20:-w-20,fl=dir>0?-1:1,
          dur=(W+w)/(90+Math.random()*70)*1000,pulos=Math.max(2,Math.round(dur/380)),fr=[];
      for(var n=0;n<=pulos;n++){var p=n/pulos;fr.push({offset:p,transform:'translate3d('+(x0+(x1-x0)*p)+'px,'+(y-(n%2?10:0))+'px,0) scaleX('+fl+')'});}
      runs.appendChild(im);
      var a=im.animate(fr,{duration:dur,easing:'linear'});
      a.onfinish=function(){im.remove();agenda();};
    };
    im.onerror=agenda;
    im.src=list[Math.floor(Math.random()*list.length)];
  }
  function agenda(){setTimeout(corre,6000+Math.random()*12000);}
  setTimeout(corre,1500);
})();
