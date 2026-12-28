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

/* início: alguns Pokémon do time passeando pela página, atrás do conteúdo, com a animação de andar (PMD);
   andam em uma das 8 direções, às vezes param, e de tempos em tempos um vai embora e outro chega */
(function(){
  var h=document.querySelector('.home .hero[data-walk]');if(!h||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var l=h.dataset.walk.split(',').filter(Boolean).map(function(x){var p=x.split('|');return {u:p[0],w:+p[1],h:+p[2],n:+p[3],iu:p[4],iw:+p[5],ih:+p[6],in_:+p[7],ims:+p[8]};});
  if(l.length<4)return;
  var bg=document.querySelector('.home .bg'),lay=document.createElement('div');lay.className='walkers';lay.setAttribute('aria-hidden','true');
  (bg&&bg.parentNode?bg.parentNode.insertBefore(lay,bg.nextSibling):document.body.appendChild(lay));
  var D=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]],quantos=innerWidth<600?3:5,ws=[],usados={};
  function k(){return innerWidth<600?1.5:2;}
  function sorteia(){var s,t=0;do{s=l[Math.floor(Math.random()*l.length)];t++}while(usados[s.u]&&t<40);usados[s.u]=1;return s;}
  function novo(){
    var s=sorteia(),el=document.createElement('i'),z=k();el.className='wk';lay.appendChild(el);
    var W={s:s,el:el,z:z,x:Math.random()*(innerWidth-s.w*z),y:innerHeight*(.25+Math.random()*.7)-s.h*z,d:Math.floor(Math.random()*8),f:0,ft:0,para:0,muda:2+Math.random()*4,v:26+Math.random()*16,vai:0};
    var im=new Image();im.onload=function(){el.style.opacity='';};im.src=s.u;
    el.style.opacity=0;anda(W);ws.push(W);return W;
  }
  function anda(W){var s=W.s,z=W.z;W.el.style.width=s.w*z+'px';W.el.style.height=s.h*z+'px';W.el.style.backgroundImage='url('+s.u+')';W.el.style.backgroundSize=(s.w*s.n*z)+'px '+(s.h*8*z)+'px';W.parado=0;}
  function para(W){var s=W.s,z=W.z,lado=D[W.d][0]<0?1:0;W.el.style.width=s.iw*z+'px';W.el.style.height=s.ih*z+'px';W.el.style.backgroundImage='url('+s.iu+')';W.el.style.backgroundSize=(s.iw*s.in_*z)+'px '+(s.ih*2*z)+'px';W.parado=1;W.lado=lado;W.f=0;}
  function desenha(W){
    var s=W.s,z=W.z,el=W.el;
    if(W.parado){el.style.backgroundPosition=(-W.f*s.iw*z)+'px '+(-W.lado*s.ih*z)+'px';el.style.transform='translate3d('+Math.round(W.x+(s.w-s.iw)*z/2)+'px,'+Math.round(W.y+(s.h-s.ih)*z)+'px,0)';}
    else{el.style.backgroundPosition=(-W.f*s.w*z)+'px '+(-W.d*s.h*z)+'px';el.style.transform='translate3d('+Math.round(W.x)+'px,'+Math.round(W.y)+'px,0)';}
  }
  for(var i=0;i<quantos;i++)novo();
  var t0=performance.now();
  function passo(t){
    var dt=Math.min(.1,(t-t0)/1000);t0=t;
    if(!document.hidden){
      for(var i=ws.length-1;i>=0;i--){var W=ws[i],s=W.s,z=W.z;
        W.ft+=dt;var fr=W.parado?s.ims/1000:.11;if(W.ft>=fr){W.ft=0;W.f=(W.f+1)%(W.parado?s.in_:s.n);}
        if(W.parado){W.para-=dt;if(W.para<=0){anda(W);W.muda=2+Math.random()*4;}}
        else{
          var dd=D[W.d],m=dd[0]&&dd[1]?.7071:1;W.x+=dd[0]*m*W.v*dt;W.y+=dd[1]*m*W.v*dt;W.muda-=dt;
          var mx=innerWidth-s.w*z,my=innerHeight-s.h*z,fora=W.x<-4||W.x>mx+4||W.y<innerHeight*.15||W.y>my+4;
          if(W.vai){if(W.x<-s.w*z-20||W.x>innerWidth+20||W.y<-s.h*z-20||W.y>innerHeight+20){W.el.remove();delete usados[s.u];ws.splice(i,1);novo();continue;}}
          else if(fora){W.x=Math.max(-4,Math.min(mx+4,W.x));W.y=Math.max(innerHeight*.15,Math.min(my+4,W.y));var cx=innerWidth/2-W.x,cy=innerHeight*.6-W.y;W.d=[2,1,0,7,6,5,4,3][Math.round((Math.atan2(cy,cx)/Math.PI*4+8))%8];W.muda=1.5+Math.random()*3;}
          else if(W.muda<=0){if(Math.random()<.35){W.para=1.5+Math.random()*3;para(W);}else{W.d=(W.d+[1,-1,2,-2,0][Math.floor(Math.random()*5)]+8)%8;W.muda=2+Math.random()*4;}}
        }
        desenha(W);
      }
    }
    requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
  setInterval(function(){if(document.hidden||!ws.length)return;var cand=ws.filter(function(w){return !w.vai});if(!cand.length)return;var W=cand[Math.floor(Math.random()*cand.length)];if(W.parado)anda(W);W.vai=1;W.d=W.x<innerWidth/2?6:2;},14000);
})();

/* Rancho: em cada área, os Pokémon dela andam dentro do cenário, param às vezes e mostram o apelido ao toque */
(function(){
  var zs=document.querySelectorAll('.rancho .zona[data-mons]');if(!zs.length)return;
  var calmo=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]],todos=[];
  zs.forEach(function(z){
    var l=z.dataset.mons.split(',').filter(Boolean).map(function(x){var p=x.split('|');return {u:p[0],w:+p[1],h:+p[2],n:+p[3],iu:p[4],iw:+p[5],ih:+p[6],in_:+p[7],ims:+p[8],rot:p[9]};});
    var chao=+z.dataset.chao||.45,vis=false,ws=[];
    z.style.minHeight=Math.round((innerWidth<600?200:250)+l.length*(innerWidth<600?16:12))+'px';
    var cam=document.createElement('div');cam.className='cam';z.appendChild(cam);
    function k(){return innerWidth<600?1.5:2;}
    l.forEach(function(s,i){
      var el=document.createElement('button');el.type='button';el.className='rk';el.setAttribute('aria-label',s.rot);
      var tag=document.createElement('span');tag.className='tag';tag.textContent=s.rot;el.appendChild(tag);cam.appendChild(el);
      var W={s:s,el:el,tag:tag,z:k(),x:0,y:0,d:Math.floor(Math.random()*8),f:0,ft:0,para:0,muda:1+Math.random()*4,v:18+Math.random()*14,ok:false};
      el.addEventListener('click',function(){z.querySelectorAll('.rk.on').forEach(function(o){if(o!==el)o.classList.remove('on')});el.classList.toggle('on');tag.style.marginLeft='0px';if(el.classList.contains('on')){var a=tag.getBoundingClientRect(),b=z.getBoundingClientRect(),dx=0;if(a.right>b.right-8)dx=b.right-8-a.right;if(a.left+dx<b.left+8)dx=b.left+8-a.left;tag.style.marginLeft=dx+'px';}clearTimeout(W.tt);W.tt=setTimeout(function(){el.classList.remove('on')},3500);});
      ws.push(W);todos.push(W);
    });
    function limites(W){var s=W.s,zz=W.z,r=cam.getBoundingClientRect();return {x0:0,x1:Math.max(0,r.width-s.w*zz),y0:r.height*chao-s.h*zz*.6,y1:Math.max(r.height*chao,r.height-s.h*zz)};}
    function anda(W){var s=W.s,zz=W.z,e=W.el;e.style.width=s.w*zz+'px';e.style.height=s.h*zz+'px';e.style.backgroundImage='url('+s.u+')';e.style.backgroundSize=(s.w*s.n*zz)+'px '+(s.h*8*zz)+'px';W.parado=0;W.f=0;}
    function para(W){var s=W.s,zz=W.z,e=W.el;e.style.width=s.iw*zz+'px';e.style.height=s.ih*zz+'px';e.style.backgroundImage='url('+s.iu+')';e.style.backgroundSize=(s.iw*s.in_*zz)+'px '+(s.ih*2*zz)+'px';W.parado=1;W.lado=D[W.d][0]<0?1:0;W.f=0;}
    function desenha(W){var s=W.s,zz=W.z,e=W.el;
      if(W.parado){e.style.backgroundPosition=(-W.f*s.iw*zz)+'px '+(-W.lado*s.ih*zz)+'px';e.style.transform='translate3d('+Math.round(W.x+(s.w-s.iw)*zz/2)+'px,'+Math.round(W.y+(s.h-s.ih)*zz)+'px,0)';}
      else{e.style.backgroundPosition=(-W.f*s.w*zz)+'px '+(-W.d*s.h*zz)+'px';e.style.transform='translate3d('+Math.round(W.x)+'px,'+Math.round(W.y)+'px,0)';}
      e.style.zIndex=Math.round(W.y+s.h*zz);}
    function inicia(){ws.forEach(function(W,i){var L=limites(W);W.x=L.x0+Math.random()*(L.x1-L.x0);W.y=L.y0+Math.random()*(L.y1-L.y0);if(Math.random()<.4){W.para=1+Math.random()*3;para(W);}else anda(W);W.ok=true;desenha(W);});}
    inicia();
    z._passo=function(dt){if(!vis)return;
      ws.forEach(function(W){var s=W.s,zz=W.z;
        W.ft+=dt;var fr=W.parado?s.ims/1000:.12;if(W.ft>=fr){W.ft=0;W.f=(W.f+1)%(W.parado?s.in_:s.n);}
        if(W.parado){W.para-=dt;if(W.para<=0){anda(W);W.muda=2+Math.random()*4;}}
        else{var dd=D[W.d],m=dd[0]&&dd[1]?.7071:1,L=limites(W);W.x+=dd[0]*m*W.v*dt;W.y+=dd[1]*m*W.v*dt;W.muda-=dt;
          if(W.x<L.x0||W.x>L.x1||W.y<L.y0||W.y>L.y1){W.x=Math.max(L.x0,Math.min(L.x1,W.x));W.y=Math.max(L.y0,Math.min(L.y1,W.y));var cx=(L.x0+L.x1)/2-W.x,cy=(L.y0+L.y1)/2-W.y;W.d=[2,1,0,7,6,5,4,3][Math.round(Math.atan2(cy,cx)/Math.PI*4+8)%8];W.muda=1+Math.random()*3;}
          else if(W.muda<=0){if(Math.random()<.4){W.para=1.5+Math.random()*3.5;para(W);}else{W.d=(W.d+[1,-1,2,-2,0][Math.floor(Math.random()*5)]+8)%8;W.muda=2+Math.random()*4;}}}
        desenha(W);});};
    if('IntersectionObserver' in window)new IntersectionObserver(function(e){vis=e[0].isIntersecting;},{rootMargin:'80px'}).observe(z);else vis=true;
    addEventListener('resize',function(){ws.forEach(function(W){W.z=k();W.parado?para(W):anda(W);});});
  });
  if(calmo)return;
  var t0=performance.now();
  (function passo(t){var dt=Math.min(.1,(t-t0)/1000);t0=t;if(!document.hidden)zs.forEach(function(z){z._passo&&z._passo(dt);});requestAnimationFrame(passo);})(t0);
})();

/* Reserva do Professor Willow: mapa único; cada Pokémon anda no seu habitat, desvia de obstáculos,
   some atrás de árvores e casas, os do Lago nadam e os voadores alternam entre voar e pousar */
(function(){
  var el=document.getElementById('reserva-dados');if(!el)return;
  var D=JSON.parse(el.textContent),box=document.querySelector('.reserva .mapa-box'),mapa=box.querySelector('.mapa'),T=D.t,u=D.u;
  var calmo=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var S=1;function escala(s){S=s;mapa.style.transform='scale('+s+')';mapa.parentNode.style.setProperty('--s',s);ajusta();}
  var cod=D.cod,inv={};for(var k in cod)inv[cod[k]]=k;
  function areaDe(cx,cy){var r=D.area[cy];return r?inv[r[cx]]:null;}
  function chao(cx,cy){var r=D.andar[cy];return r?r[cx]:'#';}
  // objetos, com profundidade pela linha do chão
  D.objs.forEach(function(o){var t=D.tam[o[0]],d=document.createElement('div');d.className='ob';d.style.cssText='left:'+o[1]+'px;top:'+o[2]+'px;width:'+t[0]+'px;height:'+t[1]+'px;background-image:url('+u+'img/reserva/o/'+o[0]+'.png);z-index:'+(o[3]|0);mapa.appendChild(d);});
  // fios da usina
  var NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg');sv.setAttribute('class','fios');sv.setAttribute('width',D.w);sv.setAttribute('height',D.h);
  D.fios.forEach(function(f){var p=document.createElementNS(NS,'path'),mx=(f[0]+f[2])/2,my=(f[1]+f[3])/2+10;p.setAttribute('d','M'+f[0]+' '+f[1]+' Q'+mx+' '+my+' '+f[2]+' '+f[3]);sv.appendChild(p);});
  mapa.appendChild(sv);
  // placas das áreas
  D.placas.forEach(function(p){var d=document.createElement('div');d.className='placa'+(p[1]==='centro'?' grande':'');d.textContent=p[0];d.style.left=p[2]+'px';d.style.top=p[3]+'px';d.id='area-'+p[1];mapa.appendChild(d);});
  // lava que brilha
  D.lava.forEach(function(l){var d=document.createElement('div');d.className='brilho';d.style.cssText='left:'+l[0]+'px;top:'+l[1]+'px;width:'+l[2]+'px;height:'+l[3]+'px';mapa.appendChild(d);});
  var DIR=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];
  function dirDe(vx,vy){return [2,1,0,7,6,5,4,3][Math.round(Math.atan2(vy,vx)/Math.PI*4+8)%8];}
  var celulas={};
  for(var y=0;y<D.area.length;y++)for(var x=0;x<D.area[y].length;x++){var a=inv[D.area[y][x]],c=D.andar[y][x];if(c==='#')continue;(celulas[a]=celulas[a]||{t:[],a:[]})[c==='~'?'a':'t'].push([x,y]);}
  var terra=[];for(var a in celulas)if(a!=='lago')terra=terra.concat(celulas[a].t);
  function sorteia(l){return l[Math.floor(Math.random()*l.length)];}
  var ws=[];
  D.mons.forEach(function(m){
    var b=document.createElement('button');b.type='button';b.className='rk';b.setAttribute('aria-label',m.r);b.style.transformOrigin='50% 100%';b.style.setProperty('--ik',1/(m.k||1));
    var tag=document.createElement('span');tag.className='tag';tag.textContent=m.r;b.appendChild(tag);
    var on=document.createElement('i');on.className='onda';b.appendChild(on);
    mapa.appendChild(b);
    var W={m:m,el:b,tag:tag,voa:m.a==='ceu',nada:false,x:0,y:0,d:0,f:0,ft:0,st:'para',tt:2,alt:0,vis:true};
    if(W.voa){var sb=document.createElement('i');sb.className='sombra';mapa.appendChild(sb);W.sb=sb;}
    b.addEventListener('click',function(e){e.stopPropagation();mapa.querySelectorAll('.rk.on').forEach(function(o){if(o!==b)o.classList.remove('on');});b.classList.toggle('on');clearTimeout(W.to);W.to=setTimeout(function(){b.classList.remove('on');},3500);});
    var lista=W.voa?terra:(celulas[m.a]?(W.nada?celulas[m.a].t.concat(celulas[m.a].a):celulas[m.a].t):terra);
    W.lista=lista;W.r=Math.max(4,(m.lw||20)*(m.k||1)*.32);for(var tn=0;tn<60;tn++){var c=sorteia(lista);W.x=c[0]*T+T/2;W.y=c[1]*T+T-3;if(W.voa||livre(W,W.x,W.y))break;}
    if(W.voa&&Math.random()<.6){W.st='voo';W.alt=46;W.tt=4+Math.random()*8;}
    ws.push(W);
  });
  var MK=D.m,mb=atob(MK.b),MB=new Uint8Array(mb.length);for(var i=0;i<mb.length;i++)MB[i]=mb.charCodeAt(i);
  function tapado(px,py){var gx=Math.floor(px/MK.g),gy=Math.floor(py/MK.g);if(gx<0||gy<0||gx>=MK.mw||gy>=MK.mh)return true;var n=gy*MK.mw+gx;return (MB[n>>3]>>(7-(n&7)))&1;}
  function livre(W,px,py){var r=W.r;return !tapado(px,py)&&!tapado(px-r,py)&&!tapado(px+r,py)&&!tapado(px,py-r*.6)&&!tapado(px-r*.7,py-r*.5)&&!tapado(px+r*.7,py-r*.5);}
  function pode(W,px,py){if((!W.voa||W.alt<=0)&&!livre(W,px,py))return false;var cx=Math.floor(px/T),cy=Math.floor(py/T);if(cx<0||cy<0||cx>=D.area[0].length||cy>=D.area.length)return false;var c=chao(cx,cy);if(c==='#')return false;if(c==='~'&&!W.nada)return false;
    if(!W.voa){var a=areaDe(cx,cy);if(a!==W.m.a&&!(W.m.a==='ceu'))return false;}return true;}
  function folha(W){var m=W.m,e=W.el,s,st=W.st;
    if(st==='para'){s=m.i;e.style.width=s[1]+'px';e.style.height=s[2]+'px';e.style.backgroundImage='url('+s[0]+')';e.style.backgroundSize=(s[1]*s[3])+'px '+(s[2]*2)+'px';W.lado=DIR[W.d][0]<0?1:0;}
    else if(st==='voo'&&m.f){s=m.f;e.style.width=s[1]+'px';e.style.height=s[2]+'px';e.style.backgroundImage='url('+s[0]+')';e.style.backgroundSize=(s[1]*s[3])+'px '+(s[2]*8)+'px';}
    else{s=m.w;e.style.width=s[1]+'px';e.style.height=s[2]+'px';e.style.backgroundImage='url('+s[0]+')';e.style.backgroundSize=(s[1]*s[3])+'px '+(s[2]*8)+'px';}
    W.s=s;W.f=0;}
  function alvo(W){for(var k=0;k<30;k++){var c=sorteia(W.lista),tx=c[0]*T+T/2,ty=c[1]*T+T-3,dx=tx-W.x,dy=ty-W.y,dd=Math.hypot(dx,dy);
      if(dd<8)continue;if(!W.voa&&dd>T*9){tx=W.x+dx/dd*T*9;ty=W.y+dy/dd*T*9;}if((!W.voa||W.alt<=0)&&!pode(W,tx,ty))continue;W.tx=tx;W.ty=ty;return true;}return false;}
  ws.forEach(function(W){folha(W);});
  var vx0=0,vy0=0,vw=0,vh=0;function ajusta(){vx0=box.scrollLeft/S;vy0=box.scrollTop/S;vw=box.clientWidth/S;vh=box.clientHeight/S;}
  box.addEventListener('scroll',ajusta,{passive:true});addEventListener('resize',ajusta);
  function desenha(W){var e=W.el,s=W.s,fx=W.f*s[1],fy;
    if(W.st==='para')fy=W.lado*s[2];else fy=W.d*s[2];
    e.style.backgroundPosition=(-fx)+'px '+(-fy)+'px';
    var agua=W.nada&&chao(Math.floor(W.x/T),Math.floor(W.y/T))==='~';
    if(agua!==W.agua){W.agua=agua;e.classList.toggle('nadando',agua);}
    var px=Math.round(W.x-s[1]/2),py=Math.round(W.y-s[2]+(agua?s[2]*.42:0)-W.alt);
    e.style.transform='translate3d('+px+'px,'+py+'px,0)'+(W.m.k>1?' scale('+W.m.k+')':'');
    e.style.zIndex=W.voa&&W.alt>4?9000:Math.round(W.y);
    if(W.sb){W.sb.style.transform='translate3d('+Math.round(W.x-12)+'px,'+Math.round(W.y-4)+'px,0)';W.sb.style.opacity=Math.min(.5,W.alt/60)+'';}}
  function passo(W,dt){
    var s=W.s,fr=W.st==='para'?(W.m.i[4]/1000):.12;W.ft+=dt;if(W.ft>=fr){W.ft=0;W.f=(W.f+1)%s[3];}
    W.tt-=dt;
    if(W.st==='para'){if(W.tt<=0){if(alvo(W)){W.st='anda';folha(W);W.tt=6+Math.random()*6;}else W.tt=2;}}
    else if(W.st==='anda'||W.st==='voo'||W.st==='desce'||W.st==='sobe'){
      if(W.st==='desce'){W.alt=Math.max(0,W.alt-dt*30);}
      if(W.st==='sobe'){W.alt=Math.min(46,W.alt+dt*30);if(W.alt>=46){W.st='voo';folha(W);W.tt=6+Math.random()*10;alvoVoo(W);}}
      var dx=W.tx-W.x,dy=W.ty-W.y,dd=Math.hypot(dx,dy),v=W.st==='anda'?(W.nada&&W.agua?18:24):46;
      if(dd<2){
        if(W.st==='voo'){if(W.tt<=0){W.st='desce';}else alvoVoo(W);}
        else if(W.st==='desce'){if(W.alt<=0){W.st='para';folha(W);W.tt=3+Math.random()*5;W.pousos=(W.pousos||0)+1;}}
        else{W.st='para';folha(W);W.tt=1.5+Math.random()*4;}
        return;}
      var nx=W.x+dx/dd*v*dt,ny=W.y+dy/dd*v*dt;
      if(W.st==='anda'&&!pode(W,nx,ny)){if(!alvo(W)){W.st='para';folha(W);W.tt=1.5;}return;}
      var nd=dirDe(dx,dy);if(nd!==W.d){W.d=nd;}
      W.x=nx;W.y=ny;
      if(W.st==='anda'&&W.tt<=0&&W.voa){W.st='sobe';folha(W);}
    }
    if(W.voa&&W.st==='para'&&W.tt<=0&&W.pousos&&Math.random()<.5){W.st='sobe';W.pousos=0;folha(W);}
  }
  function alvoVoo(W){var c=sorteia(terra);W.tx=c[0]*T+T/2;W.ty=c[1]*T+T-3;if(W.st==='desce'||W.tt<=0){}}
  // ao terminar o voo, escolhe um lugar livre para pousar
  var _passo=passo;passo=function(W,dt){if(W.st==='voo'&&W.tt<=0&&!W.pouso){for(var q=0;q<40;q++){var c=sorteia(terra);W.tx=c[0]*T+T/2;W.ty=c[1]*T+T-3;if(livre(W,W.tx,W.ty))break;}W.pouso=1;W.st='desce';W.tt=0;}
    if(W.st!=='voo'&&W.st!=='desce')W.pouso=0;_passo(W,dt);};
  ws.forEach(function(W){if(W.st==='voo')alvoVoo(W);desenha(W);});
  // botões das áreas e zoom
  function vai(a){var p=document.getElementById('area-'+a);if(!p)return;var x=parseFloat(p.style.left)*S-box.clientWidth/2,y=parseFloat(p.style.top)*S-box.clientHeight/2+40;box.scrollTo({left:x,top:y,behavior:'smooth'});}
  document.querySelectorAll('.reserva .ir').forEach(function(b){b.addEventListener('click',function(){vai(b.dataset.ir);});});
  var z=document.querySelector('.reserva .zm');z.addEventListener('click',function(){var cx=(box.scrollLeft+box.clientWidth/2)/S,cy=(box.scrollTop+box.clientHeight/2)/S;escala(S===1?2:1);z.setAttribute('aria-pressed',S===2);z.textContent=S===2?'Afastar':'Aproximar';box.scrollLeft=cx*S-box.clientWidth/2;box.scrollTop=cy*S-box.clientHeight/2;ajusta();});
  mapa.addEventListener('click',function(){mapa.querySelectorAll('.rk.on').forEach(function(o){o.classList.remove('on');});});
  escala(1);requestAnimationFrame(function(){vai('centro');setTimeout(ajusta,400);});
  if(calmo)return;
  var t0=performance.now();
  (function loop(t){var dt=Math.min(.1,(t-t0)/1000);t0=t;if(!document.hidden){for(var i=0;i<ws.length;i++){var W=ws[i];passo(W,dt);
      var vis=W.x>vx0-80&&W.x<vx0+vw+80&&W.y>vy0-80&&W.y<vy0+vh+120;if(vis||W.voa)desenha(W);}}requestAnimationFrame(loop);})(t0);
})();
