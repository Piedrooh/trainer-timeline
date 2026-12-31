/* painel da página de teste dos ataques: põe o Pokémon certo te seguindo, no mapa e na hora em que o ataque serve */
(function(){var A={'sunny-day':['Sunny Day','centro',10,'chuva'],'rain-dance':['Rain Dance','jardim',10],'blizzard':['Blizzard','campo',10],'defog':['Defog','floresta',7,'neblina'],'tailwind':['Tailwind','campo',10],'protect':['Protect','usina',10,'chuva'],'water-sport':['Water Sport','vale',11],'eruption':['Eruption','neve',10],'flash':['Flash','escura',22],'will-o-wisp':['Will-O-Wisp','centro',22],'follow-me':['Follow Me','campo',10],'ember':['Ember','campo',18.6],'swift':['Swift','campo',10],'teleport':['Teleport','dojo',10],'dig':['Dig','vale',10],'helping-hand':['Helping Hand','dojo',10],'bulk-up':['Bulk Up','dojo',10],'swords-dance':['Swords Dance','dojo',10],'sing':['Sing','vale',10],'heal-bell':['Heal Bell','campo',10],'cotton-spore':['Cotton Spore','campo',10],'wish':['Wish','floresta',22],'charge':['Charge','usina',11],'magnet-rise':['Magnet Rise','usina',10]},
E={'bubble':['Bubble','lago',10],'uproar':['Uproar','floresta',12],'petal-dance':['Petal Dance','floresta',10],'worry-seed':['Worry Seed','floresta',10,0,['greninja']],'gust':['Gust','campo',10],'roost':['Roost','campo',18.5],'calm-mind':['Calm Mind','jardim',9],'lucky-chant':['Lucky Chant','jardim',10],'howl':['Howl','usina',18.5,0,['lycanroc-dusk','lucario-s']],'dragon-dance':['Dragon Dance','vale',10]};
var Q=new URLSearchParams(location.search),n=Q.get('teste'),c=A[n]||E[n],T=window.TESTE;
var st=document.createElement('style');st.textContent='.pt{position:fixed;right:10px;bottom:10px;z-index:99999;max-width:min(330px,calc(100vw - 20px));background:#fff;color:#173f3a;border-radius:14px;box-shadow:0 4px 18px rgba(0,40,30,.35);font:600 14px/1.35 "M PLUS Rounded 1c",system-ui,sans-serif}.pt summary{padding:11px 16px;cursor:pointer;list-style:none;color:#0f7a6c;font-weight:800}.pt summary::-webkit-details-marker{display:none}.pt div{padding:0 16px 14px;display:grid;gap:9px}.pt select,.pt button{font:inherit;min-height:42px;border-radius:10px;border:1px solid #b9d8d1;padding:0 10px;background:#fff;color:inherit;width:100%}.pt button{background:#0f7a6c;color:#fff;border:0;font-weight:800;cursor:pointer}.pt p{margin:0}.pt a{color:#0f7a6c}';document.head.appendChild(st);
var d=document.createElement('details');d.className='pt';d.open=true;d.innerHTML='<summary>Teste dos ataques</summary><div><select aria-label="O que testar"></select><button type="button">Preparar</button><p role="status"></p><a href="previa/ataques/index.html">Jogar sem ajuda</a></div>';document.body.appendChild(d);
var s=d.querySelector('select'),p=d.querySelector('p');[['Ataques',A],['Eventos',E]].forEach(function(g){var o=document.createElement('optgroup');o.label=g[0];Object.keys(g[1]).forEach(function(k){var i=document.createElement('option');i.value=k;i.textContent=g[1][k][0];if(k===n)i.selected=true;o.appendChild(i);});s.appendChild(o);});
d.querySelector('button').onclick=function(){var k=s.value,v=A[k]||E[k];location.href=location.pathname+'?teste='+k+'&hora='+v[2]+'&clima='+(v[3]||'limpo')+'#'+v[1];if(k===n)location.reload();};
function diz(t){p.textContent=t;}
if(!c||!T){diz('Escolha um ataque. A página põe o Pokémon certo te seguindo, no lugar e na hora em que ele funciona.');return;}
function nome(m){return (m.nm||m.r).split(' · ')[0];}
function soltos(){return T.W().filter(function(w){return !w.eu&&!w.fora&&!w.m.npc&&!w.segue&&w!==T.comp()&&(w.st==='para'||w.st==='anda'||w.st==='acao');});}
function vizinhos(){return T.W().filter(function(w){return !w.eu&&!w.fora&&!w.m.npc&&w!==T.comp();});}
diz('Preparando…');T.dados();var t0=Date.now(),passo=0,ult=0,feito=0;
/* espera o jogo terminar de carregar, porque o mapa abre de novo quando os Pokémon chegam */
var id=setInterval(function(){if(!T.at()||!T.pronto()||Date.now()-t0<3500)return;var V=T.V3();
  if(!passo){passo=1;if(!T.eu()){var b=document.querySelector('.eu-bt');if(b)b.click();}
    (c[4]||[]).forEach(function(i){var m=T.mons().find(function(m){return m.id===i;}),r=m&&V.state(m);if(r)r.area=c[1];});
    if(A[n]){var m=T.mons().find(function(m){var f=T.at().id[m.id];return m.id&&!m.npc&&f&&T.at().g[f[0]]===n;});if(!m){diz('Nenhum Pokémon do rancho usa '+c[0]+'.');clearInterval(id);return;}var a=T.comp();if(!a||a.m!==m){if(a)V.release(a.m);V.follow(m);}}
    T.abre(c[1]);ult=Date.now();return;}
  if(Date.now()-ult<1500)return;ult=Date.now();
  if(E[n]){var ev=T.evento();if(ev&&ev.n===n){feito=1;var q=ev.l.map(function(w){return nome(w.m);});diz(c[0]+' está acontecendo'+(q.length?' com '+q.join(', '):'')+'.');return;}if(feito){diz('Aconteceu. Toque em Preparar para ver de novo.');clearInterval(id);return;}
    if(n==='uproar'&&passo===1){passo=2;soltos().filter(function(w,i){return i%2;}).forEach(function(w){w.st='dorme';w.tt=60;w.trilha=[];T.folha(w);});}
    diz('Esperando '+c[0]+' acontecer. Pode levar um minuto, os Pokémon precisam estar livres.');T.evt(n);return;}
  var W=T.comp();if(!W)return;if(passo===1){passo=2;centro(W);return;}var ok=T.podeAtaque(W);
  if(T.cena()&&T.cena().n===n){diz(c[0]+' em uso.');return;}
  if(!ok&&Date.now()-(prep.t||0)>9000){prep.t=Date.now();prep(W);}
  diz(ok?'Toque em '+nome(W.m)+' e escolha '+c[0]+'.':nome(W.m)+' está te seguindo. '+c[0]+' aparece na plaquinha quando der para usar.');},400);
/* começa perto dos amigos, em vez da ponta da trilha */
function centro(W){var e=T.eu(),l=vizinhos().filter(function(w){return !(w.voa&&w.alt>0)&&(n!=='magnet-rise'||(w.m.ch||24)*(w.m.lw||20)*Math.pow(w.m.k||1,2)>1400);}),x0=352,y0=208,b=null,bd=1e9;if(n==='eruption'){x0=256;y0=215;}else if(l.length){x0=l.reduce(function(a,w){return a+w.x;},0)/l.length;y0=l.reduce(function(a,w){return a+w.y;},0)/l.length;}
  for(var x=48;x<656;x+=8)for(var y=56;y<392;y+=8){var q=Math.hypot(x-x0,y-y0);if(q<bd&&T.pode(e,x,y)&&T.pode(Object.assign({},W,{alt:0}),x-28,y)&&!T.coberto(x,y)&&!T.coberto(x-28,y)){bd=q;b=[x,y];}}
  if(!b)return;e.x=b[0];e.y=b[1];e.rota=[];e.rastro=[];W.x=b[0]-28;W.y=b[1];W.rota=[];T.centra();}
function prep(W){var V=T.V3(),l=vizinhos();
  if(n==='heal-bell'||n==='cotton-spore')l.forEach(function(w){var r=V.state(w.m);if(r)r.energy=40;});
  if(n==='charge')soltos().forEach(function(w){w.st='dorme';w.tt=60;w.trilha=[];T.folha(w);});
  if(n==='helping-hand'){var w=soltos().filter(function(w){return w.m.ba&&!w.luta;})[0];if(w)T.treino(w);}
  if(n==='sing'){var g=soltos().filter(function(w){return w.m.dr&&!w.voa&&!w.luta;}),e=T.eu();if(g.length>1)for(var r=50;r<170;r+=10)for(var k=0;k<16;k++){var x=e.x+Math.cos(k*.39)*r,y=e.y+Math.sin(k*.39)*r;if(T.pode(g[0],x,y)&&T.pode(g[1],x+50,y)&&!T.coberto(x,y)){g.slice(0,2).forEach(function(w,i){w.x=x+i*50;w.y=y;w.st='para';w.cd=0;w.trilha=[];});var M=Math.random;Math.random=function(){return .1;};T.encontro(g[0],g[1]);Math.random=M;return;}}}
}
})();
