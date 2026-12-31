/* Conceito do Mapa da reserva. Só leitura e destaque: nada aqui navega, salva ou conhece o rancho. */
(function(){
  var G=window.GRAFO,E=window.EXEMPLO,B=document.documentElement.dataset.base||'',Q=new URLSearchParams(location.search),$=function(s){return document.querySelector(s);};
  var NOMES={centro:'Posto',floresta:'Floresta',campo:'Campo',neve:'Neve',jardim:'Jardim',dojo:'Dojo',usina:'Usina',montanha:'Montanha',escura:'Pântano',lago:'Lago',vale:'Vale dos Dragões',vulcao:'Vulcão',celeiro:'Celeiro'};
  var TEMPO={sol:'Sol',nuvens:'Nuvens',neblina:'Neblina',chuva:'Chuva',tempestade:'Tempestade',neve:'Neve',granizo:'Granizo',areia:'Areia',brasas:'Brasas'};
  var est={cena:Q.get('cena')||'manha',longe:Q.has('longe'),sel:Q.get('sel')||E.atual};
  var comps=E.residents[E.follow],mapa=$('.mapa'),grade=$('.grade'),svg=$('.trilhas'),quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  /* primeira linha da folha = de frente, parado */
  function sprite(id,k){var p=E.sprites[id],s=el('i','sp');s.style.cssText='width:'+p[0]*k+'px;height:'+(p[1]-p[4])*k+'px;background-image:url('+B+'img/pmd/'+id+'.png);background-size:'+p[0]*p[2]*k+'px auto;--fim:-'+p[0]*p[2]*k+'px;animation:'+(quieto?'none':'quadros '+p[2]*p[3]+'ms steps('+p[2]+') infinite');return s;}
  function treinador(k){var s=el('i','sp');s.style.cssText='width:'+24*k+'px;height:'+32*k+'px;background-image:url('+B+'img/reserva/treinador/piedro.png);background-size:'+168*k+'px auto';return s;}
  function nome(id){return E.sprites[id][5]||id.replace(/-s$/,'').replace(/^./,function(c){return c.toUpperCase();});}
  function quem(a){return Object.keys(E.residents).filter(function(i){return E.residents[i].area===a;}).sort(function(x,y){return (y===E.follow)-(x===E.follow);});}
  function tempo(a){return E.clima(est.cena)[a];}
  function icone(t){var i=el('i','clima '+t);return i;}
  function conta(n){return n===0?'ninguém':n===1?'1 morador':n+' moradores';}

  function monta(){
    comps.area=est.longe?'jardim':E.atual;grade.textContent='';
    /* ordem do teclado: a mesma da lista do rancho */
    ['centro','floresta','campo','neve','jardim','dojo','usina','montanha','escura','lago','vale','vulcao','celeiro'].forEach(function(a){
      var c=G[a],n=quem(a).length,t=tempo(a),b=el('button','hab'),im=new Image();b.type='button';b.dataset.a=a;b.style.gridArea=c.l+'/'+c.c;b.setAttribute('aria-pressed',String(a===est.sel));
      im.alt='';im.src=B+c.mini;var q=el('span','foto');q.appendChild(im);b.appendChild(q);
      if(t)b.appendChild(icone(t));
      b.appendChild(el('span','n'+(n?'':' zero'),n));b.appendChild(el('strong','',NOMES[a]));
      var aqui=a===E.atual,com=a===comps.area;
      if(aqui||com){b.classList.add(aqui?'aqui':'com');var m=el('span','marca');if(aqui)m.appendChild(treinador(1));if(com)m.appendChild(sprite(E.follow,1));b.appendChild(m);}
      b.setAttribute('aria-label',[NOMES[a],t&&TEMPO[t].toLowerCase(),conta(n),aqui&&'você está aqui',com&&'seu companheiro está aqui'].filter(Boolean).join(', '));
      b.onclick=function(){est.sel=a;marca();};grade.appendChild(b);});
    marca();}
  function marca(){grade.querySelectorAll('.hab').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.a===est.sel));});ficha();trilhas();}

  function ficha(){var a=est.sel,f=$('.ficha'),t=tempo(a),l=quem(a);f.textContent='';
    var h=el('h2','',NOMES[a]),p=el('p','');if(t){p.appendChild(icone(t));p.appendChild(el('span','',TEMPO[t]));}p.appendChild(el('span','',l.length?conta(l.length):'Ninguém por aqui agora'));f.appendChild(h);f.appendChild(p);
    if(l.length){var u=el('ul','gente');l.forEach(function(i){var x=el('li','');var s=el('span','palco');s.appendChild(sprite(i,1));x.appendChild(s);x.appendChild(el('small','',nome(i)));if(i===E.follow)x.className='com';u.appendChild(x);});f.appendChild(u);}}

  /* a trilha sai da borda de cada miniatura no mesmo ponto em que sai do mapa de verdade */
  function ponta(a,lado){var b=grade.querySelector('[data-a='+a+'] .foto'),o=mapa.getBoundingClientRect(),r=b.getBoundingClientRect(),s=G[a].saidas[lado],k=Math.max(r.width/144,r.height/85),px=parseFloat(getComputedStyle(b.firstChild).objectPosition)/100;
    var x=s[1]*144*k-(144*k-r.width)*px,y=s[2]*85*k-(85*k-r.height)*.5;x=Math.min(r.width-12,Math.max(12,x));y=Math.min(r.height-12,Math.max(12,y));
    if(lado==='L')x=2;if(lado==='R')x=r.width-2;if(lado==='T')y=2;if(lado==='B')y=r.height-2;return [r.left-o.left+x,r.top-o.top+y];}
  function trilhas(){var o=mapa.getBoundingClientRect(),h=['','',''];svg.setAttribute('viewBox','0 0 '+o.width+' '+o.height);
    Object.keys(G).forEach(function(a){['R','B'].forEach(function(l){var s=G[a].saidas[l];if(!s)return;var v=G[s[0]].saidas,w=Object.keys(v).filter(function(k){return v[k][0]===a;})[0],p=ponta(a,l),q=ponta(s[0],w),d;
      if(l==='R'){var mx=(p[0]+q[0])/2;d='M'+p+'L'+[mx,p[1]]+' '+[mx,q[1]]+' '+q;}else{var my=(p[1]+q[1])/2;d='M'+p+'L'+[p[0],my]+' '+[q[0],my]+' '+q;}
      var on=a===est.sel||s[0]===est.sel,L='<path data-t="'+a+'-'+s[0]+'" d="'+d+'" class="';h[0]+=L+'borda'+(on?' on':'')+'"/>';h[1]+=L+'chao'+(on?' on':'')+'"/>';});});svg.innerHTML=h.join('');}

  (function(){var l=$('.legenda');function li(x,t){var i=el('li','');i.appendChild(x);i.appendChild(document.createTextNode(t));l.appendChild(i);}
    li(treinador(.75),'Você');li(sprite(E.follow,.6),'Companheiro');li(el('span','n','8'),'Moradores');})();
  if(Q.has('dentro'))document.documentElement.classList.add('dentro');   /* só para montar a imagem de onde o mapa abre */
  if(Q.has('limpo'))document.documentElement.classList.add('limpo');
  else{var bar=$('.cenas');[['manha','Manhã'],['bom','Sol'],['fechado','Tempo fechado']].forEach(function(c){var b=el('button','',c[1]);b.type='button';b.setAttribute('aria-pressed',String(est.cena===c[0]));b.onclick=function(){est.cena=c[0];bar.querySelectorAll('[data-c]').forEach(function(x){x.setAttribute('aria-pressed',String(x===b));});monta();};b.dataset.c=c[0];bar.appendChild(b);});
    var z=el('button','','Companheiro longe');z.type='button';z.setAttribute('aria-pressed',String(est.longe));z.onclick=function(){est.longe=!est.longe;z.setAttribute('aria-pressed',String(est.longe));monta();};bar.appendChild(z);}
  monta();var ro=new ResizeObserver(trilhas);ro.observe(mapa);
})();
