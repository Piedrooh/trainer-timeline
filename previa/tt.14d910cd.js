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

/* início: lava lamp */
(function(){
  var bg=document.querySelector('.home .bg');if(!bg)return;
  var lv=document.createElement('div');lv.className='lava';lv.innerHTML='<i></i><i></i><i></i><i></i>';bg.insertBefore(lv,bg.firstChild);
})();

/* início: dois Pokémon do time frente a frente no topo, parados, só com a animação de espera da própria sprite (PMD);
   de tempos em tempos um some aos poucos e outro do time aparece no lugar */
(function(){
  var h=document.querySelector('.home .hero[data-duo]');if(!h)return;
  var l=h.dataset.duo.split(',').filter(Boolean).map(function(x){var p=x.split('|');return {u:p[0],w:+p[1],h:+p[2],n:+p[3],ms:+p[4]};});if(l.length<3)return;
  var box=document.createElement('div');box.className='duo-bg';box.setAttribute('aria-hidden','true');h.insertBefore(box,h.firstChild);
  var lados=[0,1].map(function(i){var d=document.createElement('i');d.className='pk '+(i?'dr':'dl');box.appendChild(d);return {el:d,f:0,t:0,s:null};}),agora=[-1,-1];
  var calmo=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function sorteia(i){var n;do{n=Math.floor(Math.random()*l.length)}while(n===agora[0]||n===agora[1]);agora[i]=n;return l[n];}
  function desenha(L,i){var s=L.s;if(!s)return;var k=L.k;L.el.style.backgroundPosition=(-L.f*s.w*k)+'px '+(-i*s.h*k)+'px';}
  function poe(i){
    var L=lados[i],s=sorteia(i),im=new Image();
    im.onload=function(){L.el.style.opacity=0;setTimeout(function(){
      var alvo=innerWidth<600?96:150,k=Math.max(2,Math.min(4,Math.round(alvo/s.h)));
      L.s=s;L.k=k;L.f=0;L.el.style.width=s.w*k+'px';L.el.style.height=s.h*k+'px';
      L.el.style.backgroundImage='url('+s.u+')';L.el.style.backgroundSize=(s.w*s.n*k)+'px '+(s.h*2*k)+'px';
      desenha(L,i);clearInterval(L.t);if(!calmo&&s.n>1)L.t=setInterval(function(){if(document.hidden)return;L.f=(L.f+1)%s.n;desenha(L,i);},s.ms);
      L.el.style.opacity='';},700);};
    im.src=s.u;
  }
  poe(0);poe(1);
  var vez=0;setInterval(function(){if(!document.hidden){poe(vez);vez=1-vez;}},9000);
})();
