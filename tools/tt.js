var ERROS=[];
/* ?medir também lista os erros da página e os arquivos que não carregaram */
  if(/[?&]medir/.test(location.search)){(new URLSearchParams(location.search).get('tira')||'').split(',').forEach(function(k){if(k)document.documentElement.classList.add('tira-'+k);});window.addEventListener('error',function(e){var t=e.target&&e.target!==window&&(e.target.src||e.target.href);ERROS.push(t?'arquivo: '+String(t).replace(location.origin,''):(e.message||'erro')+(e.lineno?' @'+e.lineno:''));},true);
    window.addEventListener('unhandledrejection',function(e){ERROS.push('promessa: '+(e.reason&&e.reason.message||e.reason));});
    var ce=console.error;console.error=function(){try{ERROS.push('console: '+[].map.call(arguments,function(a){return a&&a.stack?String(a.stack).split('\n').slice(0,2).join(' | '):String(a);}).join(' '));}catch(x){}return ce.apply(console,arguments);};
    var cw=console.warn;console.warn=function(){try{ERROS.push('aviso: '+[].map.call(arguments,String).join(' '));}catch(x){}return cw.apply(console,arguments);};}
/* Time editável (29/12, pedido do Bruno): [+] no fim do Trainer Card para adicionar Pokémon (nome, apelido, Nature, shiny),
   lápis no canto superior direito para editar. Salva no Firebase (Firestore: "time" e "edicoes"), leitura aberta, escrita só da conta dele.
   O Pokémon novo entra no card, no Hall of Fame e no PokeRanch, na área do tipo dele, com as sprites do PMD SpriteCollab. */
var TT_FB={apiKey:"AIzaSyBMH9_p3byNQbU7W-4UDrAtKd5dTSxulmQ",authDomain:"pokeranch-521a1.firebaseapp.com",projectId:"pokeranch-521a1",storageBucket:"pokeranch-521a1.firebasestorage.app",messagingSenderId:"336695985434",appId:"1:336695985434:web:a8b43b0eba6532a536d8a3"};
var TT_SC='https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/';
var TT_BASE=(function(){var s=document.querySelector('script[src*="tt."]');return s?s.src.replace(/[^\/]*$/,''):'';})();
var TT_NATURES='Hardy Lonely Brave Adamant Naughty Bold Docile Relaxed Impish Lax Timid Hasty Serious Jolly Naive Modest Mild Quiet Bashful Rash Calm Gentle Sassy Careful Quirky'.split(' ');
var TT_FAM={};[['ag','Hasty Jolly Naive Rash'],['fi','Brave Adamant Bold'],['tr','Relaxed Lax Calm Quiet'],['cu','Careful Serious Modest'],['ge','Gentle Mild Docile Hardy'],['re','Timid Bashful Lonely'],['ar','Naughty Impish Sassy Quirky']].forEach(function(p){p[1].split(' ').forEach(function(n){TT_FAM[n]=p[0];});});
var TT_AREA={fire:'vulcao',water:'lago',grass:'floresta',bug:'floresta',fairy:'jardim',psychic:'jardim',electric:'usina',ice:'neve',dragon:'vale',fighting:'dojo',rock:'montanha',ground:'montanha',steel:'montanha',poison:'escura',ghost:'escura',dark:'escura',normal:'campo',flying:'campo'};
var TT_ANOME={centro:'Posto',floresta:'Floresta',campo:'Campo',neve:'Neve',jardim:'Jardim',dojo:'Dojo',usina:'Usina',montanha:'Montanha',escura:'Pântano',lago:'Lago',vale:'Vale dos Dragões',vulcao:'Vulcão',celeiro:'Celeiro'};
function ttAreaValida(a){return typeof a==='string'&&Object.prototype.hasOwnProperty.call(TT_ANOME,a);}
function ttAreaTipo(tipos){var a=TT_AREA[(tipos||[])[0]];return ttAreaValida(a)?a:'campo';}
function ttAreaEscolhida(value,esp,fixo){return ttAreaValida(value)?value:value==='auto'||!fixo?ttAreaTipo(esp&&esp[2]):'';}
function ttAreaOriginal(hab,orig){
  var o=ttSlug(orig),a=({carvanha:'sharpedo',tirtouga:'carracosta'})[o]||o,h=hab||{};
  if(Object.prototype.hasOwnProperty.call(h,o))return h[o];
  if(Object.prototype.hasOwnProperty.call(h,a))return h[a];
  var k=Object.keys(h).filter(function(x){return x.indexOf(o+'-')===0||x.indexOf(a+'-')===0;});
  return k.length===1?h[k[0]]:null;
}
// Submerged-only atlas: do not send it to dry terrain; evolution gets a new atlas.
function ttPodeMudarHabitat(m,area){return ttAreaValida(area)&&(!(m.sub||m._agua)||area==='lago');}
function ttCamaHabitat(m,cama){return m._habMoved&&cama!==m.a?null:cama;}
/* EVOLUIR_DADOS_START — o que o botão Evoluir grava: o mesmo registro do lápis do Trainer Card. e = linha do especies.json */
function ttEvoluiEspecie(d,e){d.dex=e[0];d.nome=e[1];d.sid=e[4];d.tipos=e[2].slice();d.f=e[5];d.fm=e[6]||'';return d;}
/* morador fixo: coleção "edicoes". setDoc troca o registro inteiro, então tudo que já estava lá continua. sem = não tem apelido, e aí o nome acompanha a espécie */
function ttEvoluiFixo(eds,m,e,sh,sem){var o=(m.r||'').split(' · ')[0],s=ttSlug(o),a=(eds||[]).filter(function(x){return x.regiao===m.eq&&ttSlug(x.original)===s;})[0],d={};if(!s||!m.eq||a&&a.oculto)return null;
  Object.keys(a||{}).forEach(function(k){if(k!=='_id')d[k]=a[k];});
  d.regiao=m.eq;d.original=a?a.original:o;d.apelido=sem?e[1]:a&&a.apelido||(m.nm||m.r).split(' · ')[0];if(!d.nature)d.nature=m.nature||'Hardy';if(!d.fam)d.fam=TT_FAM[d.nature];if(d.ins===undefined)d.ins='';d.oculto=false;d.shiny=!!sh;
  return {col:'edicoes',id:a?a._id:m.eq+'__'+s,dados:ttEvoluiEspecie(d,e)};}
/* veio do [+]: coleção "time", no mesmo registro */
function ttEvoluiNovo(time,m,e){var a=(time||[]).filter(function(x){return 'x-'+x._id===m.id;})[0],d={};if(!a)return null;Object.keys(a).forEach(function(k){if(k!=='_id')d[k]=a[k];});if(!ttAreaValida(d.area))d.area=m.a;if(d.apelido&&ttSlug(d.apelido)===ttSlug(d.nome))d.apelido='';d.k=Math.max(.9,Math.min(1.6,1+e[3]/10*.15));
  return {col:'time',id:a._id,dados:ttEvoluiEspecie(d,e)};}
/* card do beta: continua morando onde mora, mesmo no habitat automático */
function ttEvoluiBeta(p,e,area){if(p.nickname&&ttSlug(p.nickname)===ttSlug(p.species))p.nickname='';p.dex=e[0];p.species=e[1];p.form=e[6]||'';if(!ttAreaValida(p.habitat))p.habitat=area;return p;}
/* sem apelido: o nome na plaquinha é só o da espécie. Quem não tinha e ganhou um no lápis fica só com o apelido na plaquinha ("Rex"), e ele não se perde */
function ttEvoluiSem(m,nome,especie){var s=ttSlug(nome);return s===ttSlug(especie||'')||s===ttSlug(m.diarySpecies||'')||!m.dex&&(m.r||'').indexOf(' · ')<0&&s===ttSlug(m.r);}
/* outro aparelho já trocou a espécie dele depois que este rancho abriu. k = a espécie que está na tela */
function ttEvoluiMudou(a,k){return !!(a&&a.dex)&&a.dex+((a.fm||a.form)?'/'+(a.fm||a.form):'')!==k;}
/* dois registros com os mesmos dados, em qualquer ordem; nenhum e nenhum também */
function ttMesmo(a,b){function t(x){return x?JSON.stringify(Object.keys(x).sort().map(function(k){return [k,x[k]];})):'';}return t(a)===t(b);}
/* EVOLUIR_DADOS_END */
var TT_TIPO={normal:'Normal',fire:'Fogo',water:'Água',grass:'Planta',electric:'Elétrico',ice:'Gelo',fighting:'Lutador',poison:'Venenoso',ground:'Terrestre',flying:'Voador',psychic:'Psíquico',bug:'Inseto',rock:'Pedra',ghost:'Fantasma',dragon:'Dragão',dark:'Sombrio',steel:'Aço',fairy:'Fada'};
/* o que vem salvo só vira endereço de imagem no formato conhecido: número da Pokédex, forma e nome curto do Showdown */
function ttDex(n){return ('000'+(Math.floor(+n)||0)).slice(-4);}
function ttFm(fm){return /^(?:\d{4}|[a-z]{1,20})$/.test(fm||'')?fm:'';}
function ttSid(s){return /^[a-z0-9-]{1,40}$/.test(s||'')?s:'0';}
/* pasta do SpriteCollab: formas regionais ficam numa subpasta (Alolan Ninetales = 0038/0001), e o shiny vem depois dela */
function ttPasta(dex,fm,sh){fm=ttFm(fm);return ttDex(dex)+(fm?'/'+fm+(sh?'/0001':''):(sh?'/0000/0001':''));}
/* folhas avulsas (Bruno, 30/12): Pokémon sem folha no SpriteCollab e formas extras, recortados em tools/avulsas_folhas.py; a forma extra tem nome no lugar do número da pasta */
var TT_AV=null;function ttAvulsas(){if(!TT_AV)TT_AV=fetch(TT_BASE+'avulsas.json').then(function(r){if(!r.ok)throw 0;return r.json();}).catch(function(){TT_AV=null;return {};});return TT_AV;}
function ttChave(p){return +p.dex+(p.fm?'/'+p.fm:'');}
function ttParado(p){return TT_BASE+'img/avulsas/parado-'+(+p.dex)+'-'+p.fm+'.gif';}
function ttSprite3(p,pasta){return ttFormaNossa(p.fm)&&p.sid==='mewtwo'?ttParado(p):'https://play.pokemonshowdown.com/sprites/'+pasta+'/'+ttSid(p.sid)+'.gif';}
function ttFormaNossa(fm){return /^[a-z]{1,20}$/.test(fm||'');}
/* versões do mesmo Pokémon com os 16 rostos, onde a pasta comum tem só alguns (Bruno, 31/12: "Usar nos 7" e "Os dois"). Só muda o endereço na hora de mostrar: nada disso é salvo */
var TT_RET={45:'0001',68:'0002',80:'0003',107:'0001',124:'0001',295:'0001',365:'0002',681:'0001',1008:'0001'};
/* e o corpo da mesma versão, para andar na cor do rosto (Bruno, 31/12: "Trocar os cinco"): mesmos quadros e tamanho, só a cor muda. Machamp e Hitmonchan já combinam; shiny não tem essa versão e fica na folha comum */
var TT_COR={45:1,80:1,124:1,295:1,365:1};
function ttCorpo(p){var sh=p.shiny&&(p.f&4);return TT_SC+'sprite/'+ttPasta(p.dex,p.fm||(!sh&&TT_COR[+p.dex]?TT_RET[+p.dex]:''),sh)+'/';}
function ttRetrato(p){if(ttFormaNossa(p.fm))return TT_BASE+'img/avulsas/ret-'+(+p.dex)+'-'+p.fm+'.png';return TT_SC+'portrait/'+ttPasta(p.dex,p.fm||TT_RET[+p.dex],p.shiny&&(p.f&8))+'/Normal.png';}
/* leitura aberta pela API REST do Firestore (não precisa do login nem do pacote do Firebase).
   Cache apenas do catálogo PUBLICAMENTE legível desta versão, nunca de dados privados por UID.
   Guarde o par completo time+edicoes: falha ou paginação parcial não é uma lista vazia. */
/* ROSTER_CACHE_START */
function ttPrazo(ms){if(typeof AbortController==='undefined')return {ok:function(){}};var c=new AbortController(),t=setTimeout(function(){c.abort();},ms);return {sinal:c.signal,ok:function(){clearTimeout(t);}};}
function ttLe(col){
  var url='https://firestore.googleapis.com/v1/projects/'+TT_FB.projectId+'/databases/(default)/documents/'+col+'?pageSize=300&key='+TT_FB.apiKey;
  function val(v){if('stringValue' in v)return v.stringValue;if('integerValue' in v)return +v.integerValue;if('doubleValue' in v)return v.doubleValue;if('booleanValue' in v)return v.booleanValue;
    if('arrayValue' in v)return (v.arrayValue.values||[]).map(val);if('mapValue' in v){var o={},f=v.mapValue.fields||{};for(var k in f)o[k]=val(f[k]);return o;}return null;}
  var docs=[],tokens=new Set();
  /* rede que trava sem responder: depois de 12 s vale o que está guardado, em vez de esperar para sempre */
  function page(token){var fim=ttPrazo(12000);return fetch(url+(token?'&pageToken='+encodeURIComponent(token):''),{cache:'no-store',signal:fim.sinal}).then(function(r){if(!r.ok)throw new Error('Falha na leitura do time');return r.json();}).finally(fim.ok).then(function(j){
    if(!j||typeof j!=='object'||j.error||(j.documents!==undefined&&!Array.isArray(j.documents)))throw new Error('Resposta inválida');
    (j.documents||[]).forEach(function(d){var o={},f=d.fields||{};for(var k in f)o[k]=val(f[k]);o._id=d.name.split('/').pop();docs.push(o);});
    var t=j.nextPageToken;if(t){if(tokens.has(t))throw new Error('Paginação incompleta');tokens.add(t);return page(t);}return docs;});}
  return page('');
}
function ttRoster(){
  var key='pokeranch-public-roster-v1:'+TT_FB.projectId;
  function pair(a,b,fresh,cached){var r=[a,b];r.fresh=fresh;r.cached=cached;return r;}
  return Promise.all([ttLe('time'),ttLe('edicoes')]).then(function(r){
    try{localStorage.setItem(key,JSON.stringify({version:1,time:r[0],edicoes:r[1]}));}catch(e){}
    return pair(r[0],r[1],true,false);
  }).catch(function(){
    try{var old=JSON.parse(localStorage.getItem(key)||'null');if(old&&old.version===1&&Array.isArray(old.time)&&Array.isArray(old.edicoes))return pair(old.time,old.edicoes,false,true);}catch(e){}
    return pair([],[],false,false);
  });
}
/* On-demand public PMD sprite cache. Works even before the service worker claims the page. */
function ttPmdAsset(src){return typeof src==='string'&&/^https:\/\/raw\.githubusercontent\.com\/PMDCollab\/SpriteCollab\/master\/sprite\/\d{4}(?:\/\d{4})*\/(?:AnimData\.xml|[A-Za-z0-9_-]+\.png)$/.test(src);}
/* folha já guardada sai do aparelho na hora; a cópia nova é buscada em segundo plano, uma vez por visita, e vale na próxima */
var TT_PMD_VISTO={};
function ttPmdFetch(src){
  if(!ttPmdAsset(src))return fetch(src);
  function network(){var fim=ttPrazo(15000);return fetch(src,{mode:'cors',credentials:'omit',signal:fim.sinal}).finally(fim.ok).then(function(r){if(!r.ok)throw new Error('Sprite indisponível');return r;});}
  if(typeof caches==='undefined')return network();
  return Promise.resolve().then(function(){return caches.open('tt-pmd-1');}).catch(function(){return null;}).then(function(c){
    if(!c)return network();
    function busca(){return network().then(function(r){return Promise.resolve().then(function(){return c.put(src,r.clone());}).catch(function(){}).then(function(){return r;});});}
    return Promise.resolve().then(function(){return c.match(src);}).catch(function(){return null;}).then(function(r){
      if(!r)return busca();
      if(!TT_PMD_VISTO[src]){TT_PMD_VISTO[src]=1;busca().catch(function(){delete TT_PMD_VISTO[src];});}
      return r;});
  });
}
/* ROSTER_CACHE_END */
/* De quem são os 17 Trainer Cards do site (resumo SHA-256 do e-mail, o mesmo de beta-data.js). Só decide o que a tela oferece: quem protege a gravação são as regras do Firestore. */
var TT_DONAS=['8e76cbb45f3c575fbf4a82839d0d87188bc6490a730a8c9f7984041e70938281'];
function ttDona(u){if(!u)return Promise.resolve(false);if(!u.email||u.emailVerified===false)return Promise.resolve(false);
  return Promise.resolve().then(function(){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(u.email).trim().toLowerCase()));})
    .then(function(b){return TT_DONAS.indexOf(Array.from(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2);}).join(''))>=0;},function(){return true;});}
function ttSlug(t){return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
var TT_FBP=null;function ttFb(){if(!TT_FBP)TT_FBP=new Promise(function(ok,no){if(window.TTFB){TTFB.init(TT_FB);return ok(TTFB);}var s=document.createElement('script');s.src=TT_BASE+'fb.js';s.onload=function(){TTFB.init(TT_FB);ok(TTFB);};s.onerror=no;document.head.appendChild(s);});return TT_FBP;}
/* régua de tamanho do rancho: altura na Pokédex (m) -> altura do corpo na tela (px), a mesma dos moradores antigos */
function ttTamK(h,ch){var T=[[0,22],[.4,23.2],[.6,25.7],[.8,28.4],[1,31],[1.5,37.5],[2,44],[2.5,47],[3.5,53],[4.5,59.2],[9,80]],px=T[T.length-1][1];
  for(var i=1;i<T.length;i++)if(h<=T[i][0]){var a=T[i-1],b=T[i];px=a[1]+(b[1]-a[1])*(h-a[0])/(b[0]-a[0]);break;}
  return Math.max(.85,Math.min(1.8,Math.round(px/Math.max(1,ch)*100)/100));}
var TT_ESP=null;function ttEspecies(){if(!TT_ESP)TT_ESP=fetch(TT_BASE+'especies.json').then(function(r){if(!r.ok)throw new Error('especies.json');return r.json();}).catch(function(e){TT_ESP=null;throw e;});return TT_ESP;}

/* medidor de quadros por segundo, só com ?fps no endereço (para conferir a velocidade) */
(function(){if(!/[?&]fps/.test(location.search))return;var d=document.createElement('div');d.style.cssText='position:fixed;left:8px;bottom:8px;z-index:99999;background:#000;color:#0f0;font:700 14px monospace;padding:4px 8px;border-radius:6px';document.body.appendChild(d);
  addEventListener('error',function(e){d.style.color='#f66';d.title=e.message;d.dataset.err=(e.message||'')+' @'+(e.lineno||'');});
  var n=0,t0=performance.now(),pior=0,ult=t0,hist=[];(function f(t){n++;var g=t-ult;ult=t;if(g>pior)pior=g;if(t-t0>=1000){var fps=Math.round(n*1000/(t-t0));hist.push(fps);if(hist.length>10)hist.shift();var med=Math.round(hist.reduce(function(a,b){return a+b},0)/hist.length);d.textContent=fps+' fps (média '+med+') pior quadro '+Math.round(pior)+'ms'+(d.dataset.err?' | erro: '+d.dataset.err:'');d.dataset.med=med;n=0;t0=t;pior=0;}requestAnimationFrame(f);})(t0);})();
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
  /* a cor do fundo dá uma volta completa a cada 3 minutos, em passos de 1 grau */
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var h=0;
  setInterval(function(){if(document.hidden)return;h=(h+1)%360;bg.style.setProperty('--hue',h+'deg');},500);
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
  /* cada folha tem os pés numa altura; mede as duas para ele não pular ao parar nem ao voltar a andar (Bruno, 31/12) */
  function mede(im,w,h,n,l){var c=document.createElement('canvas');c.width=w*n;c.height=h;var g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,-l*h);var d=g.getImageData(0,0,w*n,h).data,b=[],m=[];
    for(var i=0;i<n;i++){var y1=-1,x0=w,x1=-1;for(var y=0;y<h;y++)for(var x=0;x<w;x++)if(d[(y*w*n+i*w+x)*4+3]>96){y1=y;if(x<x0)x0=x;if(x>x1)x1=x;}if(y1>=0){b.push(y1);m.push((x0+x1)/2-w/2);}}
    b.sort(function(p,q){return p-q;});return b.length?[b[b.length>>1],m.reduce(function(p,q){return p+q;},0)/m.length]:null;}
  function pes(s,im){if(s.pe)return;var ip=new Image();ip.onload=function(){try{var a=mede(im,s.w,s.h,s.n,2),p=mede(ip,s.iw,s.ih,s.in_,0);if(a&&p)s.pe=[a[1]-p[1],a[0]-p[0]];}catch(e){}};ip.src=s.iu;}
  function novo(){
    var s=sorteia(),el=document.createElement('i'),z=k();el.className='wk';lay.appendChild(el);
    var W={s:s,el:el,z:z,x:Math.random()*(innerWidth-s.w*z),y:innerHeight*(.25+Math.random()*.7)-s.h*z,d:Math.floor(Math.random()*8),f:0,ft:0,para:0,muda:2+Math.random()*4,v:26+Math.random()*16,vai:0};
    var im=new Image();im.onload=function(){el.style.opacity='';pes(s,im);};im.src=s.u;
    el.style.opacity=0;anda(W);ws.push(W);return W;
  }
  function anda(W){var s=W.s,z=W.z;W.el.style.width=s.w*z+'px';W.el.style.height=s.h*z+'px';W.el.style.backgroundImage='url('+s.u+')';W.el.style.backgroundSize=(s.w*s.n*z)+'px '+(s.h*8*z)+'px';W.parado=0;W.f=0;}
  function para(W){var s=W.s,z=W.z,lado=D[W.d][0]<0?1:0;W.el.style.width=s.iw*z+'px';W.el.style.height=s.ih*z+'px';W.el.style.backgroundImage='url('+s.iu+')';W.el.style.backgroundSize=(s.iw*s.in_*z)+'px '+(s.ih*2*z)+'px';W.parado=1;W.lado=lado;W.f=0;}
  function desenha(W){
    var s=W.s,z=W.z,el=W.el,bp,tr;
    if(W.parado){bp=(-W.f*s.iw*z)+'px '+(-W.lado*s.ih*z)+'px';var pe=s.pe||[0,s.h-s.ih];tr='translate3d('+Math.round(W.x+((s.w-s.iw)/2+(W.lado?-pe[0]:pe[0]))*z)+'px,'+Math.round(W.y+pe[1]*z)+'px,0)';}
    else{bp=(-W.f*s.w*z)+'px '+(-W.d*s.h*z)+'px';tr='translate3d('+Math.round(W.x)+'px,'+Math.round(W.y)+'px,0)';}
    if(bp!==W.bp){el.style.backgroundPosition=bp;W.bp=bp;}if(tr!==W.tr){el.style.transform=tr;W.tr=tr;}
  }
  for(var i=0;i<quantos;i++)novo();
  var t0=performance.now();
  function passo(t){
    if(document.hidden){t0=t;requestAnimationFrame(passo);return;}
    if(t-t0<30){requestAnimationFrame(passo);return;}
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
  setInterval(function(){if(document.hidden||!ws.length)return;var cand=ws.filter(function(w){return !w.vai});if(!cand.length)return;var W=cand[Math.floor(Math.random()*cand.length)];if(W.parado)anda(W);W.vai=1;W.d=W.x<innerWidth/2?6:2;desenha(W);},14000);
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

/* RANCH_GAMEPAD_MODULE_START */
/* INPUT-01 — physical controllers. Independent, read-only Gamepad API sampler.
 * No keyboard event injection, no save state, no own render loop. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.RanchGamepad=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const ZERO=Object.freeze({x:0,y:0});
  const DIRS=Object.freeze([[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]].map(([x,y])=>Object.freeze({x,y})));
  const AXIS_STEP=Math.PI/4;
  const rawAxis=x=>typeof x==='number'&&Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;
  const button=(p,i)=>{const b=p.buttons?.[i];return !!(b && (b.pressed===true || Number.isFinite(b.value)&&b.value>=.5));};
  function connectedPads(pads){
    const slots=new Map();
    for(let i=0;i<Math.min(Number.isFinite(pads?.length)?pads.length:0,16);i++){
      const p=pads[i]; if(!p||p.connected===false||!Number.isInteger(p.index)||p.index<0||p.index>255)continue;
      if(!slots.has(p.index))slots.set(p.index,p);
    }
    return slots;
  }
  function standard(p){return p.mapping==='standard' && p.axes?.length>=2 && p.buttons?.length>=16;}
  function profile(p){return /dualsense|dualshock|playstation|sony|054c/i.test(String(p.id))?'playstation': /xbox|xinput|045e/i.test(String(p.id))?'xbox':'standard';}
  function readPad(p,s,enter,exit,hyst){
    const x=rawAxis(p.axes[0]),y=rawAxis(p.axes[1]),r=Math.hypot(x,y),a=Math.atan2(y,x);
    s.stick=r>=(s.stick?exit:enter);
    if(!s.stick)s.sector=null;
    else{
      const next=((Math.round(a/AXIS_STEP)%8)+8)%8;
      if(s.sector===null)s.sector=next;
      else{
        const delta=Math.atan2(Math.sin(a-s.sector*AXIS_STEP),Math.cos(a-s.sector*AXIS_STEP));
        if(Math.abs(delta)>AXIS_STEP/2+hyst)s.sector=next;
      }
    }
    const d=[button(p,14),button(p,15),button(p,12),button(p,13)];
    const hasD=d.some(Boolean);
    // Opposing D-pad directions neutralize each other; never use analog if D-pad held.
    const dir=hasD?{x:Number(d[1])-Number(d[0]),y:Number(d[3])-Number(d[2])}:s.sector===null?ZERO:DIRS[s.sector];
    const held={confirm:button(p,0),back:button(p,1),menu:button(p,9),move2:button(p,2),move3:button(p,3),dash:button(p,4),basic:button(p,5)};
    // Re-arm only after all mapped inputs are neutral; using exit threshold is deliberate.
    const neutral=r<exit&&!hasD&&!Object.values(held).some(Boolean);
    return {dir,held,neutral,activity:!neutral&&(!!dir.x||!!dir.y||Object.values(held).some(Boolean))};
  }
  function createInput(options={}){
    const enter=options.deadzone??.24, exit=options.releaseDeadzone??enter*.75, hysteresis=(options.angleHysteresisDegrees??7)*Math.PI/180;
    if(!Number.isFinite(enter)||enter<=0||enter>=1||!Number.isFinite(exit)||exit<=0||exit>enter||
       !Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=AXIS_STEP/2)throw new RangeError('Invalid gamepad thresholds');
    let slots=new Map(),owner=null,ctxPrev=null,blockedPrev=true,unsupported=0;
    function disarm(){slots.forEach(s=>{s.armed=false;s.stick=false;s.sector=null;s.held={};s.dir=ZERO;});}
    function reset(){disarm();blockedPrev=true;}
    function release(){owner=null;reset();}
    function disconnected(index){if(owner===index){owner=null;disarm();}slots.delete(index);}
    function sample(pads,context={}){
      const current=connectedPads(pads);unsupported=0;
      for(const [index,s] of slots){const p=current.get(index);if(!p||String(p.id)!==s.id||!standard(p))disconnected(index);}
      const value=new Map();
      for(const [index,p] of current){
        if(!standard(p)){unsupported++;continue;}
        let s=slots.get(index);
        if(!s){s={id:String(p.id),profile:profile(p),armed:false,stick:false,sector:null,held:{},dir:ZERO};slots.set(index,s);}
        value.set(index,readPad(p,s,enter,exit,hysteresis));
      }
      const mode=context.mode==='field'||context.mode==='menu'||context.mode==='combat'||context.mode==='spectator'?context.mode:'blocked';
      const blocked=mode==='blocked'||context.hidden===true||context.focused===false||context.nativeActive===true||
        context.cameraBusy===true||context.transition===true||context.editing===true;
      const identity=context.identity??mode;
      const changed=!ctxPrev||ctxPrev.mode!==mode||ctxPrev.identity!==identity;
      ctxPrev={mode,identity};
      // A new context cannot consume held controls from earlier scene/modal.
      if(blocked!==blockedPrev||changed)disarm();
      blockedPrev=blocked;
      const result={x:0,y:0,nav:null,command:null,owner,profile:owner===null?null:slots.get(owner)?.profile??null,unsupported,armed:false};
      if(blocked)return result;
      // The frame which establishes neutral only arms; it cannot generate an event.
      for(const [index,s] of slots){
        const v=value.get(index);
        if(!s.armed&&v?.neutral){s.armed=true;s.held=v.held;s.dir=ZERO;}
      }
      if(owner===null){
        const candidates=[...slots.keys()].filter(i=>slots.get(i).armed&&value.get(i).activity).sort((a,b)=>a-b);
        if(candidates.length)owner=candidates[0];
      }
      result.owner=owner;result.profile=owner===null?null:slots.get(owner)?.profile??null;
      if(owner===null)return result;
      const s=slots.get(owner),v=value.get(owner);if(!s?.armed||!v)return result;
      result.armed=true;
      if(mode==='combat'){
        // Face buttons follow standard physical index; bumpers leave face buttons free for moves.
        const order=[['menu','back'],['dash','dash'],['confirm','move0'],['back','move1'],['move2','move2'],['move3','move3'],['basic','basic']];
        const edge=order.find(([key])=>v.held[key]&&!s.held[key]);
        result.command=edge?edge[1]:null;result.basic=!!v.held.basic;
        s.held=v.held;s.dir=v.dir;
        if(result.command!=='back'){result.x=v.dir.x;result.y=v.dir.y;}
        return result;
      }
      if(mode==='spectator'){
        const key=['back','menu','confirm','move2'].find(k=>v.held[k]&&!s.held[k]);
        result.command=key||null;s.held=v.held;s.dir=v.dir;return result;
      }
      let command=null;
      if(v.held.back&&!s.held.back)command='back';
      else if(v.held.menu&&!s.held.menu)command='menu';
      else if(v.held.confirm&&!s.held.confirm)command='confirm';
      const oldDir=s.dir;
      s.held=v.held;s.dir=v.dir;
      if(command){
        result.command=command==='confirm'&&mode==='field'?'interact':command;
        // No movement/nav or second action in the same command frame.
        return result;
      }
      if(mode==='field'){result.x=v.dir.x;result.y=v.dir.y;}
      else if((v.dir.x||v.dir.y)&&(oldDir.x!==v.dir.x||oldDir.y!==v.dir.y)){
        result.nav={x:v.dir.x,y:v.dir.y};
      }
      return result;
    }
    return {sample,reset,release,disconnected};
  }
  function readPhysical(navigator){try{return typeof navigator?.getGamepads==='function'?navigator.getGamepads():[];}catch(_){return [];}}
  function direction(native,pad){
    const n={x:Number(!!native?.r)-Number(!!native?.l),y:Number(!!native?.d)-Number(!!native?.u)};
    // An opposite-key pair still means native input is engaged; don't let pad take over.
    return native&&(native.l||native.r||native.u||native.d)?n:{x:pad?.x||0,y:pad?.y||0};
  }
  const BUTTONS='button:not([disabled]),[role="button"][tabindex]';
  function visibleButton(el){
    if(!el?.isConnected||el.disabled||el.getAttribute('aria-disabled')==='true'||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    const r=el.getBoundingClientRect();const style=el.ownerDocument?.defaultView?.getComputedStyle(el);
    return r.width>0&&r.height>0&&(!style||style.visibility==='visible'&&style.display!=='none');
  }
  function focusables(root,allow){return root?.isConnected?[...root.querySelectorAll(BUTTONS)].filter(e=>visibleButton(e)&&(!allow||allow(e))):[];}
  function focusAt(root,el){if((root.tagName==='DIALOG'||root.classList?.contains('pn')||el.closest?.('.ops.lista'))&&el.scrollIntoView)el.scrollIntoView({block:'nearest',inline:'nearest'});el.focus({preventScroll:true});}
  function initialFocus(root,list){const prefer=root.classList?.contains('pn')&&root.querySelector('.fs .f,.gr .f,.gt .gp,.bs button');return list.includes(prefer)?prefer:list[0];}
  function radialItems(root,list){
    // Layout may rotate/reflow with camera and portrait; use the action order, then Ficha.
    const actions=list.filter(e=>e.classList?.contains('pr-faz'));
    return actions.concat(list.filter(e=>!actions.includes(e)));
  }
  function radialSelect(root,nav,active,list){
    const ordered=radialItems(root,list);if(!ordered.length||(!nav.x&&!nav.y))return false;
    const i=ordered.indexOf(active),step=(nav.x||nav.y)>0?1:-1;
    focusAt(root,ordered[i<0?0:(i+step+ordered.length)%ordered.length]);return true;
  }
  function select(root,nav,active,allow){
    const list=focusables(root,allow);if(!list.length)return false;
    if(root.classList?.contains('pr-roda'))return radialSelect(root,nav,active,list);
    if(!list.includes(active)){focusAt(root,initialFocus(root,list));return true;}
    const origin=active.getBoundingClientRect(),ox=origin.x+origin.width/2,oy=origin.y+origin.height/2;
    // The existing tournament bracket has two distant columns and a central start button.
    // Down from the final eligible card reaches Start rather than jumping sideways.
    if(root.classList?.contains('tor-chave')&&active.classList.contains('tc')&&nav.y>0){
      const below=list.filter(e=>e.classList.contains('tc')).map(e=>({e,r:e.getBoundingClientRect()})).filter(q=>Math.abs(q.r.x-origin.x)<origin.width/2&&q.r.y>origin.y+1).sort((a,b)=>a.r.y-b.r.y);
      const next=below[0]?.e||list.find(e=>e.classList.contains('tb'));
      if(next){focusAt(root,next);return true;}
    }
    const m=Math.hypot(nav.x,nav.y);if(!m)return false;
    let best=null,score=Infinity;
    for(const el of list){
      if(el===active)continue;
      const r=el.getBoundingClientRect(),dx=r.x+r.width/2-ox,dy=r.y+r.height/2-oy;
      const projection=(dx*nav.x+dy*nav.y)/m;if(projection<=1)continue;
      const perpendicular=Math.abs(-dx*nav.y+dy*nav.x)/m;
      const cost=Math.hypot(dx,dy)*(1+2*perpendicular/Math.max(1,projection));
      if(cost<score){score=cost;best=el;}
    }
    if(!best)return false;focusAt(root,best);return true;
  }
  function confirm(root,active,allow){
    const list=focusables(root,allow);
    // When focus wasn't established, only establish it; never click the first arbitrary item.
    if(!list.includes(active)){if(list[0])focusAt(root,root.classList?.contains('pr-roda')?radialItems(root,list)[0]:initialFocus(root,list));return false;}
    active.click();return true;
  }
  function runCommand(frame,host){
    if(frame.command==='interact'&&host.mode==='field')return host.interact?.();
    if(frame.command==='menu'&&host.mode==='field')return host.openMenu?.();
    if(frame.command==='back'&&host.mode==='field')return host.back?.();
    if(host.mode==='spectator'){if(frame.command==='confirm')return host.interact?.();if(frame.command==='back'||frame.command==='menu')return host.back?.();if(frame.command==='move2')return host.skip?.();return false;}
    if(host.mode==='combat')return host.combatAction?.(frame.command);
    if(host.mode!=='menu'||!host.root?.isConnected)return false;
    if(host.root.classList?.contains('pr-roda'))host.root.classList.add('gp-roda');else host.root.classList?.add('gp-panel');
    if(frame.command==='confirm')return confirm(host.root,host.activeElement,host.allow);
    if(frame.command==='back'||frame.command==='menu')return host.closeMenu?.();
    if(frame.nav)return select(host.root,frame.nav,host.activeElement,host.allow);
    return false;
  }
  function createHost({window,document,navigator,adapter=createInput(),time=()=>performance.now()}){
    const pointers=new Set(),touches=new Set();
    let nativeUntil=0, modeToken=null, lastScope=null, lastScene=null,lastMode=null, lastActor=null;
    const nativePulse=()=>{nativeUntil=time()+140;};
    const clear=()=>{pointers.clear();touches.clear();nativeUntil=0;adapter.reset();};
    const listeners=[];
    function listen(target,event,fn,options){target?.addEventListener(event,fn,options);listeners.push([target,event,fn,options]);}
    listen(window,'keydown',e=>{if(e.isTrusted)nativePulse();},{capture:true});
    listen(window,'pointerdown',e=>{if(e.isTrusted){pointers.add(e.pointerId);nativePulse();}},{capture:true});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(window,ev,e=>{pointers.delete(e.pointerId);if(e.isTrusted)nativePulse();},{capture:true});
    // Native touch listeners cover browsers whose touch joystick does not emit pointer events.
    listen(window,'touchstart',e=>{if(e.isTrusted){for(const t of e.changedTouches||[])touches.add(t.identifier);nativePulse();}},{capture:true,passive:true});
    for(const ev of ['touchend','touchcancel'])listen(window,ev,e=>{for(const t of e.changedTouches||[])touches.delete(t.identifier);if(e.isTrusted)nativePulse();},{capture:true,passive:true});
    listen(window,'blur',clear);
    listen(window,'pagehide',clear);
    listen(document,'visibilitychange',()=>{if(document.hidden)clear();});
    listen(window,'gamepaddisconnected',e=>adapter.disconnected(e.gamepad?.index));
    function frame(state,pads){
      const fieldBlocked=state.notReady||state.specialMode||state.unknownPanel||state.paused||(state.panel&&!state.panel.root?.isConnected);
      let mode=fieldBlocked?'blocked':state.panel?.root?.isConnected?'menu':state.fieldBusy?'blocked':state.combat?'combat':state.spectator?'spectator':'field';
      const scope=mode==='menu'?state.panel.root:null;
      const focused=document.hasFocus?.()!==false;
      const editable=document.activeElement?.closest?.('input,textarea,select,[contenteditable="true"]');
      const native=state.native||{};
      const nativeActive=!!(native.l||native.r||native.u||native.d||pointers.size||touches.size||state.nativeActive||time()<nativeUntil);
      if(lastScope!==scope||lastScene!==state.scene||lastMode!==mode||lastActor!==state.actor){modeToken={};lastScope=scope;lastScene=state.scene;lastMode=mode;lastActor=state.actor;}
      const f=adapter.sample(pads===undefined?readPhysical(navigator):pads,{mode,identity:modeToken,hidden:!!document.hidden,focused,nativeActive,cameraBusy:mode==='field'&&state.cameraBusy,transition:state.transition,editing:!!editable});
      if(f.command||f.nav){
        runCommand(f,{mode,root:scope,activeElement:document.activeElement,interact:state.interact,openMenu:state.openMenu,back:state.back,skip:state.skip,combatAction:state.combatAction,closeMenu:state.panel?.close,allow:state.panel?.allow});
      }
      return f;
    }
    return {frame,reset:clear,suspend(){adapter.reset();},dispose(){clear();for(const [t,e,f,o] of listeners)t?.removeEventListener(e,f,o);}};
  }
  return {createInput,readPhysical,direction,focusables,select,confirm,runCommand,createHost};
});
/* RANCH_GAMEPAD_MODULE_END */

/* Reserva do Professor Willow: um mapa por área. Cada botão abre o mapa do habitat;
   os Pokémon desviam de árvores, cercas e pedras, somem atrás do que está na frente,
   só os peixes nadam e os voadores alternam entre voar e pousar */
(function(){
  var el=document.getElementById('reserva-dados');if(!el)return;
// PokeRanch V3 — simulation independent of DOM, map art and account backend.
// Scores express ranch design preferences, not official game mechanics.
function RanchV3(profiles, options) {
  'use strict';
  options=options||{};
  var now=options.now||Date.now, random=options.random||Math.random, data;
  // Only reciprocal portals are traversable; destination selection never reads bonds.
  var graph=options.world||{campo:['centro'],centro:['campo']}, edges=Object.create(null);
  Object.keys(graph).forEach(function(a){if(!Array.isArray(graph[a]))return;
    edges[a]=graph[a].filter(function(b){return Array.isArray(graph[b])&&graph[b].indexOf(a)>=0;});});
  var restricted=['neve','vulcao','usina','escura'], allowed=options.canTravel||function(){return true;};
  // Population cap per map: visitors go where there is room, and crowded homes send residents out by day.
  var cap=options.cap||8, closed=options.closed||['celeiro'];
  // Count the registered active IDs once, not on every crowded()/trip().
  // Inactive residents remain in saved history and do not affect the balancing threshold.
  var cnt=null,cntAt=0,roster=null,activeCount=0;
  // Keep the saved history; only current eligible residents count toward occupancy.
  function setRoster(mons){roster=Array.isArray(mons)?new Set(mons.filter(function(m){return m&&!m.npc&&validId(m.id);}).map(function(m){return m.id;})):null;
    activeCount=0;for(var id in data.residents)if(active(id))activeCount++;cnt=null;}
  function active(id){return !roster||roster.has(id);}
  function pop(a,me){
    if(!cnt||now()!==cntAt){cnt=Object.create(null);cntAt=now();for(var id in data.residents){if(id===data.follow||!active(id))continue;var x=data.residents[id];cnt[x.area]=(cnt[x.area]||0)+1;if(x.target&&x.target!==x.area)cnt[x.target]=(cnt[x.target]||0)+1;}}
    // Counts who is there plus who is on the way, so a hub full of passers-by takes no new visitors.
    var y=me&&data.residents[me],n=cnt[a]||0;return y&&active(me)&&me!==data.follow&&(y.area===a||y.target===a)?Math.max(0,n-1):n;}
  function limit(){var open=Object.keys(edges).filter(function(a){return closed.indexOf(a)<0;}).length||1;return Math.max(cap,Math.ceil(activeCount/open)+1);}
  function crowded(m){var r=state(m);return !!r&&pop(r.home,m.id)>=limit();}
  function known(a){return Object.prototype.hasOwnProperty.call(edges,a);}
  function route(m,from,to){
    if(!known(from)||!known(to))return null;
    if(from===to)return [];
    var queue=[[from,[]]],seen=new Set([from]);
    for(var i=0;i<queue.length;i++){var q=queue[i],ns=edges[q[0]];
      for(var j=0;j<ns.length;j++){var n=ns[j];
        if(seen.has(n)||!allowed(m,q[0],n))continue;
        if(n!==m.a&&restricted.indexOf(n)>=0)continue;
        var path=q[1].concat(n);if(n===to)return path;
        seen.add(n);queue.push([n,path]);}}
    return null;
  }
  function phase(hour){return hour<5.5||hour>=20.5?'night':hour<10?'morning':hour<14?'midday':hour<18?'afternoon':'evening';}
  // Homebodies pause and head home a little earlier; the shared night window never shifts.
  function phaseOf(m,h){if(phase(h)==='night')return 'night';var p=profile(m);return phase(Math.min(20.49,h+clamp((p[0]-p[3])/70,0,.5,0)));}
  function routine(m,h){
    var r=state(m);if(!r)return 'idle';
    var p=phaseOf(m,h),n=profile(m);
    if(p==='night')return nightAway(m)?'return':'sleep';
    if(r.area!==r.home&&(p==='evening'||r.energy<35||r.comfort<25))return p==='evening'||!crowded(m)?'return':'rest';
    // Once tired, recover beyond the travel threshold instead of oscillating at 38.
    if(r.energy<(r.routine==='rest'?60:38)||r.comfort<30)return 'rest';
    if(p==='midday'&&n[0]>=45)return 'rest';
    if(p==='evening')return 'rest';
    return n[3]>=50||p==='morning'?'walk':'idle';
  }
  var fields=['energy','social','curiosity','comfort','affinity'];
  var moods=['calm','happy','curious','tired','lonely','uncomfortable','excited','frustrated'];
  function clamp(v,min,max,def){return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):def;}
  function blank(){return {version:3,calm:1,residents:Object.create(null),bonds:Object.create(null),dojo:[],follow:''};}
  function validId(id){return typeof id==='string'&&id.length>0&&id.length<=160&&!/^(?:__proto__|constructor|prototype)$/.test(id);}
  function profile(m){return Object.prototype.hasOwnProperty.call(profiles,m.nature)?profiles[m.nature]:[50,55,50,50,22];}
  function pilot(m){return !!(m.id&&!m.npc&&!m.n&&known(m.a));}
  // Anyone who lives in the ranch may walk with the trainer, swimmers too; swimmers just never travel on their own.
  function joins(m){return !!(m&&m.id&&!m.npc&&known(m.a));}
  // Team gathering: the members stay where they were called until the trainer leaves the map, and nobody else comes in meanwhile.
  // Runtime only: a saved snapshot always has them back home.
  var held=Object.create(null),shut='',walked={id:'',t:0};
  function hold(m,area){var r=state(m);if(!r||!joins(m)||!known(area))return false;if(following(m))return true;held[m.id]=1;r.area=area;r.target=null;r.position=null;r.visitUntil=0;r.legReady=0;cnt=null;return true;}
  function unhold(m){if(m)delete held[m.id];}
  function gather(area){shut=known(area)?area:'';}
  function disperse(){shut='';Object.keys(held).forEach(function(id){var r=data.residents[id];delete held[id];if(r&&id!==data.follow&&r.area!==r.home){r.area=r.home;r.target=null;r.position=null;r.nextTrip=now()+130000+random()*200000;}});cnt=null;}
  function snapshot(){var d=JSON.parse(JSON.stringify(data));Object.keys(held).forEach(function(id){var r=d.residents[id];if(r&&id!==d.follow&&r.area!==r.home){r.area=r.home;r.target=null;r.position=null;}});return d;}
  function fresh(m){var p=profile(m);return {home:m.a,area:m.a,energy:78,social:72,curiosity:45+p[3]*.3,comfort:82,affinity:20,mood:'calm',last:now(),nextTrip:now()+60000+random()*180000,target:null,visitUntil:0,legReady:0,routine:'idle',xp:0,wins:0,losses:0,lastTouch:0,lastEmotion:0,plays:0,lastPlay:0,lastEvent:'',position:null};}
  function load(raw){
    data=blank();cnt=null;activeCount=0;held=Object.create(null);shut='';walked={id:'',t:0};
    if(!raw||raw.version!==3)return;
    Object.keys(raw.residents||{}).forEach(function(id){
      if(!validId(id))return;
      var x=raw.residents[id];if(!x||typeof x!=='object')return;
      var r=fresh({a:typeof x.home==='string'?x.home:'',nature:''});
      fields.forEach(function(k){r[k]=clamp(x[k],0,100,r[k]);});
      r.area=typeof x.area==='string'?x.area:r.home;
      r.target=known(x.target)?x.target:null;
      r.visitUntil=clamp(x.visitUntil,0,now()+600000,0);
      r.legReady=clamp(x.legReady,0,now()+600000,0);
      r.routine=['idle','walk','rest','sleep','return'].indexOf(x.routine)>=0?x.routine:'idle';
      r.mood=moods.indexOf(x.mood)>=0?x.mood:'calm';
      ['last','lastTouch','lastEmotion','lastPlay'].forEach(function(k){r[k]=clamp(x[k],0,now()+600000,r[k]);});
      // A legitimate long home cooldown must survive reloads; still bound malformed future values.
      r.nextTrip=clamp(x.nextTrip,0,now()+1500000,r.nextTrip);
      ['xp','wins','losses','plays'].forEach(function(k){r[k]=Math.floor(clamp(x[k],0,1000000,0));});
      r.lastEvent=typeof x.lastEvent==='string'?x.lastEvent.slice(0,80):'';
      if(x.position&&typeof x.position.area==='string'&&Number.isFinite(x.position.x)&&Number.isFinite(x.position.y)){r.position={area:x.position.area,x:x.position.x,y:x.position.y,d:Math.floor(clamp(x.position.d,0,7,0))};if(x.position.area==='centro'){var layout=readPostoLayout(x.position.layout);if(layout)r.position.layout=layout;}}
      data.residents[id]=r;if(active(id))activeCount++;
    });
    Object.keys(raw.bonds||{}).forEach(function(k){var b=raw.bonds[k];if(!b||!validId(b.a)||!validId(b.b)||b.a===b.b)return;
      var pair=key(b.a,b.b),e=data.bonds[pair]={a:b.a,b:b.b,value:raw.calm?clamp(b.value,-100,100,0):Math.max(-15,clamp(b.value,-100,100,0)),last:clamp(b.last,0,now(),0),meetings:Math.floor(clamp(b.meetings,0,1000000,0))};
      // Optional evidence only on pairs that had a meaningful field conflict. Older saves remain valid.
      if(raw.calm&&Number.isFinite(b.fieldAt)&&b.fieldAt>=0){
        e.fieldAt=clamp(b.fieldAt,0,now(),0);
        e.fieldConflicts=Math.floor(clamp(b.fieldConflicts,0,6,0));
      }
      if(raw.calm&&typeof b.naturalRival==='boolean'&&Number.isFinite(b.naturalAt)&&b.naturalAt>=0){
        e.naturalAt=clamp(b.naturalAt,0,e.last,0);
        e.naturalRival=b.naturalRival&&e.value<=-30;
        if(b.naturalRival&&!e.naturalRival)e.naturalAt=e.last;
      }
    });
    if(validId(raw.follow)&&data.residents[raw.follow])data.follow=raw.follow;
    if(Array.isArray(raw.dojo))data.dojo=raw.dojo.filter(function(e){return e&&validId(e.winner)&&validId(e.loser)&&e.winner!==e.loser&&Number.isFinite(e.time);}).slice(-100).map(function(e){return {winner:e.winner,loser:e.loser,time:e.time,rounds:Math.floor(clamp(e.rounds,2,8,4))};});
  }
  function state(m){
    if(!m||m.npc||!validId(m.id))return null;
    var r=data.residents[m.id];
    if(!r){r=data.residents[m.id]=fresh(m);if(active(m.id))activeCount++;cnt=null;}
    if(r.home!==m.a||!pilot(m)&&!following(m)&&!held[m.id]&&r.area!==m.a||!known(r.area)&&r.area!==m.a){
      if(data.follow===m.id)data.follow='';
      delete held[m.id];
      r.home=r.area=m.a;r.position=null;r.nextTrip=now()+120000;r.target=null;r.visitUntil=0;r.legReady=0;cnt=null;
    }
    if(r.target&&!known(r.target)){r.target=null;cnt=null;}
    return r;
  }
  function adjust(r,k,d){r[k]=clamp(r[k]+d,0,100,50);}
  function emotion(r,time){
    if(r.energy<24)return 'tired';
    if(r.comfort<27)return 'uncomfortable';
    if(r.social<25)return 'lonely';
    // A Dojo result stays for five minutes; a friendly moment (touch, play, a good encounter) replaces it earlier.
    if(time-r.lastEmotion<(r.lastEvent==='dojo'&&r.mood!=='happy'?300000:45000)&&['happy','excited','frustrated'].indexOf(r.mood)>=0)return r.mood;
    if(r.curiosity>72)return 'curious';
    if(r.social>76&&r.comfort>67)return 'happy';
    return 'calm';
  }
  function tick(m,ctx){
    var r=state(m);if(!r)return null;
    var t=now(),dt=Math.max(0,Math.min(ctx.offline?1200:60,(t-r.last)/1000));r.last=t;
    if(Number.isFinite(ctx.hour))r.routine=routine(m,ctx.hour);
    var p=profile(m),activity=ctx.activity||'idle',rest=activity==='sleep'||activity==='rest',active=activity==='walk'||activity==='fight';
    adjust(r,'energy',dt*(rest?.20:activity==='fight'?-.23:active?-.055:.022));
    adjust(r,'social',dt*(ctx.offline?0:activity==='social'?.14:rest?-.008:-(.014+p[1]*.00045)));
    // Home walks and offline rest replenish curiosity toward a Nature-specific equilibrium.
    if(ctx.offline||r.area===r.home)r.curiosity=clamp(r.curiosity+(48+p[3]*.35-r.curiosity)*(1-Math.exp(-dt/600)),0,100,50);
    else adjust(r,'curiosity',dt*(activity==='walk'?-.08:rest?-.008:.025+p[3]*.0004));
    // Weather discomfort is modest; recovery is automatic. No irreversible penalties.
    var bad=['chuva','tempestade','granizo','neve','areia'].indexOf(ctx.weather)>=0;
    adjust(r,'comfort',dt*(rest?.16:bad?-(.012+p[4]*.002):.065));
    r.mood=emotion(r,t);return r;
  }
  function key(a,b){return JSON.stringify([a,b].sort());}
  function bond(a,b){if(!a||!b||!validId(a.id)||!validId(b.id)||a.id===b.id)return null;return data.bonds[key(a.id,b.id)]||null;}
  function relate(a,b,delta,cooldown){
    if(!state(a)||!state(b)||a.id===b.id)return;
    var k=key(a.id,b.id),e=data.bonds[k]||(data.bonds[k]={a:a.id,b:b.id,value:0,last:0,meetings:0});
    if(e.meetings&&now()-e.last<(cooldown||0))return;
    e.value=clamp(e.value+delta,-100,100,0);e.last=now();e.meetings++;
    // Keep a tombstone after reconciliation so a stale copy cannot resurrect the origin.
    if(e.naturalRival&&e.value>-30){e.naturalRival=false;e.naturalAt=e.last;}
    return e;
  }
  function linked(a,b,k){return Array.isArray(a[k])&&a[k].indexOf(b.id)>=0;}
  // These are preferences in the existing ranch profiles, not canon personality claims.
  function fieldConflict(a,b,ta,tb,A,B,ctx){
    if(!ctx||ctx.field!==true||ctx.area==='dojo'||!known(ctx.area)||A.area!==ctx.area||B.area!==ctx.area||
      !active(a.id)||!active(b.id)||following(a)||following(b)||held[a.id]||held[b.id]||
      !Object.prototype.hasOwnProperty.call(profiles,a.nature)||!Object.prototype.hasOwnProperty.call(profiles,b.nature)||
      a.eq&&a.eq===b.eq||a.dr&&b.dr||linked(a,b,'am')||linked(b,a,'am')||linked(a,b,'ri')||linked(b,a,'ri'))return false;
    // A playful prank which actually irritates a more reserved, incompatible partner.
    var p=profile(a),q=profile(b),gap=Math.abs((p[3]-p[0])-(q[3]-q[0]));
    var happy=function(t){return ['alegria','musica','emocao','amor'].indexOf(t)>=0;};
    var reserved=function(m){return ['tr','cu','re'].indexOf(m.pe)>=0;};
    if(gap>=45&&(a.pe==='ar'&&reserved(b)&&happy(ta)&&tb==='raiva'||b.pe==='ar'&&reserved(a)&&happy(tb)&&ta==='raiva'))return true;
    // Exercise and sparring are not hostility. Competitive rivalry remains the Dojo's own system.
    return false;
  }
  function encounter(a,b,ta,tb,ctx){
    var A=state(a),B=state(b);if(!A||!B||a.id===b.id)return;
    var positive=['amor','alegria','musica','emocao'],delta=ta==='batalha'&&tb==='batalha'?-1:
      ta==='raiva'||tb==='raiva'?-2:positive.indexOf(ta)>=0&&positive.indexOf(tb)>=0?6:1;
    var old=bond(a,b),before=old?old.value:0,t=now(),count=old&&old.fieldConflicts||0,baseDelta=delta;
    // The original 45 s relation cooldown still applies. Repeated meaningful friction
    // contributes at most every 120 s; neutral reactions cannot manufacture evidence.
    var qualified=fieldConflict(a,b,ta,tb,A,B,ctx)&&(!old||!Number.isFinite(old.fieldAt)||t-old.fieldAt>=120000);
    var next=qualified?Math.min(6,count+1):count, floor=qualified&&next>=4?-36:-15;
    if(qualified)delta=-6;
    if(delta<0&&old&&old.value+delta<floor)delta=Math.min(0,floor-old.value);
    var changed=relate(a,b,delta,45000);
    if(changed&&qualified){
      changed.fieldConflicts=next;changed.fieldAt=t;
      // Only a threshold crossing due to field friction is a NEW natural rival.
      // Existing Dojo/dynamic rivals (no marker) keep their established reactions.
      if(before>-30&&changed.value<=-30){changed.naturalRival=true;changed.naturalAt=changed.last;}
    }
    else if(changed&&baseDelta===6&&count)changed.fieldConflicts=Math.max(0,count-2);
    // Keep all existing energy/comfort/mood/curiosity effects; a stronger bond update is not a punishment.
    [[A,ta],[B,tb]].forEach(function(v){var r=v[0],x=v[1];adjust(r,'social',baseDelta>0?12:3);adjust(r,'curiosity',-5);
      if(x==='raiva'||x==='suor'){adjust(r,'comfort',-7);r.mood='frustrated';}
      else if(positive.indexOf(x)>=0){adjust(r,'comfort',4);r.mood=x==='emocao'?'excited':'happy';}
      else if(x==='batalha'){adjust(r,'energy',-5);r.mood='excited';}
      r.lastEmotion=now();r.lastEvent='encounter';});
  }
  function touch(m){
    var r=state(m);if(!r)return null;
    if(r.lastTouch&&now()-r.lastTouch<12000)return 'duvida';
    r.lastTouch=now();adjust(r,'affinity',3);adjust(r,'social',7);adjust(r,'comfort',2);
    r.mood=r.affinity>50?'excited':'happy';r.lastEmotion=now();r.lastEvent='trainer';return r.affinity>50?'amor':'alegria';
  }
  // Companion: one resident walks with the trainer. It leaves the population count, takes no trips
  // and may enter any map the trainer enters; released, it goes home through the normal travel rules.
  function following(m){return !!m&&!!data.follow&&data.follow===m.id;}
  function follow(m){
    if(!m){data.follow='';cnt=null;return true;}
    var r=state(m);if(!r||!joins(m))return false;
    delete held[m.id];data.follow=m.id;r.target=null;r.visitUntil=0;r.legReady=0;r.lastEvent='follow';cnt=null;return true;
  }
  function accompany(m,area){var r=state(m);if(!r||!following(m)||!known(area))return false;r.area=area;r.position=null;cnt=null;return true;}
  // Returns false when there is no walkable way home: the caller sends the resident straight home.
  function release(m){
    var r=state(m);if(!r||!following(m))return true;
    data.follow='';cnt=null;r.lastEvent='release';
    if(r.area===r.home){r.nextTrip=now()+130000+random()*200000;return true;}
    if(!pilot(m)||!route(m,r.area,r.home))return false;
    r.target=r.home;r.legReady=now()+5000;return true;
  }
  // Night catch-up: visitors return offscreen, never changing their assigned habitat or history.
  // A trainer's explicit companion or gathered team is exempt.
  function nightAway(m){var r=state(m);return !!(r&&joins(m)&&!following(m)&&!held[m.id]&&r.area!==r.home);}
  function settleNight(m){if(!nightAway(m))return false;var r=state(m);
    r.area=r.home;r.position=null;r.target=null;r.visitUntil=0;r.legReady=0;
    r.nextTrip=Math.max(r.nextTrip,now()+600000+random()*300000);cnt=null;return true;}
  function sendHome(m){var r=state(m);if(!r)return;if(following(m))data.follow='';r.area=r.home;r.target=null;r.position=null;r.nextTrip=now()+130000+random()*200000;cnt=null;}
  // Playing: a varied routine is worth more than repeating it, so each throw in a row gives a little less.
  function play(m){
    var r=state(m);if(!r)return null;
    if(now()-r.lastPlay>600000)r.plays=0;
    adjust(r,'affinity',[4,3,2,1][Math.min(3,r.plays)]);adjust(r,'social',10);adjust(r,'curiosity',-3);adjust(r,'comfort',2);adjust(r,'energy',-4);
    r.plays++;r.lastPlay=r.lastEmotion=now();r.mood=r.affinity>50?'excited':'happy';r.lastEvent='play';
    return r.energy<24||r.plays>=8?'sono':r.affinity>50?'coracao':'alegria';
  }
  // Walking together: every half minute of actual walking with the companion is worth one point. The seconds in between are not saved.
  function stroll(m,dt){
    if(!following(m)||!(dt>0))return false;
    var r=state(m);if(!r)return false;
    if(walked.id!==m.id)walked={id:m.id,t:0};
    walked.t+=Math.min(dt,1);if(walked.t<30)return false;
    walked.t-=30;adjust(r,'affinity',1);return true;
  }
  function weight(m,name){var r=state(m);if(!r)return 0;
    return name==='recanto'?(100-r.energy)*.55+(100-r.comfort)*.32:
      name==='amigo'?(100-r.social)*.50:
      name==='jornada'?(100-r.social)*.40:
      name==='explorar'?r.curiosity*.34:0;
  }
  function winProbability(a,b){
    var A=state(a),B=state(b);if(!A||!B)return .5;
    function skill(r,m){return 35+r.energy*.38+Math.min(30,Math.log(1+r.xp)*5)+profile(m)[3]*.14+r.comfort*.08;}
    return clamp(.5+(skill(A,a)-skill(B,b))/140,.20,.80,.5);
  }
  function chooseWinner(a,b){return random()<winProbability(a,b)?a:b;}
  function finishDojo(winner,loser,rounds){
    var A=state(winner),B=state(loser);if(!A||!B||winner.id===loser.id)return;
    A.wins++;B.losses++;A.xp+=12;B.xp+=7;
    [A,B].forEach(function(r){adjust(r,'energy',-12);adjust(r,'social',8);adjust(r,'curiosity',-8);r.lastEmotion=now();r.lastEvent='dojo';});
    A.mood='excited';B.mood='frustrated';relate(winner,loser,-2,0);
    data.dojo.push({winner:winner.id,loser:loser.id,time:now(),rounds:rounds});if(data.dojo.length>100)data.dojo.shift();
  }
  function recentPair(a,b){return data.dojo.slice(-3).some(function(e){return e.winner===a.id&&e.loser===b.id||e.winner===b.id&&e.loser===a.id;});}
  // A resident moves one adjacent leg at a time; home never changes through travel.
  function trip(m,night,hour,weather){var r=state(m),k=r&&r.area+'>'+r.target,out=trip0(m,night,hour,weather);if(r&&r.area+'>'+r.target!==k)cnt=null;return out;}
  function trip0(m,night,hour,weather){
    var r=state(m);if(!r||!pilot(m)||following(m)||held[m.id])return null;
    var t=now(),period=night?'night':phaseOf(m,Number.isFinite(hour)?hour:12);
    var endDay=period==='evening'||period==='night'||m.a==='dojo'&&period==='afternoon',
      tired=r.energy<35||r.comfort<25,full=!endDay&&crowded(m),
      returning=endDay||tired&&(r.area===r.home||!full),
      badWeather=['tempestade','granizo','areia'].indexOf(weather)>=0;
    if(returning){if(r.area===r.home){r.target=null;return null;}r.target=r.home;}
    if(t<r.legReady)return null;
    // A committed route survives changing density. But tired visitors with crowded
    // homes may rest in an open habitat instead of immediately bouncing home.
    if(!returning&&tired&&full&&r.area!==r.home&&r.target!==r.home&&closed.indexOf(r.area)<0){
      r.target=null;r.nextTrip=Math.max(r.nextTrip,t+90000);return null;
    }
    if(!returning&&badWeather&&r.target&&r.target!==r.home&&(r.area===r.home||closed.indexOf(r.area)<0)){
      if(r.area===r.home){r.target=null;r.nextTrip=Math.max(r.nextTrip,t+45000);}
      else r.legReady=t+45000;
      return null;
    }
    if(r.area!==r.home&&!r.target){
      if(t<Math.max(r.visitUntil,r.nextTrip))return null;
      if(!full||closed.indexOf(r.area)>=0)r.target=r.home;
      else if(pop(r.area,m.id)<limit()){
        // If home is still crowded and this habitat has room, stay for a while.
        r.nextTrip=t+120000;return null;
      }
    }
    if(!r.target){
      // Full homes no longer bypass the timer or health; congestion is not a command to travel.
      if(returning||t<r.nextTrip)return null;
      if(r.energy<58||r.comfort<40||r.curiosity<38||(period==='midday'&&profile(m)[0]>=65)||badWeather){
        r.nextTrip=t+45000;return null;
      }
      var lim=limit(),drive=profile(m)[3],reach=full||drive>=80?3:drive>=65?2:1;
      var candidates=Object.keys(edges).map(function(a){return {a:a,path:route(m,r.area,a),n:pop(a,m.id)};}).filter(function(v){
        return v.a!==m.a&&v.a!==r.area&&closed.indexOf(v.a)<0&&v.n<lim&&v.path&&v.path.length>0&&v.path.length<=reach&&
          v.path.slice(0,-1).every(function(p){return pop(p,m.id)<lim;});});
      if(!candidates.length){r.nextTrip=t+120000;return null;}
      // Keep nearby places as the default; explorers sometimes choose an eligible farther place.
      var far=candidates.filter(function(v){return v.path.length>1;});
      if(!full&&drive>=65&&far.length&&random()<Math.min(.28,(drive-50)/140))candidates=far;
      candidates.sort(function(a,b){return a.path.length-b.path.length||a.n-b.n;});
      r.target=candidates[Math.min(candidates.length-1,Math.floor(random()*2))].a;
    }
    if(r.target===r.area){r.target=null;return null;}
    var path=route(m,r.area,r.target);
    if(!path||!path.length){r.target=null;r.nextTrip=t+45000;return null;}
    if(shut&&path[0]===shut){r.legReady=t+12000;return null;}   // a team is gathered there: wait next door
    return path[0];
  }
  function arrive(m,area,entry,layoutMode,legacyHint){
    var r=state(m);if(!r||!pilot(m)||!known(r.area)||edges[r.area].indexOf(area)<0||
      (area!==m.a&&restricted.indexOf(area)>=0)||!allowed(m,r.area,area))return false;
    r.area=area;r.position=null;r.legReady=now()+15000+random()*15000;cnt=null;
    if(entry&&Number.isFinite(entry[0])&&Number.isFinite(entry[1]))position(m,area,entry[0],entry[1],0,layoutMode,legacyHint);
    // Keep voyages occasional: first trip may be soon, but after returning home wait
    // roughly 10–20 minutes, depending modestly on Nature. A fuller home gets a longer visit.
    if(area===r.home){r.target=null;r.visitUntil=0;r.nextTrip=now()+600000+random()*300000+(90-profile(m)[3])*5000;}
    else if(area===r.target||!r.target){r.target=null;cnt=null;r.visitUntil=r.nextTrip=now()+(crowded(m)?420000:210000)+random()*180000;}
    adjust(r,'curiosity',-9);adjust(r,'energy',-4);r.lastEvent='travel';cnt=null;return true;
  }
  /* treino de ação do Dojo (Bruno, 31/12): a amizade com o treinador sobe igual para os dois, ganhando ou perdendo, na mesma escada de brincar (4, 3, 2, 1).
     Amigos se aproximam; os outros viram rivais em cerca de oito treinos. Devolve o antes e o depois, para a tela do fim. */
  function training(winner,loser,rounds,friends){
    var A=state(winner),B=state(loser);if(!A||!B||winner.id===loser.id)return null;
    var laco=function(){var e=bond(winner,loser);return e&&Number.isFinite(e.value)?e.value:0;},t=now(),v=laco(),out={affinity:{},bond:[v,v]},n=0;
    [A,B].forEach(function(r){if(t-r.lastPlay>600000)r.plays=0;n=Math.max(n,r.plays);});
    [[winner,A],[loser,B]].forEach(function(q){var r=q[1],de=r.affinity;adjust(r,'affinity',[4,3,2,1][Math.min(3,n)]);adjust(r,'energy',-8);adjust(r,'social',8);adjust(r,'curiosity',-6);
      r.plays++;r.lastPlay=r.lastEmotion=t;r.lastEvent='dojo';out.affinity[q[0].id]=[de,r.affinity];});
    A.wins++;B.losses++;A.xp+=12;B.xp+=7;A.mood='excited';B.mood='frustrated';
    relate(winner,loser,friends?4:v>0?-8:-4,0);out.bond[1]=laco();
    data.dojo.push({winner:winner.id,loser:loser.id,time:t,rounds:rounds});if(data.dojo.length>100)data.dojo.shift();
    return out;
  }
  function defer(m,ms){var r=state(m);if(r)r.legReady=now()+ms;}
  /* Optional coordinate metadata for the Posto layout only. Existing V3 schema and all other habitats unchanged. */
  function postoCoord(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=4096&&Math.abs(p.y)<=4096?{x:p.x,y:p.y,d:Math.floor(clamp(p.d,0,7,0))}:null;}
  function readPostoLayout(v){if(!v||v.id!=='posto-field-geometry-v1'||(v.active!=='field'&&v.active!=='legacy'))return null;var legacy=postoCoord(v.legacy),field=postoCoord(v.field);if(!legacy&&!field)return null;return {id:v.id,active:v.active,legacy:legacy,field:field,legacyOrigin:postoCoord(v.legacyOrigin)||legacy};}
  function position(m,area,x,y,d,layoutMode,legacyHint){var r=state(m);if(!r||r.area!==area||!Number.isFinite(x)||!Number.isFinite(y))return;var p={area:area,x:x,y:y,d:Math.floor(clamp(d,0,7,0))};if(area==='centro'){var old=r.position&&r.position.area===area?r.position:null,l=readPostoLayout(old&&old.layout);if(layoutMode==='field'||l){if(!l)l={id:'posto-field-geometry-v1',active:'field',legacy:postoCoord(old),field:null,legacyOrigin:postoCoord(old)};if(layoutMode==='field'){var safe=postoCoord(legacyHint)||l.legacy;if(!safe)return;l.active='field';l.field=postoCoord(p);l.legacy=safe;
          // Old clients understand only top-level x/y. Keep those always in the legacy coordinate space.
          p.x=safe.x;p.y=safe.y;p.d=safe.d;
        }else{l.active='legacy';l.legacy=postoCoord(p);if(!l.legacyOrigin)l.legacyOrigin=l.legacy;}p.layout=l;}}r.position=p;}
  load(options.initial);
  return {load:load,setRoster:setRoster,state:state,pilot:pilot,joins:joins,pop:pop,crowded:crowded,tick:tick,bond:bond,encounter:encounter,touch:touch,weight:weight,winProbability:winProbability,chooseWinner:chooseWinner,finishDojo:finishDojo,training:training,recentPair:recentPair,trip:trip,arrive:arrive,route:route,routine:routine,nightAway:nightAway,settleNight:settleNight,defer:defer,position:position,following:following,follow:follow,accompany:accompany,release:release,sendHome:sendHome,play:play,stroll:stroll,hold:hold,unhold:unhold,gather:gather,disperse:disperse,snapshot:snapshot};
}

  var D=JSON.parse(el.textContent),box=document.querySelector('.reserva .mapa-box'),mapa=box.querySelector('.mapa'),chaoImg=mapa.querySelector('img.chao'),T=D.t,u=D.u;
  /* POSTO_FIELD — default Posto renderer with automatic asset fallback.
     V3, account, camera, DOM controls and one simulation loop remain host-owned.
     Explicit legacy switch and QA hooks are local test-only, never public query controls. */
  var postoQA=/^(localhost|127\.0\.0\.1|test\.local)$/.test(location.hostname)&&new URLSearchParams(location.search).has('rancho-teste'),postoFlag=!(postoQA&&new URLSearchParams(location.search).has('posto-legacy'));
  var postoOld=D.cenas.centro,postoOldMask=null,postoOldDeep=null,postoReady=null,postoPending=false,postoView=null,postoCanvas=null,postoInfo=null,postoBtns=[],postoError=null,postoId=0,postoActive=false,postoWarm=new Set(),postoWarmRetry=new Map(),postoWarmBusy=0,postoPaused=false,postoMetrics={n:0,total:0,start:0,last:0};
  if(postoFlag){var postoStyle=document.createElement('style');postoStyle.textContent='.reserva .field-painted{background-image:none!important}.reserva .field-shadow-hidden{display:none!important}.reserva .posto-service[hidden]{display:none!important}.reserva .posto-service{font-size:11px;padding:4px 8px;min-height:0}';document.head.appendChild(postoStyle);}
  if(postoFlag)import(new URL(u+'field/posto/host-bridge.mjs',location.href).href).then(function(m){return m.preparePosto();}).then(function(p){postoReady=p;if(ATUAL==='centro'&&!postoActive&&!DESC){abre('centro',null,true);}else if(ATUAL!=='centro'){mapa.style.visibility='';postoPending=false;}}).catch(function(e){postoError=String(e);postoPending=false;mapa.style.visibility='';console.warn('Posto field prep failed',e);});
  function postoRadius(W){return W.eu?7:Math.max(4,W.r||7);}
  function postoLegacyHint(m,x,y,d,origin,candidate){
    var old=postoOld,mk=old.m,r=Math.max(4,(m.lw||20)*(m.k||1)*.32),h=Math.max(22,(m.lw||20)*(m.k||1)*.95);if(!postoOldMask){postoOldMask=Uint8Array.from(atob(mk.b),function(c){return c.charCodeAt(0);});var deep=mk.f||(!old.rasa&&mk.a);if(deep)postoOldDeep=Uint8Array.from(atob(deep),function(c){return c.charCodeAt(0);});}
    function free(x,y){var gx=Math.floor(x/mk.g),gy=Math.floor(y/mk.g);if(gx<0||gy<0||gx>=mk.mw||gy>=mk.mh)return false;var n=gy*mk.mw+gx,bit=7-(n&7);return !(postoOldMask[n>>3]>>bit&1)&&!(postoOldDeep&&postoOldDeep[n>>3]>>bit&1);}
    function fits(x,y){return x>=r&&y>=h&&x<=old.w-r&&y<=old.h-2&&(mk.a||old.andar[Math.floor(y/T)]?.[Math.floor(x/T)]==='.')&&free(x,y)&&free(x-r,y)&&free(x+r,y)&&free(x,y-r*.6)&&free(x-r*.7,y-r*.5)&&free(x+r*.7,y-r*.5);}
    if(candidate&&fits(candidate.x,candidate.y)&&!Object.values(old.saidas||{}).some(function(q){return Math.hypot(candidate.x-q[1],candidate.y-q[2])<58+r;}))return {x:candidate.x,y:candidate.y,d:candidate.d};
    if(origin){var dir=Object.keys(old.saidas||{}).find(function(k){return old.saidas[k][0]===origin;});if(dir){var a=old.saidas[dir],v={L:[1,0],R:[-1,0],T:[0,1],B:[0,-1]}[dir],perp=[v[1],-v[0]];for(var k=18;k<=90;k+=8)for(var i=0;i<9;i++){var z=i===0?0:(i%2?1:-1)*Math.ceil(i/2)*8,X=a[1]+v[0]*k+perp[0]*z,Y=a[2]+v[1]*k+perp[1]*z;if(fits(X,Y))return{x:X,y:Y,d:d};}}}
    var X=Math.round(x*old.w/1024/4)*4,Y=Math.round(y*old.h/768/4)*4;
    for(var k=0;k<=128;k+=4){for(var dx=-k;dx<=k;dx+=4)for(var dy=-k;dy<=k;dy+=4){if(Math.abs(dx)!==k&&Math.abs(dy)!==k)continue;if(fits(X+dx,Y+dy)&&!Object.values(old.saidas||{}).some(function(q){return Math.hypot(X+dx-q[1],Y+dy-q[2])<58+r;}))return{x:X+dx,y:Y+dy,d:d};}}
    return null;
  }
  function postoSavePosition(m,area,x,y,d){if(area==='centro'&&postoActive){if(!postoInfo)return;var resident=V3.state(m);if(!resident||resident.area!==area)return;var old=resident.position,candidate=old&&old.layout&&old.layout.legacy||old&&old.area==='centro'&&!old.layout&&old,legacy=postoLegacyHint(m,x,y,d,null,candidate);if(legacy)V3.position(m,area,x,y,d,'field',legacy);}else V3.position(m,area,x,y,d);}
  function postoArrive(m,area,entry,origin){if(area==='centro'&&D.cenas.centro.fieldRevision&&entry){var hint=postoLegacyHint(m,entry[0],entry[1],0,origin);return V3.arrive(m,area,entry,'field',hint);}return V3.arrive(m,area,entry);}

  function postoStop(){if(postoView){postoView.destroy();postoView=null;}if(postoCanvas){postoCanvas.remove();postoCanvas=null;}postoInfo=null;postoBtns=[];if(camada)camada.querySelectorAll('.field-painted,.field-shadow-hidden').forEach(function(e){e.classList.remove('field-painted','field-shadow-hidden');});postoActive=false;postoPaused=false;}
  function postoFail(e){postoError=String(e);console.warn('Posto bridge fallback',e);postoStop();postoPending=false;mapa.style.visibility='';postoReady=null;D.cenas.centro=postoOld;if(PONTO)PONTO.centro=[347,262,347,322];portalCache=Object.create(null);mapMasks=Object.create(null);setTimeout(function(){if(ATUAL==='centro')abre('centro',null,true);},0);}
  function postoMount(){if(!postoActive)return;postoMetrics={n:0,total:0,start:performance.now(),last:0};postoCanvas=document.createElement('canvas');postoCanvas.className='cenario posto-field';postoCanvas.width=postoCanvas.height=1;postoCanvas.setAttribute('aria-hidden','true');camada.appendChild(postoCanvas);postoView=postoReady.mount(postoCanvas,TrainerSprites);if(SOM)postoView.audio.setEnabled(true);
    postoBtns=postoReady.services.map(function(q){var b=document.createElement('button');b.type='button';b.className='posto-service pr-bt suave curto';b.textContent=q.name;b.hidden=true;b.style.cssText='position:absolute;left:'+q.world[0]+'px;top:'+(q.world[1]-38)+'px;transform:translateX(-50%);z-index:9700;white-space:nowrap;pointer-events:auto';b.addEventListener('click',function(e){e.stopPropagation();postoInteract(q.id);});camada.appendChild(b);return {q:q,b:b};});
  }
  function postoNear(){if(!postoActive||!EU||!postoInfo||!postoInfo.interior||!V3ready||painelAberto()||JOGO||TOR||MENU)return null;
    var k=null,d=24;postoBtns.forEach(function(v){if(v.q.room!==postoInfo.interior)return;var n=Math.hypot(EU.x-v.q.world[0],EU.y-v.q.world[1]);if(n<d){d=n;k=v;}});return k;}
  function postoInteract(id){var q=postoNear();if(!q||id&&q.q.id!==id)return false;EU.rota=[];TECLA={};
    if(q.q.id==='diary-rivalries'&&diarioUI){diarioUI.open();return true;}
    if(q.q.id==='expeditions'&&expedUI){expedUI.abre();return true;}
    if(q.q.id==='trainer-cards'||q.q.id==='habitat-registry'){var link=document.querySelector('.reserva .voltar');if(link){link.click();return true;}}
    return false;}
  function postoFrame(W){
    if(!W.el||W.el.style.visibility==='hidden'||W.fora||W.partiuV3||W.emCasa&&W.casa&&W.casa[3]==='sai')return null;
    if(W.eu){var novo=W.renderNovo,fw=novo?32:EUF[0],fh=novo?40:EUF[1],ay=novo?36:EUF[1],src=novo&&typeof TrainerSprites!=='undefined'?TrainerSprites.urls(u,GEN).land:trainerLand(GEN),im=imgG(src);
      if(!im.complete||!im.naturalWidth)return null;return {image:im,sx:(W.renderCol||0)*fw,sy:(W.renderDir||0)*fh,w:fw,h:fh,x:W.renderX,y:W.renderY,scale:novo?1:EUK,anchorY:ay};}
    var s=W.s;if(!s||!W.imgAt)return null;var im=imgG(W.imgAt);if(!im.complete||!im.naturalWidth)return null;
    var ln=W.lin===8?W.d:W.lin===2?W.lado+(W.perfil&&s[4].length>=4?2:0):0,k=W.nk||W.m.k||1,o=s[4][ln]||0;
    return {image:im,sx:W.f*s[0],sy:s[5]+ln*s[1],w:s[0],h:s[1],x:Math.round(W.x+(W.gdx||0)-s[0]/2),y:Math.round(W.y-s[1]+o*k-W.alt)+(W.raso||0),scale:k,flipY:!!W.renderPend};
  }
  function postoWarmVisible(W){if(!navigator.onLine||!navigator.serviceWorker?.controller||postoWarmBusy>=4||!W.imgAt)return;var url;try{url=new URL(W.imgAt,location.href);}catch(e){return;}if(url.origin!==location.origin||!/^\/.*img\/reserva\/a\/atlas\/[a-z0-9_.-]+\.(png|webp)$/i.test(url.pathname)||postoWarm.has(url.href)||Date.now()<(postoWarmRetry.get(url.href)||0))return;postoWarm.add(url.href);postoWarmBusy++;fetch(url.href).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}).catch(function(){postoWarm.delete(url.href);postoWarmRetry.set(url.href,Date.now()+15000);}).finally(function(){postoWarmBusy--;});}
  function postoPause(){if(postoView&&!postoPaused){postoPaused=true;postoView.audio.setEnabled(false);postoView.reset();}}
  function postoResume(){if(postoView&&postoPaused){postoPaused=false;if(SOM)postoView.audio.setEnabled(true);}}
  document.addEventListener('visibilitychange',function(){if(document.hidden)postoPause();else postoResume();});
  function postoDraw(t){if(!postoActive||!postoView)return;postoResume();var renderStart=performance.now();
    try{var pf=EU&&postoFrame(EU);var x=Math.min(D.w-1,Math.max(0,Math.floor((vx0||0)-64))),y=Math.min(D.h-1,Math.max(0,Math.floor((vy0||0)-64))),w=Math.max(1,Math.min(D.w-x,Math.ceil((vw||D.w)+128))),h=Math.max(1,Math.min(D.h-y,Math.ceil((vh||D.h)+128)));
      if(postoCanvas.width!==w||postoCanvas.height!==h){postoCanvas.width=w;postoCanvas.height=h;}postoCanvas.style.transform='translate('+x+'px,'+y+'px)';var painted=[],actors=[];
      ws.forEach(function(W){if(W.eu)return;var k=W.nk||W.m.k||1,px=(W.s&&W.s[0]||64)*k+Math.abs(W.gdx||0)+16,py=(W.s&&W.s[1]||64)*k+Math.abs(W.alt||0)+16;var outOfView=W.x<x-px||W.x>x+w+px||W.y<y-py||W.y>y+h+py;if(outOfView&&Math.hypot(W.x-(EU?EU.x:x+w/2),W.y-(EU?EU.y:y+h/2))>185){W.el.classList.remove('field-painted');if(W.sb)W.sb.classList.remove('field-shadow-hidden');return;}var f=postoFrame(W);if(!f){W.el.classList.remove('field-painted');if(W.sb)W.sb.classList.remove('field-shadow-hidden');return;}if(!W.postoId)W.postoId='resident-'+(++postoId);actors.push({id:W.postoId,x:W.x,y:W.y,d:W.d,i:W.f||0,run:W.st==='anda'||W.st==='vai',r:W.r,zOffset:W.alt||0,grounded:!(W.alt>0),npc:!!W.m.npc,bodyHeight:Math.min(f.h,W.m.ch||f.h)*f.scale,bodyWidth:Math.min(f.w,W.m.lw||f.w)*f.scale,frame:f});painted.push(W);postoWarmVisible(W);});
      var out=postoView.draw({player:EU&&pf?{x:EU.x,y:EU.y,d:EU.d,phase:EU.spritePhase||0,moving:!!EU.anda,r:7,zOffset:EU.alt||0,grounded:!EU.alt,frame:pf}:null,actors:actors,time:t,camX:x,camY:y,zoom:1,raining:CEU&&CEU.tipo==='tempestade'?1.35:CEU&&CEU.tipo==='chuva'?1:0,sound:SOM,hidden:document.hidden,reducedMotion:calmo});
      if(!out)return;postoInfo=out;postoMetrics.n++;postoMetrics.total+=performance.now()-renderStart;postoMetrics.last=performance.now();if(postoPending){postoPending=false;mapa.style.visibility='';}if(EU)EU.el.classList.toggle('field-painted',!!pf);painted.forEach(function(W){W.el.classList.add('field-painted');if(W.sb)W.sb.classList.add('field-shadow-hidden');});var near=postoNear();postoBtns.forEach(function(v){v.b.hidden=v!==near;});
    }catch(e){postoFail(e);}}
  /* POSTO_FIELD_LOCAL_END */
  /* BETA_RANCH_START: opt-in authenticated ranch. The historical direct URL
     continues to be its public legacy ranch; the beta route never reads it. */
  var BETA_MODE=new URLSearchParams(location.search).get('beta')==='1',BetaUID=null,BetaExiting=false,BetaFailed=false,BetaNames=Object.create(null),BetaStatus=null,BetaMain=null;
  /* Conta vinculada (Bruno, 31/12: "Só vincula as contas mesmo"): quem já tinha rancho entra pelo beta e cai no rancho de sempre, com o mesmo save;
     os Pokémon dos cards criados no beta moram nele também. A marca fica no aparelho e só vale com a conta certa conectada. */
  var VINC=false,VINC_BETA=!BETA_MODE&&new URLSearchParams(location.search).get('conta')==='beta';
  try{VINC=!BETA_MODE&&typeof PokeRanchBeta!=='undefined'&&typeof PokeRanchBeta.linked==='function'&&localStorage.getItem('pokeranch-vinculada')==='1'&&new URLSearchParams(location.search).get('descanso')===null;}catch(e){}
  /* Uma conta, um rancho (Bruno, 31/12: "Estão cruzando infos"). Este rancho é de quem tem a conta vinculada e de quem só visita, sem login.
     Outra conta conectada vai para o rancho dela, por qualquer endereço; sem login, a porta do beta (?conta=beta) volta para a entrada. */
  var PORTA_N=0,PORTA_UID=null,PORTA_SAI=false,PORTA_VISITA=false,PORTA_MAIN=null;
  try{if(!BETA_MODE&&new URLSearchParams(location.search).get('descanso')===null&&localStorage.getItem('pokeranch-outra-conta')==='1'){PORTA_MAIN=document.querySelector('.reserva main');if(PORTA_MAIN)PORTA_MAIN.style.visibility='hidden';}}catch(e){}
  function portaMostra(){if(PORTA_MAIN){PORTA_MAIN.style.visibility='';PORTA_MAIN=null;}}
  function portaSai(destino){
    if(PORTA_SAI)return;PORTA_SAI=true;
    if(V3ready)try{fechaDojoManual();fechaExpedConta();posicoesV3();salvaV3();diarioStore.flush();}catch(e){}
    V3ready=false;V3rosterReady=false;V3pendingUid=undefined;NUVEM=nuvemNova(null);
    var m=document.querySelector('.reserva main');if(m){m.inert=true;m.style.visibility='hidden';}
    if(destino)location.replace(destino);else location.reload();
  }
  /* resolve true quando o rancho desta página pode abrir para esta conta */
  function porta(user){
    var n=++PORTA_N,B=typeof PokeRanchBeta!=='undefined'&&typeof PokeRanchBeta.owner==='function'?PokeRanchBeta:null,antes=PORTA_UID;
    if(PORTA_SAI)return Promise.resolve(false);if(!B){portaMostra();return Promise.resolve(true);}
    if(!user){B.mark(null,false);
      if(VINC_BETA){portaSai(u+'beta/');return Promise.resolve(false);}
      if(antes&&VINC){portaSai();return Promise.resolve(false);}   /* saiu da conta: os Pokémon dos cards dela não ficam na tela */
      PORTA_UID=null;PORTA_VISITA=true;portaMostra();return Promise.resolve(true);}
    if(!user.email){PORTA_UID=user.uid;portaMostra();return Promise.resolve(true);}   /* o Google sempre manda o e-mail; sem ele não dá para saber de quem é a conta, e nada muda */
    return B.owner(user).then(function(dona){
      if(n!==PORTA_N||PORTA_SAI)return false;
      B.mark(user,dona);
      if(!dona){var q=new URLSearchParams(location.search);q.delete('conta');q.set('beta','1');portaSai(u+'rancho.html?'+q+location.hash);return false;}
      /* primeira vez da conta neste aparelho, ou login feito com a página já aberta: reabre já sabendo dela, para os Pokémon dos cards criados no beta virem junto */
      var marca=false;try{marca=localStorage.getItem('pokeranch-vinculada')==='1';}catch(e){}
      if(antes&&antes!==user.uid||marca&&(!VINC||PORTA_VISITA)){portaSai();return false;}
      PORTA_UID=user.uid;portaMostra();return true;
    },function(){if(n!==PORTA_N||PORTA_SAI)return false;portaMostra();return true;});
  }
  if(VINC_BETA){var volta=document.querySelector('.reserva .voltar');if(volta){volta.href=u+'beta/';var vt=volta.querySelector('span');if(vt)vt.textContent='Trainer Cards';}}
  if(BETA_MODE){
    var betaBoy=document.querySelector('.reserva .eu-bt[data-eu="piedro"]');
    if(betaBoy){betaBoy.dataset.eu='hajime';betaBoy.dataset.n='4,6,6,6,4,6,6,6';}
    D.mons=D.mons.filter(function(m){return !!m.npc;});
    Object.keys(D.cenas).forEach(function(k){D.cenas[k].baias=[];});
    el.textContent=JSON.stringify(D);  // keep the private run's active DOM roster empty on init
    BetaMain=document.querySelector('.reserva main');
    if(BetaMain){BetaMain.inert=true;BetaMain.setAttribute('aria-busy','true');}
    var back=document.querySelector('.reserva .voltar');
    if(back){back.href=u+'beta/';var text=back.querySelector('span');if(text)text.textContent='Trainer Cards';}
    var profile=document.querySelector('.reserva .perfil');
    if(profile)profile.textContent='Seu rancho';
    BetaStatus=document.createElement('p');BetaStatus.className='beta-aviso';BetaStatus.setAttribute('role','status');BetaStatus.style.cssText='margin:8px 0 12px;padding:10px 14px;border-radius:10px;background:#eef9ef;color:#24563f;font:700 14px/1.4 Nunito,sans-serif';
    BetaStatus.textContent='Carregando seu rancho…';
    var parent=BetaMain&&BetaMain.parentNode;
    if(parent)parent.insertBefore(BetaStatus,BetaMain);
  }
  function betaNotice(msg,error){
    if(!BetaStatus)return;
    BetaStatus.hidden=false;BetaStatus.textContent=msg;
    if(error){BetaStatus.setAttribute('role','alert');BetaStatus.style.background='#fff1cc';BetaStatus.style.color='#593600';var a=document.createElement('a');a.href=u+'beta/';a.textContent=' Voltar aos Trainer Cards';BetaStatus.appendChild(a);}
  }
  function betaExit(){
    if(BetaExiting)return;BetaExiting=true;
    if(V3ready){try{fechaDojoManual();fechaExpedConta();posicoesV3();salvaV3();diarioStore.flush();}catch(e){}}
    V3ready=false;V3rosterReady=false;V3pendingUid=undefined;
    D.mons=D.mons.filter(function(m){return !!m.npc;});
    if(BetaMain){BetaMain.inert=true;BetaMain.style.display='none';}
    betaNotice('A conta mudou. Voltando ao login…');
    location.replace(u+'beta/');
  }
  function betaTrainerKey(){return BETA_MODE?'reserva-eu:beta:'+(BetaUID||'sem-conta'):'reserva-eu';}
  function defaultTrainer(){return BETA_MODE?'hajime':'piedro';}
  function trainerLand(g){return u+(g==='hajime'?'img/reserva/treinador/hajime-land-10cb4fe7.png':'img/reserva/treinador/'+g+'.png?v=5');}
  /* BETA_RANCH_END */

  /* calmo (Reduzir movimento no sistema) tira só enfeite: clima, ondas, água viva, quadros dos objetos, estalos, efeitos de golpe, bandos, balanço da lancha.
     Jogo, simulação, opções, viagens, jardim, torneio, eventos, expedições e save nunca dependem dele (PR-009, tests/open-world/reduced-motion*.cjs). */
  var calmo=matchMedia('(prefers-reduced-motion: reduce)').matches,NS='http://www.w3.org/2000/svg';
  var DIR=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];
  function dirDe(vx,vy){if(!Number.isFinite(vx)||!Number.isFinite(vy))return 0;return [2,1,0,7,6,5,4,3][Math.round(Math.atan2(vy,vx)/Math.PI*4+8)%8];}
  function sorteia(l){return l[Math.floor(Math.random()*l.length)];}
  /* jeito de cada Pokémon pela família da Nature (conceito de personalidades, 29/12):
     v velocidade, p tempo parado, z chance de cochilar de dia, d espaço que mantém dos outros,
     eu chance de ir até o treinador (negativo: se afasta), fv chance de voltar ao lugar favorito */
  var JE={ag:{v:1.35,p:.5,z:.08,d:1,eu:.35,fv:.15},fi:{v:1,p:1,z:.1,d:1,eu:.12,fv:.3},tr:{v:.7,p:1.9,z:.3,d:1.1,eu:.06,fv:.5},
    cu:{v:.9,p:1.3,z:.12,d:1.2,eu:.1,fv:.35},ge:{v:.9,p:1,z:.14,d:.9,eu:.3,fv:.3},re:{v:.85,p:1.4,z:.14,d:1.8,eu:-.4,fv:.5},ar:{v:1.15,p:.8,z:.1,d:1,eu:.15,fv:.15}};
  var JE0={v:1,p:1,z:.14,d:1,eu:0,fv:0};
  function je(W){return JE[W.m.pe]||JE0;}
  function amigo(A,B){if(A.m.dr&&B.m.dr)return false;var b=V3&&V3.bond(A.m,B.m);return !!(b&&b.value>=24||A.m.am&&B.m.id&&A.m.am.indexOf(B.m.id)>=0);}
  /* todos os dragões são rivais entre si (Bruno, 30/12), também os que entram ou evoluem pelo card */
  function rival(A,B){if(A.m.dr&&B.m.dr)return true;var b=V3&&V3.bond(A.m,B.m);return !!(b&&b.value<=-30||A.m.ri&&B.m.id&&A.m.ri.indexOf(B.m.id)>=0);}
  function hashN(t){var h=0;for(var i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return Math.abs(h);}
  // No eager load of the entire archive. The active scene requests its own textures.
  // Only the screensaver warms its next scene; dedup in-flight URLs, max 4 requests.
  var PREC=new Map(),PREQ=[],PREACTIVE=0;
  function drenaPre(){while(PREACTIVE<4&&PREQ.length){var job=PREQ.shift();PREACTIVE++;
    (function(j){var im=new Image(),done=false,timer=setTimeout(finish,6000);
      function finish(){if(done)return;done=true;clearTimeout(timer);im.onload=im.onerror=null;PREC.delete(j.src);PREACTIVE--;j.ok();drenaPre();}
      im.onload=im.onerror=finish;im.src=j.src;})(job);
  }}
  function carrega(src){if(PREC.has(src))return PREC.get(src);var ok,p=new Promise(function(resolve){ok=resolve;});PREC.set(src,p);PREQ.push({src:src,ok:ok});drenaPre();return p;}
  function precarrega(nome){var C2=D.cenas[nome];if(!C2)return Promise.resolve();
    var urls=new Set([u+'img/reserva/cena/'+C2.chao]);
    (C2.fl||[]).forEach(function(f){urls.add(u+'img/reserva/cena/'+f[0]);});
    D.mons.forEach(function(m){if(m.a===nome|| (C2.baias||[]).some(function(b){return b[0]===m.r;}))urls.add(m.at[0]);});
    return Promise.all(Array.from(urls,carrega));
  }
  var S=1,Z=1,C=null,ws=[],camada=null,MB=null,MA=null,MF=null,ML=null,LAVA=[],MK=null,terra=[],agua=[],TD=null;
  var DESC=!BETA_MODE&&new URLSearchParams(location.search).get('descanso')!==null;   /* descanso de tela: mapa na tela toda, sem botões nem treinador, trocando de área sozinho (Bruno, 29/12) */
  if(DESC)document.documentElement.classList.add('descanso');
  function VW(){return innerWidth||document.documentElement.clientWidth||screen.width;}function VH(){return innerHeight||document.documentElement.clientHeight||screen.height;}   /* papel de parede (Lively): a página pode abrir com a janela ainda sem tamanho */
  var VISW=704,VISH=416,OX=0,OY=0;
  /* modo jogo (celular): ZT afasta a câmera, de 0 (o mapa cobre a tela) a 1. Quando o mapa fica menor que a tela, em volta aparecem as áreas vizinhas, do mapa-múndi (Bruno, 31/12: "a câmera ficou muito próxima") */
  var MJ=document.documentElement.classList.contains('modo-jogo'),ZT=0,ZPERTO=1,ZLONGE=1,VOLTA=null,VNOME='',ZANIM=0;if(MJ)try{ZT=Math.max(0,Math.min(1,+localStorage.getItem('reserva-zoom')||0));}catch(e){}
  function vizinhos(){if(!MJ)return;var F=typeof criaMapaReserva==='function'&&criaMapaReserva.fundo,L=F&&F.LUGAR[VNOME],on=!!L&&(OX>1||OY>1);
    if(!VOLTA){if(!on)return;VOLTA=document.createElement('div');VOLTA.className='mj-volta';VOLTA.innerHTML='<i class="noite"></i>';box.insertBefore(VOLTA,mapa);VOLTA.style.backgroundImage='linear-gradient(rgba(8,26,20,.5),rgba(8,26,20,.5)),url('+u+F.MUNDO+')';VOLTA.style.backgroundSize='auto,'+F.W+'px '+F.H+'px';noiteVolta();}
    VOLTA.style.display=on?'':'none';if(!on)return;var x=OX/S,y=OY/S;   /* do tamanho exato da tela, para não criar rolagem */
    VOLTA.style.width=Math.floor(D.w*S+2*OX)/S+'px';VOLTA.style.height=Math.floor(D.h*S+2*OY)/S+'px';VOLTA.style.backgroundPosition='0 0,'+(x-L[0])+'px '+(y-L[1])+'px';VOLTA.style.transform='scale('+S+')';}
  function noiteVolta(){var n=VOLTA&&camada&&camada.querySelector('.noite');if(n){var q=VOLTA.firstChild.style;q.display=n.style.display;q.backgroundColor=n.style.backgroundColor;}}
  /* p: ponto da tela que fica parado; q: ponto do mapa que está nele. Sem os dois, a câmera fica no treinador */
  if(MJ){box.telaMJ=function(){return {S:S,OX:OX,OY:OY,perto:ZPERTO,longe:ZLONGE,t:ZT};};
    box.zoomMJ=function(t,p,q){cancelAnimationFrame(ZANIM);ZT=Math.max(0,Math.min(1,t));escala();if(p){box.scrollLeft=q[0]*S+OX-p[0];box.scrollTop=q[1]*S+OY-p[1];ajusta();}};
    box.guardaZoomMJ=function(){try{localStorage.setItem('reserva-zoom',ZT.toFixed(3));}catch(e){}marcaZoom();};}
  function marcaZoom(){var b=document.querySelector('.reserva .zm');if(!b)return;var longe=ZT>.75;b.classList.toggle('longe',longe);b.removeAttribute('aria-pressed');b.textContent=longe?'Aproximar a câmera':'Afastar a câmera';b.title=b.textContent;}
  /* o botão: perto, meio, longe e volta */
  function passaZoom(){var de=ZT,ate=ZT<.25?.5:ZT<=.75?1:0,t0=performance.now();cancelAnimationFrame(ZANIM);
    (function q(){var k=calmo?1:Math.min(1,(performance.now()-t0)/240);ZT=de+(ate-de)*k*(2-k);escala();if(k<1)ZANIM=requestAnimationFrame(q);else box.guardaZoomMJ();})();}
  function escala(){var fs=document.fullscreenElement===box||DESC||MJ,pw=fs?VW():box.parentNode.clientWidth-6,wS=pw/VISW,top=box.getBoundingClientRect().top+scrollY,hS=fs?VH()/VISH:(innerHeight-Math.min(top,innerHeight*.45)-16)/VISH,base=DESC?Math.max(wS,hS):fs?Math.max(wS,VH()/D.h):Math.min(wS,hS),antes=S;if(base<1)base=1;   /* descanso e tela cheia: o mapa cobre a tela toda, sem faixas (Bruno, 30/12) */
    var zf=1;if(MJ){ZPERTO=base;ZLONGE=Math.min(base,Math.max(Math.min(wS*VISW/D.w,VH()/D.h),Math.min(1,base*.78)));zf=Math.pow(ZLONGE/base,ZT);}
    var cabe=zf===1&&Z===1&&wS>=base&&(fs?D.w*base<=VW()+1&&D.h*base<=VH()+1:D.w<=VISW&&D.h<=VISH);
    box.style.width=Math.min(pw,Math.round(VISW*base))+6+'px';box.style.overflow=cabe?'hidden':'auto';S=base*Z*zf;
    mapa.style.width=D.w+'px';mapa.style.height=D.h+'px';
    OX=fs?(VW()-D.w*S)/2:0;OY=fs?(VH()-D.h*S)/2:0;if(!DESC){OX=Math.max(0,OX);OY=Math.max(0,OY);}
    mapa.style.transform='translate('+OX+'px,'+OY+'px) scale('+S+')';box.style.height=(Math.round(VISH*base)+(box.style.overflow==='auto'&&Z===1&&D.w<=VISW?Math.max(0,box.offsetHeight-box.clientHeight-6):0))+'px';if(MJ){mapa.style.marginRight=Math.min(0,Math.ceil((S-1)*D.w))+'px';mapa.style.marginBottom=Math.min(0,Math.ceil((S-1)*D.h))+'px';vizinhos();}ajusta();if(DESC)panDescanso(1);else if(fs&&S!==antes)centraEu();}
  /* descanso em mapa maior que a tela: a vista acompanha o Piedro devagar */
  function panDescanso(dt){if(!EU)return;var a=VW(),b=VH(),fx=Math.min(0,Math.max(a-D.w*S,a/2-EU.x*S)),fy=Math.min(0,Math.max(b-D.h*S,b/2-EU.y*S)),k=Math.min(1,dt*1.5),nx=OX+(fx-OX)*k,ny=OY+(fy-OY)*k;
    if(D.w*S<=a+1)nx=(a-D.w*S)/2;if(D.h*S<=b+1)ny=(b-D.h*S)/2;
    if(Math.abs(nx-OX)<.05&&Math.abs(ny-OY)<.05)return;OX=nx;OY=ny;mapa.style.transform='translate('+OX.toFixed(1)+'px,'+OY.toFixed(1)+'px) scale('+S+')';ajusta();}
  var vx0=0,vy0=0,vw=0,vh=0;function ajusta(){vx0=(box.scrollLeft-OX)/S;vy0=(box.scrollTop-OY)/S;vw=box.clientWidth/S;vh=box.clientHeight/S;if(MJ){if(OX>0){vx0=0;vw=D.w;}if(OY>0){vy0=0;vh=D.h;}}}   /* com vizinhas em volta, a vista do jogo é só o mapa: a plaquinha não passa da beirada */
  /* arrastando depressa, chuva e cenário são desenhados com folga em volta da tela, para nada aparecer vazio (Bruno, 30/12) */
  var ROLOU=-1e9;function folga(m){return performance.now()-ROLOU<700?Math.max(m,160):m;}
  box.addEventListener('scroll',function(){var x=vx0,y=vy0;ajusta();if(Math.abs(vx0-x)>5||Math.abs(vy0-y)>5)ROLOU=performance.now();},{passive:true});addEventListener('resize',escala);
  function chao(cx,cy){var r=C.andar[cy];return r?r[cx]:'#';}
  function tapado(px,py){var gx=Math.floor(px/MK.g),gy=Math.floor(py/MK.g);if(gx<0||gy<0||gx>=MK.mw||gy>=MK.mh)return true;var n=gy*MK.mw+gx;return (MB[n>>3]>>(7-(n&7)))&1;}
  /* água pelo desenho (Bruno, 30/12): a margem de areia fica livre, só a água em si bloqueia; nadadores ficam na água */
  function noMapa(M,px,py){if(!M)return false;var gx=Math.floor(px/MK.g),gy=Math.floor(py/MK.g);if(gx<0||gy<0||gx>=MK.mw||gy>=MK.mh)return false;var n=gy*MK.mw+gx;return (M[n>>3]>>(7-(n&7)))&1;}
  function molha(px,py){return noMapa(MA,px,py);}
  /* jeitos de andar próprios (Bruno, 31/12: "Empoleon nadando como um dos comportamentos dele", "Torkoal andando na lava", "floatzel nadando"). Folhas de Pokémon Ranger 2, tools/nado.py → D.nado.
     Na água (só onde o mapa tem água funda, m.f): a folha vale enquanto ele nada e boia. Quem vive em terra, como o Empoleon, entra, nada um tempo e sai (W.banho, passoBanho); quem o card já põe para nadar no Lago nada sempre.
     Na lava: só quem tem a folha pisa nela (W.lv, máscara m.l do mapa).
     Vale pela espécie, para qualquer card; forma diferente e shiny ficam com a folha normal, porque a cor não bate. */
  function nadoDe(m){var N=D.nado;if(!N||!m||m.npc||m.fm||m.sh)return null;return N.dex[m.dex||N.id[m.id]]||null;}
  function naLava(px,py){return !!noMapa(ML,px,py);}
  function fechado(W,px,py){return tapado(px,py)&&!(W.lv&&naLava(px,py));}
  /* a folha própria que vale agora, ou null */
  function nadoAgora(W,s){var m=W.m,n=nadoDe(m),st=W.st;if(!n||W.bordo||W.pulo||W.eu||st==='fila'&&s!==m.w&&s!==m.i)return null;
    if(n.onde==='agua'?!W.nada||m.n&&st==='dorme':!W.naLava)return null;
    var im=imgG(u+n.at[0]);return im.complete&&im.naturalWidth?n:null;}
  /* só a água funda bloqueia quem anda (MF); a rasa dá para atravessar em todo mapa e por todo Pokémon (Bruno, 30/12) */
  function molhado(W,px,py){var r=W.r;return !!MF&&(noMapa(MF,px,py)||noMapa(MF,px-r,py)||noMapa(MF,px+r,py)||noMapa(MF,px,py-r*.6)||noMapa(MF,px-r*.7,py-r*.5)||noMapa(MF,px+r*.7,py-r*.5));}
  function livre(W,px,py){var r=W.r;if(px<r||py<W.h||px>D.w-r||py>D.h-2)return false;return !fechado(W,px,py)&&!fechado(W,px-r,py)&&!fechado(W,px+r,py)&&!fechado(W,px,py-r*.6)&&!fechado(W,px-r*.7,py-r*.5)&&!fechado(W,px+r*.7,py-r*.5);}
  function pode(W,px,py){if(!Number.isFinite(px)||!Number.isFinite(py))return false;if(postoActive){if(W.nav||W.nada)return false;if(W.voa&&W.alt>0)return px>=0&&py>=0&&px<=D.w&&py<=D.h;return postoReady.fits(px,py,postoRadius(W));}if(W.nav)return navega(px,py,W.folga);var cx=Math.floor(px/T),cy=Math.floor(py/T);if(cx<0||cy<0||cx>=C.andar[0].length||cy>=C.andar.length)return false;
    if(W.voa&&W.alt>0)return true;var c=chao(cx,cy);if(MA){if(W.nada)return molha(px,py)&&!tapado(px,py);if(molhado(W,px,py))return false;return livre(W,px,py);}if(c==='#')return false;if(W.nada)return c==='~'&&!tapado(px,py);if(c==='~')return false;return livre(W,px,py);}
  /* presos (Bruno, 31/12: o Charizard ficou na lava): o chão de pouso é conferido como se já estivesse no chão, e quem estiver parado em cima de obstáculo, lava ou água funda vai para um lugar livre */
  function podeChao(W,px,py){var a=W.alt;W.alt=0;var ok=pode(W,px,py);W.alt=a;return ok;}
  function presoAqui(W){var x=W.x,y=W.y;if(!Number.isFinite(x)||!Number.isFinite(y))return false;if(W.nada)return MA?!molha(x,y):false;return fechado(W,x,y)||!!MF&&noMapa(MF,x,y);}
  function soltaPreso(W){if(W.eu||W.fora||W.emCasa||W.indo||W.saindo||W.viagem||W.luta||W.treinando||W.segue||W.vem||W.brinca||W.mergulha||W.pulo||W.st==='vai'||W.st==='fila'||(W.voa&&W.alt>0)||W.m.npc||!presoAqui(W))return false;
    var p=null;for(var k=0;k<6&&!p;k++){var q=lugar(W,true);if(q&&podeChao(W,q[0],q[1]))p=q;}if(!p)return false;
    if(W.voa){W.st='sobe';W.dormindo=0;folha(W);return true;}
    W.x=p[0];W.y=p[1];W.rota=[];W.trilha=null;W.dormindo=0;W.st='para';W.tt=1+Math.random()*2;folha(W);return true;}
  /* ZzZz em todo mundo que dorme (Bruno, 01/01): o sono do PMD (linha 6 dos balões) em laço, sem balão. Quem não tem folha de sono (Sirfetch'd) dorme em pé e também ganha.
     Fica na camada do mapa, acima do escuro da noite, e não no corpo: na copa, no tronco e na estátua do Darmanitan o corpo está mascarado ou escondido */
  function zzz(W){var on=!W.eu&&!W.m.npc&&!W.fora&&(W.st==='dorme'||W.st==='para'&&(W.dormindo||W.emCasa))&&!(W.emCasa&&W.casa&&W.casa[3]==='sai'),z=W.zz;if(!on){if(z)z.hidden=true;return;}
    if(!z){z=W.zz=document.createElement('i');z.className='zz';z.setAttribute('aria-hidden','true');z.style.animationDelay=(-(hashN(W.m.id||W.m.r)%20)/10)+'s';camada.appendChild(z);}
    var m=W.m,c=m.ch||24,o=W.s[4][0]||0;W.zzH=W.emCasa&&W.casa&&W.casa[3]==='pendurado'?0:Math.round((W.st==='dorme'?Math.min(c,W.s[1]-o):c)*(W.nk||m.k||1));
    z.hidden=!!(W.bl&&W.bl.classList.contains('on'));poeZ(W);}
  function poeZ(W){var x=Math.round(W.x),y=Math.round(W.y-W.zzH-(W.alt||0))-16;if(W.zzX!==x||W.zzY!==y){W.zzX=x;W.zzY=y;W.zz.style.transform='translate3d('+x+'px,'+y+'px,0)';}}
  /* ciclo do PMD: parado (Idle), andando (Walk), dormindo (Sleep), comendo, pose ou pulinho (Eat, Pose, Hop) e, nos voadores, voando */
  function folha(W){var m=W.m,e=W.el,s,st=W.st,lin=2;
    if(!Number.isInteger(W.d)||W.d<0||W.d>7)W.d=0;
    W.lado=DIR[W.d][0]<0?1:0;
    if(st==='fila'){s=W.cur.s;lin=s===m.z?1:s===m.w?8:2;}
    else if(W.bordo&&st==='para'){s=m.w;lin=8;}   /* na lancha: olha para a frente, parado no primeiro quadro */
    else if(st==='para'||st==='vai'&&W.chegou){if(m.sub){s=m.w;lin=8;}else s=m.i;}   /* nado submerso do Gemini (29/12): parado, continua nadando */
    else if(st==='dorme'){s=m.z;lin=1;}
    else if(st==='acao')s=W.ac;
    else if((st==='voo'||st==='plana'||st==='sobe'||st==='desce'||st==='vai'&&W.voa&&W.alt>0)&&m.f){s=m.f;lin=8;}   /* decolando, voando e pousando: bate as asas */
    else{s=m.w;lin=8;}
    if(m.sub){s=m.w;lin=8;}   /* Bruno, 29/12: quem tem a folha submersa do Gemini usa só ela na água (sem máscara nem anel) */
    var nd=nadoAgora(W,s);if(nd){s=st==='anda'||st==='vai'&&!W.chegou||st==='fila'&&s===m.w?nd.w:nd.i;lin=8;}W.nd=nd;W.nk=nd?nd.k:0;
    var fa=nd?[u+nd.at[0],nd.at[1],nd.at[2]]:m.at;if(W.imgAt!==fa[0]){W.imgAt=fa[0];e.style.backgroundImage='url('+fa[0]+')';e.style.backgroundSize=fa[1]+'px '+fa[2]+'px';e.style.setProperty('--ik',1/(W.nk||m.k||1));}
    W.lin=lin;e.style.width=s[0]+'px';e.style.height=s[1]+'px';W.s=s;W.f=0;W.ft=0;W.volta=0;
    if(W.bl)W.bl.style.bottom=((s[4][lin===2?W.lado+(W.perfil&&s[4].length>=4?2:0):0]||0)+(m.ch||24)+2)+'px';
    zzz(W);}
  /* balões de reação com os ícones do PMD que o Bruno subiu (29/12): linha da folha e número de quadros */
  var BAL={alegria:[0,2],musica:[0,2],amor:[1,1],emocao:[2,9],duvida:[3,10],raiva:[4,8],batalha:[5,13],sono:[6,10],suor:[7,1]};
  var ITEM={bola:0,coracao:1,nota:2,laco:3,amor:1,musica:2};   /* folha de itens do PMD (Bruno, 30/12): célula de cada peça em fx/itens.png */
  function svgIco(t){if(/^goma-/.test(t))return '<i class="ico gm" style="background-position:'+(-16*t.slice(5))+'px 0"></i>';if(t==='jardim')return '<i class="ico garden-leaf" aria-hidden="true"></i>';if(ITEM[t])return '<i class="ico it" style="background-position:'+(-16*ITEM[t])+'px 0"></i>';var b=BAL[ICONE[t]||t]||BAL.alegria;return '<i class="ico" style="background-position:0 '+(-16*b[0])+'px;--n:'+b[1]+(b[1]>1?';animation:icoB '+(b[1]*.09).toFixed(2)+'s steps('+b[1]+') infinite':'')+'"></i>';}
  /* o rosto no lugar do ícone (Bruno, 31/12): cada balão de emoção mostra o retrato do próprio Pokémon. Objetos (goma, folha do jardim) e gente seguem com o ícone;
     se o retrato ainda não chegou, aparece o ícone e ele troca sozinho. fixo: o treino usa o quadro do ícone como tempo do toque */
  var ROSTO={alegria:['Happy','Joyous','Inspired'],nota:['Happy','Joyous','Inspired'],musica:['Joyous','Happy','Inspired'],coracao:['Joyous','Happy','Inspired'],amor:['Joyous','Happy','Inspired'],emocao:['Surprised','Inspired','Joyous'],curioso:['Inspired','Surprised','Happy'],duvida:['Worried','Stunned','Surprised'],suor:['Stunned','Worried','Surprised'],cansado:['Sigh','Dizzy','Worried'],sono:['Sigh','Dizzy'],dorme:['Sigh','Dizzy'],raiva:['Angry','Shouting','Determined'],batalha:['Determined','Shouting','Angry'],dor:['Pain','Dizzy','Stunned']};
  /* sentidos que só o rosto distingue: qual ícone usam. dorme mostra o rosto de olhos fechados com o z no canto */
  var ICONE={curioso:'duvida',cansado:'suor',dor:'suor',dorme:'sono'};
  var RETR=typeof criaRetratos==='function'?criaRetratos(u):null;
  function balao(W,t,fixo){if(!W.bl){W.bl=document.createElement('span');W.bl.className='balao';W.el.appendChild(W.bl);folha(W);}if(W.zz)W.zz.hidden=true;
    var b=W.bl,q=null,v=b.vez=(b.vez||0)+1;b.t=t;
    if(RETR&&!fixo&&ROSTO[t]&&!W.m.npc&&!W.eu)q=RETR.agora(W.m,ROSTO[t],function(){if(b.vez===v&&b.classList.contains('on')&&b.isConnected)balao(W,t);});
    /* só existe o rosto normal: ele aparece com o ícone da emoção no canto, senão o balão não diria nada */
    b.innerHTML=q?'<i class="rosto" style="'+q.css+'"></i>'+(q.nome==='Normal'||t==='dorme'?'<b class="canto">'+svgIco(t)+'</b>':''):svgIco(t);b.classList.toggle('rt',!!q);if(q)cabeRosto(W);else{b.style.margin='';b.classList.remove('liso');}
    b.classList.remove('sai');void b.offsetWidth;b.classList.add('on');}
  /* o retrato é maior que o ícone: não sai do mapa e não cobre o do vizinho */
  /* o retrato tem 40 pixels: ampliado ou reduzido pela metade do caminho, os olhos somem (Bruno, 31/12: "quebrados" no PC). Cada pixel dele ocupa
     um número inteiro de pixels da tela, o mais perto de 28 do mapa; se o mapa estiver pequeno demais para isso, reduz liso */
  function ladoRosto(z){var d=z*(window.devicePixelRatio||1),f=40*Math.max(1,Math.round(28*d/40))/d;return f>40.01?[40,1]:[f,0];}
  function cabeRosto(W){var b=W.bl;b.style.margin='';var M=mapa.getBoundingClientRect(),z=M.width/D.w||1,L=ladoRosto(z),RT=L[0]+2;b.style.setProperty('--rt',RT+'px');b.classList.toggle('liso',!!L[1]);
    var r=b.getBoundingClientRect(),x=(r.left+r.width/2-M.left)/z,y=(r.top-M.top)/z,dx=0;
    ws.forEach(function(O){var c=O.bl;if(O===W||!c||O.fora||!c.classList.contains('on')||!c.classList.contains('rt'))return;var q=c.getBoundingClientRect(),d=x+dx-(q.left+q.width/2-M.left)/z;
      if(Math.abs((q.top-M.top)/z-y)<RT&&Math.abs(d)<RT)dx+=(d<0||d===0&&W.x<O.x?-1:1)*(RT+1-Math.abs(d));});
    dx=Math.max(RT/2+3-x,Math.min(D.w-RT/2-3-x,dx));b.style.margin='0 0 '+Math.min(0,Math.round(y-3))+'px '+Math.round(dx-RT/2)+'px';b.style.setProperty('--rx',Math.round(-dx)+'px');}
  function semBalao(W){if(W.bl)W.bl.classList.remove('on');if(W.zz)zzz(W);}
  function faisca(W){somGolpe();if(calmo)return;var f=document.createElement('i');f.className='faisca';var c=corpoG(W);
    f.style.transform='translate3d('+Math.round(c.cx-12)+'px,'+Math.round(c.cy-12)+'px,0)';camada.appendChild(f);setTimeout(function(){f.remove();},380);}
  /* fila de passos: encontros e batalhas. Passo = {s: folha, n: voltas, t: segundos, b: balão, hit: quem leva o golpe} */
  function dur(s){var t=0;for(var i=0;i<s[3].length;i++)t+=s[3][i];return t/60;}
  function fila(W,l,cd){W.q=l;W.cdFim=cd;W.st='fila';proximo(W);}
  function proximo(W){var it=W.q.shift();if(!it){W.st='para';W.cur=null;semBalao(W);folha(W);W.tt=1+Math.random()*2;W.cd=W.cdFim||30;W.luta=0;W.perfil=0;if(W.finalCombate){var f=W.finalCombate;W.finalCombate=null;if(f.scope===V3scope&&--f.pending===0){V3.finishDojo(f.winner.m,f.loser.m,f.rounds);diarioEvento('dojo',[f.winner.m,f.loser.m],'dojo');if(diarioUI)diarioUI.schedule();salvaV3();}}if(W.treinoFim){W.treinoFim=0;W.treinando=0;if(W.soltaAlvo){W.soltaAlvo();W.soltaAlvo=null;}}if(W.treinar){W.treinar=0;treino(W);}return;}
    W.cur=it;W.tt=it.t!=null?it.t:dur(it.s)*(it.n||1);folha(W);if(it.b)balao(W,it.b);else if(it.b===0)semBalao(W);if(it.fx)faisca(W);if(it.g)comecaG(W,it.g);
    if(it.alvo)setTimeout(function(){if(W.cur===it){faiscaEm(it.alvo[0],it.alvo[1],it.forte);if(it.aq)golpeAlvo(it.aq,it.ult);}},dur(it.s)*450);}
  /* passo de fila que ataca com golpe do tipo. soco: de perto; senão o especial: os passos marcados com par=g esperam por ele, que chama o próximo na hora certa */
  function comecaG(W,g){if(g.soco){socoG(W,g.B,g.A);return;}var vai=function(o){if(o&&o.cur&&o.cur.par===g)proximo(o);},solta=function(o){if(!o||o.st!=='fila')return;o.q=o.q.filter(function(x){return x.par!==g;});vai(o);};
    especialG({W:W,B:g.B,A:g.A,tp:g.tp,vel:velG(W.m),ataca:function(){vai(W);},para:function(){vai(W);},acerta:function(){if(g.A)golpeAlvo(g.A,1);else vai(g.B);},acaba:function(){solta(W);solta(g.B);if(g.fim)g.fim();},
      vivo:function(){return W.st==='fila'&&!W.torneio&&(!g.B||g.B.st==='fila');}});}
  function passosG(W,g){return [{s:W.m.i,t:9,b:0,g:g,par:g},{s:W.m.ba,t:9,par:g},{s:W.m.i,t:9,par:g}];}
  function faiscaEm(x,y,forte){somGolpe();if(calmo)return;var f=document.createElement('i');f.className='faisca';f.style.transform='translate3d('+Math.round(x-12)+'px,'+Math.round(y-12)+'px,0)'+(forte?' scale(2)':'');f.style.zIndex=9500;camada.appendChild(f);setTimeout(function(){f.remove();},380);}
  /* frustração (Bruno, 30/12): quem perde no Dojo vai bater num toco, pedra ou caixote para treinar */
  var ALVOS_TREINO=/^(chopped_tree|ped\d|crate|caixa|barrel)/;
  /* alvos que quebram (Bruno, 30/12): caixote e pedra do Pokémon Ranger. Inteiros (só tremem) até o último golpe; aí a quebra toca seguida, o monte fica um tempo e o alvo volta. A pedra volta marrom ou cinza. */
  var QUEBRA={caixote:[47,50,10],pedra:[61,64,9],pedra2:[59,63,9],'pedra-gelo':[59,63,9],'pedra-escura':[59,63,9],'pedra-vermelha':[59,63,9]},ALVOS_Q=[];
  /* pedras de enfeite que já existem nos mapas viram quebráveis (Bruno, 30/12): objeto → [tira, desloc. x, desloc. y do quadro 0] */
  var PEDRA_OBJ={'pedra_gelo-n':['pedra-gelo',6,14],pedra_r:['pedra2',5,14],pedra_ard:['pedra-escura',5,14],pedra_verm:['pedra-vermelha',5,14],pedra_obst:['pedra',8,13]};
  function alvosDojo(){var novos=(C.alvos||[]).map(function(a){return {tipos:a[0],x:a[1],y:a[2]};});ALVOS_Q=ALVOS_Q.concat(novos);
    novos.forEach(function(A){var d=document.createElement('div');d.className='alvo';A.d=d;camada.appendChild(d);poeAlvo(A,A.tipos[0]);
      /* área de colisão: a base do alvo */
      var w=QUEBRA[A.tipos[0]][0];for(var py=A.y-14;py<=A.y-2;py+=2)for(var px=A.x-w*.38;px<=A.x+w*.38;px+=2){var gx=Math.floor(px/MK.g),gy=Math.floor(py/MK.g);if(gx<0||gy<0||gx>=MK.mw||gy>=MK.mh)continue;var n=gy*MK.mw+gx;MB[n>>3]|=1<<(7-(n&7));}});}
  /* a pedra do cenário mora na tela única; ao levar golpe vira um elemento por um instante e depois volta */
  function acordaAlvo(A){if(!A.deco||A.d)return;var d=document.createElement('div');d.className='alvo';A.d=d;camada.appendChild(d);poeAlvo(A,A.tipos[0]);A.o.oculto=1;if(CEN)CEN.suja=1;}
  function guardaAlvo(A){if(!A.deco||!A.d||A.quebrado)return;A.o.oculto=0;if(CEN){CEN.suja=1;pintaCenario(performance.now());}if(A.fr){A.fr.cv.remove();A.fr=null;}A.d.remove();A.d=null;}
  function poeAlvo(A,tipo){var q=QUEBRA[tipo];A.tipo=tipo;A.f=0;A.quebrado=0;A.ocupado=0;var d=A.d;
    d.style.cssText='left:'+Math.round(A.x-q[0]/2)+'px;top:'+(A.y-q[1])+'px;width:'+q[0]+'px;height:'+q[1]+'px;z-index:'+(A.z!=null?A.z:A.y)+';background-image:url('+u+'img/reserva/fx/quebra-'+tipo+'.png?v='+D.v+');background-position:0 0;opacity:1';}
  function golpeAlvo(A,ultimo){acordaAlvo(A);if(!A.d.isConnected||A.quebrado)return;clearTimeout(A.volta);if(A.deco&&!ultimo)A.volta=setTimeout(function(){if(A.d&&A.d.isConnected)guardaAlvo(A);},9000);var d=A.d;d.classList.remove('treme');void d.offsetWidth;d.classList.add('treme');
    if(!ultimo)return;A.quebrado=1;var q=QUEBRA[A.tipo],i=0,passo=function(){if(!d.isConnected)return;i++;d.style.backgroundPosition=(-q[0]*i)+'px 0';if(i<q[2]-1)setTimeout(passo,90);
      else{var t0=performance.now(),limite=9000+Math.random()*6000,remonta=function(){if(!d.isConnected)return;var tq=performance.now()-t0;if(tq<4000||tq<limite&&!(EU&&!DESC&&Math.hypot(EU.x-A.x,EU.y-A.y)<170)){setTimeout(remonta,300);return;}d.style.opacity=0;setTimeout(function(){if(!d.isConnected)return;poeAlvo(A,sorteia(A.tipos));d.style.opacity=0;void d.offsetWidth;d.style.opacity=1;if(A.deco)setTimeout(function(){if(d.isConnected)guardaAlvo(A);},600);},500);};setTimeout(remonta,300);}};   /* com o treinador por perto volta em 4 s, para treinar de novo */
    setTimeout(passo,60);}
  function treino(W){var noDojo=C===D.cenas.dojo;if(!W.m.ba||W.fora||(!noDojo&&!ALVOS_Q.length))return;var serial=sceneSerial,melhor=null,md=1e9;
    ALVOS_Q.forEach(function(A){if(A.quebrado||A.ocupado||!A.deco&&(!A.d||!A.d.isConnected))return;if(noDojo&&!A.deco&&EU&&!DESC&&Math.hypot(EU.x-A.x,EU.y-A.y)<170)return;   /* o caixote fica livre para quem está jogando ali perto */var q=QUEBRA[A.tipo],cx=A.x,cy=A.y-q[1]*.45,sorte=Math.random()*400;
      [-1,1].forEach(function(lado){var x=cx+lado*(q[0]*.38+10+(W.m.lw||20)*(W.m.k||1)/2),y=A.y;if(!pode(W,x,y))return;var dd=Math.hypot(x-W.x,y-W.y)+sorte;if(dd<md){md=dd;melhor=[x,y,cx,cy,lado,A];}});});
    if(!melhor&&noDojo)    C.objs.forEach(function(o){if(!ALVOS_TREINO.test(o[0]))return;var t=D.tam[o[0]];if(!t)return;var cx=o[1]+t[0]/2,cy=o[2]+t[1]*.8;
      [-1,1].forEach(function(lado){var x=cx+lado*(t[0]/2+12+(W.m.lw||20)*(W.m.k||1)/2),y=o[2]+t[1]-2;if(!pode(W,x,y))return;var dd=Math.hypot(x-W.x,y-W.y);
        if(ws.some(function(O){return O!==W&&O.treinando&&Math.hypot(O.x-x,O.y-y)<20;}))return;if(dd<md){md=dd;melhor=[x,y,cx,cy,lado];}});});
    if(!melhor)return;var AQ=melhor[5]||null;if(AQ)AQ.ocupado=1;var solta=function(){if(AQ)AQ.ocupado=0;};W.treinando=1;W.luta=1;W.st='vai';W.chegou=0;W.vt=0;W.tx=melhor[0];W.ty=melhor[1];W.lado0=melhor[4]<0?2:6;W.rota=rota(W,melhor[0],melhor[1]);folha(W);
    preparaG(W);var t0=performance.now(),prazo=Math.max(12000,Math.hypot(W.tx-W.x,W.ty-W.y)*55),espera=function(){if(serial!==sceneSerial||W.fora||W.torneio){W.treinando=0;solta();return;}
      if(!W.chegou&&performance.now()-t0<prazo){setTimeout(espera,250);return;}if(!W.chegou){W.treinando=0;W.luta=0;W.st='para';folha(W);solta();return;}
      W.perfil=1;var l=noDojo?[{s:W.m.i,t:.5,b:'batalha'},{s:W.m.i,t:.1,b:0}]:[{s:W.m.i,t:.4}],n=noDojo?5+Math.floor(Math.random()*4):3+Math.floor(Math.random()*3);
      var tpq=AQ&&tipoG(W);for(var k=0;k<n;k++){if(tpq&&k===n-1){acordaAlvo(AQ);l=l.concat(passosG(W,{A:AQ,tp:tpq}));break;}l.push({s:W.m.ba,n:1,alvo:[melhor[2],melhor[3]],aq:AQ,ult:k===n-1,g:AQ?{soco:1,A:AQ}:0});l.push({s:W.m.i,t:.25+Math.random()*.3});}
      l.push({s:W.m.i,t:AQ?1.6:1});fila(W,l,25);W.treinoFim=1;W.soltaAlvo=solta;};
    espera();}
  function encara(A,B){A.d=dirDe(B.x-A.x,B.y-A.y);B.d=dirDe(A.x-B.x,A.y-B.y);}
  /* batalha (Bruno, 29/12): um de frente para o outro, de perfil (direita x esquerda), e não na diagonal */
  /* som (Bruno, 29/12): começa desligado, liga no botão; no descanso e no papel de parede fica mudo */
  var SOMERRO='',SOM=false;try{SOM=!DESC&&localStorage.getItem('reserva-som')==='1';}catch(e){}var SOMT=0,GOLT=0;
  var AC=null,BUF={},TOCA={},AMBK='';
  function somAC(){if(!AC){if(!SOM)return null;try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return null;}}if(AC.state==='suspended')AC.resume();return AC;}
  function somBuf(url){if(BUF[url])return BUF[url];BUF[url]=fetch(/^https?:/.test(url)?url:url+'?v='+(D.somv||'')).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}).then(function(b){return new Promise(function(ok,no){AC.decodeAudioData(b,ok,no);});});BUF[url].catch(function(){delete BUF[url];});return BUF[url];}
  /* Passos ambientais: somente deslocamento real, sem alterar a IA ou a animação.
     12 amostras de foley em uma única faixa de 35 KB; o orçamento limita vozes, nunca moradores. */
  var stepAudio=(function(){
    var url='img/reserva/som/sfx/passos-v1.mp3',names={grass:0,dirt:2,wood:4,snow:6,stone:8,water:10};
    var buffer=null,loading=false,ground=null,groundScene=-1,states=new WeakMap(),voices=new Set(),candidates=[],lastOther=-Infinity,lastTrainer=-Infinity,retryAt=0,frameScene=-1,played=0,counts={};
    function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
    function enabled(){return SOM&&!DESC&&!document.hidden;}
    function warm(){if(!enabled()||buffer||loading||performance.now()<retryAt)return;var ac=somAC();if(!ac){retryAt=performance.now()+10000;return;}loading=true;
      somBuf(url).then(function(b){buffer=b;loading=false;}).catch(function(){loading=false;retryAt=performance.now()+10000;});}
    function reset(){retryAt=0;states=new WeakMap();candidates.length=0;ground=null;groundScene=-1;lastOther=lastTrainer=-Infinity;
      voices.forEach(function(v){try{v.src.stop();}catch(e){}});voices.clear();}
    function sampleGround(){
      if(groundScene===sceneSerial&&ground)return;
      if(!chaoImg.complete||!chaoImg.naturalWidth)return;
      try{var canvas=document.createElement('canvas');canvas.width=Math.ceil(D.w/8);canvas.height=Math.ceil(D.h/8);
        var ctx=canvas.getContext('2d');ctx.drawImage(chaoImg,0,0,canvas.width,canvas.height);
        ground={w:canvas.width,h:canvas.height,data:ctx.getImageData(0,0,canvas.width,canvas.height).data};groundScene=sceneSerial;
      }catch(e){groundScene=sceneSerial;ground={w:0,h:0,data:[]};}
    }
    function material(W){
      if(W.nada||molha(W.x,W.y))return 'water';
      if(ATUAL==='neve')return 'snow';
      if(ATUAL==='celeiro'&&W.y<140||ATUAL==='lago'&&chao(Math.floor(W.x/T),Math.floor(W.y/T)-1)!=='~'&&W.x>1154&&W.x<1198&&W.y>46)return 'wood';
      if(ATUAL==='montanha'&&(W.x>175||W.y<200)||ATUAL==='vale'||ATUAL==='vulcao'||ATUAL==='usina'||ATUAL==='caverna')return 'stone';
      sampleGround();
      if(ground&&ground.w){var x=clamp(Math.floor(W.x/8),0,ground.w-1),y=clamp(Math.floor(W.y/8),0,ground.h-1),p=(y*ground.w+x)*4,d=ground.data;
        if(d[p]>d[p+1]*1.03&&d[p+1]>d[p+2]*1.15)return 'dirt';
        if(d[p+1]>d[p]*1.04&&d[p+1]>d[p+2]*1.06)return 'grass';
      }
      return ATUAL==='dojo'||ATUAL==='tocas'?'dirt':'grass';
    }
    function listener(){return EU?{x:EU.x,y:EU.y}:{x:clamp(vx0+vw/2,0,D.w),y:clamp(vy0+vh/2,0,D.h)};}
    function eligible(W){return W&&!W.nav&&!W.bordo&&!W.fora&&!W.emCasa&&!W.dormindo&&!W.partiuV3&&!W.pulo&&!(W.alt>0.5)&&W.st!=='dorme'&&W.st!=='voo'&&W.st!=='plana'&&W.st!=='sobe'&&W.st!=='desce'&&W.el&&W.el.style.visibility!=='hidden'&&!(W.m&&W.m.npc);}
    function observe(W,x,y,wasGround,dt,t){
      if(!enabled()||!W||frameScene!==sceneSerial)return;
      if(!wasGround||!eligible(W)){states.delete(W);return;}
      var delta=Math.hypot(W.x-x,W.y-y);
      if(!Number.isFinite(delta)||delta>dt*160+2){states.delete(W);return;} // teleporte, não passo
      var who=listener(),dx=W.x-who.x,dy=W.y-who.y,dist=Math.hypot(dx,dy),range=185;
      if(!W.eu&&dist>=range){states.delete(W);return;}
      var s=states.get(W);
      if(!s){if(delta<.01)return;s={acc:0,last:t,seq:0};states.set(W,s);}
      if(delta<.01){if(t-s.last>350)states.delete(W);return;}
      s.last=t;
      var radius=clamp(W.r||6,4,25),stride=W.eu?23.2:W.nada?clamp(22+radius*.35,24,32):clamp(10+radius*.6,13,26);
      // Start each movement after half a stride; subsequent footsteps track distance, not FPS.
      if(!s.seq&&s.acc===0)s.acc=stride*.5;
      s.acc+=delta;if(s.acc<stride)return;s.acc%=stride;s.seq++;
      var attenuation=W.eu?1:Math.pow(1-dist/range,2),gain=W.eu?.125:(.027+radius*.0023)*attenuation;
      if(gain<.003)return;
      candidates.push({trainer:!!W.eu,terrain:material(W),gain:gain,dist:dist,pan:clamp(dx/range,-1,1),
        pitch:(W.eu?1:clamp(1.18-radius*.017,.76,1.13))*(.94+Math.random()*.12),cutoff:W.eu?5800:clamp(5500-dist*20-radius*45,900,5000),score:W.eu?100:gain});
    }
    function play(c,t){
      if(!buffer||!enabled())return false;var ac=somAC();if(!ac||ac.state!=='running')return false;
      var v=null;
      try{var src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=buffer;src.playbackRate.value=c.pitch;
        f.type='lowpass';f.frequency.value=c.cutoff;f.Q.value=.45;g.gain.value=c.gain*(c.terrain==='water'?.65:1);src.connect(f);f.connect(g);
        if(ac.createStereoPanner){var pan=ac.createStereoPanner();pan.pan.value=c.pan*.65;g.connect(pan);pan.connect(ac.destination);}else g.connect(ac.destination);
        v={src:src,trainer:c.trainer};voices.add(v);src.onended=function(){voices.delete(v);};
        var ix=names[c.terrain]+Math.floor(Math.random()*2);
        src.start(0,ix*.48,.43);played++;counts[c.terrain]=(counts[c.terrain]||0)+1;return true;
      }catch(e){if(v)voices.delete(v);return false;}
    }
    function begin(){candidates.length=0;frameScene=sceneSerial;if(enabled()&&!buffer&&!loading)warm();}
    function flush(t){
      if(!enabled()||frameScene!==sceneSerial||!buffer)return;
      candidates.sort(function(a,b){return b.score-a.score;});
      for(var i=0;i<candidates.length;i++){var c=candidates[i];if(c.trainer){if(t-lastTrainer<180||voices.size>=4)continue;if(play(c,t))lastTrainer=t;}
        else{if(t-lastOther<135||voices.size>=3)continue;if(play(c,t))lastOther=t;}}
    }
    return {begin:begin,observe:observe,eligible:eligible,material:material,flush:flush,warm:warm,reset:reset,stats:function(){return {played:played,active:voices.size,counts:Object.assign({},counts),ready:!!buffer};}};
  })();
  document.addEventListener('visibilitychange',function(){if(document.hidden)stepAudio.reset();});
  /* toca um som curto: abafado (passa-baixa), mais grave e baixinho, como se viesse de longe (Bruno: gritos "mais profundos, mais baixos") */
  function somCurto(url,vol,corte,vel){var ac=somAC();if(!ac)return;somBuf(url).then(function(b){var src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=b;src.playbackRate.value=vel||1;f.type='lowpass';f.frequency.value=corte||1600;f.Q.value=.6;g.gain.value=vol;src.connect(f);f.connect(g);g.connect(ac.destination);src.start();}).catch(function(){});}
  /* humanos (pesquisadores, treinadores): um chamado curto do pacote Interface Sounds da Kenney (CC0), cada um num tom; nada gerado por código (Bruno, 29/12) */
  function oi(W){if(!SOM)return;W.voz=W.voz||(.85+Math.random()*.35);somCurto('img/reserva/som/sfx/oi-'+Math.floor(Math.random()*2)+'.mp3',.12,4000,W.voz);}
  function grito(W,atraso,forca){if(W&&W.m&&W.m.npc){if(atraso===0||atraso===undefined)oi(W);return;}if(!SOM||!W||!W.m||!W.m.gr)return;setTimeout(function(){var t=performance.now();if(!forca&&t-SOMT<450)return;SOMT=t;var fora=/^https?:/.test(W.m.gr);somCurto(W.m.gr,.13,fora?1500:20000,.9);},atraso||0);}
  /* golpe (Bruno, 29/12): pancadas secas do pacote "37 hits/punches" (qubodup, CC0), sorteadas e sem abafar */
  function somGolpe(){if(!SOM)return;var t=performance.now();if(t-GOLT<120)return;GOLT=t;somCurto('img/reserva/som/sfx/golpe-'+Math.floor(Math.random()*5)+'.mp3',.16,16000,.97+Math.random()*.08);}
  /* Água espacial V1: reutiliza o rio do rancho, num único loop leve junto às células de água. */
  var waterAudio=(function(){
    var url='img/reserva/som/amb/rio-espacial-v1.mp3',buffer=null,loading=false,voice=null;
    var last=-Infinity,retry=0,silentAt=null,gain=0,pan=0,distance=null;
    var range=180;
    function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
    function enabled(){return SOM&&!DESC&&!document.hidden&&ATUAL&&agua&&agua.length>0;}
    function spatial(x,y,tiles,tileSize){
      var best=Infinity,dx=0;
      for(var i=0;i<tiles.length;i++){
        // Distance to the actual tile rectangle, not its center, so a whole shoreline is audible.
        var tx=tiles[i][0]*tileSize,ty=tiles[i][1]*tileSize;
        var ox=clamp(x,tx,tx+tileSize)-x,oy=clamp(y,ty,ty+tileSize)-y;
        var d=ox*ox+oy*oy;if(d<best){best=d;dx=ox;}
      }
      var dist=Math.sqrt(best),a=clamp(1-dist/range,0,1);
      return {distance:Number.isFinite(dist)?dist:null,gain:.19*a*a,pan:clamp(dx/100,-.65,.65)};
    }
    function release(){
      if(!voice)return;var v=voice;voice=null;
      try{v.s.stop();}catch(e){}
      [v.s,v.g,v.p].forEach(function(n){if(n)try{n.disconnect();}catch(e){}});
    }
    function reset(){release();last=-Infinity;silentAt=null;gain=0;pan=0;distance=null;}
    function update(t){
      if(!enabled()){if(voice||gain||distance!==null)reset();return;}
      if(t-last<200)return;last=t;
      var x=EU?EU.x:clamp(vx0+vw/2,0,D.w),y=EU?EU.y:clamp(vy0+vh/2,0,D.h);
      var p=spatial(x,y,agua,T);gain=p.gain;pan=p.pan;distance=p.distance;
      if(gain<.002){
        if(voice){if(silentAt===null){silentAt=t;voice.g.gain.setTargetAtTime(0,AC.currentTime,.18);}
          if(t-silentAt>=1000)release();}
        return;
      }
      silentAt=null;
      var ac=somAC();if(!ac||ac.state!=='running')return;
      if(!buffer){
        if(!loading&&t>=retry){loading=true;
          // Only cache the decoded buffer here. The next update rechecks the map and sound toggle.
          somBuf(url).then(function(b){buffer=b;loading=false;},function(){loading=false;retry=performance.now()+5000;});}
        return;
      }
      if(!voice){
        var v={s:null,g:null,p:null};try{
          v.s=ac.createBufferSource();v.g=ac.createGain();v.s.buffer=buffer;v.s.loop=true;v.g.gain.value=0;v.s.connect(v.g);
          if(ac.createStereoPanner){v.p=ac.createStereoPanner();v.p.pan.value=pan;v.g.connect(v.p);v.p.connect(ac.destination);}
          else v.g.connect(ac.destination);
          voice=v;v.s.start(0,Math.random()*buffer.duration);
        }catch(e){voice=v;release();return;}
      }
      voice.g.gain.setTargetAtTime(gain,ac.currentTime,.18);
      if(voice.p)voice.p.pan.setTargetAtTime(pan,ac.currentTime,.18);
    }
    return {update:update,reset:reset,stats:function(){return {active:!!voice,ready:!!buffer,gain:gain,pan:pan,distance:distance,area:ATUAL};}};
  })();
  document.addEventListener('visibilitychange',function(){if(document.hidden)waterAudio.reset();});
  addEventListener('pagehide',waterAudio.reset);
  /* Motor da lancha (Bruno, 31/12): arquivo pronto do mod Motorboat, de APercy (MIT), em loop. Volume e tom seguem a velocidade; parado a bordo, marcha lenta; sem ninguém a bordo, desliga.
     O mp3 traz a mesma volta 3 vezes: o loop usa só um trecho do meio, longe do silêncio que o formato põe nas pontas. */
  var motorAudio=(function(){
    var url='img/reserva/som/sfx/motor-lancha.mp3',VOLTA=1.4808163,INICIO=.4,MAX=112,buffer=null,loading=false,retry=0,voice=null,last=-Infinity,off=null,gain=0,rate=0;
    function release(){if(!voice)return;var v=voice;voice=null;try{v.s.stop();}catch(e){}[v.s,v.g].forEach(function(n){if(n)try{n.disconnect();}catch(e){}});}
    function reset(){release();last=-Infinity;off=null;gain=0;rate=0;}
    function update(t){
      if(!SOM||DESC||document.hidden){if(voice||gain)reset();return;}
      if(t-last<90)return;last=t;
      if(!(BARCO&&EU&&EU.nav)){gain=0;
        if(voice){if(off===null){off=t;voice.g.gain.setTargetAtTime(0,AC.currentTime,.12);voice.s.playbackRate.setTargetAtTime(.45,AC.currentTime,.2);}else if(t-off>700){release();off=null;}}
        return;}
      off=null;var k=Math.max(0,Math.min(1,Math.abs(BARCO.v||0)/MAX));gain=.045+.085*k;rate=.62+.5*k;
      var ac=somAC();if(!ac||ac.state!=='running')return;
      if(!buffer){if(!loading&&t>=retry){loading=true;somBuf(url).then(function(b){buffer=b;loading=false;},function(){loading=false;retry=performance.now()+5000;});}return;}
      if(!voice){var v={s:null,g:null};try{v.s=ac.createBufferSource();v.g=ac.createGain();v.s.buffer=buffer;v.s.loop=true;v.s.loopStart=INICIO;v.s.loopEnd=INICIO+VOLTA;v.s.playbackRate.value=.45;v.g.gain.value=0;v.s.connect(v.g);v.g.connect(ac.destination);voice=v;v.s.start(0,INICIO);}catch(e){voice=v;release();return;}}
      voice.g.gain.setTargetAtTime(gain,ac.currentTime,.15);voice.s.playbackRate.setTargetAtTime(rate,ac.currentTime,.22);
    }
    return {update:update,reset:reset,stats:function(){return {active:!!voice,ready:!!buffer,gain:gain,rate:rate};}};
  })();
  document.addEventListener('visibilitychange',function(){if(document.hidden)motorAudio.reset();});
  addEventListener('pagehide',motorAudio.reset);
  /* ambiente por mapa, clima e hora (sons do Moodist, CC0/Pixabay), em loop sem emenda pela Web Audio; de dia, piados de Pidgey bem baixinhos */
  var AMB={centro:[['vento-arvores',.11]],floresta:[['vento-arvores',.17]],campo:[['vento-arvores',.12],['vento',.08]],jardim:[['vento-arvores',.12],['sinos',.015]],
    dojo:[['vento-arvores',.1]],usina:[['zumbido',.16],['vento',.08]],escura:[['sapos',.3],['gotas',.18],['vento-arvores',.07]],lago:[['vento-arvores',.08]],
    neve:[['vento-forte',.2]],montanha:[['vento',.3]],vale:[['vento',.3],['vento-forte',.1]],vulcao:[['fogueira',.34],['vento',.1]],celeiro:[]};
  var PIU={centro:1,floresta:1,campo:1,jardim:1,dojo:1,lago:1};
  var AMB_EXP={'gruta-da-nascente':[['gotas',.2],['rio',.1]],'galerias-dos-fosseis':[['gotas',.12],['vento',.06]],'bosque-escondido':[['vento-arvores',.17]]};   /* nas expedições, só o som do lugar */
  function ambiente(){var quer={},noite=CEU&&CEU.dormir;
    if(DOJO_MANUAL){}else if(SOM&&EXPL&&EXPL.dentro)(EXPL.som||[]).forEach(function(c){quer[c[0]]=c[1];});
    else if(SOM&&ATUAL){(AMB[ATUAL]||[]).forEach(function(c){quer[c[0]]=Math.max(quer[c[0]]||0,c[1]);});
      if(noite&&(PIU[ATUAL]||ATUAL==='celeiro'))quer.grilos=.2;
      var t=CEU&&CEU.tipo;if(t==='chuva'&&!postoActive)quer.chuva=.4;else if(t==='tempestade'){if(!postoActive)quer['chuva-forte']=.42;quer.trovao=.3;}else if(t==='neve'||t==='granizo')quer['vento-forte']=Math.max(quer['vento-forte']||0,.14);else if(t==='areia')quer.vento=Math.max(quer.vento||0,.25);}
    var k=JSON.stringify(quer);if(k===AMBK)return;var ac=somAC();if(!ac)return;AMBK=k;var t0=ac.currentTime;
    Object.keys(TOCA).forEach(function(n){if(quer[n])return;var o=TOCA[n];delete TOCA[n];o.g.gain.cancelScheduledValues(t0);o.g.gain.setValueAtTime(o.g.gain.value,t0);o.g.gain.linearRampToValueAtTime(0,t0+1.5);setTimeout(function(){try{o.s&&o.s.stop();}catch(e){}},1700);});
    Object.keys(quer).forEach(function(n){var v=quer[n],o=TOCA[n];
      if(o){o.g.gain.cancelScheduledValues(t0);o.g.gain.setValueAtTime(o.g.gain.value,t0);o.g.gain.linearRampToValueAtTime(v,t0+1.5);return;}
      o=TOCA[n]={g:ac.createGain()};o.g.gain.value=0;o.g.connect(ac.destination);
      somBuf('img/reserva/som/amb/'+n+'.mp3').then(function(b){if(TOCA[n]!==o)return;var src=ac.createBufferSource();src.buffer=b;src.loop=true;src.connect(o.g);src.start(0,Math.random()*b.duration);o.s=src;var t1=ac.currentTime;o.g.gain.setValueAtTime(0,t1);o.g.gain.linearRampToValueAtTime(v,t1+2);}).catch(function(e){SOMERRO=n+' '+(e&&e.name||'não baixou');if(TOCA[n]===o){delete TOCA[n];AMBK='';}});});}   /* se um som falhar, a próxima passada (4 s) tenta de novo */
  /* bandos de pássaros de primeiro estágio (Bruno, 29/12): passam voando de vez em quando, com as sprites do PMD SpriteCollab,
     e o piado só toca enquanto eles atravessam o mapa (mais baixinho) */
  var AVES=[['pidgey',16],['spearow',21],['taillow',276],['starly',396],['pidove',519],['fletchling',661],['pikipek',731],['rookidee',821]],AVEA={};
  function aveAnim(dex){if(AVEA[dex])return AVEA[dex];var base=TT_SC+'sprite/'+ttDex(dex)+'/';
    AVEA[dex]=fetch(base+'AnimData.xml').then(function(r){if(!r.ok)throw 0;return r.text();}).then(function(t){var x=new DOMParser().parseFromString(t,'text/xml'),o={};
      [].forEach.call(x.getElementsByTagName('Anim'),function(a){var g=function(n){var e=a.getElementsByTagName(n)[0];return e?e.textContent:null;};o[g('Name')]=g('CopyOf')||{w:+g('FrameWidth'),h:+g('FrameHeight'),du:[].map.call(a.getElementsByTagName('Duration'),function(d){return +d.textContent;})};});
      /* batendo as asas, de lado: o Hover do PMD inteiro; do FlapAround (que gira o corpo todo) só os 2 primeiros quadros, asa fechada e aberta (Bruno, 29/12) */
      var nome=['Hover','FlapAround','Float','Walk'].filter(function(n){return o[n];})[0],w=o[nome],k=0,fa=nome==='FlapAround';while(typeof w==='string'&&k++<9){nome=w;w=o[w];}if(!w||!w.w)throw 0;
      return fa?{url:base+nome+'-Anim.png',w:w.w,h:w.h,n:2,dt:.2}:{url:base+nome+'-Anim.png',w:w.w,h:w.h,n:w.du.length,dt:w.du.reduce(function(a,b){return a+b;},0)/60};});
    AVEA[dex].catch(function(){delete AVEA[dex];});return AVEA[dex];}
  /* os bandos são uma variação leve do tempo (Bruno, 29/12): sorteada a cada hora, para a reserva toda; ?aves força */
  function temAves(){if(QS.get('aves')!==null)return true;var s=(Math.floor(Date.now()/36e5)*69621+7)%2147483647;s=(s*16807)%2147483647;s=(s*16807)%2147483647;return s/2147483647<.35;}
  function bando(){setTimeout(bando,15000+Math.random()*30000);if(calmo||EXPL||DOJO_MANUAL||!temAves()||!camada||!ATUAL||!PIU[ATUAL]||document.hidden||(CEU&&CEU.dormir))return;
    var cam=camada,esp=AVES[Math.floor(Math.random()*AVES.length)];
    aveAnim(esp[1]).then(function(A){if(camada!==cam)return;var dir=Math.random()<.5?1:-1,n=3+Math.floor(Math.random()*4),y0=20+Math.random()*D.h*.45,dy=(Math.random()-.5)*D.h*.25,
        b=document.createElement('div'),sb=document.createElement('div'),alt=55+Math.random()*30,dur=(D.w+300)/(86+Math.random()*30),x0=dir>0?-150:D.w+150,x1=dir>0?D.w+150:-150;b.className='bando';
      for(var i=0;i<n;i++){var a=document.createElement('i'),lado=i%2?1:-1,fila=Math.ceil(i/2);a.className='ave';
        a.style.cssText='width:'+A.w+'px;height:'+A.h+'px;background-image:url('+A.url+');background-position:0 '+(-A.h*(dir>0?2:6))+'px;left:'+(-dir*fila*(16+Math.random()*8))+'px;top:'+(lado*fila*(9+Math.random()*6))+'px;--aw:'+(-A.w*A.n)+'px;animation:aveBate '+A.dt.toFixed(2)+'s steps('+A.n+') infinite;animation-delay:-'+(Math.random()*A.dt).toFixed(2)+'s';
        b.appendChild(a);var so=document.createElement('i');so.className='ave-sombra';so.style.left=(parseFloat(a.style.left)+A.w/2-6)+'px';so.style.top=(parseFloat(a.style.top)+A.h*.8)+'px';sb.appendChild(so);}
      sb.className='bando-sombra';   /* sombra no chão, como a dos voadores, um pouco abaixo do bando */
      [[b,0],[sb,alt]].forEach(function(e){e[0].style.transform='translate('+x0+'px,'+(y0+e[1])+'px)';cam.appendChild(e[0]);});b.getBoundingClientRect();
      [[b,0],[sb,alt]].forEach(function(e){e[0].style.transition='transform '+dur.toFixed(1)+'s linear';e[0].style.transform='translate('+x1+'px,'+(y0+dy+e[1])+'px)';});
      setTimeout(function(){b.remove();sb.remove();},dur*1000+400);
      /* piados encavalados, um puxando o outro (1 a 2 s entre eles), enquanto o bando atravessa (Bruno, 29/12) */
      var url='img/reserva/som/gritos/_'+esp[0]+'.mp3',v=.05+Math.random()*.03,r=.95+Math.random()*.15,tq=dur*.12+Math.random()*.8,fim=dur*.88;
      while(tq<fim){(function(tq){setTimeout(function(){if(b.isConnected)somCurto(url,v*(.75+Math.random()*.35),2600,r*(.94+Math.random()*.12));},tq*1000);})(tq);tq+=.6+Math.random()*1.6;}
    }).catch(function(){});}
  setTimeout(bando,8000+Math.random()*15000);
  /* papel de parede e descanso (Bruno, 30/12: um monitor ficou parado na noite de manhã): quando o Windows ou o Lively pausam a página,
     a animação para e a cor do dia não anda; ao voltar, repinta o céu na hora, e a cada 3 horas a página recarrega para pegar a versão nova */
  setInterval(function(){if(CEU&&CEU.pinta)CEU.pinta();},60000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){if(CEU&&CEU.pinta)CEU.pinta();ambiente();}});
  if(DESC){var T0=Date.now(),VIU=Date.now();setInterval(function(){var a=Date.now();if(a-T0>3*36e5||a-VIU>15*6e4)location.reload();VIU=a;},30000);}
  if(!DESC){setInterval(ambiente,4000);['pointerdown','pointerup','click','keydown'].forEach(function(e){document.addEventListener(e,function(){if(SOM&&AC&&AC.state!=='running'&&AC.state!=='closed')AC.resume().catch(function(){});},true);});}   /* o navegador só deixa tocar depois de um toque ou de uma tecla */
  /* rancho.html?som: uma linha com o estado do som, para achar por que não toca num aparelho */
  if(!DESC&&new URLSearchParams(location.search).get('som')!==null){var DS=document.createElement('div'),TS=-1;DS.className='diag-som';DS.style.cssText='position:fixed;left:8px;bottom:8px;z-index:99;padding:6px 10px;border-radius:8px;background:#111;color:#fff;font:12px/1.4 monospace';document.body.appendChild(DS);
    setInterval(function(){var a=AC,anda=a&&a.currentTime!==TS;TS=a?a.currentTime:-1;DS.textContent='botão '+(SOM?'ligado':'desligado')+' · áudio '+(a?(a.state==='running'?(anda?'tocando':'parado'):a.state):'não criado')+' · sons '+(Object.keys(TOCA).map(function(n){return n+(TOCA[n].s?' ok':' baixando');}).join(', ')||'nenhum')+' · erro '+(SOMERRO||'nenhum')+' · saída '+(a?a.destination.channelCount+' canais '+a.sampleRate+' Hz':'-');},1000);}
  function encaraLuta(A,B){preparaG(A,B);A.d=B.x>=A.x?2:6;B.d=A.x>B.x?2:6;A.perfil=B.perfil=1;grito(A,0,1);grito(B,380,1);}
  function aoLado(A,B,pronto){var dx=B.x-A.x,sx=dx<0?-1:1,tx=A.x+sx*Math.max(Math.abs(dx),26),ty=A.y;
    if(Math.abs(B.y-A.y)<=4||!pode(B,tx,ty)||!reto(B,B.x,B.y,tx,ty)){pronto();return;}var serial=sceneSerial;
    fila(A,[{s:A.m.i,t:30,b:'batalha'}],0);A.luta=B.luta=1;
    B.st='vai';B.chegou=0;B.vt=0;B.tx=tx;B.ty=ty;B.lado0=sx>0?6:2;B.rota=[[tx,ty]];folha(B);
    var t0=performance.now(),esp=function(){if(serial!==sceneSerial||A.torneio||B.torneio||A.cena||B.cena)return;if(!B.chegou&&performance.now()-t0<4000){setTimeout(esp,150);return;}if(!B.chegou){B.x=tx;B.y=ty;B.chegou=1;}pronto();};esp();}
  var PARES={alegria:['alegria','musica','alegria'],emocao:['emocao','alegria'],raiva:['raiva','suor','raiva'],
    batalha:['batalha'],sono:['sono','duvida'],musica:['musica','alegria'],duvida:['duvida','emocao']};
  function reacao(W,t,dt0){var m=W.m,i={s:m.i,t:1.6+dt0,b:t},l=[i];
    if(t==='alegria'||t==='emocao'||t==='musica'||t==='nota'||t==='coracao'){var h=m.x[m.x.length-1];if(h)l.push({s:h,n:2});}
    else if(t==='amor'){var p=m.x[0];if(p)l.push({s:p,n:2});}
    else if(t==='raiva'&&m.ba)l.push({s:m.ba,n:1});
    else if(t==='sono'&&m.z)l.push({s:m.z,t:4+Math.random()*3,b:'dorme'});
    else l.push({s:m.i,t:1.2});
    return l;}
  /* ultimo: quem dá o último golpe. plano: com especiais (só no Dojo); nos encontros pelos mapas é só de perto, com a faísca do tipo */
  function golpes(A,B,turnos,ultimo,plano){var la=[],lb=[],quem=[],k;for(k=0;k<turnos;k++)quem.push(ultimo?((turnos-1-k)%2?(ultimo===A?B:A):ultimo):k%2?B:A);var esp=plano?planoG(quem):[];
    for(k=0;k<turnos;k++){var at=quem[k],de=at===A?B:A,da=dur(at.m.ba),dh=dur(de.m.hu),L=Math.max(da,da*.45+dh)+.35;
      var qa=at===A?la:lb,qd=at===A?lb:la,tp=esp[k]&&tipoG(at,de.m);
      if(tp){var g={B:de,tp:tp};passosG(at,g).forEach(function(p){qa.push(p);});qd.push({s:de.m.i,t:9,par:g},{s:de.m.hu,n:1},{s:de.m.i,t:9,par:g});qa.push({s:at.m.i,t:.25});qd.push({s:de.m.i,t:.25});continue;}
      qa.push({s:at.m.ba,n:1,b:0,g:{soco:1,B:de}});qa.push({s:at.m.i,t:L-da});
      qd.push({s:de.m.i,t:da*.45});qd.push({s:de.m.hu,n:1,fx:1});qd.push({s:de.m.i,t:Math.max(0,L-da*.45-dh)});}
    return [la,lb];}
  // Explicit, dragon and pre-existing/Dojo rivalries keep their old reaction probability.
  // Only NEW rivals whose bond crossed the threshold from actual field friction are exempt.
  function battleFieldRival(A,B){
    if(!rival(A,B))return false;
    if(A.m.dr&&B.m.dr||A.m.ri&&B.m.id&&A.m.ri.indexOf(B.m.id)>=0||B.m.ri&&A.m.id&&B.m.ri.indexOf(A.m.id)>=0)return true;
    var b=V3&&V3.bond(A.m,B.m);return !(b&&b.value<=-30&&b.naturalRival===true&&Number.isFinite(b.naturalAt));
  }
  function tipoEncontro(A,B){var r=Math.random(),pa=A.m.pe,pb=B.m.pe;
    // Natural rivalry is a relationship, not a new command to fight.
    if(battleFieldRival(A,B))return r<.7?['batalha','batalha']:['raiva','raiva'];
    if(A.m.eq&&A.m.eq===B.m.eq)return r<.6?['alegria','alegria']:r<.8?['musica','alegria']:['alegria','musica'];   /* reencontro da mesma jornada; entre Pokémon só amizade ou rivalidade, o coração é só para o treinador (Bruno, 30/12) */
    if(amigo(A,B))return r<.5?['alegria','alegria']:['musica','alegria'];
    if(pa==='ar')return [sorteia(['alegria','musica']),sorteia(['duvida','raiva','suor'])];   /* o arteiro apronta, o outro estranha */
    if(pb==='ar')return [sorteia(['duvida','raiva','suor']),sorteia(['alegria','musica'])];
    if(pa==='tr'&&pb==='tr')return ['sono','sono'];
    if(pa==='re'||pb==='re')return [pa==='re'?'suor':'duvida',pb==='re'?'suor':'duvida'];
    if(pa==='fi'&&pb==='fi'&&r<.4)return ['batalha','batalha'];
    var t=sorteia(Object.keys(PARES));return [t,sorteia(PARES[t])];}
  function encontro(A,B){var tt=tipoEncontro(A,B),t=tt[0],tb=tt[1];if((t==='batalha'||tb==='batalha')&&!(A.m.ba&&A.m.hu&&B.m.ba&&B.m.hu))t=tb=battleFieldRival(A,B)?'raiva':'alegria';
    if(t==='batalha'&&tb!=='batalha')t=tb;if(tb==='batalha'&&t!=='batalha')tb=t;
    var cd=25+Math.random()*25;
    V3.encounter(A.m,B.m,t,tb,{field:V3ready&&!DESC&&!document.hidden&&!(CEU&&CEU.dormir),area:ATUAL});
    if(A.m.eq&&A.m.eq===B.m.eq&&(t==='alegria'||t==='musica')&&(tb==='alegria'||tb==='musica'))diarioEvento('encounter',[A.m,B.m],ATUAL);
    if(t==='batalha'){aoLado(A,B,function(){encaraLuta(A,B);var g=golpes(A,B,COMP&&battleFieldRival(A,B)&&ataqueDe(COMP)==='sing'?8:2);fila(A,[{s:A.m.i,t:1.4,b:'batalha'}].concat(g[0]),cd);fila(B,[{s:B.m.i,t:1.4,b:'batalha'}].concat(g[1]),cd);A.luta=B.luta=1;});return;}
    encara(A,B);
    fila(A,reacao(A,t,0),cd);fila(B,reacao(B,tb,.25),cd);}
  /* lugar livre mais perto de um ponto (cama dentro da copa, saída colada na borda) */
  function vaga(W,x,y,max){if(podeChao(W,x,y))return [x,y];
    for(var r=4;r<=max;r+=4)for(var a=0,n=r<16?8:16;a<n;a++){var u=x+Math.cos(a*6.2832/n)*r,v=y+Math.sin(a*6.2832/n)*r;if(podeChao(W,u,v))return [u,v];}return null;}
  /* Pokémon parados, dormindo ou lutando viram obstáculo já no planejamento, em vez de só na trombada */
  function parados(W){var l=[],mul=1.15*je(W).d;for(var i=0;i<ws.length;i++){var O=ws[i];if(O.m===W.m||O.eu&&(O.nav||naBoca(O))||O.fora||O.segue||O.vem||O.brinca||O.voa&&O.alt>0||O.st==='anda'&&!(O.pausa>0)||O.st==='vai'&&!O.chegou||O.emCasa&&O.el&&O.el.style.visibility==='hidden')continue;
      var d=Math.hypot(O.x-W.x,O.y-W.y),q=Math.min((W.r+O.r)*mul+1.5,d-.5);if(q>1)l.push({x:O.x,y:O.y,r:q});}return l;}
  /* todo caminho de Pokémon passa por caminho() (a mesma busca do treinador), com o corpo e as regras dele: água, lava, mata e altura no alto do mapa vêm de pode(). O corpo é arredondado de 2 em 2 px para os parecidos usarem a mesma grade */
  function corpoDe(W){return {x:W.x,y:W.y,r:Math.ceil((W.r||6)/2)*2,h:Math.ceil((W.h||24)/12)*12,nada:W.nada,lv:W.lv,voa:W.voa,alt:0,m:W.m,nav:0};}
  function andaG(W){return W.nada?'n':W.lv?'l':'a';}   /* cada jeito de pisar tem a sua grade */
  var AQ=null;
  /* a grade do corpo de W ainda está sendo preparada? passa na frente da fila */
  function esperaGrade(W){if(!AQ||AQ.ser!==sceneSerial||!AQ.l.length||W.voa&&W.alt>0)return false;var B=corpoDe(W),k=andaG(B)+B.r+'h'+B.h,l=AQ.l;for(var i=0;i<l.length;i++)if(l[i][1]===k){if(i)l.unshift(l.splice(i,1)[0]);return true;}return false;}
  function aqueceGrades(){var ser=sceneSerial,l=[],ex=[],ja={};ws.forEach(function(W){if(W.eu||W.fora)return;var B=corpoDe(W),k=andaG(B)+B.r+'h'+B.h;if(!ja[k]){ja[k]=1;l.push([B,k]);}
      if(B.r>W.r){k=andaG(W)+W.r+'e'+W.h;if(!ja[k]){ja[k]=1;B=corpoDe(W);B.r=W.r;B.h=W.h;ex.push([B,k]);}}});   /* a do corpo exato, usada quando o arredondado não cabe, também fica pronta antes */
    l=l.concat(ex);AQ={ser:ser,l:l};
    (function um(){if(ser!==sceneSerial||!l.length)return;var a=performance.now();do{var B=l[0][0];if(gradeDe(B,function(x,y){return pode(B,x,y);},l[0][1],4))l.shift();}while(l.length&&performance.now()-a<2.5);setTimeout(um,30);})();}
  var BUSCAS=0;   /* quantas buscas já houve nesta rodada: quem ainda vai escolher passeio espera a próxima (30 ms), para duas não caírem no mesmo quadro */
  function busca(W,tx,ty,o){o=o||{};BUSCAS++;var B=corpoDe(W);
    var c=function(x,y){return pode(B,x,y);};o.pode=c;o.chave=andaG(W)+B.r+'h'+B.h;
    var l=caminho(B,tx,ty,o);
    if(!l.length&&B.r>W.r&&pode(W,tx,ty)){B.r=W.r;B.h=W.h;o.chave=andaG(W)+W.r+'e'+W.h;l=caminho(B,tx,ty,o);}   /* não coube arredondado: tenta com o corpo exato */
    return l;}
  /* caminho até um ponto marcado (cama, saída, treino, luta). Antes era uma busca em quadrados de 16 px que, sem saída, mandava o Pokémon em linha reta por dentro de árvore e pedra (Bruno, 31/12) */
  function rota(W,tx,ty){if(W.voa&&W.alt>0)return [];
    var L=Object.assign({},W,{alt:0}),l=[],q=vaga(L,W.x,W.y,60),f=vaga(L,tx,ty,140);if(!q||!f)return [];
    if(q[0]!==W.x||q[1]!==W.y){l.push(q);L.x=q[0];L.y=q[1];}
    function falta(c){var p=c.length?c[c.length-1]:[L.x,L.y];return Math.hypot(p[0]-tx,p[1]-ty);}
    var a=busca(L,f[0],f[1],{aproximar:true,obst:parados(L)});if(falta(a)>=20){var s=busca(L,f[0],f[1],{aproximar:true});if(falta(s)<falta(a)-4)a=s;}
    if(falta(a)>=34&&L.r>6&&!W.nada){L.r=6;L.h=Math.min(L.h||30,30);var g=vaga(L,tx,ty,140)||f,b=busca(L,g[0],g[1],{aproximar:true});if(falta(b)<falta(a)-4)a=b;}   /* corpo largo que não passa na porta (baia, vão entre pedras): espreme */
    return l.concat(a);}
  // trajeto(): a busca antiga, hoje só da lancha (W.nav).
  // A* em quartos de célula para o treinador e meia célula nos passeios, com custo diagonal e validação do corpo em cada trecho.
  /* ---------- caminho (Bruno, 31/12: "melhore o pathfinding") ----------
     Busca A* numa grade de 4 px com folga: cada casa sabe a que distância está do obstáculo mais perto (para aquele tipo de andante),
     e passar colado nas árvores custa mais. Depois o trajeto é puxado em linhas retas que mantêm a folga.
     Serve para qualquer andante: caminho(W,tx,ty,{folga,pode,obst,aproximar,max}). pode(x,y) diz onde ele pisa (padrão: pode(W,x,y));
     obst é uma lista de {x,y,r} a contornar (Pokémon no caminho). Devolve [[x,y],...] ou [] se não houver jeito. */
  var GRADES={},BUSCA=null,VIZX=[1,-1,0,0,1,1,-1,-1],VIZY=[0,0,1,-1,1,-1,1,-1];
  /* ate: quantas linhas do mapa conferir agora (aquecimento em pedacinhos, sem engasgar o celular); sem ele, termina na hora */
  function gradeDe(W,podeF,chave,ate){var k=chave+'|'+sceneSerial;var G=GRADES[k];if(G&&!G.meio)return G;
    for(var q in GRADES)if(q.split('|')[1]!==String(sceneSerial))delete GRADES[q];
    var p=4,gw=Math.ceil(D.w/p),gh=Math.ceil(D.h/p),n=gw*gh,an=G?G.an:new Uint8Array(n),cl=new Uint8Array(n),fila=new Int32Array(n),ini=0,fim=0,i,j=G?G.meio:0,k2,lim=ate?Math.min(gh,j+ate):gh;
    for(;j<lim;j++)for(i=0;i<gw;i++)if(podeF(i*p+p/2,j*p+p/2))an[j*gw+i]=1;
    if(j<gh){GRADES[k]={meio:j,an:an};return null;}
    for(k2=0;k2<n;k2++)if(an[k2])cl[k2]=255;else fila[fim++]=k2;
    while(ini<fim){var c=fila[ini++],x=c%gw,y=(c/gw)|0,v=cl[c]+1;if(v>40)continue;
      if(x>0&&cl[c-1]>v){cl[c-1]=v;fila[fim++]=c-1;}if(x<gw-1&&cl[c+1]>v){cl[c+1]=v;fila[fim++]=c+1;}
      if(y>0&&cl[c-gw]>v){cl[c-gw]=v;fila[fim++]=c-gw;}if(y<gh-1&&cl[c+gw]>v){cl[c+gw]=v;fila[fim++]=c+gw;}}
    /* pedaços que se ligam a pé: destino em outro pedaço (ilhota, outra margem) já se sabe que não tem caminho */
    var co=new Uint16Array(n),nc=0;for(i=0;i<n;i++){if(!an[i]||co[i])continue;nc++;co[i]=nc;ini=0;fim=0;fila[fim++]=i;
      while(ini<fim){c=fila[ini++];x=c%gw;if(x>0&&an[c-1]&&!co[c-1]){co[c-1]=nc;fila[fim++]=c-1;}if(x<gw-1&&an[c+1]&&!co[c+1]){co[c+1]=nc;fila[fim++]=c+1;}if(c>=gw&&an[c-gw]&&!co[c-gw]){co[c-gw]=nc;fila[fim++]=c-gw;}if(c<n-gw&&an[c+gw]&&!co[c+gw]){co[c+gw]=nc;fila[fim++]=c+gw;}}}
    G={p:p,w:gw,h:gh,an:an,cl:cl,co:co};GRADES[k]=G;return G;}
  function caminho(W,tx,ty,o){o=o||{};if(W.nav)return trajeto(W,tx,ty,true);var podeF=o.pode||function(x,y){return pode(W,x,y);},chave=o.chave||(W.eu?'eu':andaG(W)+(W.r|0)),
      G=gradeDe(W,podeF,chave),p=G.p,gw=G.w,gh=G.h,an=G.an,cl=G.cl,folga=o.folga==null?3:o.folga,obst=o.obst||[];
    function cel(x,y){var i=Math.floor(x/p),j=Math.floor(y/p);return i<0||j<0||i>=gw||j>=gh?-1:j*gw+i;}
    /* obstáculos móveis carimbados numa cópia da grade: a busca só lê casas */
    if(obst.length){an=an.slice();for(var oq=0;oq<obst.length;oq++){var O=obst[oq],r2=O.r*O.r;for(var oj=Math.max(0,Math.floor((O.y-O.r)/p));oj<=Math.min(gh-1,Math.floor((O.y+O.r)/p));oj++)for(var oi=Math.max(0,Math.floor((O.x-O.r)/p));oi<=Math.min(gw-1,Math.floor((O.x+O.r)/p));oi++){var ex=oi*p+p/2-O.x,ey=oj*p+p/2-O.y;if(ex*ex+ey*ey<r2)an[oj*gw+oi]=0;}}}
    function bloq(k){return k<0||!an[k];}
    /* linha reta que não encosta: todas as casas no caminho andáveis e com folga (ou com tanta folga quanto as pontas) */
    function linha(x0,y0,x1,y1,mf){var d=Math.hypot(x1-x0,y1-y0),n=Math.max(1,Math.ceil(d/2));for(var s=0;s<=n;s++){var t=s/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t,k=cel(x,y);if(bloq(k)||cl[k]<mf)return false;}for(s=0;s<=n;s++){t=s/n;if(!podeF(x0+(x1-x0)*t,y0+(y1-y0)*t))return false;}return true;}
    var s0=cel(W.x,W.y),alvo=cel(tx,ty);if(s0<0||alvo<0)return [];
    /* começo encostado (ou em cima de quem está no caminho): sai pela casa livre mais perto */
    if(bloq(s0)){var melhorS=-1,md=1e9;for(var dj=-3;dj<=3;dj++)for(var di=-3;di<=3;di++){var kk=s0+dj*gw+di;if(kk<0||kk>=gw*gh||bloq(kk))continue;var dd=di*di+dj*dj;if(dd<md){md=dd;melhorS=kk;}}if(melhorS<0)return [];s0=melhorS;}
    var alvoOk=!bloq(alvo)&&podeF(tx,ty);if((!alvoOk||G.co[s0]!==G.co[alvo])&&!o.aproximar)return [];
    var mf0=Math.min(folga,cl[s0]);if(alvoOk&&linha(W.x,W.y,tx,ty,Math.min(mf0,cl[alvo])))return [[tx,ty]];
    /* a memória da busca é uma só e fica guardada (carimbo no lugar de limpar tudo a cada vez): em mapa grande, criar e encher essas listas era boa parte do engasgo */
    var n=gw*gh,M=BUSCA;if(!M||M.n<n)M=BUSCA={n:n,g:new Float32Array(n),pai:new Int32Array(n),v:new Uint32Array(n),f:new Uint32Array(n),hk:new Int32Array(n*2),hf:new Float64Array(n*2),s:0};
    if(M.s>4e9){M.v.fill(0);M.f.fill(0);M.s=0;}
    var se=++M.s,g=M.g,pai=M.pai,vi=M.v,fe=M.f,hk=M.hk,hf=M.hf,hn=0,ax=alvo%gw,ay=(alvo/gw)|0,D2=Math.SQRT2-2,D1=Math.SQRT2,pena=o.pena==null?2.2:o.pena,max=o.max||n,CU=new Float64Array(6);
    for(var cq=0;cq<6;cq++)CU[cq]=1+pena*(6-cq)/6;
    function h(kx,ky){var dx=kx>ax?kx-ax:ax-kx,dy=ky>ay?ky-ay:ay-ky;return 1.12*(dx+dy+D2*(dx<dy?dx:dy));}
    var melhor=s0,mh=h(s0%gw,(s0/gw)|0),visto=0;g[s0]=0;vi[s0]=se;pai[s0]=-1;hk[0]=s0;hf[0]=mh;hn=1;
    /* destino fora do alcance (água vista da margem, ilhota): a casa mais perto dele já se sabe de antemão, e a busca para ao chegar nela em vez de varrer o mapa todo. O caminho é o mesmo */
    var perto0=-1;if(o.aproximar&&G.co[s0]!==G.co[alvo]){perto0=1e9;for(var pj=0,pk=0;pj<gh;pj++)for(var pi=0;pi<gw;pi++,pk++)if(G.co[pk]===G.co[s0]){var ph=h(pi,pj);if(ph<perto0)perto0=ph;}}
    while(hn&&visto<max){
      var c=hk[0];hn--;if(hn){var lk=hk[hn],lf=hf[hn],a=0;for(;;){var b=2*a+1;if(b>=hn)break;if(b+1<hn&&hf[b+1]<hf[b])b++;if(hf[b]>=lf)break;hk[a]=hk[b];hf[a]=hf[b];a=b;}hk[a]=lk;hf[a]=lf;}
      if(fe[c]===se)continue;fe[c]=se;visto++;var cx=c%gw,cy=(c/gw)|0,hc=h(cx,cy),gc=g[c];if(hc<mh){mh=hc;melhor=c;}if(c===alvo||hc<=perto0)break;
      for(var v=0;v<8;v++){var vx=VIZX[v],vy=VIZY[v],nx=cx+vx,ny=cy+vy;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;var nk=ny*gw+nx;if(!an[nk]||fe[nk]===se)continue;
        if(v>3&&(!an[c+vx]||!an[nk-vx]))continue;   /* sem cortar quina na diagonal */
        var cc=cl[nk],ng=gc+(v>3?D1:1)*(cc<6?CU[cc]:1);
        if(ng<(vi[nk]===se?g[nk]:1e9)){g[nk]=ng;vi[nk]=se;pai[nk]=c;
          if(hn===hk.length){var k5=new Int32Array(hn*2),f5=new Float64Array(hn*2);k5.set(hk);f5.set(hf);hk=M.hk=k5;hf=M.hf=f5;}
          var ff=ng+h(nx,ny),q=hn++;while(q>0){var w=(q-1)>>1;if(hf[w]<=ff)break;hk[q]=hk[w];hf[q]=hf[w];q=w;}hk[q]=nk;hf[q]=ff;}}}
    var chegou=fe[alvo]===se,fimK=chegou?alvo:(o.aproximar?melhor:-1);if(fimK<0||fimK===s0&&!chegou)return [];
    var pts=[];for(var k3=fimK;k3>=0&&k3!==s0;k3=pai[k3])pts.push([(k3%gw)*p+p/2,((k3/gw)|0)*p+p/2]);pts.reverse();
    if(fimK===alvo&&alvoOk)pts[pts.length-1]=[tx,ty];if(!pts.length)return [];
    /* puxa o fio: de cada ponto, vai reto até o mais longe que mantém a folga */
    var out=[],ax0=W.x,ay0=W.y,i0=0;
    while(i0<pts.length){var j0=pts.length-1;for(;j0>i0;j0--){var k4=cel(pts[j0][0],pts[j0][1]),mf=Math.min(folga,cl[cel(ax0,ay0)]||0,k4>=0?cl[k4]:0);if(linha(ax0,ay0,pts[j0][0],pts[j0][1],mf))break;}
      out.push(pts[j0]);ax0=pts[j0][0];ay0=pts[j0][1];i0=j0+1;}
    return out;}
  /* trecho reto com folga, para cortar caminho enquanto anda */
  function retoFolga(W,x0,y0,x1,y1,f){var G=GRADES[(W.eu?'eu':andaG(W)+(W.r|0))+'|'+sceneSerial];if(!G||G.meio)return reto(W,x0,y0,x1,y1);
    var p=G.p,d=Math.hypot(x1-x0,y1-y0),n=Math.max(1,Math.ceil(d/2));for(var s=1;s<=n;s++){var t=s/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t,i=Math.floor(x/p),j=Math.floor(y/p);if(i<0||j<0||i>=G.w||j>=G.h)return false;var k=j*G.w+i;if(!G.an[k]||G.cl[k]<f)return false;}return reto(W,x0,y0,x1,y1);}
  function trajeto(W,tx,ty,aproximar,obstaculo){
    var passo=W.eu?T/4:T/2,larg=Math.ceil(D.w/passo),alt=Math.ceil(D.h/passo);
    var raio=obstaculo?(W.r+obstaculo.r)*1.15*(W.eu?1:je(W).d):0;
    function trecho(x,y,u,v){
      if(obstaculo){
        var dx=u-x,dy=v-y,ox=obstaculo.x-x,oy=obstaculo.y-y;
        var f=Math.min(1,Math.max(0,(ox*dx+oy*dy)/(dx*dx+dy*dy||1)));
        if(Math.hypot(ox-dx*f,oy-dy*f)<Math.min(raio,Math.hypot(ox,oy))-.001)return false;
      }
      return reto(W,x,y,u,v);
    }
    var fim=pode(W,tx,ty);
    if(fim&&trecho(W.x,W.y,tx,ty))return [[tx,ty]];
    if(!fim&&!aproximar)return [];
    var abertos=[],vistos=new Map(),melhor=null,dist=Infinity;
    function inserir(p){
      var i=abertos.length;
      while(i>0){var j=(i-1)>>1;if(abertos[j].f<=p.f)break;abertos[i]=abertos[j];i=j;}
      abertos[i]=p;
    }
    function retirar(){
      var p=abertos[0],z=abertos.pop();
      if(abertos.length){
        var i=0;
        while(2*i+1<abertos.length){
          var j=2*i+1;
          if(j+1<abertos.length&&abertos[j+1].f<abertos[j].f)j++;
          if(abertos[j].f>=z.f)break;
          abertos[i]=abertos[j];i=j;
        }
        abertos[i]=z;
      }
      return p;
    }
    function visitar(p,i,j){
      if(i<0||i>=larg||j<0||j>=alt)return;
      var k=j*larg+i,x=i*passo+passo/2,y=j*passo+passo/2;
      var g=p.g+Math.hypot(x-p.x,y-p.y),ant=vistos.get(k);
      if(ant&&ant.g<=g+.001)return;
      var h=Math.hypot(tx-x,ty-y);
      if(!W.eu&&!W.longRoute&&g+h>22*T)return;
      if(!trecho(p.x,p.y,x,y))return;
      var q={x:x,y:y,i:i,j:j,k:k,g:g,h:h,f:g+h,pai:p};
      vistos.set(k,q);inserir(q);
    }
    var inicio={x:W.x,y:W.y,g:0},ix=Math.floor(W.x/passo),iy=Math.floor(W.y/passo);
    for(var i=ix-1;i<=ix+1;i++)for(var j=iy-1;j<=iy+1;j++)visitar(inicio,i,j);
    var limite=W.eu||W.longRoute?larg*alt:380;
    while(abertos.length&&limite>0){
      var p=retirar();if(vistos.get(p.k)!==p)continue;
      limite--;
      if(p.h<dist){melhor=p;dist=p.h;}
      if(fim&&p.h<=passo*1.5&&trecho(p.x,p.y,tx,ty)){
        melhor=p.h<.01?p:{x:tx,y:ty,pai:p};dist=0;break;
      }
      if(!fim&&dist<=passo)break;
      for(i=-1;i<=1;i++)for(j=-1;j<=1;j++)if(i||j)visitar(p,p.i+i,p.j+j);
    }
    if(!melhor||dist>0&&(!aproximar||dist>=Math.hypot(W.x-tx,W.y-ty)))return [];
    var pontos=[],saida=[],a=inicio;
    for(p=melhor;p.pai;p=p.pai)pontos.push(p);
    for(i=pontos.length-1;i>=0;i--){
      while(i>0&&trecho(a.x,a.y,pontos[i-1].x,pontos[i-1].y))i--;
      a=pontos[i];saida.push([a.x,a.y]);
    }
    return saida;
  }
  /* centro do Dojo é da luta (Bruno, 30/12): quem não está lutando não para, não dorme e não passeia ali, e sai quando começa uma batalha */
  function naArena(x,y){return C===D.cenas.dojo&&(TOR?x>196&&x<512&&y>132&&y<336:x>292&&x<428&&y>192&&y<276)||naPista(x,y);}   /* no torneio, a roda toda é de quem luta e de quem espera */
  function saiDaArena(W,serve){var p=null;for(var k=0;k<20&&!p;k++){var q=lugar(W);if(q&&!naArena(q[0],q[1])&&(!serve||serve(q[0],q[1])))p=q;}
    if(!p){var bx=W.x<360?284:436;p=[bx,Math.min(Math.max(W.y,200),268)];}
    if(W.st==='fila'){W.q=[];W.cur=null;semBalao(W);}W.dormindo=0;W.saiArena=1;W.st='vai';W.chegou=0;W.vt=0;W.tx=p[0];W.ty=p[1];W.lado0=W.d||0;W.rota=rota(W,p[0],p[1])||[];folha(W);}
  function limpaArena(exc){ws.forEach(function(O){if(exc.indexOf(O)>=0||O.luta||O.treinando||O.emCasa||O.indo||O.fora||O.viagem||O.segue||O.vem||O.brinca||O.cena||O.eu||O.m.npc||(O.voa&&O.alt>0)||O.saiArena)return;
      if(naArena(O.x,O.y))saiDaArena(O);});}
  function iniciarPasseio(W,tx,ty,desvio){
    if(!W.luta&&naArena(tx,ty))return false;
    if(Math.hypot(tx-W.x,ty-W.y)>22*T)return false;   /* nem em linha reta seria um passeio: não precisa procurar caminho */
    var ob=parados(W);if(desvio){var dv=Math.hypot(desvio.x-W.x,desvio.y-W.y);ob.push({x:desvio.x,y:desvio.y,r:Math.min((W.r+desvio.r)*1.15*je(W).d+3,dv-.5)});}
    var caminho=busca(W,tx,ty,{obst:ob,max:6000});
    if(!caminho.length)return false;
    for(var L=0,px=W.x,py=W.y,i=0;i<caminho.length;i++){L+=Math.hypot(caminho[i][0]-px,caminho[i][1]-py);px=caminho[i][0];py=caminho[i][1];}if(L>22*T)return false;   /* passeio não vira viagem */
    var p=caminho.shift();
    W.trilha=caminho;W.tx=p[0];W.ty=p[1];W.desviou=desvio?(W.desviou|0)+1:0;if(!desvio)W.pausas=0;W.pausa=0;   /* quantos vizinhos já contornou neste passeio */
    return true;
  }
  function livreP(W,semEspera){return !W.jardinando&&!W.banho&&!W.cena&&!W.viagem&&!W.segue&&!W.vem&&!W.brinca&&!W.mergulha&&!W.pulo&&!W.dormindo&&!W.emCasa&&!W.fora&&!W.indo&&!W.saindo&&!W.eu&&(W.st==='para'||W.st==='anda')&&!(W.voa&&W.alt>0)&&!W.luta&&(semEspera===true||(W.cd||0)<=0);}
  var gradeProxima=null,raioMax=0,celulaProxima=64,gradePool=new Map(),gradeUsada=[];
  function gradeKey(x,y){return y*1024+x;}
  function indexaProximos(){
    for(var i=0;i<gradeUsada.length;i++)gradeUsada[i].length=0;
    gradeUsada.length=0;gradeProxima=gradePool;raioMax=0;
    for(i=0;i<ws.length;i++){var W=ws[i];if(W.fora)continue;
      var k=gradeKey(Math.floor(W.x/celulaProxima),Math.floor(W.y/celulaProxima)),b=gradePool.get(k);
      if(!b){b=[];gradePool.set(k,b);}if(!b.length)gradeUsada.push(b);b.push(W);if(W.r>raioMax)raioMax=W.r;
    }
  }
  function proximos(x,y,r){
    if(!gradeProxima)return ws;
    var l=[],pad=r+10,x1=Math.floor((x+pad)/celulaProxima),y1=Math.floor((y+pad)/celulaProxima);
    for(var i=Math.floor((x-pad)/celulaProxima);i<=x1;i++)
      for(var j=Math.floor((y-pad)/celulaProxima);j<=y1;j++){
        var b=gradeProxima.get(gradeKey(i,j));if(b)for(var k=0;k<b.length;k++)l.push(b[k]);}
    return l;
  }
  function procura(W,dt){W.chk=(W.chk||0)-dt;if(W.chk>0)return;W.chk=.8;if(!livreP(W))return;
    var pertoL=proximos(W.x,W.y,(W.r+raioMax)*1.9+12);for(var i=0;i<pertoL.length;i++){var O=pertoL[i];if(O===W||!livreP(O)||O.nada!==W.nada)continue;
      var ddx=Math.abs(O.x-W.x),ddy=Math.abs(O.y-W.y),dd=Math.hypot(ddx,ddy),rr=W.r+O.r;
      if(dd<rr*1.9+12&&dd>rr*1.05&&ddx>ddy*1.2){var ch=(W.m.pe==='re'||O.m.pe==='re')&&!amigo(W,O)&&!(W.m.eq&&W.m.eq===O.m.eq)?.25:.55;if(Math.random()<ch)encontro(W,O);else{W.cd=6;O.cd=6;}return;}}}

  /* na boca da trilha não há espaço para contornar o treinador: quem chega ou sai passa rente a ele, senão fica preso entre ele e a borda (Bruno, 31/12) */
  /* ninguém para, cochila ou escolhe como destino a boca de uma trilha: fechava a passagem do treinador (revisão de 31/12) */
  /* e quem estiver lá mesmo assim não segura o treinador: nem acordado, nem dormindo (o joystick empacava na saída até ele resolver andar) */
  function tapaTrilha(x,y,r){var S=C.saidas||{};for(var k in S)if(Math.hypot(S[k][1]-x,S[k][2]-y)<58+(r||0))return true;return false;}   /* r: o corpo dele; os grandes tapam de mais longe */
  /* no máximo 3 buscas por vez; se não deu, continua de onde parou na rodada seguinte */
  function saiDaBoca(W){for(var k=W.kb||0,b=0,p;k<60;k++){p=lugar(W);if(p&&!tapaTrilha(p[0],p[1],W.r)&&Math.hypot(p[0]-W.x,p[1]-W.y)<(k<30?200:420)){if(iniciarPasseio(W,p[0],p[1])){W.kb=0;W.st='anda';W.tt=30;folha(W);return true;}if(++b>2){W.kb=k+1;W.tt=.05;return false;}}}W.kb=0;W.tt=2;return false;}
  function naBoca(E){if(E.bx!==E.x||E.by!==E.y||E.bc!==C){E.bx=E.x;E.by=E.y;E.bc=C;E.boca=Object.keys(C.saidas||{}).some(function(k){var p=C.saidas[k];return Math.hypot(p[1]-E.x,p[2]-E.y)<64;});}return E.boca;}
  function bloqueador(W,px,py,ant){var mul=1.15*je(W).d,pertoL=proximos(px,py,(W.r+raioMax)*mul);
    for(var i=0;i<pertoL.length;i++){var O=pertoL[i];if(O===W||O.fora||O.eu&&!O.nav&&ant!=null&&naBoca(O)||W.eu&&(O.segue||O.vem||O.brinca||O.cena||!DESC&&tapaTrilha(O.x,O.y,O.r))||O.emCasa&&O.el&&O.el.style.visibility==='hidden'||O.voa&&O.alt>0)continue;
      var lim=(W.r+O.r)*mul,dx=px-O.x,dy=py-O.y,dn=dx*dx+dy*dy;
      if(dn<lim*lim){var ox=W.x-O.x,oy=W.y-O.y;if(ant==null||dn<ox*ox+oy*oy)return O;}
    }return null;}
  function perto(W,px,py,ant){return !!bloqueador(W,px,py,ant);}
  function perto3(W,cx,cy,raio){var c=[],tile=W.nada?'~':'.';
    // Same row-major candidates as the full-map filter, but only inspect the local square.
    for(var y=Math.max(0,cy-raio);y<=Math.min(C.andar.length-1,cy+raio);y++)
      for(var x=Math.max(0,cx-raio);x<=Math.min(C.andar[y].length-1,cx+raio);x++)if(C.andar[y][x]===tile)c.push([x,y]);
    for(var k=0;k<12&&c.length;k++){var t=sorteia(c),x=t[0]*T+T/2,y=t[1]*T+T-3;if(pode(W,x,y)&&!perto(W,x,y))return [x,y];}return null;}
  // Preferências de design do rancho. As famílias ainda controlam ritmo e reações.
  // Colunas: recanto, amigo, companheiro de jornada, explorar, sensibilidade ao clima.
  var PERFIS = {
    Hardy:   [40,54,65,58,18], Lonely: [62,75,26,42,20],
    Brave:   [24,64,76,72, 8], Adamant:[38,43,58,78,12],
    Naughty: [21,68,44,81, 6], Bold:   [32,48,71,74, 9],
    Docile:  [52,65,62,46,23], Relaxed:[73,48,34,39,20],
    Impish:  [22,77,55,72,10], Lax:    [58,37,31,57,14],
    Timid:   [68,53,20,32,32], Hasty:  [18,42,40,87, 9],
    Serious: [53,35,68,55,22], Jolly:  [25,84,70,66,11],
    Naive:   [20,63,60,80, 8], Modest: [58,59,45,49,24],
    Mild:    [56,67,47,44,25], Quiet:  [74,34,28,53,19],
    Bashful: [63,60,25,36,29], Rash:   [15,40,51,89, 5],
    Calm:    [66,57,51,42,22], Gentle: [49,80,68,41,27],
    Sassy:   [37,56,45,70,15], Careful:[64,47,43,46,34],
    Quirky:  [49,60,53,65,16]
  };
  var worldGraph={},portalCache=Object.create(null),mapMasks=Object.create(null);
  Object.keys(D.cenas).forEach(function(a){worldGraph[a]=Object.values(D.cenas[a].saidas||{}).map(function(v){return v[0];});});
  function portalCandidates(m,area,destino){
    var r=Math.max(4,(m.lw||20)*(m.k||1)*.32),h=Math.max(22,(m.lw||20)*(m.k||1)*.95);
    var key=area+'|'+destino+'|'+r+'|'+h;
    if(portalCache[key])return portalCache[key];
    var scene=D.cenas[area],out=[],sd,dir;if(!scene)return out;
    Object.keys(scene.saidas||{}).some(function(k){if(scene.saidas[k][0]!==destino)return false;sd=scene.saidas[k];dir=k;return true;});
    if(!sd)return out;
    var mk=scene.m,bytes=mapMasks[area];
    if(!bytes){var raw=atob(mk.b);bytes=mapMasks[area]=Uint8Array.from(raw,function(c){return c.charCodeAt(0);});}
    function free(x,y){var gx=Math.floor(x/mk.g),gy=Math.floor(y/mk.g);
      if(gx<0||gy<0||gx>=mk.mw||gy>=mk.mh)return false;
      var n=gy*mk.mw+gx;return !(bytes[n>>3]>>(7-(n&7))&1);}
    var inward={L:[1,0],R:[-1,0],T:[0,1],B:[0,-1]}[dir],perp=[inward[1],-inward[0]];
    for(var d=18;d<=90;d+=8)for(var i=0;i<9;i++){
      var lateral=i===0?0:(i%2?1:-1)*Math.ceil(i/2)*8,x=sd[1]+inward[0]*d+perp[0]*lateral,y=sd[2]+inward[1]*d+perp[1]*lateral;
      var row=scene.andar[Math.floor(y/T)];
      if(x<r||y<h||x>scene.w-r||y>scene.h-2||!row||row[Math.floor(x/T)]!=='.')continue;
      if(free(x,y)&&free(x-r,y)&&free(x+r,y)&&free(x,y-r*.6)&&free(x-r*.7,y-r*.5)&&free(x+r*.7,y-r*.5))out.push([x,y]);
    }
    // Cache by body dimensions, never by individual or friendship.
    return portalCache[key]=out;
  }
  function canTravelV3(m,a,b){return portalCandidates(m,a,b).length>0&&portalCandidates(m,b,a).length>0;}
  var camasAtuais={};
  var V3=RanchV3(PERFIS,{world:worldGraph,canTravel:canTravelV3}),V3scope=null,V3ready=false,V3rosterReady=false,V3rosterFresh=false,V3pendingUid=undefined,V3lastSave=0,criaMoradorAtual=null,daCamaAtual=null,sceneSerial=0;
  var V3moods={calm:'Tranquilo',happy:'Feliz',curious:'Curioso',tired:'Cansado',lonely:'Solitário',uncomfortable:'Desconfortável',excited:'Animado',frustrated:'Frustrado'};
  /* DIARY_CORE_START — event-only, account-scoped diary, no changes to the simulation.
     Formato v2 (PR-009): {version:2, ids:[[id,nome,espécie,card,folha]], events:[[tipo,[índices de ids],área,hora,favorita,dia,de,para]], roster, vistas}.
     O fim vazio de cada evento é cortado; "dia" só vai quando não é o dia da hora. Fica em pokeranch-diario-v2:<conta>. O v1 é lido inteiro, e só sai depois que o v2 foi gravado. */
  function RanchDiaryStore(io){
    'use strict';
    var clock=io.now||Date.now,scope=null,events=[],keys=new Set(),roster=Object.create(null),dirty=false,timer=null,error=false;
    var antigo=null,velho=null,trava=false,pessoas=new Map(),vistas=new Set(),bytes=0;
    var types=['walk','visit','play','train','dojo','race','tourney','garden','encounter','evolution','team'];
    function cabem(type){return type==='team'?8:2;}
    function valid(s){return typeof s==='string'&&s.length>0&&s.length<=160&&!/^(?:__proto__|constructor|prototype)$/.test(s);}
    function text(s,max){return typeof s==='string'?s.slice(0,max||120):'';}
    function day(t){var d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
    function sprite(m){
      if(!m||!Array.isArray(m.at)||!Array.isArray(m.w))return null;
      var p=m.at[0],aw=m.at[1],ah=m.at[2],w=m.w[0],h=m.w[1],y=m.w[5]||0;
      if(typeof p!=='string'||!/^img\/reserva\/a\/atlas\/[a-z0-9_.-]+\.(?:png|webp)$/i.test(p))return null;
      if(![aw,ah,w,h,y].every(Number.isFinite)||aw<=0||ah<=0||w<=0||h<=0||w>aw||y<0||y+h>ah||aw>8192||ah>8192)return null;
      return [p,aw,ah,w,h,y,Math.max(1,Math.min(h,+m.ch||h)),Math.max(1,Math.min(w,+m.lw||w))];
    }
    function identity(m){
      if(!m||m.npc||!valid(m.id))return null;
      var name=text(m.nm||m.r,160),species=text(m.diarySpecies||name.split(' · ').pop(),100);
      if(!name)return null;
      return {id:m.id,name:name,species:species,card:/^[a-z0-9-]+$/.test(m.eq||'')?text(m.eq,48):'',sprite:sprite(m)};
    }
    function safePerson(p){
      if(!p||!valid(p.id))return null;
      var name=text(p.name,160),sp=p.sprite,s=null;
      if(Array.isArray(sp)&&sp.length===8)s=sprite({at:sp.slice(0,3),w:[sp[3],sp[4],0,0,0,sp[5]],ch:sp[6],lw:sp[7]});
      return name?{id:p.id,name:name,species:text(p.species,100),card:/^[a-z0-9-]+$/.test(p.card||'')?text(p.card,48):'',sprite:s}:null;
    }
    function eventKey(type,people,area,d,extra){
      var ids=people.map(function(p){return p.id;});
      if(type==='encounter')ids.sort();
      if(type==='visit')return JSON.stringify([type,ids[0],area]);
      if(type==='evolution')return JSON.stringify([type,ids[0],extra.from,extra.to,d]);
      if(type==='team')return JSON.stringify([type,extra.from,d]);   // one memory per team per day
      if(type==='tourney')return JSON.stringify([type,ids,extra.to]);   // each tournament is its own memory
      return JSON.stringify([type,ids,area,d]);
    }
    function notify(){try{if(io.changed)io.changed();}catch(e){}}
    /* uma identidade por combinação de id, nome, espécie, card e folha: os eventos dividem o mesmo objeto */
    function mesma(p){var k=JSON.stringify([p.id,p.name,p.species,p.card,p.sprite]),q=pessoas.get(k);if(!q)pessoas.set(k,q=p);return q;}
    function pack(list,extra){
      var ix=new Map(),ids=[];
      var ev=list.map(function(e){
        var v=[e.type,e.people.map(function(p){var i=ix.get(p);if(i===undefined){i=ids.length;ix.set(p,i);ids.push([p.id,p.name,p.species,p.card,p.sprite||0]);}return i;}),e.area,e.time,e.favorite?1:0,e.day===day(e.time)?'':e.day,e.from,e.to];
        while(v.length>4&&!v[v.length-1])v.pop();return v;});
      return Object.assign({version:2,ids:ids,events:ev},extra);
    }
    /* devolve os eventos no formato de sempre, seja o arquivo v1 ou v2 */
    function unpack(raw){
      if(raw.version===1)return Array.isArray(raw.events)?raw.events:[];
      var ids=(Array.isArray(raw.ids)?raw.ids:[]).map(function(p){return Array.isArray(p)?{id:p[0],name:p[1],species:p[2],card:p[3],sprite:p[4]||null}:null;});
      return (Array.isArray(raw.events)?raw.events:[]).map(function(v){return Array.isArray(v)?{type:v[0],people:Array.isArray(v[1])?v[1].map(function(i){return ids[i];}):null,area:v[2],time:v[3],favorite:!!v[4],day:v[5]||'',from:v[6]||'',to:v[7]||''}:null;});
    }
    function grava(text){
      if(velho===null){io.storage.setItem(scope,text);return;}
      /* primeira gravação depois de ler o v1. Sem espaço para os dois ao mesmo tempo, o v1 sai primeiro e volta se o v2 não couber */
      try{io.storage.setItem(scope,text);}
      catch(e){if(!io.storage.removeItem)throw e;io.storage.removeItem(antigo);try{io.storage.setItem(scope,text);}catch(e2){io.storage.setItem(antigo,velho);throw e2;}}
      if(io.storage.getItem(scope)===text&&io.storage.removeItem)io.storage.removeItem(antigo);
      velho=null;
    }
    function flush(){
      if(timer!==null){clearTimeout(timer);timer=null;}
      if(!scope||!dirty)return true;
      if(trava)return false;
      try{var text=JSON.stringify(pack(events,{roster:roster,vistas:Array.from(vistas)}));grava(text);bytes=text.length;dirty=false;error=false;return true;}
      catch(e){error=true;notify();return false;}
    }
    function save(){dirty=true;if(timer===null)timer=setTimeout(flush,1500);}
    /* lê uma chave. Versão que este código não conhece trava a gravação; texto estragado é guardado em :recovery antes de qualquer gravação por cima */
    function le(key){
      var bruto=io.storage.getItem(key),raw;if(!bruto)return null;
      try{raw=JSON.parse(bruto);}catch(e){
        error=true;try{if(io.storage.getItem(key+':recovery')===null||io.storage.getItem(key+':recovery')===undefined)io.storage.setItem(key+':recovery',bruto);if(io.storage.getItem(key+':recovery')!==bruto)trava=true;}catch(e2){trava=true;}
        return null;}
      if(!raw||raw.version!==1&&raw.version!==2){if(raw&&raw.version!==undefined){error=true;trava=true;}return null;}
      unpack(raw).forEach(function(e){
        if(!e||types.indexOf(e.type)<0||!Number.isFinite(e.time)||e.time<0||!Array.isArray(e.people))return;
        var ps=e.people.map(safePerson);if(!ps.length||ps.length>cabem(e.type)||ps.some(function(p){return !p;}))return;
        var a=text(e.area,40),d=/^\d{4}-\d\d-\d\d$/.test(e.day||'')?e.day:day(e.time),ex={from:text(e.from,100),to:text(e.to,100)};
        var id=eventKey(e.type,ps,a,d,ex);if(keys.has(id))return;keys.add(id);
        events.push({id:id,type:e.type,people:ps.map(mesma),area:a,time:e.time,day:d,favorite:!!e.favorite,from:ex.from,to:ex.to});
      });
      var state=raw.roster||{};Object.keys(state).forEach(function(id){if(valid(id)&&typeof state[id]==='string'&&!roster[id])roster[id]=text(state[id],100);});
      (Array.isArray(raw.vistas)?raw.vistas:[]).forEach(function(k){if(typeof k==='string'){vistas.add(k);keys.add(k);}});
      return bruto;
    }
    /* k: chave do diário; v1: chave antiga, lida uma vez */
    function setScope(k,v1){
      if(scope===k)return;
      flush();if(timer!==null){clearTimeout(timer);timer=null;}scope=k||null;antigo=v1||null;velho=null;trava=false;bytes=0;events=[];keys=new Set();vistas=new Set();pessoas=new Map();roster=Object.create(null);dirty=false;error=false;
      if(scope)try{
        var atual=le(scope);bytes=atual?atual.length:0;
        if(antigo&&antigo!==scope){velho=le(antigo);if(velho!==null){bytes=Math.max(bytes,velho.length);save();}}
      }catch(e){error=true;}
      notify();
    }
    function record(type,mons,area,extra){
      if(!scope||types.indexOf(type)<0||!Array.isArray(mons))return false;
      var ps=mons.map(identity);if(!ps.length||ps.length>cabem(type)||ps.some(function(p){return !p;})||ps.length===2&&ps[0].id===ps[1].id)return false;
      if(type==='visit'&&mons[0].a===area)return false; // arriving at home isn't a visit
      var time=clock(),d=day(time),ex=extra||{},a=text(area,40),key=eventKey(type,ps,a,d,ex);
      if(keys.has(key)){   // the same two already fought on their own today: the bout the trainer played is the one worth remembering
        var igual=type==='dojo'&&ex.from==='treino'?events.find(function(e){return e.id===key;}):null;
        if(!igual||igual.from==='treino')return false;
        igual.from='treino';igual.time=time;save();notify();return true;}
      keys.add(key);events.push({id:key,type:type,people:ps.map(mesma),area:a,time:time,day:d,favorite:false,from:text(ex.from,100),to:text(ex.to,100)});
      save();notify();return true;
    }
    var vistos=new WeakMap();
    function observe(mons){
      if(!scope)return;
      mons.forEach(function(m){var p=identity(m);if(!p||!p.species)return;
        var previous=roster[p.id];
        // Same resident object, species and account as last time: what changed was the memory (evolved on another device), not the Pokémon. This page is just behind.
        if(previous&&previous!==p.species&&vistos.get(m)===scope+'|'+p.species)return;
        vistos.set(m,scope+'|'+p.species);
        // Never invent history on the first observation. Only an explicit evolution
        // or a changed species on an editable resident counts, not a nickname edit.
        // Undone with the card's pencil: he is back to a species he already evolved from, which is not a new evolution.
        var volta=events.some(function(e){return e.type==='evolution'&&e.people[0].id===p.id&&e.from===p.species;});
        if(previous&&previous!==p.species&&!volta&&(m.diarySpecies||m._diaryEvo))record('evolution',[m],m.a,{from:previous,to:p.species});
        if(previous!==p.species){roster[p.id]=p.species;save();}
      });
    }
    function favorite(id){var e=events.find(function(x){return x.id===id;});if(!e)return false;e.favorite=!e.favorite;save();notify();return e.favorite;}
    function entries(){return events.slice().sort(function(a,b){return b.time-a.time;});}
    /* as mais antigas, sem as favoritas, até o diário caber em "alvo". A primeira visita arquivada continua sabida, para não virar "primeira" de novo */
    function antigas(alvo){
      var P=pack(events,{roster:roster,vistas:Array.from(vistas)}),sobra=JSON.stringify(P).length-alvo,l=[],peso=new Map();if(sobra<=0)return l;
      events.forEach(function(e,i){peso.set(e,JSON.stringify(P.events[i]).length+1-(e.type==='visit'?JSON.stringify(e.id).length+1:0));});
      events.filter(function(e){return !e.favorite;}).sort(function(a,b){return a.time-b.time;}).some(function(e){l.push(e);sobra-=peso.get(e);return sobra<=0;});return l;
    }
    /* larga a conta sem gravar: outra coisa acabou de escrever nas chaves dela */
    function descarta(){dirty=false;setScope(null);}
    function tudo(){return trava?null:pack(events,{roster:roster,vistas:Array.from(vistas)});}
    function arquivo(list){return pack(list,{app:'pokeranch-diario',scope:scope});}
    function arquiva(list){
      if(trava)return false;var fora=new Set(list.filter(function(e){return !e.favorite;})),antesE=events,antesV=vistas;
      events=events.filter(function(e){return !fora.has(e);});vistas=new Set(antesV);fora.forEach(function(e){if(e.type==='visit')vistas.add(e.id);});dirty=true;
      if(!flush()){events=antesE;vistas=antesV;return false;}
      notify();return true;
    }
    return {tudo:tudo,descarta:descarta,size:function(){return bytes;},antigas:antigas,arquivo:arquivo,arquiva:arquiva,scope:setScope,record:record,observe:observe,entries:entries,favorite:favorite,flush:flush,day:day,identity:identity,error:function(){return error;},ready:function(){return !!scope;}};
  }
  function RanchDiaryRivals(mons,snapshot,query,offset,limit){
    // Enumerate only real rules: explicit pairs, negative V3 bonds, all dragons.
    // Do not allocate every possible pair; stop as soon as the page is filled.
    var by=new Map(),list=[],seen=new Set(),out=[],n=0,more=false;
    function fold(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
    offset=Math.max(0,offset||0);limit=Math.max(1,limit||20);var names=new Map();var q=fold(query).trim(),res=snapshot&&snapshot.residents||{},bonds=snapshot&&snapshot.bonds||{};
    (mons||[]).forEach(function(m){if(!m.npc&&m.id&&!by.has(m.id)){by.set(m.id,m);list.push(m);if(q)names.set(m.id,fold(m.nm||m.r).includes(q));}});
    function add(a,b,reason){
      if(!a||!b||a.id===b.id)return false;
      if(q&&!names.get(a.id)&&!names.get(b.id))return false;
      var k=JSON.stringify([a.id,b.id].sort());if(seen.has(k))return false;seen.add(k);
      if(n++<offset)return false;
      if(out.length>=limit){more=true;return true;}
      out.push({a:a,b:b,reason:a.dr&&b.dr?'dragon':reason,areaA:res[a.id]&&res[a.id].area||a.a,areaB:res[b.id]&&res[b.id].area||b.a});
      return false;
    }
    for(var i=0;i<list.length&&!more;i++){var a=list[i],rs=Array.isArray(a.ri)?a.ri:[];for(var j=0;j<rs.length&&!more;j++)add(a,by.get(rs[j]),'explicit');}
    var values=Object.values(bonds);
    for(var b=0;b<values.length&&!more;b++){var e=values[b];if(e&&e.value<=-30)add(by.get(e.a),by.get(e.b),'bond');}
    var dr=list.filter(function(m){return m.dr;});
    if(!q)for(var x=0;x<dr.length&&!more;x++)for(var y=x+1;y<dr.length&&!more;y++)add(dr[x],dr[y],'dragon');
    else {var matches=dr.filter(function(m){return names.get(m.id);});for(var x=0;x<matches.length&&!more;x++)for(var y=0;y<dr.length&&!more;y++)add(matches[x],dr[y],'dragon');}
    return {pairs:out,more:more};
  }
  /* DIARY_CORE_END */

  /* DIARY_UI_START — opened only on demand; never draws on the map or changes NPC decisions. */
  /* miniatura dos painéis: mede o desenho no primeiro quadro da folha e o põe inteiro e no meio da caixa. sp = [folha, largura e altura dela, largura e altura do quadro, linha, altura e largura do corpo] */
  var CORPOS={};
  function encaixaSprite(f,sp){var k=sp[0]+'|'+sp[5];
    function poe(c){var s=Math.min(2,42/Math.max(1,c[3]-c[1]),41/Math.max(1,c[2]-c[0]));
      f.style.width=sp[3]*s+'px';f.style.height=sp[4]*s+'px';f.style.backgroundImage='url('+JSON.stringify(sp[0])+')';f.style.backgroundSize=sp[1]*s+'px '+sp[2]*s+'px';f.style.backgroundPosition='0 '+-sp[5]*s+'px';
      f.style.setProperty('--dx',(sp[3]-c[0]-c[2])/2*s+'px');f.style.setProperty('--dy',(sp[4]-c[1]-c[3])/2*s+'px');}
    if(CORPOS[k])return poe(CORPOS[k]);
    poe([(sp[3]-sp[7])/2,(sp[4]-sp[6])/2,(sp[3]+sp[7])/2,(sp[4]+sp[6])/2]);
    var im=new Image();im.onload=function(){try{var w=sp[3],h=sp[4],cv=document.createElement('canvas'),g,d,x,y,c=[w,h,0,0];cv.width=w;cv.height=h;g=cv.getContext('2d');g.drawImage(im,0,sp[5],w,h,0,0,w,h);d=g.getImageData(0,0,w,h).data;
      for(y=0;y<h;y++)for(x=0;x<w;x++)if(d[(y*w+x)*4+3]>100){c[0]=Math.min(c[0],x);c[1]=Math.min(c[1],y);c[2]=Math.max(c[2],x+1);c[3]=Math.max(c[3],y+1);}
      if(c[2])poe(CORPOS[k]=c);}catch(e){}};im.src=sp[0];}
  /* onde os painéis ficam no computador: dentro do mapa, à direita. No celular o CSS usa a folha de baixo (ou a do lado, deitado) */
  function lugarPainel(d){var r=box.getBoundingClientRect(),H=innerHeight,topo=Math.max(12,Math.min(r.top+12,H-440)),fim=Math.max(r.bottom-12,topo+Math.min(640,H*.6));   /* mapa baixo, como no tablet em pé: a folha passa dele para baixo */
    d.style.setProperty('--painel-topo',Math.round(topo)+'px');d.style.setProperty('--painel-lado',Math.round(Math.max(12,innerWidth-r.right+12))+'px');d.style.setProperty('--painel-baixo',Math.round(Math.max(12,H-fim))+'px');}
  var diarioStore=RanchDiaryStore({storage:{getItem:function(k){return localStorage.getItem(k);},setItem:function(k,v){localStorage.setItem(k,v);},removeItem:function(k){localStorage.removeItem(k);}},changed:function(){if(diarioUI)diarioUI.schedule();}});
  var diarioUI=null,diarioPasso=null;
  function diarioAtivo(){return !DESC&&V3ready&&diarioStore.ready()&&!document.hidden;}
  function diarioEvento(kind,mons,area,extra){try{if(diarioAtivo()){var foi=diarioStore.record(kind,mons,area,extra);if(foi)nuvemLogo();return foi;}}catch(e){/* Diário nunca interrompe a simulação. */}return false;}
  function diarioCaminha(before,x,y,dt){
    if(!EU||EU!==before||!COMP||!COMP.m){diarioPasso=null;return;}
    var key=COMP.m.id+'|'+ATUAL+'|'+sceneSerial+'|'+V3scope;
    if(diarioPasso&&diarioPasso.key===key&&diarioPasso.done)return;
    if(!diarioAtivo()||!EU||EU!==before||!COMP||!COMP.segue||COMP.fora||COMP.emCasa||COMP.brinca||EU.nav||EU.pulo||Math.hypot(EU.x-COMP.x,EU.y-COMP.y)>espacoEu(COMP)+45){diarioPasso=null;return;}
    var d=Math.hypot(EU.x-x,EU.y-y);if(!Number.isFinite(d)||d>dt*180+2){diarioPasso=null;return;}
    if(!diarioPasso||diarioPasso.key!==key)diarioPasso={key:key,d:0,done:false};
    if(diarioPasso.done)return;
    diarioPasso.d+=d;if(diarioPasso.d>=70){diarioPasso.done=true;diarioEvento('walk',[COMP.m],ATUAL);}
  }
  function criaDiario(){
    if(DESC)return null;
    var opener=document.querySelector('.reserva .diario-btn');
    // Also works if the ranch HTML is regenerated from its map template.
    if(!opener){var commands=document.querySelector('.reserva .comandos');if(!commands)return null;
      opener=document.createElement('button');opener.type='button';opener.className='diario-btn';opener.textContent='Diário';opener.setAttribute('aria-label','Diário do Rancho');opener.setAttribute('aria-haspopup','dialog');opener.setAttribute('aria-controls','rancho-diario');opener.setAttribute('aria-expanded','false');commands.insertBefore(opener,commands.querySelector('.som'));}
    var dialog=document.createElement('dialog'),tab='mem',filter='all',date=diarioStore.day(Date.now()),offset=0,rivalOffset=0,rivalQuery='',timer=null,shown=false;
    dialog.id='rancho-diario';dialog.className='pr rancho-diario';dialog.setAttribute('aria-labelledby','diario-titulo');
    // Only constant markup is HTML. User/roster data below always uses textContent.
    dialog.innerHTML='<div class="diario-head pr-cab"><span class="pr-emblema" aria-hidden="true"><span class="pr-i diario"></span></span><h2 class="pr-h2 txt" id="diario-titulo">Diário do Rancho</h2><button type="button" class="diario-x pr-ic p" aria-label="Fechar diário"><i><span class="pr-i fecha"></span></i></button></div>'+
      '<div class="diario-tabs pr-seg" role="group" aria-label="Seções"><button type="button" data-tab="mem" aria-pressed="true">Memórias</button><button type="button" data-tab="rival" aria-pressed="false">Rivalidades</button></div>'+
      '<div class="diario-mem"><div class="diario-date"><button type="button" class="pr-ic p" data-dia="-1" aria-label="Dia anterior"><i><span class="pr-i volta"></span></i></button><strong class="pr-h3"></strong><button type="button" class="pr-ic p" data-dia="1" aria-label="Próximo dia"><i><span class="pr-i vai"></span></i></button></div><div class="diario-fila"><div class="diario-filters pr-filtros" role="group" aria-label="Filtrar memórias"></div><button type="button" class="fila-seta antes" tabindex="-1" aria-hidden="true" hidden><span class="pr-i volta"></span></button><button type="button" class="fila-seta depois" tabindex="-1" aria-hidden="true" hidden><span class="pr-i vai"></span></button></div></div>'+
      '<div class="diario-riv" hidden><label class="pr-busca"><span class="pr-i busca" aria-hidden="true"></span><input id="diario-busca" type="search" autocomplete="off" placeholder="Buscar Pokémon" aria-label="Buscar Pokémon por apelido ou espécie"></label></div><div class="diario-content" aria-live="polite"></div><div class="diario-pagination"></div><div class="diario-pagination diario-espaco" role="group" aria-label="Espaço do diário"></div><div class="diario-pagination diario-backup" role="group" aria-label="Backup do rancho"></div><p class="diario-error" role="status" hidden></p>';
    var $=function(s){return dialog.querySelector(s);},content=$('.diario-content'),pages=$('.diario-pagination'),espaco=$('.diario-espaco'),rodape=$('.diario-backup'),guarda=null,recado='',search=$('#diario-busca'),mem=$('.diario-mem'),riv=$('.diario-riv'),err=$('.diario-error');
    var names={'hisui':'Legends: Arceus','sinnoh':'Brilliant Diamond','johto':'HeartGold','kanto':"FireRed + Let's Go",'hoenn':'Omega Ruby','unova-white':'White','unova-white-2':'White 2','kalos':'X / Y','alola':'Ultra Sun','galar':'Sword / Shield','paldea-violet':'Violet + DLCs','paldea-scarlet':'Scarlet','go':'Pokémon GO','go-30':'Aos 30','lumiose':'Legends: Z-A','champions':'Pokémon Champions','piedro':'Pokémon Champions'};
    // Read the labels from the currently published card pages; for uncommon slugs,
    // the region remains the fallback. Never make arbitrary hrefs from storage.
    var knownCards=new Set(Object.keys(names));
    function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
    function append(parent,children){children.forEach(function(e){if(e)parent.appendChild(e);});return parent;}
    function icone(n){var i=el('span','pr-i '+n);i.setAttribute('aria-hidden','true');return i;}
    function linkDoCard(nome){return append(el('a','diario-card'),[icone('cards'),el('span','',nome)]);}
    function cardLink(p){
      if(BETA_MODE||p&&Object.prototype.hasOwnProperty.call(BetaNames,p.card)){if(!p||!Object.prototype.hasOwnProperty.call(BetaNames,p.card))return null;var b=linkDoCard(BetaNames[p.card]);b.href=u+'beta/?card='+encodeURIComponent(p.card);return b;}
      if(!p||!knownCards.has(p.card))return null;var a=linkDoCard(names[p.card]);a.href='regiao/'+p.card+'.html';return a;
    }
    function localName(p){return (p.name||'Pokémon').split(' · ')[0];}
    function person(m){return diarioStore.identity(m);}
    function sprite(p,m){
      var outer=el('span','diario-sprite'),sp=p&&p.sprite;
      if(!sp&&m&&Array.isArray(m.at)&&Array.isArray(m.w)&&typeof m.at[0]==='string'){
        // Sem folha guardada na lembrança (ou gerada só nesta sessão, blob:): vale a de quem mora no rancho hoje, que é da mesma espécie.
        sp=[m.at[0],m.at[1],m.at[2],m.w[0],m.w[1],m.w[5]||0,m.ch||m.w[1],m.lw||m.w[0]];
      }
      outer.setAttribute('aria-hidden','true');
      if(!sp){outer.textContent=(p&&p.name||'?').slice(0,1);return outer;}
      var f=el('span','diario-frame');
      encaixaSprite(f,sp);
      outer.appendChild(f);return outer;
    }
    function fmtDate(d){var p=d.split('-').map(Number),v=new Date(p[0],p[1]-1,p[2],12);return v.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:p[0]!==new Date().getFullYear()?'numeric':undefined});}
    function shift(d,n){var p=d.split('-').map(Number),v=new Date(p[0],p[1]-1,p[2]+n,12);return diarioStore.day(+v);}
    function time(t){return new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}
    function area(a){return NOMES[a]||'Rancho';}
    function titleFor(e){
      var a=localName(e.people[0]),b=e.people[1]&&localName(e.people[1]),loc=area(e.area),em=areaCom('em',e.area,loc);
      if(e.type==='walk')return ['Passeio com '+a,a+' caminhou com você '+areaCom('por',e.area,loc)+'.'];
      if(e.type==='visit')return ['Primeira visita registrada',a+' chegou '+areaCom('a',e.area,loc)+'.'];
      if(e.type==='play')return ['Hora de brincar',a+' devolveu a bolinha durante a brincadeira.'];
      if(e.type==='garden')return ['Jardinagem com '+a,a+' cuidou do canteiro com você no Jardim.'];
      if(e.type==='race')return ['Corrida no Campo',a+' correu com você na trilha.'];
      if(e.type==='tourney')return [a+' é campeão do Dojo','Ganhou a final contra '+b+(e.from?', com você na torcida.':'.')];
      if(e.type==='train')return ['Treino no Dojo',a+' treinou com você e quebrou o alvo.'];
      if(e.type==='dojo')return [a+' venceu no Dojo',a+' venceu uma batalha contra '+b+'.'];
      if(e.type==='encounter')return ['Reencontro de companheiros',a+' e '+b+' se encontraram '+em+'.'];
      if(e.type==='team'){var ns=e.people.map(localName);return [(e.from||'Time')+' reunido',ns.slice(0,-1).join(', ')+' e '+ns[ns.length-1]+' ganharam gomas de você '+em+'.'];}
      return ['Uma evolução!',a+': '+e.from+' evoluiu para '+e.to+'.'];
    }
    var filters=[['all','Todas'],['walk','Passeios'],['visit','Visitas'],['dojo','Batalhas'],['play','Brincadeiras'],['train','Treinos'],['race','Corridas'],['tourney','Torneios'],['garden','Jardinagem'],['encounter','Reencontros'],['team','Encontros'],['evolution','Evoluções'],['favorite','Favoritas']];
    filters.forEach(function(f){var b=el('button','diario-chip pr-filtro',f[1]);b.type='button';b.dataset.filter=f[0];b.setAttribute('aria-pressed',String(f[0]==='all'));b.onclick=function(){filter=f[0];offset=0;render();};$('.diario-filters').appendChild(b);});
    /* a fila desliza com o dedo; com o mouse, as setas nas pontas e a rodinha levam ao resto */
    var fila=$('.diario-filters'),fa=$('.fila-seta.antes'),fd=$('.fila-seta.depois');
    function pontas(){var m=fila.scrollWidth-fila.clientWidth,x=fila.scrollLeft;fa.hidden=x<4;fd.hidden=x>m-4;fila.classList.toggle('tem-antes',!fa.hidden);fila.classList.toggle('tem-depois',!fd.hidden);}
    function leva(x){fila.scrollBy({left:x,behavior:window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});}
    /* o primeiro que estava cortado vira o primeiro inteiro */
    function desliza(d){var r=fila.getBoundingClientRect(),l=[].slice.call(fila.children),b;if(d<0)l.reverse();
      b=l.map(function(e){return e.getBoundingClientRect();}).find(function(q){return d>0?q.right>r.right-68:q.left<r.left+68;});if(b)leva(d>0?b.left-r.left-68:b.right-r.right+68);}
    /* clicou num que estava meio escondido pela seta: ele vem inteiro para a vista */
    fila.addEventListener('click',function(e){var b=e.target.closest('.diario-chip');if(!b||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;var r=fila.getBoundingClientRect(),q=b.getBoundingClientRect();
      if(!fd.hidden&&q.right>r.right-68)leva(q.right-r.right+68);else if(!fa.hidden&&q.left<r.left+68)leva(q.left-r.left-68);});
    fa.onclick=function(){desliza(-1);};fd.onclick=function(){desliza(1);};fila.addEventListener('scroll',pontas,{passive:true});
    fila.addEventListener('wheel',function(e){if(e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||fila.scrollWidth<=fila.clientWidth)return;e.preventDefault();fila.scrollLeft+=e.deltaMode===1?e.deltaY*32:e.deltaY;},{passive:false});
    if(window.ResizeObserver)new ResizeObserver(pontas).observe(fila);
    function paging(prev,next,go){
      pages.replaceChildren();
      if(prev){var b=botao('Anterior',function(){go(-1);});b.insertBefore(icone('volta'),b.firstChild);pages.appendChild(b);}
      if(next){var a=botao('Próxima',function(){go(1);});a.appendChild(icone('vai'));pages.appendChild(a);}
    }
    function renderMem(){
      var today=diarioStore.day(Date.now());
      if(date>today)date=today;
      $('.diario-date').hidden=filter==='favorite';
      $('.diario-date strong').textContent=(date===today?'Hoje, ':date===shift(today,-1)?'Ontem, ':'')+fmtDate(date);
      $('[data-dia="1"]').disabled=date>=today;
      dialog.querySelectorAll('[data-filter]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.filter===filter));});
      var all=diarioStore.entries(),list=all.filter(function(e){return filter==='favorite'?e.favorite:e.day===date&&(filter==='all'||e.type===filter);});
      if(offset>=list.length)offset=Math.max(0,Math.floor(Math.max(0,list.length-1)/30)*30);
      if(list.length||filter==='favorite')content.appendChild(append(el('div','diario-section'),[filter==='favorite'?el('strong','pr-h3','Favoritas'):null,!list.length?null:el('span','',list.length+' '+(list.length===1?'lembrança':'lembranças'))]));
      if(!list.length){
        content.appendChild(el('div','diario-empty',!diarioStore.ready()?'Preparando o diário…':filter==='favorite'?'Favorite uma lembrança para encontrá-la aqui.':'Ainda não há lembranças neste dia.'));
        if(filter!=='favorite'&&all.length){content.appendChild(botao('Ver última lembrança',function(){date=all[0].day;filter='all';offset=0;render();}));}
        return;
      }
      var roster=new Map(D.mons.filter(function(m){return m.id&&!m.npc;}).map(function(m){return [m.id,m];}));
      list.slice(offset,offset+30).forEach(function(e){
        var p=e.people[0],t=titleFor(e),m=roster.get(p.id),row=el('article','diario-entry'),art=el('div','diario-art'),body=el('div','diario-copy');
        art.appendChild(sprite(p,m&&((person(m)||{}).species===p.species)?m:null));
        if(e.type==='tourney'){art.appendChild(el('span','diario-medalha'));}else if(e.people.length===2){var p2=e.people[1],m2=roster.get(p2.id);art.classList.add('diario-dupla');art.appendChild(sprite(p2,m2&&((person(m2)||{}).species===p2.species)?m2:null));}
        if(e.people.length>2){art.classList.add('diario-time');e.people.slice(1).forEach(function(q){var mq=roster.get(q.id);art.appendChild(sprite(q,mq&&((person(mq)||{}).species===q.species)?mq:null));});}
        body.appendChild(el('div','diario-meta',(filter==='favorite'?fmtDate(e.day)+' · ':'')+time(e.time)+' · '+area(e.area)));
        body.appendChild(el('h3','pr-h3',t[0]));body.appendChild(el('p','',t[1]));
        var links=el('div','diario-links'),cs=new Set();e.people.forEach(function(p){if(!cs.has(p.card)){var l=cardLink(p);if(l){cs.add(p.card);links.appendChild(l);}}});if(links.childNodes.length)body.appendChild(links);
        var f=append(el('button','diario-star'),[icone('estrela')]);f.type='button';f.setAttribute('aria-pressed',String(e.favorite));f.setAttribute('aria-label',e.favorite?'Remover dos favoritos':'Favoritar lembrança');f.onclick=function(){var yes=diarioStore.favorite(e.id);f.setAttribute('aria-pressed',String(yes));f.setAttribute('aria-label',yes?'Remover dos favoritos':'Favoritar lembrança');};
        append(row,[art,body,f]);content.appendChild(row);
      });
      paging(offset>0,offset+30<list.length,function(n){offset=Math.max(0,offset+n*30);render();content.scrollTop=0;});
    }
    function renderRivals(){
      var result=RanchDiaryRivals(D.mons,V3ready?V3.snapshot():{},rivalQuery,rivalOffset,20);
      if(!result.pairs.length&&rivalOffset){rivalOffset=0;result=RanchDiaryRivals(D.mons,V3ready?V3.snapshot():{},rivalQuery,0,20);}
      content.appendChild(el('div','diario-rival-note','Relações atuais do rancho. Nenhum confronto é iniciado por aqui.'));
      if(!V3ready){content.appendChild(el('div','diario-empty','Carregando relações…'));return;}
      if(!result.pairs.length)content.appendChild(el('div','diario-empty',rivalQuery?'Nenhuma rivalidade encontrada para essa busca.':'Nenhuma rivalidade atual.'));
      result.pairs.forEach(function(pair){
        var a=person(pair.a),b=person(pair.b);if(!a||!b)return;
        var row=el('article','diario-pair'),tops=el('div','diario-pair-top');
        function side(p,m,loc){var s=el('div','diario-rival-side');append(s,[sprite(p,m),el('strong','',localName(p)),el('span','',p.species!==localName(p)?p.species+' · '+area(loc):area(loc))]);return s;}
        append(tops,[side(a,pair.a,pair.areaA),el('span','diario-versus','×'),side(b,pair.b,pair.areaB)]);
        var why=el('p','diario-reason',pair.reason==='dragon'?'Rivalidade entre dragões':pair.reason==='bond'?'Rivalidade desenvolvida no rancho':'Rivalidade estabelecida');
        append(row,[tops,why]);content.appendChild(row);
      });
      paging(rivalOffset>0,result.more,function(n){rivalOffset=Math.max(0,rivalOffset+n*20);render();content.scrollTop=0;});
    }
    /* baixa um arquivo no aparelho */
    function baixa(nome,dados){var a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(dados)],{type:'application/json'}));a.href=url;a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},60000);}
    function botao(t,f){var b=el('button','diario-page pr-bt suave curto',t);b.type='button';b.onclick=f;return b;}
    /* acima de 1 MB: mostra o tamanho e oferece arquivar as antigas. Primeiro baixa; só tira do aparelho depois de um segundo toque, e as favoritas ficam */
    var MEGA=1048576;
    function renderEspaco(){
      espaco.replaceChildren();espaco.style.flexWrap='wrap';if(tab!=='mem'||!diarioStore.ready())return;var t=diarioStore.size();
      if(guarda&&guarda.scope!==V3scope)guarda=null;if(!guarda&&t<=MEGA&&!recado)return;
      if(recado){append(espaco,[el('span','diario-rival-note',recado)]);recado='';if(t<=MEGA)return;}
      if(guarda){append(espaco,[el('span','diario-rival-note','Arquivo baixado com '+guarda.l.length.toLocaleString('pt-BR')+' lembranças, até '+fmtDate(guarda.l[guarda.l.length-1].day)+'. Confira o arquivo antes de remover daqui.'),
        botao('Remover do aparelho',function(){var g=guarda;guarda=null;recado=diarioStore.arquiva(g.l)?'Pronto. As favoritas e as mais novas ficaram aqui.':'Não deu para arquivar. Nenhuma lembrança foi removida.';offset=0;render();}),botao('Manter tudo',function(){guarda=null;render();})]);return;}
      append(espaco,[el('span','diario-rival-note','O diário ocupa '+(t/MEGA).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MB neste aparelho.'),
        botao('Arquivar antigas',function(){var l=diarioStore.antigas(MEGA/2);if(!l.length){recado='Só há lembranças favoritas, e elas ficam aqui.';render();return;}
          try{baixa('pokeranch-diario-ate-'+l[l.length-1].day+'.json',diarioStore.arquivo(l));guarda={l:l,scope:V3scope};}catch(e){recado='Não deu para baixar o arquivo. Nada foi removido.';}render();})]);
    }
    /* Backup do rancho: exportar baixa um arquivo; importar confere, pergunta e só então troca */
    var bkp=RanchBackup(localStorage),chegou=null,notaBkp='',notaT=null,escolhe=el('input','');escolhe.type='file';escolhe.accept='.json,application/json';escolhe.hidden=true;dialog.appendChild(escolhe);
    var MOTIVO={invalido:'Esse arquivo não é um backup do rancho. Nada mudou.',futuro:'Esse backup é de uma versão mais nova do jogo. Nada mudou.',espaco:'Não há espaço neste aparelho para esse backup. Nada mudou.'};
    function exportaBkp(nome){posicoesV3();salvaV3();diarioStore.flush();var d=diarioStore.tudo();
      baixa((nome||'pokeranch-backup-')+diarioStore.day(Date.now())+'.json',bkp.exporta(V3scope,{'pokeranch-v3':V3.snapshot(),'pokeranch-diario-v2':d},Date.now()));}
    function trocaBkp(){
      if(!chegou||chegou.scope!==V3scope||!V3ready){chegou=null;render();return;}
      if(!chegou.copia){posicoesV3();salvaV3();diarioStore.flush();}
      var conta=V3scope,q=bkp.troca(conta,chegou.v.partes,chegou.copia);
      if(q.ok){nuvemTroca(conta,1);V3ready=false;diarioStore.descarta();location.reload();return;}   /* recarrega com o rancho novo; o que estava na memória não é mais gravado */
      if(q.motivo==='copia'){try{exportaBkp('pokeranch-antes-da-troca-');chegou.copia=true;}catch(e){chegou=null;notaBkp='Não deu para guardar o rancho atual. Nada mudou.';}}
      else{chegou=null;notaBkp=MOTIVO[q.motivo];}
      render();}
    escolhe.addEventListener('change',function(){var f=escolhe.files&&escolhe.files[0];escolhe.value='';if(!f)return;var conta=V3scope;
      if(f.size>2e7){notaBkp=MOTIVO.invalido;render();return;}
      f.text().then(function(t){if(conta!==V3scope)return;var v=bkp.confere(t);if(v.ok)chegou={v:v,scope:conta};else notaBkp=MOTIVO[v.motivo];render();},function(){notaBkp='Não deu para ler o arquivo. Nada mudou.';render();});});
    function renderBackup(){
      rodape.replaceChildren();rodape.style.flexWrap='wrap';rodape.hidden=!V3ready||!V3scope;if(rodape.hidden)return;
      if(chegou&&chegou.scope!==V3scope)chegou=null;
      var linha=el('span','diario-rival-note',''),v=chegou&&chegou.v;linha.style.cssText='flex:1 1 80px;padding:0';
      if(v){linha.style.flexBasis='100%';linha.textContent=chegou.copia?'Não há lugar para guardar o rancho atual aqui, então baixei uma cópia dele. Confira o arquivo antes de trocar.':
          'Backup'+(v.criado?' de '+fmtDate(diarioStore.day(v.criado))+', '+time(v.criado):'')+', com '+v.moradores+' Pokémon e '+v.lembrancas.toLocaleString('pt-BR')+(v.lembrancas===1?' lembrança':' lembranças')+(NUVEM.chave===V3scope?'. Ele entra no lugar do rancho da sua conta, em todos os aparelhos, e o atual fica guardado aqui.':'. Ele entra no lugar do rancho deste aparelho, e o atual fica guardado aqui.');
        append(rodape,[linha,botao('Trocar rancho',trocaBkp),botao('Cancelar',function(){chegou=null;render();})]);return;}
      linha.textContent=notaBkp||nuvemTexto()||'Backup do rancho';if(notaBkp&&!notaT)notaT=setTimeout(function(){notaBkp='';notaT=null;render();},9000);
      append(rodape,[linha,botao('Exportar',function(){try{exportaBkp();notaBkp='Arquivo baixado. Guarde num lugar seguro.';}catch(e){notaBkp='Não deu para baixar o arquivo.';}render();}),botao('Importar',function(){escolhe.click();})]);
    }
    function render(){
      if(!shown)return;renderEspaco();renderBackup();
      mem.hidden=tab!=='mem';riv.hidden=tab!=='rival';pages.replaceChildren();content.replaceChildren();
      err.hidden=!diarioStore.error();err.textContent=err.hidden?'':'Não foi possível ler ou salvar o diário neste dispositivo. Os registros desta sessão podem não persistir.';
      dialog.querySelectorAll('[data-tab]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.tab===tab));});
      if(tab==='mem')renderMem();else renderRivals();
    }
    function schedule(){if(!shown||timer!==null)return;timer=setTimeout(function(){timer=null;render();},220);}
    function place(){
      if(!shown)return;
      lugarPainel(dialog);
    }
    function close(){
      if(!shown)return;
      shown=false;if(timer!==null){clearTimeout(timer);timer=null;}opener.setAttribute('aria-expanded','false');
      if(dialog.open&&dialog.close)dialog.close();else dialog.removeAttribute('open');
      opener.focus({preventScroll:true});
    }
    function open(){
      if(shown){close();return;}
      if(!dialog.isConnected)document.body.appendChild(dialog);
      shown=true;TECLA={};if(EU)EU.rota=[];fechaMenu();opener.setAttribute('aria-expanded','true');
      date=diarioStore.day(Date.now());offset=0;rivalOffset=0;place();
      if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
      render();nuvemOlha();
      $('.diario-x').focus({preventScroll:true});
    }
    opener.onclick=open;$('.diario-x').onclick=close;
    dialog.addEventListener('cancel',function(e){e.preventDefault();close();});
    dialog.addEventListener('click',function(e){if(e.target===dialog){var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
    dialog.querySelectorAll('[data-tab]').forEach(function(b){b.onclick=function(){tab=b.dataset.tab;offset=0;rivalOffset=0;render();content.scrollTop=0;};});
    dialog.querySelectorAll('[data-dia]').forEach(function(b){b.onclick=function(){var d=shift(date,+b.dataset.dia);if(d<=diarioStore.day(Date.now())){date=d;offset=0;render();content.scrollTop=0;}};});
    search.addEventListener('input',function(){rivalQuery=search.value;rivalOffset=0;render();content.scrollTop=0;});
    addEventListener('resize',place,{passive:true});addEventListener('scroll',place,{passive:true});
    return {frase:function(e){return titleFor(e)[1];},card:function(s){return BetaNames[s]||(BETA_MODE?'':names[s]||'');},retratoCru:function(m){return sprite(person(m),m);},schedule:schedule,refreshRivals:function(){if(shown&&tab==='rival')schedule();},open:open,close:close,shown:function(){return shown;},scopeChanged:function(hadScope){if(shown&&hadScope)close();date=diarioStore.day(Date.now());offset=rivalOffset=0;rivalQuery='';search.value='';render();}};
  }
  /* DIARY_UI_END */

  /* LEMBRA_CORE_START — memória dos Pokémon (Bruno, 1/1/2027). Só lê o Diário e o estado que já vão no save da conta: não grava, não dá amizade e não cria necessidade.
     memoria: a última coisa que ele viveu com o treinador, de 10 minutos a 3 dias atrás, e que dá para lembrar neste mapa. carinho: brincou ou ganhou carinho, de 3 minutos a 20 horas atrás.
     Vale para qualquer espécie e Nature, morador novo ou antigo. */
  function RanchLembra(){
    'use strict';
    var MIN=6e4,DIA=864e5,ONDE={race:'campo',train:'dojo',garden:'jardim',play:'',walk:'',team:'',tourney:'',dojo:''};
    function memoria(id,entradas,agora,area,semTime){
      for(var i=0;i<entradas.length;i++){var e=entradas[i],d=agora-e.time;
        if(d>3*DIA)return null;
        if(d<10*MIN||!Object.prototype.hasOwnProperty.call(ONDE,e.type)||ONDE[e.type]&&ONDE[e.type]!==area)continue;
        if(e.type==='dojo'&&e.from!=='treino'||e.type==='team'&&semTime)continue;   /* do Dojo, só a luta que o treinador jogou; das gomas, só um do time lembra por dia */
        if(e.type==='tourney'){if(e.from&&e.people[0].id===id)return e.type;continue;}   /* só o campeão, e só se ganhou a torcida do treinador */
        if(e.people.some(function(p){return p.id===id;}))return e.type;}
      return null;}
    /* a hora do carinho que ainda falta retribuir, ou 0. pago: o último que ele já retribuiu, para o mesmo carinho não valer duas vezes (à noite e de manhã) */
    function carinho(r,agora,pago){var t=Math.max(+r.lastTouch||0,+r.lastPlay||0),d=agora-t;return t>0&&t!==pago&&d>=3*MIN&&d<=20*60*MIN?t:0;}
    /* como acabou a última luta do Dojo, enquanto ele ainda pensa nela: 'venceu', 'perdeu' ou nada. Um carinho, uma brincadeira ou uma conversa boa encerram antes */
    function luta(r,agora){if(!r||r.lastEvent!=='dojo'||agora-r.lastEmotion>=5*MIN||agora<r.lastEmotion)return '';return r.mood==='frustrated'?'perdeu':r.mood==='excited'?'venceu':'';}
    /* quem perdeu, pela família da Nature: uns já querem outra luta, uns suspiram, o arteiro emburra e o reservado fica sem jeito */
    var PERDEU={ag:'batalha',fi:'batalha',tr:'cansado',cu:'cansado',ge:'cansado',re:'duvida',ar:'raiva'};
    return {memoria:memoria,carinho:carinho,luta:luta,rosto:function(fim,fam){return fim==='venceu'?'musica':fim==='perdeu'?PERDEU[fam]||'cansado':'';}};
  }
  /* LEMBRA_CORE_END */
  /* QUADRO_CORE_START — "Hoje no rancho", o quadro de avisos do Posto (conceito aprovado pelo Bruno em 31/12: "Construir assim").
     Só lê: Diário de ontem e de hoje, campeão do torneio, clima do dia e quem está em outro habitat. Não muda simulação, save, amizade nem rotina.
     pokeranch-visitas-v1:<conta> guarda a última visita do treinador a cada Pokémon e as notas escolhidas no dia. Regras em docs/quadro-do-posto.md. */
  var QUADRO_ART={floresta:'a',neve:'a',usina:'a',montanha:'a',caverna:'a',beira:'a',ninhos:'os',tocas:'as'};
  /* o lugar já com a preposição certa: 'em' (na Floresta), 'por' (pelo Campo), 'a' (à Neve, ao Dojo). Usado pelas frases do Diário e da ficha */
  function areaCom(prep,a,nome){var g=QUADRO_ART[a]||'o';return (prep==='por'?'pel'+g:prep==='a'?(g.charAt(0)==='a'?'à'+g.slice(1):'a'+g):'n'+g)+' '+nome;}
  function QuadroNotas(nomes,cfg,sorteio){
    'use strict';
    var DIA=864e5,HORA=36e5,LIMITE=3;   /* a nota de visita só existe depois de 3 dias */
    var TEMPO={chuva:'Chove',tempestade:'Troveja',granizo:'Cai granizo',areia:'Venta areia',neblina:'Tem neblina',sol:'Faz sol'};
    var NIVEL={tourney:0,evolution:0,team:0,dojo:1,encounter:1,visit:1,train:2,race:2,walk:2,play:2,garden:2,ultimo:3};
    function dia(t){var d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
    function inicio(t){var d=new Date(t);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();}
    /* dias de calendário entre dois instantes; o meio-dia evita erro em troca de horário de verão */
    function dias(de,ate){return Math.round((inicio(ate)+DIA/2-(inicio(de)+DIA/2))/DIA);}
    function ontem(t){var d=new Date(t);return dia(new Date(d.getFullYear(),d.getMonth(),d.getDate()-1,12).getTime());}
    function sorte(txt){var h=2166136261;for(var i=0;i<txt.length;i++){h^=txt.charCodeAt(i);h=Math.imul(h,16777619);}
      return function(){h=h+0x6D2B79F5|0;var t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
    function mistura(l,r){for(var i=l.length-1;i>0;i--){var j=Math.floor(r()*(i+1)),x=l[i];l[i]=l[j];l[j]=x;}return l;}
    function apelido(n){return String(n||'').split(' · ')[0];}
    function art(a){return QUADRO_ART[a]||'o';}
    function lugar(a){return nomes[a]||'Rancho';}
    function em(a){return 'n'+art(a)+' '+lugar(a);}
    function hm(t){var d=new Date(t),m=d.getMinutes();return d.getHours()+'h'+(m?String(m).padStart(2,'0'):'');}
    /* trechos seguidos do mesmo tempo numa área, no dia inteiro. É o mesmo sorteio que o mapa usa */
    function trechos(area,agora){
      var c=cfg[area],a=inicio(agora),d=new Date(a),fim=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime(),l=[],u=null;if(!c)return l;
      for(var H=Math.floor(a/HORA);H*HORA<fim;H++){var t=Math.max(a,H*HORA),x=new Date(t),q=sorteio(c,H,x.getHours()+x.getMinutes()/60);
        if(u&&u.q===q)u.b=Math.min(fim,(H+1)*HORA);else l.push(u={q:q,a:t,b:Math.min(fim,(H+1)*HORA)});}
      return l;
    }
    function clima(agora,r){
      var porTipo={},areas=Object.keys(cfg).filter(function(k){return k!=='centro'&&!cfg[k].sempre;}).sort(),d=new Date(agora),
        claro=new Date(d.getFullYear(),d.getMonth(),d.getDate(),7).getTime(),escuro=new Date(d.getFullYear(),d.getMonth(),d.getDate(),18).getTime();
      areas.forEach(function(k){trechos(k,agora).forEach(function(s){var a=s.a,b=s.b;if(!TEMPO[s.q])return;
        if(s.q==='sol'){a=Math.max(a,claro);b=Math.min(b,escuro);if(b-a<2*HORA)return;}   /* sol só de dia, e por pelo menos duas horas */
        var g=s.q==='sol'?'sol':s.q==='neblina'?'neblina':'feio';(porTipo[g]=porTipo[g]||[]).push({k:'clima',a:k,q:s.q,de:a,ate:b});});});
      /* o próximo trecho de cada tipo, que ainda não acabou; se o dia já passou, o último que houve */
      var ops=Object.keys(porTipo).sort().map(function(g){var l=porTipo[g],f=l.filter(function(n){return n.ate>agora;}),v=f.length?Math.min.apply(null,f.map(function(n){return n.de;})):Math.max.apply(null,l.map(function(n){return n.de;}));
        return {vem:f.length>0,l:(f.length?f:l).filter(function(n){return n.de===v;})};});
      if(ops.some(function(o){return o.vem;}))ops=ops.filter(function(o){return o.vem;});
      if(!ops.length)return null;var o=ops[Math.floor(r()*ops.length)].l;return o[Math.floor(r()*o.length)];
    }
    function pessoa(p){return [p.id,p.name];}
    function fatos(x){
      var hoje=dia(x.agora),antes=ontem(x.agora),l=[],teve=false;
      (x.entradas||[]).forEach(function(e){if(e.day!==hoje&&e.day!==antes||e.time>x.agora||NIVEL[e.type]===undefined||!e.people||!e.people.length)return;
        if((e.type==='dojo'||e.type==='encounter')&&e.people.length<2||e.type==='team'&&!e.from||e.type==='evolution'&&(!e.from||!e.to))return;
        if(e.type==='tourney')teve=true;
        l.push({k:e.type,p:(e.type==='tourney'?e.people.slice(0,1):e.people).map(pessoa),a:e.area,t:e.time,x:e.type==='tourney'?(e.day===hoje?'hoje':'ontem'):e.from||'',y:e.type==='evolution'?e.to:''});});
      var c=x.campeao;if(c&&!teve&&typeof c.id==='string'&&Number.isFinite(c.t)&&c.t<=x.agora&&dias(c.t,x.agora)<=7){var n=dias(c.t,x.agora);l.push({k:n<2?'tourney':'ultimo',p:[[c.id,c.nome]],a:'dojo',t:c.t,x:n?'ontem':'hoje',y:''});}
      (x.moradores||[]).forEach(function(m){if(m.area&&m.area!==m.casa&&nomes[m.area]&&!m.junto)l.push({k:'visit',p:[[m.id,m.nome]],a:m.area,t:0,x:'',y:''});});
      return l;
    }
    /* quem está há mais tempo sem visita e já passou de 3 dias. Quem nunca foi visitado não entra */
    function semVisita(x,r){
      var melhor=0,l=[];(x.moradores||[]).forEach(function(m){var t=x.visitas&&x.visitas[m.id];if(m.junto||!Number.isFinite(t)||t>x.agora)return;var n=dias(t,x.agora);if(n<=LIMITE)return;
        if(n>melhor){melhor=n;l=[];}if(n===melhor)l.push({k:'falta',p:[[m.id,m.nome]],n:n,t:t});});
      l.sort(function(a,b){return a.p[0][0]<b.p[0][0]?-1:1;});return l.length?l[Math.floor(r()*l.length)]:null;
    }
    /* x: agora, conta, entradas, campeao, moradores [{id,nome,casa,area,junto}], visitas {id: hora} */
    function gera(x){
      var r=sorte(dia(x.agora)+'|'+x.conta),falta=semVisita(x,r),tempo=clima(x.agora,r),usados={},tipos={},out=[],vagas=3-(falta?1:0)-(tempo?1:0);
      if(falta)usados[falta.p[0][0]]=1;
      var l=fatos(x).map(function(n){return [JSON.stringify([n.k,n.p.map(function(p){return p[0];}),n.a,n.t]),n];}).sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:0;}).map(function(v){return v[1];});
      l=mistura(l,r).map(function(n,i){return [NIVEL[n.k],i,n];}).sort(function(a,b){return a[0]-b[0]||a[1]-b[1];}).map(function(v){return v[2];});
      l.forEach(function(n){if(out.length>=vagas||tipos[n.k]||n.p.some(function(p){return usados[p[0]];}))return;tipos[n.k]=1;n.p.forEach(function(p){usados[p[0]]=1;});out.push(n);});
      if(falta)out.push(falta);if(tempo)out.push(tempo);return out;
    }
    /* nome: devolve o nome de agora de um morador, para o apelido trocado valer na hora */
    function frase(n,nome){
      function q(i){var p=n.p[i];return apelido(nome&&nome(p[0])||p[1])||'Pokémon';}
      switch(n.k){
        case 'tourney':return q(0)+' venceu o torneio de '+n.x+'.';
        case 'ultimo':return q(0)+' venceu o último torneio.';
        case 'dojo':return q(0)+' e '+q(1)+' lutaram no Dojo.';
        case 'encounter':return q(0)+' e '+q(1)+' se encontraram '+em(n.a)+'.';
        case 'evolution':var a=apelido(n.p[0][1]);return (a&&a!==n.y?a:n.x)+' evoluiu para '+n.y+'.';
        case 'team':return 'O '+(/^time\b/i.test(n.x)?n.x:'time '+n.x)+' se reuniu '+em(n.a)+'.';
        case 'train':return q(0)+' treinou no Dojo com você.';
        case 'race':return q(0)+' correu no Campo com você.';
        case 'walk':return q(0)+' passeou '+em(n.a)+' com você.';
        case 'play':return q(0)+' brincou com você.';
        case 'garden':return q(0)+' cuidou do Jardim com você.';
        case 'visit':return q(0)+' foi visitar '+art(n.a)+' '+lugar(n.a)+'.';
        case 'falta':return q(0)+' não recebe visita há '+n.n+' dias.';
        case 'clima':var i=hm(n.de),f=hm(n.ate);if(f==='0h')f='24h';return TEMPO[n.q]+' '+em(n.a)+(i==='1h'?' da ':' das ')+i+(f==='1h'?' à ':' às ')+f+'.';
      }
      return '';
    }
    return {gera:gera,frase:frase,dia:dia,dias:dias,trechos:trechos};
  }
  /* a chave da conta: {version:1, v:{id: hora da última visita}, dia, notas}. Grava no máximo uma vez por Pokémon por dia */
  function QuadroStore(io,dia){
    'use strict';
    var chave=null,v=Object.create(null),d='',notas=null,trava=false,MAX=1500;
    function valido(s){return typeof s==='string'&&s.length>0&&s.length<=160&&!/^(?:__proto__|constructor|prototype)$/.test(s);}
    function boa(n){return !!n&&typeof n==='object'&&typeof n.k==='string'&&(n.k==='clima'?typeof n.a==='string'&&Number.isFinite(n.de)&&Number.isFinite(n.ate):Array.isArray(n.p)&&n.p.length>0&&n.p.every(function(p){return Array.isArray(p)&&valido(p[0]);}));}
    function conta(k){
      if(k===chave)return;chave=k||null;v=Object.create(null);d='';notas=null;trava=false;if(!chave)return;
      try{var raw=JSON.parse(io.getItem(chave)||'null');if(!raw||typeof raw!=='object')return;
        if(raw.version!==1){trava=raw.version!==undefined;return;}   /* versão mais nova que este código: não grava por cima */
        Object.keys(raw.v||{}).forEach(function(id){var t=raw.v[id];if(valido(id)&&Number.isFinite(t)&&t>0)v[id]=t;});
        if(typeof raw.dia==='string'&&Array.isArray(raw.notas)&&raw.notas.length<=3&&raw.notas.every(boa)){d=raw.dia;notas=raw.notas;}
      }catch(e){}
    }
    function grava(){if(!chave||trava)return false;var ids=Object.keys(v);
      if(ids.length>MAX){ids.sort(function(a,b){return v[b]-v[a];}).slice(MAX).forEach(function(id){delete v[id];});}
      try{io.setItem(chave,JSON.stringify({version:1,v:v,dia:d,notas:notas||[]}));return true;}catch(e){return false;}}
    function visita(ids,agora){if(!chave)return false;var h=dia(agora),mudou=false;
      ids.forEach(function(id){if(valido(id)&&(!v[id]||dia(v[id])!==h)){v[id]=agora;mudou=true;}});if(mudou)grava();return mudou;}
    /* as notas do dia: escolhidas uma vez e guardadas. A de visita sai do quadro quando o Pokémon é visitado */
    function doDia(agora,gera){if(!chave)return [];var h=dia(agora);if(d!==h||!notas){notas=gera();d=h;grava();}
      return notas.filter(function(n){return n.k!=='falta'||!(v[n.p[0][0]]>n.t);});}
    return {conta:conta,visita:visita,doDia:doDia,visitas:function(){return v;}};
  }
  /* QUADRO_CORE_END */

  /* QUADRO_UI_START — a peça bulletinboard_1 do mapa ganha só a área de toque; o painel usa o molde do Diário. */
  var quadroUI=null,quadroStore=null,QUADRO=null;
  /* cada quadrinho de clima em img/reserva/fx/quadro-clima-*.webp é um recorte do próprio mapa (tools/quadro_clima.mjs) */
  var QUADRO_IMG='quadro-clima-29ed821c.webp',QUADRO_CEL=['floresta chuva','campo chuva','jardim chuva','dojo chuva','escura chuva','lago chuva','usina tempestade','vale areia','montanha areia','neve granizo','floresta neblina','escura neblina','lago neblina','montanha neblina','floresta sol','campo sol','jardim sol','dojo sol','usina sol','lago sol'];
  function quadroPronto(){if(!QUADRO){QUADRO=QuadroNotas(NOMES,CLIMA,climaSorteado);quadroStore=QuadroStore({getItem:function(k){return localStorage.getItem(k);},setItem:function(k,t){localStorage.setItem(k,t);}},QUADRO.dia);}
    quadroStore.conta('pokeranch-visitas-v1:'+V3scope);}
  /* visita: o treinador está no mesmo mapa. Encostar, chamar, brincar e levar junto só acontecem no mesmo mapa */
  function quadroVisita(){if(DESC||!V3ready||!V3scope||document.hidden)return;
    try{quadroPronto();quadroStore.visita(ws.filter(function(W){return !W.eu&&W.m.id&&!W.m.npc&&!W.fora;}).map(function(W){return W.m.id;}),Date.now());}catch(e){/* o quadro nunca interrompe o rancho */}}
  function quadroNotas(){quadroPronto();var agora=Date.now();
    return quadroStore.doDia(agora,function(){var s=V3.snapshot(),camp=null;try{camp=(JSON.parse(localStorage.getItem('pokeranch-torneio-v1:'+V3scope)||'null')||{}).camp;}catch(e){}
      return QUADRO.gera({agora:agora,conta:V3scope,entradas:diarioStore.entries(),campeao:camp,visitas:quadroStore.visitas(),
        moradores:D.mons.filter(function(m){return m.id&&!m.npc;}).map(function(m){var r=s.residents[m.id];return {id:m.id,nome:m.nm||m.r,casa:m.a,area:r&&r.area||m.a,junto:s.follow===m.id};})});});}
  function criaQuadroUI(){
    var dialog=document.createElement('dialog'),aberto=false,volta=null,cena=D.cenas.centro,pc=cena.sp&&cena.sp.bulletinboard_1;
    dialog.className='pr rancho-diario quadro-hoje';dialog.setAttribute('aria-labelledby','quadro-titulo');
    dialog.innerHTML='<div class="diario-head pr-cab"><span class="pr-emblema diario-emblema" aria-hidden="true"><i></i></span><div class="txt"><h2 class="pr-h2" id="quadro-titulo">Hoje no rancho</h2><p class="pr-sub"></p></div><button type="button" class="diario-x pr-ic p" aria-label="Fechar quadro"><i><span class="pr-i fecha"></span></i></button></div><ul class="quadro-notas"></ul>';
    var lista=dialog.querySelector('ul'),sinal=dialog.querySelector('.diario-emblema i');
    if(pc){sinal.style.backgroundImage='url('+JSON.stringify(u+'img/reserva/cena/'+cena.fl[pc[0]][0])+')';sinal.style.backgroundPosition=-pc[1]+'px '+-pc[2]+'px';}
    function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e;}
    function mon(id){return D.mons.find(function(m){return m.id===id&&!m.npc;});}
    /* a pose parada, centrada pelo corpo; quem mora na água usa a folha de terra */
    function retrato(p){var o=el('span','diario-sprite'),m=mon(p[0]);if(m&&m.seco)m=Object.assign({},m,m.seco);var s=m&&(m.i||m.w);
      if(!s||!Array.isArray(m.at)){o.textContent=String(p[1]||'?').slice(0,1);return o;}
      var f=el('span','diario-frame');encaixaSprite(f,[m.at[0],m.at[1],m.at[2],s[0],s[1],s[5]||0,Math.min(s[1],m.ch||s[1]),m.lw||s[0]]);
      o.appendChild(f);return o;}
    function linha(n){var li=el('li'),a=el('div','diario-art');a.setAttribute('aria-hidden','true');
      if(n.k==='clima'){var c=el('span','quadro-clima'),q=QUADRO_CEL.indexOf(n.a+' '+n.q);if(q>=0){c.style.backgroundImage='url('+JSON.stringify(u+'img/reserva/fx/'+QUADRO_IMG)+')';c.style.backgroundPosition=-56*(q%5)+'px '+-56*Math.floor(q/5)+'px';}a.appendChild(c);}
      else{if(n.p.length===2)a.classList.add('diario-dupla');else if(n.p.length>2)a.classList.add('diario-time');n.p.slice(0,8).forEach(function(p){a.appendChild(retrato(p));});if(n.k==='tourney'||n.k==='ultimo')a.appendChild(el('span','diario-medalha'));}
      li.appendChild(a);li.appendChild(el('span','',QUADRO.frase(n,function(id){var m=mon(id);return m&&(m.nm||m.r);})));return li;}
    function lugarDele(){lugarPainel(dialog);}
    function fecha(){if(!aberto)return;aberto=false;if(dialog.open&&dialog.close)dialog.close();else dialog.removeAttribute('open');dialog.remove();if(volta&&volta.isConnected)volta.focus({preventScroll:true});}
    function abreQ(bt){if(aberto)return;var l;try{l=quadroNotas();}catch(e){console.warn('Quadro indisponível',e);return;}
      volta=bt;aberto=true;TECLA={};if(EU)EU.rota=[];fechaMenu();
      dialog.querySelector('p').textContent=new Date().toLocaleDateString('pt-BR',{day:'numeric',month:'long'});lista.replaceChildren.apply(lista,l.map(linha));
      document.body.appendChild(dialog);lugarDele();if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');dialog.querySelector('.diario-x').focus({preventScroll:true});}
    dialog.querySelector('.diario-x').onclick=fecha;dialog.addEventListener('cancel',function(e){e.preventDefault();fecha();});
    dialog.addEventListener('click',function(e){if(e.target!==dialog)return;var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)fecha();});
    addEventListener('resize',function(){if(aberto)lugarDele();},{passive:true});
    return {abre:abreQ,fecha:fecha,aberto:function(){return aberto;}};
  }
  /* roda a cada mapa aberto: registra a visita e, no Posto, põe a área de toque em cima do quadro */
  function criaQuadro(){if(quadroUI)quadroUI.fecha();if(DESC)return;quadroVisita();if(ATUAL!=='centro')return;
    var o=C.objs.find(function(q){return q[0]==='bulletinboard_1';}),t=o&&D.tam[o[0]];if(postoActive){var a=postoReady.board.anchor;o=['board',a[0]-24,a[1]-24];t=[48,32];}if(!t)return;
    var b=document.createElement('button');b.type='button';b.className='mural-bt quadro-bt';b.setAttribute('aria-label','Quadro de avisos: hoje no rancho');b.setAttribute('aria-haspopup','dialog');b.title='Hoje no rancho';
    b.style.left=Math.round(o[1]+t[0]/2-24)+'px';b.style.top=(o[2]+t[1]-44)+'px';b.style.zIndex=o[2]+t[1]+1;camada.appendChild(b);
    b.addEventListener('click',function(e){if(JOGO||TOR)return;e.stopPropagation();if(!V3ready){avisoJogo('Os Pokémon ainda estão chegando',1);return;}if(!quadroUI)quadroUI=criaQuadroUI();quadroUI.abre(b);});}
  /* QUADRO_UI_END */

  /* aba Expedições (Bruno, 31/12: "Pode subir"): as regras e o painel ficam em expedicoes/expedicoes.js; aqui só a ligação com o rancho.
     Só consulta: nenhum botão leva ao mapa. Os dados só são baixados quando a aba é aberta. */
  var mapaUI=null,expedUI=null,EXPL=null,EXP_P=null,EXP_IDS={};
  /* DOJO_MANUAL_V1_START: treino de ação (Bruno, 31/12: "BEM cru mesmo" -> "Montar o treino"). A luta roda em dojo/arena.html, na tela inteira;
     aqui fica o que é do rancho: quem mora, o cenário, os sons e o que o treino deixa (amizade, laço e Diário). docs/dojo-manual.md */
  var DOJO_MANUAL=null;
  function fechaDojoManual(){
    var d=DOJO_MANUAL;if(!d)return;DOJO_MANUAL=null;
    clearTimeout(d.timeout);window.removeEventListener('message',d.message);window.removeEventListener('resize',d.margens);d.frame.remove();
    if(d.el.open)d.el.close();d.el.remove();TECLA={};if(typeof ambiente==='function')ambiente();
    var el=camada&&camada.querySelector('.mural-bt');if(el&&el.isConnected)try{el.focus({preventScroll:true});}catch(e){}
  }
  /* o laço de um morador com cada um dos outros: 'amigo', 'rival' ou nada, e quanto falta para a rivalidade (1 = já são rivais) */
  function dojoLaco(a,b){var A={m:a},B={m:b},e=V3.bond(a,b),v=e&&Number.isFinite(e.value)?e.value:0;return rival(A,B)?['rival',1]:amigo(A,B)?['amigo',Math.min(1,.25+.75*Math.max(0,v)/100)]:['',Math.max(0,Math.min(1,-v/30))];}
  function dojoCena(cena){
    function abs(x){return new URL(u+'img/reserva/cena/'+x,location.href).href;}
    var n=camada&&camada.querySelector(':scope > .noite'),luz=n&&n.style.display!=='none'?n.style.backgroundColor||'':'';
    return {w:D.w,h:D.h,chao:abs(cena.chao),folhas:(cena.fl||[]).map(function(f){return abs(f[0]);}),luz:luz,lugares:cena.torneio.lug,treinador:cena.torneio.eu,
      pecas:cena.objs.map(function(o){var t=D.tam[o[0]],p=cena.sp[o[0]];return t&&p?[p[0],p[1],p[2],t[0],t[1],t[2]||1,t[3]||0,o[1],o[2]]:null;}).filter(Boolean)};
  }
  function dojoTreinador(){
    var g=GEN||defaultTrainer(),novo=novoPiedro();
    return {src:new URL(novo&&typeof TrainerSprites!=='undefined'?TrainerSprites.urls(u,g).land:trainerLand(g),location.href).href,w:novo?32:EUF[0],h:novo?40:EUF[1],pe:novo?36:EUF[1],k:novo?1:EUK};
  }
  function abreDojoManual(){
    if(JOGO&&JOGO.w==='treino')acabaJogo();   /* escolheu o outro treino no mural: o que estava aberto termina */
    if(DESC||ATUAL!=='dojo'||TOR||JOGO||EXPL||DOJO_MANUAL||!V3ready||!V3rosterReady||!V3scope)return;
    fechaMenu();TECLA={};if(EU)EU.rota=[];stepAudio.reset();waterAudio.reset();motorAudio.reset();
    var serial=sceneSerial,scope=V3scope,por=new Map();D.mons.forEach(function(m){if(!m.npc&&!m.fora&&m.id&&m.at&&m.w&&!por.has(String(m.id)))por.set(String(m.id),m);});
    var roster=Array.from(por.values()).map(function(m){
      function copia(a){return a?JSON.parse(JSON.stringify(a)):null;}
      var at=copia(m.at);try{at[0]=new URL(at[0],location.href).href;}catch(e){at[0]='';}
      return {id:String(m.id),name:String(m.nm||m.r||m.id).split(' · ')[0],key:m.dex?ttChave(m):null,at:at,w:copia(m.w),i:copia(m.i),ba:copia(m.ba),hu:copia(m.hu),ch:m.ch,lw:m.lw,k:m.k,nature:m.nature||'',ret:m.ret||''};
    });
    /* quem assiste: moradores que estão mesmo no Dojo, acordados */
    var plateia=CEU&&CEU.dormir?[]:ws.filter(function(W){return !W.eu&&!W.m.npc&&!W.fora&&!W.est&&por.has(String(W.m.id));}).slice(0,8).map(function(W){return String(W.m.id);});
    /* sem companheiro, entra quem tem mais amizade com ele */
    var eu=COMP&&COMP.segue&&!COMP.m.npc?String(COMP.m.id):null;
    if(!eu){var foto=V3.snapshot().residents||{},mais=-1;por.forEach(function(m,id){var a=foto[id]?+foto[id].affinity||0:0;if(a>mais){mais=a;eu=id;}});}
    var el=document.createElement('dialog');el.className='dojo-manual-dialog';el.setAttribute('aria-label','Treino de ação do Dojo');
    Object.assign(el.style,{position:'fixed',left:'0',top:'0',margin:'0',padding:'0',border:'0',maxHeight:'none',maxWidth:'none',width:'100vw',height:'100%',overflow:'hidden',background:'#0d1a10'});el.style.height='100dvh';   /* navegador de antes de 2022 não conhece dvh e fica com os 100% */
    var frame=document.createElement('iframe');frame.title='Dojo de ação';frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-scripts allow-same-origin');frame.setAttribute('allow','gamepad');
    Object.assign(frame.style,{border:'0',display:'block',width:'100%',height:'100%',background:'#0d1a10'});
    /* bordas do aparelho (recorte da câmera, barra de baixo): a página de dentro não as conhece */
    var borda=document.createElement('i');Object.assign(borda.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',padding:'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'});
    /* se a página de dentro não abrir, ainda dá para voltar */
    var close=document.createElement('button');close.type='button';close.className='dojo-manual-close';close.textContent='Voltar ao rancho';close.hidden=true;
    Object.assign(close.style,{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',border:'0',borderRadius:'24px',background:'var(--pr-papel)',color:'var(--pr-cor)',padding:'13px 22px',font:'800 16px/1.15 var(--pr-letra)',cursor:'pointer'});
    el.append(frame,borda,close);document.body.appendChild(el);
    function manda(o){try{frame.contentWindow.postMessage(o,location.origin);}catch(e){}}
    function margens(){var c=getComputedStyle(borda);return [c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(function(v){return parseFloat(v)||0;});}
    var avisaMargens=function(){manda({type:'pokeranch-dojo-margens-v1',margens:margens()});};
    var msg=function(e){
      if(DOJO_MANUAL!==session||e.source!==frame.contentWindow||e.origin!==location.origin||!e.data)return;
      if(sceneSerial!==serial||V3scope!==scope||ATUAL!=='dojo'){fechaDojoManual();return;}
      var q=e.data,t=q.type;
      if(t==='pokeranch-dojo-ready-v1'){clearTimeout(session.timeout);close.hidden=true;manda({type:'pokeranch-dojo-roster-v1',roster:roster,preferred:eu,plateia:plateia,cena:dojoCena(C),trainer:dojoTreinador(),margens:margens(),calmo:!!calmo});}
      else if(t==='pokeranch-dojo-close-v1')fechaDojoManual();
      else if(t==='pokeranch-dojo-lacos-v1'){var m=por.get(String(q.id));if(!m||!V3ready)return;var l={};por.forEach(function(o,id){if(o!==m){var r=dojoLaco(m,o);if(r[0]||r[1])l[id]=r;}});manda({type:'pokeranch-dojo-lacos-v1',id:String(q.id),lacos:l});}
      else if(t==='pokeranch-dojo-som-v1'){if(q.som==='golpe')somGolpe();else if(q.som==='forte'&&SOM)somCurto('img/reserva/som/sfx/golpe-'+Math.floor(Math.random()*5)+'.mp3',.3,16000,.72);else if(q.som==='grito'&&por.has(String(q.id)))grito({m:por.get(String(q.id))},0,1);}
      else if(t==='pokeranch-dojo-resultado-v1')dojoGrava(q);
    };
    /* uma luta terminada: só o que já existe no motor do rancho e no Diário, e uma vez por luta */
    function dojoGrava(q){
      var a=por.get(String(q.vencedor)),b=por.get(String(q.perdedor)),t=performance.now();
      if(!V3ready||!a||!b||a===b||!(q.luta>session.luta)||!Number.isInteger(q.luta)||t-session.hora<3000)return;session.luta=q.luta;session.hora=t;
      var antes=dojoLaco(a,b),r=V3.training(a,b,Math.max(1,Math.min(9,Math.round(+q.rounds)||3)),antes[0]==='amigo');if(!r)return;
      diarioEvento('dojo',[a,b],'dojo',{from:'treino'});if(diarioUI)diarioUI.schedule();salvaV3();
      manda({type:'pokeranch-dojo-gravado-v1',luta:q.luta,amizade:r.affinity,antes:antes,depois:dojoLaco(a,b)});
    }
    var session={el:el,frame:frame,message:msg,margens:avisaMargens,luta:0,hora:-1e9,timeout:0};DOJO_MANUAL=session;
    window.addEventListener('message',msg);window.addEventListener('resize',avisaMargens);close.addEventListener('click',fechaDojoManual);
    /* voltar do aparelho: na luta volta para a escolha, na escolha sai. Se o navegador fechar o painel por conta própria, o rancho retoma */
    el.addEventListener('cancel',function(e){e.preventDefault();if(!close.hidden||!frame.contentWindow){fechaDojoManual();return;}try{frame.contentWindow.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));}catch(x){fechaDojoManual();}});
    el.addEventListener('close',function(){if(DOJO_MANUAL===session)fechaDojoManual();});
    try{el.showModal();}catch(e){fechaDojoManual();return;}
    session.timeout=setTimeout(function(){if(DOJO_MANUAL===session)close.hidden=false;},12000);
    frame.src=u+'dojo/arena.html';ambiente();try{frame.focus();}catch(e){}
  }
  /* DOJO_MANUAL_V1_END */
  /* ficha do morador (Bruno, 31/12, Briefing 2): regras e painel em ficha/ficha.js; aqui só a ligação com o rancho. Só lê: V3.snapshot() e diarioStore.entries(). */
  var FICHA=null;
  function criaFichaRancho(){
    if(DESC||typeof criaFicha==='undefined'||!diarioUI)return null;
    return criaFicha({base:u,nomes:NOMES,mapa:box,lugar:lugarPainel,pronto:function(){return V3ready;},retratoCru:diarioUI.retratoCru,card:diarioUI.card,
      link:function(c){return BETA_MODE||Object.prototype.hasOwnProperty.call(BetaNames,c)?u+'beta/?card='+encodeURIComponent(c):u+'regiao/'+c+'.html';},   /* no rancho de cada conta, e nos cards criados no beta por quem tem a conta vinculada, o card fica na página Beta, como no Diário */
      evolucoes:evoOpcoes,evolui:evolui,avisa:function(t){avisoJogo(t,1);},
      dados:function(){return {foto:V3.snapshot(),mons:D.mons,entradas:diarioStore.entries(),hoje:diarioStore.day(Date.now()),frase:diarioUI.frase};},
      aoAbrir:function(){TECLA={};if(EU)EU.rota=[];if(MENU)MENU.t=1e9;},aoFechar:function(m){if(MENU&&MENU.W.m===m){MENU.t=7;return MENU.el.querySelector('.nm[role=button]');}var W=ws.find(function(o){return o.m===m;});return W&&W.el;}});   /* devolve onde o foco volta */
  }
  function abreFicha(W){return !!(FICHA&&!W.m.npc&&!painelAberto()&&FICHA.abre(W.m));}   /* um painel de cada vez */
  /* o nome da plaquinha abre a ficha; continua um texto, para o foco das opções não mudar */
  function nomeAbreFicha(n,W){if(!FICHA||W.m.npc)return;n.setAttribute('role','button');n.tabIndex=0;n.setAttribute('aria-haspopup','dialog');n.setAttribute('aria-label','Ficha de '+(W.m.nm||W.m.r));
    n.addEventListener('click',function(){abreFicha(W);});n.addEventListener('keydown',function(e){if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();e.stopPropagation();if(!e.repeat)abreFicha(W);});}
  function painelAberto(){return !!(DOJO_MANUAL||EXPL||FICHA&&FICHA.aberta()||diarioUI&&diarioUI.shown()||quadroUI&&quadroUI.aberto()||expedUI&&expedUI.aberto()||mapaUI&&mapaUI.aberto());}
  function expedJson(n){return fetch(u+'expedicoes/'+n+'.json').then(function(r){if(!r.ok)throw 0;return r.json();});}
  function expedDados(){if(!EXP_P){EXP_P=Promise.all([expedJson('catalogo'),expedJson('aptidoes')]).then(function(r){EXP_IDS=r[1].moradores||{};return Expedicoes(r[0],r[1],expedGuardado());});EXP_P.catch(function(){EXP_P=null;});}return EXP_P;}
  function expedGuardado(){try{return JSON.parse(localStorage.getItem('pokeranch-expedicoes-v1:'+V3scope));}catch(e){return null;}}
  function fechaExpedConta(){if(expedUI)expedUI.fecha();if(EXPL){var atual=EXPL;EXPL=null;if(atual.api)atual.api.fecha();else if(typeof Explorar!=='undefined'&&Explorar.atual())Explorar.atual().fecha();}}
  /* os dos cards têm número e forma; os fixos vêm da tabela "moradores" */
  function expedChave(m){return m.dex?ttChave(m):EXP_IDS[m.id]||'';}
  function expedQuem(m){var n=(m.nm||m.r).split(' · ');return {id:m.id,nome:n[0],especie:n.slice(1).join(' · ')||n[0],chave:expedChave(m)};}
  function criaExpedicoesRancho(){
    if(DESC||typeof criaExpedicoes!=='function')return null;
    var com=document.querySelector('.reserva .comandos'),FO={},ras=document.createElement('canvas');if(!com)return null;
    /* tamanho do rancho, com teto para os gigantes caberem na cena */
    function esc(m){var k=m.k||1;return Math.min(k,78/(m.ch||24),96/(m.lw||20));}
    function ficha(m){return Object.assign(expedQuem(m),{alto:(m.ch||24)*esc(m),largo:(m.lw||20)*esc(m),m:m});}
    function pega(src){var i=FO[src];if(!i){i=FO[src]=new Image();i.src=src;}return i.complete&&i.naturalWidth?i:null;}
    /* a mesma água rasa do rancho: metade da perna coberta e a ondinha do PMD */
    function onda(g,x,y,larg,t){var i=pega(u+'img/reserva/fx/agua.png?v=1');if(!i)return;for(var a=0,L=Math.max(24,Math.round(larg));a<=L-24;a+=Math.max(1,L-24))g.drawImage(i,Math.floor(t/.4)%3*24,0,24,10,Math.round(x-L/2+a),Math.round(y),24,10);}
    return criaExpedicoes({base:u,comandos:com,antes:com.querySelector('button'),mapa:box,lugar:lugarPainel,balao:{img:'img/reserva/fx/baloes.png',linha:BAL.duvida[0],quadros:BAL.duvida[1]},
      carrega:expedDados,scope:function(){return V3scope;},
      falhou:function(){avisoJogo('Não deu para abrir as Expedições agora.',1);},
      guardado:expedGuardado,
      aoAbrir:function(){TECLA={};if(EU)EU.rota=[];fechaMenu();},
      companheiro:function(){var m=COMP&&COMP.segue?COMP.m:null;return m?ficha(m):null;},
      moradores:function(){return D.mons.filter(function(m){return !m.npc&&m.id;}).map(ficha);},
      onde:function(r){var s=null;try{s=V3.state(r.m);}catch(e){}return NOMES[s&&s.area||r.m.a]||'Rancho';},
      retrato:function(r){var m=r.m,o=document.createElement('span'),f=document.createElement('span'),w=m.w;
        o.className='diario-sprite';o.setAttribute('aria-hidden','true');f.className='diario-frame';encaixaSprite(f,[m.at[0],m.at[1],m.at[2],w[0],w[1],w[5]||0,m.ch||24,m.lw||20]);o.appendChild(f);return o;},
      desenhaEu:function(g,x,y,raso){var i=pega(retratoTreinador()),c=raso?5:0;if(!i)return;
        g.drawImage(i,0,0,EUF[0],EUF[1]-c,Math.round(x-15),Math.round(y-38)+(c?4:0),30,(EUF[1]-c)*1.25);if(c)onda(g,x,y-6,24,raso);},
      /* a folha de andar que cada um já tem; embaixo da água ela ganha um tom azul. Vale para todo Pokémon com folha */
      desenha:function(g,r,x,y,o){var m=r.m,i=pega(m.at[0]);if(!i)return;var w=m.w,k=esc(m),d=o.dir<w[4].length?o.dir:0,q=0,c=ras.getContext('2d');
        if(o.anda){var t=o.t*60%w[3].reduce(function(a,b){return a+b;},0);while(q<w[2]-1&&(t-=w[3][q])>=0)q++;}
        ras.width=w[0];ras.height=w[1];c.drawImage(i,q*w[0],(w[5]||0)+d*w[1],w[0],w[1],0,0,w[0],w[1]);
        if(o.agua){c.globalCompositeOperation='source-atop';c.globalAlpha=.3;c.fillStyle='#2f7fd0';c.fillRect(0,0,w[0],w[1]);}
        var pe=w[4][d]||0,co=o.raso?Math.max(2,Math.min(9,Math.round((m.ch||24)*.17))):0,af=Math.round(co*k*.6),h=co?w[1]-pe-co:w[1];
        g.drawImage(ras,0,0,w[0],h,Math.round(x-w[0]*k/2),Math.round(y-(w[1]-pe)*k)+af,w[0]*k,h*k);if(co)onda(g,x,y-co*k+af-4,(m.lw||20)*k*.95+6,o.raso);}});
  }

  /* MAPA_RESERVA_V1_START ---------- mapa da reserva (Bruno, 31/12: "Convive, antes do Android") ----------
     A tela é de mapa-reserva/mapa.js, que não conhece o motor; aqui só se monta o que ela lê, e só com o mapa aberto. */
  function criaMapaRancho(){
    var h1=document.querySelector('.reserva .comandos h1');if(DESC||!h1||typeof criaMapaReserva!=='function')return null;
    function quem(m){return {id:m.id,nome:(m.nm||m.r).split(' · ')[0],m:m};}
    function onde(m){var s=null;try{s=V3.state(m);}catch(e){}return s&&D.cenas[s.area]?s.area:m.a;}
    return criaMapaReserva({base:u,titulo:h1,palco:box,
      nomes:[].reduce.call(document.querySelectorAll('.reserva .ir'),function(o,b){o[b.dataset.ir]=NOMES[b.dataset.ir];return o;},{}),
      aoAbrir:function(){if(expedUI)expedUI.fecha();TECLA={};if(EU)EU.rota=[];fechaMenu();},
      estado:function(){var g={},c={},f=null,q=corDia(hora());
        Object.keys(D.cenas).forEach(function(a){g[a]=[];c[a]=climaDe(a);});
        D.mons.forEach(function(m){if(m.npc||!m.id)return;var r=quem(m),a=onde(m);if(V3.following(m)){f=r;a=ATUAL;g[a].unshift(r);}else if(g[a])g[a].push(r);});
        return {atual:ATUAL,eu:EU?[EU.x,EU.y]:null,com:f,comArea:ATUAL,clima:c,gente:g,cor:Math.min.apply(null,q)>250?'':'rgb('+q.map(Math.round)+')'};},
      treinador:function(){var i=document.createElement('i');i.style.cssText='display:block;width:'+EUF[0]+'px;height:'+EUF[1]+'px;background:url('+retratoTreinador()+') 0 0 no-repeat';return i;},
      /* a folha de andar de cada um, de frente, recortada no tamanho do corpo */
      retrato:function(r){var m=r.m,w=m.w,i=document.createElement('i'),k=Math.min(m.k||1,46/(m.ch||24),66/(m.lw||20)),L=Math.min(w[0],(m.lw||20)+10),pe=w[4][0]||0,A=Math.min(w[1]-pe,(m.ch||24)+8);
        i.style.cssText='display:block;flex:none;width:'+L*k+'px;height:'+A*k+'px;background-repeat:no-repeat;background-size:'+m.at[1]*k+'px '+m.at[2]*k+'px;background-position:'+-(w[0]-L)/2*k+'px '+-((w[5]||0)+w[1]-pe-A)*k+'px';i.style.backgroundImage='url('+JSON.stringify(m.at[0])+')';return i;}});
  }
  /* MAPA_RESERVA_V1_END */

  /* V3_SAVE_GUARD_START */
  function validV3Save(raw){return !!raw&&raw.version===3&&!!raw.residents&&typeof raw.residents==='object'&&!Array.isArray(raw.residents);}
  function parseV3Save(raw){try{var v=JSON.parse(raw);return validV3Save(v)?v:null;}catch(e){return null;}}
  /* :last-good é a gravação anterior (segundos atrás); :daily é a última válida antes da primeira gravação do dia, guardada como "AAAA-MM-DD|save" */
  function hojeV3(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function dailyV3(storage,key){try{var v=storage.getItem(key+':daily');return /^\d{4}-\d\d-\d\d\|/.test(v||'')?parseV3Save(v.slice(11)):null;}catch(e){return null;}}
  function lastGoodV3(storage,key){var v=null;try{v=parseV3Save(storage.getItem(key+':last-good'));}catch(e){}return v||dailyV3(storage,key);}
  function guardaDailyV3(storage,key,prior){try{var h=hojeV3();if((storage.getItem(key+':daily')||'').slice(0,11)!==h+'|')storage.setItem(key+':daily',h+'|'+prior);}catch(e){}}
  function preserveV3Raw(storage,key,raw){
    // Two permanent recovery slots, indexed by exact contents. Never duplicate or delete an existing recovery.
    try{var slots=[key+':recovery:0',key+':recovery:1'],values=slots.map(function(k){return storage.getItem(k);});
      if(values.indexOf(raw)>=0)return true;
      var free=values.indexOf(null);if(free<0)return false;
      storage.setItem(slots[free],raw);return storage.getItem(slots[free])===raw;
    }catch(e){return false;}
  }
  function loadV3Protected(storage,key){
    var original;
    try{original=storage.getItem(key);}catch(e){return {data:lastGoodV3(storage,key),writable:false};}
    if(original===null)return {data:lastGoodV3(storage,key),writable:true};
    var data=parseV3Save(original);if(data)return {data:data,writable:true};
    // Preserve exact corrupted bytes before replacement. Versions unknown to this build are read-only.
    var foreign=false;try{var decoded=JSON.parse(original);foreign=!!decoded&&typeof decoded==='object'&&decoded.version!==undefined&&decoded.version!==3;}catch(e){}
    var preserved=preserveV3Raw(storage,key,original);
    return {data:lastGoodV3(storage,key),writable:preserved&&!foreign};
  }
  function writeV3Protected(storage,key,snapshot){
    if(!validV3Save(snapshot))return false;
    try{var prior=storage.getItem(key),next=JSON.stringify(snapshot);
      if(prior===next)return true;
      // A valid principal write is atomic; if the optional rolling backup exceeds quota,
      // do not stop saving a playable game that still fits in the primary key.
      if(parseV3Save(prior)){try{storage.setItem(key+':last-good',prior);}catch(e){}guardaDailyV3(storage,key,prior);}
      else if(prior!==null){var check=loadV3Protected(storage,key);if(!check.writable)return false;}
      storage.setItem(key,next);return true;
    }catch(e){return false;}
  }
  /* V3_SAVE_GUARD_END */
  /* BACKUP_CORE_START — um arquivo com tudo da conta atual (PR-009 item 2). Sem o id da conta: serve para levar do celular para o PC. Não fala com a nuvem. */
  function RanchBackup(storage){
    var PARTES={'pokeranch-v3':1,'pokeranch-diario-v2':1,'pokeranch-diario-v1':1,'pokeranch-torneio-v1':1,'pokeranch-encontros':1,'pokeranch-eventos-v1':1,'pokeranch-expedicoes-v1':1,'pokeranch-visitas-v1':1};   // visitas: só existe com o quadro do Posto
    function chave(nome,scope){return nome==='pokeranch-v3'?scope:nome+':'+scope;}
    function obj(x){return !!x&&typeof x==='object'&&!Array.isArray(x);}
    function le(nome,scope){try{var v=JSON.parse(storage.getItem(chave(nome,scope)));return obj(v)?v:null;}catch(e){return null;}}
    /* vivo: o que está na memória do jogo agora, mais novo que o gravado */
    function exporta(scope,vivo,agora){
      var partes={};Object.keys(PARTES).forEach(function(n){var v=vivo&&vivo[n]||le(n,scope);if(v)partes[n]=v;});
      if(partes['pokeranch-diario-v2'])delete partes['pokeranch-diario-v1'];
      return {app:'pokeranch-backup',version:1,criado:new Date(agora).toISOString(),partes:partes};
    }
    function confere(texto){
      var v;try{v=JSON.parse(texto);}catch(e){return {ok:false,motivo:'invalido'};}
      if(!obj(v)||v.app!=='pokeranch-backup'||!Number.isInteger(v.version)||v.version<1)return {ok:false,motivo:'invalido'};
      if(v.version>1)return {ok:false,motivo:'futuro'};
      if(!obj(v.partes)||!Object.keys(v.partes).every(function(n){return /^pokeranch-/.test(n)&&obj(v.partes[n]);}))return {ok:false,motivo:'invalido'};
      if(!Object.keys(v.partes).every(function(n){return Object.prototype.hasOwnProperty.call(PARTES,n);}))return {ok:false,motivo:'futuro'};
      var s=v.partes['pokeranch-v3'];
      if(!validV3Save(s))return {ok:false,motivo:s&&s.version>3?'futuro':'invalido'};
      if(!Object.keys(s.residents).every(function(id){return obj(s.residents[id]);}))return {ok:false,motivo:'invalido'};
      var tetos={'pokeranch-diario-v1':1,'pokeranch-diario-v2':2,'pokeranch-expedicoes-v1':1,'pokeranch-visitas-v1':1},erro=null;
      Object.keys(tetos).forEach(function(n){var q=v.partes[n];if(q&&q.version!==tetos[n])erro=erro||(q.version>tetos[n]?'futuro':'invalido');});
      if(erro)return {ok:false,motivo:erro};
      var d=v.partes['pokeranch-diario-v2']||v.partes['pokeranch-diario-v1'];
      return {ok:true,partes:v.partes,troca:Number.isFinite(v.troca)?v.troca:0,criado:Date.parse(v.criado)||0,moradores:Object.keys(s.residents).length,lembrancas:d&&Array.isArray(d.events)?d.events.length:0};
    }
    /* guarda o que existe hoje: o save nos dois espaços :recovery:0 e :1, o resto num :recovery de cada parte. Nunca escreve por cima de uma cópia antiga */
    function guarda(scope){
      return Object.keys(PARTES).every(function(n){var k=chave(n,scope),v=storage.getItem(k);if(v===null)return true;
        if(n==='pokeranch-v3')return preserveV3Raw(storage,k,v);
        try{var c=storage.getItem(k+':recovery');if(c===v)return true;if(c!==null)return false;storage.setItem(k+':recovery',v);return storage.getItem(k+':recovery')===v;}catch(e){return false;}});
    }
    /* tudo ou nada. semCopia: quem joga já baixou o rancho atual */
    function troca(scope,partes,semCopia){
      if(!semCopia){try{if(!guarda(scope))return {ok:false,motivo:'copia'};}catch(e){return {ok:false,motivo:'copia'};}}
      var nomes=Object.keys(PARTES),antes=nomes.map(function(n){return storage.getItem(chave(n,scope));});
      function poe(n,v){var k=chave(n,scope);if(v===null)storage.removeItem(k);else{storage.setItem(k,v);if(storage.getItem(k)!==v)throw new Error('gravação');}}
      try{nomes.forEach(function(n){storage.removeItem(chave(n,scope));});nomes.forEach(function(n){if(partes[n])poe(n,JSON.stringify(partes[n]));});return {ok:true};}
      catch(e){nomes.forEach(function(n){storage.removeItem(chave(n,scope));});nomes.forEach(function(n,i){if(antes[i]!==null)storage.setItem(chave(n,scope),antes[i]);});return {ok:false,motivo:'espaco'};}
    }
    return {exporta:exporta,confere:confere,troca:troca};
  }
  /* BACKUP_CORE_END */
  /* NUVEM_CORE_START — progresso na conta (Bruno, 31/12: "Temos que fazer isso por conta"). Contas puras, sem rede.
     junta: dois aparelhos jogaram sem se ver. Nada conquistado some: contadores ficam com o maior, lembranças e descobertas se somam, e o estado do momento vem de quem mexeu por último. */
  function RanchNuvemCore(Diario){
    'use strict';
    function obj(x){return !!x&&typeof x==='object'&&!Array.isArray(x);}
    function limpo(k){return k!=='__proto__'&&k!=='constructor'&&k!=='prototype';}
    function une(a,b,f){var o={};[a,b].forEach(function(x){if(obj(x))Object.keys(x).forEach(function(k){if(limpo(k)&&!Object.prototype.hasOwnProperty.call(o,k)){var p=obj(a)?a[k]:undefined,q=obj(b)?b[k]:undefined;o[k]=p===undefined?q:q===undefined?p:f(p,q);}});});return o;}
    function n(x){return typeof x==='number'&&Number.isFinite(x)?x:0;}
    function novo(p,q){return n(p&&p.last)>n(q&&q.last)?p:q;}
    function maiores(p,q,l,vivo){var o=Object.assign({},vivo?q:novo(p,q));l.forEach(function(k){if(typeof p[k]==='number'||typeof q[k]==='number')o[k]=Math.max(n(p[k]),n(q[k]));});return o;}
    // A legacy client may omit origin. Preserve the last observable provenance, not a sum
    // of evidence. A later non-rival observation invalidates stale natural provenance.
    function origem(b){
      if(typeof b.naturalRival==='boolean'&&Number.isFinite(b.naturalAt)&&b.naturalAt>=0){
        var yes=b.naturalRival&&n(b.value)<=-30,at=Math.min(b.naturalAt,n(b.last));
        return {yes:yes,at:b.naturalRival&&!yes?n(b.last):at,explicit:true};
      }
      return n(b.value)>-30?{yes:false,at:n(b.last),explicit:false}:null;
    }
    function laço(a,b){
      var o=maiores(a,b,['meetings']),x=origem(a),y=origem(b);
      if(!(x&&x.explicit||y&&y.explicit))return o;
      // A tie cannot manufacture a new natural rival; reconciliation wins.
      var m=!x?y:!y?x:x.at>y.at?x:y.at>x.at?y:x.yes&&!y.yes?y:x;
      if(m){o.naturalRival=m.yes&&n(o.value)<=-30;
        o.naturalAt=n(o.value)>-30?Math.max(m.at,n(o.last)):m.at;}
      return o;
    }
    /* vivo: o rancho está aberto aqui, então onde cada um está e quem segue o treinador é o que se vê na tela */
    function v3(p,q,vivo){
      p=suave(p);q=suave(q);
      var ids={},dojo=(Array.isArray(p.dojo)?p.dojo:[]).concat(Array.isArray(q.dojo)?q.dojo:[]).filter(function(e){if(!obj(e))return false;var k=[e.time,e.winner,e.loser].join('|');if(ids[k])return false;ids[k]=1;return true;}).sort(function(a,b){return n(a.time)-n(b.time);}).slice(-100);
      var o=Object.assign({},p,q,{residents:une(p.residents,q.residents,function(a,b){return obj(a)&&obj(b)?maiores(a,b,['affinity','xp','wins','losses','plays','lastPlay','lastTouch'],vivo):b;}),
        bonds:une(p.bonds,q.bonds,function(a,b){return obj(a)&&obj(b)?laço(a,b):b;}),dojo:dojo,follow:q.follow||!vivo&&p.follow||''});
      o.calm=1;return o;}
    /* save de antes da calmaria (30/12): o motor suaviza as rivalidades dele ao abrir. Aqui só as dele, sem tocar nas do outro lado */
    function suave(s){if(s.calm)return s;return Object.assign({},s,{calm:1,bonds:Object.keys(s.bonds||{}).reduce(function(o,k){var b=s.bonds[k];if(limpo(k)&&obj(b))o[k]=Object.assign({},b,{value:Math.max(-15,n(b.value))});return o;},{})});}
    /* nada daqui falta na conta: vale o que está nela, e deste aparelho fica só onde cada um está e como se sente */
    var MOMENTO=['home','area','position','target','visitUntil','legReady','nextTrip','routine','energy','social','curiosity','comfort','mood','last','lastEmotion','lastEvent'];
    function acata(p,q){var S='pokeranch-v3',a=p[S],b=q[S],o=Object.assign({},p);
      o[S]=Object.assign({},a,{follow:b.follow||'',residents:une(a.residents,b.residents,function(x,y){if(!obj(x)||!obj(y))return x;var r=Object.assign({},x);MOMENTO.forEach(function(k){if(y[k]!==undefined)r[k]=y[k];});return r;})});return o;}
    function diario(p,q){
      function abre(a,b){var m={a:a?JSON.stringify(a):null,b:b?JSON.stringify(b):null},s=Diario({storage:{getItem:function(k){return m[k]===undefined?null:m[k];},setItem:function(k,v){m[k]=v;},removeItem:function(k){m[k]=null;}}});s.scope('a','b');return s;}
      var fav={},s=abre(p,null);s.entries().forEach(function(e){if(e.favorite)fav[e.id]=1;});s.descarta();
      s=abre(q,p);s.entries().forEach(function(e){if(fav[e.id]&&!e.favorite)s.favorite(e.id);});
      var t=s.tudo(),evo={};s.entries().forEach(function(e){if(e.type==='evolution'&&!evo[e.people[0].id])evo[e.people[0].id]=e.to;});s.descarta();if(!t)return q;
      /* quem evoluiu num aparelho já evoluiu para o outro: sem isto a mesma evolução viraria outra lembrança */
      Object.keys(t.roster).forEach(function(id){var a=p.roster&&p.roster[id],b=q.roster&&q.roster[id];if(a&&b&&a!==b&&(evo[id]===a||evo[id]===b))t.roster[id]=evo[id];});
      /* os dois aparelhos perceberam a mesma evolução em dias diferentes: fica a primeira */
      var ja={},fora=[];t.events.filter(function(e){return e[0]==='evolution';}).sort(function(a,b){return a[3]-b[3];}).forEach(function(e){var id=(t.ids[e[1][0]]||[])[0],k=e[6]+'>'+e[7],v=ja[id];if(v&&v.k===k){fora.push(e);if(e[4])v.e[4]=1;}else ja[id]={k:k,e:e};});
      if(fora.length)t.events=t.events.filter(function(e){return fora.indexOf(e)<0;});
      return t;}
    /* o campeão é o do último torneio, e a chave em andamento é a do aparelho que chegou mais longe */
    function torneio(a,b){var o=Object.assign({},a,b),x=n(a.camp&&a.camp.t),y=n(b.camp&&b.camp.t),A=a.at,B=b.at,w=function(e){return e&&Array.isArray(e.win)?e.win.length:-1;};
      if(a.camp||b.camp)o.camp=x>y?a.camp:b.camp||a.camp;
      if(x!==y)A=x>y?A:null,B=y>x?B:null;
      if(A||B)o.at=w(A)>w(B)?A:B||A;else if('at' in o)o.at=null;return o;}
    function eventos(a,b){var o=fundo(a,b);if(obj(a.flor)&&obj(b.flor))o.flor=une(a.flor,b.flor,function(x,y){return Array.isArray(x)&&Array.isArray(y)&&n(x[3])>n(y[3])?x:y;});return o;}
    function fundo(a,b){return obj(a)&&obj(b)?une(a,b,fundo):typeof a==='number'&&typeof b==='number'?Math.max(a,b):b;}
    /* a primeira visita e a primeira descoberta valem, como em expedicoes.js, que recusa descoberta anterior à visita */
    function exped(a,b){var o=Object.assign({},a,b);o.expedicoes=une(a.expedicoes,b.expedicoes,function(x,y){if(!obj(x)||!obj(y))return y;
      return Object.assign({},x,y,{visitou:Math.min(n(x.visitou)||n(y.visitou),n(y.visitou)||n(x.visitou)),descobertas:une(x.descobertas,y.descobertas,function(d,e){return obj(d)&&obj(e)&&n(d.em)<=n(e.em)?d:e;})});});return o;}
    function visitas(a,b){var o=Object.assign({},String(a.dia||'')>String(b.dia||'')?a:b);o.v=une(a.v,b.v,function(x,y){return Math.max(n(x),n(y));});return o;}
    /* p: o que está na conta; q: o que está neste aparelho */
    function junta(p,q,vivo){
      var o=une(p,q,function(a){return a;});   /* o que só um lado tem entra como está */
      if(p['pokeranch-v3']&&q['pokeranch-v3'])o['pokeranch-v3']=v3(p['pokeranch-v3'],q['pokeranch-v3'],vivo);
      var D='pokeranch-diario-v2',V='pokeranch-diario-v1',dp=p[D]||p[V],dq=q[D]||q[V];delete o[V];
      if(dp&&dq)o[D]=diario(dp,dq);else if(dp||dq){var d=dp||dq;o[d.version===1?V:D]=d;}
      var X='pokeranch-expedicoes-v1',E='pokeranch-eventos-v1',G='pokeranch-encontros';
      if(p[X]&&q[X])o[X]=exped(p[X],q[X]);if(p[E]&&q[E])o[E]=eventos(p[E],q[E]);if(p[G]&&q[G])o[G]=Object.assign({},p[G],q[G]);
      var t='pokeranch-torneio-v1';if(p[t]&&q[t])o[t]=torneio(p[t],q[t]);
      var w='pokeranch-visitas-v1';if(p[w]&&q[w])o[w]=visitas(p[w],q[w]);
      return o;}
    /* só o que vale salvar: energia, humor e posição mudam a cada segundo e vão de carona */
    function marca(partes,eu){
      var s=partes['pokeranch-v3']||{},r=s.residents||{},b=s.bonds||{},d=partes['pokeranch-diario-v2']||partes['pokeranch-diario-v1']||{},ev=Array.isArray(d.events)?d.events:[],e=Object.assign({},partes['pokeranch-eventos-v1']);delete e.ult;
      var t=JSON.stringify([eu||'',s.follow||'',Object.keys(r).sort().map(function(k){var x=r[k]||{};return [k,x.home,Math.round(n(x.affinity)),n(x.xp),n(x.wins),n(x.losses),n(x.plays)];}),
        Object.keys(b).sort().map(function(k){var x=b[k]||{},v=[k,n(x.meetings),Math.round(n(x.value)/5)];if(Number.isFinite(x.fieldAt))v.push(n(x.fieldAt),n(x.fieldConflicts));if(typeof x.naturalRival==='boolean'&&Number.isFinite(x.naturalAt))v.push('natural',x.naturalRival,n(x.naturalAt));return v;}),(s.dojo||[]).length,((s.dojo||[]).slice(-1)[0]||{}).time||0,
        ev.length,ev.filter(function(x){return Array.isArray(x)?x[4]:x&&x.favorite;}).map(function(x){return Array.isArray(x)?[x[0],x[3],(x[1]||[]).map(function(i){return ((d.ids||[])[i]||[])[0];})]:[x.type,x.time];}),(d.vistas||[]).length,e,partes['pokeranch-torneio-v1']||0,partes['pokeranch-encontros']||0,partes['pokeranch-expedicoes-v1']||0,partes['pokeranch-visitas-v1']||0]);
      var h=5381,g=52711;for(var i=0;i<t.length;i++){var c=t.charCodeAt(i);h=(h*33^c)>>>0;g=(g*31+c)>>>0;}return t.length+'-'+h.toString(36)+g.toString(36);}
    return {junta:junta,acata:acata,marca:marca};
  }
  /* NUVEM_CORE_END */
  /* V3_SAVE_STATUS_START — visible outside the map and independent of activities. */
  var V3saveWritable=true,V3saveWarned=false,V3saveNotice=null;
  function limpaAvisoSaveV3(){V3saveWarned=false;if(V3saveNotice){V3saveNotice.remove();V3saveNotice=null;}}
  function avisoSaveV3(){
    if(DESC)return;
    if(!V3saveWarned){V3saveWarned=true;console.warn('Save protegido: não foi possível salvar sem risco para o progresso anterior.');}
    if(V3saveNotice&&V3saveNotice.isConnected)return;
    if(!box||!box.parentNode)return;
    V3saveNotice=document.createElement('div');V3saveNotice.className='ranch-save-warning';V3saveNotice.setAttribute('role','alert');
    V3saveNotice.textContent='Progresso não salvo. O save anterior foi preservado. Verifique o espaço disponível ou a versão do jogo antes de fechar.';
    Object.assign(V3saveNotice.style,{background:'#fff1cc',color:'#523900',border:'1px solid #aa7929',borderRadius:'7px',fontSize:'13px',lineHeight:'1.4',padding:'8px 10px',margin:'0 0 8px'});
    box.parentNode.insertBefore(V3saveNotice,box);
  }
  /* V3_SAVE_STATUS_END */
  function salvaV3(){
    if(!V3ready||DESC||!V3scope)return;
    if(!V3saveWritable){avisoSaveV3();return;}
    try{if(writeV3Protected(localStorage,V3scope,V3.snapshot())){nuvemDe(V3scope,1);V3lastSave=Date.now();limpaAvisoSaveV3();}else avisoSaveV3();}catch(e){avisoSaveV3();}
  }
  /* NUVEM_START — liga o save deste aparelho ao da conta. O aparelho continua valendo sozinho: sem rede, sem login ou sem permissão, tudo fica aqui e sobe depois.
     Só vale para quem é dono do rancho aberto: cada conta no beta e a conta vinculada. Regras em docs/save-na-conta.md. */
  function nuvemNova(uid){return {uid:uid,chave:null,estado:'',hora:0,fila:null,parada:0,base:undefined,certa:false,depois:false};}
  var NUVEM=nuvemNova(null),NUVEM_C=null,NUVEM_B=null;
  function nuvemPode(){return !DESC&&typeof PokeRanchBeta!=='undefined'&&typeof PokeRanchBeta.saveGet==='function';}
  function nuvemDono(chave){return chave.replace(/^pokeranch-v3:(beta:)?/,'');}
  function nuvemOcupada(){return !!(JOGO||ENCF||TOR||DOJO_MANUAL||EXPL||EU&&EU.pulo||CENA&&CENA.n==='evolucao');}
  /* certa: esta janela já conversou com a conta. Antes disso o save do aparelho pode ter sido escrito por outra janela mais velha, então só sobe direto se nuvemDe confirmar; senão soma.
     base: de qual gravação da conta saiu o que ESTA janela tem. Fica na memória, porque outra janela do mesmo navegador também grava no aparelho */
  function nuvemMeta(chave,v){var k='pokeranch-nuvem:'+chave,daqui=NUVEM.chave===chave;if(!v&&daqui&&NUVEM.base!==undefined)return NUVEM.base;
    var r=nuvemDisco(k,v)||v||null;if(daqui)NUVEM.base=r;return r;}
  function nuvemAnota(chave,ut,marca,eu,tr){nuvemMeta(chave,{ut:ut,marca:marca,eu:eu,t:Date.now(),tr:tr||0});if(NUVEM.chave===chave){NUVEM.certa=true;nuvemMostra('ok');}}
  /* de qual gravação da conta saiu o save que está no aparelho; anotado só quando ele foi mesmo gravado. Se for a de agora, o save é continuação dela e pode subir direto */
  function nuvemDe(chave,grava){var k='pokeranch-nuvem-de:'+chave;try{if(!grava)return localStorage.getItem(k);if(NUVEM.chave===chave&&NUVEM.certa&&NUVEM.base&&localStorage.getItem(k)!==NUVEM.base.ut)localStorage.setItem(k,NUVEM.base.ut);}catch(e){}return null;}
  /* backup importado: entra no lugar do que está na conta, em vez de somar. A conta guarda a hora da troca (tr): aparelho que ainda está no rancho de antes dela larga o que tem, senão a soma traria o antigo de volta */
  function nuvemTroca(chave,v){var k='pokeranch-nuvem-troca:'+chave;try{if(v===1){if(NUVEM.chave===chave)localStorage.setItem(k,'1');}else if(v===0)localStorage.removeItem(k);else return localStorage.getItem(k)==='1';}catch(e){}return false;}
  function nuvemDisco(k,v){try{if(v){localStorage.setItem(k,JSON.stringify(v));return v;}v=JSON.parse(localStorage.getItem(k)||'null');return v&&typeof v.ut==='string'&&typeof v.marca==='string'?v:null;}catch(e){return null;}}
  function nuvemLocal(chave){
    if(!NUVEM_B){NUVEM_B=RanchBackup(localStorage);NUVEM_C=RanchNuvemCore(RanchDiaryStore);}
    var vivo=null;if(nuvemViva(chave)){posicoesV3();salvaV3();diarioStore.flush();vivo={'pokeranch-v3':V3.snapshot()};var d=diarioStore.tudo();if(d)vivo['pokeranch-diario-v2']=d;}
    var x=NUVEM_B.exporta(chave,vivo,Date.now());return validV3Save(x.partes['pokeranch-v3'])?x:null;}
  function nuvemViva(chave){return V3ready&&V3scope===chave;}
  /* save deste aparelho que o jogo se recusa a mexer (de versão mais nova, ou sem lugar para a cópia): a conta não passa por cima dele, e o rancho em branco que abriu no lugar não sobe */
  function nuvemPresa(chave){if(nuvemViva(chave))return !V3saveWritable;try{var v=JSON.parse(localStorage.getItem(chave)||'null');return !!v&&typeof v==='object'&&v.version!==undefined&&v.version!==3;}catch(e){return false;}}
  function nuvemEu(){try{return localStorage.getItem(betaTrainerKey())||'';}catch(e){return '';}}
  function nuvemMostra(e,t){NUVEM.estado=e;if(e==='ok')NUVEM.hora=t||Date.now();if(diarioUI)diarioUI.schedule();}
  function nuvemTexto(){if(!NUVEM.chave||NUVEM.chave!==V3scope)return '';
    return NUVEM.estado==='ok'?'Salvo na sua conta às '+new Date(NUVEM.hora).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):NUVEM.estado==='futuro'?'Sua conta tem um progresso de uma versão mais nova. Atualize a página.':NUVEM.estado==='parado'?'Não deu para salvar na sua conta. O progresso está guardado neste aparelho.':NUVEM.estado?'Salvo só neste aparelho por enquanto':'';}
  /* troca o que está guardado. Com o rancho aberto: noLugar só atualiza a memória, sem reabrir o mapa nem fechar nada na tela; senão reabre o mapa no mesmo ponto */
  function nuvemAplica(chave,partes,eu,noLugar,copia){
    if(!NUVEM_B.troca(chave,partes,!copia).ok)return false;
    if(noLugar){var D2='pokeranch-diario-v2:'+chave;V3.load(partes['pokeranch-v3']);V3.setRoster(D.mons);diarioStore.descarta();diarioStore.scope(D2,'pokeranch-diario-v1:'+chave);if(V3rosterFresh)diarioStore.observe(D.mons.filter(function(m){return !m._diaryUncertain;}));
      if(quadroStore)quadroStore.conta(null);if(diarioUI)diarioUI.schedule();return true;}
    if((BETA_MODE?/^(hajime|solana)$/:/^(piedro|solana)$/).test(eu||'')&&eu!==GEN){try{localStorage.setItem(betaTrainerKey(),eu);}catch(e){}GEN=eu;marcaEu();criaEu();}
    if(V3ready&&V3scope===chave){V3ready=false;diarioStore.descarta();if(quadroStore)quadroStore.conta(null);V3scope=null;contaV3(NUVEM.uid);}
    return true;}
  function nuvemSobe(chave,x,eu,ut,saindo,tr){if(tr===undefined)tr=(nuvemMeta(chave)||{}).tr||0;if(nuvemTroca(chave))tr=Math.max(Date.now(),tr+1);if(tr)x.troca=tr;var m=NUVEM_C.marca(x.partes,eu),texto=JSON.stringify(x);
    if(!NUVEM_B.confere(texto).ok)return Promise.reject(new Error('save deste aparelho não confere'));
    return PokeRanchBeta.savePut(texto,eu,ut,saindo,nuvemDono(chave)).then(function(novo){if(!novo)throw new Error('sem confirmação');nuvemTroca(chave,0);nuvemAnota(chave,novo,m,eu,tr);});}
  /* modo 'sobe': só sobe o que mudou. 'junta': confere antes se outro aparelho salvou e soma sem mexer na tela. 'abre': idem, e pode reabrir o mapa (ao entrar e ao voltar para a página) */
  function nuvemRodada(chave,modo,saindo,vez){
    if(nuvemPresa(chave)){var pr=new Error('save protegido');pr.code='local-preso';throw pr;}
    var meta=nuvemMeta(chave),x,eu=nuvemEu();
    if(modo==='sobe'&&meta&&NUVEM.certa){x=nuvemLocal(chave);if(!x||NUVEM_C.marca(x.partes,eu)===meta.marca){if(x&&NUVEM.estado==='local')nuvemMostra('ok',meta.t);return Promise.resolve();}
      return nuvemSobe(chave,x,eu,meta.ut,saindo).catch(function(e){if(e&&e.code==='conflict'&&!saindo&&!vez)return nuvemRodada(chave,'junta',false,1);throw e;});}
    return PokeRanchBeta.saveGet(nuvemDono(chave)).then(function(c){
      if(NUVEM.chave!==chave||nuvemPresa(chave))return;
      x=nuvemLocal(chave);meta=nuvemMeta(chave);eu=nuvemEu();   /* daqui até aplicar não há espera: nada muda no meio */
      if(!c)return x&&nuvemSobe(chave,x,eu,null);
      var limpo=!x||meta&&NUVEM_C.marca(x.partes,eu)===meta.marca,mesma=!!x&&!!meta&&meta.ut===c.updateTime,importou=!!x&&nuvemTroca(chave);
      if(mesma&&limpo&&!importou){NUVEM.certa=true;nuvemMostra('ok');return;}
      if(mesma&&(NUVEM.certa||!nuvemViva(chave)&&nuvemDe(chave)===c.updateTime))return nuvemSobe(chave,x,eu,c.updateTime);
      var v=NUVEM_B.confere(c.text);
      if(!v.ok){var er=new Error('save da conta: '+v.motivo);er.code=v.motivo==='futuro'?'future-save':'bad-save';throw er;}
      if(importou)return nuvemSobe(chave,x,eu,c.updateTime,false,v.troca).catch(function(e){if(e&&e.code==='conflict'&&(vez||0)<2)return nuvemRodada(chave,'junta',false,(vez||0)+1);throw e;});
      if(meta&&v.troca>(meta.tr||0))limpo=true;   /* o rancho da conta foi trocado depois da última conversa: vale o de lá */
      var viva=nuvemViva(chave),noLugar=viva&&(modo!=='abre'||!!MENU||painelAberto()||!!EU&&!!EU.nav||!!CENA);   /* navegando ou no meio de um golpe, o mapa não reabre */
      if(viva&&nuvemOcupada()){NUVEM.depois=true;return;}   /* no meio de uma brincadeira: fica para a próxima rodada */
      /* o treinador só mudou no outro aparelho: vale o de lá. Com o rancho aberto a troca aparece na próxima vez */
      var outro=x&&meta&&meta.eu!==undefined&&meta.eu===eu&&c.trainer&&c.trainer!==eu?c.trainer:'';if(noLugar&&outro){try{localStorage.setItem(betaTrainerKey(),outro);eu=outro;}catch(e){}}
      if(limpo&&!noLugar){if(!nuvemAplica(chave,v.partes,c.trainer,false,!x))throw new Error('sem espaço');eu=c.trainer||nuvemEu();nuvemAnota(chave,c.updateTime,NUVEM_C.marca(v.partes,eu),eu,v.troca);return;}
      var j={app:x.app,version:x.version,criado:x.criado,partes:limpo?NUVEM_C.acata(v.partes,x.partes):NUVEM_C.junta(v.partes,x.partes,noLugar||mesma)};
      if(!NUVEM_B.confere(JSON.stringify(j)).ok)throw new Error('junção inválida');
      if(!nuvemAplica(chave,j.partes,outro||(eu?'':c.trainer),noLugar))throw new Error('sem espaço');
      if(limpo){nuvemAnota(chave,c.updateTime,NUVEM_C.marca(j.partes,eu),eu,v.troca);return;}   /* sem novidade daqui, nada sobe: duas janelas nunca ficam respondendo uma à outra */
      return nuvemSobe(chave,j,nuvemEu(),c.updateTime,false,v.troca).catch(function(e){if(e&&e.code==='conflict'&&(vez||0)<2)return nuvemRodada(chave,'junta',false,(vez||0)+1);throw e;});
    });}
  /* uma rodada de cada vez */
  function nuvemSincroniza(modo,saindo){
    var chave=NUVEM.chave;if(!chave||NUVEM.parada>Date.now())return Promise.resolve();
    if(NUVEM.fila)return saindo?NUVEM.fila.then(function(){return NUVEM.chave===chave?nuvemSincroniza(modo,saindo):null;}):NUVEM.fila;
    if(NUVEM.depois&&!saindo){if(modo==='sobe')modo='junta';NUVEM.depois=false;}
    var p=NUVEM.fila=Promise.resolve().then(function(){return nuvemRodada(chave,modo,saindo);}).catch(function(e){
      var c=e&&e.code||'';if(NUVEM.chave!==chave)return;
      /* sem permissão pode ser passageiro: tenta de novo em 10 minutos. O resto só muda com outra versão da página */
      if(c==='permission-denied'||c==='bad-save'||c==='future-save'||c==='save-too-large'||c==='local-preso'){NUVEM.parada=c==='permission-denied'?Date.now()+6e5:Infinity;console.warn('Progresso na conta parado:',c);}
      nuvemMostra(c==='future-save'?'futuro':NUVEM.parada===Infinity?'parado':'local');}).then(function(){if(NUVEM.fila===p)NUVEM.fila=null;});
    return p;}
  /* antes de abrir o rancho da conta: até 6 s para a conta responder; depois disso abre com o do aparelho e junta quando chegar */
  function nuvemEntra(uid){
    NUVEM=nuvemNova(uid);var eu=NUVEM;
    return Promise.race([Promise.resolve().then(function(){return BETA_MODE||PokeRanchBeta.linked(uid);}).then(function(sim){if(!sim||NUVEM!==eu)return;eu.chave='pokeranch-v3:'+uid;return nuvemSincroniza('abre');}).catch(function(){}),
      new Promise(function(ok){setTimeout(ok,6000);})]);}
  /* a cada 30 s sobe o que mudou; a cada 2 minutos, e ao abrir o Diário, também olha se outro aparelho salvou, porque este pode estar parado */
  var nuvemVez=0;
  setInterval(function(){if(!document.hidden&&V3ready&&NUVEM.chave===V3scope)nuvemSincroniza(++nuvemVez%4?'sobe':'junta');},30000);
  function nuvemOlha(){if(V3ready&&NUVEM.chave&&NUVEM.chave===V3scope)nuvemSincroniza('junta');}
  /* o que ele acabou de fazer sobe em segundos, com pelo menos 15 s entre uma gravação e outra */
  var nuvemT=null,nuvemProx=0;
  function nuvemLogo(){if(DESC||nuvemT||!NUVEM.chave)return;nuvemT=setTimeout(function(){nuvemT=null;nuvemProx=Date.now()+15000;if(V3ready&&NUVEM.chave===V3scope)nuvemSincroniza('sobe');},Math.max(4000,nuvemProx-Date.now()));}
  [[V3,'play'],[V3,'training'],[V3,'touch'],[diarioStore,'favorite']].forEach(function(q){var f=q[0][q[1]];q[0][q[1]]=function(){var r=f.apply(this,arguments);nuvemLogo();return r;};});
  var nuvemSaiu=0;
  document.addEventListener('visibilitychange',function(){if(!V3ready||!NUVEM.chave||NUVEM.chave!==V3scope)return;
    if(document.hidden){nuvemSaiu=Date.now();nuvemSincroniza('sobe',true);}else if(Date.now()-nuvemSaiu>15000)nuvemSincroniza('abre');});
  addEventListener('online',function(){if(NUVEM.chave&&V3ready)nuvemSincroniza('junta');});
  /* outra janela do mesmo navegador salvou nesta conta: soma o que ela tem antes que esta grave por cima */
  addEventListener('storage',function(e){if(e.key&&NUVEM.chave&&e.key==='pokeranch-nuvem:'+NUVEM.chave&&nuvemViva(NUVEM.chave))setTimeout(function(){nuvemSincroniza('junta');},300);});
  /* NUVEM_END */
  function contaV3(uid){if(!V3rosterReady){V3pendingUid=uid||null;return;}
    if(uid&&NUVEM.uid!==uid&&nuvemPode()){var espera=uid,chega=nuvemEntra(uid);
      /* só quem se sabe que tem save na conta espera por ela ao abrir; os outros abrem na hora, com o do aparelho */
      if((BETA_MODE||VINC)&&V3scope===null){chega.then(function(){if(NUVEM.uid===espera&&V3scope!=='pokeranch-v3:'+espera)contaV3(espera);});return;}}
    if(!uid)NUVEM=nuvemNova(null);
    var chave='pokeranch-v3:'+String(uid||'visitante');
    if(V3ready&&V3scope===chave)return;
    /* Uma visita capturada pela conta anterior jamais grava com o próximo escopo. */
    fechaDojoManual();fechaExpedConta();if(FICHA)FICHA.fecha();if(mapaUI)mapaUI.fecha();posicoesV3();salvaV3();V3scope=chave;var old={data:null,writable:false};
    try{old=loadV3Protected(localStorage,chave);}catch(e){}
    V3saveWritable=old.writable;limpaAvisoSaveV3();if(!V3saveWritable)avisoSaveV3();V3.load(old.data);V3.setRoster(D.mons);if(DESC)V3.follow(null);V3ready=true;V3scope=chave;
    D.mons.forEach(function(m){V3.tick(m,{offline:true,activity:'rest'});});
    if(!DESC)try{diarioPasso=null;var hadDiaryScope=diarioStore.ready();diarioStore.scope('pokeranch-diario-v2:'+chave,'pokeranch-diario-v1:'+chave);if(V3rosterFresh)diarioStore.observe(D.mons.filter(function(m){return !m._diaryUncertain;}));if(diarioUI)diarioUI.scopeChanged(hadDiaryScope);}catch(e){}
    if(ATUAL){var euAntes=EU&&{x:EU.x,y:EU.y,d:EU.d};abre(ATUAL,null,true);
      if(euAntes&&EU&&pode(EU,euAntes.x,euAntes.y)){EU.x=euAntes.x;EU.y=euAntes.y;EU.d=euAntes.d;desenhaEu();poeCompanheiro();centraEu();}}
  }
  function posicoesV3(){
    if(!ATUAL||postoActive&&!postoInfo)return;
    ws.forEach(function(W){if(!W.eu&&!W.segue&&!W.fora&&!W.indo&&!W.emCasa&&!W.dormindo&&!W.viagem&&!W.luta&&!W.cena&&pode(W,W.x,W.y))postoSavePosition(W.m,ATUAL,W.x,W.y,W.d);});
  }
  // At most one expensive portal search per short time slice; everyone gets a later turn.
  var portalPlanningAt=0;
  function portalV3(W,destino){
    return portalCandidates(W.m,ATUAL,destino).find(function(p){return pode(W,p[0],p[1])&&!perto(W,p[0],p[1]);})||null;
  }
  function iniciaViagemV3(W,destino){
    if(!livreP(W)||W.st!=='para'||Date.now()<portalPlanningAt)return false;
    portalPlanningAt=Date.now()+180;
    var candidates=portalCandidates(W.m,ATUAL,destino).filter(function(p){return pode(W,p[0],p[1])&&!perto(W,p[0],p[1]);});
    var offset=(W.portalRetry||0)*3;
    if(candidates.length&&offset>=candidates.length){offset=0;W.portalRetry=0;}
    candidates=candidates.slice(offset).concat(candidates.slice(0,offset));
    var caminho=null;
    for(var i=0;i<Math.min(3,candidates.length);i++){
      var p=candidates[i];caminho=busca(W,p[0],p[1],{obst:parados(W)});
      if(!caminho.length)caminho=busca(W,p[0],p[1]);
      if(caminho.length)break;
    }
    if(!caminho||!caminho.length){
      W.portalRetry=(W.portalRetry||0)+1;W.portalFailures=(W.portalFailures||0)+1;
      // A moving neighbour may temporarily occupy the route. Retry soon, backing off
      // on repeated failures; the shared planning gate still bounds expensive searches.
      V3.defer(W.m,Math.min(20000,3000*Math.pow(2,Math.min(3,W.portalFailures-1)))+Math.random()*2000);return false;
    }
    W.portalRetry=0;W.portalFailures=0;var q=caminho.shift();W.viagem=destino;W.trilha=caminho;W.tx=q[0];W.ty=q[1];W.desviou=0;W.pausas=0;W.pausa=0;W.st='anda';W.tt=60;folha(W);return true;
  }
  function removeMoradorV3(W){
    W.fora=1;W.el.remove();if(W.vau)W.vau.remove();if(W.sfe)W.sfe.remove();if(W.fr)W.fr.cv.remove();if(W.sb)W.sb.remove();if(W.olhos)W.olhos.remove();if(W.teia)W.teia.remove();if(W.zen)W.zen.remove();if(W.zz)W.zz.remove();
    var i=ws.indexOf(W);if(i>=0){ws.splice(i,1);gradeProxima=null;}
  }
  function completaViagemV3(W){
    if(!W.viagem)return;
    var destino=W.viagem,entrada=portalCandidates(W.m,destino,ATUAL)[0];
    W.viagem=null;
    if(!entrada||!postoArrive(W.m,destino,entrada,ATUAL)){W.st='para';W.tt=2;folha(W);return;}
    diarioEvento('visit',[W.m],destino);
    W.partiuV3=true;W.fora=1;W.el.style.visibility='hidden';salvaV3();
  }
  function atualizaMundoV3(){
    if(!V3ready||!ATUAL||!CEU||document.hidden||DOJO_MANUAL)return;
    quadroVisita();
    var no=!!CEU.dormir,h=hora(),visiveis=new Map(),presentes=new Map();
    ws.forEach(function(W){if(W.m.id){presentes.set(W.m.id,W);if(!W.fora&&!W.emCasa&&!W.indo&&!W.est)visiveis.set(W.m.id,W);}});
    D.mons.forEach(function(m){
      var W=visiveis.get(m.id),r=V3.state(m);if(!r)return;
      // Offscreen visitors finish the night return; live visitors use the actual portal.
      var voltaNoite=no&&!DESC&&V3.nightAway(m);
      var projNoite=presentes.get(m.id);
      var invisivel=!W&&(!projNoite||!projNoite.torneio&&!projNoite.viagem);
      var semRota=voltaNoite&&W&&!W.viagem&&!W.torneio&&!W.cena&&!W.luta&&!W.vem&&!W.brinca&&!W.mergulha&&!W.pulo&&
        (W.portalFailures>=6||!V3.route(m,r.area,r.home));
      if(voltaNoite&&(invisivel||semRota)){V3.settleNight(m);voltaNoite=false;}
      var rotina=V3.routine(m,h),activity=V3.following(m)||W&&(W.vem||W.brinca||W.torneio||W.cena)?'social':W?(W.dormindo||W.st==='dorme'?'sleep':W.luta?'fight':W.st==='anda'||W.st==='voo'?'walk':rotina==='rest'?'rest':'idle'):no?'sleep':rotina==='return'?'walk':rotina;
      V3.tick(m,{activity:activity,hour:h,weather:W?CEU.tipo:climaDe(r.area)});
      if(W){W.el.dataset.humor=r.mood;W.el.title=(m.nm||m.r)+' — '+V3moods[r.mood];}
      if(!V3.pilot(m)||DESC)return;
      if(ws.some(function(o){return o.torneio&&o.m.id===m.id;}))return;   /* está no torneio do Dojo: ninguém viaja no meio */
      // Visible visitors continue their homeward route, including after sunset.
      // A blocked return (no route or six failed portal searches) is recovered above.
      var destino=V3.trip(m,no,h,W?CEU.tipo:climaDe(r.area));
      if(!destino||TOR&&destino==='dojo')return;
      if(r.area===ATUAL){
        var naFila=W&&ATUAL==='dojo'&&!W.lutouDojo&&W.m.ba&&W.m.hu&&performance.now()-(W.nasceu||(W.nasceu=performance.now()))<150000;   /* no Dojo, só sai depois de lutar (até 2,5 min) */
        if(W&&!W.viagem&&!W.dormindo&&(!no||voltaNoite)&&!naFila)iniciaViagemV3(W,destino);
      }else if(destino===ATUAL){
        var proj=presentes.get(m.id);
        // A hidden daytime bed projection must not block the real visitor.
        if(!no&&proj&&proj.est&&proj.fora){removeMoradorV3(proj);presentes.delete(m.id);}
        if(!no&&criaMoradorAtual&&!presentes.has(m.id)){
          var origem=r.area;
          if(criaMoradorAtual(m,origem)){
            var created=ws[ws.length-1];
            if(postoArrive(m,destino,[created.x,created.y],origem)){presentes.set(m.id,created);diarioEvento('visit',[m],destino);}
            else removeMoradorV3(created);
          }
        }
      }else{
        var entrada=portalCandidates(m,destino,r.area)[0];
        if(entrada&&postoArrive(m,destino,entrada,r.area))diarioEvento('visit',[m],destino);
      }
    });
    if(DESC)return;
    // Bed projections are only allowed for a resident that is at its permanent home.
    ws.slice().forEach(function(W){
      var r=V3.state(W.m);
      if(V3.pilot(W.m)&&r.area!==ATUAL&&(!W.est||r.area!==r.home)&&!W.viagem&&!W.torneio)removeMoradorV3(W);
    });
    // Reconcile blocked initial spawns or a returning resident; no hard population cap.
    if(criaMoradorAtual){
      var ids=new Set(ws.map(function(W){return W.m.id;}));
      D.mons.forEach(function(m){var r=V3.state(m);if(r&&!ids.has(m.id)&&!(ENCF&&ENCF[m.id])&&(r.area===ATUAL&&(!no||r.area===r.home)||r.area===r.home&&ttCamaHabitat(m,camasAtuais[m.r])===ATUAL&&m.a!==ATUAL)){if(criaMoradorAtual(m))ids.add(m.id);}});
    }
    posicoesV3();if(Date.now()-V3lastSave>=15000)salvaV3();if(diarioUI)diarioUI.refreshRivals();
  }
    function prioridades(nature, clima, noite, anterior, sorte) {
    if (!Object.prototype.hasOwnProperty.call(PERFIS,nature)) return [];
    var p=PERFIS[nature], peso=clima==='tempestade'||clima==='granizo'?1:
      (clima==='chuva'||clima==='areia'||clima==='neve' ? .5 : 0);
    return ['recanto','amigo','jornada','explorar'].map(function(nome,i){
      var pontos=p[i]+(i===0 ? p[4]*peso+(noite?12:0) : 0);
      pontos+= (sorte()-.5)*(nature==='Quirky'?60:24);
      if (nome===anterior) pontos-=16;
      return {nome:nome,pontos:pontos};
    }).sort(function(a,b){return b.pontos-a.pontos;});
  }
  function intencao(W,ctx) {
    if (!livreP(W)||W.st!=='para'||W.m.npc||W.alt>0) return null;
    var op=prioridades(W.m.nature,ctx.clima,ctx.noite,W.ultimaEscolha,ctx.sorte);
    if(!op.length)op=prioridades('Hardy',ctx.clima,ctx.noite,W.ultimaEscolha,ctx.sorte);
    op.forEach(function(o){o.pontos+=V3.weight(W.m,o.nome);});op.sort(function(a,b){return b.pontos-a.pontos;});
    for(var i=0;i<op.length;i++){
      var nome=op[i].nome;
      if(nome==='explorar') return {nome:nome};
      var alvoLocal=nome==='recanto'?W.fav:ctx.parceiro(W,nome);
      if(!alvoLocal) continue;
      var ponto=ctx.destino(W,alvoLocal[0],alvoLocal[1]);
      if(ponto) return {nome:nome,ponto:ponto};
    }
    return null;
  }
  function parceiroLocal(a,nome) {
    if(nome==='jornada'&&!a.m.eq)return null;
    var melhor=null, limite=8*T;
    for(var i=0;i<ws.length;i++){
      var b=ws[i],dx=a.x-b.x,dy=a.y-b.y,d2=dx*dx+dy*dy;
      if(d2>=limite*limite||d2<=4*T*T||b===a||b.eu||b.m.npc||b.nada!==a.nada||!livreP(b)||rival(a,b)||rival(b,a))continue;
      if(nome==='amigo'?!amigo(a,b):a.m.eq!==b.m.eq)continue;
      melhor=b;limite=Math.sqrt(d2);
    }
    return melhor && [Math.floor(melhor.x/T), Math.floor(melhor.y/T)];
  }
  function destinoLocal(a,cx,cy){
    var p=perto3(a,cx,cy,2);
    if(!p)return null;
    var d=Math.hypot(p[0]-a.x,p[1]-a.y);
    return d>=8 && d<=8*T ? p : null;
  }
  function passeioContextual(W) {
    var escolha=intencao(W,{clima:CEU&&CEU.tipo,noite:CEU&&CEU.dormir,
      sorte:Math.random,parceiro:parceiroLocal,destino:destinoLocal});
    if(!escolha)return alvo(W);
    if(escolha.nome==='explorar'){
      if(!alvo(W,true))return false;
    }else{
      if(!iniciarPasseio(W,escolha.ponto[0],escolha.ponto[1]))return alvo(W,true);
    }
    W.ultimaEscolha=escolha.nome;
    return true;
  }
  function lugar(W,explorar){var l=W.nada?agua:terra;if(!l.length)return null;var J=je(W),q;
    if(W.lv&&LAVA.length&&Math.random()<(W.naLava?.5:.7))for(var kl=0;kl<16;kl++){var cl=sorteia(LAVA),lx=cl[0]*T+T/2,ly=cl[1]*T+T-3;if(podeChao(W,lx,ly)&&!perto(W,lx,ly))return [lx,ly];}   /* passeia na lava */
    if(!explorar&&W.fav&&Math.random()<J.fv&&(q=perto3(W,W.fav[0],W.fav[1],2)))return q;   /* volta ao lugar favorito */
    if(!explorar&&Math.random()<.3){var am=ws.filter(function(O){return O!==W&&amigo(W,O)&&O.nada===W.nada&&!O.emCasa&&!O.fora;});
      if(am.length){var O=sorteia(am);if(q=perto3(W,Math.floor(O.x/T),Math.floor(O.y/T),2))return q;}}   /* anda perto dos amigos */
    for(var k=0;k<80;k++){var c=sorteia(l),x=c[0]*T+T/2,y=c[1]*T+T-3;if(!W.luta&&naArena(x,y))continue;if(podeChao(W,x,y)&&(k>60||!perto(W,x,y)))return [x,y];}return null;}
  function alvo(W,explorar){var tentativas=0;for(var k=0;k<30;k++){var p=lugar(W,explorar);if(!p)return false;if(!W.m.npc&&tapaTrilha(p[0],p[1],W.r))continue;var dx=p[0]-W.x,dy=p[1]-W.y,dd=Math.hypot(dx,dy);if(dd<8)continue;
      var tx=p[0],ty=p[1];if(!(W.voa&&W.alt>0)&&dd>T*8){tx=W.x+dx/dd*T*8;ty=W.y+dy/dd*T*8;if(!pode(W,tx,ty))continue;}
      if(W.voa&&W.alt>0){W.tx=tx;W.ty=ty;return true;}
      if(iniciarPasseio(W,tx,ty))return true;
      if(++tentativas>=2)break;
    }return false;}
  function desenha(W){var e=W.el,s=W.s,ln=W.lin===8?W.d:W.lin===2?W.lado+(W.perfil&&s[4].length>=4?2:0):0,fx=W.f*s[0],fy=s[5]+ln*s[1],o=s[4][ln]||0;
    if(fx!==W.renderFx||fy!==W.renderFy){W.renderFx=fx;W.renderFy=fy;e.style.backgroundPosition=(-fx)+'px '+(-fy)+'px';}
    var px=Math.round(W.x+(W.gdx||0)-s[0]/2),py=Math.round(W.y-s[1]+o*(W.nk||W.m.k||1)-W.alt)+(W.raso||0)+(W.nada||W.sfOn?surfe(W,s,ln,o):0);
    var pend=!!(W.emCasa&&W.casa&&W.casa[3]==='pendurado'),k=W.nk||W.m.k;
    if(px!==W.renderX||py!==W.renderY||k!==W.renderK||pend!==W.renderPend){W.renderX=px;W.renderY=py;W.renderK=k;W.renderPend=pend;
      e.style.transform='translate3d('+px+'px,'+py+'px,0)'+(k!==1?' scale('+k+')':'')+(pend?' scaleY(-1)':'');}
    var zi=W.bordo?W.zb:W.pulo&&W.pulo.bordo&&BARCO?BARCO.pz+3:W.emCasa&&W.casa&&W.casa[4]>0?W.casa[4]:W.voa&&W.alt>4?9000:Math.round(W.y)+(W.zg||0);if(zi!==W.zi){e.style.zIndex=zi;W.zi=zi;}
    /* nadando: a cara fica fora d'água e o corpo, para o lado oposto, some aos poucos dentro d'água */
    if(W.m.meio){var mg='';if(W.nada&&!W.nd&&!W.sfOn&&!(W.m.mx&&W.m.x.indexOf(s)>=0)&&!W.m.sub){var lf=W.lin===8?(W.d>=5?1:W.d>=1&&W.d<=3?0:-1):(W.lin===2?W.lado:-1);
        var dirG=lf===1?'to right':lf===0?'to left':'to top';
        mg='linear-gradient('+dirG+',#000 60%,rgba(0,0,0,.72) 82%,rgba(0,0,0,.55))';}
      if(mg!==W.mg){W.mg=mg;e.style.webkitMaskImage=mg;e.style.maskImage=mg;if(W.on){W.on.hidden=!mg;W.on.style.bottom=(o+2)+'px';}}}
    if(W.zz&&!W.zz.hidden)poeZ(W);
    if(W.sb){var sx=Math.round(W.x+(W.gdx||0)-12),sy=Math.round(W.y-4),op=Math.min(.45,W.alt/60);
      if(W.sbx!==sx||W.sby!==sy){W.sbx=sx;W.sby=sy;W.sb.style.transform='translate3d('+sx+'px,'+sy+'px,0)';}
      if(W.sbop!==op){W.sbop=op;W.sb.style.opacity=op+'';}}}
  function vaiCasa(W){var c=W.casa;W.indo=1;W.st='vai';W.chegou=0;W.vt=0;W.tx=c[1];W.ty=c[2];W.lado0=0;W.rota=rota(W,c[1],c[2])||[];folha(W);}
  function emCasa(W){W.emCasa=1;W.st=W.m.z?'dorme':'para';W.tt=1e9;W.alt=0;W.x=W.casa[1];W.y=W.casa[2];W.d=0;folha(W);var t=W.casa[3],e=W.el;
    e.style.visibility=(t==='sai'||t==='tronco'||t==='zen')?'hidden':'';
    if(t==='arvore'||t==='pendurado'){var mg='linear-gradient(to bottom,#000 38%,rgba(0,0,0,.55) 62%,transparent 88%)';e.style.webkitMaskImage=mg;e.style.maskImage=mg;}
    if(t==='tronco'){var o=W.olhos;if(!o){o=W.olhos=document.createElement('span');o.className='olhos';o.innerHTML='<i></i><i></i>';o.style.setProperty('--c',W.casa[5]);camada.appendChild(o);
        if(W.casa[6]){var tw=W.teia=document.createElement('span');tw.className='teia';camada.appendChild(tw);tw.style.left=(W.casa[1]-30)+'px';tw.style.top=(W.casa[2]-34)+'px';tw.style.zIndex=W.casa[4]+2;}}
      o.style.left=(W.casa[1]-7)+'px';o.style.top=(W.casa[2]-3)+'px';o.style.zIndex=W.casa[4]+1;o.hidden=false;if(W.teia)W.teia.hidden=false;}
    if(t==='zen'){var z=W.zen;if(!z){z=W.zen=document.createElement('span');z.className='zen';camada.appendChild(z);}var k=W.m.k||1;
      z.style.left=Math.round(W.x-16*k)+'px';z.style.top=Math.round(W.y-34*k)+'px';z.style.transform='scale('+k+')';z.style.zIndex=Math.round(W.y);z.hidden=false;}}
  /* some devagar e aparece no lugar certo: entrar e sair da copa, sem atravessar o que está no caminho */
  function apareceEm(W,x,y){W.x=x;W.y=y;var e=W.el;e.style.opacity='0';setTimeout(function(){e.style.opacity='';},60);}
  function podePlanejar(){var t=Date.now();if(t<portalPlanningAt)return false;portalPlanningAt=t+120;return true;}   /* uma busca longa por vez: ao anoitecer, todos vão para a cama */
  function acorda(W,ficaNoChao){W.emCasa=0;W.indo=0;W.el.style.visibility='';W.st='para';W.tt=1+Math.random()*4;W.rota=[];W.chegou=0;
    if(W.casa&&(W.casa[3]==='arvore'||W.casa[3]==='pendurado')){W.el.style.webkitMaskImage='';W.el.style.maskImage='';W.mg=null;}
    if(W.olhos)W.olhos.hidden=true;if(W.teia)W.teia.hidden=true;if(W.zen)W.zen.hidden=true;
    if(!podeChao(W,W.x,W.y)){if(W.voa&&!ficaNoChao)W.st='sobe';else{var q=vaga(W,W.x,W.y,160);if(q)apareceEm(W,q[0],q[1]);}}folha(W);}
  function passo(W,dt){if(W.eu||W.partiuV3)return;
    if(W.lv){var nl=naLava(W.x,W.y-1);if(nl!==!!W.naLava){W.naLava=nl;folha(W);}}
    var s=W.s;if(W.segura)W.ft=0;else W.ft+=dt*(W.st==='anda'&&W.vel||W.st==='vai'&&W.vv||1);var nframes=0,frameDur;
    while(W.ft>=(frameDur=Math.max(1,s[3][W.f]||8)/60)&&nframes++<24){W.ft-=frameDur;W.f++;if(W.f>=s[2]){W.f=0;W.volta++;}}
    W.tt-=dt;W.cd=(W.cd||0)-dt;
    if(W.cena){passoCena(W,dt);return;}
    if(W.jardinando){passoGarden(W,dt);return;}
    W.chkP=(W.chkP||Math.random()*1.5)-dt;if(W.chkP<=0){W.chkP=1.5;if(soltaPreso(W))return;}
    if(W.some>0&&W.st!=='vai'){W.some=0;W.el.style.opacity='';}   /* mudou de ideia no meio do caminho */
    if(W.segue||W.vem||W.brinca||W.mergulha||W.pulo){if(!W.nada)W.banho=null;passoJunto(W,dt);return;}   /* com o treinador (Fase 4) */
    if(W.nada&&!W.m.n&&!W.banho)W.banho={t:5};   /* ficou na água depois de brincar ou atender o treinador: sai sozinho */
    if(W.banho&&passoBanho(W,dt))return;
    /* à noite cada um vai para a sua baia (ou toca/buraco) e dorme; de manhã sai */
    if(!W.viagem&&!W.casa&&!W.luta&&!W.m.npc){var nt0=CEU&&CEU.dormir&&(!V3ready||DESC||!V3.nightAway(W.m));   /* sem cama: dorme no habitat de origem, não no trajeto de volta */
      if(nt0&&!W.dormindo&&W.st!=='vai'&&!(W.voa&&W.alt>0)&&naArena(W.x,W.y)){saiDaArena(W);return;}
      if(nt0&&!W.dormindo&&W.st!=='vai'&&!(W.voa&&W.alt>0)){W.dormindo=1;W.st=W.m.z?'dorme':'para';W.tt=1e9;folha(W);}
      else if(!nt0&&W.dormindo){W.dormindo=0;W.st='para';W.tt=1+Math.random()*3;folha(W);}
      if(W.dormindo)return;}
    if(!W.viagem&&W.casa&&!W.luta){var nt=CEU&&CEU.dormir;
      if(W.est){   /* mapa de dormir: de dia ninguém; à noite chegam pela trilha e deitam na cama */
        if(nt){if(W.fora){if(!podePlanejar())return;W.fora=0;W.saindo=0;W.x=W.entrada[0];W.y=W.entrada[1];W.el.style.visibility='';vaiCasa(W);}
          else if(W.saindo){W.saindo=0;vaiCasa(W);}
          if(W.indo&&W.chegou){W.indo=0;emCasa(W);}
          if(W.emCasa)return;}
        else{if(W.fora)return;
          if(W.emCasa||W.indo){if(!podePlanejar())return;acorda(W,true);W.saindo=1;W.st='vai';W.chegou=0;W.vt=0;W.tx=W.entrada[0];W.ty=W.entrada[1];W.lado0=0;W.rota=rota(W,W.tx,W.ty)||[];folha(W);}
          if(W.saindo&&W.chegou){W.saindo=0;W.fora=1;W.el.style.visibility='hidden';return;}}}
      else{
        if(nt&&!W.emCasa&&!W.indo&&podePlanejar()){if(W.saiPor){var q=W.saiPor();if(q)W.casa=[W.m.r,q[1],q[2],'sai'];}vaiCasa(W);}
        else if(!nt&&(W.emCasa||W.indo))acorda(W);
        if(W.indo&&W.chegou){W.indo=0;emCasa(W);}
        if(W.emCasa)return;}}
    if(W.st==='fila'){if(W.tt<=0)proximo(W);return;}
    if(W.st==='vai'){if(W.chegou)return;
      if(W.some>0){W.some-=dt;if(W.some<=0){W.some=0;W.rota=[];apareceEm(W,W.tx,W.ty);W.chegou=1;W.d=W.lado0;folha(W);}return;}
      if(W.voa&&W.alt>0){var vx=W.tx-W.x,vy=W.ty-W.y,vd=Math.hypot(vx,vy);W.rota=[];   /* voando: vai pelo ar e pousa */
        if(vd>2){var va=Math.min(vd,46*dt);W.d=dirDe(vx,vy);W.x+=vx/vd*va;W.y+=vy/vd*va;}else W.alt=Math.max(0,W.alt-dt*40);return;}
      var pt=W.rota[0]||[W.tx,W.ty],ex=pt[0]-W.x,ey=pt[1]-W.y,ed=Math.hypot(ex,ey);
      if(ed<2){if(W.rota.length){W.rota.shift();return;}W.chegou=1;W.d=W.lado0;if(W.saiArena){W.saiArena=0;W.st='para';W.tt=1+Math.random()*2;}folha(W);return;}
      if(!W.rota.length&&ed>14&&!reto(W,W.x,W.y,W.tx,W.ty)){W.some=.4;W.el.style.opacity='0';return;}   /* o último passo é dentro da copa: some e aparece lá */
      var st=Math.min(ed,26*(W.vv||1)*dt);W.d=dirDe(ex,ey);W.x+=ex/ed*st;W.y+=ey/ed*st;W.vt=(W.vt||0)+dt;if(W.vt>120){W.some=.4;W.el.style.opacity='0';}return;}
    procura(W,dt);
    if(W.st==='fila'||W.st==='vai')return;   /* começou um encontro: quem estava parado no próprio destino caía em "chegou", largava o encontro e ficava com o balão preso (31/12) */
    if(W.st==='acao'){if(W.volta>=W.vezes){W.st='para';folha(W);W.tt=1+Math.random()*3;}return;}
    if(W.st==='dorme'){if(W.tt<=0){W.st='para';folha(W);W.tt=2+Math.random()*3;}return;}
    if(W.st==='para'&&W.tt<=0&&(W.tt>-.3&&BUSCAS||W.tt>-2.5&&esperaGrade(W)))return;
    if(W.st==='para'&&W.tt<=0&&!W.luta&&!W.treinando&&naArena(W.x,W.y)){saiDaArena(W);return;}
    if(W.st==='para'&&W.tt<=0&&!W.m.npc&&livreP(W,true)&&!W.saiArena&&!(CEU&&CEU.dormir)&&tapaTrilha(W.x,W.y,W.r)&&saiDaBoca(W))return;
    if(W.st==='para'){if(W.tt<=0){var r=Math.random(),m=W.m,mem=V3.state(m);
        if(W.banho&&W.nada){if(alvo(W,true)){W.st='anda';folha(W);W.tt=8;}else W.tt=1;return;}   /* no banho ele nada, não cochila */
        if(mem&&livreP(W)&&!m.npc&&!W.alt){
          if(V3ready&&!DESC&&V3.pilot(m)&&mem.area===ATUAL&&!(CEU&&CEU.dormir)){
            var viagem=V3.trip(m,false,hora(),CEU&&CEU.tipo);if(viagem&&iniciaViagemV3(W,viagem))return;
          }
          /* na hora do descanso cochila até recuperar a energia; já descansado, só de vez em quando (revisão de 31/12: as Natures calmas passavam o meio-dia inteiro dormindo) */
          if((mem.energy<24||mem.routine==='rest'&&r<(mem.energy<86?.45:hora()>=18?.2:.06))&&m.z){W.st='dorme';folha(W);W.tt=15+Math.random()*10;return;}
          if((W.humorCd||0)<Date.now()&&r<.30){
            var ico={tired:'sono',lonely:'duvida',uncomfortable:'suor',curious:'curioso',excited:'musica',frustrated:'raiva'}[mem.mood];if(mem.mood==='frustrated')ico=humorLuta(W)||ico;
            if(ico){W.humorCd=Date.now()+60000;fila(W,reacao(W,ico,0),6);return;}
          }
        }
        if(W.voa&&W.pousos&&r<.4){W.st='sobe';W.pousos=0;folha(W);return;}
        var esc=CEU&&CEU.dormir?1:0;   /* à noite (pelo relógio) dormem mais e por mais tempo */
        if(m.z&&r>(esc>.45?.4:1-je(W).z)){W.st='dorme';folha(W);W.tt=(esc>.45?25:9)+Math.random()*12;return;}
        if(m.x.length&&r>.6){W.ac=sorteia(m.x);W.st='acao';folha(W);W.vezes=W.ac[2]>6?1+(Math.random()<.4):2+Math.floor(Math.random()*2);return;}
        if(EU&&!W.voa&&!W.nada&&je(W).eu){var ex=EU.x-W.x,ey=EU.y-W.y,ed=Math.hypot(ex,ey),J=je(W);
          if(J.eu>0&&ed<200&&ed>40&&Math.random()<Math.min(.75,J.eu+(mem?mem.affinity*.002:0))){var tx=EU.x-ex/ed*30,ty=EU.y-ey/ed*30;if(pode(W,tx,ty)&&iniciarPasseio(W,tx,ty)){W.st='anda';folha(W);W.tt=6;return;}}
          if(J.eu<0&&ed>0&&ed<90){var fx=W.x-ex/ed*70,fy=W.y-ey/ed*70;if(pode(W,fx,fy)&&iniciarPasseio(W,fx,fy)){W.st='anda';folha(W);W.tt=6;return;}}}
        if(Math.random()<.4&&comecaBanho(W))return;
        if(W.lv&&LAVA.length&&Math.random()<(W.naLava?.35:.6)&&alvo(W,true)){W.st='anda';folha(W);W.tt=10;return;}
        if(passeioContextual(W)){W.st='anda';folha(W);W.tt=6+Math.random()*6;}else W.tt=2;}return;}
    if(W.st==='sobe'){W.alt=Math.min(46,W.alt+dt*30);if(W.alt>=46){W.st='voo';folha(W);W.tt=6+Math.random()*10;alvo(W);}return;}
    if(W.st==='desce'){if(!podeChao(W,W.x,W.y)&&W.alt<12){W.st='voo';W.alt=46;W.tt=0;return;}W.alt=Math.max(0,W.alt-dt*30);if(W.alt<=0){W.st='para';folha(W);W.tt=3+Math.random()*5;W.pousos=1;}return;}
    if(W.st==='anda'&&W.pausa>0){W.pausa-=dt;W.f=0;W.ft=0;return;}
    var dx=W.tx-W.x,dy=W.ty-W.y,dd=Math.hypot(dx,dy),v=W.st==='anda'?(W.nada?W.nd?30:W.sfOn?25:18:24)*je(W).v*(VENTOA||1):46;
    if(!Number.isFinite(dd)){
      if(W.viagem)V3.defer(W.m,12000);
      W.viagem=null;W.trilha=[];
      if(Number.isFinite(W.x)&&Number.isFinite(W.y)&&W.voa&&W.alt>0){W.tx=W.x;W.ty=W.y;W.st='voo';W.tt=0;folha(W);return;}
      if(!Number.isFinite(W.x)||!Number.isFinite(W.y)){
        W.alt=0;var seguro=lugar(W,true);if(!seguro)return;W.x=seguro[0];W.y=seguro[1];
      }
      W.st='para';W.tt=2;folha(W);return;
    }
    if(dd<(W.st==='anda' ? .01 : 2)){
      if(W.st==='anda'&&W.trilha&&W.trilha.length){
        var prox=W.trilha.shift();W.tx=prox[0];W.ty=prox[1];return;
      }
      if(W.st==='anda'&&W.viagem){completaViagemV3(W);return;}
      if(W.st==='voo'){if(W.tt<=0){W.alt=46;var p=null;for(var q=0;q<40&&!p;q++){var c=sorteia(terra),x=c[0]*T+T/2,y=c[1]*T+T-3;if(livre(W,x,y)&&!perto(W,x,y))p=[x,y];}
          if(p){W.tx=p[0];W.ty=p[1];W.st='plana';}else alvo(W);}else alvo(W);}
      else if(W.st==='plana'){W.st='desce';}
      else{W.st='para';folha(W);W.tt=(1.5+Math.random()*4)*je(W).p;}
      return;}
    var avanco=Math.min(dd,v*dt),nx=W.x+dx/dd*avanco,ny=W.y+dy/dd*avanco;
    if(W.st==='anda'&&!reto(W,W.x,W.y,nx,ny)){if(W.viagem)V3.defer(W.m,12000);W.viagem=null;if(!alvo(W)){W.st='para';folha(W);W.tt=1.5;}return;}
    if(W.st==='anda'){
      var obst=bloqueador(W,nx,ny,1),andando=obst&&(obst.st==='anda'||obst.st==='vai'&&!obst.chegou);
      if(obst&&!andando&&Math.hypot(nx-obst.x,ny-obst.y)>(W.r+obst.r)*1.15*je(W).d*.8)obst=null;   /* parado: a rota já passa em volta dele, raspar de leve não é trombada */
      if(obst){
        var final=W.trilha&&W.trilha.length?W.trilha[W.trilha.length-1]:[W.tx,W.ty];
        /* o outro também está andando: espera um instante, parado no lugar, para ele passar; se ele já parou para dar passagem, contorna */
        if(andando&&!(obst.pausa>0)&&(W.pausas|0)<4){W.pausas=(W.pausas|0)+1;W.pausa=.35+Math.random()*.4;W.f=0;W.ft=0;return;}
        if((W.desviou|0)<3){
          if(W.viagem){var detour=busca(W,final[0],final[1],{obst:parados(W).concat([{x:obst.x,y:obst.y,r:Math.min((W.r+obst.r)*1.15*je(W).d+3,Math.hypot(obst.x-W.x,obst.y-W.y)-.5)}])});
            if(detour.length){var first=detour.shift();W.tx=first[0];W.ty=first[1];W.trilha=detour;W.desviou=(W.desviou|0)+1;return;}}
          else if(iniciarPasseio(W,final[0],final[1],obst))return;
        }
        if(W.viagem)V3.defer(W.m,8000+Math.random()*6000);
        W.viagem=null;W.st='para';folha(W);W.tt=.6+Math.random()*1.4;return;
      }
    }
    W.d=dirDe(dx,dy);W.x=nx;W.y=ny;
    if(W.st==='anda'&&W.tt<=0&&W.voa&&!W.viagem){W.st='sobe';folha(W);}
  }
  /* Dia e noite pelo relógio do aparelho e clima da reserva, sorteado a cada hora.
     Para testar: ?hora=22 (0 a 24) e ?clima=chuva, tempestade, neve, granizo, areia, neblina, sol, nuvens, brasas ou limpo. */
  var QS=new URLSearchParams(location.search),CEU=null;
  /* clima de cada área: m é o tempo ruim da área; nb tem neblina de manhã, sol tem dia de sol aberto, gr tem granizo; brasas no Vulcão é sempre */
  /* tempo bom (Bruno, 29/12): sol com sombra de nuvens é o padrão, em 8 de cada 10 horas sem tempo ruim; no Pântano, Vale, Montanha e Neve, só as nuvens */
  var CLIMA={centro:{m:'chuva',nb:1,bom:'sol'},floresta:{m:'chuva',nb:1,bom:'sol'},campo:{m:'chuva',bom:'sol'},jardim:{m:'chuva',bom:'sol'},dojo:{m:'chuva',bom:'sol'},usina:{m:'tempestade',bom:'sol'},
    escura:{m:'chuva',nb:1,bom:'nuvens'},lago:{m:'chuva',nb:1,bom:'sol'},vale:{m:'areia',bom:'nuvens'},neve:{m:'neve',gr:1,bom:'nuvens'},montanha:{m:'areia',nb:1,bom:'nuvens'},vulcao:{m:'brasas',sempre:1}};
  /* cor multiplicada sobre o mapa ao longo do dia: [hora, r, g, b] */
  var CORES_DIA=[[0,62,76,140],[4.5,62,76,140],[6,190,150,170],[7.5,255,255,255],[16.5,255,255,255],[18,255,188,140],[19.3,120,112,168],[20.5,62,76,140],[24,62,76,140]];
  function hora(){var h=QS.get('hora'),r=QS.get('rapido');if(r!==null&&h&&!isNaN(+h))return (+h+performance.now()/6e4)%24;   /* ?rapido: uma hora por minuto, para testar */
    if(h!==null&&h!==''&&!isNaN(+h))return (+h)%24;var d=new Date();return d.getHours()+d.getMinutes()/60;}
  /* prévia (Bruno, 31/12): as luzes e os brilhos de um mapa num desenho só, para a tela misturar as cores uma vez em vez de uma por luz. ?luzes=1 liga. */
  var JUNTA_LUZ=QS.get('luzes')==='1';
  function juntaLuzes(els,tipo){var cv=document.createElement('canvas');cv.width=D.w;cv.height=D.h;cv.className=tipo+' junta';var g=cv.getContext('2d');
    els.forEach(function(el){var x=parseFloat(el.style.left)||0,y=parseFloat(el.style.top)||0,w=parseFloat(el.style.width)||0,h=parseFloat(el.style.height)||0;if(!w||!h)return;
      g.save();g.beginPath();
      if(tipo==='luz'){g.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);g.clip();var R=Math.hypot(w/2,h/2),gr=g.createRadialGradient(x+w/2,y+h/2,0,x+w/2,y+h/2,R);
        gr.addColorStop(0,'rgba(255,196,110,.55)');gr.addColorStop(.45,'rgba(255,150,60,.18)');gr.addColorStop(.7,'rgba(255,120,40,0)');gr.addColorStop(1,'rgba(255,120,40,0)');g.fillStyle=gr;g.fillRect(x,y,w,h);}
      else{if(g.roundRect)g.roundRect(x,y,w,h,6);else g.rect(x,y,w,h);g.clip();g.translate(x+w/2,y+h/2);g.scale(w/2*Math.SQRT2,h/2*Math.SQRT2);var gb=g.createRadialGradient(0,0,0,0,0,1);
        gb.addColorStop(0,'rgba(255,170,60,.45)');gb.addColorStop(.7,'rgba(255,90,20,0)');gb.addColorStop(1,'rgba(255,90,20,0)');g.fillStyle=gb;g.fillRect(-1,-1,2,2);}
      g.restore();el.remove();});
    camada.appendChild(cv);return cv;}
  function corDia(h){for(var i=1;i<CORES_DIA.length;i++){var a=CORES_DIA[i-1],b=CORES_DIA[i];if(h<=b[0]){var t=(h-a[0])/(b[0]-a[0]);return [0,1,2].map(function(k){return a[k+1]+(b[k+1]-a[k+1])*t;});}}return [255,255,255];}
  function climaDe(nome){if(FORCA&&FORCA.ser===sceneSerial&&nome===ATUAL)return FORCA.t;var t=climaBase(nome);return t==='neblina'&&LIMPO[nome]===Math.floor(Date.now()/36e5)?CLIMA[nome].bom||null:t;}
  function climaBase(nome){var q=QS.get('clima'),c=CLIMA[nome];if(!c)return null;
    if(c.sempre)return c.m;
    /* ?clima= liga o clima, mas cada área só tem o seu (chuva não cai na lava); chuva e tempestade valem nas áreas verdes */
    if(q){if(q==='limpo')return null;if(q===c.m||q==='neblina'&&c.nb||q==='granizo'&&c.gr||q==='nuvens'&&c.bom)return q;if(q==='sol'&&c.bom)return c.bom;
      if((q==='chuva'||q==='tempestade')&&(c.m==='chuva'||c.m==='tempestade'))return q;return c.m;}
    /* o tempo é um só para a reserva inteira: sorteado a cada hora; quando fecha, cada área mostra o seu (chuva, tempestade na Usina, neve ou granizo, areia);
       de manhã cedo pode ter neblina perto da água e da mata, e de dia, sol aberto com sombra de nuvens */
    return climaSorteado(c,Math.floor(Date.now()/36e5),hora());}
  /* H: hora desde 1970; h: hora do dia. O quadro do Posto lê o dia inteiro por aqui, e o mapa a hora de agora */
  function climaSorteado(c,H,h){if(c.sempre)return c.m;
    var s=(H*48271+11)%2147483647;s=(s*16807)%2147483647;s=(s*16807)%2147483647;var r=s/2147483647;
    if(r<.3)return c.gr&&r<.08?'granizo':c.m;
    if(c.nb&&h>=5&&h<10&&r<.52)return 'neblina';
    s=(s*16807)%2147483647;return s/2147483647<.8?c.bom||null:null;}
  /* ondinhas na água dos lagos e rios (Effects do PMD, 29/12); com chuva aparecem mais. Na Neve a água é gelo */
  var ONDA=null;
  /* AGUA_VIVA_V1_START ---------- água em movimento (Bruno, 31/12: "essa água muito estática... não tem umas ondas") ----------
     Só peças prontas (tools/agua_viva.py): o tile de onda que já está no chão e as cores da animação original do Water Maze, 1 passo a cada 8/60 s.
     O tile anda devagar para o lado, com um leve balanço de linha em linha, e as cores correm pela água em marolas. Margem, plantas e sombras ficam como estão.
     É um canvas só, do tamanho da vista, refeito 7,5 vezes por segundo; em celular fraco, metade disso, e no segundo nível de leveza a água para. */
  var VIVA=null,MAROLA=new Int8Array(256);for(var mr=0;mr<256;mr++)MAROLA[mr]=Math.round(13*Math.sin(mr*Math.PI/128));   /* a frente da marola não é reta */
  function poeAgua(){VIVA=null;var q=C.viva;if(!q||calmo||QS.get('agua')==='parada')return;var ser=sceneSerial,im=new Image();
    /* o mapa da água é lido em faixas de 40 linhas, uma por vez, para não engasgar a entrada no Lago; até lá vale a água do próprio chão */
    im.onload=function(){var w=im.naturalWidth,h=im.naturalHeight,R=[],I=new Int32Array(h+1),y0=0,FX=40,c=document.createElement('canvas'),g;c.width=w;c.height=FX;g=c.getContext('2d',{willReadFrequently:true});
      (function faixa(){if(ser!==sceneSerial)return;
        if(y0<h){var a=Math.min(FX,h-y0),d,x,y,i,k,v;g.clearRect(0,0,w,FX);g.drawImage(im,0,y0,w,a,0,0,w,a);try{d=g.getImageData(0,0,w,a).data;}catch(e){return;}
          /* cada linha do mapa vira uma lista de trechos de água (início, fim, tipo) */
          for(y=0;y<a;y++){I[y0+y]=R.length;for(x=0;x<w;){k=(y*w+x)*4;v=d[k];for(i=x+1,k+=4;i<w&&d[k]===v;k+=4)i++;v=(v+30)/60|0;if(v)R.push(x,i,v);x=i;}}
          y0+=a;setTimeout(faixa,16);return;}
        I[h]=R.length;
        /* o tile já vem repetido e os passos das cores, em tabela */
        var TL=q.t.map(function(s){var r=new Uint8Array(24*(w+24)),L=w+24,x,y;for(y=0;y<24;y++){for(x=0;x<24;x++)r[y*L+x]=+s[y*24+x];for(x=24;x<L;x*=2)r.copyWithin(y*L+x,y*L,y*L+Math.min(x,L-x));}return r;}),
          QT=[q.p[0].length,q.p[1].length].map(function(k){var r=new Uint8Array(w+2048);for(var v=0;v<r.length;v++)r[v]=((v>>4)%k)*8;return r;}),
          /* cores[tipo][passo*8+índice]: funda, rasa e as duas na sombra da margem */
          P=[0,1,2,3].map(function(t){var p=q.p[t&1],o=new Uint32Array(p.length*8),f=t>1?.7774:1;p.forEach(function(l,n){for(var k=0;k*6<l.length;k++){var v=parseInt(l.substr(k*6,6),16);o[n*8+k]=(255<<24|Math.round((v&255)*f)<<16|Math.round((v>>8&255)*f)<<8|Math.round((v>>16)*f))>>>0;}});return o;}),
          cv=document.createElement('canvas');cv.className='agua-viva';cv.setAttribute('aria-hidden','true');camada.insertBefore(cv,camada.firstChild);
        VIVA={cv:cv,g:cv.getContext('2d'),R:new Int32Array(R),I:I,w:w,h:h,T:TL,P:P,Q:QT,n:-1,x:0,y:0,l:0,a:0,im:null,b:null,cam:camada};})();};
    im.src=u+'img/reserva/cena/'+q.m;}
  function passoAgua(t){var V=VIVA;if(!V||V.cam!==camada)return;if(LEVE>1){if(V.l){V.cv.style.display='none';V.l=0;}return;}
    var n=Math.floor(t/133.34);if(LEVE)n&=~1;
    /* a vista andou além da folga, ou chegou o próximo passo */
    var x0=Math.max(0,Math.floor(vx0)),y0=Math.max(0,Math.floor(vy0)),x1=Math.min(V.w,Math.ceil(vx0+vw)),y1=Math.min(V.h,Math.ceil(vy0+vh)),dentro=V.l&&x0>=V.x&&y0>=V.y&&x1<=V.x+V.l&&y1<=V.y+V.a;if(n===V.n&&dentro||x1<=x0||y1<=y0)return;V.n=n;
    var f=folga(40)>40?96:40,X=Math.max(0,x0-f),Y=Math.max(0,y0-f),L=Math.min(V.w,x1+f)-X,A=Math.min(V.h,y1+f)-Y;
    if(L!==V.l||A!==V.a){V.l=L;V.a=A;V.cv.width=L;V.cv.height=A;V.im=V.g.createImageData(L,A);V.b=new Uint32Array(V.im.data.buffer);V.cv.style.display='';}
    else if(X!==V.x||Y!==V.y)V.b.fill(0);
    if(X!==V.x||Y!==V.y||!V.cv.style.transform){V.x=X;V.y=Y;V.cv.style.transform='translate('+X+'px,'+Y+'px)';}
    var b=V.b,R=V.R,W=V.w+24,anda=n*.5,F=X+L;
    for(var y=0;y<A;y++){var my=Y+y,ln=my%24*W,
        sf=((X-Math.floor(anda+1.6*Math.sin(my*.13+n*.21)))%24+240000)%24,sr=((X+Math.floor(anda*.6+1.3*Math.sin(my*.17-n*.16)))%24+240000)%24,
        /* a marola: cada faixa inclinada está num passo diferente das cores, com a frente ondulada (960 = 16 px vezes 15 e 20 passos) */
        ond=Math.floor(n*6+X+my*1.6+14*Math.sin(my*.041+n*.03)+4096)%960+960-X,vira=my*3+n*2;
      for(var r=V.I[my],fr=V.I[my+1];r<fr;r+=3){var x=R[r],e=R[r+1],c=R[r+2];if(e<=X)continue;if(x>=F)break;if(x<X)x=X;if(e>F)e=F;
        var f1=c&1,T1=V.T[f1?0:1],P=V.P[c-1],Q=V.Q[f1?0:1],d=ln-X+(f1?sf:sr),o=y*L-X;
        for(;x<e;x++)b[o+x]=P[Q[ond+x+MAROLA[vira+x&255]+MAROLA[x*2-my&255]]+T1[d+x]];}}
    V.g.putImageData(V.im,0,0);}
  /* AGUA_VIVA_V1_END */
  function ondas(nome){clearInterval(ONDA);if(calmo||nome==='neve')return;var cena=C,L=agua.filter(function(c){var r=C.andar[c[1]];return r[c[0]+1]==='~'&&(C.andar[c[1]+1]||'')[c[0]]==='~';});if(!L.length)return;
    ONDA=setInterval(function(){if(C!==cena){clearInterval(ONDA);return;}if(document.hidden)return;
      var k=CEU&&(CEU.tipo==='chuva'||CEU.tipo==='tempestade')?3:1,V=L.filter(function(c){var x=c[0]*T,y=c[1]*T;return x>vx0-32&&x<vx0+vw&&y>vy0-32&&y<vy0+vh;});if(!V.length)return;if(LEVE)k=1;
      for(var j=0;j<k;j++){var c=sorteia(V);if(coberto(c[0]*T+16,c[1]*T+12))continue;var o=document.createElement('i');o.className='ondinha';o.style.left=Math.round(c[0]*T+Math.random()*(2*T-24))+'px';o.style.top=Math.round(c[1]*T+Math.random()*(2*T-10))+'px';
        o.style.backgroundImage='url('+u+'img/reserva/fx/agua.png?v=1)';camada.appendChild(o);setTimeout(o.remove.bind(o),900);}},420);}
  function ceu(nome){
    var tipo=climaDe(nome),noite=document.createElement('div'),luzes=[],cv=null,g=null,ps=[],pingos=[],flash=0,prox=4+Math.random()*6;
    noite.className='noite';camada.appendChild(noite);
    /* luz das tochas, fogueiras e máquinas acesas à noite */
    C.objs.forEach(function(o){var t=D.tam[o[0]];if(t[2]>1&&/tocha|fogo|lava|maquina/.test(o[0])){var l=document.createElement('i');l.className='luz';var r=Math.max(40,t[0]*2.2);l.style.cssText='left:'+(o[1]+t[0]/2-r/2)+'px;top:'+(o[2]+t[1]*.55-r/2)+'px;width:'+r+'px;height:'+r+'px';camada.appendChild(l);luzes.push(l);}});
    (C.luz||[]).forEach(function(q){var l=document.createElement('i');l.className='luz';l.style.cssText='left:'+(q[0]-q[2])+'px;top:'+(q[1]-q[2])+'px;width:'+q[2]*2+'px;height:'+q[2]*2+'px';camada.appendChild(l);luzes.push(l);});   /* lampiões do estábulo */
    C.lava.forEach(function(v){var l=document.createElement('i');l.className='luz';l.style.cssText='left:'+(v[0]-16)+'px;top:'+(v[1]-16)+'px;width:'+(v[2]+32)+'px;height:'+(v[3]+32)+'px';camada.appendChild(l);luzes.push(l);});
    if(JUNTA_LUZ&&luzes.length){var cvL=juntaLuzes(luzes,'luz');luzes.length=0;luzes.push(cvL);}
    function pinta(){var c=corDia(hora());if(tipo==='chuva'||tipo==='tempestade'||tipo==='granizo')c=c.map(function(v,k){return v*[.68,.72,.82][k];});else if(tipo==='areia')c=c.map(function(v,k){return v*[1,.86,.66][k];});else if(tipo==='neve')c=c.map(function(v,k){return v*[.8,.84,.94][k];});else if(tipo==='neblina')c=c.map(function(v,k){return v*[.9,.92,.95][k];});
      var esc=1-(c[0]+c[1]+c[2])/765,claro=esc<.012;noite.style.display=claro?'none':'';if(!claro)noite.style.backgroundColor=LEVE>1?'rgba('+c.map(function(v){return Math.round(v*.3);}).join(',')+','+(esc*.82).toFixed(2)+')':'rgb('+c.map(Math.round).join(',')+')';var hh=hora();CEU&&(CEU.dormir=hh>=20.5||hh<5.5);   /* hora de dormir pelo relógio (Bruno, 29/12: às 18h com chuva já dormiam) */luzes.forEach(function(l){l.style.opacity=Math.min(1,Math.max(0,(esc-.18)*2.2)).toFixed(2);});if(cv)cv.style.opacity=(1-esc*.55).toFixed(2);CEU&&(CEU.escuro=esc);noiteVolta();}
    pinta();
    CEU={escuro:0,tipo:tipo,t:0,pinta:pinta,passo:function(dt){this.t+=dt;if(this.t>(QS.get('rapido')!==null?2:30)){this.t=0;pinta();}if(g){anima(dt);furaClima(g);}}};pinta();
    if(!tipo||calmo||postoActive&&tipo==='chuva')return;
    /* o clima é feito só com as peças do PMD que o Bruno subiu (29/12): gota e respingo, neve, granizo, areia, brasas, neblina, sol e sombra de nuvens */
    cv=document.createElement('canvas');cv.className='clima';var KC=tipo==='chuva'||tipo==='tempestade'?1:2,espera=0,chave='',solc=null,CX=-1,CY=-1;cv.width=cv.height=1;camada.appendChild(cv);g=cv.getContext('2d');pinta();
    if(tipo==='sol'){solc=document.createElement('canvas');solc.className='clima';solc.width=240;solc.height=112;camada.appendChild(solc);}
    var W_=D.w,H_=D.h,FX={},t=0;
    function fx(n){if(!FX[n]){FX[n]=new Image();FX[n].src=u+'img/reserva/fx/'+n+'.png?v=1';}return FX[n];}
    function pronta(im){return im.complete&&im.naturalWidth;}
    /* a tela do clima cobre só a vista, com folga, e acompanha a câmera de 16 em 16 px; as contas continuam nas coordenadas do mapa */
    function enquadra(){var mg=folga(24)+16,cw=Math.min(W_,Math.ceil((vw+2*mg+16)/2)*2),ch=Math.min(H_,Math.ceil((vh+2*mg+16)/2)*2),X=Math.min(Math.max(0,Math.floor((vx0-mg)/16)*16),W_-cw),Y=Math.min(Math.max(0,Math.floor((vy0-mg)/16)*16),H_-ch),a=Math.ceil(cw/KC),b=Math.ceil(ch/KC);
      if(cv.width!==a||cv.height!==b){cv.width=a;cv.height=b;cv.style.width=a*KC+'px';cv.style.height=b*KC+'px';}else{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,a,b);}
      g.imageSmoothingEnabled=false;g.setTransform(1/KC,0,0,1/KC,-X/KC,-Y/KC);if(X!==CX||Y!==CY){CX=X;CY=Y;cv.style.transform='translate('+X+'px,'+Y+'px)';}}
    /* ladrilha um quadro (sx,sy,w,h) da folha pela área toda, com deslocamento e escala */
    function ladrilha(im,sx,sy,w,h,ox,oy,k){var W2=w*k,H2=h*k;ox=((ox%W2)+W2)%W2;oy=((oy%H2)+H2)%H2;
      var mg=folga(24),ex=vx0-mg,ey=vy0-mg,fx_=Math.min(W_,vx0+vw+mg),fy_=Math.min(H_,vy0+vh+mg);
      for(var y=-oy;y<fy_;y+=H2)if(y+H2>ey)for(var x=-ox;x<fx_;x+=W2)if(x+W2>ex)g.drawImage(im,sx,sy,w,h,KC===2?Math.round(x/2)*2:x|0,KC===2?Math.round(y/2)*2:y|0,W2,H2);}
    var n=tipo==='tempestade'?260:tipo==='chuva'?190:0;
    for(var i=0;i<n;i++)ps.push(novo(true));
    /* a chuva é um padrão que se repete a cada tela: para onde quer que a vista vá, já está chovendo ali */
    function novo(ini){var L=130+Math.random()*230,sy=vh||H_,y=Math.random()*sy;return {x:Math.random()*((vw||W_)+80),y:y-(ini?Math.random()*L:L),v:260+Math.random()*120,ch:y};}
    var sx,sy,ax,ay,bx,by;function areaChuva(){var mg=folga(24);sx=(vw||W_)+80;sy=(vh||H_)+40;ax=Math.max(0,vx0)-mg-12;ay=Math.max(0,vy0)-mg-16;bx=Math.min(W_,vx0+vw+mg);by=Math.min(H_,vy0+vh+mg);}   /* a conta da vista é uma só por quadro, não uma por gota */
    function repete(q,x,y){var X,Y;
      x=ax+(((x-ax)%sx)+sx)%sx;y=ay+(((y-ay)%sy)+sy)%sy;for(X=x;X<bx;X+=sx)for(Y=y;Y<by;Y+=sy)g.drawImage(im_,12*q,0,12,16,X|0,Y|0,12,16);}
    var im_=null;
    /* cada clima só se repinta quando o quadro ou o deslocamento muda de verdade */
    function muda(k){k+='|'+Math.round(vx0/16)+'|'+Math.round(vy0/16)+'|'+Math.round(vw)+'|'+Math.round(vh)+'|'+folga(24);if(k===chave)return false;chave=k;enquadra();return true;}
    function anima(dt){t+=dt;espera+=dt;if(espera<(LEVE?.09:0))return;var dd=espera;espera=0;dt=dd;var i,p,im;if(postoActive&&tipo==='tempestade'){enquadra();prox-=dt;if(prox<=0){flash=.55;prox=6+Math.random()*9;}if(flash>0){g.fillStyle='rgba(235,240,255,'+flash.toFixed(2)+')';g.fillRect(0,0,W_,H_);flash-=dt*1.8;}return;}
      if(tipo==='neve'){im=fx('neve');if(pronta(im)&&muda(Math.floor(t*8)+''))ladrilha(im,64*(Math.floor(t*8)%16),0,64,32,Math.sin(t*.3)*20,-t*16,2);return;}
      if(tipo==='granizo'){im=fx('granizo-tela');if(pronta(im)&&muda(Math.floor(t*30)+''))ladrilha(im,240*(Math.floor(t*30)%65),0,240,160,0,0,2);return;}
      if(tipo==='brasas'){im=fx('brasas');if(pronta(im)&&muda(Math.floor(t*8)+''))ladrilha(im,488*(Math.floor(t*8)%14),0,488,328,0,t*6,2);return;}
      if(tipo==='areia'){im=fx('areia');if(pronta(im)&&muda(Math.floor(t*(LEVE?10:20))+'')){g.globalAlpha=.3;ladrilha(im,0,0,120,32,-t*160,Math.sin(t*.7)*8,2);g.globalAlpha=.22;ladrilha(im,120,0,120,32,-t*260,t*10,2);g.globalAlpha=1;}return;}
      if(tipo==='neblina'){im=fx('neblina');if(pronta(im)&&muda(Math.floor(t*8)+'')){g.globalAlpha=.55;ladrilha(im,0,0,336,120,-t*9,0,3);g.globalAlpha=.35;ladrilha(im,0,0,336,120,-t*16+150,90,2);g.globalAlpha=1;}return;}
      if(tipo==='sol'||tipo==='nuvens'){im=fx('nuvens');var an=Math.min(.62,.13+.55*(CEU?CEU.escuro:0));if(pronta(im)&&muda(Math.floor(t*6)+','+an.toFixed(2))){g.globalAlpha=an;ladrilha(im,0,0,720,400,-t*12,-t*5,2);g.globalAlpha=1;}
        if(solc){var luzS=!CEU||CEU.escuro<.3,k=luzS?Math.floor(t*6)%26:-1;im=fx('sol');if(pronta(im)&&solc.k!==k){solc.k=k;var gs=solc.getContext('2d');gs.clearRect(0,0,240,112);if(k>=0){gs.globalAlpha=.5;gs.drawImage(im,240*(k<13?k:25-k),0,240,112,0,0,240,112);gs.globalAlpha=1;}}}return;}
      /* chuva: a gota do PMD cai inclinada até o chão e vira respingo (4 quadros) */
      im=im_=fx('chuva');if(!pronta(im))return;enquadra();areaChuva();
      for(i=0;i<ps.length;i++){p=ps[i];p.y+=p.v*dt;p.x+=p.v*.3*dt;if(p.y>=p.ch){if(pingos.length<90)pingos.push({x:p.x,y:p.y,t:0});ps[i]=novo();continue;}repete(0,p.x-6,p.y-16);}
      for(i=pingos.length-1;i>=0;i--){p=pingos[i];p.t+=dt;var q=1+Math.floor(p.t/.07);if(q>4){pingos.splice(i,1);continue;}repete(q,p.x-6,p.y-14);}
      if(tipo==='tempestade'){prox-=dt;if(prox<=0){flash=.55;prox=6+Math.random()*9;}if(flash>0){g.fillStyle='rgba(235,240,255,'+flash.toFixed(2)+')';g.fillRect(0,0,W_,H_);flash-=dt*1.8;}}}
  }
  var NOMES={centro:'Posto',floresta:'Floresta',campo:'Campo',neve:'Neve',jardim:'Jardim',dojo:'Dojo',usina:'Usina',montanha:'Montanha',escura:'Pântano',lago:'Lago',vale:'Vale dos Dragões',vulcao:'Vulcão',celeiro:'Celeiro',ninhos:'Ninhos',tocas:'Tocas',caverna:'Caverna',beira:'Beira do Lago'};
  /* ---------- cenário numa tela só (mapas novos, 31/12) ----------
     Árvores, casas, pedras e fogos são desenhados num canvas único, em ordem de profundidade, só na parte à vista e só quando um quadro muda.
     Quem anda continua sendo um elemento; quando passa por trás de algo, um recortezinho do cenário (frente) entra por cima dele, no lugar exato. */
  var CEN=null,LEVE=0,CELC=96;
  function montaCenario(){
    var cv=document.createElement('canvas');cv.className='cenario';cv.width=cv.height=1;camada.appendChild(cv);   /* o tamanho vem no primeiro desenho: só a parte à vista, com folga */
    var ims=(C.fl||[]).map(function(f){var im=new Image();im.decoding='async';im.onload=function(){if(CEN&&CEN.cv===cv)CEN.suja=1;};im.src=u+'img/reserva/cena/'+f[0];return im;});
    var eu={cv:cv,g:cv.getContext('2d'),objs:[],cel:new Map(),ims:ims,suja:1,ver:0,ped:null,ox:0,oy:0,mc:0,vx:-1e9,vy:-1e9,vw:0,vh:0,m:0,prox:0};
    C.objs.forEach(function(o,i){var t=D.tam[o[0]],p=C.sp[o[0]];if(!t||!p)return;var b={im:ims[p[0]],sx:p[1],sy:p[2],w:t[0],h:t[1],n:calmo?1:t[2]||1,ms:t[3]||0,fase:Math.random()*4000,f:0,x:o[1],y:o[2],z:o[3]|0,i:i,oculto:0,nome:o[0],prof:C.profundidade&&C.profundidade[o[0]]};eu.objs.push(b);
      for(var cx=Math.floor(b.x/CELC);cx<=Math.floor((b.x+b.w-1)/CELC);cx++)for(var cy=Math.floor(b.y/CELC);cy<=Math.floor((b.y+b.h-1)/CELC);cy++){var k=cy*1000+cx,l=eu.cel.get(k);if(!l)eu.cel.set(k,l=[]);l.push(b);}});
    CEN=eu;return eu;}
  function pintaCenario(t){if(postoActive)return;var E=CEN;if(!E||E.cv.parentNode!==camada)return;
    var m=folga(64),x0=Math.max(0,Math.floor(vx0-m)),y0=Math.max(0,Math.floor(vy0-m)),x1=Math.min(D.w,Math.ceil(vx0+vw+m)),y1=Math.min(D.h,Math.ceil(vy0+vh+m)),andou=m>E.m||Math.abs(vx0-E.vx)>E.m*.5||Math.abs(vy0-E.vy)>E.m*.5||vw!==E.vw||vh!==E.vh,i,o;
    if(!andou&&!E.suja&&t<E.prox)return;
    var sujo=E.suja||andou||m<E.mc&&t>=E.prox,mud=[],area=0;   /* parou de rolar: volta para a tela menor */
    if(!sujo){x0=E.R[0];y0=E.R[1];x1=E.R[2];y1=E.R[3];}   /* o que já está desenhado */
    if(t>=E.prox){E.prox=t+(LEVE>1?420:LEVE?240:120);
      for(i=0;i<E.objs.length;i++){o=E.objs[i];if(o.n<2)continue;var f=Math.floor((t+o.fase)/o.ms)%o.n;if(f!==o.f){o.f=f;if(!sujo&&o.x<x1&&o.x+o.w>x0&&o.y<y1&&o.y+o.h>y0)mud.push(o);}}}
    if(!sujo&&!mud.length)return;
    E.ver++;E.ped=null;var g=E.g;
    /* quando só alguns bichinhos do cenário trocam de quadro (fogo, flor, bandeira), limpa e refaz apenas o retângulo deles, com tudo que passa por ali, na mesma ordem */
    if(!sujo){var P=[],q,k;for(i=0;i<mud.length;i++){o=mud[i];q=[Math.max(x0,o.x),Math.max(y0,o.y),Math.min(x1,o.x+o.w),Math.min(y1,o.y+o.h)];
        for(k=0;k<P.length;k++){var r=P[k];if(q[0]<r[2]&&q[2]>r[0]&&q[1]<r[3]&&q[3]>r[1]){q=[Math.min(q[0],r[0]),Math.min(q[1],r[1]),Math.max(q[2],r[2]),Math.max(q[3],r[3])];P.splice(k,1);k=-1;}}
        P.push(q);}
      P.forEach(function(r){area+=(r[2]-r[0])*(r[3]-r[1]);});
      if(P.length<=40&&area<(x1-x0)*(y1-y0)*.6){for(k=0;k<P.length;k++){q=P[k];g.save();g.beginPath();g.rect(q[0],q[1],q[2]-q[0],q[3]-q[1]);g.clip();g.clearRect(q[0],q[1],q[2]-q[0],q[3]-q[1]);
          for(i=0;i<E.objs.length;i++){o=E.objs[i];if(o.oculto||o.x>=q[2]||o.x+o.w<=q[0]||o.y>=q[3]||o.y+o.h<=q[1]||!o.im.naturalWidth)continue;g.drawImage(o.im,o.sx+o.f*o.w,o.sy,o.w,o.h,o.x,o.y,o.w,o.h);}g.restore();}
        E.ped=P;return;}
      x0=Math.max(0,Math.floor(vx0-m));y0=Math.max(0,Math.floor(vy0-m));x1=Math.min(D.w,Math.ceil(vx0+vw+m));y1=Math.min(D.h,Math.ceil(vy0+vh+m));}
    E.suja=0;E.vx=vx0;E.vy=vy0;E.vw=vw;E.vh=vh;E.m=m;E.R=[x0,y0,x1,y1];
    var cw=Math.min(D.w,Math.ceil(vw+2*m)+2),ch=Math.min(D.h,Math.ceil(vh+2*m)+2),cv=E.cv,ox=Math.min(x0,D.w-cw),oy=Math.min(y0,D.h-ch);E.mc=m;
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;}else{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cw,ch);}
    g.imageSmoothingEnabled=false;g.setTransform(1,0,0,1,-ox,-oy);if(ox!==E.ox||oy!==E.oy){E.ox=ox;E.oy=oy;cv.style.transform='translate('+ox+'px,'+oy+'px)';}
    for(i=0;i<E.objs.length;i++){o=E.objs[i];if(o.oculto||o.x>=x1||o.x+o.w<=x0||o.y>=y1||o.y+o.h<=y0)continue;if(!o.im.naturalWidth)continue;g.drawImage(o.im,o.sx+o.f*o.w,o.sy,o.w,o.h,o.x,o.y,o.w,o.h);}}
  function escondeFrente(W){if(W.fr&&!W.fr.fora){W.fr.fora=1;W.fr.cv.style.display='none';}}
  /* recorte do cenário que fica na frente de quem está atrás de uma copa, casa ou pedra */
  /* Troncos caídos diagonais: a base da madeira varia horizontalmente.
     A sombra não determina profundidade. O mapa dá a altura da base a cada 2 px. */
  function profundidadePeca(o,px){if(!o.prof)return o.z;var i=Math.max(0,Math.min(o.prof.length-1,Math.floor((px-o.x)/2)));return o.y+o.prof[i];}
  function frente(W,x0,y0,x1,y1,z){var E=CEN;if(!E)return;
    if(z>=8000||W.fora||W.el.style.visibility==='hidden'||x1<vx0||y1<vy0||x0>vx0+vw||y0>vy0+vh||W.el.classList.contains('on')){escondeFrente(W);return;}
    x0=Math.floor(x0);y0=Math.floor(y0);x1=Math.ceil(x1);y1=Math.ceil(y1);
    var F=W.fr;
    /* o cenário mudou, mas longe deste recorte: ele continua valendo */
    if(F&&!F.fora&&F.ver===E.ver-1&&E.ped&&!E.ped.some(function(r){return r[0]<x1&&r[2]>x0&&r[1]<y1&&r[3]>y0;}))F.ver=E.ver;
    if(F&&!F.fora&&F.ver===E.ver&&F.x===x0&&F.y===y0&&F.x1===x1&&F.y1===y1&&F.z===z)return;
    if(F&&F.fora&&F.vazio&&F.x===x0&&F.y===y0&&F.x1===x1&&F.y1===y1&&F.z===z)return;
    var L=[],i,j,o;for(i=Math.floor(x0/CELC);i<=Math.floor((x1-1)/CELC);i++)for(j=Math.floor(y0/CELC);j<=Math.floor((y1-1)/CELC);j++){var l=E.cel.get(j*1000+i);if(l)for(var k=0;k<l.length;k++){o=l[k];if(profundidadePeca(o,(x0+x1)/2)>z&&!o.oculto&&o.x<x1&&o.x+o.w>x0&&o.y<y1&&o.y+o.h>y0&&L.indexOf(o)<0)L.push(o);}}
    if(!F){if(!L.length)return;F=W.fr={cv:document.createElement('canvas'),w:0,h:0};F.cv.className='frente';F.g=F.cv.getContext('2d');}
    F.x=x0;F.y=y0;F.x1=x1;F.y1=y1;F.z=z;F.vazio=!L.length;
    if(!L.length){escondeFrente(W);return;}
    var w=x1-x0,h=y1-y0;if(F.w<w||F.h<h){F.w=Math.max(F.w,Math.ceil(w/16)*16);F.h=Math.max(F.h,Math.ceil(h/16)*16);F.cv.width=F.w;F.cv.height=F.h;F.g.imageSmoothingEnabled=false;}
    else F.g.clearRect(0,0,F.w,F.h);
    F.g.save();F.g.beginPath();F.g.rect(0,0,w,h);F.g.clip();L.sort(function(a,b){return a.i-b.i;});
    for(i=0;i<L.length;i++){o=L[i];F.g.drawImage(o.im,o.sx+o.f*o.w,o.sy,o.w,o.h,o.x-x0,o.y-y0,o.w,o.h);}F.g.restore();
    F.ver=E.ver;if(F.cv.previousSibling!==W.el)W.el.after(F.cv);if(F.fora||F.zi!==z){F.cv.style.zIndex=z;F.zi=z;}if(F.fora!==0){F.fora=0;F.cv.style.display='';}
    F.cv.style.transform='translate3d('+x0+'px,'+y0+'px,0)';}
  /* caixote ou pedra que quebra também é um elemento por cima da tela: a copa ou peça que está na frente dele entra por cima (Bruno, 31/12: caixote sobre as árvores do Dojo) */
  function frenteAlvo(A){if(!A.d||!A.d.isConnected)return;var q=QUEBRA[A.tipo];A.el=A.d;frente(A,A.x-q[0]/2,A.y-q[1],A.x+q[0]/2,A.y,A.z!=null?A.z:A.y);}
  function frenteDe(W){if(postoActive)return;if(W.eu){var k=W.renderNovo?1:EUK,fw=W.renderNovo?32:EUF[0],h=W.renderNovo?36:EUF[1];frente(W,W.x-fw*k/2,W.y+1-h*k,W.x+fw*k/2,W.y+1,Math.round(W.y));return;}
    var s=W.s;if(!s)return;var q=W.nk||W.m.k||1,cx=W.renderX+s[0]/2,b=W.renderY+s[1];frente(W,cx-s[0]*q/2,b-s[1]*q,cx+s[0]*q/2,b,W.zi);}
  /* de: área de onde o treinador veio pela trilha (entra pela saída que leva de volta para lá) */
  /* chão do mapa: se a imagem falhar (rede instável, papel de parede recém-acordado), tenta de novo e nunca deixa o mapa sem chão (Bruno, 30/12: Vulcão só com as peças no descanso) */
  var CHAO_SRC='',CHAO_N=0,CHAO_T=null;
  function chaoOk(){return chaoImg.complete&&chaoImg.naturalWidth>0&&chaoImg.dataset.src===CHAO_SRC;}
  function poeChao(src){CHAO_SRC=src;CHAO_N=0;clearTimeout(CHAO_T);tentaChao();}
  function tentaChao(){var src=CHAO_SRC,url=CHAO_N?src+(src.indexOf('?')<0?'?':'&')+'r='+CHAO_N+'-'+Date.now()%1e5:src;
    chaoImg.dataset.src=src;chaoImg.style.visibility='hidden';
    chaoImg.onload=function(){if(chaoImg.dataset.src===CHAO_SRC){chaoImg.style.visibility='';clearTimeout(CHAO_T);}};
    chaoImg.onerror=function(){if(chaoImg.dataset.src!==CHAO_SRC)return;CHAO_N++;if(window.ERROS)ERROS.push('chão falhou, tentativa '+CHAO_N);clearTimeout(CHAO_T);CHAO_T=setTimeout(tentaChao,Math.min(30000,1500*CHAO_N*CHAO_N));};
    chaoImg.src=url;if(chaoImg.complete&&chaoImg.naturalWidth)chaoImg.style.visibility='';
    clearTimeout(CHAO_T);CHAO_T=setTimeout(function(){if(!chaoOk()&&chaoImg.dataset.src===CHAO_SRC){CHAO_N++;tentaChao();}},30000);}
  setInterval(function(){if(CHAO_SRC&&!document.hidden&&chaoImg.complete&&!chaoImg.naturalWidth){CHAO_N++;tentaChao();}},20000);
  var ATUAL=null;
  function abre(nome,de,semSalvar){if(!D.cenas[nome])return;if(DOJO_MANUAL)fechaDojoManual();if(EXPL)fechaExpedConta();if(!semSalvar){posicoesV3();salvaV3();}fechaMenu();acabaJogo();dispersa();gardenEnd();limpaCenas(1);paraT(1);COMP=null;companheiroVai(nome);sceneSerial++;stepAudio.reset();waterAudio.reset();motorAudio.reset();gradeProxima=null;ATUAL=nome;if(RETR){var serR=sceneSerial;setTimeout(function(){if(serR===sceneSerial)ws.forEach(function(W){if(!W.m.npc&&!W.eu)RETR.pede(W.m);});},1500);}if(mapaUI)setTimeout(function(){mapaUI.muda(ATUAL);},0);setTimeout(ambiente,60);setTimeout(poeEntrada,0);
    postoStop();if(postoFlag&&nome==='centro'&&!postoReady&&!postoError&&!DESC){postoPending=true;mapa.style.visibility='hidden';}else if(nome!=='centro'){postoPending=false;mapa.style.visibility='';}if(postoFlag&&postoReady&&nome==='centro'&&!DESC){D.cenas.centro=postoReady.scene(postoOld);portalCache=Object.create(null);mapMasks=Object.create(null);postoActive=true;if(PONTO)PONTO.centro=[512,528,512,560];}
    C=D.cenas[nome];if(!C)return;
    document.querySelectorAll('.reserva .ir').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.ir===nome);});
    if(camada)camada.remove();camada=document.createElement('div');camada.className='cena';mapa.appendChild(camada);
    var troca=D.w!==C.w||D.h!==C.h;D.w=C.w;D.h=C.h;chaoImg.width=C.w;chaoImg.height=C.h;
    poeChao(postoActive?C.fieldGround:u+'img/reserva/cena/'+C.chao);
    VNOME=nome;if(troca||!mapa.style.width)escala();else vizinhos();
    var mb=atob(C.m.b);MB=new Uint8Array(mb.length);for(var i=0;i<mb.length;i++)MB[i]=mb.charCodeAt(i);MK=C.m;MA=null;if(C.m.a){var ma=atob(C.m.a);MA=new Uint8Array(ma.length);for(var j=0;j<ma.length;j++)MA[j]=ma.charCodeAt(j);}MF=C.rasa?null:MA;if(C.m.f){var mf=atob(C.m.f);MF=new Uint8Array(mf.length);for(var q=0;q<mf.length;q++)MF[q]=mf.charCodeAt(q);}ML=null;LAVA=[];if(C.m.l){var ml=atob(C.m.l);ML=new Uint8Array(ml.length);for(var ql=0;ql<ml.length;ql++)ML[ql]=ml.charCodeAt(ql);}
    /* objetos; os animados (fogo, tochas, máquinas) vêm numa tira de quadros [largura, altura, quadros, ms] */
    ALVOS_Q=[];montaCenario();poeAgua();if(postoActive)try{postoMount();}catch(e){postoFail(e);}
    CEN.objs.forEach(function(o){var pq=PEDRA_OBJ[o.nome];if(!pq)return;var qq=QUEBRA[pq[0]];ALVOS_Q.push({tipos:[pq[0]],tipo:pq[0],x:o.x-pq[1]+qq[0]/2,y:o.y-pq[2]+qq[1],z:o.z,o:o,d:null,deco:1});});
    if(nome==='dojo')alvosDojo();
    setTimeout(function(){aqueceGrades();},400);
    /* rotina nova (Bruno, 30/12): de vez em quando um Pokémon do mapa vai lá e quebra uma pedra; ela volta depois */
    if(nome!=='dojo'&&ALVOS_Q.length){var sq=sceneSerial,quebra=function(){if(sq!==sceneSerial)return;
        var l=ws.filter(function(W){return W.m.ba&&livreP(W)&&!W.treinando;});if(l.length)treino(sorteia(l));setTimeout(quebra,35000+Math.random()*50000);};
      setTimeout(quebra,12000+Math.random()*20000);}
    if(C.fios.length){var sv=document.createElementNS(NS,'svg');sv.setAttribute('class','fios');sv.setAttribute('width',D.w);sv.setAttribute('height',D.h);
      C.fios.forEach(function(f){var p=document.createElementNS(NS,'path'),mx=(f[0]+f[2])/2,my=(f[1]+f[3])/2+12;p.setAttribute('d','M'+f[0]+' '+f[1]+' Q'+mx+' '+my+' '+f[2]+' '+f[3]);sv.appendChild(p);});camada.appendChild(sv);}
    /* faíscas na fiação (Bruno, 30/12): estalos da folha de efeitos do Pokémon Ranger 2, no lugar dos raios desenhados */
    if(C.fios.length&&!calmo){var cf=camada,estalo=function(){if(!cf.isConnected)return;var f=sorteia(C.fios),mx=(f[0]+f[2])/2,my=(f[1]+f[3])/2+12,t=Math.random(),
        x=(1-t)*(1-t)*f[0]+2*(1-t)*t*mx+t*t*f[2],y=(1-t)*(1-t)*f[1]+2*(1-t)*t*my+t*t*f[3],q=Math.floor(Math.random()*10),e=document.createElement('i');
      e.className='estalo';e.style.cssText='transform:translate3d('+Math.round(x-15)+'px,'+Math.round(y-16)+'px,0);background-position:'+(-30*q)+'px 0';cf.appendChild(e);
      setTimeout(function(){e.style.backgroundPosition=(-30*((q+1)%10))+'px 0';},90);setTimeout(function(){e.remove();},200);
      setTimeout(estalo,Math.random()<.3?120:350+Math.random()*900);};
      setTimeout(estalo,600);}
    C.lava.forEach(function(l){var d=document.createElement('div');d.className='brilho';d.style.cssText='left:'+l[0]+'px;top:'+l[1]+'px;width:'+l[2]+'px;height:'+l[3]+'px';camada.appendChild(d);});
    if(JUNTA_LUZ){var brs=[].slice.call(camada.querySelectorAll(':scope > .brilho'));if(brs.length)juntaLuzes(brs,'brilho');}
    ceu(nome);
    // An evening visit saved before closing must not become a sleeping visitor on re-entry.
    if(V3ready&&!DESC&&CEU.dormir)D.mons.forEach(function(m){V3.settleNight(m);});
    terra=[];agua=[];for(var y=0;y<C.andar.length;y++)for(var x=0;x<C.andar[y].length;x++){var c=C.andar[y][x];if(c==='.')terra.push([x,y]);else if(c==='~')agua.push([x,y]);if(ML&&naLava(x*T+T/2,y*T+T-3))LAVA.push([x,y]);}ondas(nome);
    var CAMA=camasAtuais={};Object.keys(D.cenas).forEach(function(k){(D.cenas[k].baias||[]).forEach(function(b){CAMA[b[0]]=k;});});
    var lista=D.mons.filter(function(m){var r=V3.state(m),area=r&&V3.joins(m)?r.area:m.a;
      var cama=ttCamaHabitat(m,CAMA[m.r]);return area===nome||cama===nome&&(!r||r.area===r.home);});
    var ENTRADA=null;Object.keys(C.saidas||{}).forEach(function(l){var sd=C.saidas[l];if(!ENTRADA||l==='B'||l==='L'&&sd[0]!==nome)ENTRADA=[sd[1],sd[2]];});
    // The playable ranch has real visitors; screensaver retains its decorative cast.
    if(DESC&&nome==='centro'){var todos=D.mons.filter(function(m){return !m.n&&!m.npc&&lista.indexOf(m)<0;}),fim=lista.length+5;
      while(lista.length<fim&&todos.length)lista.push(todos.splice(Math.floor(Math.random()*todos.length),1)[0]);}
    ws=[];
    /* cama de cada um neste mapa */
    function daCama(W,origem){var m=W.m;
      var cama=ttCamaHabitat(m,CAMA[m.r]);
      var visitando=V3.pilot(m)&&nome!==m.a&&(!!origem||V3.state(m).area===nome);
      if(visitando)cama=null;
      if(cama===nome){(C.baias||[]).forEach(function(c){if(c[0]===m.r)W.casa=c;});if(m.a!==nome){W.est=1;W.entrada=ENTRADA;}}   /* dorme aqui (morador ou vem de outra área à noite) */
      else if(!visitando&&(cama||m.a!==nome)){var sx=null;Object.keys(C.saidas||{}).forEach(function(l){var q=C.saidas[l];sx=sx||q;});   /* dorme em outro lugar: à noite sai pela trilha mais perto */
        W.saiPor=function(){var best=null,bd=1e9;Object.keys(C.saidas||{}).forEach(function(l){var q=C.saidas[l],dd=Math.hypot(q[1]-W.x,q[2]-W.y);if(dd<bd){bd=dd;best=q;}});return best;};
        if(sx)W.casa=[m.r,sx[1],sx[2],'sai'];}
      else if(nome==='vulcao'&&!m.npc){var fg=C.objs.filter(function(o){return o[0].indexOf('fogo')===0;});   /* dormem em volta das fogueiras */
        if(fg.length){var k=ws.length,o=fg[k%fg.length],t=D.tam[o[0]],an=(Math.floor(k/fg.length)*2.1+k)*1.3;var q=null;for(var rr=0;rr<14&&!q;rr++)for(var aa=0;aa<8&&!q;aa++){var qx=Math.round(o[1]+t[0]/2+Math.cos(an+aa*.785)*(t[0]/2+16+rr*8)),qy=Math.round(o[2]+t[1]+6+Math.sin(an+aa*.785)*(10+rr*7));if(pode({r:W.r||8,h:W.h||22},qx,qy))q=[qx,qy];}if(q)W.casa=[m.r,q[0],q[1],'fogo'];}}
    }
    daCamaAtual=daCama;
    function criaMorador(m,origem,ponto){
      if(m.n){m._terra=V3.following(m)&&!DESC;emTerra(m,m._terra);}
      var b=document.createElement('button');b.type='button';b.className='rk';b.setAttribute('aria-label',m.nm||m.r);b.style.transformOrigin='50% 100%';b.style.setProperty('--ik',1/(m.k||1));b.style.backgroundImage='url('+m.at[0]+')';b.style.backgroundSize=m.at[1]+'px '+m.at[2]+'px';
      var tag=document.createElement('span');tag.className='tag';tag.textContent=m.nm||m.r;b.appendChild(tag);camada.appendChild(b);
      var W={m:m,el:b,voa:!!m.v,nada:!!m.n&&!m._terra,x:0,y:0,d:0,f:0,ft:0,st:'para',tt:1+Math.random()*3,alt:0,chk:.05+(hashN((m.id||m.r)+nome)%750)/1000};
      var ndm=nadoDe(m);if(ndm){imgG(u+ndm.at[0]);W.lv=!!ML&&ndm.onde==='lava';}
      if(V3.following(m)&&!DESC){W.segue=1;COMP=W;}else daCama(W,origem);
      if(m.id){var lf=m.n?agua:terra;if(lf.length)W.fav=lf[hashN(m.id+nome)%lf.length];}
      W.r=Math.max(4,(m.lw||20)*(m.k||1)*.32);W.h=Math.max(22,(m.lw||20)*(m.k||1)*.95);
      if(W.voa){var sb=document.createElement('i');sb.className='sombra';camada.appendChild(sb);W.sb=sb;}
      if(m.meio&&!m.sub){W.on=document.createElement('i');W.on.className='onda';var ow=Math.round((m.lw||20)*1.1);W.on.style.cssText='left:50%;right:auto;width:'+ow+'px;margin-left:'+(-ow/2)+'px';b.appendChild(W.on);}
      b.addEventListener('click',function(e){if(JOGO&&JOGO.w==='encontro'&&W.enc){e.stopPropagation();tocaEnc(W);return;}if(JOGO&&(JOGO.w==='mira'||JOGO.w==='treino')||correndo()||TOR)return;e.stopPropagation();camada.querySelectorAll('.rk.on').forEach(function(o){if(o!==b)o.classList.remove('on');});b.classList.toggle('on');if(b.classList.contains('on'))grito(W,0,1);clearTimeout(W.to);W.to=setTimeout(function(){b.classList.remove('on');},3500);if(b.classList.contains('on'))abreMenu(W,e.detail===0);else if(MENU&&MENU.W===W)fechaMenu();});
      var mem=V3.state(m),saved=mem&&mem.position,p=null,legacyRecover=null;
      if(nome==='centro'&&saved&&saved.area==='centro'){var lay=saved.layout;
        if(postoActive){if(lay&&lay.field)saved=Object.assign({area:'centro'},lay.field);else{legacyRecover=lay&&lay.legacy||saved;saved=null;}}
        else if(lay&&lay.active==='field')saved=lay.legacy?Object.assign({area:'centro'},lay.legacy):null;
      }
      if(origem)p=portalV3(W,origem)||ponto;
      else if(legacyRecover&&!CEU.dormir){p=postoReady.recoverLegacy(legacyRecover.x,legacyRecover.y,postoRadius(W),function(x,y){return !perto(W,x,y);});if(p)W.d=legacyRecover.d||0;}
      else if(saved&&saved.area===nome&&!CEU.dormir&&(m.npc||!tapaTrilha(saved.x,saved.y,W.r))&&pode(W,saved.x,saved.y)&&!perto(W,saved.x,saved.y)){p=[saved.x,saved.y];W.d=saved.d;}
      if(!p&&!origem)for(var kb=0;kb<12&&(!p||!m.npc&&tapaTrilha(p[0],p[1],W.r));kb++)p=lugar(W)||p;   /* quem chegou com o mapa fechado já entrou: não fica parado na boca da trilha */
      if(!p){b.remove();if(W.sb)W.sb.remove();return false;}W.x=p[0];W.y=p[1];
      if(W.voa)W.pousos=1;   /* quem nasce no chão também decola (revisão de 31/12) */
      if(W.voa&&!origem&&Math.random()<.5){W.st='voo';W.alt=46;W.tt=4+Math.random()*8;}
      if(W.casa&&CEU&&CEU.dormir){if(W.saiPor){var q0=W.saiPor();if(q0)W.casa=[m.r,q0[1],q0[2],'sai'];}emCasa(W);}   /* aberta à noite: já estão nas camas (ou foram embora) */
      else if(W.est){W.fora=1;b.style.visibility='hidden';}   /* mapa de dormir de dia: vazio */
      if(mem){b.dataset.humor=mem.mood;b.dataset.morador=m.id;b.title=(m.nm||m.r)+' — '+V3moods[mem.mood];}
      folha(W);if(W.st==='voo')alvo(W);if(W.nada)aqueceSurfe(W);desenha(W);ws.push(W);gradeProxima=null;return true;
    }
    criaMoradorAtual=criaMorador;lista.forEach(function(m){criaMorador(m);});
    if(C.faisca&&!calmo){var FZ=[];   /* Pikachu, Minun e Dynamot dormindo: estática estalando em volta do corpo */
      ws.forEach(function(W){if(!/Pikachu|Minun|Pawmi|Miraidon|Joltik/.test(W.m.r))return;var cv=document.createElement('canvas');cv.className='estatica';cv.width=40;cv.height=40;camada.appendChild(cv);FZ.push([W,cv]);});
      var fzt=setInterval(function(){if(!camada||!camada.contains(FZ[0]&&FZ[0][1])){clearInterval(fzt);return;}
        FZ.forEach(function(p){var W=p[0],cv=p[1],g=cv.getContext('2d'),h=((W.m.z||W.m.i||[24,32])[1])*(W.m.k||1);
          var jt=W.casa&&W.casa[3]==='tronco';if(jt)h=40;cv.style.display=W.emCasa?'':'none';cv.style.left=(W.x-20+(jt?-18:0))+'px';cv.style.top=(W.y-h/2-22)+'px';cv.style.zIndex=jt?W.casa[4]+3:9070;g.clearRect(0,0,40,40);
          if(!W.emCasa||Math.random()>.28)return;
          var n=1+(Math.random()<.3?1:0);for(var a=0;a<n;a++){var an=Math.random()*6.28,r0=6+Math.random()*4,r1=12+Math.random()*6,x=20+Math.cos(an)*r0,y=22+Math.sin(an)*r0*.8;
            g.beginPath();g.moveTo(x,y);for(var k=1;k<=4;k++){var rr=r0+(r1-r0)*k/4,aa=an+(Math.random()-.5)*.9;g.lineTo(20+Math.cos(aa)*rr,22+Math.sin(aa)*rr*.8);}
            g.strokeStyle='rgba(255,246,170,.95)';g.lineWidth=1;g.shadowColor='#ffe94a';g.shadowBlur=4;g.stroke();}});},90);}
    EU=null;criaBarco();criaMural();criaQuadro();if(typeof criaEu==='function'&&GEN)criaEu();
    /* placas nas saídas: seguindo a trilha até a borda, o treinador vai para a área vizinha */
    Object.keys(C.saidas||{}).forEach(function(l){var p=C.saidas[l],pl=document.createElement('span');pl.className='saida s'+l;pl.textContent=NOMES[p[0]]||p[0];
      pl.style.left=p[1]+'px';pl.style.top=p[2]+'px';camada.appendChild(pl);});
    if(EU&&de)for(var l in C.saidas){var p=C.saidas[l];if(p[0]===de){var ix=l==='L'?26:l==='R'?-26:0,iy=l==='T'?16:l==='B'?-22:0;var entrada=[p[1]+ix,p[2]+iy];if(!pode(EU,entrada[0],entrada[1])||perto(EU,entrada[0],entrada[1]))entrada=portalCandidates({lw:20,k:1},nome,de).find(function(q){return pode(EU,q[0],q[1])&&!perto(EU,q[0],q[1]);});if(entrada){EU.x=entrada[0];EU.y=entrada[1];}EU.d={L:2,R:6,T:0,B:4}[l];EU.rota=[];EU.saiu=performance.now();desenhaEu();break;}}
    poeCompanheiro();
    clearTimeout(TD);if(nome==='dojo'){var serial=sceneSerial,arena=function(){if(C!==D.cenas.dojo||serial!==sceneSerial)return;if(TOR||DOJO_MANUAL){TD=setTimeout(arena,4000);return;}   /* durante o torneio, as lutas soltas param */
        var l=ws.filter(function(W){var r=V3.state(W.m);return r&&r.energy>=28&&W.m.ba&&W.m.hu&&livreP(W);});
        if(l.length>=2){var nov=l.filter(function(W){return !W.lutouDojo;}),A=nov.length?nov[Math.floor(Math.random()*nov.length)]:l[Math.floor(Math.random()*l.length)];l.splice(l.indexOf(A),1);var B=sorteia(l.filter(function(w){return !V3.recentPair(A.m,w.m);}).length?l.filter(function(w){return !V3.recentPair(A.m,w.m);}):l),cx=22*T+T/2,cy=14*T+8;
          A.lutouDojo=B.lutouDojo=1;preparaG(A,B);limpaArena([A,B]);   /* regra do Dojo (Bruno, 30/12): quem entra, visitante ou morador, luta; quem ainda não lutou vai primeiro */
          if(A.x>B.x){var tmp=A;A=B;B=tmp;}
          [[A,cx-38,2],[B,cx+38,6]].forEach(function(z){var W=z[0];W.luta=1;W.st='vai';W.chegou=0;W.vt=0;W.tx=z[1];W.ty=cy;W.lado0=z[2];W.rota=rota(W,z[1],cy);folha(W);});
          var espera=function(){if(C!==D.cenas.dojo||serial!==sceneSerial)return;if(DOJO_MANUAL){TD=setTimeout(espera,300);return;}if(TOR||A.torneio||B.torneio){[A,B].forEach(function(W){if(!W.torneio){W.luta=0;W.st='para';W.tt=1;folha(W);}});TD=setTimeout(arena,4000);return;}limpaArena([A,B]);if(!(A.chegou&&B.chegou)){TD=setTimeout(espera,300);return;}
            encaraLuta(A,B);var rounds=4+Math.floor(Math.random()*3),vence=V3.chooseWinner(A.m,B.m)===A.m?A:B,perde=vence===A?B:A,g=golpes(A,B,rounds,vence,1);
            A.finalCombate=B.finalCombate={pending:2,winner:vence,loser:perde,rounds:rounds,scope:V3scope};
            var fimV=[{s:vence.m.i,t:.5},{s:vence.m.x[vence.m.x.length-1]||vence.m.i,n:2,b:'musica'}],fimP=[{s:perde.m.hu,n:1,b:'dor'},{s:perde.m.i,t:1.6}];
            fila(A,[{s:A.m.i,t:1.4,b:'batalha'},{s:A.m.i,t:.1,b:0}].concat(g[0],A===vence?fimV:fimP),40);
            fila(B,[{s:B.m.i,t:1.4,b:'batalha'},{s:B.m.i,t:.1,b:0}].concat(g[1],B===vence?fimV:fimP),40);
            perde.treinar=1;TD=setTimeout(arena,9000+Math.random()*7000);};   /* mais batalhas (Bruno, 30/12); quem perde vai treinar */
          espera();}
        else{limpaArena([]);TD=setTimeout(arena,4000);}};
      TD=setTimeout(arena,2500);}
    if(location.hash.slice(1)!==nome)history.replaceState(null,'','#'+nome);
    if(DESC)panDescanso(1);box.scrollTo(0,0);ajusta();centraEu();
  }
  document.querySelectorAll('.reserva .ir').forEach(function(b){b.addEventListener('click',function(){abre(b.dataset.ir);});});
  var tc=document.querySelector('.reserva .tela');
  if(tc){if(!box.requestFullscreen)tc.hidden=true;else{var sai=document.createElement('button');sai.type='button';sai.className='sai-tela';sai.textContent='Sair da tela cheia (Esc)';sai.addEventListener('click',function(e){e.stopPropagation();document.exitFullscreen();});box.appendChild(sai);tc.addEventListener('click',function(){if(document.fullscreenElement)document.exitFullscreen();else box.requestFullscreen().catch(function(){});});
    document.addEventListener('fullscreenchange',function(){var on=document.fullscreenElement===box;tc.textContent=on?'Sair da tela cheia':'Tela cheia';box.classList.toggle('cheia',on);setTimeout(escala,60);});}}
  var sb=document.querySelector('.reserva .som');if(sb){if(DESC)sb.hidden=true;var marcaSom=function(){sb.setAttribute('aria-pressed',SOM);sb.textContent=SOM?'Som ligado':'Som desligado';};marcaSom();
    sb.addEventListener('click',function(){SOM=!SOM;if(postoView)postoView.audio.setEnabled(SOM);if(SOM)stepAudio.warm();else{stepAudio.reset();waterAudio.reset();motorAudio.reset();}try{localStorage.setItem('reserva-som',SOM?'1':'0');}catch(e){}marcaSom();if(typeof ambiente==='function')ambiente();});}
  var z=document.querySelector('.reserva .zm');if(MJ)marcaZoom();z.addEventListener('click',function(){if(MJ){passaZoom();return;}var cx=(box.scrollLeft+box.clientWidth/2)/S,cy=(box.scrollTop+box.clientHeight/2)/S;Z=Z===1?2:1;escala();z.setAttribute('aria-pressed',Z===2);z.textContent=Z===2?'Afastar':'Aproximar';box.scrollLeft=cx*S-box.clientWidth/2;box.scrollTop=cy*S-box.clientHeight/2;ajusta();});
  mapa.addEventListener('click',function(e){var bt=botaoPerto(e);if(bt){bt.click();return;}var pk=rkPerto(e);if(pk){pk.el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:e.clientX,clientY:e.clientY}));return;}
    mapa.querySelectorAll('.rk.on').forEach(function(o){o.classList.remove('on');});
    fechaMenu();
    if(EU&&C){var r=mapa.getBoundingClientRect(),x=(e.clientX-r.left)/S,y=(e.clientY-r.top)/S;if(JOGO&&JOGO.w==='mira'){joga(x,y);return;}if(EU.pulo||JOGO&&JOGO.w==='treino'||correndo()||TOR)return;if(MJ)return;   /* no modo jogo quem anda (e navega) é o joystick: o toque fica para os Pokémon, as placas e a câmera */
      if(EU.nav){tocaNoBarco(x,y);return;}if(JOGO&&JOGO.alvo)JOGO.alvo=null;EU.querBarco=0;EU.rota=caminho(EU,x,y,{aproximar:true});EU.desvios=0;EU.alvoT=1;}});
  /* treinador (menino ou menina): setas/WASD ou toque no mapa para andar */
  var EU=null,TECLA={},GEN=null;try{if(!BETA_MODE)GEN=localStorage.getItem(betaTrainerKey());}catch(e){}if(DESC)GEN='piedro';
  if(GEN==='menino'||GEN==='lunick'||!BETA_MODE&&GEN==='hajime')GEN='piedro';else if(GEN==='menina')GEN='solana';
  /* folha do treinador: uma linha por direção (mesma ordem de DIR), coluna 0 parado, depois a corrida */
  var EUK=1.15,EUF=[24,32],EUN={};document.querySelectorAll('.reserva .eu-bt').forEach(function(b){EUN[b.dataset.eu]=(b.dataset.n||'').split(',').map(Number);});
  /* a câmera começa no treinador (também depois de a conta carregar e devolver o lugar dele) */
  function centraEu(){if(EU&&box.style.overflow==='auto'){box.scrollLeft=EU.x*S-box.clientWidth/2;box.scrollTop=EU.y*S-box.clientHeight/2;ajusta();}}
  function novoPiedro(){return GEN==='hajime'||((GEN==='piedro'||GEN==='solana')&&typeof TrainerSprites!=='undefined'&&TrainerSprites.ready(u,'land',GEN));}
  function retratoTreinador(){var g=GEN||defaultTrainer();if(g==='hajime')return u+'img/reserva/treinador/hajime-portrait-9a00ed36.png';return typeof TrainerSprites!=='undefined'&&(g==='piedro'||g==='solana')?TrainerSprites.preload(u,g).portrait:trainerLand(g);}
  function cancelaIdle2(){if(EU)EU.spriteClock=null;}
  ['pointerdown','keydown','visibilitychange'].forEach(function(k){document.addEventListener(k,cancelaIdle2,true);});
  function criaEu(){gardenCancelHelp();if(EU){EU.el.remove();if(EU.vau)EU.vau.remove();if(EU.fr)EU.fr.cv.remove();ws.splice(ws.indexOf(EU),1);EU=null;gradeProxima=null;barcoEmCasa();}if(!GEN||!C){acabaJogo();fechaMenu();if(COMP)solta(COMP);return;}
    var d=document.createElement('div');d.className='eu';d.style.backgroundImage='url('+trainerLand(GEN)+')';camada.appendChild(d);if(typeof TrainerSprites!=='undefined')TrainerSprites.preload(u,GEN);
    EU={eu:1,el:d,m:{k:EUK},x:0,y:0,r:6,h:30,d:0,lin:0,f:0,ft:0,alt:0,st:'para',rota:[],cd:0,anda:0,n:EUN[GEN]||[2,4,6,4,2,4,6,4]};
    /* começa na ponta de uma trilha (como se tivesse acabado de chegar), senão num lugar livre */
    var sl=Object.keys(C.saidas||{}),ok=false;
    if(sl.length){var l0=sorteia(sl),p0=C.saidas[l0],x0=p0[1]+(l0==='L'?26:l0==='R'?-26:0),y0=p0[2]+(l0==='T'?16:l0==='B'?-22:0);if(pode(EU,x0,y0)){EU.x=x0;EU.y=y0;EU.d={L:2,R:6,T:0,B:4}[l0];EU.saiu=performance.now();ok=true;}}
    for(var k=0;!ok&&k<200;k++){var c=sorteia(terra),x=c[0]*T+T/2,y=c[1]*T+T-3;if(pode(EU,x,y)&&!perto(EU,x,y)){EU.x=x;EU.y=y;break;}}
    ws.push(EU);gradeProxima=null;desenhaEu();barcoEmCasa();centraEu();}
  // Piedro: uma passada completa a cada 23,2 px (0,4 s a 58 px/s).
  // Nas duas vistas verticais a coluna de repouso serve como apoio entre passadas.
  function colunaPiedro(d, fase, andando) {
    if (!andando) return 0;
    if (d === 0 || d === 4) return [1,0,2,0][Math.floor(fase*4)];
    return 1 + Math.floor(fase * (d === 2 || d === 6 ? 6 : 4));
  }
  function avancaPiedro(e, nx, ny) {
    var passo = Math.hypot(nx-e.x, ny-e.y);
    e.anda = passo > 0.001;
    e.fase = e.anda ? ((e.fase || 0) + passo/23.2) % 1 : 0;
    e.spritePhase = e.anda ? ((e.spritePhase || 0)+passo/(DESC||TOR||JOGO?33.06:49.59))%1 : 0;
  }
  function balaoEu(t){if(!EU)return;var b=EU.bl;if(!b||b.parentNode!==EU.el){b=EU.bl=document.createElement('span');b.className='balao';EU.el.appendChild(b);}
    b.innerHTML=svgIco(t);b.classList.remove('on');void b.offsetWidth;b.classList.add('on');clearTimeout(EU.blT);EU.blT=setTimeout(function(){b.classList.remove('on');},2200);}
  function desenhaEu(){var e=EU.el,novo=novoPiedro(),escalaEu=novo?1:EUK,fw=novo?32:EUF[0],fh=novo?40:EUF[1],ay=novo?36:EUF[1],row=EU.d,col,mode='legacy';
    if(novo&&typeof TrainerSprites!=='undefined'){var ck=EU.spriteClock||(EU.spriteClock=TrainerSprites.clock()),blocked=!!(DESC||calmo||EU.nav||EU.pulo||EU.raso||JOGO||TOR||MENU||EXPL||painelAberto()||garden&&garden.help||document.hidden||EU.el.style.visibility==='hidden'||EU.rota.length||TECLA.l||TECLA.r||TECLA.u||TECLA.d);
      var f=TrainerSprites.step(ck,performance.now(),{dir:EU.d,moving:!!EU.anda,phase:EU.spritePhase||0,blocked:blocked,gender:GEN});col=f.col;row=f.row;mode=f.kind;
    }else col=novo?0:GEN==='piedro'?colunaPiedro(EU.d,EU.fase||0,EU.anda):EU.anda?1+EU.f%(EU.n[EU.d]||1):0;
    if(EU.renderNovo!==novo){EU.renderNovo=novo;e.style.width=fw+'px';e.style.height=fh+'px';e.style.transformOrigin='50% '+ay+'px';e.style.filter=novo?'none':'';e.style.backgroundImage='url('+(novo&&typeof TrainerSprites!=='undefined'?TrainerSprites.urls(u,GEN).land:trainerLand(GEN))+')';EU.renderCol=EU.renderDir=EU.renderX=EU.renderY=null;}
    if(EU.renderCol!==col||EU.renderDir!==row){EU.renderCol=col;EU.renderDir=row;e.style.backgroundPosition=(-col*fw)+'px '+(-row*fh)+'px';}
    EU.spriteMode=mode;var x=Math.round(EU.x-fw/2),y=Math.round(EU.y-ay+1-(EU.alt||0))+(EU.raso||0),z=Math.round(EU.y)+(EU.pulo?14:0);
    if(EU.renderX!==x||EU.renderY!==y){EU.renderX=x;EU.renderY=y;e.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+escalaEu+')';}if(EU.renderZ!==z){EU.renderZ=z;e.style.zIndex=z;}}
  function cutuca(O){if(!livreP(O))return;O.d=dirDe(EU.x-O.x,EU.y-O.y);var h=humorLuta(O),t=V3.touch(O.m)||'alegria';   /* quem acabou de perder mostra isso primeiro, e o carinho encerra */
    fila(O,(h&&h!=='musica'&&t!=='duvida'?[{s:O.m.i,t:1.1,b:h}]:[]).concat(reacao(O,t,0)),10+Math.random()*10);}
  /* ---------- Fase 4 (Bruno, 30/12): chamar, seguir e brincar ----------
     As opções moram na plaquinha do nome (Bruno, 30/12: o menu separado ficou grande e invasivo).
     Toque num Pokémon: de longe, Chamar; de perto, Vem comigo e Brincar. Encostar nele continua sendo o carinho (cutuca).
     Um companheiro por vez (COMP), que anda no rastro do treinador e troca de mapa junto. A bolinha (JOGO) é da folha de itens do PMD. */
  var MENU=null,JOGO=null,COMP=null;
  /* GARDEN_V1_START — uma atividade espontânea por canteiro, sem limitar moradores.
     O canteiro é parte do mapa original. Usa a mesma navegação, colisões e balões do rancho. */
  var garden=null,gardenPanel=null,gardenNext=0,gardenClock=0,gardenLast=null;
  var GARDEN_POINTS=[[192,292],[210,276],[222,250],[152,274],[182,260],[240,278],[208,314],[248,302]];
  function gardenEligible(W){return !W.m.npc&&!W.fora&&!W.partiuV3&&!W.nada&&!W.bordo&&!W.treinando&&!W.alt&&W.st==='para'&&livreP(W);}
  function gardenWeight(W){var p=Object.prototype.hasOwnProperty.call(PERFIS,W.m.nature)?PERFIS[W.m.nature]:[50,55,50,50,22];return .55+p[0]/100+p[3]/200;}
  function gardenReady(){return ATUAL==='jardim'&&!DESC&&V3ready&&!(CEU&&CEU.dormir)&&!document.hidden;}
  function gardenChoose(quem){
    if(!podePlanejar())return false;
    // Weighted selection: every eligible Nature has a positive chance, with no full-population sorting.
    var W=null,best=Infinity;
    for(var i=0;i<ws.length;i++){var O=ws[i];if(quem&&O!==quem||!gardenEligible(O))continue;
      var rank=-Math.log(Math.max(1e-9,Math.random()))/gardenWeight(O)+(gardenLast===O.m.id?2:0);
      if(rank<best){best=rank;W=O;}}
    if(!W)return false;
    // One bounded route attempt per planning slot; no straight-line or teleport fallback.
    var points=GARDEN_POINTS.filter(function(p){return pode(W,p[0],p[1])&&!perto(W,p[0],p[1])&&!coberto(p[0],p[1]);});
    if(!points.length)return false;
    var p=points[Math.floor(Math.random()*points.length)],r=Math.hypot(W.x-p[0],W.y-p[1])<=3?[]:busca(W,p[0],p[1],{obst:parados(W)}),f=r[r.length-1]||[W.x,W.y];
    if(Math.hypot(f[0]-p[0],f[1]-p[1])>5)return false;
    W.jardinando=1;W.q=[];W.cur=null;W.cam=null;W.pausa=0;W.vel=1;W.tt=60;semBalao(W);
    garden={W:W,phase:'walk',route:r,point:p,time:0,blocked:0,limit:30,help:0,approach:0,helper:null,dismiss:false,near:false,done:false};
    gardenLast=W.m.id;W.st=r.length?'anda':'para';folha(W);return true;
  }
  function gardenStopRoute(g){if(g&&g.helper&&g.helper===EU&&g.approach&&EU.rota===g.playerRoute)EU.rota=[];}
  function gardenCancelHelp(){if(!garden)return;gardenStopRoute(garden);garden.help=0;garden.approach=0;garden.helper=null;garden.playerRoute=null;}
  function gardenEnd(){if(!garden){if(gardenPanel)gardenPanel.hidden=true;return;}
    var g=garden,W=g.W;gardenCancelHelp();garden=null;gardenNext=gardenClock+8+Math.random()*10;
    W.jardinando=0;W.vel=1;W.st='para';W.tt=1+Math.random()*3;W.cd=2;semBalao(W);folha(W);
    if(gardenPanel)gardenPanel.hidden=true;
  }
  function gardenArrive(g){
    g.phase='care';g.time=0;g.limit=22+Math.random()*16;
    var W=g.W;W.st='para';W.vel=1;W.d=dirDe(190-W.x,270-W.y);folha(W);balao(W,'jardim');
  }
  function passoGarden(W,dt){
    var g=garden;if(!g||g.W!==W){W.jardinando=0;W.st='para';folha(W);return;}
    if(!gardenReady()||W.fora||W.partiuV3||W.emCasa||W.indo||W.saindo||W.segue||W.viagem||W.luta||W.treinando||W.brinca||W.vem||W.pulo||W.mergulha){gardenEnd();return;}
    g.time+=dt;if(g.time>g.limit){gardenEnd();return;}
    if(g.phase==='walk'){
      if(!g.route.length){gardenArrive(g);return;}
      var p=g.route[0],dx=p[0]-W.x,dy=p[1]-W.y,d=Math.hypot(dx,dy),v=Math.min(d,25*dt);
      if(d<.5){g.route.shift();return;}
      var x=W.x+dx/d*v,y=W.y+dy/d*v;
      if(!reto(W,W.x,W.y,x,y)||perto(W,x,y,true)){g.blocked+=dt;if(g.blocked>1.6)gardenEnd();else if(W.st!=='para'){W.st='para';folha(W);}return;}
      g.blocked=0;if(W.st!=='anda'){W.st='anda';folha(W);}W.d=dirDe(dx,dy);W.x=x;W.y=y;return;
    }
    // The natural idle animation remains active; a shared session is never recorded by idle time alone.
    if(W.st!=='para'){W.st='para';folha(W);}
  }
  function gardenNear(W){return !!EU&&!EU.nav&&!EU.pulo&&distEu(W)<=espacoEu(W)+12&&reto(EU,EU.x,EU.y,W.x,W.y);}
  function gardenMakePanel(){
    if(gardenPanel)return gardenPanel;
    var panel=document.createElement('aside');panel.className='garden-panel';panel.hidden=true;panel.setAttribute('aria-label','Jardinagem');
    panel.innerHTML='<div class="garden-hd"><span class="garden-leaf" aria-hidden="true"></span><div><strong>Jardinagem</strong><small>Atividade espontânea</small></div><button class="garden-close" type="button" aria-label="Fechar jardinagem">×</button></div><div class="garden-info"><span class="garden-portrait" aria-hidden="true"></span><div><strong></strong><small></small><p role="status"></p></div></div><button class="garden-action" type="button">Ajudar no jardim</button>';
    panel.querySelector('.garden-close').onclick=function(){if(garden){garden.dismiss=true;gardenCancelHelp();}panel.hidden=true;};
    panel.querySelector('.garden-action').onclick=gardenJoin;
    box.parentNode.appendChild(panel);gardenPanel=panel;return panel;
  }
  function gardenRender(){
    var g=garden;if(!g||g.phase!=='care'||g.dismiss||JOGO||painelAberto()||document.fullscreenElement){if(gardenPanel)gardenPanel.hidden=true;return;}
    var p=gardenMakePanel(),W=g.W,n=p.querySelector('.garden-info strong'),meta=p.querySelector('.garden-info small'),status=p.querySelector('.garden-info p'),btn=p.querySelector('.garden-action');
    if(p.gardenResident!==W){p.gardenResident=W;var m=W.m,port=p.querySelector('.garden-portrait'),f=document.createElement('i');port.replaceChildren();
      if(m.at&&m.w&&/^img\/reserva\/a\/atlas\/[a-z0-9_.-]+\.(?:png|webp)$/i.test(m.at[0])){var z=Math.min(1.5,35/Math.max(1,m.ch||m.w[1]),36/Math.max(1,m.lw||m.w[0]));
        f.style.width=Math.ceil(m.w[0]*z)+'px';f.style.height=Math.ceil(m.w[1]*z)+'px';f.style.backgroundImage='url('+JSON.stringify(m.at[0])+')';f.style.backgroundSize=(m.at[1]*z)+'px '+(m.at[2]*z)+'px';f.style.backgroundPosition='0 '+(-(m.w[5]||0)*z)+'px';port.appendChild(f);}}
    var txt=apelido(W),sub=(W.m.diarySpecies||(W.m.r||'').split(' · ').pop())+(W.m.nature?' · Nature '+W.m.nature:'');
    var msg=g.done?'Canteiro cuidado!':g.help?'Cuidando juntos…':g.approach?'Indo até o canteiro…':g.error||'Está cuidando do canteiro.';
    if(n.textContent!==txt)n.textContent=txt;if(meta.textContent!==sub)meta.textContent=sub;if(status.textContent!==msg)status.textContent=msg;
    var label=g.done?'Concluído':g.help||g.approach?'Cancelar':'Ajudar no jardim';if(btn.textContent!==label)btn.textContent=label;btn.disabled=!!g.done;p.hidden=false;
  }
  function gardenJoin(){
    var g=garden;if(!g||g.phase!=='care'||g.done||JOGO||!gardenReady())return;
    if(g.help||g.approach){gardenCancelHelp();gardenRender();return;}
    if(!EU){GEN=defaultTrainer();try{localStorage.setItem(betaTrainerKey(),GEN);}catch(e){}marcaEu();criaEu();}
    if(!EU||EU.nav||EU.pulo)return;
    g.error='';g.helper=EU;g.limit=Math.max(g.limit,g.time+35);
    if(gardenNear(g.W)){EU.rota=[];EU.d=dirDe(g.W.x-EU.x,g.W.y-EU.y);g.help=4;desenhaEu();balaoEu('jardim');}
    else{
      var W=g.W,reach=espacoEu(W),r=null,short=Infinity,obs=obstaculosEu(W);
      [[reach,0],[-reach,0],[0,reach],[0,-reach]].forEach(function(o){var x=W.x+o[0],y=W.y+o[1];if(!pode(EU,x,y)||!reto(EU,x,y,W.x,W.y))return;
        var c=caminho(EU,x,y,{obst:obs}),f=c[c.length-1];if(!f||Math.hypot(f[0]-x,f[1]-y)>5)return;var L=volta1(EU,c);if(L<short){short=L;r=c;}});if(!r||!r.length){g.helper=null;g.error='Aproxime-se pelo caminho do jardim.';gardenRender();return;}
      EU.desvios=0;EU.rota=r;g.playerRoute=r;g.approach=18;}
    gardenRender();
  }
  function gardenTick(dt){
    if(!gardenReady()){if(garden)gardenEnd();gardenNext=gardenClock+3;return;}
    gardenClock+=dt;
    if(!garden){if(gardenClock>=gardenNext){gardenNext=gardenClock+3;if(!JOGO)gardenChoose();}return;}
    var g=garden,W=g.W;if(g.phase!=='care')return;
    if(ws.indexOf(W)<0){gardenEnd();return;}
    if((g.help||g.approach)&&(JOGO||EU!==g.helper||TECLA.l||TECLA.r||TECLA.u||TECLA.d||painelAberto()))gardenCancelHelp();
    if(g.approach){g.approach-=dt;if(gardenNear(W)){gardenStopRoute(g);EU.rota=[];g.approach=0;g.help=4;EU.d=dirDe(W.x-EU.x,W.y-EU.y);desenhaEu();balaoEu('jardim');}
      else if(g.approach<=0||!EU.rota.length||EU.rota!==g.playerRoute){gardenCancelHelp();g.error='Aproxime-se pelo caminho do jardim.';}}
    else if(g.help){if(!gardenNear(W)||EU.anda)gardenCancelHelp();else{g.help-=dt;if(g.help<=0){g.help=0;g.helper=null;g.done=true;g.limit=g.time+5;diarioEvento('garden',[W.m],'jardim');balaoEu('alegria');}}}
    var near=!!EU&&distEu(W)<100;if(near&&!g.near)g.dismiss=false;
    if(!near&&g.near&&!g.help&&!g.approach&&!g.done)g.dismiss=true;g.near=near;
    if(near&&!g.dismiss||g.help||g.approach||g.done||gardenPanel&&!gardenPanel.hidden)gardenRender();
  }
  document.addEventListener('visibilitychange',function(){if(document.hidden&&garden)gardenCancelHelp();});
  /* GARDEN_V1_END */
  /* v: velocidade; a: demora para reagir, pela família da Nature */
  var RITMO={ag:{v:74,a:.15},fi:{v:64,a:.3},tr:{v:44,a:.9},cu:{v:56,a:.55},ge:{v:62,a:.3},re:{v:52,a:.9},ar:{v:72,a:.15}};
  /* a família dá a base e o perfil de cada uma das 25 Natures ajusta (Bruno, 31/12): quem gosta de explorar é mais ligeiro, quem gosta de sossego demora mais */
  var RITMON={};
  function ritmo(W){var b=RITMO[W.m.pe]||RITMO.ge,n=W.m.nature,p=Object.prototype.hasOwnProperty.call(PERFIS,n)&&PERFIS[n],c=n+'|'+W.m.pe;if(!p)return b;
    return RITMON[c]||(RITMON[c]={v:b.v+(p[3]-55)*.2,a:Math.max(.08,b.a*(1+(p[0]-45)*.009))});}
  function apelido(W){return (W.m.nm||W.m.r).split(' · ')[0];}
  function espacoEu(W){return Math.max(24,(W.r+6)*1.25+4);}
  /* passear junto soma amizade (Bruno, 31/12: "Contar o passeio"): só o tempo em que o treinador anda de verdade, a pé ou na lancha, com o companheiro perto. Parado não conta */
  function passeiaJunto(W,x,y,dt){if(!EU||DESC||!W||COMP!==W||!W.segue||JOGO||TOR||EXPL)return;var d=Math.hypot(EU.x-x,EU.y-y);if(d>.01&&d<30&&(W.bordo||distEu(W)<130))V3.stroll(W.m,dt);}
  function distEu(W){return EU?Math.hypot(EU.x-W.x,EU.y-W.y):1e9;}
  function pertoEu(W){return W.nada?distEu(W)<120||!!W.vem&&W.vem.f==='espera':distEu(W)<espacoEu(W)+22;}   /* quem nada vem até a margem e brinca de lá */
  function largaTudo(W){if(W.vem&&W.vem.mem)W.vem=null;if(W.cena)saiCena(W);if(W.jardinando)gardenEnd();if(W.pulo){W.x=W.pulo.x1;W.y=W.pulo.y1;W.pulo=null;W.alt=0;}W.viagem=null;W.trilha=[];W.q=[];W.cur=null;W.cam=null;W.vel=1;W.perfil=0;W.st='para';W.tt=1;semBalao(W);folha(W);}
  function opcoes(W){
    if(DESC||!V3ready||W.m.npc||W.fora||W.partiuV3||W.luta||W.treinando||W.emCasa||W.dormindo||W.indo||W.saindo||W.st==='vai'||W.brinca||W.cena||W.mergulha||W.pulo||JOGO||TOR)return [];
    if(EU&&(EU.nav||EU.pulo)&&!W.nada)return [];
    if(!EU)return W.nada?[]:['chamar'];
    var pista=(podeCorrer(W)?['correr']:[]).concat(podeReunir(W)?['reunir']:[]);
    if(!pertoEu(W))return ['chamar'].concat(pista);
    return (W.segue?['soltar']:V3.joins(W.m)&&!EU.nav&&!EU.pulo?['seguir']:[]).concat(alvoPerto(W)?'treinar':'brincar',pista,podeAtaque(W)?'ataque'+podeAtaque(W):[]);
  }
  var ACOES={chamar:['Chamar','nota'],seguir:['Vem comigo','laco'],soltar:['Até logo','laco'],brincar:['Brincar','bola'],treinar:['Treinar','punho'],correr:['Correr','asa'],reunir:['Reunir','goma']};
  function icoItem(n){if(n.indexOf('ataque:')===0)return '<i class="at-ico" style="background-image:url('+u+'img/reserva/fx/'+AT.ico+');background-position:'+(-20*AT.g.indexOf(n.slice(7)))+'px 0"></i>';if(n==='punho'||n==='asa'||n==='goma')return '<i class="'+n+'"></i>';return '<i style="background-position:'+(-20*ITEM[n])+'px 0"></i>';}
  /* TOQUE_START — folga para o dedo (PR-009 item 8): pelo menos 44x44 px na tela, sem mudar o desenho. Só vale onde o toque não acertou nada visível:
     quem está desenhado ali sempre ganha, e entre duas folgas vence quem está na frente. Com mouse nada muda. */
  function folgaDedo(r,x,y){var l=Math.max(44,r.width)/2,a=Math.max(44,r.height)/2;return Math.abs(x-(r.left+r.width/2))<=l&&Math.abs(y-(r.top+r.height/2))<=a;}
  /* botão da plaquinha (e o nome, que abre a ficha): o que falta para 44 px vale inteiro para cima e para baixo, porque do lado de outra fileira só um deles está livre */
  function botaoDedo(l,x,y){var m=null,d=1e9;l.forEach(function(q){var r=q.r,f=Math.max(0,44-r.height),g=Math.max(0,44-r.width)/2,v=Math.max(r.top-y,y-r.bottom,0);if(!r.width||x<r.left-g||x>r.right+g||v>f||v>=d)return;d=v;m=q.b;});return m;}
  /* TOQUE_END */
  var GROSSO=matchMedia('(pointer: coarse)');
  function dedo(e){return e.detail!==0&&(e.pointerType?e.pointerType!=='mouse':GROSSO.matches);}
  function botaoPerto(e){return dedo(e)?botaoDedo([].map.call(mapa.querySelectorAll('.acoes button,.acoes [role=button]'),function(b){return {b:b,r:b.getBoundingClientRect()};}),e.clientX,e.clientY):null;}
  function rkPerto(e){if(!dedo(e)||TOR||correndo()||JOGO&&(JOGO.w==='mira'||JOGO.w==='treino'))return null;var m=null,z=-1;
    ws.forEach(function(W){if(W.eu||W.fora||!W.el.isConnected||W.el.style.visibility==='hidden')return;var k=+W.el.style.zIndex||0;if(k>=z&&folgaDedo(W.el.getBoundingClientRect(),e.clientX,e.clientY)){m=W;z=k;}});return m;}
  /* RODA_START: onde fica cada ação em volta do Pokémon. itens = [{l,a}] e nome = {l,a} são medidas; caixa = {e,c,d,b}, a distância do corpo até
     cada beirada; corpo = meia altura dele. Abre para cima; perto da beirada gira até caber tudo, sem um cobrir o outro. Devolve x do meio e y do alto. */
  function roda(itens, nome, caixa, corpo) {
    var R = Math.max(104, Math.min(124, corpo + 50)), passo = Math.max(2 * Math.asin(44 / R), [0, 0, 1.45, 1][itens.length] || 0), bom = null;
    /* quanto uma peça cobre a outra: a ação é o botão redondo e, embaixo, o rótulo; o nome é uma peça só */
    function caixas(p) { return p.a < 50 ? [[p.x - p.l / 2, p.y, p.x + p.l / 2, p.y + p.a]] : [[p.x - 24, p.y, p.x + 24, p.y + 52], [p.x - p.l / 2, p.y + 54, p.x + p.l / 2, p.y + p.a]]; }
    function bate(p, q) { var s = 0; caixas(p).forEach(function (f) { caixas(q).forEach(function (g) { s += Math.max(0, Math.min(f[2], g[2]) - Math.max(f[0], g[0]) + 3) * Math.max(0, Math.min(f[3], g[3]) - Math.max(f[1], g[1]) + 3); }); }); return s; }
    [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180].forEach(function (giro) {
      var pos = itens.map(function (q, i) { var g = giro * Math.PI / 180 + (i - (itens.length - 1) / 2) * passo; return {x: R * Math.sin(g), y: -R * Math.cos(g) - 26, l: q.l, a: q.a}; });
      [1, -1].forEach(function (lado) {
        var n = {x: 0, y: lado > 0 ? Math.max(36, corpo + 8) : -Math.max(36, corpo + 8) - nome.a, l: nome.l, a: nome.a}, k = 0, custo;
        while (k++ < 60 && pos.some(function (p) { return bate(p, n) > 0; })) n.y += 4 * lado;
        var tudo = pos.concat(n), e = 1e9, c = 1e9, d = -1e9, b = -1e9, dx, dy;
        tudo.forEach(function (p, i) { e = Math.min(e, p.x - p.l / 2); d = Math.max(d, p.x + p.l / 2); c = Math.min(c, p.y); b = Math.max(b, p.y + p.a); });
        dx = Math.max(0, -caixa.e - e) || -Math.max(0, d - caixa.d); dy = Math.max(0, -caixa.c - c) || -Math.max(0, b - caixa.b);
        custo = Math.abs(giro) * .2 + (lado < 0 ? 12 : 0) + (Math.abs(n.y) - corpo) * .1 + (Math.abs(dx) + Math.abs(dy)) * 2 + (d - e > caixa.e + caixa.d || b - c > caixa.c + caixa.b ? 500 : 0);
        pos.forEach(function (p, i) { for (var j = 0; j < i; j++) custo += bate(p, pos[j]); });
        if (!bom || custo < bom.custo) bom = {custo: custo, itens: pos.map(function (p) { return {x: p.x + dx, y: p.y + dy}; }), nome: {x: n.x + dx, y: n.y + dy}, e: e + dx, c: c + dy, d: d + dx, b: b + dy};
      });
    });
    return bom;
  }
  /* RODA_END */
  function pilula(cls){var d=document.createElement('div');d.className='acoes '+(cls||'');d.addEventListener('click',function(e){e.stopPropagation();if(e.target.closest('button,[role=button]'))return;var b=botaoPerto(e);if(b)b.click();});mapa.appendChild(d);return d;}
  function fechaMenu(){fechaMural();if(MENU){MENU.W.el.classList.remove('com-menu');MENU.el.remove();if(MENU.anel)MENU.anel.remove();mapa.querySelectorAll('.sob-roda').forEach(function(o){o.classList.remove('sob-roda');});MENU=null;}}
  /* sem opções agora (dorme, ocupado, na lancha, no canteiro): a plaquinha mostra só o nome, que abre a ficha */
  function plaquinhaSoNome(W,teclado){if(!FICHA||!V3ready||DESC||JOGO||W.m.npc)return;MENU={W:W,el:pilula('menu-nome'),k:null,t:7,sobe:0,so:1};W.el.classList.add('com-menu');passoMenu(0);if(teclado&&MENU)MENU.el.querySelector('.nm').focus({preventScroll:true});}
  function abreMenu(W,teclado){fechaMenu();if(garden&&garden.W===W&&garden.phase==='care'&&!JOGO){garden.dismiss=false;gardenRender();plaquinhaSoNome(W);if(teclado&&gardenPanel)gardenPanel.querySelector('.garden-action').focus({preventScroll:true});return;}if(W.bordo){if(W.st==='para')fila(W,reacao(W,V3.touch(W.m)||'nota',0),0);plaquinhaSoNome(W,teclado);return;}if(!opcoes(W).length){
      if(EU&&!DESC&&V3ready&&!W.m.npc&&!JOGO)avisoJogo(apelido(W)+(W.emCasa||W.dormindo||W.indo?' está dormindo':EU.nav?' só vem quando você descer da lancha':' está ocupado agora'),1);plaquinhaSoNome(W,teclado);return;}MENU={W:W,el:pilula('menu-nome'),k:'',t:7,sobe:0};W.el.classList.add('com-menu');passoMenu(0);if(teclado&&MENU){var b=MENU.el.querySelector('button');if(b)b.focus({preventScroll:true});}}
  /* a Roda: o rosto e o apelido embaixo dele, as ações em volta. As contas são em pixels da tela, e a roda desfaz o zoom do mapa */
  function nomeDaRoda(n,W){n.className='nm pr-nome';var q=RETR&&!W.m.npc&&RETR.agora(W.m,['Normal'],function(){if(MENU&&MENU.W===W&&MENU.el.contains(n)&&!n.querySelector('.pr-rosto'))MENU.k=null;});
    n.innerHTML=(q?'<i class="pr-rosto" style="'+q.css+'"></i>':'')+'<b></b>'+(FICHA&&!W.m.npc?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>':'');n.querySelector('b').textContent=apelido(W);}
  function passoRoda(W,dt){var M=MENU,h=(W.m.ch||24)*(W.m.k||1),cy=W.y-W.alt-h/2,corpo=Math.min(90,h/2*S),f=8,r=M.r,
      cx={e:(W.x-vx0)*S-f,d:(vx0+vw-W.x)*S-f,c:(cy-vy0)*S-f,b:(vy0+vh-cy)*S-f};
    /* no celular o nome da área fica sempre à mão: a roda começa embaixo dele */
    if(MJ){if(M.alto===undefined){var na=document.querySelector('.mj-hud .mapa-btn');M.alto=na?na.getBoundingClientRect().bottom+6:f;}cx.c=Math.min(cx.c,(cy-vy0)*S+Math.max(0,OY)-M.alto);}
    M.rt=(M.rt||0)-dt;
    if(!r||Math.abs(M.corpo-corpo)>4||r.e<-cx.e-1||r.c<-cx.c-1||r.d>cx.d+1||r.b>cx.b+1||r.custo>12&&M.rt<=0){M.rt=.5;
      var bt=[].slice.call(M.el.lastChild.children),nm=M.el.firstChild,mede=function(b){return {l:b.offsetWidth,a:b.offsetHeight};};
      if(!r)M.med=[bt.map(mede),mede(nm)];
      var q=roda(M.med[0],M.med[1],cx,corpo);M.corpo=corpo;
      bt.concat(nm).forEach(function(b,i){var p=q.itens[i]||q.nome;b.style.setProperty('--x',p.x.toFixed(1)+'px');b.style.setProperty('--y',p.y.toFixed(1)+'px');b.style.removeProperty('--sobe');});
      M.r=q;M.topo=q.itens.map(function(p,i){return Math.abs(p.x)<40&&p.y<-60?{b:bt[i],y:p.y,a:M.med[0][i].a}:null;}).filter(Boolean);M.ab=-1;}
    /* o balão de reação aparece em cima da cabeça: a ação que está ali sobe só o que falta, se couber */
    var ab=Math.round(M.sobe*S);if(ab!==M.ab){M.ab=ab;M.topo.forEach(function(t){t.b.style.setProperty('--sobe',ab<2?'0px':Math.max(0,Math.min(corpo+ab+4+t.y+t.a,t.y+cx.c)).toFixed(0)+'px');});}
    if(!M.anel){M.anel=document.createElement('i');M.anel.className='roda-anel';var lg=Math.max(26,Math.min(60,(W.m.lw||20)*(W.m.k||1)+12));M.anel.style.width=lg+'px';M.anel.style.height=Math.round(lg*.4)+'px';camada.appendChild(M.anel);}
    M.anel.style.transform='translate('+W.x.toFixed(1)+'px,'+(W.y-1).toFixed(1)+'px) translate(-50%,-50%)';
    M.el.style.transformOrigin='0 0';M.el.style.transform='translate3d('+W.x.toFixed(1)+'px,'+cy.toFixed(1)+'px,0) scale('+(1/S).toFixed(4)+')';M.rv=(M.rv||0)-dt;if(M.rv<=0){M.rv=.2;livraRoda();}}
  /* nenhum texto do mapa por trás da roda: a placa de saída que ficaria embaixo some enquanto ela está aberta, e o aviso vai para o canto mais livre. Os nomes somem em tt.css */
  function livraRoda(){var M=MENU,bx=mapa.closest('.mapa-box').getBoundingClientRect(),R=function(e){return e.getBoundingClientRect();},p=[].map.call(M.el.querySelectorAll('.pr-faz,.pr-nome'),R),
      bate=function(l,e,c,d,b){return l.reduce(function(s,q){return s+Math.max(0,Math.min(d,q.right)-Math.max(e,q.left)+6)*Math.max(0,Math.min(b,q.bottom)-Math.max(c,q.top)+6);},0);};
    camada.querySelectorAll('.saida').forEach(function(s){var q=R(s);s.classList.toggle('sob-roda',bate(p,q.left,q.top,q.right,q.bottom)>0);});
    var a=mapa.querySelector('.aviso-jogo');if(!a)return;var q=R(a),l=q.width,h=q.height;if(!bate(p,q.left,q.top,q.right,q.bottom))return;
    var e=Math.max(0,bx.left)+8,c=Math.max(0,bx.top)+8,d=Math.min(innerWidth,bx.right)-8-l,b=Math.min(innerHeight,bx.bottom)-8-h,bom=null,tudo=p.concat([].map.call(document.querySelectorAll('.mj-hud button'),R));
    for(var y=c;y<=b+.5;y+=Math.max(4,(b-c)/24))[(e+d)/2,e,d].forEach(function(x){var n=bate(tudo,x,y,x+l,y+h);if(!bom||n<bom[0])bom=[n,x,y];});
    if(bom){a.style.marginLeft=(parseFloat(a.style.marginLeft)||0)+(bom[1]-q.left)/S+'px';a.style.marginTop=(parseFloat(a.style.marginTop)||0)+(bom[2]-q.top)/S+'px';}}
  function passoMenu(dt){if(!MENU)return;var W=MENU.W,l=opcoes(W),esc=l.length&&MENU.esc;if(esc)l=esc;var k=l.join();
    if(!MENU.el.contains(document.activeElement)&&!MENU.el.matches(':hover'))MENU.t-=dt;
    if(!l.length&&!MENU.so||MENU.t<=0||W.fora||ws.indexOf(W)<0){fechaMenu();return;}
    if(k!==MENU.k){var foco=MENU.el.contains(document.activeElement),gpRoda=MENU.el.classList.contains('gp-roda'),gpAnterior=gpRoda&&foco?document.activeElement.dataset.gpKey:null;MENU.k=k;MENU.r=null;MENU.el.innerHTML='<span class="nm"></span><div class="ops"></div>';MENU.el.classList.toggle('pr',!esc);MENU.el.classList.toggle('pr-roda',!esc);if(esc)MENU.el.firstChild.textContent=MENU.escA?MENU.escA.t:W.m.nm||W.m.r;else{nomeDaRoda(MENU.el.firstChild,W);nomeAbreFicha(MENU.el.firstChild,W);MENU.el.firstChild.dataset.gpKey='ficha';}MENU.el.lastChild.hidden=!l.length;if(esc&&MENU.escA){MENU.el.lastChild.classList.add('lista');MENU.el.lastChild.addEventListener('scroll',function(){if(MENU)MENU.t=25;},{passive:true});}l.forEach(function(n){var b=document.createElement('button');b.type='button';b.dataset.acao=n;b.dataset.gpKey=n;if(/^ataque/.test(n)){var na=ataqueDe(W);b.dataset.acao='ataque';b.className='at-op pr-faz pr-ataque';b.innerHTML='<i>'+icoItem('ataque:'+na)+'</i><b></b>';b.lastChild.textContent=n==='ataque2'?'Desfazer a fila':nomeA(na);b.setAttribute('aria-label',(n==='ataque2'?'Desfazer a fila de ':'Usar '+nomeA(na)+' com ')+apelido(W));}
      else if(MENU.escA&&esc){var par=MENU.escA.n.find(function(q){return q[0]===n;});b.textContent=par[1];b.setAttribute('aria-label',par[1]);}
      else if(esc){b.dataset.acao='time';b.textContent=TIMES[n].n;b.setAttribute('aria-label','Reunir o '+nomeTime(TIMES[n]).replace(/^T/,'t'));}else{b.className='pr-faz';b.innerHTML='<i>'+icoItem(ACOES[n][1])+'</i><b>'+ACOES[n][0]+'</b>';b.setAttribute('aria-label',ACOES[n][0]+' '+apelido(W));}
        b.addEventListener('click',function(){if(MENU&&MENU.el.classList.contains('gp-roda')&&!esc&&(!opcoes(W).includes(n)||MENU.W!==W)){passoMenu(0);return;}var X=esc&&MENU&&MENU.escA;fechaMenu();W.el.classList.remove('on');if(X)X.faz(n);else if(esc)pedeReuniao(W,n);else faz(W,n);});MENU.el.lastChild.appendChild(b);});MENU.lg=0;if(foco){
      if(gpRoda){var anterior=[].slice.call(MENU.el.querySelectorAll('[data-gp-key]')).find(function(e){return e.dataset.gpKey===gpAnterior&&e.matches('button,[role=button]');});MENU.el.tabIndex=-1;(anterior||MENU.el).focus({preventScroll:true});}
      else (MENU.el.querySelector('button')||MENU.el.querySelector('.nm')).focus({preventScroll:true});}}
    MENU.sobe+=((W.el.querySelector('.balao.on')?W.bl&&W.bl.classList.contains('rt')?(parseFloat(W.bl.style.getPropertyValue('--rt'))||18)+5:23:0)-MENU.sobe)*Math.min(1,dt*14);   /* abre espaço para o balão de reação */
    if(!esc){passoRoda(W,dt);return;}
    if(MENU.anel){MENU.anel.remove();MENU.anel=null;}
    if(!MENU.lg){MENU.lg=MENU.el.offsetWidth;MENU.al=MENU.el.offsetHeight;}
    var alto=(W.m.ch||24)*(W.m.k||1)+W.alt+4+MENU.sobe,meia=MENU.lg/2/S+3,x=Math.max(vx0+meia,Math.min(vx0+vw-meia,W.x)),y=W.y-alto,baixo=y-MENU.al/S<vy0+2;
    MENU.el.style.transformOrigin=baixo?'50% 0':'50% 100%';
    MENU.el.style.transform='translate3d('+x.toFixed(1)+'px,'+(baixo?W.y+8:y).toFixed(1)+'px,0) translate(-50%,'+(baixo?'0':'-100%')+') scale('+(1/S).toFixed(4)+')';}
  function faz(W,n){
    if(!EU){GEN=defaultTrainer();try{localStorage.setItem(betaTrainerKey(),GEN);}catch(e){}marcaEu();criaEu();}   /* sem treinador escolhido: entra o Piedro para chamar */
    if(!EU||ws.indexOf(W)<0)return;
    if(n==='chamar')chama(W);else if(n==='seguir')segue(W);else if(n==='soltar')solta(W);else if(n==='brincar')brincar(W);else if(n==='treinar')treinar(W);else if(n==='correr')correr(W);else if(n==='reunir')pedeReuniao(W);else if(/^ataque/.test(n))usaAtaque(W);}
  /* caminho até um ponto: com o corpo dele e, se não couber, pelo caminho do treinador; termina no lugar mais perto que der */
  function caminhoAte(W,x,y){
    var falta=function(r){if(!r.length)return Math.hypot(W.x-x,W.y-y);var f=r[r.length-1];return Math.hypot(f[0]-x,f[1]-y);};
    var a=busca(W,x,y,{aproximar:true});if(W.nada||falta(a)<34)return a;
    var b=busca(Object.assign({},W,{r:6,h:30}),x,y,{aproximar:true});return falta(b)<falta(a)-4?b:a;}
  function volta1(W,c){var L=0,x=W.x,y=W.y;c.forEach(function(p){L+=Math.hypot(p[0]-x,p[1]-y);x=p[0];y=p[1];});return L;}
  function anda1(W,x,y,v,dt){var dx=x-W.x,dy=y-W.y,dd=Math.hypot(dx,dy);W.vel=Math.max(1,Math.min(2.4,v/30));
    if(W.st!=='anda'){W.st='anda';semBalao(W);folha(W);}
    if(dd<.01)return true;var st=Math.min(dd,v*dt);W.d=dirDe(dx,dy);W.x+=dx/dd*st;W.y+=dy/dd*st;return dd-st<.5;}
  function para1(W,olha){if(W.st==='anda'){W.st='para';W.vel=1;folha(W);}if(olha){var d=dirDe(olha.x-W.x,olha.y-W.y);if(d!==W.d){W.d=d;if(W.st==='para')folha(W);}}}
  /* anda até (x,y) e para a "dist" dele: 1 chegou, 0 andando, -1 não tem como */
  function irAte(W,x,y,dist,v,dt){
    var dd=Math.hypot(x-W.x,y-W.y);if(dd<=dist){W.cam=null;return 1;}
    W.rc=(W.rc||0)-dt;
    if(!W.cam||W.rc<=0&&Math.hypot(W.camx-x,W.camy-y)>14){W.cam=caminhoAte(W,x,y);W.camx=x;W.camy=y;W.rc=.6;}
    if(!W.cam.length){W.cam=null;return W.nada||dd<dist+40?1:-1;}
    if(anda1(W,W.cam[0][0],W.cam[0][1],v,dt)){W.cam.shift();if(!W.cam.length&&Math.hypot(x-W.x,y-W.y)>dist){W.rc=0;var r=Math.hypot(W.camx-x,W.camy-y)<=14;if(r){W.cam=null;return W.nada||Math.hypot(x-W.x,y-W.y)<dist+40?1:-1;}W.cam=null;}}
    return 0;}
  /* preso atrás de uma cerca (o cercado do Campo é fechado): vai até ela e pula para o lado de fora, se de lá der para chegar no treinador */
  function pulaCerca(W,x,y){var l=[],fino={x:0,y:0,r:6,h:30,eu:1};
    for(var k=0;k<16;k++)for(var g=20;g<=52;g+=8){var a=k*Math.PI/8,px=W.x+Math.cos(a)*g,py=W.y+Math.sin(a)*g;if(!reto(fino,W.x,W.y,px,py)&&pode(fino,px,py)&&!coberto(px,py))l.push([Math.hypot(px-x,py-y),px,py]);}
    l.sort(function(a,b){return a[0]-b[0];});
    for(var i=0;i<Math.min(3,l.length);i++){var c=busca(Object.assign({},fino,{x:l[i][1],y:l[i][2]}),x,y,{aproximar:true}),f=c[c.length-1];
      if(l[i][0]<40||f&&Math.hypot(f[0]-x,f[1]-y)<34){W.pulo={x0:W.x,y0:W.y,x1:l[i][1],y1:l[i][2],t:0};W.d=dirDe(l[i][1]-W.x,l[i][2]-W.y);W.cam=null;return true;}}
    return false;}
  /* ---- chamar ---- */
  function chama(W){if(!EU||!opcoes(W).length)return;if(W.viagem)V3.defer(W.m,60000);largaTudo(W);EU.rota=[];EU.d=dirDe(W.x-EU.x,W.y-EU.y);desenhaEu();oi(EU);W.vem={f:'ouve',t:ritmo(W).a+.2};}
  /* LEMBRA_UI_START — memória, retribuição e humor que passa (Bruno, 1/1/2027; ideias do post "Game Psychology for AI NPCs").
     Um de cada vez, com pausa entre um e outro, e no máximo uma lembrança e uma retribuição por Pokémon no dia. O que já aconteceu hoje fica só neste aparelho, separado por conta: reabrir o app não repete. */
  var LEMBRA=RanchLembra(),LEM={ser:-1,t:8,conta:'',dia:'',feito:null,pago:{}},LEM_TXT={race:'da corrida',train:'do treino',garden:'do canteiro',play:'da bolinha',walk:'do passeio',team:'das gomas',tourney:'da sua torcida',dojo:'da luta no Dojo'};
  function lemLe(){try{var g=JSON.parse(localStorage.getItem('pokeranch-lembra:'+LEM.conta)||'null');return g&&typeof g==='object'?g:{};}catch(e){return {};}}
  function lemObj(o){return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}
  function lemFeito(){var c=V3scope,d=diarioStore.day(Date.now());
    if(LEM.conta!==c||LEM.dia!==d||!LEM.feito){LEM.conta=c;LEM.dia=d;var g=lemLe();LEM.feito=g.dia===d?lemObj(g.feito):{};LEM.pago=lemObj(g.pago);}
    return LEM.feito;}
  function lemMarca(k,hora){var f=lemFeito(),g=lemLe(),p=Object.assign({},lemObj(g.pago),LEM.pago),lim=Date.now()-864e5;f[k]=1;if(hora)p[k.slice(1)]=hora;
    for(var i in p)if(!(p[i]>lim))delete p[i];LEM.pago=p;if(g.dia===LEM.dia)LEM.feito=f=Object.assign({},lemObj(g.feito),f);   /* outra aba aberta também marca */
    try{localStorage.setItem('pokeranch-lembra:'+LEM.conta,JSON.stringify({dia:LEM.dia,feito:f,pago:p}));}catch(e){}}
  /* só conta como feito quando ele chega. Se o treinador correu para longe, tenta de novo mais tarde, até três vezes no dia */
  function lemPerdeu(o){var f=lemFeito(),k='x'+o.k+o.id;f[k]=(+f[k]||0)+1;if(f[k]>=3)lemMarca(o.k+o.id,o.hora);}
  function humorLuta(W){return LEMBRA.rosto(LEMBRA.luta(V3.state(W.m),Date.now()),W.m.pe);}
  function lemPode(){return !!EU&&!DESC&&V3ready&&!!CEU&&!noiteA()&&!JOGO&&!TOR&&!MENU&&!CENA&&!EVENTO&&!(garden&&(garden.help||garden.approach))&&!EU.nav&&!EU.pulo&&!painelAberto()&&!document.hidden&&!naBoca(EU)&&!ws.some(function(W){return W.vem;});}
  function lembraTick(dt){
    if(LEM.ser!==sceneSerial){LEM.ser=sceneSerial;LEM.t=Math.max(LEM.t,8);}   /* mudar de mapa não encurta a pausa */
    if((LEM.t-=dt)>0)return;LEM.t=2;if(!lemPode())return;
    var feito=lemFeito(),agora=Date.now(),l=pertoA(EU.x,EU.y,280,function(O){return !O.eu&&!O.m.npc&&!!O.m.id&&livreP(O,true)&&V3.joins(O.m);}),i,W,r,h;   /* a pausa entre dois encontros (cd) não segura: é só entre Pokémon */
    for(i=0;i<l.length&&distEu(l[i])<130;i++){W=l[i];r=V3.state(W.m);h=humorLuta(W);if(!h||feito['h'+W.m.id]===r.lastEmotion||!reto(EU,EU.x,EU.y,W.x,W.y))continue;
      feito['h'+W.m.id]=r.lastEmotion;LEM.t=12;W.d=dirDe(EU.x-W.x,EU.y-W.y);fila(W,h==='musica'?reacao(W,h,0):[{s:W.m.i,t:2,b:h}],8);return;}
    var ent=null;
    for(i=0;i<l.length;i++){W=l[i];var id=W.m.id,t=feito['m'+id]?null:LEMBRA.memoria(id,ent||(ent=diarioStore.entries()),agora,ATUAL,feito.time),ca;
      if(t&&!(W.nada&&/^(race|train|garden)$/.test(t))){lemVem(W,{k:'m',id:id,q:t});return;}
      if(!feito['c'+id]&&(ca=LEMBRA.carinho(V3.state(W.m),agora,LEM.pago[id]))){lemVem(W,{k:'c',id:id,hora:ca,q:W.nada?'ge':W.m.pe||'ge'});return;}}
    LEM.t=6;}
  /* ele lembra (o rosto muda), vem até o treinador e só então mostra o quê */
  function lemVem(W,o){LEM.t=75+Math.random()*45;largaTudo(W);o.d=o.q==='re'&&o.k==='c'?64:0;W.vem={f:'vai',t:16,lem:o,mem:1};encara1(W);
    fila(W,[{s:W.m.i,t:ritmo(W).a+.7,b:o.k==='m'?'curioso':'alegria'},{s:W.m.i,t:.05,b:0}],0);if(o.k==='m')grito(W,0,1);}
  /* começou outra coisa no meio da visita: ele larga e volta à vida dele */
  function lemCabe(W){return !JOGO&&!TOR&&!noiteA()&&(!EU.nav||W.nada);}
  function lemSolta(){ws.forEach(function(O){if(O.vem&&O.vem.mem)lemFim(O);});}
  function encara1(W){W.d=dirDe(EU.x-W.x,EU.y-W.y);folha(W);}
  function pulinho(W,n,b,t){var h=W.m.x[W.m.x.length-1];return h?{s:h,n:n,b:b}:{s:W.m.i,t:t||1.2,b:b};}
  /* onde a lembrança aconteceu: a largada, um alvo do Dojo. O canteiro é da própria jardinagem */
  function lemLugar(W,q){var p=null,md=1e9;
    if(q==='race'&&podeCorrer(W)){var x=C.corrida.l+30;[0,10,-10].some(function(d){var y=eixoPista(x)+d;if(!pode(W,x,y))return false;p=[x,y];return true;});}
    if(q==='train'&&W.m.ba)ALVOS_Q.forEach(function(A){if(A.quebrado||A.ocupado||!QUEBRA[A.tipo])return;[-1,1].forEach(function(l){var x=A.x+l*(QUEBRA[A.tipo][0]*.38+16+(W.m.lw||20)*(W.m.k||1)/2),d=Math.hypot(x-W.x,A.y-W.y);if(d<md&&pode(W,x,A.y)){md=d;p=[x,A.y];}});});
    return p&&Math.hypot(p[0]-EU.x,p[1]-EU.y)<380?p:null;}   /* longe demais para o treinador ver aonde ele foi: só mostra o objeto */
  /* chegou perto: mostra a lembrança com o objeto dela, ou devolve o carinho do jeito da Nature */
  function lemChega(W,c){var o=c.lem,m=W.m,p;c.lem=null;c.f='espera';c.t=9;lemMarca(o.k+o.id,o.hora);
    if(o.k==='m'){if(o.q==='team')lemMarca('time');avisoJogo(apelido(W)+' lembrou '+LEM_TXT[o.q],1);p=lemLugar(W,o.q);
      if(p){c.f='leva';c.p=p;c.t=20;}
      else if(o.q==='garden'&&gardenReady()&&!(garden&&(garden.near||garden.help||garden.approach||garden.done))){if(garden)gardenEnd();gardenNext=gardenClock+10;   /* quem estava lá sozinho dá a vez; com o treinador ao lado, não */
        fila(W,[pulinho(W,2,'alegria'),{s:m.i,t:1,b:'jardim'}],0);c.jd=1;c.t=1.2;return;}
      fila(W,p?[pulinho(W,2,o.q==='train'?'batalha':'alegria'),{s:m.i,t:.3,b:0}]:[{s:m.i,t:1,b:'alegria'},pulinho(W,3,{play:'bola',walk:'laco',team:'goma-0',dojo:'batalha',garden:'jardim'}[o.q]||'musica')],0);return;}
    var f=o.q;
    if(f==='ag'){c.f='gira';c.n=0;c.a=Math.atan2(W.y-EU.y,W.x-EU.x);c.t=9;return;}                                                  /* dá uma volta correndo em torno do treinador */
    if(f==='fi'){c.f='guarda';c.t=7;c.v=EU.d;fila(W,[{s:m.i,t:.9,b:'alegria'},{s:m.i,t:.05,b:0}],0);return;}                     /* fica de guarda ao lado, olhando para o mesmo lado que ele */
    if(f==='tr'){fila(W,[{s:m.i,t:1.2,b:'alegria'}].concat(m.z?[{s:m.z,t:7,b:'dorme'}]:[{s:m.i,t:5,b:0}]),0);c.t=.5;return;}     /* deita para descansar perto */
    if(f==='cu'){fila(W,[{s:m.i,t:1.1,b:'curioso'},pulinho(W,2,'coracao')],0);return;}                                              /* olha primeiro, depois agradece */
    if(f==='re'){fila(W,[{s:m.i,t:1.5,b:'coracao'},{s:m.i,t:.05,b:0}],0);c.t=.1;return;}                                           /* agradece de longe e volta para o canto dele */
    if(f==='ar'){balaoEu('emocao');fila(W,[pulinho(W,2,'emocao'),pulinho(W,2,'musica')],0);return;}                                /* um susto de brincadeira, e os dois riem */
    fila(W,[{s:m.i,t:1,b:'alegria'},pulinho(W,3,'coracao')],0);}
  /* passos próprios; devolve verdadeiro quando cuidou do quadro */
  function lemPasso(W,c,dt){var r,a,x,y;
    if(c.f==='leva'){c.t-=dt;r=c.t<0?-1:irAte(W,c.p[0],c.p[1],5,ritmo(W).v*1.2,dt);if(!r)return true;para1(W,EU);if(r<0){lemFim(W);return true;}c.f='espera';c.la=1;c.t=18;fila(W,[pulinho(W,2,'nota')],0);return true;}
    if(c.f==='gira'){c.t-=dt;if(c.n>=8||c.t<0){para1(W,EU);c.f='espera';c.t=5;fila(W,[pulinho(W,2,'musica')],0);return true;}
      a=c.a+(c.n+1)*Math.PI/4;r=espacoEu(W)+8;x=EU.x+Math.cos(a)*r;y=EU.y+Math.sin(a)*r*.8;
      if(!pode(W,x,y)||!reto(W,W.x,W.y,x,y)||anda1(W,x,y,ritmo(W).v*1.5,dt))c.n++;return true;}
    if(c.f==='guarda'){c.t-=dt;para1(W);if(c.v!==W.d&&W.st==='para'){W.d=c.v;folha(W);}if(c.t<0||distEu(W)>espacoEu(W)+70){c.f='espera';c.t=2;if(distEu(W)<=espacoEu(W)+70)fila(W,[pulinho(W,1,'nota')],0);}return true;}
    if(c.la){c.t-=dt;para1(W,EU);if(c.t<=0||distEu(W)>420){lemFim(W);return true;}   /* chamou para o lugar: se o treinador for até lá, a plaquinha abre com Correr ou Treinar */
      if(pertoEu(W)&&!MENU&&!JOGO&&!painelAberto()){c.la=0;c.t=8;abreMenu(W);}return true;}
    if(c.jd){c.t-=dt;para1(W,EU);if(c.t>0)return true;lemFim(W);W.cd=0;if(!garden&&gardenReady()&&!gardenChoose(W)&&c.jd++<12){W.vem=c;c.t=.25;}return true;}   /* uma busca de caminho por vez: se outro estava planejando, tenta logo depois */
    return false;}
  function lemFim(W){W.vem=null;W.q=[];W.cur=null;W.cam=null;W.vel=1;semBalao(W);W.st='para';W.tt=1;folha(W);}
  /* LEMBRA_UI_END */
  function passoVem(W,dt){var c=W.vem;if(c.f!=='vai'&&lemPasso(W,c,dt))return;
    if(c.f==='ouve'){c.t-=dt;if(c.t>0)return;grito(W,0,1);encara(W,EU);c.f='vai';c.t=30;
      var re=W.m.pe==='re';fila(W,[{s:W.m.i,t:re?.9:.55,b:re?'duvida':'emocao'},{s:W.m.i,t:.05,b:0}],0);return;}
    if(c.f==='vai'){c.t-=dt;var r=c.t<0?-1:irAte(W,EU.x,EU.y,Math.max(espacoEu(W),c.lem&&c.lem.d||0),ritmo(W).v*(1+Math.min(1,(W.cam?volta1(W,W.cam):0)/500)),dt);if(!r)return;   /* de longe vem correndo */
      if(r<0&&c.t>0&&!W.nada&&(c.p=(c.p||0)+1)<3&&pulaCerca(W,EU.x,EU.y))return;
      para1(W,EU);
      if(c.lem&&r>0&&painelAberto()){c.t=Math.max(c.t,4);return;}   /* com um painel aberto o treinador não veria: espera ao lado até fechar */
      if(c.lem){if(r<0){lemPerdeu(c.lem);lemFim(W);}else lemChega(W,c);return;}
      if(r<0){W.vem=null;fila(W,reacao(W,'duvida',0),4);return;}
      c.f='espera';c.t=14;var e=V3.state(W.m),hl=humorLuta(W);fila(W,(hl&&hl!=='musica'?[{s:W.m.i,t:1.1,b:hl}]:[]).concat(reacao(W,W.m.pe==='ar'||W.m.pe==='ag'?'nota':e&&e.affinity>50?'coracao':'alegria',0)),0);
      if(!MENU&&!JOGO)abreMenu(W);return;}
    c.t-=dt;para1(W,EU);
    if(MENU&&MENU.W===W)c.t=Math.max(c.t,3);
    if(c.t<=0||distEu(W)>espacoEu(W)+(W.nada?230:70)){W.vem=null;W.tt=.6;}}
  /* ---- seguir ---- */
  /* quem mora no Lago também acompanha o treinador (Bruno, 31/12: "todas as atividades... pra TODOS os pokémon"): pula para a margem, anda com a folha de terra
     e, quando se despede em casa, volta para a água. As três folhas de nado submerso têm a versão seca em m.seco; os outros usam a mesma folha, sem a máscara de água. */
  function emTerra(m,sim){if(!m.seco||!!m._agua===!!sim)return;
    if(sim){m._agua={sub:m.sub};Object.keys(m.seco).forEach(function(k){m._agua[k]=m[k];m[k]=m.seco[k];});m.sub=0;}
    else{var a=m._agua;delete m._agua;Object.keys(a).forEach(function(k){m[k]=a[k];});}}
  function poeEmTerra(W,sim){if(!W.m.n&&!nadador(W.m))return;W.nada=!sim;if(sim)W.banho=null;emTerra(W.m,sim);W.imgAt='';W.el.style.backgroundImage='url('+W.m.at[0]+')';W.el.style.backgroundSize=W.m.at[1]+'px '+W.m.at[2]+'px';
    W.r=Math.max(4,(W.m.lw||20)*(W.m.k||1)*.32);W.h=Math.max(22,(W.m.lw||20)*(W.m.k||1)*.95);W.cam=null;W.trilha=[];W.rota=[];folha(W);gradeProxima=null;}
  /* banho: quem mora em terra e sabe nadar (folha própria) entra no Lago, nada um tempo e volta para a margem */
  function nadador(m){var n=nadoDe(m);return !!n&&n.onde==='agua'||deAgua(m)&&!m.sub;}
  /* todos os Pokémon de Água nadam no Lago (Bruno, 31/12: "todos os pokémon de água"): quem não tem folha de nado própria usa a do PMD com a parte de baixo dentro da água
     e, em volta, a ondinha de surfe do Ranger 2 que ele mandou (D.nado.surfe). A largura da onda é a do corpo na linha d'água, lida do próprio quadro, então serve para qualquer espécie. */
  function deAgua(m){return !!(m&&D.nado&&!m.npc&&(m.tipos&&m.tipos.length?m.tipos.indexOf('water')>=0:D.nado.agua[m.id]));}
  /* medidas de cada linha de folha, guardadas por imagem: dois Pokémon da mesma espécie dividem a conta */
  var LINHAG=new Map(),LTELA=null,LFILA=[],LVEZ=0,LBMP={};
  function linhaDagua(m,s,ln,y,c){var k=m.at[0]+'|'+(s[5]||0)+'|'+s[0]+'|'+ln+'|'+y+'|'+c,R=LINHAG.get(k);if(R)return R;var im=imgG(m.at[0]);if(!im.complete||!im.naturalWidth)return [];
    /* de cada quadro: [começo, fim, altura da água]. O corpo é medido logo acima das pontas da onda, para não sobrar fresta de água do lado (Bruno, 31/12); nadadeira já dentro da água e traço fino não contam.
       A altura da água acompanha o quadro: no pulinho ou quando ele se estica o corpo afunda junto, senão os pés sairiam da água (o Politoed parecia em pé na espuma) */
    R=[];LINHAG.set(k,R);
    try{var w=s[0],h=s[1],n=s[2],W0=w*n,cv=LTELA||(LTELA=document.createElement('canvas'));if(cv.width<W0)cv.width=W0;if(cv.height<h)cv.height=h;
      var g=cv.getContext('2d',{willReadFrequently:true}),Q=[],f,i,j,a,b,q,x0;g.clearRect(0,0,W0,h);g.drawImage(LBMP[m.at[0]]||im,0,(s[5]||0)+ln*h,W0,h,0,0,W0,h);var d=g.getImageData(0,0,W0,h).data;   /* só o alfa interessa: d[4*i+3] */
      function linha(j){for(var p=(j*W0+x0)*4+3,z=p+w*4,q=0;p<z;p+=4)if(d[p]>100&&++q>1)return true;return false;}
      function meio(l){l.sort(function(a,b){return a-b;});return l[l.length>>1]||0;}
      for(f=0;f<n;f++){x0=f*w;for(a=0;a<h&&!linha(a);)a++;if(a===h){Q[f]=null;continue;}for(b=h;!linha(b-1);)b--;Q[f]=[a,b,Math.min(y+c,b)-Math.min(c,Math.round((b-a)*.4))];}
      var alto=meio(Q.filter(Boolean).map(function(q){return q[2]-q[0];}))+2;Q.forEach(function(q){if(q&&q[2]-q[0]>alto)q[2]-=Math.min(q[2]-q[0]-alto,Math.round((q[1]-q[0])*.3));});
      for(f=0;f<n;f++){if(!(q=Q[f]))continue;var yf=q[2],de=Math.max(0,yf-10),lw=m.lw||20;x0=f*w;a=-1;b=0;for(i=0;i<w;i++){var t=0;for(j=de;j<yf-4;j++)if(d[(j*W0+x0+i)*4+3]>100)t++;if(t>3){if(a<0)a=i;b=i+1;}}R[f]=a>=0?[a,b,yf]:[Math.round(w/2-lw*.3),Math.round(w/2+lw*.3),yf];}
      var md=meio(R.filter(Boolean).map(function(q){return q[1]-q[0];}));for(f=0;f<n;f++){var z=R[f];if(z&&z[1]-z[0]<md*.5)R[f]=[Math.round((z[0]+z[1]-md*.6)/2),Math.round((z[0]+z[1]+md*.6)/2),z[2]];}
    }catch(e){R.length=0;}return R;}
  function fundoDe(m){var ch=m.ch||24,lw=m.lw||20;return Math.max(3,Math.min(16,Math.round(ch*(ch>lw*1.1?.32:.24))));}
  /* antes de ele entrar na água: mede as folhas de andar e de ficar parado uma linha por vez, nas folgas do navegador, para a entrada não travar a tela */
  function aqueceSurfe(W){var m=W.m,F=D.nado&&D.nado.surfe;if(!F||m.sfq||m.sub||!m.at||nadoDe(m)||!deAgua(m))return;m.sfq=1;imgG(u+F.at);var c=fundoDe(m);
    var im=imgG(m.at[0]),at=m.at[0],vai=function(b){if(b&&b.width)LBMP[at]=b;[m.w,m.i].forEach(function(s){if(s&&s[4])for(var ln=0;ln<8&&ln<s[4].length;ln++)LFILA.push([m,s,ln,s[1]-(s[4][ln]||0)-c,c]);});LFILA.push([at]);if(!LVEZ){LVEZ=1;folgaSurfe();}};
    var pronto=function(){if(window.createImageBitmap)createImageBitmap(im).then(vai,function(){vai();});else vai();};   /* a imagem é aberta fora da linha principal e solta quando a medida acaba */
    if(im.complete&&im.naturalWidth)pronto();else im.addEventListener('load',pronto,{once:true});}
  function folgaSurfe(){var pede=window.requestIdleCallback||function(f){return setTimeout(f,60);};pede(function(z){do{var q=LFILA.shift();if(q&&q.length<2){var b=LBMP[q[0]];if(b){delete LBMP[q[0]];b.close();}}else if(q)linhaDagua(q[0],q[1],q[2],q[3],q[4]);}while(LFILA.length&&z&&z.timeRemaining&&z.timeRemaining()>4);if(LFILA.length)folgaSurfe();else LVEZ=0;},{timeout:300});}
  function tiraSurfe(W){if(!W.sfOn)return;W.sfOn=0;W.sfQ=null;W.el.style.clipPath='';W.sfe.style.display='none';W.renderY=null;}
  /* o que um quadro precisa: linha da onda na folha, meio dela, quanto o corpo desce e o corte do corpo, que segue a curva da onda de um lado ao outro. Feito uma vez por quadro de folha */
  function corteSurfe(q,s,o,F,k){var n=Math.max(F.l0,Math.min(F.l1,q[1]-q[0]+2)),x0=Math.round((q[0]+q[1]-n)/2),h=n/2,sobe=n<18?2:n<28?3:4,y=q[2],l=(y-sobe-7)+'px',p='polygon(-300px -300px,'+(s[0]+300)+'px -300px,'+(s[0]+300)+'px '+l+','+(x0+n)+'px '+l;
    for(var i=6;i>=-6;i--)p+=','+(x0+h+h*i/6).toFixed(1)+'px '+(y-1-sobe*(1-Math.sqrt(1-i*i/36))).toFixed(1)+'px';
    return {n:n,k:k,clip:p+','+x0+'px '+l+',-300px '+l+')',fy:'-'+8*(n-F.l0)+'px',mx:s[0]/2+(x0+(n>>1)-s[0]/2)*k-35,desce:Math.round((s[1]-o-y)*k)};}
  function surfe(W,s,ln,o){var m=W.m,F=D.nado&&D.nado.surfe,on=F&&W.nada&&!W.nd&&!m.sub&&!W.bordo&&!W.pulo&&!(W.alt>0)&&!W.emCasa&&!W.fora&&!(m.n&&W.st==='dorme')&&deAgua(m);
    if(!on){tiraSurfe(W);return 0;}
    if(W.sfS!==s||W.sfL!==ln||!W.sfR.length){var c=fundoDe(m);W.sfS=s;W.sfL=ln;W.sfR=linhaDagua(m,s,ln,s[1]-o-c,c);}
    var k=m.k||1,q=W.sfR[W.f],g=q&&q.g;if(!g||g.k!==k){var lw=m.lw||20;if(!q)q=[Math.round(s[0]/2-lw*.4),Math.round(s[0]/2+lw*.4),s[1]-o-fundoDe(m)];g=corteSurfe(q,s,o,F,k);if(W.sfR[W.f])q.g=g;}
    var e=W.sfe;if(!e){e=W.sfe=document.createElement('i');e.className='surfe';e.style.backgroundImage='url('+u+F.at+')';}
    if(e.parentNode!==camada)camada.appendChild(e);if(!W.sfOn){W.sfOn=1;e.style.display='';W.sfX=null;}
    if(W.sfQ!==g){if(!W.sfQ||W.sfQ.clip!==g.clip)W.el.style.clipPath=g.clip;W.sfQ=g;}
    /* o passo da espuma anda aqui e não numa animação de CSS: só mexe na tela quando muda, 4 vezes por segundo */
    var t=calmo?1:Math.floor(performance.now()/235)&3,x=Math.round(Math.round(W.x+(W.gdx||0)-s[0]/2)+g.mx),y=Math.round(W.y-6),z=Math.round(W.y)+(W.zg||0);
    if(e._t!==t||e._fy!==g.fy){e._t=t;e._fy=g.fy;e.style.backgroundPosition=-70*t+'px '+g.fy;}
    if(W.sfX!==x||W.sfY!==y||W.sfK!==k){W.sfX=x;W.sfY=y;W.sfK=k;e.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+k+')';}
    if(W.sfZ!==z){W.sfZ=z;e.style.zIndex=z;}
    return g.desce;}
  function comecaBanho(W){if(W.nada||W.m.n||!C.m.f||!agua.length||CEU&&CEU.dormir||(W.banhoCd||0)>Date.now()||!nadador(W.m)||!livreP(W))return false;
    var B={m:W.m,r:W.r,h:W.h,nada:true},l=agua.filter(function(c){return Math.hypot(c[0]*T-W.x,c[1]*T-W.y)<420;}).map(function(c){var x=c[0]*T+T/2,y=c[1]*T+T-3;return [Math.hypot(x-W.x,y-W.y)+Math.random()*50,x,y];}).sort(function(a,b){return a[0]-b[0];}),p=null;
    for(var i=0;i<l.length&&!p;i++)if(noMapa(MF,l[i][1],l[i][2])&&pode(B,l[i][1],l[i][2]))p=l[i];
    if(!p)return false;aqueceSurfe(W);W.banhoCd=Date.now()+40000;W.banho={x:p[1],y:p[2],t:16};return true;}
  /* margem mais perto de onde dá para voltar a pé até o ponto em que ele entrou (não vale ilhota) */
  function margemDe(W,ox,oy){var B={m:W.m,r:W.r,h:W.h,nada:false,x:0,y:0},l=terra.map(function(c){var x=c[0]*T+T/2,y=c[1]*T+T-3;return [Math.hypot(x-W.x,y-W.y),x,y];}).sort(function(a,b){return a[0]-b[0];});
    for(var i=0,n=0;i<l.length&&n<8;i++){var x=l[i][1],y=l[i][2];if(!pode(B,x,y)||coberto(x,y)||tapaTrilha(x,y)||perto(W,x,y))continue;n++;B.x=x;B.y=y;if(ox==null||Math.hypot(x-ox,y-oy)<12||busca(B,ox,oy).length)return [x,y];}
    return ox==null?null:[ox,oy];}
  function saiBanho(W){var b=W.banho||{},p=b.l||margemDe(W,b.ox,b.oy);W.banhoCd=Date.now()+45000+Math.random()*60000;if(!p){W.banho={t:4};return;}var x0=W.x,y0=W.y;poeEmTerra(W,1);pingo(x0,y0);saltaPara(W,p[0],p[1]);}
  function passoBanho(W,dt){var b=W.banho,r;b.t-=dt;
    if(!W.nada){if(b.t<=0||CEU&&CEU.dormir){W.banho=null;W.cam=null;para1(W);return true;}
      r=irAte(W,b.x,b.y,44,ritmo(W).v,dt);if(!r)return true;
      if(Math.hypot(b.x-W.x,b.y-W.y)>90){W.banho=null;W.cam=null;para1(W);return true;}
      var o=[W.x,W.y];poeEmTerra(W,0);W.banho={t:24+Math.random()*26,ox:o[0],oy:o[1]};saltaPara(W,b.x,b.y);return true;}
    if(CEU&&CEU.dormir)b.t=Math.min(b.t,0);if(b.t>0)return false;
    if(!b.l){b.l=margemDe(W,b.ox,b.oy);if(!b.l){b.t=4;return false;}W.q=[];W.cur=null;W.trilha=[];semBalao(W);}
    if(b.t>-25&&irAte(W,b.l[0],b.l[1],52,34,dt)===0)return true;
    saiBanho(W);return true;}
  function saltaPara(W,x,y){var d=Math.hypot(x-W.x,y-W.y);W.cam=null;W.q=[];W.cur=null;semBalao(W);W.d=dirDe(x-W.x,y-W.y);W.pulo={x0:W.x,y0:W.y,x1:x,y1:y,t:0,dur:.45+Math.max(0,d-60)/260};}
  /* chega o mais perto que der nadando e pula para um ponto livre ao lado do treinador */
  function saiDaAgua(W,dt){if(irAte(W,EU.x,EU.y,34,64,dt)===0)return;
    var x0=W.x,y0=W.y,m=null,md=1e9;poeEmTerra(W,1);
    for(var g=14;g<=110;g+=8)for(var k=0;k<16;k++){var a=k*Math.PI/8,x=EU.x+Math.cos(a)*g,y=EU.y+Math.sin(a)*g,d=Math.hypot(x-x0,y-y0)+g*.6;if(d<md&&pode(W,x,y)&&!coberto(x,y)&&reto(EU,EU.x,EU.y,x,y)){md=d;m=[x,y];}}
    if(!m)m=[EU.x,EU.y];pingo(x0,y0);saltaPara(W,m[0],m[1]);}
  /* despediu-se no Lago: anda até a margem e pula de volta na água */
  function voltaAgua(W,dt){var M=W.mergulha;
    if(!M.x){var B={m:W.m,r:W.r,h:W.h,nada:true},bd=1e9;agua.forEach(function(c){var x=c[0]*T+T/2,y=c[1]*T+T-3,d=Math.hypot(x-W.x,y-W.y);if(d<bd&&pode(B,x,y)){bd=d;M.x=x;M.y=y;}});if(!M.x){M.x=W.x;M.y=W.y;}M.t=14;}
    M.t-=dt;var r=M.t<0||M.perto?1:irAte(W,M.x,M.y,46,ritmo(W).v,dt);if(!r)return;
    W.mergulha=null;var x=M.x,y=M.y;poeEmTerra(W,0);saltaPara(W,x,y);}
  function segue(W){if(!EU)return;if(COMP&&COMP!==W)solta(COMP);if(!V3.follow(W.m))return;
    largaTudo(W);W.vem=null;W.casa=null;W.saiPor=null;W.est=0;W.segue=1;W.ocio=0;COMP=W;EU.rastro=[];
    encara(W,EU);fila(W,reacao(W,'coracao',0),0);salvaV3();}
  function solta(W){if(!W||!W.segue)return;
    if(JOGO&&JOGO.W===W)acabaJogo();
    var volta=V3.release(W.m),r=V3.state(W.m);W.segue=0;W.vem=null;if(COMP===W)COMP=null;largaTudo(W);
    if(r&&r.area===r.home&&daCamaAtual)daCamaAtual(W);
    fila(W,reacao(W,'nota',0),6);
    if(W.m.n&&volta&&!W.nada)W.mergulha={};   /* quem é do Lago volta para a água */
    if(!volta){   /* grande demais para as trilhas de volta: some aos poucos e já está em casa */
      W.fora=1;W.el.style.transition='opacity 1.2s 1.2s';W.el.style.opacity='0';V3.sendHome(W.m);var sc=sceneSerial;setTimeout(function(){if(sc===sceneSerial&&ws.indexOf(W)>=0)removeMoradorV3(W);},2600);}
    salvaV3();}
  function companheiroVai(nome){if(DESC)return;var m=null;D.mons.some(function(x){if(V3.following(x)){m=x;return true;}return false;});if(!m)return;
    if(!GEN||!V3.joins(m)){if(!V3.release(m))V3.sendHome(m);return;}V3.accompany(m,nome);}
  function poeCompanheiro(){if(!COMP||!EU)return;var W=COMP,g=espacoEu(W),v=DIR[EU.d],n=Math.hypot(v[0],v[1]);
    W.x=Math.max(8,Math.min(D.w-8,EU.x-v[0]/n*g));W.y=Math.max(24,Math.min(D.h-4,EU.y-v[1]/n*g));W.d=EU.d;W.alt=0;EU.rastro=[];W.cam=null;W.ocio=0;W.st='para';folha(W);desenha(W);}
  function passoSegue(W,dt){
    if(W.nada){if(W.st==='fila'){if(W.tt<=0)proximo(W);return;}if(EU.nav||EU.pulo){if(irAte(W,EU.x,EU.y,48,90,dt))para1(W,EU);return;}saiDaAgua(W,dt);return;}   /* com o treinador na lancha, vai nadando do lado */
    if(W.bordo){EU.rastro=[];if(W.st==='anda')para1(W);if(W.st==='para'&&W.f){W.f=0;W.ft=0;}if(W.d!==EU.d){W.d=EU.d;if(W.st==='para'||W.st==='fila'&&W.lin===8)folha(W);}
      if(W.st==='fila'){if(W.tt<=0)proximo(W);}else if(W.st!=='para'){W.st='para';folha(W);}
      W.ocio=(W.ocio||0)+dt;if(W.ocio>(W.proxOcio||9)&&W.st==='para'){W.ocio=0;W.proxOcio=9+Math.random()*10;fila(W,reacao(W,sorteia(['nota','alegria']),0),0);}return;}
    if(W.mergulha&&!EU.nav)W.mergulha=null;   /* o treinador desceu antes de ele chegar na água */
    if(EU.nav&&W.m.n&&!cabe(W)){EU.rastro=[];if(!W.mergulha){W.q=[];W.cur=null;semBalao(W);W.ilhado=0;W.mergulha={};}voltaAgua(W,dt);return;}   /* quem é do Lago e não cabe no casco pula na água e vai nadando do lado */
    if(EU.nav&&cabe(W)&&BARCO.v<6){var db=Math.hypot(W.x-BARCO.x,W.y-BARCO.y);   /* a lancha está parada por perto: pula para a proa */
      if(db<125){var as=assento();W.cam=null;if(W.st!=='anda'){W.q=[];W.cur=null;semBalao(W);}W.d=dirDe(as[0]-W.x,as[1]-W.y);W.pulo={x0:W.x,y0:W.y,x1:as[0],y1:as[1],t:0,bordo:1};return;}
      if(!W.semRota||W.semRota!==Math.round(BARCO.x+BARCO.y)){var ri=irAte(W,BARCO.x,BARCO.y,110,96,dt);if(ri>=0)return;W.semRota=Math.round(BARCO.x+BARCO.y);}}
    if(EU.nav||EU.pulo||W.ilhado&&distEu(W)>espacoEu(W)+20){EU.rastro=[];if(W.st==='anda'||W.cam){W.cam=null;para1(W);}if(W.st==='para')para1(W,EU);else if(W.st==='fila'&&W.tt<=0)proximo(W);else if(W.st==='acao'&&W.volta>=W.vezes){W.st='para';folha(W);}return;}   /* o treinador está na lancha ou do outro lado da água: espera na margem, olhando para ele */
    W.ilhado=0;
    var R=EU.rastro||(EU.rastro=[]),g=espacoEu(W),de=distEu(W),L=0,x=W.x,y=W.y;
    if(de<=g)R.length=0;
    R.forEach(function(p){L+=Math.hypot(p[0]-x,p[1]-y);x=p[0];y=p[1];});L+=Math.hypot(EU.x-x,EU.y-y);
    var longe=de>g&&L>g+(W.st==='anda'?0:5);
    if(longe){
      if(W.st==='fila'&&de<g+30&&!EU.anda){if(W.tt<=0)proximo(W);return;}   /* termina a reação se o treinador está parado */
      if(W.st!=='anda'){W.q=[];W.cur=null;W.st='para';semBalao(W);}
      W.ocio=0;W.parou=0;
      var v=Math.min(130,Math.max(40,56+(L-g-6)*2.5)),anda=v*dt;
      for(var k=0;k<4&&anda>.01;k++){var p=R[0]||[EU.x,EU.y],d=Math.hypot(p[0]-W.x,p[1]-W.y),q=Math.min(d,anda);anda1(W,p[0],p[1],q/dt,dt);W.vel=Math.max(1,Math.min(2.4,v/30));anda-=q;if(q>=d-.01&&R.length)R.shift();else break;}
      return;}
    if(W.st==='anda'){W.parou=(W.parou||0)+dt;if(W.parou>.12){para1(W);W.parou=0;}return;}
    if(W.st==='fila'){if(W.tt<=0)proximo(W);return;}
    if(W.st==='acao'){if(W.volta>=W.vezes){W.st='para';folha(W);}return;}
    if(W.st==='dorme')return;
    if(W.st!=='para'){W.st='para';folha(W);}
    /* parado do lado do treinador: olha para ele e de vez em quando faz alguma coisa */
    var antes=W.ocio||0;W.ocio=antes+dt;if(antes<1.2&&W.ocio>=1.2)para1(W,EU);
    if(W.ocio>(W.proxOcio||7)){W.proxOcio=W.ocio+7+Math.random()*7;var r=Math.random();
      if(W.m.pe==='tr'&&W.ocio>22&&W.m.z){W.st='dorme';folha(W);}
      else if(W.m.x.length&&r<.55){W.ac=sorteia(W.m.x);W.st='acao';folha(W);W.vezes=1+(W.ac[2]<=6?1:0);}
      else{para1(W,EU);var e=V3.state(W.m);fila(W,reacao(W,e&&e.affinity>50?sorteia(['coracao','nota']):sorteia(['nota','alegria']),0),0);}}
    if(W.ocio<.2)W.proxOcio=7+Math.random()*4;}
  function passoJunto(W,dt){
    if(!EU&&(W.segue||W.vem||W.brinca)){W.vem=null;W.brinca=0;W.enc=null;if(W.segue)solta(W);return;}
    if(correndo()&&JOGO.W===W){correPokemon(JOGO,W,dt);return;}
    if(W.pulo){var u1=W.pulo;if(u1.bordo){if(!EU||!EU.nav)u1.bordo=0;else{var a1=assento();u1.x1=a1[0];u1.y1=a1[1];}}u1.t=Math.min(1,u1.t+dt/(u1.dur||.45));W.x=u1.x0+(u1.x1-u1.x0)*u1.t;W.y=u1.y0+(u1.y1-u1.y0)*u1.t;W.alt=Math.sin(u1.t*Math.PI)*24;if(W.st!=='anda'){W.st='anda';folha(W);}if(u1.t>=1){W.pulo=null;W.alt=0;if(u1.bordo)sobeBordo(W);else if(molha(W.x,W.y-1))pingo(W.x,W.y);if(W.nada&&!W.segue){W.st='para';W.tt=1;folha(W);}else if(W.nada)folha(W);}return;}
    if(W.mergulha){if(W.st==='fila'){if(W.tt<=0)proximo(W);return;}voltaAgua(W,dt);return;}
    if(W.voa&&W.alt>0){W.alt=Math.max(0,W.alt-60*dt);if(!W.alt)W.pousos=1;}
    if(W.segue&&!W.vem&&!W.brinca){passoSegue(W,dt);return;}
    if(W.vem&&W.vem.mem&&!lemCabe(W)){lemFim(W);return;}
    if(W.st==='fila'){if(W.tt<=0)proximo(W);return;}
    if(W.st!=='para'&&W.st!=='anda'){W.st='para';folha(W);}
    if(W.enc)passoEnc(W,dt);else if(W.brinca)passoBrinca(W,dt);else passoVem(W,dt);}
  /* ---- brincar: o treinador joga a bolinha, o Pokémon busca do jeito dele e traz de volta ----
     w: mira, espera, corre, foge, volta, rebate; voo: a bolinha no ar; leva: quem está com ela ('eu', 'ele' ou o chão) */
  function brincar(W){if(!EU)return;acabaJogo();largaTudo(W);W.vem=null;W.brinca=1;
    var b=document.createElement('i');b.className='bolinha';camada.appendChild(b);var s=document.createElement('i');s.className='sombra bola';camada.appendChild(s);
    JOGO={W:W,w:'mira',n:0,t:45,el:b,sb:s,leva:'eu',x:EU.x,y:EU.y,z:0,dica:pilula('dica-jogo')};encara(W,EU);diz('Toque onde quer jogar');}
  function diz(t,fim){if(!JOGO)return;var d=JOGO.dica;d.innerHTML=icoItem(JOGO.w==='treino'?'punho':JOGO.w==='corrida'?'asa':JOGO.w==='encontro'?'goma':'bola')+'<span role="status"></span>';d.querySelector('span').textContent=t;
    if(!fim){var b=document.createElement('button');b.type='button';b.textContent='Parar';b.addEventListener('click',function(){acabaJogo();});d.appendChild(b);}JOGO.lg=0;}
  function acabaJogo(){if(!JOGO)return;var J=JOGO,W=J.W;JOGO=null;if(J.el)J.el.remove();if(J.sb)J.sb.remove();J.dica.remove();if(J.A)J.A.ocupado=0;if(J.w==='corrida')limpaCorrida(J);if(J.w==='encontro')limpaEnc(J);
    W.brinca=0;W.cam=null;W.vel=1;if(W.st==='anda'||W.st==='fila'&&W.perfil){W.st='para';W.q=[];W.cur=null;W.perfil=0;semBalao(W);W.tt=1.5;if(ws.indexOf(W)>=0)folha(W);}
    if(W.segue&&EU){EU.rastro=[];W.ocio=0;}salvaV3();}
  function coberto(x,y){return C.objs.some(function(o){var t=D.tam[o[0]];return (o[3]|0)>y&&x>o[1]+2&&x<o[1]+t[0]-2&&y>o[2]+4&&y<o[2]+t[1];});}   /* atrás de uma copa ou de um telhado */
  function joga(tx,ty){var J=JOGO;if(!J||J.w!=='mira'||!EU)return;var W=J.W;
    var dx=tx-EU.x,dy=ty-EU.y,dd=Math.hypot(dx,dy)||1,L=Math.max(34,Math.min(170,dd)),x=Math.max(22,Math.min(D.w-22,EU.x+dx/dd*L)),y=Math.max(40,Math.min(D.h-16,EU.y+dy/dd*L)),l=W.nada?agua:terra,m=null,md=1e9;
    /* cai no chão (ou na água, para quem nada) mais perto de onde ele tocou, num lugar aonde o Pokémon chega */
    if(!pode(W,x,y)||coberto(x,y)){l.forEach(function(c){var px=c[0]*T+T/2,py=c[1]*T+T-3,q=Math.hypot(px-x,py-y);if(q<md&&!coberto(px,py)&&(pode(W,px,py)||!W.nada&&pode(EU,px,py)&&q+14<md)){md=q;m=[px,py];}});if(!m)return;x=m[0];y=m[1];}
    var c=caminhoAte(W,x,y),f=c[c.length-1];if(f&&Math.hypot(f[0]-x,f[1]-y)>18){x=f[0];y=f[1];}
    /* do outro lado de uma cerca ele daria uma volta enorme: a bolinha bate e fica do lado de cá */
    if(!W.nada&&volta1(W,c)>Math.hypot(x-W.x,y-W.y)*2+90){for(var q=.95;q>.15;q-=.05){var qx=EU.x+dx/dd*L*q,qy=EU.y+dy/dd*L*q;if(reto(EU,EU.x,EU.y,qx,qy)){x=qx;y=qy;break;}}if(q<=.15){x=EU.x+DIR[EU.d][0]*4;y=EU.y+4;}}
    J.w='espera';J.tc=14;J.at=ritmo(W).a+.25;J.leva='ar';J.bx=x;J.by=y;W.cam=null;
    EU.rota=[];EU.d=dirDe(x-EU.x,y-EU.y);desenhaEu();lanca(EU.x+DIR[EU.d][0]*8,EU.y-2,14,x,y,46);
    diz(apelido(W)+(W.nada?' vai pegar na água':' vai buscar'));}
  function lanca(x0,y0,z0,x1,y1,alto){var J=JOGO,d=Math.hypot(x1-x0,y1-y0);J.voo={x0:x0,y0:y0,z0:z0,x1:x1,y1:y1,t:0,dur:.38+d/330,alto:alto*Math.min(1,.45+d/200),q:0};}
  function som(n,v){somCurto('img/reserva/som/sfx/'+n+'.mp3',v,9000,.95+Math.random()*.1);}
  function passoJogo(dt){var J=JOGO;if(!J)return;var W=J.W;
    if(!EU||ws.indexOf(W)<0||W.fora){acabaJogo();return;}
    if(J.w==='encontro'){passoEncontro(J,dt);if(JOGO===J)poeDica(J);return;}
    if(J.w==='treino'||J.w==='corrida'){(J.w==='treino'?passoTreino:passoCorrida)(J,W,dt);if(JOGO===J)poeDica(J);return;}
    if(J.voo){var v=J.voo;v.t+=dt;var p=Math.min(1,v.t/v.dur);J.x=v.x0+(v.x1-v.x0)*p;J.y=v.y0+(v.y1-v.y0)*p;J.z=v.z0*(1-p)+Math.sin(p*Math.PI)*v.alto;
      if(p>=1){J.z=0;
        if(v.fim){J.voo=null;v.fim();if(JOGO!==J)return;}
        else if(W.nada){J.voo=null;J.leva='chao';pingo(J.x,J.y);som('bola-pega',.1);}
        else{som('bola-quica',.14/(v.q+1));if(v.q<2){J.voo={x0:v.x1,y0:v.y1,z0:0,x1:v.x1,y1:v.y1,t:0,dur:.3-.09*v.q,alto:11-7*v.q,q:v.q+1};}else{J.voo=null;J.leva='chao';}}}}
    else if(J.leva==='eu'){var e=DIR[EU.d];J.x=EU.x+e[0]*8;J.y=EU.y+(e[1]<0?-1:1);J.z=11;}
    else if(J.leva==='ele'){var o=DIR[W.d],k=W.m.k||1;J.x=W.x+o[0]*(W.m.lw||20)*k*.42;J.y=W.y+(o[1]<0?-1:1);J.z=(W.m.ch||24)*k*(W.nada?.12:.24)-(o[1]>0?3:0);}
    J.el.style.transform='translate3d('+Math.round(J.x-8)+'px,'+Math.round(J.y-J.z-12)+'px,0)';J.el.style.zIndex=J.z>20&&J.voo?9000:Math.round(J.y+(J.leva==='ele'||J.leva==='eu'?0:-2));
    J.sb.style.transform='translate3d('+Math.round(J.x-12)+'px,'+Math.round(J.y-4)+'px,0) scale(.5)';J.sb.style.opacity=J.leva==='eu'||J.leva==='ele'||W.nada&&!J.voo?0:.28;
    J.t-=dt;if(J.t<=0&&J.w==='mira'){acabaJogo();return;}
    poeDica(J);}
  function poeDica(J){J.dica.style.transformOrigin='50% 0';J.dica.style.transform='translate3d('+(vx0+vw/2).toFixed(1)+'px,'+(vy0+8/S).toFixed(1)+'px,0) translate(-50%,0) scale('+(1/S).toFixed(4)+')';}
  /* ---- treino jogável do Dojo (Bruno, 31/12; conceito aprovado em imagem) ----
     Perto do caixote ou da pedra a plaquinha oferece Treinar no lugar de Brincar. O punho dos balões do PMD vai clareando em cima dele: tocar quando brilha é golpe forte;
     cedo ou tarde é fraco (vale meio), sem castigo. A Nature muda o ritmo do punho; o porte também, e quantos golpes fortes quebram o alvo (grande: lento, 2; pequeno: rápido, 5).
     f: vai, punho, golpe, fim; pt: tempo do punho; feito: golpes que já valeram */
  function golpesDe(W){var p=(W.m.ch||24)*(W.m.lw||20)*(W.m.k||1)*(W.m.k||1);return /golett|golurk/i.test((W.m.id||'')+' '+W.m.r+' '+(W.m.diarySpecies||''))||p>=1200?2:p<600?5:3;}
  function alvoPerto(W){if(!EU||!D.cenas.dojo||C!==D.cenas.dojo||!W.m.ba||W.nada)return null;var m=null,md=1e9;
    ALVOS_Q.forEach(function(A){if(A.quebrado||A.ocupado||!A.deco&&(!A.d||!A.d.isConnected))return;var q=QUEBRA[A.tipo];
      if(Math.min(Math.hypot(W.x-A.x,W.y-A.y),Math.hypot(EU.x-A.x,EU.y-A.y))>92)return;
      [-1,1].forEach(function(l){var x=A.x+l*(q[0]*.38+10+(W.m.lw||20)*(W.m.k||1)/2),d=Math.hypot(x-W.x,A.y-W.y);if(d>=md||d>150||!pode(W,x,A.y))return;
        md=d;m={x:x,y:A.y,l:l,A:A,larg:q[0],alt:q[1]};});});
    return m;}
  function treinar(W){var q=alvoPerto(W);if(!q||!EU)return;acabaJogo();lemSolta();largaTudo(W);preparaG(W);W.vem=null;W.brinca=1;q.A.ocupado=1;var R=ritmo(W);
    JOGO={W:W,w:'treino',f:'vai',q:q,A:q.A,n:golpesDe(W),feito:0,certos:0,tc:14,t:60,carga:{2:1.15,3:.9,5:.6}[golpesDe(W)]*(.85+R.a*.35),brilho:.26+R.a*.2,dica:pilula('dica-jogo')};diz(apelido(W)+' vai treinar');
    /* quem estiver parado no lugar do golpe sai andando; o treinador também abre espaço */
    ws.forEach(function(O){if(O===W||O.eu||O.fora||O.luta||O.treinando||O.emCasa||O.indo||O.viagem||O.segue||O.vem||O.brinca||O.cena||O.m.npc||O.voa&&O.alt>0||O.saiArena||O.st==='vai'||Math.hypot(O.x-q.x,O.y-q.y)>(O.r+W.r)*1.6)return;
      saiDaArena(O,function(x,y){return Math.hypot(x-q.x,y-q.y)>80;});});
    EU.rota=[];if(Math.hypot(EU.x-q.x,EU.y-q.y)<30||Math.hypot(EU.x-q.A.x,EU.y-q.A.y+8)<28){var p=null,pd=1e9;for(var k=0;k<16;k++)for(var g=16;g<=64;g+=8){var a=k*Math.PI/8,x=EU.x+Math.cos(a)*g,y=EU.y+Math.sin(a)*g;if(g<pd&&Math.hypot(x-q.x,y-q.y)>=32&&Math.hypot(x-q.A.x,y-q.A.y+8)>=38&&pode(EU,x,y)&&!coberto(x,y)){pd=g;p=[x,y];}}
      if(p)EU.rota=caminho(EU,p[0],p[1],{});}}
  function vaiTreinar(J,W,dt){J.tc-=dt;var q=J.q,r=J.tc<0?-1:irAte(W,q.x,q.y,3,ritmo(W).v,dt);if(!r)return;
    if(r<0||Math.hypot(W.x-q.x,W.y-q.y)>9){acabaJogo();fila(W,reacao(W,'duvida',0),4);avisoJogo(apelido(W)+' não conseguiu chegar lá',1);return;}
    W.x=q.x;W.y=q.y;W.vel=1;W.d=q.l<0?2:6;W.perfil=1;if(!EU.anda){EU.d=dirDe(W.x-EU.x,W.y-EU.y);desenhaEu();}espera1(W);J.f='punho';J.pt=-.5;J.q0=-1;diz('Toque quando o punho brilhar');}
  function espera1(W,b){W.q=[{s:W.m.i,t:1e4,b:b}];W.st='fila';W.cdFim=8;proximo(W);}
  /* quadros do punho: 0 a 3 clareando, 4 brilha, 5 a 7 apagando */
  function quadroPunho(J){var p=J.pt;if(p<0)return 0;if(p<J.carga)return Math.min(3,Math.floor(p/J.carga*4));p-=J.carga;if(p<J.brilho)return 4;p-=J.brilho;return p<.24?5+Math.floor(p/.08):8;}
  function passoTreino(J,W,dt){if(J.f==='vai')return;J.t-=dt;
    if(J.t<=0||distEu(W)>230){acabaJogo();return;}
    if(J.f==='punho'){J.pt+=dt;var k=quadroPunho(J);if(k===8){J.pt=-.25-Math.random()*.45;k=0;}
      if(!W.bl||!J.ic||!J.ic.isConnected){balao(W,'raiva',1);J.ic=W.bl.querySelector('.ico');J.ic.style.animation='none';J.q0=-1;}
      if(k!==J.q0){J.q0=k;J.ic.style.backgroundPosition=(-16*k)+'px -64px';W.bl.classList.toggle('brilha',k===4);}
      return;}
    J.tg-=dt;if(J.tg>0)return;
    if(J.f==='golpe'){if(J.feito>=J.n){J.f='fim';J.tg=.7;return;}espera1(W);J.f='punho';J.pt=-.15-Math.random()*.35;J.ic=null;return;}
    var c=J.certos,b=V3.play(W.m)||'alegria',perfeito=J.toques===J.certos;diarioEvento('train',[W.m],ATUAL);W.perfil=0;acabaJogo();encara(W,EU);balaoEu('nota');
    fila(W,reacao(W,b==='sono'?'sono':'coracao',0),6);avisoJogo((perfeito?'Perfeito! ':'Quebrou! ')+(c===1?'1 golpe':c+' golpes')+' na hora certa',1);}
  function bate(){var J=JOGO;if(!J||J.w!=='treino'||J.f!=='punho'||J.pt<0)return;
    var W=J.W,p=J.pt-J.carga,forte=p>=-.05&&p<=J.brilho+.08,q=J.q;J.toques=(J.toques||0)+1;J.t=60;J.feito+=forte?1:.5;if(forte)J.certos++;var ult=J.feito>=J.n,falta=Math.ceil(J.n-J.feito);
    var tpq=ult&&tipoG(W);semBalao(W);if(W.bl)W.bl.classList.remove('brilha');J.f='golpe';J.tg=dur(W.m.ba)+(forte?.25:.7);W.cur=null;W.q=tpq?passosG(W,{A:q.A,tp:tpq,fim:function(){J.tg=.2;}}).concat([{s:W.m.i,t:1e4,b:forte?0:'suor'}]):[{s:W.m.ba,n:1,g:{soco:1,A:q.A},alvo:[q.A.x+q.l*q.larg*(forte?.2:.42),q.A.y-q.alt*.52],aq:q.A,ult:ult,forte:forte},{s:W.m.i,t:1e4,b:forte?0:'suor'}];if(tpq)J.tg=8;W.st='fila';proximo(W);
    diz(ult?(forte?'Na hora!':'Quase!'):forte?'Na hora! '+(falta===1?'Falta 1':'Faltam '+falta):p<0?'Cedo demais, espere brilhar':'Passou da hora, toque no brilho');}
  mapa.addEventListener('pointerdown',function(e){if(JOGO&&JOGO.w==='treino'&&e.isPrimary!==false&&!(e.button>0)&&!(e.target.closest&&e.target.closest('.acoes')))bate();});
  /* ---- corrida curta do Campo (Bruno, 31/12; conceito aprovado em imagem) ----
     Correr, em qualquer ponto do Campo: os barris aparecem, ele vai na frente e espera na bandeira da Poké Bola; a corrida começa quando o treinador chega lá.
     Os dois correm sozinhos até a quadriculada. O único comando é o toque (ou espaço), que faz o treinador pular: perto do barril dá impulso, bater só atrasa. Ganhar ou perder vale a mesma amizade.
     f: largada, linha, corre, fim; eu e po: {x, alt, pt: tempo do salto, trop: tropeço, imp: impulso, ch: hora da chegada}. A pista (largada, chegada, eixo e barris) vem de cenas.campo.corrida (tools/corrida_campo.py). */
  var VELOZ=null,VELOZ_P=null,SALTO=.62;
  function velozes(){if(!VELOZ_P)VELOZ_P=fetch(u+'velocidade.json').then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(v){VELOZ=v;}).catch(function(){VELOZ_P=null;});}
  function correndo(){return !!JOGO&&JOGO.w==='corrida'&&JOGO.f!=='largada';}
  function podeCorrer(W){return !!(C&&C.corrida&&!W.nada&&W.m.w&&V3.joins(W.m));}
  function eixoPista(x){var e=C.corrida.eixo,i=1;while(i<e.length-1&&x>e[i][0])i++;var a=e[i-1],b=e[i],t=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));return a[1]+(b[1]-a[1])*t;}
  function raia(W,x){return eixoPista(x)+(W.eu?11:-7);}
  function naPista(x,y){return !!JOGO&&JOGO.w==='corrida'&&!!C.corrida&&x>C.corrida.l-24&&x<C.corrida.c+34&&Math.abs(y-eixoPista(x)-2)<24;}
  /* Vale para qualquer espécie e qualquer Nature (Bruno, 31/12): Speed base e peso das 1.025 espécies e formas (velocidade.json), com os 10% que a Nature dá ou tira da Speed nos jogos.
     A Speed vira de 76 a 87 px/s. Muito pesado e lento não pula: passa empurrando o barril. Sem os números, vale o porte da folha. O jeito de correr é próprio de cada Nature (JEITO). */
  var MAIS_VEL=/^(Timid|Hasty|Jolly|Naive)$/,MENOS_VEL=/^(Brave|Relaxed|Quiet|Sassy)$/;
  function fichaDe(W){var v=VELOZ&&(VELOZ.id[W.m.dex?'':W.m.id]||VELOZ.dex[+W.m.dex||0]),g=golpesDe(W);if(!v||!v[0])v=[{2:45,3:75,5:90}[g],g===2?1500:0];
    var s=v[0]*(MAIS_VEL.test(W.m.nature)?1.1:MENOS_VEL.test(W.m.nature)?.9:1);return {v:76+Math.max(0,Math.min(11,(s-30)*.11)),pesado:v[1]>=900&&v[0]<=60||v[1]>=1500&&v[0]<=75};}
  /* Os 25 jeitos de correr (Bruno, 31/12: "Criar os 25 jeitos"). Só mudam o ritmo, o salto, as paradas e para onde ele olha: servem para qualquer folha.
     larga: atraso na largada (negativo sai antes do "Já"); erra: chance de tropeçar; alto e dur: altura e tempo do salto; antes: segundos antes do barril em que pula; cai: quanto o tropeço pesa.
     v(c,J,f,p): ritmo do momento. c = ele, f = quantos px está na frente do treinador, p = 0 a 1 da pista; c.falta = px até o barril. Pode pedir uma parada com pausa(). */
  var JEITO={
    Hasty:   {larga:-.25,erra:.24,afoba:1,v:function(c,J,f,p){return p<.2?1.12:.98;}},                                  /* queima a largada e dispara */
    Jolly:   {erra:.1,pulinho:1,v:function(){return 1.01;}},                                                   /* vai aos pulinhos entre os barris */
    Naive:   {erra:.08,copia:1,v:function(){return 1.02;}},                                                    /* pula quando você pula, na hora certa ou não */
    Rash:    {erra:.36,afoba:1,v:function(){return 1.04;}},                                                            /* tudo de uma vez, sem medir o salto */
    Brave:   {erra:.1,alto:28,v:function(c){return c.falta<45?1.18:.94;}},                                     /* acelera para cima de cada barril */
    Adamant: {erra:0,ombro:1,v:function(){return .95;}},                                                       /* não desvia: leva o barril no ombro */
    Bold:    {erra:.12,antes:.19,alto:26,v:function(c,J,f,p){return p>.72?1.14:.97;}},                         /* pula no último instante e aperta no final */
    Relaxed: {larga:.5,erra:.1,cai:.5,v:function(){return 1.07;}},                                             /* sai sem pressa e não se abala com tropeço */
    Lax:     {erra:.14,raspa:1,alto:15,v:function(c,J,f,p){if(!c.fez&&p>c.sorte){c.fez=1;pausa(c,.8,0,'sono');}return 1.07;}},   /* boceja no caminho e raspa nos barris */
    Calm:    {erra:0,v:function(){return 1;}},                                                                 /* mesmo ritmo do começo ao fim, sem errar */
    Quiet:   {erra:.05,quieto:1,v:function(c,J,f,p){return p>.8?1.16:lado(f+20,.8,1.08);}},                    /* vem calado atrás de você e passa no fim */
    Careful: {erra:0,alto:26,v:function(c){return c.falta<40&&c.falta>0&&c.pt<0?.62:1.1;}},                    /* freia antes de cada barril */
    Serious: {erra:.05,v:function(c,J){if(J.perf>(c.viu||0)){c.viu=J.perf;c.imp=.36;}return .95;}},             /* responde a cada salto perfeito seu */
    Modest:  {erra:.08,v:function(c,J,f,p){return p<.5?.93:1.1;}},                                             /* esconde o jogo até a metade */
    Gentle:  {erra:.08,v:function(c,J,f){if(J.eu.trop>0&&!c.espera&&f>4){c.espera=1;balao(J.W,'duvida');}if(c.espera&&f<8){c.espera=0;semBalao(J.W);}return c.espera?.3:1.01;}},   /* espera quando você tropeça */
    Mild:    {erra:.1,v:function(c,J,f,p){if(!c.fez&&p>c.sorte){c.fez=1;pausa(c,.7,4,'alegria');}return f>40?.92:1.04;}},     /* para e olha a beira da trilha */
    Docile:  {erra:.05,v:function(c,J,f){return lado(f,.84,1.1);}},                                            /* corre do seu lado o tempo todo */
    Hardy:   {erra:.12,cai:.7,volta:.5,v:function(c){return .95+.024*c.k;}},                                   /* cresce a cada barril e levanta mais forte */
    Timid:   {larga:.3,erra:.1,v:function(c,J,f){if(!c.k&&c.falta<34&&c.pt<0){if(!c.fez){c.fez=1;balao(J.W,'suor');some(J.W,1);}return .5;}return Math.abs(f)<26?1.12:1.02;}},   /* hesita no primeiro barril e foge quando você encosta */
    Bashful: {larga:.12,erra:.1,v:function(c,J,f,p){if(f<-3)c.atras=1;else if(c.atras&&f>5&&(c.fez||0)<2&&p<.9){c.atras=0;c.fez=(c.fez||0)+1;pausa(c,.42,4,'suor');}return 1.05;}},    /* fica sem graça ao te passar */
    Lonely:  {erra:.1,v:function(c,J,f,p){if(f>46&&p<.92&&(c.fez||0)<2){c.fez=(c.fez||0)+1;pausa(c,2,6,'duvida',8);}return f<-26?1.16:1.02;}},     /* não gosta de ficar longe: volta o olhar e espera, ou corre atrás */
    Naughty: {erra:.16,fecha:1,v:function(){return 1.01;}},                                                    /* entra na sua raia: fecha o caminho na frente ou cola atrás */
    Impish:  {erra:.14,v:function(c,J,f,p){if(f>30&&p>.2&&p<.9&&(c.fez||0)<c.vezes){c.fez=(c.fez||0)+1;pausa(c,1.1,6,'nota',8);}return 1.03;}},    /* para, provoca e espera você chegar */
    Sassy:   {erra:.08,alto:36,dur:.8,pose:1,v:function(){return 1.02;}},                                      /* salto alto de exibição, olhando para você */
    Quirky:  {erra:.12,v:function(c){if(c.humorK!==c.k){c.humorK=c.k;c.humor=sorteia(['corre','lento','pulinho','costas','normal'].filter(function(h){return h!==c.humor;}));}return {corre:1.15,lento:.88}[c.humor]||1.02;}}   /* muda de ideia a cada barril */
  };
  var JEITO_FAM={ag:'Jolly',fi:'Bold',tr:'Calm',cu:'Careful',ge:'Gentle',re:'Timid',ar:'Impish'};   /* sem Nature marcada, vale a família */
  function jeitoDe(m){return JEITO[m.nature]||JEITO[JEITO_FAM[m.pe]]||JEITO.Hardy;}
  function lado(f,min,max){return Math.max(min,Math.min(max,(1-f*.012)*78/JOGO.v));}   /* ritmo que segura a distância do treinador */
  function pausa(c,t,d,b,ate){c.para=t;c.olha=d;c.ate=ate;balao(JOGO.W,b);}
  function some(W,t){setTimeout(function(){semBalao(W);},t*1000);}
  function correr(W){if(!EU||!podeCorrer(W))return;velozes();acabaJogo();limpaCenas();largaTudo(W);W.vem=null;W.brinca=1;var K=C.corrida;
    JOGO={W:W,w:'corrida',f:'largada',t:75,tc:40,b:[],dica:pilula('dica-jogo'),lp:0,perf:0,copia:0};
    K.b.forEach(function(x){var par=[-7,11].map(function(d){var e=document.createElement('i'),y=Math.round(eixoPista(x)+d);e.className='barril-pista';e.style.transform='translate3d('+(x-8)+'px,'+(y-20)+'px,0)';e.style.zIndex=y;camada.appendChild(e);return e;});JOGO.b.push({x:x,el:par});});
    var J=JOGO;requestAnimationFrame(function(){J.b.forEach(function(b){b.el.forEach(function(e){e.classList.add('on');});});});
    grito(W,0,1);diz('Encontre '+apelido(W)+' na largada');}
  function limpaCorrida(J){var fora=[],ca=camada;setTimeout(function(){if(!correndo())ca.classList.remove('corrida');},3000);   /* a placa da saída fica em cima da chegada: some na corrida */
    J.b.forEach(function(b){fora=fora.concat(b.el);});if(J.sEu)fora.push(J.sEu);if(J.sPo)fora.push(J.sPo);
    fora.forEach(function(e){e.classList.remove('on');if(e.className==='sombra')e.remove();else setTimeout(function(){e.remove();},450);});
    var W=J.W;W.alt=0;W.vel=1;if(W.st==='voo'){W.st='para';W.tt=1.5;if(ws.indexOf(W)>=0)folha(W);}
    if(EU){EU.alt=0;EU.anda=0;EU.f=0;EU.fase=0;desenhaEu();}}
  /* quem está na pista abre caminho para o lado */
  function limpaPista(){ws.forEach(function(O){if(O===JOGO.W||O.eu||O.luta||O.treinando||O.emCasa||O.indo||O.fora||O.viagem||O.segue||O.vem||O.brinca||O.pulo||O.dormindo||O.voa&&O.alt>0||O.saiArena||O.st==='vai')return;
      if(naPista(O.x,O.y))saiDaArena(O,function(x,y){return Math.hypot(x-O.x,y-O.y)<170;});});}
  /* ele vai para a linha e espera lá */
  function vaiLargada(J,W,dt){var x=C.corrida.l+10,y=raia(W,x);if(J.pronto){para1(W,EU);if(W.st==='para'&&(J.ocio=(J.ocio||0)+dt)>7){J.ocio=0;fila(W,[{s:W.m.i,t:1.5,b:'nota'},{s:W.m.i,t:.05,b:0}],0);}return;}
    J.tc-=dt;var r=J.tc<0?-1:irAte(W,x,y,4,Math.max(66,ritmo(W).v)*1.2,dt);if(!r)return;
    if(Math.hypot(W.x-x,W.y-y)>60){acabaJogo();fila(W,reacao(W,'duvida',0),4);avisoJogo(apelido(W)+' não conseguiu chegar na largada',1,'asa');return;}
    J.pronto=1;W.cam=null;para1(W,EU);}
  function sombraDe(){var s=document.createElement('i');s.className='sombra';camada.appendChild(s);return s;}
  function poeSombra(s,x,y,alt){s.style.transform='translate3d('+Math.round(x-12)+'px,'+Math.round(y-4)+'px,0)';s.style.opacity=alt>1?.28:0;}
  function passoCorrida(J,W,dt){var K=C.corrida;
    if((J.lp-=dt)<=0){J.lp=.5;limpaPista();}
    if(J.f==='largada'){J.t-=dt;
      if(J.t<=0){acabaJogo();fila(W,reacao(W,'duvida',0),6);avisoJogo(apelido(W)+' cansou de esperar',1,'asa');return;}
      if(!J.pronto||EU.nav||EU.pulo||Math.hypot(EU.x-K.l,EU.y-raia(EU,K.l))>34)return;
      J.f='linha';J.jeito=jeitoDe(W.m);camada.classList.add('corrida');J.tl=1.5;J.x0=EU.x;J.y0=EU.y;J.wx=W.x;J.wy=W.y;EU.rota=[];TECLA={};if(W.st==='fila'){W.q=[];W.cur=null;W.st='para';}semBalao(W);J.sEu=sombraDe();if(!W.sb)J.sPo=sombraDe();diz('Preparar...');return;}
    if(J.f==='linha'){J.tl-=dt;if(J.tl>0)return;
      var g=fichaDe(W);J.f='corre';J.tq=0;J.v=g.v*(.985+Math.random()*.03);J.voa=!!(W.voa&&W.m.f);J.pesado=g.pesado&&!J.voa;var q=J.jeito;J.demora=Math.max(0,q.larga||0);
      J.eu={x:K.l,alt:0,pt:-1,trop:0,imp:0,k:0};J.po={x:K.l+Math.max(0,-(q.larga||0))*J.v,alt:0,pt:-1,trop:0,imp:0,k:0,para:0,voo:0,lado:0,sorte:.25+Math.random()*.45,vezes:Math.random()<.4?2:1};
      if(J.voa){W.st='voo';folha(W);}oi(EU);if(!q.quieto)grito(W,120,1);diz('Já! Toque para pular');return;}
    if(J.f==='corre'){J.tq+=dt;
      if(J.som&&(J.som-=dt)<=0){J.som=0;diz('Toque para pular');}
      if(J.eu.ch&&J.po.ch||(J.eu.ch||J.po.ch)&&J.tq-Math.min(J.eu.ch||99,J.po.ch||99)>4){J.f='fim';J.tl=.45;}
      if(J.tq>25)acabaJogo();return;}
    J.tl-=dt;if(J.tl>0)return;
    var a=J.eu.ch||99,b=J.po.ch||99,dif=Math.abs(a-b),pouco=dif<.35?' por pouco':'',n=J.perf,r=V3.play(W.m)||'alegria';
    diarioEvento('race',[W.m],ATUAL);acabaJogo();encara(W,EU);desenhaEu();balaoEu('nota');fila(W,reacao(W,r==='sono'?'sono':'coracao',0),6);
    avisoJogo((dif<.03?'Empate!':a<b?'Você ganhou'+pouco+'!':apelido(W)+' ganhou'+pouco+'!')+(n?' '+n+(n>1?' saltos perfeitos':' salto perfeito'):''),1,'asa');}
  /* um passo de corrida: anda, pula e resolve os barris; devolve quanto andou */
  function passada(c,v,dt){v*=c.trop>0?.3:c.imp>0?1.28:1;c.trop=Math.max(0,c.trop-dt);c.imp=Math.max(0,c.imp-dt);
    var fim=C.corrida.c;if(c.ch){v*=Math.max(0,1-(c.x-fim)/c.sobra);}   /* depois da linha, freia */
    c.x+=v*dt;if(c.pt>=0){var T1=c.dur||SALTO;c.pt+=dt;c.alt=Math.max(0,Math.sin(Math.min(1,c.pt/T1)*Math.PI)*c.h);if(c.pt>=T1){c.pt=-1;c.alt=0;c.pousou=1;}}
    if(!c.ch&&c.x>=fim){c.ch=JOGO.tq+(1-(c.x-fim)/Math.max(.01,v*dt))*dt;c.sobra=JOGO.eu.ch&&JOGO.po.ch?8:26;}}
  function treme(b,i,W){var e=b.el[i];e.classList.remove('bate');void e.offsetWidth;e.classList.add('bate');faiscaEm(b.x-6,parseFloat(e.style.zIndex)-13);}
  /* chamado no lugar de andaEu: quadro a quadro, com os passos e a câmera dele */
  function correEu(dt){var J=JOGO,K=C.corrida,vx=EU.x,vy=EU.y;
    if(J.f==='linha'){var t=Math.min(1,(1.5-J.tl)/.5);EU.d=t<1&&Math.hypot(K.l-J.x0,raia(EU,K.l)-J.y0)>3?dirDe(K.l-J.x0,raia(EU,K.l)-J.y0):2;EU.x=J.x0+(K.l-J.x0)*t;EU.y=J.y0+(raia(EU,K.l)-J.y0)*t;EU.rota=[];}
    else if(J.f==='corre'||J.f==='fim'){var c=J.eu,b=K.b[c.k];
      passada(c,78,dt);
      if(b!==undefined&&c.x>=b-6){if(c.alt<7){c.trop=.6;c.imp=0;c.pt=-1;c.alt=0;treme(J.b[c.k],1);balaoEu('suor');diz('Tropeçou, continue!');J.som=1.3;}else if(c.bom){c.imp=.75;}c.k++;c.bom=0;}
      if(c.pousou){c.pousou=0;som('bola-pega',.07);}
      EU.d=2;EU.x=c.x;EU.y=raia(EU,c.x);EU.alt=c.alt;}
    var andou=Math.hypot(EU.x-vx,EU.y-vy);
    if(GEN==='piedro'){var nx=EU.x,ny=EU.y;EU.x=vx;EU.y=vy;avancaPiedro(EU,nx,ny);EU.x=nx;EU.y=ny;}
    else if(andou>.001){EU.anda=1;EU.ft+=dt*Math.max(1,andou/dt/58);if(EU.ft>.4/(EU.n[EU.d]||2)){EU.ft=0;EU.f++;}var nr=(typeof TrainerSprites!=='undefined'?TrainerSprites.config(GEN).runCounts[EU.d]:6);EU.spritePhase=((EU.spritePhase||0)+andou/(78*nr*.11))%1;}else{EU.anda=0;EU.f=0;EU.spritePhase=0;}
    desenhaEu();if(J.sEu)poeSombra(J.sEu,EU.x,EU.y,EU.alt);cameraCorrida(dt);}
  /* no celular a tela mostra só um pedaço do mapa: o treinador fica no lado esquerdo, para dar tempo de ver o barril */
  function cameraCorrida(dt){if(box.style.overflow!=='auto')return;var cw=box.clientWidth,ch=box.clientHeight,k=Math.min(1,dt*5),ax=EU.x*S-cw*.27,ay=EU.y*S-ch*.62;
    JOGO.cx=JOGO.cx===undefined?box.scrollLeft:JOGO.cx;JOGO.cy=JOGO.cy===undefined?box.scrollTop:JOGO.cy;JOGO.cx+=(Math.max(0,Math.min(D.w*S-cw,ax))-JOGO.cx)*k;JOGO.cy+=(Math.max(0,Math.min(D.h*S-ch,ay))-JOGO.cy)*k;box.scrollLeft=JOGO.cx;box.scrollTop=JOGO.cy;}
  function correPokemon(J,W,dt){var K=C.corrida,q=J.jeito;
    if(J.f==='linha'){var t=Math.min(1,(1.5-J.tl)/.5),g=Math.max(0,-(q.larga||0)-J.tl)*78;W.x=J.wx+(K.l-J.wx)*t+g;W.y=J.wy+(raia(W,K.l)-J.wy)*t;W.alt=0;var sl=g?'anda':'para';if(W.d!==2||W.st!==sl){W.d=2;W.st=sl;folha(W);}return;}
    var c=J.po,b=K.b[c.k],v=J.v,frente=c.x-J.eu.x,p=(c.x-K.l)/(K.c-K.l),empurra=J.pesado||q.ombro;
    if(J.f==='corre'&&J.demora>0){J.demora-=dt;return;}
    c.falta=b===undefined?999:b-c.x;
    if(!c.ch&&!(c.para>0)){v*=q.v(c,J,frente,p);if(J.voa&&!q.afoba)v*=1-q.erra*.12;}   /* quem voa não tropeça: o jeito descuidado custa um pouco do ritmo */
    if(c.para>0){c.para-=dt;if(c.para<=0||c.ate&&frente<c.ate){c.para=0;semBalao(W);if(!J.voa){W.st='anda';W.d=2;folha(W);}}
      else{if(c.pt<0&&(W.d!==c.olha||!J.voa&&W.st!=='para')){if(!J.voa)W.st='para';W.d=c.olha;folha(W);}if(c.pt<0)return;}}
    /* saltos: o do barril, o que copia o seu e os pulinhos de enfeite */
    var chao=c.pt<0&&!(c.trop>0)&&!c.ch,dur=q.dur||SALTO,antes=(q.antes||(dur*.485))*v;
    if(chao&&b!==undefined&&!J.voa&&!empurra&&c.falta<=antes){if(c.erra===undefined)c.erra=Math.random()<q.erra;if(!c.erra){c.pt=0;c.dur=dur;c.h=q.alto||22;}}
    else if(chao&&b!==undefined&&q.pose&&c.falta<=antes){c.pt=0;c.dur=dur;c.h=J.pesado?12:36;}   /* a exibição vale também para quem voa ou empurra */
    else if(chao&&q.copia&&J.copia&&J.tq-J.copia>.1){J.copia=0;c.pt=0;c.dur=SALTO;c.h=J.pesado?10:20;}
    else if(chao&&(q.pulinho||c.humor==='pulinho')&&c.falta>antes+v*.36&&p<.96&&(c.desce=(c.desce||0)-dt)<=0){c.pt=0;c.dur=.32;c.h=J.pesado?6:10;c.desce=.12;if(!c.nota&&q.pulinho){c.nota=1;balao(W,'nota');some(W,1.2);}}
    if(J.tq-J.copia>.4)J.copia=0;
    passada(c,v,dt);
    if(b!==undefined&&c.x>=b-6){var i=c.lado>9?1:0;
      if(empurra||J.voa&&(q.ombro||q.afoba)){var bate=q.afoba&&Math.random()<q.erra;if(!J.voa||q.ombro||bate)treme(J.b[c.k],i);if(q.ombro)c.imp=.22;if(bate){c.trop=.35;balao(W,'dor');some(W,.9);}}   /* o afobado que voa ou empurra também esbarra feio */
      else if(!J.voa&&c.alt<7){c.trop=.6*(q.cai||1);if(q.volta)c.imp=q.volta;c.pt=-1;c.alt=0;treme(J.b[c.k],i);balao(W,'dor');some(W,.9);}
      else if(q.raspa)treme(J.b[c.k],i);
      c.k++;c.erra=undefined;}
    if(J.voa)c.voo=c.ch?Math.max(0,c.voo-40*dt):c.voo+Math.max(-70*dt,Math.min(70*dt,(q.ombro?10:q.raspa?18:30)-c.voo));
    if(q.fecha)c.lado=Math.max(0,Math.min(18,c.lado+(c.alt===0&&Math.abs(frente)>30&&p<.93?46:c.alt===0||Math.abs(frente)<20?-46:0)*dt));
    var ax=W.x,parou=c.ch&&c.x-ax<.05,al=J.voa?c.voo+c.alt*.4:c.alt;W.x=c.x;W.y=raia(W,c.x)+c.lado;W.alt=al;W.vel=Math.max(1,Math.min(2.4,v*(c.trop>0?.4:1)/34));
    var st=J.voa&&(!c.ch||al>0)?'voo':parou?'para':'anda',d=c.ch?2:q.pose&&c.pt>=0?0:c.humor==='costas'&&b!==undefined?6:2;if(W.st!==st||W.d!==d){W.d=d;W.st=st;folha(W);}
    if(J.sPo)poeSombra(J.sPo,W.x,W.y,W.alt);}
  function salta(){var J=JOGO;if(!correndo()||J.f!=='corre')return;var c=J.eu;if(c.pt>=0||c.trop>0||c.ch)return;c.pt=0;c.h=26;J.copia=J.tq;
    var b=C.corrida.b[c.k],d=b===undefined?1e9:(b-c.x)/(78*(c.imp>0?1.28:1));   /* segundos até o barril */
    c.bom=d>=.1&&d<=.34;if(c.bom){J.perf++;balaoEu('emocao');diz('Salto perfeito!');J.som=1.1;}}
  mapa.addEventListener('pointerdown',function(e){if(correndo()&&e.isPrimary!==false&&!(e.button>0)&&!(e.target.closest&&e.target.closest('.acoes')))salta();});
  function pingo(x,y){if(calmo)return;var o=document.createElement('i');o.className='ondinha';o.style.left=Math.round(x-12)+'px';o.style.top=Math.round(y-5)+'px';o.style.backgroundImage='url('+u+'img/reserva/fx/agua.png?v=1)';camada.appendChild(o);setTimeout(o.remove.bind(o),900);}
  function passoBrinca(W,dt){var J=JOGO;if(!J||J.W!==W){W.brinca=0;return;}var R=ritmo(W),pe=W.m.pe;
    if(J.w==='treino'){if(J.f==='vai')vaiTreinar(J,W,dt);return;}
    if(J.w==='corrida'){vaiLargada(J,W,dt);return;}
    if(J.w==='mira'){   /* espera a jogada do lado do treinador */
      if(distEu(W)>espacoEu(W)+(W.nada?60:26))J.vindo=1;
      if(J.vindo){if(irAte(W,EU.x,EU.y,espacoEu(W),R.v,dt)){J.vindo=0;para1(W,EU);}}else para1(W,EU);return;}
    if(J.w==='espera'){J.at-=dt;para1(W,{x:J.bx,y:J.by});if(J.at>0)return;J.w='corre';if(pe==='re')fila(W,[{s:W.m.i,t:.9,b:'duvida'},{s:W.m.i,t:.05,b:0}],0);return;}
    if(J.w==='corre'){J.tc-=dt;var r=J.tc<0?-1:irAte(W,J.bx,J.by,Math.max(8,W.r*.8+5),R.v*1.15,dt);if(!r)return;
      if(r<0){J.leva='eu';J.w='mira';J.t=45;J.voo=null;fila(W,reacao(W,'duvida',0),0);diz('Não deu para chegar lá. Jogue em outro lugar');return;}
      para1(W,{x:J.bx,y:J.by});if(J.voo)return;
      if(pe==='cu'&&!J.cheirou){J.cheirou=1;fila(W,[{s:W.m.i,t:1,b:'curioso'},{s:W.m.i,t:.05,b:0}],0);return;}
      J.cheirou=0;
      if(pe==='fi'&&W.m.ba){rebate(J,W);return;}
      som('bola-pega',.16);J.leva='ele';
      if(pe==='ar'){J.w='foge';J.tf=7;J.fx=null;balao(W,'nota');setTimeout(function(){if(JOGO===J)semBalao(W);},1300);diz(apelido(W)+' fugiu com a bolinha'+(W.nada?', daqui a pouco devolve':', vai atrás!'));return;}
      J.w='volta';return;}
    if(J.w==='rebate'){para1(W,EU);return;}
    if(J.w==='foge'){J.tf-=dt;
      if(J.tf<=0||J.tf<5.5&&distEu(W)<espacoEu(W)+16){J.w='volta';W.cam=null;fila(W,reacao(W,'alegria',0),0);diz(apelido(W)+' vai devolver');return;}
      if(!J.fx||irAte(W,J.fx[0],J.fx[1],8,R.v*1.05,dt)){var best=null,bd=-1;for(var i=0;i<26;i++){var an=Math.random()*6.283,a=45+Math.random()*75,x=W.x+Math.cos(an)*a,y=W.y+Math.sin(an)*a,e=Math.hypot(x-EU.x,y-EU.y);
          if(e<190&&e-a*.3>bd&&!coberto(x,y)&&pode(W,x,y)&&reto(W,W.x,W.y,x,y)){bd=e-a*.3;best=[x,y];}}J.fx=best;if(!best)J.tf=0;}
      return;}
    if(J.w==='volta'){var q=irAte(W,EU.x,EU.y,espacoEu(W),R.v,dt);if(!q)return;para1(W,EU);
      if(W.nada||q<0&&distEu(W)>60){J.w='rebate';J.leva='ar';lanca(W.x,W.y,8,EU.x,EU.y,30);J.voo.fim=function(){entrega(J,W);};return;}   /* de longe (água, por exemplo) joga de volta para o treinador */
      entrega(J,W);}}
  /* os firmes devolvem com um golpe */
  function rebate(J,W){J.w='rebate';encara(W,EU);W.d=EU.x>=W.x?2:6;W.perfil=1;fila(W,[{s:W.m.ba,n:1},{s:W.m.i,t:.3}],0);
    setTimeout(function(){if(JOGO!==J||!EU)return;faiscaEm(J.x,J.y-6);J.leva='ar';lanca(J.x,J.y,4,EU.x,EU.y,40);J.voo.fim=function(){entrega(J,W);};},dur(W.m.ba)*450);diz(apelido(W)+' rebateu!');}
  function entrega(J,W){J.leva='eu';J.n++;som('bola-pega',.12);var b=V3.play(W.m)||'alegria',cansou=b==='sono'||W.m.pe==='tr'&&J.n>=3;diarioEvento('play',[W.m],ATUAL);
    if(cansou){W.perfil=0;acabaJogo();fila(W,reacao(W,'sono',0),6);avisoJogo(apelido(W)+' cansou e vai descansar');return;}
    if((W.m.pe==='ar'||W.m.pe==='ag')&&b==='alegria')b='nota';
    W.perfil=0;encara(W,EU);fila(W,reacao(W,b,0),0);J.w='mira';J.t=45;J.vindo=0;diz('De novo? Toque no mapa');}
  function avisoJogo(t,sem,ico){mapa.querySelectorAll('.aviso-jogo').forEach(function(o){o.remove();});var d=pilula('dica-jogo aviso-jogo'),s=document.createElement('span');s.setAttribute('role','status');s.textContent=t;d.innerHTML=ico?icoItem(ico):sem?'':icoItem('bola');d.appendChild(s);if(MENU)MENU.rv=0;
    d.style.transformOrigin='50% 0';d.style.transform='translate3d('+(vx0+vw/2).toFixed(1)+'px,'+(vy0+8/S).toFixed(1)+'px,0) translate(-50%,0) scale('+(1/S).toFixed(4)+')';setTimeout(function(){d.remove();},3200);}
  /* ---------- Fase 7: encontro de equipes (conceito aprovado pelo Bruno em 31/12: "faz isso pra todos os trainers cards... e já deixa pronto pra quando outros players tiverem") ----------
     Vale para qualquer trainer card: TIMES é montado com o que a conta aberta tem (equipes.json, edições do lápis e os Pokémon do [+]); nenhum nome de time ou de Pokémon mora neste código.
     No Posto, a plaquinha de alguém do time mostra Reunir; time com quem só nada se encontra no Lago. Ele chama, o time chega pela trilha, o treinador reparte uma goma para cada um
     (cor do tipo principal, folha de itens do PMD), todos festejam e ficam soltos até o treinador sair do mapa.
     J.f: chega (vindo), goma (repartindo), festa. W.enc.f: vai (a caminho do lugar), roda (na roda) */
  var TIMES={},ENCF=null,PONTO={centro:[347,262,347,322],lago:[1177,104,1177,124]};   /* centro da roda e onde o treinador fica */
  var RODA={centro:[[333,299],[303,284],[392,284],[280,257],[414,257],[299,231],[393,231],[362,300]],lago:[[1138,76],[1216,90],[1100,82],[1246,82],[1278,92]]};
  var TT_GOMA='normal fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' ');
  /* cada uma das 25 Natures tem a sua sequência; a família continua reconhecível. Passos, com ":" para o número:
     come (segundos), pula, golpe, pose, volta (voltas em torno do treinador, px/s), cochila, cheira, costas, olha, pausa, nota, coracao, lado, longe (só pega quando o treinador se afasta), ate (vai até a goma), rouba, foge */
  var GOMAJEITO={
    Hasty:'come:.7 volta:1:132 pula:1', Jolly:'pula:2 come:1.1 volta:1:104 pula:2', Naive:'come:1.1 volta:1:88 olha pula:2', Rash:'come:.6 volta:2:126',
    Brave:'come:.6 golpe:1 pose', Adamant:'come:.7 golpe:2', Bold:'pose come:.6 golpe:1',
    Relaxed:'come:3.2 cochila', Lax:'come:1.6 pausa:1.6 come:1.6 cochila', Calm:'olha come:2.8 nota cochila', Quiet:'costas come:2.8 cochila',
    Careful:'cheira:2 come:1.4', Serious:'cheira:1 come:1.2', Modest:'cheira:1 olha come:1.4 nota',
    Gentle:'come:1.4 coracao lado', Mild:'pausa:.8 come:1.8 coracao lado', Docile:'coracao come:1.3 lado', Hardy:'come:1.1 pula:1 coracao lado',
    Timid:'longe:100 ate come:1.6', Bashful:'costas longe:84 ate come:1.4', Lonely:'longe:70 ate come:1.3 nota lado',
    Naughty:'rouba foge come:.9 nota', Impish:'rouba nota foge come:.9 pula:2', Sassy:'rouba pose come:1 nota', Quirky:'rouba volta:1:112 come:1 pula:1'},
    GOMAJEITO_FAM={ag:'Jolly',fi:'Brave',tr:'Relaxed',cu:'Careful',ge:'Gentle',re:'Timid',ar:'Naughty'};
  function jeitoGoma(W){return GOMAJEITO[W.m.nature]||GOMAJEITO[GOMAJEITO_FAM[W.m.pe]]||GOMAJEITO.Gentle;}
  function montaTimes(E,ed,novos){var T={},por={};D.mons.forEach(function(m){if(m.id&&!m.npc)por[m.id]=m;});
    function time(s){return T[s]||(T[s]={s:s,n:E[s]&&E[s].n||String(s).split('-').map(function(p){return p.charAt(0).toUpperCase()+p.slice(1);}).join(' '),f:E[s]&&E[s].f||'',m:[]});}
    function poe(s,m){var t=time(s);if(t.m.indexOf(m)<0)t.m.push(m);}
    var fora={};ed.forEach(function(e){if(e.regiao&&e.oculto)fora[e.regiao+'|'+ttSlug(e.original)]=1;});
    Object.keys(E).forEach(function(s){E[s].m.forEach(function(x){var m=por[x[0]];if(!m)return;if(!m.tp)m.tp=x[2];if(!fora[s+'|'+x[1]])poe(s,m);});});
    D.mons.forEach(function(m){if(m.id&&!m.npc&&m.eq&&m.id.indexOf('x-')!==0&&!(E[m.eq]&&E[m.eq].m.some(function(x){return x[0]===m.id;})))poe(m.eq,m);});
    novos.slice().sort(function(a,b){return (a.criado||0)-(b.criado||0);}).forEach(function(p){var m=por['x-'+p._id];if(m&&p.regiao)poe(p.regiao,m);});   /* os do [+], na ordem em que entraram no card */
    TIMES=T;}
  function timesDe(m){return Object.keys(TIMES).map(function(s){return TIMES[s];}).filter(function(t){return t.m.length>1&&t.m.indexOf(m)>=0;}).sort(function(a,b){return (b.s===m.eq)-(a.s===m.eq);});}   /* o card de origem primeiro */
  function nomeTime(t){return t.f||'Time de '+t.n;}
  function lugarDoTime(t){return t.m.some(function(m){return m.n;})&&D.cenas.lago?'lago':'centro';}
  function historico(){try{return JSON.parse(localStorage.getItem('pokeranch-encontros:'+V3scope)||'{}')||{};}catch(e){return {};}}
  function podeReunir(W){return !!(EU&&!EU.nav&&!EU.pulo&&PONTO[ATUAL]&&W.m.id&&timesDe(W.m).length);}
  function pedeReuniao(W,slug){var l=slug?[TIMES[slug]].filter(Boolean):timesDe(W.m),t=l[0];if(!t)return;
    if(l.length>1){abreMenu(W,true);if(MENU){MENU.esc=l.map(function(x){return x.s;});MENU.t=10;}return;}   /* está em mais de um card (Champions, por exemplo): escolhe o time ali mesmo */
    var L=lugarDoTime(t);if(L!==ATUAL){avisoJogo(nomeTime(t)+' se encontra no '+TT_ANOME[L],1,'goma');return;}
    if(CEU&&CEU.dormir){avisoJogo('De noite o time está dormindo. Chame de dia',1,'goma');return;}
    reunir(W,t);}
  /* lugares da roda: os do conceito primeiro e, se não couberem ou faltarem, os livres mais perto; serve para corpo de qualquer tamanho */
  function lugares(l){var P=PONTO[ATUAL],ja=[[P[2],P[3],6,12]],out={};
    function anel(nada){var a=[];for(var g=26;g<=230;g+=14)for(var k=0,n=Math.max(8,Math.round(g/7));k<n;k++){var q=(k+.5*(g%4?1:0))/n*6.283;a.push([P[0]+Math.cos(q)*g*1.25,P[1]+Math.sin(q)*g*.8+(nada?30:0),40+g]);}return a;}
    var seco=(RODA[ATUAL]||[]).map(function(p,i){return [p[0],p[1],i*3];}).concat(anel(false)),molhado=anel(true);
    l.forEach(function(m){var nada=!!m.n&&!m._terra,k=m.k||1,r=Math.max(4,(m.lw||20)*k*.32),B={m:m,r:r,h:Math.max(22,(m.lw||20)*k*.95),nada:nada,x:0,y:0},w=(m.lw||20)*k/2,b=null,bn=1e9;
      [1,0].forEach(function(folga){if(b)return;(nada?molhado:seco).forEach(function(p){if(p[2]>=bn)return;var x=p[0],y=p[1];if(!pode(B,x,y)||coberto(x,y)||Math.hypot(x-P[2],y-P[3])<26+(nada?w*.6:0)||nada&&folga&&!(pode(B,x-w,y)&&pode(B,x+w,y))||BARCO&&Math.hypot(x-BARCO.x,y-BARCO.y)<48)return;
        if(ja.some(function(o){return Math.hypot(x-o[0],(y-o[1])*1.5)<(r+o[2])*1.15+8||folga&&Math.abs(x-o[0])<w+o[3]&&Math.abs(y-o[1])<14;}))return;if(!nada&&!busca(Object.assign({},B,{x:P[2],y:P[3],r:6,h:30}),x,y).length)return;bn=p[2];b=[x,y];});});
      if(!b)b=[P[2]+(ja.length%2?1:-1)*(30+ja.length*6),P[3]+8];ja.push([b[0],b[1],r,w]);out[m.id]=b;});return out;}
  function vizinhaPara(de,ate){if(de===ate)return null;var fila1=[ate],ant={};ant[ate]=1;   /* por qual trilha ele chega: a última área antes daqui, a pé pelo mapa */
    while(fila1.length){var a=fila1.shift(),l=worldGraph[a]||[];for(var i=0;i<l.length;i++){if(ant[l[i]])continue;ant[l[i]]=a;if(l[i]===de)return ate===a?de:(function(x){while(ant[x]!==ate)x=ant[x];return x;})(a);fila1.push(l[i]);}}
    return (worldGraph[ate]||[])[0];}
  function poeNaRoda(W,p){if(W.soltaAlvo){W.soltaAlvo();W.soltaAlvo=null;}W.luta=0;W.treinando=0;W.treinoFim=0;W.saiArena=0;W.mergulha=null;W.vem=null;W.indo=0;W.dormindo=0;W.chegou=0;W.some=0;W.el.style.opacity='';largaTudo(W);if(W.nada&&!W.m.n)saiBanho(W);
    W.brinca=1;W.enc={f:'vai',x:p[0],y:p[1],t:15,q:[],oc:1.5+Math.random()*3};V3.hold(W.m,ATUAL);}
  /* entra pela trilha de onde vem; se for grande demais para a boca dela, aparece aos poucos no próprio lugar */
  function trazMembro(m,p){var W=null;ws.slice().forEach(function(O){if(O.m!==m)return;if(O.fora||O.est||O.emCasa)removeMoradorV3(O);else W=O;});
    if(W){poeNaRoda(W,p);return W;}
    var de=vizinhaPara(V3.state(m).area,ATUAL)||(worldGraph[ATUAL]||[])[0],n=ws.length;V3.hold(m,ATUAL);
    if(!criaMoradorAtual(m,de,p))return null;W=ws[n]||ws[ws.length-1];if(!W||W.m!==m)return null;
    if(Math.hypot(W.x-p[0],W.y-p[1])<2)apareceEm(W,p[0],p[1]);else{W.d=dirDe(p[0]-W.x,p[1]-W.y);}
    poeNaRoda(W,p);return W;}
  /* no máximo 8 por mapa (Bruno, 30/12): quem não é do time dá lugar; os que andam saem pela trilha e quem só nada mergulha por um tempo */
  function abreEspaco(vao,J){var out=ws.filter(function(W){return !W.eu&&!W.m.npc&&!W.segue&&!W.fora&&!W.est&&vao.indexOf(W.m)<0;}),n=out.length+vao.filter(function(m){return !V3.following(m);}).length-8;
    out.sort(function(a,b){return (a.m.n?1:0)-(b.m.n?1:0)||(b.m.a!==ATUAL)-(a.m.a!==ATUAL);});
    J.saem=out.slice(0,Math.max(0,n)).map(function(W){return {W:W,t:9};});}
  function destinoFora(m){if(m.a!==ATUAL){var c=V3.route(m,ATUAL,m.a);if(c&&c.length)return c[0];}
    var l=(worldGraph[ATUAL]||[]).filter(function(a){var c=V3.route(m,ATUAL,a);return c&&c.length===1;});l.sort(function(a,b){return V3.pop(a,m.id)-V3.pop(b,m.id);});return l[0]||null;}
  function passoSaem(J,dt){J.saem=J.saem.filter(function(s){var W=s.W;if(ws.indexOf(W)<0||W.partiuV3||W.segue)return false;s.t-=dt;
      if(!W.nada&&!W.viagem&&s.t>0){if(W.st==='anda'&&livreP(W)){W.trilha=[];W.st='para';W.tt=1;folha(W);}W.cd=0;s.d=s.d||destinoFora(W.m);if(s.d&&livreP(W)&&W.st==='para')iniciaViagemV3(W,s.d);return true;}
      if(s.t>0&&!W.nada)return true;if(W.viagem&&s.t>-9)return true;
      if(!s.some){s.some=1;if(W.nada)pingo(W.x,W.y);W.el.style.transition='opacity .8s';W.el.style.opacity='0';s.t=-20;s.fim=.9;return true;}
      s.fim-=dt;if(s.fim>0)return true;
      if(!W.nada&&s.d&&!V3.arrive(W.m,s.d))V3.sendHome(W.m);(ENCF=ENCF||{})[W.m.id]=1;removeMoradorV3(W);return false;});}
  function reunir(W,t){if(!EU)return;acabaJogo();limpaCenas();fechaMenu();
    var H=historico()[t.s]||{},ficou=H.fora||[],pri=function(m){return m===W.m?0:COMP&&COMP.m===m?1:m.n?2:ficou.indexOf(m.id)>=0?3:4;},
      vao=t.m.map(function(m,i){return [pri(m),i,m];}).sort(function(a,b){return a[0]-b[0]||a[1]-b[1];}).slice(0,8).sort(function(a,b){return a[1]-b[1];}).map(function(x){return x[2];}),
      P=PONTO[ATUAL],ord=[W.m].concat(vao.filter(function(m){return m!==W.m;})),pos=lugares(ord),J;
    V3.gather(ATUAL);
    J=JOGO={W:W,w:'encontro',f:'chega',time:t,vao:vao,l:[],pos:pos,falta:[],fora:t.m.filter(function(m){return vao.indexOf(m)<0;}).map(function(m){return m.id;}),tv:.9,tq:0,tr:6,tm:0,saem:[],dica:pilula('dica-jogo'),dadas:0};
    abreEspaco(vao,J);
    poeNaRoda(W,pos[W.m.id]);J.l.push(W);
    J.falta=vao.filter(function(m){return m!==W.m;}).map(function(m){var a=V3.state(m).area,c=0,x=a;while(x&&x!==ATUAL&&c<9){x=vizinhaPara(ATUAL,x);c++;}V3.hold(m,a);return [a===ATUAL?0:c,m];}).sort(function(a,b){return a[0]-b[0];}).map(function(x){return x[1];});
    if(Math.hypot(EU.x-P[2],EU.y-P[3])>40)EU.rota=caminho(EU,P[2],P[3],{aproximar:true});
    oi(EU);balaoEu('nota');grito(W,250,1);avisaRoda(J);}
  function avisaRoda(J){var n=J.vao.length,c=J.l.filter(function(W){return W.enc&&W.enc.f==='roda';}).length,g=n-J.l.filter(function(W){return W.enc&&W.enc.ganhou;}).length,
      k=J.dizer?J.dizer:J.f==='chega'?nomeTime(J.time)+': '+c+' de '+n+' chegaram':J.f==='festa'?nomeTime(J.time)+' em festa!':g?(J.dadas?(g>1?'Faltam '+g+' gomas':'Falta 1 goma'):'Toque em cada um para dar uma goma'):'Todos ganharam. Espere eles comerem';
    if(k!==J.txt){J.txt=k;diz(k);}}
  /* ---- goma ---- */
  function celGoma(m){return Math.max(0,TT_GOMA.indexOf(m.tp));}
  function criaGoma(W,x,y,z){var g=document.createElement('i');g.className='goma-item';g.style.backgroundPosition=(-16*celGoma(W.m))+'px 0';camada.appendChild(g);return W.enc.g={el:g,x:x,y:y,z:z,leva:0,voo:null};}
  function tiraGoma(W){var E=W.enc;if(E&&E.g){E.g.el.remove();E.g=null;}}
  function voaGoma(W,x1,y1,fim){var g=W.enc.g,d=Math.hypot(x1-g.x,y1-g.y);g.leva=0;g.voo={x0:g.x,y0:g.y,z0:g.z,x1:x1,y1:y1,t:0,dur:.34+d/360,alto:16+d*.14,fim:fim};}
  function passoGoma(W,dt){var g=W.enc&&W.enc.g;if(!g)return;var v=g.voo;
    if(v){v.t+=dt;var p=Math.min(1,v.t/v.dur);g.x=v.x0+(v.x1-v.x0)*p;g.y=v.y0+(v.y1-v.y0)*p;g.z=v.z0*(1-p)+Math.sin(p*Math.PI)*v.alto;if(p>=1){g.z=0;g.voo=null;if(v.fim)v.fim();if(!W.enc||W.enc.g!==g)return;}}
    else if(g.leva){var o=DIR[W.d],k=W.m.k||1;g.x=W.x+o[0]*(W.m.lw||20)*k*.42;g.y=W.y+(o[1]<0?-1:1);g.z=(W.m.ch||24)*k*(W.nada?.12:.24)-(o[1]>0?3:0);}
    g.el.style.transform='translate3d('+Math.round(g.x-8)+'px,'+Math.round(g.y-g.z-12)+'px,0)';g.el.style.zIndex=v?9000:Math.round(g.y+1);}
  function boca(W){var a=Math.atan2(EU.y-W.y,EU.x-W.x),g=W.r*.9+7;return [W.x+Math.cos(a)*g,W.y+Math.sin(a)*g*.7+(W.nada?2:1)];}   /* a goma cai entre ele e o treinador */
  function lePassos(s){return s.split(' ').map(function(x){var p=x.split(':');return {k:p[0],a:p[1]===undefined?undefined:+p[1],b:+p[2]||0};});}
  function daGoma(W){var J=JOGO,E=W.enc;if(E.ganhou)return;E.ganhou=1;J.dadas++;J.tr=2.5;J.alvo=null;W.q=[];W.cur=null;if(W.st==='fila')W.st='para';semBalao(W);W.cam=null;encara(W,EU);folha(W);EU.anda=0;desenhaEu();
    var l=lePassos(jeitoGoma(W));if(l[0].k==='rouba'){E.q=l;return;}   /* os arteiros nem esperam ele estender a mão */
    var b=boca(W);criaGoma(W,EU.x+DIR[EU.d][0]*8,EU.y+1,12);E.d0=distEu(W);E.q=[{k:'espera'}].concat(l);
    voaGoma(W,b[0],b[1],function(){som('bola-pega',.1);if(W.nada)pingo(b[0],b[1]);if(E.q[0]&&E.q[0].k==='espera')E.q.shift();});}
  function tocaEnc(W){var J=JOGO,E=W.enc;if(!E||J.f==='festa'||E.f!=='roda')return;
    if(E.ganhou){if(W.st==='para'&&!E.q.length)fila(W,reacao(W,'nota',0),0);return;}
    J.alvo=W;EU.rota=distEu(W)<alcance(W)?[]:caminho(EU,W.x,W.y,{aproximar:true});EU.desvios=0;}
  function alcance(W){return W.nada?120:espacoEu(W)+20;}
  function ehPulo(s){return s[3][0]===2&&s[3][1]===1;}
  function pulinho(W,n,b){var h=W.m.x[W.m.x.length-1];return h?{s:h,n:n*Math.max(1,Math.round(.45/dur(h))),b:b}:{s:W.m.i,t:.5*n,b:b};}
  /* quem nada dá a volta em torno do próprio lugar; os outros, do treinador */
  function pontosVolta(W,n){var cx=W.nada?W.enc.x:EU.x,cy=W.nada?W.enc.y:EU.y,g=W.nada?26:espacoEu(W)+14,a0=Math.atan2(W.y-cy,W.x-cx),l=[];
    for(var i=1;i<=n*10;i++){var a=a0+i*.6283,x=cx+Math.cos(a)*g,y=cy+Math.sin(a)*g*.8;if(pode(W,x,y))l.push([x,y]);}return l;}
  function longeDaqui(W){var b=null,bd=-1;for(var i=0;i<30;i++){var a=Math.random()*6.283,g=36+Math.random()*50,x=W.x+Math.cos(a)*g,y=W.y+Math.sin(a)*g,e=Math.hypot(x-EU.x,y-EU.y);if(e<150&&e>bd&&!coberto(x,y)&&pode(W,x,y)&&reto(W,W.x,W.y,x,y)){bd=e;b=[x,y];}}return b;}
  function passoEnc(W,dt){var J=JOGO,E=W.enc,i=W.m.i,v=Math.max(70,ritmo(W).v*1.3);
    if(!J||J.w!=='encontro'){W.enc=null;W.brinca=0;return;}
    if(E.f==='vai'){E.t-=dt;if(!E.v)E.v=Math.max(v,Math.min(210,volta1(W,caminhoAte(W,E.x,E.y))/7));var r=E.t<0?-1:irAte(W,E.x,E.y,4,E.v,dt);if(!r)return;W.cam=null;if(Math.hypot(W.x-E.x,W.y-E.y)>26)apareceEm(W,E.x,E.y);E.f='roda';para1(W,EU);fila(W,reacao(W,'nota',0),0);return;}
    var p=E.q[0];
    if(p){var novo=!p.on;p.on=1;
      if(p.k==='espera'){para1(W,EU);return;}
      if(p.k==='volta'){if(novo){p.l=pontosVolta(W,p.a||1);p.t=9;}if((p.t-=dt)<0||!p.l.length){E.q.shift();return;}if(reto(W,W.x,W.y,p.l[0][0],p.l[0][1])?anda1(W,p.l[0][0],p.l[0][1],p.b||110,dt):1)p.l.shift();return;}
      if(p.k==='longe'){if(novo){p.t=24;J.dizer=apelido(W)+' só pega quando você se afasta';J.td=5;}
        if((p.t-=dt)>0&&distEu(W)<Math.max(p.a,E.d0+22)){if(!E.cos)para1(W,EU);else para1(W);return;}J.dizer='';E.cos=0;E.q.shift();return;}
      if(p.k==='ate'){if(novo)p.t=5;p.t-=dt;if(p.t>0&&E.g&&!irAte(W,E.g.x,E.g.y,W.r+6,v*.8,dt))return;if(E.g)para1(W,E.g);E.q.shift();return;}
      if(p.k==='rouba'){if(novo)p.t=6;p.t-=dt;if(E.g){para1(W,EU);return;}
        if(p.t>0&&!irAte(W,EU.x,EU.y,W.nada?130:espacoEu(W)+4,v*1.5,dt))return;para1(W,EU);criaGoma(W,EU.x,EU.y+1,12);J.dizer=apelido(W)+' roubou a goma!';J.td=2.6;grito(W,0,1);som('bola-pega',.14);
        voaGoma(W,W.x,W.y+1,function(){if(E.g)E.g.leva=1;if(E.q[0]===p)E.q.shift();});return;}
      if(p.k==='foge'){if(novo){p.x=longeDaqui(W);p.t=3;}if(!p.x||(p.t-=dt)<0||irAte(W,p.x[0],p.x[1],6,v*1.4,dt)){para1(W,EU);E.q.shift();}return;}
      E.q.shift();
      if(p.k==='come'){if(E.g&&E.g.leva){E.g.leva=0;E.g.z=0;var b=boca(W);E.g.x=b[0];E.g.y=b[1];}
        if(!E.cos)para1(W,E.g||EU);var c=W.m.x[0],ult=!E.q.some(function(x){return x.k==='come';}),l=[c&&!ehPulo(c)?{s:c,n:Math.max(1,Math.round((p.a||1.2)/dur(c))),b:0}:{s:i,t:p.a||1.2,b:0}];
        if(ult)E.q.unshift({k:'fim'});fila(W,l,0);return;}
      if(p.k==='fim'){tiraGoma(W);E.comeu=1;J.tr=Math.max(J.tr,1.5);fila(W,[pulinho(W,1,'alegria'),{s:i,t:.25,b:0}],0);return;}
      if(p.k==='pula'){fila(W,[pulinho(W,p.a||1,'nota'),{s:i,t:.1,b:0}],0);return;}
      if(p.k==='golpe'){if(W.m.ba){W.d=EU.x>=W.x?2:6;W.perfil=1;fila(W,[{s:W.m.ba,n:p.a||1,b:'batalha'},{s:i,t:.4,b:0}],0);}return;}
      if(p.k==='pose'){var q=W.m.x[1]||W.m.x[0]||i;fila(W,[{s:q,n:Math.max(1,Math.round(.9/dur(q))),b:'batalha'},{s:i,t:.2,b:0}],0);return;}
      if(p.k==='cochila'){fila(W,[{s:W.m.z||i,t:60,b:'dorme'}],0);E.dorme=1;return;}
      if(p.k==='cheira'){if(E.g)para1(W,E.g);var ch=[];for(var a=0;a<(p.a||1);a++)ch.push({s:i,t:1,b:'curioso'},{s:i,t:.3,b:0});fila(W,ch,0);return;}
      if(p.k==='costas'){W.d=(dirDe(EU.x-W.x,EU.y-W.y)+4)%8;E.cos=1;fila(W,[{s:i,t:.8,b:'suor'},{s:i,t:.1,b:0}],0);return;}
      if(p.k==='olha'){para1(W,EU);fila(W,[{s:i,t:.8}],0);return;}
      if(p.k==='pausa'){fila(W,[{s:i,t:p.a||1}],0);return;}
      if(p.k==='nota'||p.k==='coracao'){para1(W,EU);fila(W,[{s:i,t:1.3,b:p.k},{s:i,t:.05,b:0}],0);return;}
      if(p.k==='lado'){E.lado=1+J.l.filter(function(O){return O.enc&&O.enc.lado;}).length;return;}
      return;}
    if(E.comeu&&E.lado&&!W.nada){var an=EU.d*.785+1.2+E.lado*1.1,g=espacoEu(W)+3,lx=EU.x+Math.cos(an)*g,ly=EU.y+Math.sin(an)*g*.8;if(!pode(W,lx,ly)){lx=EU.x;ly=EU.y;}
      if(distEu(W)>g+16||E.indo){E.indo=!irAte(W,lx,ly,lx===EU.x?g:6,v,dt);if(E.indo)return;}para1(W,EU);return;}
    if(E.comeu&&!E.la2){if((E.tv=(E.tv||8)-dt)>0&&!irAte(W,E.x,E.y,6,v,dt))return;E.la2=1;}
    para1(W,EU);
    if(!E.ganhou&&(E.oc-=dt)<=0){E.oc=3.5+Math.random()*3;var pe=W.m.pe;E.vz=!E.vz;   /* esperando a vez: mostra a goma que quer e, na outra vez, o jeito dele */
      fila(W,E.vz?[{s:i,t:2,b:'goma-'+celGoma(W.m)},{s:i,t:.05,b:0}]:pe==='ag'?[pulinho(W,2,'emocao'),{s:i,t:.05,b:0}]:[{s:i,t:1.6,b:{fi:'emocao',tr:'sono',cu:'curioso',ge:'nota',re:'suor',ar:'nota'}[pe]||'nota'},{s:i,t:.05,b:0}],0);}}
  function passoEncontro(J,dt){
    if(J.saem.length)passoSaem(J,dt);
    if((J.td=(J.td||0)-dt)<=0&&J.dizer)J.dizer='';
    J.l.forEach(function(W){passoGoma(W,dt);});
    if(J.falta.length&&(J.tv-=dt)<=0){J.tv=J.falta.length>4?.7:1;var m=J.falta.shift(),N=trazMembro(m,J.pos[m.id]);if(N){J.l.push(N);if(J.l.length%2)grito(N,0,1);}else{V3.unhold(m);J.vao=J.vao.filter(function(o){return o!==m;});}}
    var vai=J.falta.length||J.l.some(function(W){return W.enc&&W.enc.f==='vai';});
    if(J.f==='chega'&&!vai)J.f='goma';
    if(J.alvo){var A=J.alvo;if(TECLA.l||TECLA.r||TECLA.u||TECLA.d||!A.enc||A.enc.ganhou)J.alvo=null;
      else if(distEu(A)<alcance(A)||!EU.rota.length){EU.rota=[];daGoma(A);}}
    if(J.f==='goma'){J.tm+=dt;
      if(J.dadas||J.tm>7){J.tr-=dt;if(J.tr<=0){J.tr=2.8;var l=J.l.filter(function(W){return W.enc&&!W.enc.ganhou&&W!==J.alvo&&/^rouba/.test(jeitoGoma(W));});if(l.length)daGoma(sorteia(l));}}
      if(J.l.every(function(W){return W.enc&&W.enc.comeu&&(!W.enc.q.length||W.enc.dorme);})){J.tf=(J.tf===undefined?1.6:J.tf)-dt;if(J.tf<=0)festa(J);}
      else if(J.dadas!==J.ud){J.ud=J.dadas;J.tp=0;}else if((J.tp=(J.tp||0)+dt)>240){acabaJogo();return;}}   /* esqueceu a tela aberta: todos ficam soltos, sem registro */
    else if(J.f==='festa'){J.t-=dt;if(J.t<=0){fimEncontro(J);return;}}
    avisaRoda(J);}
  function festa(J){J.f='festa';J.t=3.4;J.dizer='';EU.rota=[];
    J.l.forEach(function(W,k){tiraGoma(W);W.enc.q=[];W.q=[];W.cur=null;W.perfil=0;W.cam=null;W.d=dirDe(EU.x-W.x,EU.y-W.y);fila(W,[{s:W.m.i,t:.05+k*.07,b:'nota'},pulinho(W,6,'nota')],0);grito(W,k*170,1);});balaoEu('alegria');}
  function fimEncontro(J){var t=J.time,H=historico();
    J.l.forEach(function(W){V3.play(W.m);});H[t.s]={fora:J.fora};try{localStorage.setItem('pokeranch-encontros:'+V3scope,JSON.stringify(H));}catch(e){}
    diarioEvento('team',J.vao.filter(function(m){return J.l.some(function(W){return W.m===m;});}),ATUAL,{from:nomeTime(t)});
    acabaJogo();avisoJogo(nomeTime(t)+' reunido!',1,'goma');}
  function limpaEnc(J){J.l.forEach(function(W){tiraGoma(W);W.enc=null;W.brinca=0;W.cam=null;W.vel=1;W.perfil=0;if(ws.indexOf(W)<0)return;if(W.st==='anda'||W.st==='fila'){W.st='para';W.q=[];W.cur=null;semBalao(W);W.tt=1+Math.random()*3;folha(W);}W.cd=2+Math.random()*4;});
    J.falta.forEach(function(m){V3.unhold(m);});J.saem.forEach(function(s){if(s.some&&ws.indexOf(s.W)>=0){s.W.el.style.opacity='';}});}
  /* saiu do mapa: o time volta para casa */
  function dispersa(){V3.disperse();ENCF=null;}
  /* teclado: E abre as opções do Pokémon mais perto; na hora de jogar, espaço joga para a frente; Esc fecha */
  addEventListener('keydown',function(e){var t=e.target;if(DESC||painelAberto()||e.ctrlKey||e.metaKey||e.altKey||t&&(t.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(t.tagName)))return;
    if(e.code==='Escape'){if(MENU||MURAL){var Wm=MENU&&MENU.W,dentro=Wm&&MENU.el.contains(document.activeElement);if(Wm)Wm.el.classList.remove('on');fechaMenu();if(dentro)Wm.el.focus({preventScroll:true});}   /* o foco volta para o Pokémon, e o próximo toque nele já abre */
    else if(TOR&&!TOR.painel){paraT();avisoJogo('O torneio espera você no mural',1,'punho');}else acabaJogo();return;}
    if((e.code==='Space'||e.code==='Enter')&&TOR&&!TOR.painel&&!(t&&t.closest&&t.closest('.acoes'))){e.preventDefault();if(!e.repeat)torceT();return;}
    if((e.code==='Space'||e.code==='Enter')&&JOGO&&JOGO.w==='treino'&&!(t&&t.closest&&t.closest('.acoes'))){e.preventDefault();if(!e.repeat)bate();return;}
    if(correndo()&&/^(Space|Enter|ArrowUp|KeyW)$/.test(e.code)&&!(t&&t.closest&&t.closest('.acoes'))){e.preventDefault();if(!e.repeat)salta();return;}
    if(e.code==='Space'&&JOGO&&JOGO.w==='mira'&&EU&&!(t&&t.closest&&t.closest('.acoes'))){e.preventDefault();var v=DIR[EU.d],n=Math.hypot(v[0],v[1]);joga(EU.x+v[0]/n*110,EU.y+v[1]/n*110);return;}
    if(e.code!=='KeyE'||!EU||e.repeat)return;
    if(postoInteract()){e.preventDefault();return;}
    if(JOGO&&JOGO.w==='encontro'){var q=null,qd=1e9;JOGO.l.forEach(function(W){if(!W.enc||W.enc.f!=='roda'||W.enc.ganhou)return;var d=distEu(W);if(d<qd){qd=d;q=W;}});if(q)tocaEnc(q);return;}   /* a goma vai para quem está mais perto */
    if(EU.nav){desce();return;}if(distBarco()<58){embarca();return;}if(ENTR&&podeEntrar()){usaEntrada();return;}
    var m=null,md=280;ws.forEach(function(W){if(W===EU||!W.el.isConnected||W.el.style.visibility==='hidden'||W.x<vx0||W.x>vx0+vw||W.y<vy0||W.y>vy0+vh||!opcoes(W).length)return;var d=distEu(W);if(d<md){md=d;m=W;}});if(m)abreMenu(m,true);});
  /* dá para ir reto de um ponto a outro sem bater em nada? (amostra a cada 4 px) */
  function reto(W,x0,y0,x1,y1){if(postoActive&&!(W.voa&&W.alt>0)){return postoReady.line(x0,y0,x1,y1,postoRadius(W));}var d=Math.hypot(x1-x0,y1-y0),n=Math.max(1,Math.ceil(d/2));for(var i=1;i<=n;i++){var t=i/n;if(!pode(W,x0+(x1-x0)*t,y0+(y1-y0)*t))return false;}return true;}
  /* rota até ficar ao lado de um Pokémon: escolhe um lado livre e alcançável; null se não der */
  function rotaAte(W,A,obs){var lados=[[A.x>W.x?-22:22,0],[A.x>W.x?22:-22,0],[0,18],[0,-18]],melhor=null,ml=1e9,obst=obs||obstaculosEu(A);
    for(var i=0;i<lados.length;i++){var x=A.x+lados[i][0],y=A.y+lados[i][1];if(!pode(W,x,y))continue;
      var r=caminho(W,x,y,{obst:obst});if(!r.length)continue;var L=0,px=W.x,py=W.y;for(var q=0;q<r.length;q++){L+=Math.hypot(r[q][0]-px,r[q][1]-py);px=r[q][0];py=r[q][1];}
      if(L<ml){ml=L;melhor=r;}}   /* o lado mais perto de chegar, não o primeiro que der */
    return melhor;}
  /* quem está parado ou dormindo vira obstáculo para o caminho do treinador (contorna em vez de esbarrar) */
  function obstaculosEu(exc){var o=[];ws.forEach(function(O){if(O===EU||O===exc||O.fora||O.segue||O.vem||O.brinca||O.voa&&O.alt>0||O.emCasa&&O.el.style.visibility==='hidden'||!DESC&&tapaTrilha(O.x,O.y,O.r))return;
      if(O.st==='para'||O.dormindo||O.st==='dorme'||O.luta||O.treinando)o.push({x:O.x,y:O.y,r:(EU.r+O.r)*1.1});});return o;}
  /* no modo jogo a câmera é livre (Bruno, 31/12): enquanto o dedo a arrasta ela não é puxada, e quando o treinador anda ela volta até ele deslizando */
  function segueCamera(){if(box.style.overflow==='auto'&&!box.camLivre){var bx=EU.x*S-box.scrollLeft,by=EU.y*S-box.scrollTop;var cw=box.clientWidth,ch=box.clientHeight,dx=bx<cw*.38?bx-cw*.38:bx>cw*.62?bx-cw*.62:0,dy=by<ch*.4?by-ch*.4:by>ch*.6?by-ch*.6:0;
    if(MJ){var p=function(d){var a=Math.abs(d);return a>10?d/a*Math.max(10,a*.14):d;};dx=p(dx);dy=p(dy);}if(dx)box.scrollLeft+=dx;if(dy)box.scrollTop+=dy;}}
  /* ---- torneio do Dojo (Bruno, 31/12; conceito aprovado em imagem, "Levar para o jogo") ----
     Só começa quando ele toca em Começar torneio, no mural. Entram o companheiro, quem já está no Dojo e, pela trilha, os que faltam até oito, sempre com uma dupla de rivais na primeira fase.
     Dois lutam na arena e seis esperam nos lugares de cenas.dojo.torneio.lug (tools/torneio_dojo.py). Ele escolhe por quem torcer: quando o punho brilha em cima do seu, o toque vira golpe forte; sem toque, o golpe sai normal.
     Nada disso mexe na casa, na energia nem nas viagens de ninguém: quem veio de fora é uma visita só do torneio (W.visita) e vai embora no fim. Todos ganham a mesma amizade.
     E (guardado por conta): ids na ordem da chave, win com quem passou (0 a 3 quartas, 4 e 5 semis, 6 final) e seu. TOR: o que está na tela agora. */
  var TOR=null,TDADOS=null,TDADOS_P=null,TVISTO='',MURAL=null;
  /* Vale para qualquer espécie: os tipos vêm do trainer card (m.tipos) ou de torneio.json, a força é a mesma para todos, e o jeito vem da Nature.
     TNAT tem uma ficha para cada uma das 25 Natures. Hoje cada família divide o mesmo jeito (os sete do conceito); para uma Nature ter o seu, basta pôr a diferença em TNAT_SO.
     vida: golpes a mais; forca; ini: força no começo e cresce: quanto sobe por torcida certa ou por golpe levado; contra: chance de esquivar e devolver mais forte; finta: chance de enganar e bater de novo;
     primeiro: ataca antes; carga e brilho: segundos do punho; pausa: espera antes do golpe */
  var TJEITO={ag:{primeiro:1,forca:.94,carga:.55,brilho:.28,pausa:.2},fi:{vida:1,forca:.81,carga:.85,brilho:.34,pausa:.4},tr:{forca:1.29,vida:-.4,carga:1.2,brilho:.42,pausa:.8},cu:{contra:.2,forca:.92,carga:.9,brilho:.36,pausa:.6},
    ge:{forca:1.05,carga:.85,brilho:.6,pausa:.4},re:{ini:.86,cresce:.12,carga:.9,brilho:.4,pausa:.5},ar:{finta:.17,forca:.95,carga:0,brilho:.32,pausa:.35}},TNAT_SO={},TNAT={};
  TT_NATURES.forEach(function(n){TNAT[n]=Object.assign({},TJEITO[TT_FAM[n]],TNAT_SO[n]);});
  function jeitoT(m){return TNAT[m.nature]||TJEITO[m.pe]||TJEITO.ge;}
  /* tabela de tipos dos jogos: quem bate -> [dobro, metade, nada] */
  var TIPOT={normal:['','rock steel','ghost'],fire:['grass ice bug steel','fire water rock dragon',''],water:['fire ground rock','water grass dragon',''],electric:['water flying','electric grass dragon','ground'],grass:['water ground rock','fire grass poison flying bug dragon steel',''],
    ice:['grass ground flying dragon','fire water ice steel',''],fighting:['normal ice rock dark steel','poison flying psychic bug fairy','ghost'],poison:['grass fairy','poison ground rock ghost','steel'],ground:['fire electric poison rock steel','grass bug','flying'],
    flying:['grass fighting bug','electric rock steel',''],psychic:['fighting poison','psychic steel','dark'],bug:['grass psychic dark','fire fighting poison flying ghost steel fairy',''],rock:['fire ice flying bug','fighting ground steel',''],ghost:['psychic ghost','dark','normal'],
    dragon:['dragon','steel','fairy'],dark:['psychic ghost','fighting dark fairy',''],steel:['ice rock fairy','fire water electric steel',''],fairy:['fighting dragon dark','fire poison steel','']};
  function tiposT(m){return m.tipos&&m.tipos.length?m.tipos:TDADOS&&TDADOS.tipos[m.id]||[];}
  /* 1: o melhor golpe do próprio tipo tem vantagem; -1: nenhum passa bem; 0: normal */
  function vantagemT(a,b){var d=tiposT(b),mx=0;tiposT(a).forEach(function(t){var q=TIPOT[t],v=1;if(!q)return;d.forEach(function(x){v*=(' '+q[0]+' ').indexOf(' '+x+' ')>=0?2:(' '+q[1]+' ').indexOf(' '+x+' ')>=0?.5:(' '+q[2]+' ').indexOf(' '+x+' ')>=0?0:1;});if(v>mx)mx=v;});
    return !tiposT(a).length||!d.length?0:mx>=2?1:mx<1?-1:0;}
  function dadosT(){if(!TDADOS_P)TDADOS_P=fetch(u+'torneio.json').then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(v){TDADOS=v;}).catch(function(){TDADOS_P=null;});return TDADOS_P;}
  function chaveT(){return 'pokeranch-torneio-v1:'+(V3scope||'');}
  function lembraT(){var v=null;try{v=JSON.parse(localStorage.getItem(chaveT())||'null');}catch(e){}v=v||{};
    var E=v.at,vivos={};D.mons.forEach(function(m){if(m.id&&!m.npc)vivos[m.id]=1;});
    if(E&&!(Array.isArray(E.ids)&&E.ids.length===8&&Array.isArray(E.win)&&E.win.length<7&&E.ids.every(function(i){return vivos[i];})&&E.win.every(function(i,n){return lutaT(E,n).indexOf(i)>=0;})))v.at=null;   /* alguém saiu do rancho: a chave parada não vale mais */
    return v;}
  function guardaT(E,camp){var v=lembraT();v.at=E;if(camp)v.camp=camp;try{localStorage.setItem(chaveT(),JSON.stringify(v));}catch(e){}}
  function monT(id){return D.mons.find(function(m){return m.id===id;});}
  function nomeT(id){var m=monT(id);return m?(m.nm||m.r).split(' · ')[0]:'?';}
  function rivalT(a,b){return rival({m:monT(a)},{m:monT(b)});}
  function lutaT(E,n){return n<4?[E.ids[2*n],E.ids[2*n+1]]:n<6?[E.win[2*n-8],E.win[2*n-7]]:[E.win[4],E.win[5]];}
  function faseT(n){return n<4?0:n<6?1:2;}
  function nomeFase(n){return n<4?'Quartas, '+(n+1)+'ª luta':n<6?'Semifinal, '+(n-3)+'ª luta':'Final';}
  function embaralha(l){l=l.slice();for(var i=l.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=l[i];l[i]=l[j];l[j]=t;}return l;}
  /* os oito e a chave */
  function sorteiaT(){var todos=embaralha(D.mons.filter(function(m){return m.id&&!m.npc&&!m.fora&&m.w&&m.i;})),S=[],k;if(todos.length<8)return null;
    var tem=function(m){return S.indexOf(m)>=0;},poe=function(m){if(m&&!tem(m)&&S.length<8)S.push(m);},R=function(a,b){return a!==b&&rival({m:a},{m:b});};
    if(COMP&&ws.indexOf(COMP)>=0)poe(monT(COMP.m.id));var fixo=S.length;
    ws.forEach(function(W){if(!W.eu&&W.m.id&&!W.m.npc&&!W.fora&&!W.est&&!W.saiTor)poe(monT(W.m.id));});
    if(!S.some(function(a){return S.some(function(b){return R(a,b);});})){if(S.length===8)S.splice(fixo,1);
      var par=null;embaralha(S).some(function(a){var b=todos.find(function(x){return !tem(x)&&R(a,x);});if(b)par=[b];return !!b;});
      if(!par&&S.length<7)todos.some(function(a){var b=!tem(a)&&todos.find(function(x){return !tem(x)&&R(a,x);});if(b)par=[a,b];return !!b;});
      (par||[]).forEach(poe);}
    todos.forEach(poe);
    var meu=COMP&&tem(monT(COMP.m.id))?COMP.m.id:null;   /* o companheiro já começa com a sua torcida */
    var L=embaralha(S),lutas=[];for(k=0;k<2;k++){var p=null;L.some(function(a){var b=L.find(function(x){return R(a,x);});if(b)p=[a,b];return !!b;});if(p){lutas.push(p);L=L.filter(function(x){return p.indexOf(x)<0;});}}
    while(L.length)lutas.push([L.shift(),L.shift()]);
    return {ids:[].concat.apply([],embaralha(lutas)).map(function(m){return m.id;}),win:[],seu:meu};}
  /* ---- quem luta: contas do golpe, as mesmas com e sem animação ---- */
  function fichaT(id,riv){var m=monT(id),j=jeitoT(m);return {id:id,m:m,j:j,vida:riv?5.2:3.2+(j.vida||0),forca:riv?1:j.ini||j.forca||1,extra:AQUEC[id]?1.2:1};}
  function novaLutaT(a,b){var riv=rivalT(a,b),A=fichaT(a,riv),B=fichaT(b,riv),pa=A.j.primeiro||0,pb=B.j.primeiro||0;return {q:[A,B],riv:riv,vez:!riv&&pa!==pb?(pa>pb?0:1):Math.random()<.5?0:1};}
  function golpeT(L,forte){var a=L.q[L.vez],b=L.q[1-L.vez],v=L.riv?0:vantagemT(a.m,b.m),r={v:v,esquiva:!L.riv&&Math.random()<(b.j.contra||0),finta:!L.riv&&Math.random()<(a.j.finta||0)};
    var d=a.forca*a.extra*(v>0?1.2:v<0?.85:1)*(.85+Math.random()*.3)*(forte?1.3:1);a.extra=1;
    if(forte&&a.j.cresce&&!L.riv)a.forca+=a.j.cresce;if(b.j.cresce&&!L.riv)b.forca+=b.j.cresce;
    if(r.esquiva){d*=.35;b.extra=1.3;}b.vida-=d;r.fim=b.vida<=.02;if(!r.finta||r.fim)L.vez=1-L.vez;return r;}
  function resolveT(L){for(var k=0;k<80;k++){var a=L.vez;if(golpeT(L,false).fim)return a;}return 0;}
  /* ---- mural ---- */
  function bandeiraT(on){if(!CEN)return;CEN.objs.forEach(function(o){if(o.nome==='bandeira_punho'&&o.oculto!==(on?0:1)){o.oculto=on?0:1;CEN.suja=1;}});}
  function criaMural(){MURAL=null;var K=C.torneio;if(!K)return;bandeiraT(false);if(DESC)return;dadosT();
    var b=document.createElement('button');b.type='button';b.className='mural-bt';b.setAttribute('aria-label','Mural do Dojo');b.title='Mural do Dojo';b.style.left=(K.mural[0]-24)+'px';b.style.top=(K.mural[1]-44)+'px';b.style.zIndex=K.mural[1]+1;camada.appendChild(b);
    b.addEventListener('click',function(e){if(TOR||JOGO&&JOGO.w!=='treino')return;e.stopPropagation();if(MURAL)fechaMural();else abreMural(e.detail===0);});bandeiraT(!!lembraT().at);}
  function fechaMural(){if(MURAL){MURAL.el.remove();MURAL=null;}}
  function abreMural(teclado){if(TOR)return;if(!V3ready){avisoJogo('Os Pokémon ainda estão chegando',1,'punho');return;}fechaMenu();var v=lembraT(),el=pilula('menu-nome mural');bandeiraT(!!v.at);
    el.innerHTML='<span class="nm"></span><div class="ops"><button type="button" class="um">'+icoItem('punho')+'<b></b></button></div>';
    el.firstChild.textContent=v.at?nomeFase(v.at.win.length):v.camp?'Campeão: '+(monT(v.camp.id)?nomeT(v.camp.id):v.camp.nome):'Mural do Dojo';el.querySelector('b').textContent=v.at?'Continuar':v.camp?'Novo torneio':'Começar torneio';
    el.querySelector('button').addEventListener('click',function(){fechaMural();comecaT();});var manual=document.createElement('button');manual.type='button';manual.className='dojo-manual';manual.textContent='Treino de ação';manual.addEventListener('click',abreDojoManual);el.querySelector('.ops').appendChild(manual);MURAL={el:el,t:9};poeMural();if(teclado)el.querySelector('button').focus({preventScroll:true});}
  function poeMural(){var K=C.torneio.mural,m=MURAL.el.offsetWidth/2/S+3,x=Math.max(vx0+m,Math.min(vx0+vw-m,K[0])),y=K[1]-46,b=y-MURAL.el.offsetHeight/S<vy0+2;
    MURAL.el.style.transformOrigin=b?'50% 0':'50% 100%';MURAL.el.style.transform='translate3d('+x.toFixed(1)+'px,'+(b?K[1]+6:y).toFixed(1)+'px,0) translate(-50%,'+(b?'0':'-100%')+') scale('+(1/S).toFixed(4)+')';}
  /* ---- começar, parar e ir embora ---- */
  function comecaT(){if(TOR||DOJO_MANUAL||DESC||!C.torneio||!V3ready)return;var s=sceneSerial;Promise.resolve(dadosT()).then(function(){if(TOR||DOJO_MANUAL||s!==sceneSerial)return;
      if(!EU){GEN=defaultTrainer();try{localStorage.setItem(betaTrainerKey(),GEN);}catch(e){}marcaEu();criaEu();}
      var E=lembraT().at||sorteiaT();if(!E){avisoJogo('O torneio precisa de oito Pokémon no rancho',1,'punho');return;}
      acabaJogo();limpaCenas();fechaMenu();guardaT(E);bandeiraT(true);
      TOR={E:E,f:'chega',t:0,tc:0,vem:[],lug:[],dentro:[],L:null,dica:pilula('dica-jogo'),painel:null,med:null};
      var tem={};E.ids.forEach(function(id){tem[id]=1;});
      ws.slice().forEach(function(W){if(!W.eu&&W.m.id&&!tem[W.m.id]&&W.visita)removeMoradorV3(W);});
      E.ids.forEach(function(id){var W=ws.find(function(o){return o.m.id===id;});if(W&&(W.est||W.fora)){removeMoradorV3(W);W=null;}if(W)pegaT(W);else TOR.vem.push(id);});
      TECLA={};EU.rota=caminho(EU,C.torneio.eu[0],C.torneio.eu[1],{aproximar:true});arrumaT(E.win.length);dizT(TOR.vem.length?'Os outros estão chegando':'Todos aos seus lugares');});}
  /* o Pokémon para o que estava fazendo e passa a ser do torneio */
  function pegaT(W){if(W.emCasa||W.dormindo||W.indo)acorda(W,true);W.finalCombate=null;W.treinar=0;W.treinoFim=0;W.treinando=0;if(W.soltaAlvo){W.soltaAlvo();W.soltaAlvo=null;}
    if(W.segue){W.segue=0;W.eraSegue=1;}W.vem=null;W.brinca=0;W.mergulha=null;W.cam=null;W.vel=1;W.viagem=null;W.trilha=[];W.rota=[];W.q=[];W.cur=null;W.pausa=0;W.saiArena=0;W.saindo=0;W.saiTor=0;W.dormindo=0;W.pulo=null;W.some=0;W.el.style.opacity='';semBalao(W);
    W.luta=1;W.torneio=1;W.perfil=1;W.vv=2.4;W.st='vai';W.chegou=1;W.tx=W.x;W.ty=W.y;W.lado0=W.d;folha(W);return W;}
  /* quem no rancho só nada entra com a folha de terra firme (m.seco, tools/reserva_terra.py) e sem a água em volta */
  function trazT(id){var m=monT(id);if(!m)return false;if(m.n||m.sub||m.meio)m=Object.assign({},m,m.sub?m.seco:null,{n:0,sub:0,meio:0});
    var s=C.saidas.L;if(!criaMoradorAtual||!criaMoradorAtual(m,s[0],[s[1]+16,s[2]]))return false;var W=ws[ws.length-1];W.casa=null;W.alt=0;W.visita=1;pegaT(W);grito(W,0,1);return true;}
  function doT(id){return ws.find(function(W){return W.torneio&&W.m.id===id;});}
  function vaiT(W,x,y,d){if(!W)return;semBalao(W);W.q=[];W.cur=null;W.st='vai';W.chegou=0;W.vt=0;W.tx=x;W.ty=y;W.lado0=d;W.some=0;W.rota=W.alt>0?[]:rota(W,x,y)||[];folha(W);desenha(W);}   /* desenha na hora: os moradores são redesenhados menos vezes por segundo, e a folha nova com a posição da antiga piscava */
  function poeT(W,x,y,d){W.x=x;W.y=y;W.alt=0;W.rota=[];W.some=0;W.el.style.opacity='';W.st='vai';W.chegou=1;W.tx=x;W.ty=y;W.d=W.lado0=d;folha(W);desenha(W);}
  function tocaT(W,s,b){W.q=[];W.cur={s:s};W.tt=1e9;W.st='fila';folha(W);desenha(W);if(b)balao(W,b);else if(b===0)semBalao(W);}
  function porteT(m){return (m.lw||20)*(m.k||1);}
  function marcaT(){var p=TOR.par,w=porteT(doT(p[0])?doT(p[0]).m:monT(p[0]))+porteT(doT(p[1])?doT(p[1]).m:monT(p[1]));return Math.max(36,Math.min(50,12+w*.5));}
  /* lugares para a luta n: quem luta vai para a arena, e quem saiu dela fica com os lugares vagos */
  function arrumaT(n){var K=C.torneio,T=TOR,N=lutaT(T.E,n),k;T.par=N;
    if(!T.lug.length)T.lug=T.E.ids.filter(function(i){return N.indexOf(i)<0;});
    else{var sai=T.dentro.filter(function(i){return N.indexOf(i)<0;});N.forEach(function(i){if(T.dentro.indexOf(i)<0){k=T.lug.indexOf(i);T.lug[k]=sai.shift();}});}
    T.dentro=N.slice();T.alvo={};var h=marcaT();T.h=h;T.lug.forEach(function(i,j){T.alvo[i]=K.lug[j];});T.alvo[N[0]]=[K.arena[0]-h,K.arena[1],2];T.alvo[N[1]]=[K.arena[0]+h,K.arena[1],6];
    T.E.ids.forEach(function(i){var W=doT(i),a=T.alvo[i];if(W&&Math.hypot(W.x-a[0],W.y-a[1])>3)vaiT(W,a[0],a[1],a[2]);else if(W)poeT(W,a[0],a[1],a[2]);});}
  function paraT(troca){var T=TOR;if(!T)return;TOR=null;T.dica.remove();if(T.painel)T.painel.remove();if(T.med)T.med.remove();if(troca)return;
    bandeiraT(!!lembraT().at);
    ws.forEach(function(W){if(!W.torneio)return;semBalao(W);W.alt=0;
      if(W.visita){var s=C.saidas.L;W.saiTor=1;vaiT(W,s[1]+14,s[2],6);return;}
      W.torneio=0;W.luta=0;W.vv=0;W.perfil=0;W.lutouDojo=1;W.q=[];W.cur=null;W.st='para';W.tt=1+Math.random()*3;W.cd=12;W.nasceu=performance.now();if(W.eraSegue){W.eraSegue=0;W.segue=1;W.ocio=0;if(EU)EU.rastro=[];}folha(W);});
    salvaV3();}
  /* visitas voltando pela trilha */
  function passoSaidaT(){ws.slice().forEach(function(W){if(W.saiTor&&(W.chegou||W.vt>30))removeMoradorV3(W);});}
  function dizT(t,bt){var d=TOR.dica;d.innerHTML=icoItem('punho')+'<span role="status"></span>';d.querySelector('span').textContent=t;
    var b=document.createElement('button');b.type='button';b.textContent=bt?'Pular':'Parar';b.addEventListener('click',function(){if(TOR.f==='festa')TOR.t=0;else if(bt)pulaT();else{paraT();avisoJogo('O torneio espera você no mural',1,'punho');}});if(TOR.f==='festa')b.textContent='Ver a chave';d.appendChild(b);}
  /* ---- a chave, no quadro de avisos do PMD. As medidas são em 336x254; 1em = 10 dessas unidades ---- */
  function em(v){return (v/10).toFixed(3)+'em';}
  function cartaT(id,o){var b=document.createElement(o.bt?'button':'span'),m=id&&monT(id);b.className='tc'+(id?'':' vazio')+(o.fora?' fora':'')+(id&&id===TOR.E.seu?' seu':'');b.style.cssText='left:'+em(o.x)+';top:'+em(o.y)+';width:'+em(o.w)+';height:'+em(o.h);
    if(!m){var v=document.createElement('b');v.textContent='?';b.appendChild(v);return b;}
    var W=doT(id),q=W?W.m:m,s=q.i,cab=o.h-(o.nome?13:3),lin=s[4].length<4?(o.dir?1:0):(o.dir?3:2),e=Math.min(1.45,q.k||1,(o.w-4)/(q.lw||20),Math.max(.62,(cab-2)/(q.ch||24))),alt=(q.ch||24)*e;
    var f=document.createElement('i'),top=Math.max(1.5,cab-alt)-(s[1]-(s[4][lin]||0)-(q.ch||24))*e;
    f.style.cssText='left:'+em((o.w-s[0]*e)/2)+';top:'+em(top)+';width:'+em(s[0]*e)+';height:'+em(s[1]*e)+';background-image:url('+JSON.stringify(q.at[0])+');background-size:'+em(q.at[1]*e)+' '+em(q.at[2]*e)+';background-position:0 '+em(-(s[5]+lin*s[1])*e);
    var j=document.createElement('u');j.style.height=em(o.h-(o.nome?12:1));j.appendChild(f);b.appendChild(j);if(o.nome){var nm=document.createElement('b');nm.textContent=nomeT(id);b.appendChild(nm);}
    if(id===TOR.E.seu){var l=document.createElement('em');l.className='laco';b.appendChild(l);}
    if(o.bt){b.type='button';b.setAttribute('aria-label','Torcer por '+(m.nm||m.r));b.setAttribute('aria-pressed',String(id===TOR.E.seu));if(o.fora)b.disabled=true;else b.addEventListener('click',function(){TOR.E.seu=TOR.E.seu===id?null:id;guardaT(TOR.E);grito({m:m},0,1);pintaChave(id);});}
    return b;}
  function vivoT(E,id){var n=E.win.length;if(!id)return false;for(var k=0;k<n;k++)if(lutaT(E,k).indexOf(id)>=0&&E.win[k]!==id)return false;return true;}
  function pintaChave(foco){var P=TOR.painel,E=TOR.E,n=E.win.length,q=P.querySelector('.tq'),ys=[36,80,130,174],l=[],yq=[78,172];q.replaceChildren();
    var li=function(p,on){l.push([p,on]);};
    [0,1].forEach(function(d){var X=function(v){return d?336-v:v;};
      [0,1].forEach(function(i){var w=E.win[2*d+i];[0,1].forEach(function(k){var y=ys[2*i+k]+20;li([[X(82),y],[X(90),y],[X(90),yq[i]],[X(98),yq[i]]],w!=null&&w===E.ids[4*d+2*i+k]);});
        li([[X(116),yq[i]],[X(116),125],[X(128),125]],E.win[4+d]!=null&&E.win[4+d]===w);});});
    li([[148,125],[188,125]],0);li([[168,125],[168,95]],n===7);l.sort(function(a,b){return a[1]-b[1];});
    var pt=function(p){return p.map(function(z){return z.join();}).join(' ');};
    q.innerHTML='<svg viewBox="0 0 336 254" aria-hidden="true">'+l.map(function(p){return '<polyline points="'+pt(p[0])+'" stroke="#5b2f14" stroke-width="5"/>';}).join('')+l.map(function(p){return '<polyline points="'+pt(p[0])+'" stroke="'+(p[1]?'#ffe34a':'#c98f55')+'" stroke-width="2.6"/>';}).join('')+'</svg>';
    E.ids.forEach(function(id,k){var d=k>3,i=k%4;q.appendChild(cartaT(id,{bt:n<7,nome:1,dir:d,x:d?254:8,y:ys[i],w:74,h:40,fora:!vivoT(E,id)}));
      if(!(k%2)&&rivalT(id,E.ids[k+1])){var r=document.createElement('em');r.className='riv';r.title='Rivais';r.style.left=em(d?247.5:71.5);r.style.top=em(ys[i]+33.5);q.appendChild(r);}});
    [0,1].forEach(function(d){[0,1].forEach(function(i){var id=E.win[2*d+i];q.appendChild(cartaT(id,{dir:d,x:d?201:97,y:yq[i]-17,w:38,h:34,fora:id&&!vivoT(E,id)}));});q.appendChild(cartaT(E.win[4+d],{dir:d,x:d?173:127,y:108,w:36,h:34}));});
    q.appendChild(cartaT(E.win[6]||null,{x:146,y:53,w:44,h:42}));var med=document.createElement('em');med.className='med';q.appendChild(med);
    P.querySelector('.th').textContent=n===7?nomeT(E.win[6])+' é o campeão!':!E.seu?'Toque em quem você quer torcer':vivoT(E,E.seu)?'Você torce por '+nomeT(E.seu):nomeT(E.seu)+' saiu. Escolha outro';
    if(foco){var b=[].slice.call(q.querySelectorAll('button'))[E.ids.indexOf(foco)];if(b)b.focus({preventScroll:true});}}
  function abreChave(){var n=TOR.E.win.length,P=document.createElement('dialog');P.className='tor-chave';P.setAttribute('aria-label','Chave do torneio do Dojo');
    P.innerHTML='<div class="tq"></div><h2>Torneio do Dojo</h2><p class="th" role="status"></p><button type="button" class="tb"></button><button type="button" class="tx" aria-label="Fechar a chave"><span class="pr-i fecha"></span></button>';TOR.painel=P;
    P.querySelector('.tb').textContent=n===0?'Começar as quartas':n===4?'Começar a semifinal':n===6?'Começar a final':n===7?'Fechar':'Continuar';
    P.querySelector('.tb').onclick=function(){if(n===7)paraT();else fechaChave();};P.querySelector('.tx').onclick=function(){paraT();if(n<7)avisoJogo('O torneio espera você no mural',1,'punho');};
    P.addEventListener('cancel',function(e){e.preventDefault();P.querySelector('.tx').click();});document.body.appendChild(P);pintaChave();if(P.showModal)P.showModal();else P.setAttribute('open','');P.querySelector('.tb').focus({preventScroll:true});}
  function fechaChave(){if(!TOR||!TOR.painel)return;TOR.painel.remove();TOR.painel=null;}
  /* ---- as lutas ---- */
  function minhaT(){return TOR.par.indexOf(TOR.E.seu)>=0;}
  function chamadaT(){return (TOR.L.riv?'Rivais: ':TOR.E.win.length===6?'Final: ':'')+nomeT(TOR.par[0])+' x '+nomeT(TOR.par[1]);}
  function pulaT(){var T=TOR,L=T.L;if(!L||T.f==='fimluta'||T.f==='entra'){if(T.f==='entra')T.pula=1;return;}var g=resolveT(L);L.q.forEach(function(q){var a=T.alvo[q.id],W=doT(q.id);if(W)poeT(W,a[0],a[1],a[2]);});venceT(g);}
  function venceT(g){var T=TOR,L=T.L,a=doT(L.q[g].id),b=doT(L.q[1-g].id),x=a&&a.m.x[a.m.x.length-1];T.g=g;T.f='fimluta';T.t=T.E.win.length===6?.9:1.7;if(a)tocaT(a,x||a.m.i,'musica');if(b)tocaT(b,b.m.hu||b.m.i,'dor');
    T.E.win.push(L.q[g].id);if(T.E.win.length<7)guardaT(T.E);dizT(nomeT(L.q[g].id)+(T.E.win.length===7?' venceu a final!':' passou!'));}
  function vezT(){var T=TOR,L=T.L,q=L.q[L.vez],W=doT(q.id),meu=q.id===T.E.seu;L.q.forEach(function(z){var o=doT(z.id);if(o){tocaT(o,o.m.i,0);o.d=T.alvo[z.id][2];}});T.forte=false;T.tocou=0;
    T.carga=(q.j.carga||.5+Math.random()*.7)*(.95+Math.random()*.15);T.brilho=q.j.brilho;T.pt=-(q.j.pausa||.3)*.5;T.q0=-1;T.f=meu?'punho':'pausa';T.t=(q.j.pausa||.3)*.7+.12;
    if(meu){dizT(GPFRAME&&GPFRAME.owner!=null?(GPFRAME.profile==='playstation'?'✕':'A')+' quando o punho brilhar':'Toque quando o punho brilhar');if(W){balao(W,'raiva',1);T.ic=W.bl.querySelector('.ico');T.ic.style.animation='none';}}}
  function atacaT(){var T=TOR,L=T.L,a=L.vez,A=doT(L.q[a].id),s=A.m.ba||A.m.w;if(A.bl)A.bl.classList.remove('brilha');semBalao(A);tocaT(A,s);T.f='golpe';T.at=a;T.t=0;T.dur=Math.max(.55,A.m.ba?dur(s):.6);T.hit=T.dur*.45;T.bateu=0;T.ultimo=0;T.esp=null;
    var B=doT(L.q[1-a].id),tp=T.forte&&B&&tipoG(A,B.m);T.vai=0;if(!B)return;
    /* torcida na hora certa: sai o golpe inteiro, sem sair do lugar; senão corre até encostar no corpo do outro */
    if(tp){tocaT(A,A.m.i);T.hit=T.dur=1e9;T.esp=especialG({W:A,B:B,tp:tp,vel:Math.max(1.6,velG(A.m)*1.5),semRecuo:1,ataca:function(){tocaT(A,s);},para:function(){tocaT(A,A.m.i);},acerta:function(){T.hit=T.t;},acaba:function(){T.dur=T.t;},vivo:function(){return TOR===T&&T.f==='golpe';}});return;}
    var f=0,t=0;while(f<s[2]-1&&t+s[3][f]/60<=T.hit){t+=s[3][f]/60;f++;}T.vai=A.m.ba?Math.abs(encostaG(A,f,corpoG(B))):Math.max(6,2*T.h-(porteT(A.m)+porteT(B.m))*.42);}
  function torceT(){var T=TOR;if(!T||T.f!=='punho'||T.pt<-.1)return;var p=T.pt-T.carga;T.forte=p>=-.05&&p<=T.brilho+.08;dizT(T.forte?'Na hora!':p<0?'Cedo demais':'Passou da hora');atacaT();}
  function passoLutaT(dt){var T=TOR,L=T.L,i;
    if(T.f==='pausa'){T.t-=dt;if(T.t<=0)atacaT();return;}
    if(T.f==='punho'){T.pt+=dt;var k=T.pt>T.carga+T.brilho+.24?8:quadroPunho(T);if(k===8){atacaT();return;}if(k!==T.q0&&T.ic){T.q0=k;T.ic.style.backgroundPosition=(-16*k)+'px -64px';doT(T.E.seu).bl.classList.toggle('brilha',k===4);}return;}
    if(T.f==='golpe'){var A=doT(L.q[T.at].id),B=doT(L.q[1-T.at].id);if(!A||!B){paraT();return;}var a=T.alvo[A.m.id],b=T.alvo[B.m.id],sg=T.at?-1:1,vai=T.vai;T.t+=dt;
      var p=T.t<T.hit?T.t/T.hit:T.t<T.dur?1:Math.max(0,1-(T.t-T.dur)/.22);A.x=a[0]+sg*vai*p;A.y=a[1]+(p>.4&&vai?1:0);
      if(T.t>=T.hit&&!T.bateu){T.bateu=1;var r=T.r=golpeT(L,T.forte);T.kb=r.esquiva?0:T.forte?9:5;if(!T.esp){var cB=corpoG(B);faiscaEm(cB.fx,cB.cy,T.forte);if(!r.esquiva)faiscaG(cB.fx,cB.cy,A,tamG(cB));}else if(r.esquiva)T.esp.fixo=alvoG(T.esp);tocaT(B,r.esquiva?B.m.i:B.m.hu||B.m.i,r.esquiva?'emocao':0);
        if(minhaT()&&(T.forte||r.v>0||r.esquiva||r.finta))dizT(r.esquiva?nomeT(B.m.id)+' esquivou':T.forte?(r.v>0?'Em cheio, com vantagem de tipo!':'Em cheio!'):r.v>0?'Vantagem de tipo!':nomeT(A.m.id)+' enganou e bate de novo');}
      if(T.bateu){var q=T.t-T.hit;B.x=b[0]+sg*T.kb*Math.max(0,q<.12?q/.12:1-(q-.12)/.35);if(T.r.esquiva)B.x=b[0]+sg*10*Math.sin(Math.min(1,q/.5)*Math.PI);
        if(q>.45&&!T.volta1&&!T.r.fim){T.volta1=1;tocaT(B,B.m.i);}}
      if(T.t>=T.dur&&A.cur&&A.cur.s!==A.m.i)tocaT(A,A.m.i);
      desenha(A);desenha(B);
      if(T.t>=T.dur+.24&&T.t>=T.hit+.5){T.volta1=0;A.x=a[0];A.y=a[1];B.x=b[0];if(T.r.fim)venceT(T.at);else vezT();}}}
  function passoTorneio(dt){if(MURAL){if((MURAL.t-=dt)<=0||C!==D.cenas.dojo)fechaMural();else poeMural();}
    if(C.torneio&&V3ready&&!DESC&&TVISTO!==V3scope+sceneSerial){TVISTO=V3scope+sceneSerial;bandeiraT(!!TOR||!!lembraT().at);}   /* a conta e os Pokémon dos cards chegam depois do mapa: só então dá para saber se há um torneio parado */
    passoSaidaT();var T=TOR,W,K=C.torneio;if(!T)return;if(!EU||!K||!EU.el.isConnected){paraT();return;}
    if(!EU.rota.length&&!EU.anda&&EU.d!==0&&Math.hypot(EU.x-K.eu[0],EU.y-K.eu[1])<30){EU.d=0;desenhaEu();}
    else if(!EU.rota.length&&!EU.anda&&(T.te=(T.te||0)-dt)<=0){T.te=3;EU.rota=caminho(EU,K.eu[0],K.eu[1],{aproximar:true});}   /* trocou de treinador no meio: o novo também vai para o lugar dele */
    if((T.tl=(T.tl||0)-dt)<=0){T.tl=1;limpaArena([]);}
    cameraT(dt);poeDica(T);
    if(T.f==='chega'){T.t+=dt;T.tc-=dt;
      if(T.vem.length&&T.tc<=0){T.tc=.85;T.tent=(T.tent||0)+1;if(trazT(T.vem[0])||T.tent>8){var id=T.vem.shift(),a=T.alvo[id];T.tent=0;W=doT(id);if(W)vaiT(W,a[0],a[1],a[2]);else{paraT();avisoJogo(nomeT(id)+' não conseguiu chegar',1,'punho');return;}}return;}
      if(T.vem.length)return;
      T.E.ids.forEach(function(i){var o=doT(i),a=T.alvo[i];if(o&&o.vt>20&&!o.chegou)poeT(o,a[0],a[1],a[2]);});
      if(T.E.ids.every(function(i){return (doT(i)||{}).chegou;})){T.f='entra';abreChave();}return;}
    if(T.painel)return;
    if(!T.E.ids.every(doT)){paraT();return;}
    if(T.f==='entra'){var p=T.par.map(doT);if(!T.L){T.L=novaLutaT(T.par[0],T.par[1]);dizT(chamadaT(),!minhaT());}
      p.forEach(function(o){var a=T.alvo[o.m.id];if(!o.chegou&&o.vt>16)poeT(o,a[0],a[1],a[2]);});
      if(!p[0].chegou||!p[1].chegou)return;encaraLuta(p[0],p[1]);T.f='olha';T.t=T.L.riv?1.7:.8;preparaG(p[0],p[1]);p.forEach(function(o){tocaT(o,o.m.i,T.L.riv||T.E.win.length===6?'batalha':0);});if(T.pula){T.pula=0;pulaT();}return;}
    if(T.f==='olha'){T.t-=dt;if(T.t<=0)vezT();return;}
    if(T.f==='fimluta'){T.t-=dt;if(T.t>0)return;T.L=null;var n=T.E.win.length;if(n===7){festaT();return;}
      arrumaT(n);T.f='entra';if(faseT(n)!==faseT(n-1))abreChave();return;}
    if(T.f==='festa'){T.t-=dt;var c=doT(T.E.win[6]);if(c&&T.med){T.med.style.transform='translate3d('+Math.round(c.x-17)+'px,'+Math.round(c.y-(c.m.ch||24)*(c.m.k||1)-26-(Math.floor(T.t*3)%2))+'px,0)';}
      if((T.tb=(T.tb||0)-dt)<=0){T.tb=.7;T.k=(T.k||0)+1;T.E.ids.forEach(function(i,j){var o=doT(i);if(!o||!o.chegou&&o.st==='vai'||i===T.E.win[6])return;if((j+T.k)%3===0){tocaT(o,o.m.x[o.m.x.length-1]||o.m.i,j%2?'alegria':'nota');}else if((j+T.k)%3===2)tocaT(o,o.m.i,0);});}
      if(T.t<=0){T.f='fim';abreChave();}return;}
    if(T.f==='fim')return;
    passoLutaT(dt);}
  /* o campeão no meio, com a medalha, e todos em volta; a mesma amizade para os oito */
  function festaT(){var T=TOR,E=T.E,c=E.win[6],v=lutaT(E,6).find(function(i){return i!==c;}),K=C.torneio,W=doT(c);
    guardaT(null,{id:c,nome:nomeT(c),t:Date.now()});E.ids.forEach(function(i){V3.play(monT(i));});diarioEvento('tourney',[monT(c),monT(v)],'dojo',{from:E.seu===c?'torcida':'',to:String(Date.now())});
    T.f='festa';T.t=7;W.perfil=0;vaiT(W,K.arena[0],K.arena[1]+6,0);vaiT(doT(v),K.arena[0]+62,K.arena[1]+16,6);T.med=document.createElement('i');T.med.className='medalha';camada.appendChild(T.med);
    balaoEu('nota');grito(W,300,1);dizT(nomeT(c)+' é o campeão!');}
  function cameraT(dt){if(box.style.overflow!=='auto')return;var T=TOR,cw=box.clientWidth,ch=box.clientHeight,k=Math.min(1,dt*2.5),x=C.torneio.arena[0],y=C.torneio.arena[1]-14;if(T.f==='chega'&&T.t<3.5){x=EU.x;y=EU.y;}
    T.cx=T.cx===undefined?box.scrollLeft:T.cx;T.cy=T.cy===undefined?box.scrollTop:T.cy;T.cx+=(Math.max(0,Math.min(D.w*S-cw,x*S-cw/2))-T.cx)*k;T.cy+=(Math.max(0,Math.min(D.h*S-ch,y*S-ch/2))-T.cy)*k;box.scrollLeft=T.cx;box.scrollTop=T.cy;}
  mapa.addEventListener('pointerdown',function(e){if(TOR&&e.isPrimary!==false&&!(e.button>0)&&!(e.target.closest&&e.target.closest('.acoes')))torceT();});
  /* ---------- Golpes por tipo (Bruno, 31/12; conceito aprovado em imagem, "só ajusta melhor o hitbox") ----------
     Vale para qualquer espécie e qualquer Nature: o tipo dá o golpe (dois tipos, dois golpes) e a Nature diz quando e em que ritmo ele sai (GFAM); nenhum nome de Pokémon mora aqui.
     Hitbox: corpoG lê os pixels do quadro que está na tela (guardado por folha, linha e quadro) e devolve o corpo visível em pixels do mapa. O golpe sai da boca de quem ataca, no quadro mais esticado
     do ataque, e chega no meio do corpo de quem apanha; a dor e o recuo começam nesse mesmo tique. O tamanho do efeito acompanha o corpo atingido.
     Folhas e quadros: golpes.json e img/reserva/fx/golpe-*.webp (tools/golpes.py), cada tipo só baixa quando vai lutar. Tique de 80 ms, como no conceito; TS é o tique em que o golpe sai.
     Três telas pequenas só na área da luta: chão (atrás dos dois), meio (na frente do alvo e atrás de quem ataca) e frente. */
  var GDAD=null,GDAD_P=null,GIMG={},GS=[],GCORPO=new WeakMap(),GTELA=null,TS=9,TQ=.08;
  /* perto: mais golpes de perto; longe: mais especiais; vel: ritmo da carga; revida: responde com o especial; fim: guarda para o fim; reveza: um de cada */
  var GFAM={Adamant:'perto',Brave:'perto',Lonely:'perto',Naughty:'perto',Modest:'longe',Quiet:'longe',Mild:'longe',Rash:'longe',Timid:'rapido',Hasty:'rapido',Jolly:'rapido',Naive:'rapido',
    Bold:'revida',Relaxed:'revida',Impish:'revida',Lax:'revida',Calm:'fim',Gentle:'fim',Careful:'fim',Sassy:'fim',Hardy:'reveza',Docile:'reveza',Serious:'reveza',Bashful:'reveza',Quirky:'reveza'};
  function jeitoG(m){return GFAM[m.nature]||'reveza';}
  function velG(m){return {rapido:2,longe:1.1,perto:1.25,revida:.95}[jeitoG(m)]||1.15;}
  function imgG(src){var i=GIMG[src];if(!i){i=GIMG[src]=new Image();i.src=src;}return i;}
  function dadosG(){if(!GDAD_P)GDAD_P=fetch(u+'golpes.json').then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(v){GDAD=v;}).catch(function(){GDAD_P=null;});return GDAD_P;}
  function folhaG(tp){return imgG(u+'img/reserva/fx/'+GDAD.f[tp]);}
  /* chama cedo, quando a luta é marcada: na hora do golpe tudo já chegou */
  function preparaG(){if(calmo)return;var l=[].slice.call(arguments);Promise.all([dadosG(),dadosT()]).then(function(){if(!GDAD)return;folhaG('faisca');l.forEach(function(W){if(!W)return;imgG(W.m.at[0]);tiposT(W.m).forEach(function(t){if(GDAD.f[t])folhaG(t);});});}).catch(function(){});}
  function prontoG(tp){if(!GDAD||!GDAD.f[tp])return false;var i=folhaG(tp);return !!(i.complete&&i.naturalWidth);}
  /* dois tipos: o que tem vantagem sobre o alvo sai mais; sem vantagem, reveza */
  function tipoG(W,m){if(calmo||!W.m.ba)return null;var l=tiposT(W.m).filter(prontoG);if(l.length>1&&m){var d=tiposT(m),v=l.map(function(t){var q=TIPOT[t],n=1;d.forEach(function(x){n*=(' '+q[0]+' ').indexOf(' '+x+' ')>=0?2:(' '+q[1]+' ').indexOf(' '+x+' ')>=0?.5:(' '+q[2]+' ').indexOf(' '+x+' ')>=0?0:1;});return n;});
      if(v[0]!==v[1]&&Math.random()<.75)return l[v[0]>v[1]?0:1];}
    return l.length?l[(W.gvez=(W.gvez|0)+1)%l.length]:null;}
  /* ---- hitbox: o corpo visível de um quadro ---- */
  function lidoG(m,s,ln,f){var c=GCORPO.get(s),k=ln+','+f;if(!c)GCORPO.set(s,c={});if(c[k]!==undefined)return c[k];var im=imgG(m.at[0]);if(!im.complete||!im.naturalWidth)return null;
    var w=s[0],h=s[1],r=null,d,x,y;try{if(!GTELA)GTELA=document.createElement('canvas');GTELA.width=w;GTELA.height=h;var g=GTELA.getContext('2d',{willReadFrequently:true});g.clearRect(0,0,w,h);g.drawImage(im,f*w,(s[5]||0)+ln*h,w,h,0,0,w,h);d=g.getImageData(0,0,w,h).data;}catch(e){return c[k]=null;}
    var n=0,sx=0,sy=0,L=[],col=new Array(w).fill(0),lin=[];
    for(y=0;y<h;y++){var a=w,b=-1,q=0;for(x=0;x<w;x++)if(d[(y*w+x)*4+3]>100){n++;q++;sx+=x;sy+=y;col[x]++;if(x<a)a=x;b=x;}L.push([a,b]);lin.push(q);}
    if(n<12)return c[k]=null;
    /* sem os 2% de cada lado: antena, fio de rabo e faísca solta não contam como corpo */
    var corta=function(l,p){var t=0;for(var i=0;i<l.length;i++){t+=l[i];if(t>n*p)return i;}return l.length-1;},x0=corta(col,.02),x1=corta(col,.98)+1,y0=corta(lin,.02),y1=corta(lin,.98)+1;
    r={n:n,x0:x0,x1:x1,y0:y0,y1:y1,cx:sx/n+.5,cy:sy/n+.5};
    /* boca: a primeira coluna da cabeça, vinda da frente, com espessura de focinho; chifre, bigode e ferrão são finos e não contam */
    var a0=Math.round(y0+(y1-y0)*.12),a1=Math.round(y0+(y1-y0)*.66),grosso=Math.max(4,Math.round((y1-y0)*.17)),acha=function(dir){for(var i=0;i<w;i++){var X=dir>0?w-1-i:i,run=0,ini=0,best=null;
        for(var j=a0;j<=a1+1;j++){if(j<=a1&&j<h&&d[(j*w+X)*4+3]>100){if(!run)ini=j;run++;}else{if(run>=grosso&&(!best||run>best[1]))best=[ini,run];run=0;}}
        if(best)return [Math.max(x0,Math.min(x1,dir>0?X+1:X)),best[0]+best[1]/2];}
      return [dir>0?x1:x0,r.cy];};
    /* frente: onde o golpe encosta, na altura do meio do corpo */
    var frente=function(dir){var v=null;for(var j=Math.max(0,Math.round(r.cy-(y1-y0)*.18));j<=Math.min(h-1,r.cy+(y1-y0)*.18);j++){if(L[j][1]<0)continue;var e=dir>0?L[j][1]+1:L[j][0];if(v===null||e*dir>v*dir)v=e;}return v===null?(dir>0?x1:x0):Math.max(x0,Math.min(x1,v));};
    r.boca=[acha(1),acha(-1)];r.fr=[frente(1),frente(-1)];return c[k]=r;}
  function linhaG(W,s){return s===W.m.w||W.nd&&(s===W.nd.w||s===W.nd.i)?W.d:(W.d===6||DIR[W.d][0]<0?1:0)+(W.perfil&&s[4].length>=4?2:0);}
  /* corpo em pixels do mapa. dir: para onde ele olha (1 direita). Sem folha legível, vale a medida da ficha */
  function corpoG(W,s,f){var m=W.m,k,ln,r,o,dir;s=s||W.s;var nd=W.nd&&(s===W.nd.w||s===W.nd.i)?W.nd:null;k=nd?nd.k:m.k||1;f=f===undefined?Math.min(W.f,s[2]-1):f;ln=linhaG(W,s);dir=DIR[W.d][0]<0?-1:1;r=lidoG(nd?{at:[u+nd.at[0]]}:m,s,ln,f);o=s[4][ln]||0;var X=W.x+(W.gdx||0),Y=W.y+o*k-(W.alt||0)+(W.raso||0),px=function(x){return X+(x-s[0]/2)*k;},py=function(y){return Y+(y-s[1])*k;};
    if(!r){var l=(m.lw||20)*k,h=(m.ch||24)*k,y=W.y-(W.alt||0);return {x0:X-l/2,x1:X+l/2,y0:y-h,y1:y,cx:X,cy:y-h*.5,bx:X+dir*l*.42,by:y-h*.6,fx:X+dir*l*.4,pe:y,l:l,h:h};}
    var i=dir>0?0:1,b=r.boca[i];return {x0:px(r.x0),x1:px(r.x1),y0:py(r.y0),y1:py(r.y1),cx:px(r.cx),cy:py(r.cy),bx:px(b[0]),by:py(b[1]),fx:px(r.fr[i]),n:r.n,pe:W.y-(W.alt||0),l:(r.x1-r.x0)*k,h:(r.y1-r.y0)*k};}
  /* caixote e pedra do treino */
  function corpoA(A,dir){var q=QUEBRA[A.tipo]||[47,50],l=q[0]*.76,h=q[1]*.72;return {x0:A.x-l/2,x1:A.x+l/2,y0:A.y-h,y1:A.y,cx:A.x,cy:A.y-h*.5,fx:A.x-dir*l*.42,pe:A.y-2,l:l,h:h};}
  function alvoG(g){return g.fixo?g.fixo:g.B?corpoG(g.B):corpoA(g.A,g.dir);}
  /* o quadro em que o ataque mais se estica para a frente, e o segundo em que ele chega; é dele que o golpe sai.
     Quadro com risco de garra ou de lâmina desenhado na folha (muito mais ou muito menos tinta que a mediana do ataque) fica de fora: o risco não é a boca */
  function batidaG(W,s){var dir=DIR[W.d][0]<0?-1:1,n=s[2],t=0,l=[],mx=-1e9,i,T=dur(s);for(i=0;i<n;i++){var c=corpoG(W,s,i);l.push([c.bx*dir,t,c.n||0]);t+=s[3][i]/60;}
    var med=l.map(function(q){return q[2];}).sort(function(a,b){return a-b;})[n>>1],vale=function(q,k){return q[1]>=T*.1&&(!k||q[1]<T*.85&&q[2]<=med*1.14&&q[2]>=med*.8);},k=l.some(function(q){return vale(q,1);})?1:0;
    for(i=0;i<n;i++)if(vale(l[i],k))mx=Math.max(mx,l[i][0]);
    for(i=0;i<n;i++)if(vale(l[i],k)&&l[i][0]>=mx-.6)return {f:i,t:l[i][1]};return {f:Math.floor(n*.45),t:T*.45};}
  /* quanto quem ataca precisa andar para encostar no corpo do outro */
  function encostaG(W,f,alvo){var dir=DIR[W.d][0]<0?-1:1,c=corpoG(W,W.m.ba,f);return ((alvo.fx-c.fx)*dir+Math.min(6,alvo.l*.2))*dir;}
  /* ---- golpe comum: de perto, encosta e solta a faísca do tipo ---- */
  function faiscaG(x,y,W,k,z){if(calmo||!prontoG('faisca'))return;var t=tiposT(W.m),i=TT_GOMA.indexOf(t.length>1&&Math.random()<.5?t[1]:t[0]);if(i<0)return;var f=document.createElement('i');f.className='faisca-g';
    f.style.cssText='background-image:url('+u+'img/reserva/fx/'+GDAD.f.faisca+');background-position-y:'+(-48*i)+'px;transform:translate3d('+Math.round(x-24)+'px,'+Math.round(y-24)+'px,0) scale('+((W.x>x?-1:1)*(k||1)).toFixed(2)+','+(k||1).toFixed(2)+');z-index:'+(z||9500);camada.appendChild(f);setTimeout(function(){f.remove();},520);}
  function tamG(c){return Math.max(.72,Math.min(1.75,Math.sqrt(c.l*c.h)/30));}
  /* o soco: corre até encostar, fica o tempo da pancada e volta. Só muda o desenho (W.gdx), nunca o lugar dele no mapa */
  function socoG(W,B,A){if(calmo||!W.m.ba)return;var s=W.m.ba,dir=W.x<(B?B.x:A.x)?1:-1,alvo=B?corpoG(B):corpoA(A,dir),T=dur(s),f=0,t=0;while(f<s[2]-1&&t+s[3][f]/60<=T*.45){t+=s[3][f]/60;f++;}
    GS.push({soco:1,W:W,B:B,A:A,cur:W.cur,t:0,hit:T*.45,dur:T,dx:encostaG(W,f,alvo),k:tamG(alvo)});}
  function passoSoco(g,dt){g.t+=dt;var W=g.W,p=g.t<g.hit?Math.pow(g.t/g.hit,1.4):g.t<g.dur*.8?1:Math.max(0,1-(g.t-g.dur*.8)/.2);W.gdx=g.dx*p;
    if(!g.bateu&&g.t>=g.hit){g.bateu=1;var c=g.B?corpoG(g.B):corpoA(g.A,g.dx<0?-1:1);faiscaG(c.fx,c.cy,W,g.k*.9);if(g.B){g.B.gdx=0;GS.push({recuo:1,W:g.B,t:0,v:(g.dx<0?-1:1)*4});}}
    if(p<=0&&g.bateu||W.partiuV3||W.st!=='fila'&&!W.torneio){W.gdx=0;return true;}}
  function passoRecuo(g,dt){g.t+=dt;var p=g.t<.1?g.t/.1:Math.max(0,1-(g.t-.1)/.3);g.W.gdx=g.v*p;if(p<=0&&g.t>.1){g.W.gdx=0;return true;}}
  /* ---- especial: o golpe inteiro ----
     o: W quem ataca, B quem apanha ou A alvo de treino, tp tipo, vel ritmo da carga, ataca() na hora do ataque, acerta() quando encosta, acaba() no fim */
  function especialG(o){var W=o.W,s=W.m.ba,R=GOLPE_[o.tp],b=batidaG(W,s),dir=W.x<(o.B?o.B.x:o.A.x)?1:-1,al=o.B?corpoG(o.B):corpoA(o.A,dir);o.dir=dir;o.R=R;o.f=b.f;o.b=b;
    var carga=TS*TQ/(o.vel||1);if(R.corre)carga=Math.max(carga*.55,.3);o.carga=Math.max(carga,b.t);o.t=0;o.k=tamG(al);o.acerto=o.carga+R.hit*TQ;o.fica=(R.fica||2)*TQ;o.total=o.carga+(R.fim||17)*TQ;o.rec=(R.recuo||5);o.tq=-1;
    /* muito perto do alvo (treino): toma distância para o golpe aparecer inteiro */
    var c=corpoG(W,s,b.f),vao=(al.fx-c.bx)*dir;o.dx0=R.corre?0:-dir*Math.max(0,Math.min(34,44-vao));o.dx1=R.corre?encostaG(W,b.f,al):o.dx0;
    o.esp=1;GS.push(o);W.zg=2;return o;}
  function telaG(g,n,z){if(!g.tl)g.tl=[];var c=g.tl[n];if(!c){c=g.tl[n]=document.createElement('canvas');c.className='golpe';c.width=g.rw*g.ez;c.height=g.rh*g.ez;c.style.width=g.rw+'px';c.style.height=g.rh+'px';c.style.transform='translate3d('+g.rx+'px,'+g.ry+'px,0)';camada.appendChild(c);
      c.g=c.getContext('2d');c.g.imageSmoothingEnabled=false;}if(c.z!==z)c.style.zIndex=c.z=z;return c;}
  function fimG(g){if(g.tl)g.tl.forEach(function(c){c.remove();});g.tl=null;if(g.W){g.W.gdx=0;g.W.zg=0;g.W.segura=0;}if(g.B)g.B.gdx=0;}
  function passoEsp(g,dt){var W=g.W,B=g.B;g.t+=dt;if(W.partiuV3||!W.el.isConnected||B&&(B.partiuV3||!B.el.isConnected)||g.vivo&&!g.vivo()){fimG(g);if(g.acaba)g.acaba();return true;}   /* alguém foi embora no meio: quem ficou segue a vida */
    if(!g.atacou&&g.t>=g.carga-g.b.t){g.atacou=1;g.ataca();}
    /* chega no quadro da batida e segura a pose enquanto o golpe sai */
    if(g.atacou&&W.s===W.m.ba){if(g.t>=g.carga&&!g.solto){if(!g.R.volta){if(W.f!==g.f){W.f=g.f;W.ft=0;}W.segura=1;}if(g.t>=g.carga+g.fica){g.solto=1;W.segura=0;g.v0=W.volta;}}
      if(g.solto&&!g.parou&&W.volta>g.v0){g.parou=1;if(g.para)g.para();}}
    /* de onde ele está: recua antes de atirar, ou corre até encostar */
    if(g.R.corre){var a=g.carga-.22,z=g.carga+(g.R.fica||4)*TQ,p=g.t<a?0:g.t<g.carga?(g.t-a)/.22:g.t<z?1:Math.max(0,1-(g.t-z)/.24);if(p===1&&g.atacou&&W.s===W.m.ba){g.dx1=W.gdx+=encostaG(W,Math.min(W.f,W.s[2]-1),alvoG(g))*.25;}else W.gdx=g.dx1*p;}   /* colado: acompanha o corpo do outro e o próprio quadro */
    else{var e=g.total-.25;W.gdx=g.dx0*(g.t<.18?g.t/.18:g.t<e?1:Math.max(0,1-(g.t-e)/.25));}
    if(!g.acertou&&g.t>=g.acerto){g.acertou=1;somGolpe();g.acerta();}
    if(g.acertou&&B&&!g.semRecuo){var q=g.t-g.acerto;B.gdx=g.dir*g.rec*(q<.12?q/.12:Math.max(0,1-(q-.12)/.4));}
    var t=g.t<g.carga?g.t/g.carga*TS:TS+(g.t-g.carga)/TQ,n=Math.floor(t);
    if(g.t>=g.total){fimG(g);if(g.acaba)g.acaba();return true;}
    if(n!==g.tq){g.tq=n;pintaG(g,n);}}
  function pintaG(g,t){var W=g.W,a=corpoG(W),b=alvoG(g),d=g.dir;
    if(!g.tl){var x0=Math.min(a.x0,b.x0,W.x)-56,x1=Math.max(a.x1,b.x1,W.x)+56,y1=Math.max(a.pe,b.pe)+30;g.topo=Math.min(a.y0-34,b.y0-62);g.rx=Math.floor(x0);g.ry=Math.floor(g.topo);g.rw=Math.ceil(x1-x0);g.rh=Math.ceil(y1-g.topo);g.ez=LEVE?1:2;}
    /* a boca é a do quadro da batida (a pose fica presa nele enquanto o golpe sai); na carga, a do quadro que está na tela */
    if(t<TS||!g.boca||g.R.corre)g.boca=[a.bx,a.by];if(t>=TS&&!g.bocaF){var c=corpoG(W,W.m.ba,g.f);g.boca=[c.bx,c.by];g.bocaF=1;}
    var zb=Math.round(g.B?g.B.y:g.A.z!=null?g.A.z:g.A.y),za=Math.round(W.y),Z=[Math.min(za,zb)-1,Math.max(za,zb)+1,Math.max(za,zb)+3],im=folhaG(g.tp),S=GDAD.s[g.tp];g.zg=Z[1]+1-za;W.zg=g.zg;
    if(g.tl)g.tl.forEach(function(c){c.g.setTransform(1,0,0,1,0,0);c.g.clearRect(0,0,c.width,c.height);});
    /* tudo é montado como se quem ataca estivesse à esquerda (u cresce na direção do alvo); a tela espelha quando é o contrário */
    var U=function(x){return x*d;},ctx=function(n){var c=telaG(g,n,Z[n]);c.g.setTransform(g.ez*d,0,0,g.ez,-g.rx*g.ez,-g.ry*g.ez);return c.g;};
    var q=g.k,o={t:t,k:q,ka:Math.max(.68,Math.min(1.15,tamG(a))),T:TS,mx:U(g.boca[0]),my:g.boca[1],ax:U(a.cx),ay:a.cy,ap:a.pe,at:a.y0,fx:U(b.fx),bx:U(b.cx),by:b.cy,bp:b.pe,bt:b.y0,bh:b.h,topo:g.topo,
      n:function(p){return S[p].length;},
      /* peça p, quadro i, centro em (x,y), tamanho k. base: 1 apoia o pé da peça em y */
      poe:function(p,i,x,y,k,c,op,base){var r=S[p][i];if(!r)return;var h=ctx(c===undefined?2:c);if(op!==undefined&&op<1)h.globalAlpha=Math.max(0,op);h.drawImage(im,r[0],r[1],r[2],r[3],x-r[4]*k,y-(base?r[3]:r[5])*k,r[2]*k,r[3]*k);h.globalAlpha=1;},
      seq:function(p,t0,x,y,k,c,cad,op){if(t<t0)return;var i=Math.floor((t-t0)/(cad||1));if(i<S[p].length)o.poe(p,i,x,y,k,c,1,op);},
      /* feixe: cresce em três tiques da boca até o meio do corpo, inclinado para ele quando um é mais alto que o outro. Guarda a saída e a ponta e corta (ou repete) o meio, sem esticar */
      raio:function(p,ate,x0,x1,y,k,torto){if(t<TS||t>=ate)return;var an=Math.max(-.5,Math.min(.5,Math.atan2(b.cy-y,Math.max(20,x1-x0)))),l=S[p],r=l[(t-TS)%l.length],L,h=ctx(1),Y=y-r[5]*k;if(Math.abs(an)<.06)an=0;L=Math.max(8,(x1-x0)/Math.cos(an)*Math.min(1,(t-TS+1)/3)/k);if(an){h.translate(x0,y);h.rotate(an);h.translate(-x0,-y);}var D=function(sx,w,x){h.drawImage(im,r[0]+sx,r[1],w,r[3],x0+x*k,Y,w*k,r[3]*k);};
        if(torto){var fim=L;while(fim>0){var w=Math.min(r[2],fim);D(r[2]-w,w,fim-w);fim-=w;}return;}
        var e=Math.min(26,L/2),m=L;D(0,e,0);while(m>e+.1){var v=Math.min(r[2]-e,m-e);D(r[2]-v,v,m-v);m-=v;}}};
    g.R.f(o);}
  function meioG(a,b,p){return a+(b-a)*Math.max(0,Math.min(1,p));}
  /* a receita de cada tipo. hit: tiques entre sair e acertar; fica: quanto segura a pose; fim: tiques até acabar; corre: vai até o alvo */
  var GOLPE_={
    /* Flamethrower */ fire:{hit:3,fica:9,fim:16,f:function(o){o.raio('raio',18,o.mx-3,o.bx,o.my,o.ka);o.seq('bate',12,o.bx,o.by+4*o.k,o.k*1.15);}},
    /* Hydro Pump */ water:{hit:3,fica:9,fim:16,f:function(o){o.raio('raio',18,o.mx-3,o.bx,o.my,o.ka);if(o.t>=12)o.poe('bate',Math.floor((o.t-12)/1.3),o.bx,o.bp+4,o.k*1.1,2,1,1);}},
    /* Leaf Storm */ grass:{hit:4,fica:4,fim:17,f:function(o){o.seq('junta',2,o.ax,o.ay,.8);
      [[0,-8],[1,7],[2,-2],[3,-14],[4,4]].forEach(function(v,i){var p=(o.t-9-v[0])/4;if(p>=0&&p<1)o.poe('folha',(o.t+i)%4,meioG(o.mx,o.bx,p),meioG(o.my+v[1]*.7,o.by+v[1]*.4,p),.8);});o.seq('bate',12,o.bx,o.by,o.k*1.25);}},
    /* Thunder */ electric:{hit:1,fica:4,fim:15,f:function(o){if(o.t>=1&&o.t<9)o.poe('junta',Math.min(3,(o.t-1)>>1),o.ax,o.ay,.75);
      if(o.t>=9&&o.t<15){var y=o.bp-3,k=.9,h=o.n('raio')&&128*k-4;for(;y>o.topo;y-=h)o.poe('raio',(o.t-9)%4,o.bx,y,k,2);}
      if(o.t>=11)o.poe('bate',Math.floor((o.t-11)/1.4),o.bx,o.by+4,o.k);if(o.t>=15)o.poe('solta',Math.floor((o.t-15)/1.5),o.bx,o.by,o.k*.95);}},
    /* Icicle Crash */ ice:{hit:4,fica:4,fim:17,f:function(o){o.seq('junta',0,o.ax,o.ay,.8);var p=(o.t-9)/4;if(p>=0&&p<1.25)o.poe('cai',0,o.bx,meioG(o.topo+10,o.bp-2,p*p),.8*Math.min(1.25,o.k),2,1,1);
      if(o.t>=13&&o.t<25)o.poe('chao',Math.min(o.n('chao')-1,o.t-13),o.bx,o.bp+6,o.k*1.05,2,1,1);o.seq('bate',13,o.bx,o.by,o.k*.72);}},
    /* Close Combat */ fighting:{hit:1,fica:10,fim:17,corre:1,volta:2,recuo:4,f:function(o){o.seq('bate',8,o.bx-2,o.by,o.k*1.1);}},
    /* Sludge Bomb */ poison:{hit:5,fica:3,fim:18,f:function(o){if(o.t>=13)o.poe('poca',o.t-13,o.bx,o.bp+1,o.k*.95,0);
      for(var i=0;i<3;i++){var p=(o.t-9-i*1.6)/5,x=o.bx+(i-1)*8*o.k;if(p>=0&&p<1)o.poe('bola',(o.t+i)%4,meioG(o.mx,x,p),meioG(o.my,o.by,p)-26*4*p*(1-p),.62);o.seq('bate',14+i*1.6,x,o.by+(i%2)*6-3,o.k*1.1);}}},
    /* Earth Power */ ground:{hit:4,fica:4,fim:19,f:function(o){var L=o.fx-o.mx;[[o.mx+L*.35,.8],[o.mx+L*.75,.95],[o.bx-9*o.k,1.05*o.k],[o.bx+9*o.k,1.05*o.k],[o.bx,1.45*o.k]].forEach(function(v,i){var t0=7+i*1.5,x=v[0],y=i<2?meioG(o.ap,o.bp,.35+.4*i):o.bp;
        if(o.t>=t0-3&&o.t<t0+7){var r=Math.max(0,Math.min(2,Math.floor(o.t-t0+3)));o.poe('racha',r,x,y+1,.8,0);}if(o.t>=t0&&o.t<t0+6)o.poe('sobe',Math.min(4,Math.floor(o.t-t0)),x,y+3+(i%2)*3,v[1],i>1?2:0,1,1);
        if(i>1)o.seq('bate',t0+4,x,o.by+2,o.k*.95);});}},
    /* Hurricane */ flying:{hit:4,fica:3,fim:17,f:function(o){var p=(o.t-8)/5;if(p>=0&&o.t<23)o.poe('vento',o.t%4,meioG(o.mx,o.bx,p),meioG(o.my,o.by,p),meioG(.4,.85*o.k,p));o.seq('bate',13,o.bx,o.bp-6,o.k*1.35);}},
    /* Psybeam */ psychic:{hit:4,fica:5,fim:17,f:function(o){if(o.t>=1&&o.t<9)o.poe('junta',(o.t-1)%4,o.ax,o.ap-2,.9,0);
      for(var i=0;i<4;i++){var p=(o.t-9-i*1.3)/5;if(p>=0&&p<1)o.poe('anel',(o.t+i)%4,meioG(o.mx+4,o.bx,p),meioG(o.my,o.by,p),meioG(.45,.75*o.k,p));}for(var j=0;j<3;j++)o.seq('bate',13+j*3,o.bx,o.by+(7-j*7)*o.k,o.k);}},
    /* X-Scissor */ bug:{hit:1,fica:6,fim:18,corre:1,f:function(o){o.seq('bate',7,o.bx,o.by,o.k*1.15);}},
    /* Stone Edge */ rock:{hit:3,fica:4,fim:16,f:function(o){var L=o.fx-o.mx;[[o.mx+L*.3,.45],[o.mx+L*.72,.62],[o.bx,.92*o.k]].forEach(function(v,i){var t0=7+i*2;if(o.t>=t0)o.poe('pedra',Math.min(o.n('pedra')-1,o.t-t0),v[0],i===2?o.bp+7:meioG(o.ap,o.bp,.3+.4*i)+3,v[1],i===2?2:0,Math.min(1,(25-o.t)/3),1);});}},
    /* Shadow Ball */ ghost:{hit:6,fica:4,fim:18,f:function(o){if(o.t<10)o.poe('junta',Math.floor(o.t/.9),o.mx+3,o.my,.6*o.ka);var p=(o.t-10)/5;if(p>=0&&p<1)o.poe('bola',o.t%4,meioG(o.mx+3,o.bx,p),meioG(o.my,o.by,p),meioG(.6*o.ka,.72*o.k,p));
      [[0,0,0],[-13,7,1],[12,-8,2]].forEach(function(v){o.seq('puf',15+v[2],o.bx+v[0]*o.k,o.by+v[1]*o.k,o.k*1.15,2,1.2);});o.seq('bate',16,o.bx,o.by,o.k*1.1);}},
    /* Draco Meteor */ dragon:{hit:3,fica:5,fim:19,f:function(o){[[-20,.45],[20,.5],[0,.85]].forEach(function(v,i){var t0=8+i*2.4,p=(o.t-t0)/4,k=v[1]*o.k,x=o.bx+v[0]*o.k,y=i===2?o.by+4:o.bp-10*k;if(p>=0&&p<1)o.poe('cai',(o.t+i)%4,x-(1-p)*46,meioG(o.topo-10,y,p),k);o.seq('bate',t0+4,x,y,k*.95);});}},
    /* Dark Pulse */ dark:{hit:3,fica:9,fim:17,f:function(o){if(o.t<9)o.poe('junta',o.t,o.mx-2,o.my,.75);o.raio('raio',18,o.mx-3,o.bx,o.my,o.ka*1.05,1);[[-11,13,0],[10,5,1.5],[0,11,3]].forEach(function(v){if(o.t<23)o.seq('junta',12+v[2],o.bx+v[0]*o.k,o.by+v[1]*o.k,o.k);});}},
    /* Flash Cannon */ steel:{hit:4,fica:4,fim:18,f:function(o){if(o.t<9)o.seq('junta',0,o.mx+3,o.my,.8,2,.9);if(o.t>=3&&o.t<9)o.poe('bola',0,o.mx+3,o.my,(.3+.11*(o.t-3))*o.ka);
      var p=(o.t-9)/4;if(p>=0&&p<1){[2,1].forEach(function(j){if(p-.18*j>0)o.poe('rastro',0,meioG(o.mx+3,o.fx,p-.18*j),meioG(o.my,o.by,p-.18*j),(.6-.15*j)*o.ka,1);});o.poe('bola',0,meioG(o.mx+3,o.fx,p),meioG(o.my,o.by,p),.95*o.ka);}o.seq('bate',13,o.bx,o.by,o.k*1.05);}},
    /* Moonblast */ fairy:{hit:5,fica:4,fim:18,f:function(o){var m=Math.min(1,o.t/4);if(o.t<10)o.poe('lua',0,o.ax,o.at-16+8*(1-m),.6+.4*m,2,m);if(o.t>=5&&o.t<9)o.poe('bola',o.t%3,o.mx+2,o.my,(.3+.1*(o.t-5))*o.ka);
      var p=(o.t-9)/5;if(p>=0&&p<1)o.poe('bola',o.t%3,meioG(o.mx+2,o.bx,p),meioG(o.my,o.by,p),meioG(.75*o.ka,.85*o.k,p));[[0,0,0],[-13,7,1],[12,-8,2]].forEach(function(v){o.seq('puf',14+v[2],o.bx+v[0]*o.k,o.by+v[1]*o.k,o.k*1.15,2,1.3);});o.seq('bate',14,o.bx,o.by,o.k*1.1);}},
    /* Hyper Beam */ normal:{hit:3,fica:10,fim:18,f:function(o){if(o.t<9)o.seq('junta',1,o.mx,o.my,1);o.raio('raio',19,o.mx-3,o.bx+2,o.my,o.ka*1.1);if(o.t>=12)o.poe('bate',Math.floor((o.t-12)/1.6),o.bx,o.by+13*o.k,o.k*.9);if(o.t>=19)o.poe('fim',Math.floor((o.t-19)/1.4),o.bx,o.by,o.k*1.4);}}};
  function passoG(dt){if(GS.serial!==sceneSerial){GS.forEach(fimG);GS=[];GS.serial=sceneSerial;return;}if(!GS.length)return;var l=GS;GS=[];GS.serial=sceneSerial;
    l.forEach(function(g){var fim=true;try{fim=g.soco?passoSoco(g,dt):g.recuo?passoRecuo(g,dt):passoEsp(g,dt);}catch(e){console.error(e);fimG(g);if(g.esp){if(!g.atacou)g.ataca();if(!g.acertou)g.acerta();if(g.acaba)g.acaba();}}if(!fim)GS.push(g);else if(g.W&&!g.W.eu)desenha(g.W);});
    GS.forEach(function(g){desenha(g.W);if(g.B)desenha(g.B);});}
  function atacandoG(W){return GS.some(function(g){return g.esp&&(g.W===W||g.B===W);});}
  /* quais golpes de uma luta solta do Dojo são especiais: um no meio e o último, mais o que a Nature de cada um pede */
  function planoG(quem){var n=quem.length,l=quem.map(function(){return 0;}),fim=n-1,vez={},usou=0;
    quem.forEach(function(W,k){var j=jeitoG(W.m),v=vez[W.m.id]=(vez[W.m.id]|0)+1,ultimoDele=quem.lastIndexOf(W)===k;
      l[k]=k===fim?1:j==='longe'?(v>1||Math.random()<.5?1:0):j==='revida'?(k>0&&v===1?1:0):j==='fim'?(ultimoDele?1:0):j==='reveza'?(v%2===0?1:0):j==='rapido'?(k>0&&Math.random()<.4?1:0):0;});
    /* dois especiais seguidos só de quem prefere lutar de longe: assim ele continua especial */
    for(var k=fim-1;k>=0;k--){if(l[k]&&l[k+1]&&jeitoG(quem[k].m)!=='longe')l[k]=0;usou+=l[k];}if(!usou&&fim>0){k=fim>>1;if(k>0&&quem[k]===quem[fim])k--;l[k]=1;}return l;}
  /* ATAQUES_V1_START — ataques com objetivo e eventos aleatórios (Bruno, 31/12; conceito aprovado em imagem, "Implementar") ----------
     Ataque: só com quem está seguindo, um por Pokémon, na plaquinha, e só quando serve para alguma coisa ali. Cada um muda algo no rancho e traz uma cena com os amigos (AT_CENA).
     Evento: acontece sozinho entre os Pokémon, um por vez no mapa e no máximo um a cada 10 minutos, nunca com quem está com o treinador, treinando ou lutando (EV_CENA).
     Quem usa qual vem de ataques.json (tools/ataques.py), por espécie: nenhum nome de Pokémon mora aqui. Efeitos: img/reserva/fx/at-*.webp, cada um só baixa quando é usado.
     Cena: {n nome, t segundos, max, l atores, fim}. Cada ator tem um roteiro (gerador) que devolve passos; um passo é uma função(dt) que responde true quando acabou.
     W.cena marca quem está numa cena: ninguém mais mexe nele, e saiCena sempre devolve o Pokémon à vida normal. */
  var AT=null,AT_P=null,ATF=[],CENA=null,EVENTO=null,AQUEC={},SONHO={},CAVOU=-1,VENTOA=0,SECO=null,FORCA=null,LIMPO={},FLOR=null,FLOR_SER=0,EV_CLK=0,EV_CHK=0,EV_ANT='';
  function dadosA(){if(!AT_P){AT_P=fetch(u+'ataques.json').then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(v){AT=v;}).catch(function(){AT_P=null;});dadosT();}return AT_P;}
  function fichaA(m){return AT&&m&&m.id&&!m.npc?(m.dex?AT.dex[+m.dex]:AT.id[m.id])||null:null;}
  /* o ataque de cada um; quem não aprende nenhum (Ditto, Unown...) copia o do amigo mais perto */
  function ataqueDe(W){var f=fichaA(W.m);if(!f)return null;if(f[0]>=0)return AT.g[f[0]];
    /* copia o mais perto que dá para usar agora, e não troca com a plaquinha aberta nem no meio da cena */
    var c=W.copA,t=performance.now();if(c&&(MENU&&MENU.W===W||CENA||t-c.t<4000)){if(MENU||CENA)c.t=t;return c.n;}
    var l=ws.filter(function(O){var q=O!==W&&!O.eu&&!O.fora&&fichaA(O.m);return q&&q[0]>=0;}).sort(function(a,b){return Math.hypot(a.x-W.x,a.y-W.y)-Math.hypot(b.x-W.x,b.y-W.y);}).map(function(O){return AT.g[fichaA(O.m)[0]];}),n=l.filter(function(q){var d=AT_CENA[q].pode(W);return d&&!d.longe;})[0]||l[0]||null;W.copA={n:n,t:t};return n;}
  function nomeA(n){return n==='will-o-wisp'?'Will-O-Wisp':n.split('-').map(function(p){return p.charAt(0).toUpperCase()+p.slice(1);}).join(' ');}
  function temMarca(W,b){var f=fichaA(W.m);return !!(f&&f[1]&b);}
  function doTipo(W,t){return tiposT(W.m).indexOf(t)>=0;}
  function areaA(W){var k=W.m.k||1;return (W.m.ch||24)*(W.m.lw||20)*k*k;}
  function largoA(W){return (W.m.lw||20)*(W.m.k||1);}
  function altoA(W){return (W.m.ch||24)*(W.m.k||1);}
  function noiteA(){return !!(CEU&&CEU.dormir);}
  function abertoA(){return !!CLIMA[ATUAL]&&ATUAL!=='vulcao';}
  function molhadoA(){return !!CEU&&/^(chuva|tempestade|neve|granizo)$/.test(CEU.tipo||'');}
  /* ---- quem pode entrar numa cena ---- */
  function calmoA(O){return !O.eu&&!O.m.npc&&!O.fora&&!O.partiuV3&&!O.segue&&!O.vem&&!O.brinca&&!O.mergulha&&!O.pulo&&!O.cena&&!O.jardinando&&!O.viagem&&!O.luta&&!O.treinando&&!O.torneio&&!O.saiArena&&!O.nada&&!O.bordo&&!(O.voa&&O.alt>0);}
  function soltoA(O){return calmoA(O)&&!O.emCasa&&!O.indo&&!O.saindo&&!O.dormindo&&(O.st==='para'||O.st==='anda'||O.st==='acao');}
  function cochilaA(O){return calmoA(O)&&!O.emCasa&&!O.indo&&!O.dormindo&&O.st==='dorme';}
  function dormindoA(O){return !O.eu&&!O.m.npc&&!O.fora&&!O.segue&&!O.cena&&(O.dormindo||O.emCasa||O.st==='dorme')&&O.el.style.visibility!=='hidden';}
  function cansadoA(O){var r=V3.state(O.m);return !!r&&(r.energy<52||r.mood==='tired')&&(soltoA(O)||cochilaA(O));}
  function pertoA(x,y,raio,f){return ws.filter(function(O){return Math.hypot(O.x-x,O.y-y)<raio&&f(O);}).sort(function(a,b){return Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y);});}
  function menoresA(l){return l.filter(function(O){return areaA(O)<1200;}).sort(function(a,b){return areaA(a)-areaA(b);});}
  function anima1(W,e,c,s){var r=V3.state(W.m);if(!r)return;r.energy=Math.min(100,r.energy+(e||0));r.comfort=Math.min(100,r.comfort+(c||0));r.social=Math.min(100,r.social+(s||0));r.mood='happy';r.lastEmotion=Date.now();}
  /* ---- efeitos: um quadro de cada vez, na folha pronta ----
     o: dur (segundos, estica ou encolhe a animação inteira), volta (repete até tirar), v (velocidade), k (tamanho), al, z, em (atraso), pos(t) devolve [x, y, tamanho, opacidade], S (cena dona) */
  /* com Reduzir movimento, só o que é coisa e não efeito aparece, parado num quadro: flor, broto, fogueira, camas de algodão e as bolhas */
  var FICA_A=/^(?:flor-\d|broto|fogueira|tufo|bolha-verde|bolhao)$/;
  function efeitoA(n,x,y,o){o=o||{};var f=AT&&AT.fx[n],F={x:x,y:y,o:o,t:-(o.em||0),k:o.k||1,al:o.al==null?1:o.al,q:-2};if(!f||calmo&&!FICA_A.test(n)||!camada){F.fim=1;return F;}
    var tot=0,e=document.createElement('i');f[6].forEach(function(q){tot+=q[1];});F.f=f;F.tot=tot/60;F.dur=o.dur||(o.volta?Infinity:F.tot);F.v=o.volta?o.v||1:F.tot/F.dur;F.e=e;
    e.className='at-fx';e.style.cssText='width:'+f[1]+'px;height:'+f[2]+'px;transform-origin:'+f[4]+'px '+f[5]+'px;background-image:url('+u+'img/reserva/fx/'+f[0]+');visibility:hidden';camada.appendChild(e);ATF.push(F);return F;}
  function tiraA(F){if(F&&!F.fim){F.fim=1;if(F.e)F.e.remove();}}
  function passoFx(dt){for(var i=ATF.length-1;i>=0;i--){var F=ATF[i];if(F.fim||F.o.S&&F.o.S.fim||!F.e.isConnected){tiraA(F);ATF.splice(i,1);continue;}
      F.t+=dt;if(F.t<0)continue;if(F.t>=F.dur){tiraA(F);ATF.splice(i,1);continue;}
      var l=F.f[6],tq=(F.t*F.v%F.tot)*60,k=0;while(k<l.length-1&&(calmo?l[k][0]<0:tq>=l[k][1])){tq-=l[k][1];k++;}k=l[k][0];
      if(k!==F.q){F.q=k;F.e.style.visibility=k<0?'hidden':'';if(k>=0)F.e.style.backgroundPosition=(-F.f[1]*(k%F.f[3]))+'px '+(-F.f[2]*Math.floor(k/F.f[3]))+'px';}
      if(F.o.pos){var p=F.o.pos(F.t);if(p){F.x=p[0];F.y=p[1];if(p[2]!=null)F.k=p[2];if(p[3]!=null)F.al=p[3];}}
      var tr='translate3d('+Math.round(F.x-F.f[4])+'px,'+Math.round(F.y-F.f[5])+'px,0)'+(F.k!==1?' scale('+F.k.toFixed(2)+')':''),z=F.o.z===undefined?9500:F.o.z==='y'?Math.round(F.y):F.o.z,al=F.al.toFixed(2);
      if(tr!==F.tr)F.e.style.transform=F.tr=tr;if(z!==F.zi)F.e.style.zIndex=F.zi=z;if(al!==F.ao)F.e.style.opacity=F.ao=al;}}
  function arcoA(x0,y0,x1,y1,s,alto,k0,k1){return function(t){var p=Math.min(1,t/s);return [x0+(x1-x0)*p,y0+(y1-y0)*p-(alto||0)*4*p*(1-p),(k0||1)+((k1||k0||1)-(k0||1))*p];};}
  function jogaA(n,x0,y0,x1,y1,s,alto,o){return efeitoA(n,x0,y0,Object.assign({volta:1,dur:s,pos:arcoA(x0,y0,x1,y1,s,alto,(o||{}).k,(o||{}).k1)},o));}
  /* peças que não são animação: bolinha, goma, sombra e luz. Somem com a cena */
  function pecaA(S,cls,css){var e=document.createElement('i');e.className=cls;if(css)e.style.cssText=css;camada.appendChild(e);S.els.push(e);return e;}
  function poeE(e,x,y,z){e.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';if(z!=null)e.style.zIndex=Math.round(z);}
  function sombraA(S,W){var e=pecaA(S,'sombra');e.style.opacity=.28;poeE(e,W.x-12,W.y-4);return e;}
  function luzA(S,x,y,r,cls){var e=pecaA(S,cls||'at-luz','width:'+2*r+'px;height:'+2*r+'px;margin:'+(-r)+'px 0 0 '+(-r)+'px');poeE(e,x,y);return e;}
  function bal(W,t,s){if(W.eu){balaoEu(t);return;}balao(W,t);clearTimeout(W.blA);W.blA=setTimeout(function(){if(W.st!=='fila'||W.cena)semBalao(W);},(s||1.6)*1000);}
  /* ---- cena ---- */
  function novaCena(n,max){return {n:n,t:0,max:max||30,l:[],els:[],ser:sceneSerial,ev:0};}
  function entra(S,W,rot,quieto){if(!W||S.fim)return;if(W.cena)saiCena(W);if(W.viagem)V3.defer(W.m,60000);if(W.jardinando)gardenEnd();W.viagem=null;W.trilha=[];W.rota=[];W.q=[];W.cur=null;W.cam=null;W.vel=1;W.perfil=0;W.pausa=0;W.passoC=null;
    if(!quieto){W.st='para';W.tt=1;semBalao(W);folha(W);}W.cena=S;S.l.push(W);W.rot=rot.call(W,W,S);}
  function saiCena(W,cd){var S=W.cena,i;if(!S)return;W.cena=null;W.rot=W.passoC=null;if((i=S.l.indexOf(W))>=0)S.l.splice(i,1);W.cam=null;W.vel=1;W.perfil=0;W.q=[];W.cur=null;W.gdx=0;W.zg=0;W.alt=0;if(W.voa)W.pousos=1;if(W.atRaso){W.atRaso=0;if(W.raso){W.raso=0;W.el.style.clipPath='';if(W.vau)W.vau.style.display='none';W.renderY=null;}}
    if(ws.indexOf(W)<0||W.partiuV3)return;W.cd=cd==null?6+Math.random()*8:cd;W.st='para';W.tt=.8+Math.random()*2;if(!W.balF)semBalao(W);W.balF=0;
    if(S.ser===sceneSerial&&!W.segue&&!podeChao(W,W.x,W.y)){var p=vaga(W,W.x,W.y,160);if(p)apareceEm(W,p[0],p[1]);}
    folha(W);if(W.segue&&EU){EU.rastro=[];W.ocio=0;}}
  function fimCena(S){if(!S||S.fim)return;S.fim=1;S.l.slice().forEach(function(W){saiCena(W);});S.els.forEach(function(e){e.remove();});if(S.acaba)try{S.acaba();}catch(e){console.error(e);}if(CENA===S)CENA=null;if(EVENTO===S)EVENTO=null;}
  /* a flor plantada dura um dia: jogo, encontro e torneio não arrancam */
  function limpaCenas(troca,tudo){fimCena(CENA);fimCena(EVENTO);var flor=!troca&&!tudo&&FLOR?FLOR.F:null;if(!flor)FLOR=null;ATF.slice().forEach(function(F){if(F!==flor)tiraA(F);});ATF=flor&&ATF.indexOf(flor)>=0?[flor]:[];SECO=null;VENTOA=0;if(troca){AQUEC={};FLOR=null;EV_CLK=0;}}
  function passoCena(W,dt){var S=W.cena;if(S.fim||S.ser!==sceneSerial||W.fora||W.partiuV3){saiCena(W);return;}
    try{for(var n=0;n<8;n++){if(!W.passoC){var r=W.rot.next();if(r.done){saiCena(W);return;}W.passoC=r.value;}if(!W.passoC||!W.passoC(dt))return;W.passoC=null;dt=0;if(W.cena!==S)return;}}
    catch(e){console.error(e);fimCena(S);}}
  function cenaTick(dt){if(COMP&&!AT)dadosA();
    [CENA,EVENTO].forEach(function(S){if(!S)return;S.t+=dt;
      if(S.ser!==sceneSerial||S.t>S.max||TOR||JOGO&&(JOGO.w==='encontro'||JOGO.w==='corrida')||S.dia&&noiteA()||S.comp&&S.comp!==COMP||S.vivos&&!S.l.length&&!S.dir&&S.t>1){fimCena(S);return;}
      try{if(S.passo)S.passo(dt);if(S.dir&&!S.fim){for(var n=0;n<8;n++){if(!S.dirP){var r=S.dir.next();if(r.done){S.dir=null;break;}S.dirP=r.value;}if(!S.dirP(dt))break;S.dirP=null;dt=0;}}}catch(e){console.error(e);fimCena(S);}});
    if((EV_CHK-=dt)<=0){EV_CHK=2;sonhosA();florA();eventoA();}EV_CLK+=dt;}
  /* ---- passos ---- */
  function* nada1(){}
  function paraA(W){if(W.st!=='para'){W.st='para';W.vel=1;W.cur=null;folha(W);}}
  function olhaA(W,o){if(!o)return;var d=dirDe(o.x-W.x,o.y-W.y);if(d!==W.d){W.d=d;folha(W);}}
  function vaiA(W,x,y,o){o=o||{};var t=o.s||10,ini=0;return function(dt){if(!ini){ini=1;W.cam=null;W.rc=0;if(W.st!=='anda')paraA(W);}t-=dt;var r=t<0?-1:irAte(W,x,y,o.d||3,o.v||ritmo(W).v,dt);if(!r)return false;W.chegouA=r>0&&t>=0&&Math.hypot(W.x-x,W.y-y)<(o.d||3)+14;paraA(W);return true;};}
  function esperaA(W,s,olha){var ini=0;return function(dt){if(!ini&&W){ini=1;paraA(W);olhaA(W,olha);}s-=dt;return s<=0;};}
  function ateA(S,t){return function(){return S.t>=t;};}
  function quandoA(W,f,max){var t=max||8,ini=0;return function(dt){if(!ini&&W){ini=1;paraA(W);}t-=dt;return t<=0||f();};}
  function poseA(W,s){W.q=[];W.cur={s:s||W.m.i};W.tt=1e9;W.st='fila';folha(W);}
  function animaA(W,s,n){var ini=0,t=0;s=s||W.m.i;return function(dt){if(!ini){ini=1;poseA(W,s);t=dur(s)*(n||1)+.6;}t-=dt;if(W.volta<(n||1)&&t>0)return false;paraA(W);return true;};}
  function pulaA(W,n,h,s){var t=0,ini=0;s=s||.36;return function(dt){if(!ini){ini=1;paraA(W);}t+=dt;W.alt=t<n*s?Math.abs(Math.sin(t/s*Math.PI))*(h||6):0;return t>=n*s;};}
  function saltoA(W,x,y,alto,s){var t=0,x0,y0;s=s||.45;return function(dt){if(!t){x0=W.x;y0=W.y;W.d=dirDe(x-W.x,y-W.y);W.st='anda';folha(W);}t+=dt||.001;var p=Math.min(1,t/s);W.x=x0+(x-x0)*p;W.y=y0+(y-y0)*p;W.alt=Math.sin(p*Math.PI)*(alto||18);if(p<1)return false;W.alt=0;paraA(W);return true;};}
  function dormeA(W,s,ate){var ini=0;return function(dt){if(!ini){ini=1;W.cur=null;W.st=W.m.z?'dorme':'para';folha(W);bal(W,'dorme',2.4);}s-=dt;return s<=0||!!(ate&&ate());};}
  function fogeA(W,S,v){var alvo_=null,t=3;return function(dt){t-=dt;if(!alvo_){var F=S.pega,b=-1e9;for(var i=0;i<18;i++){var a=Math.random()*6.283,g=50+Math.random()*80,x=W.x+Math.cos(a)*g,y=W.y+Math.sin(a)*g*.8,d=(F?Math.hypot(x-F.x,y-F.y):g)-(EU?Math.max(0,Math.hypot(x-EU.x,y-EU.y)-95)*1.5:0);if(d>b&&pode(W,x,y)&&!coberto(x,y)&&!tapaTrilha(x,y)&&reto(W,W.x,W.y,x,y)){b=d;alvo_=[x,y];}}if(!alvo_)return t<2.4;}return t<=0||irAte(W,alvo_[0],alvo_[1],6,v,dt)!==0;};}
  function* contente(W,n){bal(W,'nota',1.8);yield pulaA(W,n||3,6);}
  /* solta o ataque: olha para o alvo, faz a pose de ataque e segue */
  function* conjura(W,o){if(o)olhaA(W,o);yield animaA(W,W.m.ba,1);}
  /* lugar livre perto de um ponto, à vista e fora da boca das trilhas */
  function cantoA(W,x,y,max){for(var r=0;r<=(max||60);r+=6)for(var a=0,n=r?10:1;a<n;a++){var u=x+Math.cos(a*6.283/n)*r,v=y+Math.sin(a*6.283/n)*r*.8;if(podeChao(W,u,v)&&!coberto(u,v)&&!tapaTrilha(u,v)&&!naArena(u,v))return [u,v];}return null;}
  /* clareira: centro de uma roda (rx, ry) onde todos cabem */
  function clareiraA(l,x,y,rx,ry){var B=l.slice().sort(function(a,b){return b.r-a.r;})[0];for(var g=0;g<=170;g+=14)for(var a=0,n=g?12:1;a<n;a++){var cx=x+Math.cos(a*6.283/n)*g,cy=y+Math.sin(a*6.283/n)*g*.75,ok=!coberto(cx,cy)&&!tapaTrilha(cx,cy)&&pode(B,cx,cy);
      for(var k=0;ok&&k<12;k++){var u=cx+Math.cos(k*.5236)*rx,v=cy+Math.sin(k*.5236)*ry;ok=pode(B,u,v)&&!coberto(u,v)&&!naArena(u,v);}
      if(ok&&caminhoOk(l,cx,cy))return [cx,cy];}return null;}
  function caminhoOk(l,x,y){return l.every(function(O){var c=caminhoAte(O,x,y),f=c[c.length-1]||[O.x,O.y];return Math.hypot(f[0]-x,f[1]-y)<40&&volta1(O,c)<420;});}
  /* ---- tempo por 30 segundos: refaz o céu com o clima pedido e, no fim, com o que estava ---- */
  function trocaCeu(){if(!camada||!CEU)return;var l=[].slice.call(camada.querySelectorAll(':scope > .noite,:scope > .clima,:scope > .luz:not(.at-luz)')),n0=camada.querySelector(':scope > .noite'),cor=n0&&n0.style.display!=='none'?n0.style.backgroundColor:LEVE>1?'rgba(0,0,0,0)':'rgb(255,255,255)';
    ceu(ATUAL);l.forEach(function(e){if(e.className==='clima'){e.style.transition='opacity .5s';e.style.opacity=0;setTimeout(function(){e.remove();},520);}else e.remove();});
    var n=camada.querySelector(':scope > .noite');if(n&&n.style.display!=='none'){n.style.transition='none';n.style.backgroundColor=cor;void n.offsetWidth;n.style.transition='';CEU.pinta();}SECO=null;}
  function clima30(S,tipo){FORCA={t:tipo,ser:sceneSerial};trocaCeu();S.acaba=function(){FORCA=null;if(S.ser===sceneSerial)trocaCeu();if(S.depois&&S.ser===sceneSerial)S.depois();};}
  /* abrigo do Protect: a chuva e a neve não entram na bolha */
  function furaClima(g){if(!SECO)return;g.save();g.beginPath();g.arc(SECO.x,SECO.y,SECO.r,0,6.2832);g.clip();g.clearRect(SECO.x-SECO.r,SECO.y-SECO.r,2*SECO.r,2*SECO.r);g.restore();}
  /* ---- usar o ataque ---- */
  function podeAtaque(W){if(!AT||!W.segue||W.cena||!EU||EU.nav||EU.pulo||W.nada||W.bordo)return 0;var n=ataqueDe(W),A=n&&AT_CENA[n],t=performance.now();if(!A)return 0;
    if(CENA)return CENA.n===n&&A.para?2:0;if(W.atT>t&&W.atS===sceneSerial)return W.atO;W.atT=t+300;W.atS=sceneSerial;return W.atO=A.pode(W)?1:0;}
  function usaAtaque(W,op){var n=ataqueDe(W),A=n&&AT_CENA[n];if(!A||!podeAtaque(W)&&op===undefined)return;if(CENA){if(CENA.n===n&&A.para)fimCena(CENA);return;}
    var d=A.pode(W);if(!d){avisoJogo('Agora não dá para usar '+nomeA(n),1);return;}
    if(A.lista&&op===undefined){var l=A.lista(W,d);if(l.length>1){abreMenu(W,true);if(MENU){MENU.esc=l.map(function(q){return q[0];});MENU.escA={t:A.pede,n:l,faz:function(v){usaAtaque(W,v);}};MENU.t=25;}return;}op=l.length?l[0][0]:null;}
    if(d.longe){avisoJogo(d.longe,1);return;}
    var S=CENA=novaCena(n,A.max);largaTudo(W);S.dia=A.dia;S.vivos=!A.fica;grito(W,0,1);A.faz(W,S,d,op);}
  function nadaPertoA(){return ws.filter(soltoA);}

  /* EVOLUIR_START — botão Evoluir da ficha (Bruno, 31/12: "Construir assim"). O Pokémon evolui ali mesmo no mapa e continua o mesmo morador: id, apelido, Nature, amizade, relações e habitat.
     Para onde cada espécie vai: evolucoes.json (tools/evolucoes.py). Efeitos: as mesmas folhas dos ataques; a silhueta branca é a própria sprite dele. Regras em docs/evoluir.md. */
  var EVO_P=null,MONTA_CARD=null,EVO_MUDOU='Ele já mudou no Trainer Card. Recarregue o rancho.';
  function evoDados(){if(!EVO_P)EVO_P=Promise.all([fetch(u+'evolucoes.json').then(function(r){if(!r.ok)throw 0;return r.json();}),ttEspecies()]).catch(function(e){EVO_P=null;throw e;});return EVO_P;}
  function evoShiny(m){return !!(m.sh||m._brilha)||!m.dex&&/-s(?:-|$)/.test(m.id||'');}   /* nos moradores fixos, o shiny está no id */
  function evoDoBeta(m){return /^x-[^:]+:/.test(m.id||'');}
  /* só quem pode gravar vê o botão: cada conta no beta, e a dona do rancho de sempre */
  function evoPode(m){if(DESC||m.npc||!m.id||m._evoluindo||typeof PokeRanchBeta==='undefined'||!V3rosterReady||m._diaryUncertain||m._betaPlaceholder)return Promise.resolve(false);if(BETA_MODE)return Promise.resolve(!!BetaUID);
    return Promise.resolve().then(function(){return PokeRanchBeta.linked();}).catch(function(){return false;});}
  function evoOpcoes(m){return Promise.all([evoPode(m),evoDados()]).then(function(v){if(!v[0])return [];var r=v[1],k=m.dex?ttChave(m):r[0].m[m.id];m._evoDe=k;var de=k&&r[1].filter(function(x){return x[0]+(x[6]?'/'+x[6]:'')===k;})[0];return (k&&r[0].e[k]||[]).map(function(c){var q=c.split('/'),e=r[1].filter(function(x){return x[0]===+q[0]&&(x[6]||'')===(q[1]||'');})[0];
      return e&&{nome:e[1],de:de&&de[1],ret:ttRetrato({dex:e[0],fm:e[6],f:e[5],shiny:evoShiny(m)}),e:e};}).filter(Boolean);}).catch(function(){return [];});}
  function evoW(m){return ws.find(function(o){return o.m.id===m.id&&!o.partiuV3;});}
  /* no meio de uma brincadeira do treinador com ele: a ficha avisa e nada muda */
  function evoBrinca(W){return !!(JOGO||TOR||DOJO_MANUAL||EXPL||EU&&EU.pulo||W&&(W.torneio||W.bordo||W.brinca));}
  /* fora isso, o que ele estiver fazendo sozinho (luta do Dojo, treino, pulo, indo dormir) acaba primeiro, e a cena vem depois: no Dojo eles passam metade do dia lutando */
  function evoOcupado(W){return evoBrinca(W)||!!(W&&(W.luta||W.treinando||W.mergulha||W.pulo||W.indo||W.saindo));}
  /* monta a folha, guarda e só então mostra: se algo falhar, nada muda */
  function evolui(m,op){var e=op.e,sh=evoShiny(m),ps=(m.nm||m.r).split(' · '),sem=ttEvoluiSem(m,ps[0],op.de),W=evoW(m);
    if(m._evoluindo)return Promise.reject(new Error(ps[0]+' está ocupado agora.'));if(!MONTA_CARD||D.mons.indexOf(m)<0)return Promise.reject(new Error('O rancho ainda está carregando.'));if(evoBrinca(W))return Promise.reject(new Error(ps[0]+' está ocupado agora.'));dadosA();m._evoluindo=true;
    return MONTA_CARD({_id:'evo',dex:e[0],nome:e[1],sid:e[4],tipos:e[2],f:e[5],fm:e[6]||'',apelido:'',area:m.a,nature:m.nature,fam:m.pe,regiao:m.eq,shiny:sh}).catch(function(){throw new Error('Não deu para baixar a sprite. Tente de novo.');}).then(function(n){
      n.r=m.r;n.nm=sem?e[1]:ps[0]+' · '+e[1];n._diaryEvo=true;n.diarySpecies=e[1];['id','am','ri','_habMoved','nature'].forEach(function(c){if(m[c]!==undefined)n[c]=m[c];});if(m.dr)n.dr=1;if(deAgua(n))imgG(n.at[0]);
      return evoGrava(m,e,sh,sem).then(function(){ttRoster().catch(function(){});return function(){evoEspera(m,n);};});}).catch(function(er){m._evoluindo=false;throw er;});}
  function evoGrava(m,e,sh,sem){
    if(evoDoBeta(m)){var q=m.id.slice(2).split(':');return PokeRanchBeta.listCards().then(function(l){var c=l.find(function(x){return x.id===q[0];}),p=c&&c.pokemon.find(function(x){return x.id===q[1];});if(!p)throw evoNao('Ele não está mais no Trainer Card.');
        if(ttEvoluiMudou(p,m._evoDe))throw evoNao(EVO_MUDOU);ttEvoluiBeta(p,e,m.a);return PokeRanchBeta.saveCard(c);}).catch(evoErro);}
    if(BETA_MODE)return Promise.reject(new Error('Não deu para guardar. Nada mudou.'));
    return ttRoster().then(function(r){if(!r.fresh)throw evoNao('Sem conexão. Nada mudou.');
      var novo=m.id.indexOf('x-')===0?ttEvoluiNovo(r[0],m,e):null,v=novo||ttEvoluiFixo(r[1],m,e,sh,sem);if(!v)throw evoNao('Ele não está mais no Trainer Card.');if(ttEvoluiMudou((v.col==='time'?r[0]:r[1]).filter(function(x){return x._id===v.id;})[0],m._evoDe))throw evoNao(EVO_MUDOU);
      return ttFb().then(function(F){return F.salva(v.col,v.id,v.dados);});}).catch(evoErro);}
  function evoErro(er){throw er&&er.evo?er:new Error(/permission/.test(er&&er.code||'')?'Esta conta não pode mudar este Trainer Card.':'Não deu para guardar. Nada mudou.');}
  function evoNao(t){return Object.assign(new Error(t),{evo:1});}   /* só o que foi escrito aqui aparece na ficha; o resto pode vir em inglês */
  function evoElenco(m,n){var i=D.mons.indexOf(m);if(i<0)return false;D.mons[i]=n;Object.keys(TIMES||{}).forEach(function(k){var j=TIMES[k].m.indexOf(m);if(j>=0)TIMES[k].m[j]=n;});V3.setRoster(D.mons);try{diarioStore.observe([n]);}catch(er){}nuvemLogo();return true;}
  /* troca o morador no mapa aberto, no mesmo lugar */
  function evoTroca(W,n){var m=W.m,x=W.x,y=W.y;if(!evoElenco(m,n))return null;if(W.cena)saiCena(W,0);if(MENU&&MENU.W===W)fechaMenu();var foco=document.activeElement===W.el;removeMoradorV3(W);postoSavePosition(n,ATUAL,x,y,0);
    if(!criaMoradorAtual(n)){V3.sendHome(n);salvaV3();return null;}var N=ws[ws.length-1];if(foco)N.el.focus({preventScroll:true});
    if(N.emCasa){if(W.emCasa&&W.casa&&W.casa[3]==='fogo'&&N.casa&&N.casa[3]==='fogo'){N.casa=W.casa;N.x=x;N.y=y;folha(N);desenha(N);}}   /* a fogueira em que já dormia, e não a da vez */
    else{N.st='para';N.alt=0;N.d=0;N.tt=2;
      if(N.nada&&!W.nada)poeEmTerra(N,1);else if(!N.nada&&W.nada&&!W.m.n&&nadador(n)){poeEmTerra(N,0);N.banho={t:5};}   /* evolui onde está; se virou de água, entra nela quando a cena acaba */
      if(pode(N,x,y)||N.segue){N.x=x;N.y=y;}else{var v=vaga(N,x,y,900);if(v){N.x=v[0];N.y=v[1];}}folha(N);desenha(N);}
    if(RETR)RETR.pede(n);salvaV3();return N;}
  function evoNaAgua(N){if(!N||ws.indexOf(N)<0||!N.m.n||N.nada||N.segue||N.emCasa)return;var x=N.x,y=N.y;poeEmTerra(N,0);var v=vaga(N,x,y,900);if(v)saltaPara(N,v[0],v[1]);}
  function evoFoi(nome,n){return nome+' evoluiu para '+n.diarySpecies+'!';}
  /* já está guardado; se ele ficou ocupado enquanto salvava (luta, treino, corrida), a cena espera acabar */
  function evoEspera(m,n,ja){if(D.mons.indexOf(m)<0)return;var W=evoW(m);if(W&&W.m!==m)return;
    if(evoOcupado(W)){if(W)W.treinar=0;   /* quem perde no Dojo emendaria um treino */
      if(!ja&&W&&(W.luta||W.treinando)&&!evoBrinca(W))avisoJogo(apelido(W)+' vai evoluir quando acabar '+(W.treinando?'o treino.':'a luta.'),1);setTimeout(function(){evoEspera(m,n,1);},400);return;}
    if(!W||W.fora||W.el.style.visibility==='hidden'){if(W)evoTroca(W,n);else evoElenco(m,n);avisoJogo(evoFoi((m.nm||m.r).split(' · ')[0],n),1);salvaV3();return;}
    evoCena(W,n);}
  /* onde o corpo novo cabe, medido antes: um corpo maior, ou quem voava em cima da mata, não cabe no mesmo ponto. A silhueta vai até lá, em vez de ele pular de lugar na troca */
  function evoLugar(W,n,x,y){var nd=nadoDe(n),lw=(n.lw||20)*(n.k||1);return vaga({m:n,x:x,y:y,r:Math.max(4,lw*.32),h:Math.max(22,lw*.95),nada:!!(W.nada&&(n.n||!W.m.n&&nadador(n))),lv:!!ML&&!!nd&&nd.onde==='lava',voa:!!n.v,alt:0,nav:0},x,y,900)||[x,y];}
  /* a silhueta do evoluído senta onde o corpo dele vai sentar: dentro da água do Lago (folha de nado própria ou até a linha d'água) e com a perna na água rasa. Senão ele aparecia mais baixo do que ela */
  function evoPosto(W,m,x,y){var s=m.i,p={s:s,at:m.at,k:m.k||1,ln:0,dy:0,clip:''},nd=nadoDe(m),F=D.nado&&D.nado.surfe,o=s[4][0]||0,l=(m.lw||20)*p.k*.3,c;
    if(W.emCasa){if(m.z)p.s=m.z;return p;}
    if(W.nada&&(m.n||nadador(m))){
      if(m.sub){p.s=m.w;p.ln=1;}
      else if(nd&&nd.onde==='agua'){p.s=nd.i;p.at=[u+nd.at[0],nd.at[1],nd.at[2]];p.k=nd.k;p.ln=1;}
      else if(F&&deAgua(m)){c=fundoDe(m);var lw=m.lw||20,g=corteSurfe(linhaDagua(m,s,0,s[1]-o-c,c)[0]||[Math.round(s[0]/2-lw*.4),Math.round(s[0]/2+lw*.4),s[1]-o-c],s,o,F,p.k);p.dy=g.desce;p.clip=g.clip;}}
    else if(MF!==MA&&!W.nada&&!m.sub&&molha(x,y-1)&&molha(x-l,y-1)&&molha(x+l,y-1)){c=Math.max(2,Math.min(9,Math.round((m.ch||24)*.17)));p.dy=Math.round(c*p.k*.6);p.clip='inset(-300px -300px '+(o+c)+'px -300px)';}   /* a mesma conta de vadeia */
    return p;}
  function evoVulto(S,W,m,x,y){var p=evoPosto(W,m,x,y),s=p.s,k=p.k,v=W.emCasa&&W.casa&&W.casa[3]==='pendurado',z=noiteA()?9200:Math.max(Math.round(y),W.emCasa&&W.casa&&W.casa[4]||0)+2,
      e=pecaA(S,'evo-vulto','width:'+s[0]+'px;height:'+s[1]+'px;background:url('+p.at[0]+') 0 '+-((s[5]||0)+p.ln*s[1])+'px/'+p.at[1]+'px '+p.at[2]+'px no-repeat;transform-origin:50% 100%;opacity:0;z-index:'+z);
    e.style.clipPath=p.clip;e.style.transform='translate3d('+Math.round(x-s[0]/2)+'px,'+(Math.round(y-s[1]+(s[4][p.ln]||0)*k)+p.dy)+'px,0) scale('+k+')'+(v?' scaleY(-1)':'');return e;}
  /* a silhueta de antes é o próprio boneco, quadro a quadro, até ele sumir debaixo dela */
  function evoIgual(e,W){var s=W.el.style;['width','height','backgroundImage','backgroundSize','backgroundPosition','transform','clipPath'].forEach(function(c){if(e.style[c]!==s[c])e.style[c]=s[c];});}
  function centraEm(x,y){box.scrollLeft=OX+x*S-box.clientWidth/2;box.scrollTop=OY+y*S-box.clientHeight/2;ajusta();}   /* fora da cena, onde S ainda é a escala do mapa */
  function evoCena(W,n){var m=W.m,noite=!!W.emCasa;if(CENA)fimCena(CENA);if(W.cena&&W.cena===EVENTO)fimCena(EVENTO);if(!noite){var a0=W.alt;largaTudo(W);W.alt=a0;W.d=0;folha(W);}
    var S=CENA=novaCena('evolucao',18),x=W.x,y=W.y,nome=(n.nm||n.r).split(' · ')[0]===n.diarySpecies?m.diarySpecies||(m.nm||m.r).split(' · ')[0]:apelido(W),alto=altoA(W),N=null,troca=function(){if(!S.trocou){S.trocou=1;N=ws.indexOf(W)>=0?evoTroca(W,n):null;if(!N)evoElenco(m,n);}};
    S.acaba=function(){troca();evoNaAgua(N);};   /* mudou de mapa ou a cena parou no meio: ele evolui do mesmo jeito */
    var q=noite||W.segue?[x,y]:evoLugar(W,n,x,y),dx=q[0]-x,dy=q[1]-y;
    if(box.style.overflow==='auto'&&(q[0]<vx0+24||q[0]>vx0+vw-24||q[1]<vy0+44||q[1]>vy0+vh-12))centraEm(q[0],q[1]);   /* saiu da vista enquanto a ficha estava aberta */
    if(EU&&!EU.nav&&!W.segue){EU.rota=[];EU.d=dirDe(q[0]-EU.x,q[1]-EU.y);desenhaEu();}grito(W,0,1);avisoJogo('O quê? '+nome+' está evoluindo!',1);
    if(!noite){entra(S,W,function*(){yield quandoA(W,function(){return S.trocou;},17);},1);
      pertoA(q[0],q[1],170,soltoA).slice(0,5).forEach(function(O,i){entra(S,O,function*(){yield esperaA(O,.5+i*.12);olhaA(O,{x:q[0],y:q[1]});bal(O,'emocao',1.6);yield quandoA(O,function(){return S.trocou;},15);yield esperaA(O,.5+i*.15);if(rival(O,N||W))bal(O,'batalha',1.8);else yield* contente(O,3);yield esperaA(O,1);});});}
    S.dir=(function*(){var t=0,pisca=0,fase=0,x0=x,y0=y,a0=W.alt,dura=Math.min(2.5,Math.max(a0/90,Math.hypot(dx,dy)/150));
      if(a0>0){yield function(dt){t=Math.min(dura,t+dt);var p=t/dura;W.alt=a0*(1-p);W.x=x=x0+dx*p;W.y=y=y0+dy*p;return p>=1;};dx=dy=0;t=0;}   /* quem voa pousa antes, já onde o corpo novo cabe */
      var a=evoVulto(S,W,m,x,y),b=evoVulto(S,W,n,x+dx,y+dy);
      function leva(p){if(dx||dy){a.style.translate=Math.round(dx*p)+'px '+Math.round(dy*p)+'px';b.style.translate=Math.round(dx*(p-1))+'px '+Math.round(dy*(p-1))+'px';}}
      yield function(dt){evoIgual(a,W);t+=dt;return t>=.9;};t=0;efeitoA('giro',x+dx/2,y+dy/2+4,{dur:4,k:Math.max(1.1,Math.min(1.9,largoA(W)/22)),S:S,z:Math.max(9500,+b.style.zIndex+1)});
      yield function(dt){evoIgual(a,W);t+=dt;a.style.opacity=Math.min(1,t/.8).toFixed(2);return t>=.95;};
      W.el.style.visibility='hidden';t=0;
      if(!calmo)yield function(dt){t+=dt;pisca-=dt;if(pisca<=0){fase=1-fase;pisca=Math.max(.1,.45-t*.15);a.style.opacity=fase?0:1;b.style.opacity=fase?1:0;}leva(Math.min(1,t/2.4));return t>=3&&!!fase;};
      leva(1);W.x=x=x+dx;W.y=y=y+dy;
      a.style.opacity=0;b.style.opacity=1;yield esperaA(null,.35);
      troca();if(!N){fimCena(S);avisoJogo(evoFoi(nome,n)+(n.n?' Foi para o Lago.':''),1);return;}   /* de água, visitando um mapa sem água: vai para casa */
      x=N.x;y=N.y;alto=altoA(N);if(!noite){entra(S,N,function*(){N.d=1;folha(N);yield quandoA(N,function(){return S.solto;},3);yield animaA(N,N.m.x[N.m.x.length-1]||N.m.ba,1);bal(N,'musica',2.2);yield pulaA(N,3,8);yield esperaA(N,1);});N.d=1;folha(N);desenha(N);}   /* já dentro da cena: de noite, quem não tem cama se deitava debaixo da silhueta */
      efeitoA('anel',x,y-alto*.5,{dur:.7,k:1.6});
      t=0;yield function(dt){t+=dt;b.style.opacity=Math.max(0,1-t/.35).toFixed(2);return t>.35;};
      grito(N,0,1);avisoJogo(evoFoi(nome,n),1);efeitoA('flor-luz',x,y-alto*.55,{dur:1.7,k:1.3});
      if(noite){bal(N,'dorme',2.4);yield esperaA(null,2);fimCena(S);return;}
      S.solto=1;yield esperaA(null,4);fimCena(S);})();}
  /* EVOLUIR_END */

  /* ==== os 24 ataques ==== pode(W): dá para usar agora? faz(W,S,d,op): a cena */
  var AT_CENA={
    /* parar a chuva e abrir o sol: todos param para tomar sol */
    'sunny-day':{fica:1,max:31,dia:1,pode:function(){var h=hora();return abertoA()&&!noiteA()&&h>=6&&h<18&&!!CEU&&CEU.tipo!=='sol';},faz:function(W,S){
      entra(S,W,function*(){olhaA(W,{x:W.x,y:W.y+9});yield pulaA(W,2,7);clima30(S,'sol');efeitoA('sol',Math.min(vx0+vw-70,W.x+95),Math.max(vy0+90,W.y-10),{volta:1,v:.8,dur:4.5,k:.72,al:.55,S:S});bal(W,'musica',2);yield pulaA(W,2,5);});
      pertoA(W.x,W.y,430,soltoA).slice(0,7).forEach(function(O){entra(S,O,function*(){yield esperaA(O,1.6+Math.random()*1.6);O.d=Math.random()<.5?1:7;folha(O);bal(O,'nota',2);if(O.m.x.length)yield animaA(O,sorteia(O.m.x),2);
        yield esperaA(O,5+Math.random()*4);if(O.m.z&&(O.m.pe==='tr'||Math.random()<.45))yield dormeA(O,10+Math.random()*6);else{yield* contente(O,2);yield esperaA(O,6);}anima1(O,0,20);});});}},
    /* fazer chover e regar as flores: os de Planta e Água, e todos do Jardim, ficam contentes */
    'rain-dance':{fica:1,max:31,dia:1,pode:function(){return abertoA()&&!noiteA()&&!!CEU&&!/chuva|tempestade/.test(CEU.tipo||'');},faz:function(W,S){
      entra(S,W,function*(){bal(W,'nota',2);yield pulaA(W,4,7);clima30(S,'chuva');S.depois=function(){regaA();};yield pulaA(W,2,5);});
      pertoA(W.x,W.y,460,function(O){return soltoA(O)&&(ATUAL==='jardim'||doTipo(O,'grass')||doTipo(O,'water'));}).slice(0,7).forEach(function(O){entra(S,O,function*(){yield esperaA(O,2.4+Math.random()*2);yield* contente(O,4);yield esperaA(O,2+Math.random()*3);yield* contente(O,2);anima1(O,0,20);});});}},
    /* fazer nevar: guerra de bola de neve */
    'blizzard':{fica:1,max:31,dia:1,pode:function(){return abertoA()&&!noiteA()&&!!CEU&&CEU.tipo!=='neve';},faz:function(W,S){
      entra(S,W,function*(){yield* conjura(W);clima30(S,'neve');yield pulaA(W,2,6);});guerraA(W,S);}},
    /* limpar a neblina: quem estava sumido aparece */
    'defog':{max:8,pode:function(){return !!CEU&&CEU.tipo==='neblina';},faz:function(W,S){
      entra(S,W,function*(){W.d=EU.x>W.x?6:2;folha(W);var d=W.d===2?1:-1;yield animaA(W,W.m.ba,1);efeitoA('vento',W.x+16*d,W.y-14,{dur:.7,k:1.2});efeitoA('vento',W.x+48*d,W.y-20,{dur:.8,k:1.5,em:.4});efeitoA('vento',W.x+88*d,W.y-16,{dur:.8,k:1.8,em:.8});
        yield esperaA(W,.7);LIMPO[ATUAL]=Math.floor(Date.now()/36e5);trocaCeu();bal(W,'nota');yield pulaA(W,2,5);});
      pertoA(W.x,W.y,400,soltoA).slice(0,4).forEach(function(O,i){entra(S,O,function*(){yield esperaA(O,1.9+i*.35);olhaA(O,EU);bal(O,'emocao',1.1);yield esperaA(O,1.1);yield* contente(O,3);});});}},
    /* todos correm mais rápido, o treinador também: vira pega-pega */
    'tailwind':{fica:1,max:31,dia:1,pode:function(W){return abertoA()&&!noiteA()&&pertoA(W.x,W.y,380,soltoA).length>1;},faz:function(W,S){
      entra(S,W,function*(){yield animaA(W,W.m.ba,1);bal(W,'nota');yield pulaA(W,2,6);});VENTOA=1.7;S.acaba=function(){VENTOA=0;};
      for(var i=0;i<(LEVE?4:7);i++)(function(i){efeitoA('rajada',0,0,{volta:1,v:.6,S:S,k:1.15,al:.8,z:9040,em:.4+i*.12,pos:function(t){var w=vw+120;return [vx0-60+((i*97+t*210)%w),vy0+vh*(.12+.76*((i*5%7)/7))];}});})(i);
      pegaPega(S,pertoA(W.x,W.y,380,soltoA).slice(0,4),.8,29);}},
    /* abrigar os pequenos da chuva e da neve */
    'protect':{fica:1,max:30,pode:function(W){return molhadoA()&&!noiteA()&&menoresA(pertoA(W.x,W.y,320,soltoA)).length>0;},faz:function(W,S){
      var l=menoresA(pertoA(W.x,W.y,320,soltoA)).slice(0,3),B=l[l.length-1],lado=EU.x>W.x?-1:1,c=clareiraA(l,W.x+58*lado,W.y-2,22,11)||cantoA(B,W.x+58*lado,W.y-2,80)||[W.x,W.y+4],cy=c[1]-16,q=[[0,0],[-17,5],[16,7]];
      entra(S,W,function*(){olhaA(W,{x:c[0],y:c[1]});yield animaA(W,W.m.ba,1);efeitoA('bolha-verde',c[0],cy,{volta:1,S:S,z:9150,pos:function(t){var a=Math.min(1,t/.6),f=S.t>29?30-S.t:1;return [c[0],cy,(.4+.95*a),(.34+.1*Math.sin(t*3))*Math.max(0,f)];}});S.seco=1;bal(W,'nota');yield esperaA(W,1);});
      S.passo=function(){if(S.seco)SECO={x:c[0],y:cy,r:Math.min(42,42*(S.t-.6))};if(SECO&&SECO.r<4)SECO=null;};S.acaba=function(){SECO=null;};
      l.forEach(function(O,i){entra(S,O,function*(){bal(O,'suor',1.2);yield esperaA(O,.8+i*.25);yield vaiA(O,c[0]+q[i][0],c[1]+q[i][1],{v:ritmo(O).v*1.3});yield* contente(O,3);anima1(O,0,30,10);
        while(S.t<27.5){yield esperaA(O,2.5+Math.random()*3);if(O.m.x.length&&Math.random()<.5)yield animaA(O,sorteia(O.m.x),1);else bal(O,'nota',1.4);}});});}},
    /* refrescar quem está com calor */
    'water-sport':{max:9,pode:function(W){var h=hora();return (ATUAL==='vale'||ATUAL==='vulcao')&&h>=7&&h<18.5&&pertoA(W.x,W.y,280,soltoA).length>0;},faz:function(W,S){
      var l=pertoA(W.x,W.y,280,soltoA).slice(0,3),d=EU.x>W.x?-1:1,ax=W.r+22,vg=l.map(function(O,i){var h=largoA(O)*.5;ax+=i?h:h*.6;var q=[ax,[6,-20,24,-4][i]];ax+=h+4;return q;});entra(S,W,function*(){W.d=d>0?2:6;folha(W);for(var i=0;i<3;i++){efeitoA('agua',W.x+30*d,W.y-14,{dur:1.15,k:1.1});yield animaA(W,W.m.ba,1);}bal(W,'nota');yield pulaA(W,2,5);});
      l.forEach(function(O,i){entra(S,O,function*(){bal(O,'cansado',1.2);yield esperaA(O,.4+i*.1,W);yield vaiA(O,W.x+d*vg[i][0],W.y+vg[i][1],{d:6,v:ritmo(O).v*1.2,s:4});for(var k=0;k<2;k++){efeitoA('respingo',O.x+(k?6:-5),O.y-altoA(O)*.6,{dur:.4});yield pulaA(O,1,7);}yield* contente(O,4);anima1(O,10,35);});});}},
    /* fonte quente no lago de gelo: um testa com o pé e pula de susto */
    'eruption':{fica:1,max:62,pode:function(W){if(ATUAL!=='neve'||noiteA())return 0;var p=pocaA(W);if(!p)return 0;return p.d>230?{longe:'Chegue mais perto do lago de gelo'}:p;},faz:function(W,S,P){fonteA(W,S,P);}},
    /* luz em volta de vocês: um acorda, estranha e dorme de novo */
    'flash':{fica:1,max:60,pode:function(){return noiteA();},faz:function(W,S){S.comp=W;
      entra(S,W,function*(){efeitoA('clarao',W.x,W.y-altoA(W)*.5,{dur:.9});yield animaA(W,W.m.ba,1);S.on=1;bal(W,'nota');yield esperaA(W,.4);});var L=luzA(S,W.x,W.y,128);L.style.opacity=0;
      S.passo=function(){poeE(L,(W.x+EU.x)/2,(W.y+EU.y)/2-14);L.style.opacity=S.on&&S.t<58.5?1:0;};
      S.dir=(function*(){yield quandoA(null,function(){return S.on;},4);yield esperaA(null,1.2);var O=pertoA(W.x,W.y,190,dormindoA)[0];if(!O)return;bal(O,'duvida',1.8);yield esperaA(null,2.2);bal(O,'dorme',2.2);})();}},
    /* fogo azulado marcando a trilha até o outro mapa */
    'will-o-wisp':{fica:1,max:60,pode:function(){return noiteA()&&Object.keys(C.saidas||{}).length>0;},pede:'Para onde?',lista:function(){return Object.keys(C.saidas).map(function(k){return [k,NOMES[C.saidas[k][0]]||C.saidas[k][0]];});},faz:function(W,S,d,k){
      var p=C.saidas[k]||C.saidas[Object.keys(C.saidas)[0]],r=caminho(EU,p[1],p[2],{aproximar:true}),L=[],x=EU.x,y=EU.y,falta=30;
      r.forEach(function(q){var dd=Math.hypot(q[0]-x,q[1]-y),a=0;while(dd-a>=falta){a+=falta;falta=46;L.push([x+(q[0]-x)*a/dd,y+(q[1]-y)*a/dd]);}falta-=dd-a;x=q[0];y=q[1];});
      L=L.filter(function(q){return Math.hypot(q[0]-p[1],q[1]-p[2])>38;}).slice(0,26);entra(S,W,function*(){yield animaA(W,W.m.ba,1);bal(W,'nota');yield esperaA(W,.4);});var x0=W.x,y0=W.y-altoA(W)*.6;
      L.forEach(function(q,i){var em=.5+i*.22,lz=LEVE?null:luzA(S,q[0],q[1]-9,38,'at-luz alma');if(lz){lz.style.opacity=0;setTimeout(function(){lz.style.opacity='';},(em+.5)*1000);}
        efeitoA('alma',x0,y0,{volta:1,v:.7,em:em,S:S,k:1.05,pos:function(t){var a=Math.min(1,t/.5);return [x0+(q[0]-x0)*a,y0+(q[1]-9-y0)*a-Math.sin(a*Math.PI)*16+(a===1?Math.sin(t*3+i)*2:0),1.05,S.t>58.5?Math.max(0,(60-S.t)/1.5):1];}});});}},
    /* chamar os três mais próximos: fila atrás de vocês até trocar de mapa */
    'follow-me':{max:1e9,dia:1,para:1,pode:function(W){return !noiteA()&&pertoA(W.x,W.y,520,soltoA).length>0;},faz:function(W,S){filaA(W,S);}},
    /* fogueira antes do sono: os amigos vêm dormir perto */
    'ember':{fica:1,max:240,dia:1,pode:function(){var h=hora();return h>=18&&h<20.5&&ATUAL!=='vulcao'&&ATUAL!=='celeiro';},faz:function(W,S){fogueiraA(W,S);}},
    /* achar o amigo que você procura: a estrela erra de amigo antes */
    'swift':{max:26,pode:function(){return D.mons.filter(function(m){return m.id&&!m.npc;}).length>1;},pede:'Quem você procura?',lista:function(W){return D.mons.filter(function(m){return m.id&&!m.npc&&m!==W.m;}).map(function(m){return [m.id,(m.nm||m.r).split(' · ')[0]];}).sort(function(a,b){return a[1].localeCompare(b[1]);});},faz:function(W,S,d,id){estrelaA(W,S,id);}},
    /* ir direto para outro mapa: quem está lá recebe vocês */
    'teleport':{max:6,pode:function(){return !JOGO;},pede:'Para onde?',lista:function(){return Object.keys(D.cenas).filter(function(k){return k!==ATUAL;}).map(function(k){return [k,NOMES[k]||k];}).sort(function(a,b){return a[1].localeCompare(b[1]);});},faz:function(W,S,d,k){teleporteA(W,S,k);}},
    /* desenterrar uma bolinha: o amigo recebe e quer brincar */
    'dig':{max:16,pode:function(W){return CAVOU!==sceneSerial&&!noiteA()&&terraA(W)&&pertoA(W.x,W.y,280,soltoA).length>0;},faz:function(W,S){cavaA(W,S);}},
    /* dar força a quem treina: o próximo golpe quebra o alvo */
    'helping-hand':{max:8,pode:function(W){return C===D.cenas.dojo&&treinandoA(W);},faz:function(W,S,O){
      entra(S,W,function*(){W.d=O.x>=W.x?2:6;folha(W);efeitoA('forca',(W.x+O.x)/2,(W.y+O.y)/2-20,{dur:1.05,k:.95});yield animaA(W,W.m.ba,1);efeitoA('forca-bate',O.x,O.y-altoA(O)*.5,{dur:.55});
        if(O.treinando&&O.st==='fila'&&O.treinoFim){var a=null;O.q.concat(O.cur?[O.cur]:[]).forEach(function(q){if(q.alvo)a=q;});if(a){O.cur=null;O.q=[{s:O.m.i,t:.35,b:'batalha'},{s:O.m.ba,n:1,b:0,alvo:a.alvo,aq:a.aq,ult:1,forte:1,g:a.aq?{soco:1,A:a.aq}:0},{s:O.m.i,t:.5},{s:O.m.x[O.m.x.length-1]||O.m.i,n:2,b:'nota'},{s:O.m.i,t:.6}];proximo(O);}}
        yield esperaA(W,1.3,O);yield* contente(W,3);});}},
    /* chamar alguém para treinar: os dois se exibem antes */
    'bulk-up':{max:22,dia:1,pode:function(W){return C===D.cenas.dojo&&!noiteA()&&parceiroTreino(W);},faz:function(W,S,O){exibeA(W,S,O);}},
    /* aquecer quem vai ao torneio: os amigos copiam a dança e o primeiro golpe de cada luta sai mais forte */
    'swords-dance':{max:17,dia:1,pode:function(W){return C===D.cenas.dojo&&!!C.torneio&&!noiteA()&&!AQUEC[W.m.id];},faz:function(W,S){
      entra(S,W,function*(){efeitoA('espada',W.x,W.y-4,{dur:1.5,k:.85});yield pulaA(W,3,7,.45);bal(W,'batalha');AQUEC[W.m.id]=1;yield esperaA(W,.6);avisoJogo('Aquecidos para o torneio',1,'punho');});
      pertoA(W.x,W.y,420,soltoA).slice(0,4).forEach(function(O,i){entra(S,O,function*(){yield esperaA(O,.5+i*.3,W);bal(O,'emocao',.9);yield esperaA(O,.5);if(Math.hypot(O.x-W.x,O.y-W.y)>120){var a=Math.atan2(O.y-W.y,O.x-W.x),c=cantoA(O,W.x+Math.cos(a)*96,W.y+Math.sin(a)*80,60);if(c)yield vaiA(O,c[0],c[1],{s:5,v:ritmo(O).v*1.4});olhaA(O,W);}efeitoA('espada',O.x,O.y-4,{dur:1.5,k:.62});for(var k=0;k<4;k++){O.d=[0,2,4,6][k];folha(O);yield pulaA(O,1,6);}AQUEC[O.m.id]=1;bal(O,'batalha');yield esperaA(O,1.4);});});}},
    /* parar uma briga de rivais: os dois param e dormem */
    'sing':{max:20,pode:function(){return brigaA();},faz:function(W,S,P){
      entra(S,W,function*(){olhaA(W,P[0]);efeitoA('canto',W.x,W.y-altoA(W)*.6,{dur:1.6,k:1.1});var mx=(P[0].x+P[1].x)/2,my=(P[0].y+P[1].y)/2-22;for(var i=0;i<4;i++)jogaA('nota',W.x,W.y-altoA(W)*.6,mx+(i%2?12:-12),my,.6,10,{em:.4+i*.25,v:1});yield pulaA(W,4,4,.4);bal(W,'nota');yield esperaA(W,.5);});
      S.dir=(function*(){yield esperaA(null,1.25);P.forEach(function(O,i){if(ws.indexOf(O)<0||O.torneio)return;O.luta=0;O.finalCombate=null;entra(S,O,function*(){bal(O,'duvida',1);yield esperaA(O,.7+i*.3);yield dormeA(O,8+Math.random()*3);yield* contente(O,1);anima1(O,10,10);});});})();}},
    /* recuperar quem está cansado */
    'heal-bell':{max:9,pode:function(W){return !noiteA()&&pertoA(W.x,W.y,320,cansadoA).length>0;},faz:function(W,S){
      var l=pertoA(W.x,W.y,320,cansadoA).slice(0,5);entra(S,W,function*(){efeitoA('sino',W.x,W.y-altoA(W)*.7,{dur:1.6});yield animaA(W,W.m.ba,1);yield pulaA(W,2,5);bal(W,'nota');});
      l.forEach(function(O,i){entra(S,O,function*(){bal(O,'cansado',1.2);yield esperaA(O,1.3+i*.15);efeitoA('brilho',O.x,O.y-altoA(O)*.5,{dur:.8});anima1(O,45,15);yield* contente(O,5);},O.st==='dorme');});}},
    /* camas de algodão: pulam na cama antes de dormir */
    'cotton-spore':{max:60,dia:1,pode:function(W){return !noiteA()&&pertoA(W.x,W.y,320,cansadoA).length>0;},faz:function(W,S){camasA(W,S);}},
    /* um sonho bom para quem dorme: acorda contente */
    'wish':{max:9,pode:function(W){return pertoA(W.x,W.y,280,dormindoA).length>0;},faz:function(W,S){
      var l=pertoA(W.x,W.y,280,dormindoA).slice(0,3);entra(S,W,function*(){olhaA(W,l[0]);efeitoA('brilho',W.x,W.y-altoA(W)-6,{dur:1,k:1.1});yield animaA(W,W.m.ba,1);bal(W,'nota');yield esperaA(W,.6);});
      S.dir=(function*(){yield esperaA(null,.5);l.forEach(function(O,i){for(var k=1;k<=3;k++)efeitoA('brilho',W.x+(O.x-W.x)*k/3,W.y-30+(O.y-W.y)*k/3-(k<3?16:0),{dur:.9,k:1.1,em:.25*k+i*.3});});yield esperaA(null,1.8);
        l.forEach(function(O){if(ws.indexOf(O)<0)return;bal(O,'nota',2.2);SONHO[O.m.id]=1;});yield esperaA(null,2.4);
        if(!noiteA())l.forEach(function(O){if(cochilaA(O)){delete SONHO[O.m.id];entra(S,O,function*(){bal(O,'emocao',.8);yield esperaA(O,.7);yield* contente(O,3);anima1(O,20,20,10);});}});})();}},
    /* acordar e animar os Elétricos que cochilam de dia */
    'charge':{max:9,dia:1,pode:function(W){return !noiteA()&&pertoA(W.x,W.y,380,function(O){return cochilaA(O)&&doTipo(O,'electric');}).length>0;},faz:function(W,S){
      var l=pertoA(W.x,W.y,380,function(O){return cochilaA(O)&&doTipo(O,'electric');}).slice(0,4);entra(S,W,function*(){efeitoA('carga',W.x,W.y-altoA(W)*.5,{dur:1.2,k:1.1});yield animaA(W,W.m.ba,1);yield pulaA(W,3,7);bal(W,'nota');});
      l.forEach(function(O,i){entra(S,O,function*(){yield dormeA(O,.9+i*.25);efeitoA('carga',O.x,O.y-altoA(O)*.5,{dur:1.1,k:.8});bal(O,'emocao',.9);yield pulaA(O,2,9);anima1(O,35,10);yield* contente(O,5);},1);});}},
    /* um amigo pesado flutua por 20 segundos e adora */
    'magnet-rise':{max:31,dia:1,pode:function(W){return !noiteA()&&pertoA(W.x,W.y,240,function(O){return soltoA(O)&&golpesDe(O)===2;})[0];},faz:function(W,S,O){
      entra(S,W,function*(){olhaA(W,O);efeitoA('ima',W.x,W.y-8,{dur:.8,k:.9});yield animaA(W,W.m.ba,1);bal(W,'nota');yield esperaA(W,.6);});
      entra(S,O,function*(){var c=clareiraA([O],W.x+(EU.x>W.x?-1:1)*(W.r+O.r+26),W.y+2,6,4);yield esperaA(O,.5,W);bal(O,'emocao',1.2);if(c)yield vaiA(O,c[0],c[1],{s:7,v:ritmo(O).v*1.15});O.d=0;folha(O);var sb=sombraA(S,O),a=0,n=3;sb.style.transform+=' scale(1.7)';efeitoA('ima',O.x,O.y,{volta:1,v:1.1,k:1.5,dur:20,S:S,z:9040,pos:function(){return [O.x,O.y-14-O.alt];}});
        yield function(dt){a+=dt;var h=a<1?a:a>19?Math.max(0,20-a):1;O.alt=24*h+(h===1?Math.sin(a*2.4)*2.5:0);if(a>n&&a<18){n+=4+Math.random()*2;bal(O,sorteia(['nota','alegria']),1.8);O.d=sorteia([1,2,6,7,0]);folha(O);}return a>=20;};sb.remove();O.alt=0;yield* contente(O,2);anima1(O,10,20,10);});}}
  };
  /* ---- cenas maiores ---- */
  function regaA(){if(ATUAL==='jardim')[[182,262],[200,272],[218,258]].forEach(function(p,i){efeitoA('flor-luz',p[0],p[1],{em:i*.35,dur:1.1});});if(FLOR&&FLOR.F)efeitoA('flor-luz',FLOR.x,FLOR.y-12,{em:.4,dur:1.1});}
  function treinandoA(W){return pertoA(W.x,W.y,360,function(O){return O.treinando&&O.treinoFim&&O.st==='fila'&&!O.torneio&&O.q.some(function(q){return q.alvo;});})[0];}
  function parceiroTreino(W){return pertoA(W.x,W.y,340,function(O){var r=V3.state(O.m);return soltoA(O)&&O.m.ba&&r&&r.energy>=28&&(O.cd||0)<30;})[0];}
  function brigaA(){for(var i=0;i<ws.length;i++){var A=ws[i];if(!A.luta||A.st!=='fila'||A.treinando||A.torneio||A.finalCombate||A.cena)continue;for(var j=i+1;j<ws.length;j++){var B=ws[j];if(B.luta&&B.st==='fila'&&!B.treinando&&!B.torneio&&!B.finalCombate&&!B.cena&&rival(A,B)&&Math.hypot(A.x-B.x,A.y-B.y)<120)return [A,B];}}return null;}
  function terraA(W){return ATUAL==='vale'||ATUAL!=='neve'&&ATUAL!=='usina'&&stepAudio.material(W)==='dirt';}
  /* face a face: B fica do lado de A, na mesma altura */
  function frenteA(A,B,w){var l=B.x>=A.x?[1,-1]:[-1,1],k=[w,w*.8,w*.65];for(var i=0;i<l.length;i++)for(var j=0;j<k.length;j++){var x=A.x+l[i]*k[j];if(pode(B,x,A.y)&&reto(B,A.x,A.y,x,A.y)&&!coberto(x,A.y)&&!coberto(A.x,A.y))return [x,A.y,l[i]];}return null;}
  function guerraA(W,S){var l=pertoA(W.x,W.y,380,function(O){return soltoA(O)&&O.m.ba&&O.m.hu;}),A=null,B=null,p=null;
    /* os dois menores vão para uma clareira perto do treinador, à vista */
    l=l.slice(0,5).sort(function(a,b){return areaA(a)-areaA(b);});if(l.length<2)return;A=l[0];B=l[1];p=clareiraA([A,B],W.x+(EU.x>W.x?-1:1)*(W.r+58),W.y+22,40,9);if(!p)return;if(A.x>B.x){var q=A;A=B;B=q;}
    var t0=0,N=7,P=1.15;S.pronto=0;
    [A,B].forEach(function(O,i){var X=i?A:B;entra(S,O,function*(){yield esperaA(O,1.6+i*.3);bal(O,'emocao',1);yield vaiA(O,p[0]+(i?39:-39),p[1],{v:ritmo(O).v*1.35,s:9});O.d=i?6:2;O.perfil=1;folha(O);S.pronto++;yield quandoA(O,function(){return S.pronto>1;},10);if(!t0)t0=S.t+.4;
        for(var k=0;k<N&&!X.fora&&X.cena===S;k++){yield ateA(S,t0+k*P);O.d=(X.x-O.x)>0?2:6;
          if(k%2===i){var a=corpoG(O),b=corpoG(X);jogaA('neve',a.bx,a.by,b.cx,b.cy,.45,14,{em:.22,k:1.35});poseA(O,O.m.ba);yield quandoB(O,.75);}
          else{yield ateA(S,t0+k*P+.67);var c=corpoG(O);efeitoA('poeira',c.cx,c.cy,{dur:.35,k:.8});poseA(O,O.m.hu);O.gdx=O.d===2?-3:3;yield quandoB(O,.32);O.gdx=0;paraA(O);}}
        yield esperaA(O,.3,X);O.perfil=0;yield* contente(O,3);anima1(O,-3,0,20);});});}
  function quandoB(W,s){return function(dt){s-=dt;if(s<=0||W.volta>0&&W.cur&&W.cur.s===W.m.ba)paraA(W);return s<=0;};}
  /* pega-pega: S.pega corre atrás; encostou, troca */
  function pegaPega(S,l,ini,fim){S.corre=l;S.pega=null;S.pausa=ini+.6;
    l.forEach(function(O,i){entra(S,O,function*(){yield esperaA(O,ini+i*.12);bal(O,'emocao',.9);if(!S.pega)S.pega=l[l.length>2?1:0];yield esperaA(O,.4);
      while(S.t<fim){if(S.corre.filter(function(q){return q.cena===S;}).length<2)break;
        if(S.pega.cena!==S)S.pega=O;
        if(S.t<S.pausa){yield S.pega===O?esperaA(O,.25):fogeA(O,S,ritmo(O).v*1.45);continue;}
        if(S.pega===O){yield pegaUm(O,S);}else yield fogeA(O,S,ritmo(O).v*1.45);}
      yield* contente(O,3);anima1(O,-4,0,25);});});}
  function pegaUm(O,S){var t=2.2,A=S.corre.filter(function(q){return q!==O&&q.cena===S&&q!==S.fugiu;}).sort(function(a,b){return Math.hypot(a.x-O.x,a.y-O.y)-Math.hypot(b.x-O.x,b.y-O.y);})[0]||S.fugiu;
    return function(dt){t-=dt;if(!A||A.cena!==S||t<0){S.fugiu=null;return true;}var d=(O.r+A.r)+7;if(irAte(O,A.x,A.y,d,ritmo(O).v*1.75,dt)!==1)return false;
      efeitoA('poeira',(O.x+A.x)/2,(O.y+A.y)/2-12,{dur:.35});olhaA(O,A);olhaA(A,O);bal(A,'emocao',1);bal(O,'alegria',1.2);S.pega=A;S.fugiu=O;S.pausa=S.t+1.1;paraA(O);return true;};}
  /* lagos de gelo da Neve: centro e raio, medidos no próprio mapa */
  function pocaA(W){if(!agua.length)return null;if(C.poca===undefined){var l=agua.slice(),g=[];while(l.length){var q=[l.shift()],b=[1e9,1e9,0,0];while(q.length){var c=q.pop();b=[Math.min(b[0],c[0]),Math.min(b[1],c[1]),Math.max(b[2],c[0]),Math.max(b[3],c[1])];for(var i=l.length-1;i>=0;i--)if(Math.abs(l[i][0]-c[0])+Math.abs(l[i][1]-c[1])===1)q.push(l.splice(i,1)[0]);}g.push({x:(b[0]+b[2]+1)*T/2,y:(b[1]+b[3]+1)*T/2,rx:(b[2]-b[0]+1)*T/2,ry:(b[3]-b[1]+1)*T/2});}C.poca=g.filter(function(p){return p.rx>20&&p.ry>20;});}
    var m=null;C.poca.forEach(function(p){var d=Math.max(0,Math.hypot(W.x-p.x,W.y-p.y)-Math.max(p.rx,p.ry));if(!m||d<m.d)m={x:p.x,y:p.y,rx:Math.min(p.rx,34),ry:Math.min(p.ry,26),Rx:p.rx,Ry:p.ry,d:d};});return m;}
  function beiraA(O,P){var m=null,md=1e9;for(var k=0;k<24;k++){var a=k*Math.PI/12;for(var g=1;g<1.9;g+=.06){var x=P.x+Math.cos(a)*(P.Rx*g+4),y=P.y+Math.sin(a)*(P.Ry*g+6);if(pode(O,x,y)&&!coberto(x,y)){var d=Math.hypot(x-O.x,y-O.y)+(g-1)*60;if(d<md){md=d;m=[x,y];}break;}}}return m;}
  function fonteA(W,S,P){var soma=0,l=pertoA(W.x,W.y,460,soltoA).slice(0,6).sort(function(a,b){return areaA(a)-areaA(b);}).filter(function(O,i){var w=(O.m.lw||20)*(O.m.k||1)*.7;if(i&&soma+w>2*P.rx+16)return false;soma+=w;return i<3;});S.agua=1;S.dia=1;
    /* a fonte fica do lado do lago em que vocês estão */
    var a0=Math.atan2(W.y-P.y,W.x-P.x),fx=P.x+Math.cos(a0)*Math.max(0,P.Rx-P.rx-6),fy=P.y+Math.sin(a0)*Math.max(0,P.Ry-P.ry-4),vagas=l.length<2?[[0,3]]:l.length<3?[[P.rx*.45,3],[-P.rx*.45,-2]]:[[0,5],[-20,-3],[19,-5]];
    entra(S,W,function*(){olhaA(W,{x:fx,y:fy});for(var k=0;k<2;k++){var h=altoA(W)*.8;efeitoA('jato',W.x,W.y-h,{dur:.75,k:1.05});for(var i=0;i<3;i++){var x=fx+(i-1)*17,y=fy+(i%2?7:-4);jogaA('brasa-voa',W.x,W.y-h,x,y,.7,34,{em:.35+i*.22,k:.8});efeitoA('respingo',x,y-3,{em:1.05+i*.22,dur:.5});}yield animaA(W,W.m.ba,1);yield esperaA(W,.5);}S.quente=1;bal(W,'nota');yield pulaA(W,2,5);});
    S.dir=(function*(){yield quandoA(null,function(){return S.quente;},5);for(var i=0;i<(LEVE?3:6);i++)(function(i){efeitoA('poeira',fx,fy,{volta:1,v:.25,S:S,z:9030,pos:function(t){var q=(t*.32+i/6)%1;return [fx-32+i*13+Math.sin(t+i)*3,fy-2-q*32,.8,.7*(1-q)*Math.min(1,t)*(S.t>59?0:1)];}});})(i);})();
    l.forEach(function(O,i){entra(S,O,function*(){yield esperaA(O,.6+i*.3,W);bal(O,'emocao',1);var b=beiraA(O,{x:fx,y:fy,Rx:P.Rx,Ry:P.Ry})||beiraA(O,P);yield quandoA(O,function(){return S.quente;},6);if(!b)return;
        yield vaiA(O,b[0],b[1],{v:ritmo(O).v*1.1,s:14,d:4});if(!O.chegouA)return;var fora=[O.x,O.y],q=vagas[i],x=fx+q[0],y=fy+q[1];olhaA(O,{x:x,y:y});
        if(i===0){yield esperaA(O,.4);var px=O.x+(x-O.x)*.3,py=O.y+(y-O.y)*.3,vx=O.x-(x-O.x)*.12,vy=O.y-(y-O.y)*.12;yield passinhoA(O,px,py);bal(O,'emocao',1.3);efeitoA('respingo',px,py,{dur:.4,k:.8});yield saltoA(O,pode(O,vx,vy)?vx:fora[0],pode(O,vx,vy)?vy:fora[1],16,.4);olhaA(O,{x:x,y:y});yield esperaA(O,1.6);}
        yield saltoA(O,x,y,16,.5);pingo(O.x,O.y);O.atRaso=1;O.d=0;folha(O);bal(O,'nota',2);
        while(S.t<57+i*.5){yield esperaA(O,3+Math.random()*3);if(Math.random()<.5)bal(O,sorteia(['nota','alegria']),1.6);O.d=sorteia([0,1,7]);folha(O);}
        O.atRaso=0;yield saltoA(O,fora[0],fora[1],16,.5);anima1(O,20,40,10);yield* contente(O,2);});});}
  function passinhoA(W,x,y){var x0=W.x,y0=W.y,t=0;return function(dt){if(!t){W.st='anda';W.d=dirDe(x-x0,y-y0);folha(W);}t+=dt||.001;var p=Math.min(1,t/.5);W.x=x0+(x-x0)*p;W.y=y0+(y-y0)*p;if(p<1)return false;paraA(W);return true;};}
  /* fila atrás do treinador e do companheiro, no rastro dos dois */
  function filaA(W,S){var l=pertoA(W.x,W.y,520,soltoA).slice(0,3),R=[[EU.x,EU.y]],g=espacoEu(W)+W.r;S.comp=W;S.vivos=1;
    S.passo=function(){var q=R[R.length-1];if(Math.hypot(q[0]-EU.x,q[1]-EU.y)>=4){R.push([EU.x,EU.y]);if(R.length>140)R.shift();}};
    /* rastro inicial: uma linha livre atrás do companheiro, para a fila aparecer mesmo com o treinador parado */
    (function(){var tot=g+12+l.reduce(function(a,O){return a+2*O.r+8;},0),a0=Math.atan2(W.y-EU.y,W.x-EU.x),B=l.concat([W]).sort(function(a,b){return b.r-a.r;})[0];[0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6,2.2,-2.2,2.8,-2.8].some(function(k){var a=a0+k,q=[];for(var d=tot;d>0;d-=8){var x=EU.x+Math.cos(a)*d,y=EU.y+Math.sin(a)*d;if(d>20&&(!pode(B,x,y)||coberto(x,y)))return false;q.push([x,y]);}R=q.concat(R);return true;});})();
    entra(S,W,function*(){olhaA(W,EU);efeitoA('segue',W.x,W.y-altoA(W)-4,{dur:1.05,k:1.2});yield pulaA(W,3,5);bal(W,'nota');});
    l.forEach(function(O,i){g+=O.r+8;var dist=g;g+=O.r;entra(S,O,function*(){yield esperaA(O,.5+i*.2,W);bal(O,'emocao',1);yield esperaA(O,.6);var parou=0,oc=6+Math.random()*6,preso=0;
        yield function(dt){if(EU.nav||EU.pulo){paraA(O);return false;}var L=0,k=R.length-1,x=EU.x,y=EU.y;for(;k>=0;k--){var d=Math.hypot(R[k][0]-x,R[k][1]-y);if(L+d>=dist){var a=(dist-L)/d;x+=(R[k][0]-x)*a;y+=(R[k][1]-y)*a;L=dist;break;}L+=d;x=R[k][0];y=R[k][1];}
          var de=Math.hypot(x-O.x,y-O.y),eu=Math.hypot(EU.x-O.x,EU.y-O.y);
          if(L<dist&&eu<dist+14||de<(O.st==='anda'?3:10)){parou+=dt;if(parou>.12)paraA(O);if(parou>.5&&parou-dt<=.5)olhaA(O,EU);oc-=dt;if(oc<=0&&O.st==='para'){oc=9+Math.random()*9;bal(O,sorteia(['nota','alegria']),1.5);}return false;}
          parou=0;var v=Math.min(135,54+Math.max(0,de-8)*2);
          if(de<70&&L>=dist&&(pode(O,x,y)||de<26)){O.cam=null;anda1(O,x,y,v,dt);preso=0;}else{var r=irAte(O,L>=dist?x:EU.x,L>=dist?y:EU.y,L>=dist?6:dist,v,dt);if(r<0){preso+=dt;paraA(O);if(preso>2.5)return true;}else preso=0;}
          return false;};});});}
  /* fogueira do Vulcão, acesa onde vocês estão */
  function fogueiraA(W,S){var F={r:16,h:30,m:W.m},p=null,b=1e9;for(var g=50;g<=106;g+=8)for(var k=0;k<16;k++){var a=k*Math.PI/8,x=EU.x+Math.cos(a)*g,y=EU.y+Math.sin(a)*g*.8,d=Math.hypot(x-W.x,y-W.y);if(d<W.r+34||g+Math.abs(d-44)>=b||!pode(F,x,y)||coberto(x,y)||tapaTrilha(x,y)||naArena(x,y)||perto({r:14,m:{pe:''},x:x,y:y},x,y))continue;b=g+Math.abs(d-44);p=[x,y];}
    if(!p){avisoJogo('Não tem espaço para a fogueira aqui',1);S.max=0;return;}var lz=null,q=[[-34,4],[34,6],[-20,27],[22,28]];
    entra(S,W,function*(){olhaA(W,{x:p[0],y:p[1]});for(var i=0;i<3;i++)jogaA('brasa',W.x,W.y-altoA(W)*.5,p[0],p[1]-12,.45,8,{em:.2+i*.14,k:1.5});efeitoA('fogo-bate',p[0],p[1]-6,{em:.7,dur:.7});yield animaA(W,W.m.ba,1);yield quandoA(W,function(){return S.t>1;},2);
      efeitoA('fogueira',p[0],p[1],{volta:1,S:S,z:'y',pos:function(t){return [p[0],p[1],.62*Math.min(1,.4+t*.8)*(1-Math.max(0,S.t-S.max+1.5)/2)];}});lz=luzA(S,p[0],p[1]-14,92,'luz at-luz');S.fogo=1;bal(W,'nota');yield pulaA(W,2,5);});
    S.passo=function(){if(lz)lz.style.opacity=(.75+.12*Math.sin(S.t*7)).toFixed(2);};
    pertoA(p[0],p[1],460,soltoA).slice(0,4).forEach(function(O,i){entra(S,O,function*(){yield quandoA(O,function(){return S.fogo;},4);yield esperaA(O,.6+i*.9,{x:p[0],y:p[1]});bal(O,'nota',1);var c=cantoA(O,p[0]+q[i][0]*(1+O.r/60),p[1]+q[i][1],26);if(!c)return;yield vaiA(O,c[0],c[1],{s:16,d:4});if(!O.chegouA)return;olhaA(O,{x:p[0],y:p[1]});yield esperaA(O,2+Math.random()*3);bal(O,'alegria',1.4);yield esperaA(O,2);yield dormeA(O,230);anima1(O,30,30,15);});});}
  /* a estrela: passa por um amigo errado, depois acha o certo */
  function estrelaA(W,S,id){var E_={x:W.x,y:W.y-altoA(W)-6},m=D.mons.find(function(q){return q.id===id;}),nome=(m?m.nm||m.r:'').split(' · ')[0];if(!m){S.max=0;return;}
    function noMapaA(){return ws.find(function(O){return O.m.id===id&&!O.fora&&!O.partiuV3&&O.el.style.visibility!=='hidden';});}
    function voo(f,s,alto){var x0,y0,t=0;return function(dt){if(!t){x0=E_.x;y0=E_.y;}t+=dt||.001;var p=Math.min(1,t/s),q=f();E_.x=x0+(q[0]-x0)*p;E_.y=y0+(q[1]-y0)*p-(alto||22)*4*p*(1-p);return p>=1;};}
    function topo(O){return function(){return [O.x,O.y-altoA(O)-(O.alt||0)-9];};}
    entra(S,W,function*(){yield animaA(W,W.m.ba,1);yield esperaA(W,.5);});
    S.dir=(function*(){yield esperaA(null,.35);efeitoA('estrela',E_.x,E_.y,{volta:1,S:S,k:1.15,pos:function(){return [E_.x,E_.y];}});for(var i=1;i<3;i++)(function(i){var h=[];efeitoA('estrela',E_.x,E_.y,{volta:1,S:S,k:.7-i*.15,al:.55-i*.12,pos:function(){h.push([E_.x,E_.y]);if(h.length>i*3+1)h.shift();return h[0];}});})(i);balaoEu('duvida');
      var A=noMapaA(),er=pertoA(W.x,W.y,420,function(O){return O!==A&&soltoA(O);})[0]||pertoA(W.x,W.y,300,function(O){return O!==A&&dormindoA(O);})[0];
      if(er){yield voo(topo(er),.8);bal(er,er.st==='dorme'||er.dormindo?'dorme':'duvida',1.5);if(soltoA(er))entra(S,er,function*(){yield esperaA(er,1.5,EU);});var tt=0;yield function(dt){tt+=dt;var q=topo(er)();E_.x=q[0];E_.y=q[1]-Math.abs(Math.sin(tt*5))*4;return tt>1.5;};}
      A=noMapaA();
      if(A){yield voo(topo(A),Math.min(1.6,.6+Math.hypot(A.x-E_.x,A.y-E_.y)/400));var acordado=soltoA(A)||A.voa&&A.alt>0&&opcoes(A).length;
        if(acordado){bal(A,'emocao',1);balaoEu('emocao');largaTudo(A);A.vem={f:'ouve',t:.7};}else{avisoJogo(nome+(A.dormindo||A.emCasa||A.st==='dorme'?' está dormindo aqui':' está aqui, ocupado agora'),1);if(A.st==='dorme'||A.dormindo)bal(A,'dorme',2);}
        var t2=0;yield function(dt){t2+=dt;if(ws.indexOf(A)<0)return true;var q=topo(A)();E_.x=q[0];E_.y=q[1]-Math.abs(Math.sin(t2*5))*4;return t2>(acordado?(A.vem&&A.vem.f!=='espera'?14:4):6);};}
      else{var r=V3.state(m),onde=r?r.area:m.a,rt=null,seen={},Q=[[ATUAL,null]];seen[ATUAL]=1;while(Q.length&&!rt){var c=Q.shift();(worldGraph[c[0]]||[]).forEach(function(n){if(seen[n]||rt)return;seen[n]=1;var pr=c[1]||n;if(n===onde)rt=pr;else Q.push([n,pr]);});}
        var sd=null;Object.keys(C.saidas||{}).forEach(function(k){if(C.saidas[k][0]===rt)sd=C.saidas[k];});if(sd)yield voo(function(){return [sd[1],sd[2]-14];},1.3);avisoJogo(nome+' está '+(noiteA()?'dormindo ':'')+emLugar(onde),1);yield esperaA(null,.8);}
      S.max=S.t;})();}
  function emLugar(a){var n=NOMES[a]||a;return (/^(floresta|neve|usina|montanha)$/.test(a)?'na ':'no ')+n;}
  function teleporteA(W,S,k){var x=(W.x+EU.x)/2,y=(W.y+EU.y)/2-14;EU.rota=[];TECLA={};
    entra(S,W,function*(){yield esperaA(W,9);});S.dir=(function*(){efeitoA('anel',x,y,{dur:.42});efeitoA('anel',x,y,{dur:.42,em:.35});yield esperaA(null,.5);[W,EU].forEach(function(O){efeitoA('coluna',O.x,O.y,{dur:.55,k:.9});});yield esperaA(null,.38);
      setTimeout(function(){if(S.ser!==sceneSerial||!D.cenas[k])return;abre(k);var S2=CENA=novaCena('teleport-chega',9);if(!EU)return;chegaA();[EU,COMP].forEach(function(O){if(O)efeitoA('coluna',O.x,O.y,{dur:.55,k:.9});});efeitoA('anel',EU.x,EU.y-14,{dur:.6,em:.3,k:1.1});
        if(noiteA())return;pertoA(EU.x,EU.y,460,soltoA).slice(0,2).forEach(function(O,i){entra(S2,O,function*(){yield esperaA(O,.5+i*.3,EU);bal(O,'emocao',1);yield esperaA(O,.5);yield vaiA(O,EU.x,EU.y,{d:espacoEu(O)+16+i*10,s:5,v:ritmo(O).v*1.2});olhaA(O,EU);yield* contente(O,3);});});},0);})();}
  function chegaA(){var W=COMP;if(!W||EU.nav)return;var A=noiteA()?null:pertoA(EU.x,EU.y,460,soltoA)[0],w=W.r+EU.r+8,ga=A?Math.min(1,(80+A.r)/(Math.hypot(EU.x-A.x,EU.y-A.y)||1)):0,dx=D.w/2-EU.x,dy=D.h/2-EU.y,g=Math.min(1,70/(Math.hypot(dx,dy)||1)),c=clareiraA([W,EU],A?A.x+(EU.x-A.x)*ga:EU.x+dx*g,A?A.y+(EU.y-A.y)*ga:EU.y+dy*g,w,8);if(!c)return;EU.x=c[0]+w/2;EU.y=c[1];W.x=c[0]-w/2;W.y=c[1];W.rota=EU.rota=[];W.d=EU.d=0;gradeProxima=null;folha(W);desenhaEu();centraEu();}
  function cavaA(W,S){CAVOU=sceneSerial;var l=pertoA(W.x,W.y,280,soltoA),O=l[0],d=O.x>=W.x?1:-1,hx=W.x+d*(W.r+20),hy=W.y+3,b=null,dono='chao',bx=hx,by=hy;
    entra(S,W,function*(){W.d=d>0?2:6;folha(W);efeitoA('cava',hx,hy,{dur:1.1,k:1.15,em:.2});yield animaA(W,W.m.ba,2);S.furo=1;yield esperaA(W,.4,O);bal(W,'nota');yield pulaA(W,2,5);});
    entra(S,O,function*(){yield esperaA(O,.3,W);bal(O,'curioso',1);yield quandoA(O,function(){return S.furo;},5);var c=cantoA(O,hx+d*44,hy+4,40)||[O.x,O.y],t=0;b=pecaA(S,'bolinha');yield function(dt){t+=dt;var p=Math.min(1,t/.6);bx=hx+(c[0]-hx)*p;by=hy+(c[1]-hy)*p;poeE(b,bx-8,by-12-44*4*p*(1-p),p<1?9000:by);return p>=1;};
      yield vaiA(O,c[0],c[1],{d:O.r+6,v:ritmo(O).v*1.25,s:6});if(!O.chegouA)return;bal(O,'alegria',1.2);S.passo=function(){poeE(b,O.x-8,O.y-altoA(O)-O.alt-10,O.y+1);};yield pulaA(O,3,7);yield vaiA(O,EU.x,EU.y,{d:espacoEu(O)+4,s:6});var perto1=distEu(O)<espacoEu(O)+40;b.remove();
      setTimeout(function(){if(S.ser===sceneSerial&&perto1&&!JOGO&&!TOR&&EU&&!EU.nav&&ws.indexOf(O)>=0&&!O.cena&&!O.luta){brincar(O);if(JOGO)diz(apelido(O)+' quer brincar! Toque onde quer jogar');}},0);});}
  function exibeA(W,S,O){var p=frenteA(W,O,64+W.r+O.r-14);S.vez=0;
    function* mostra(A,B,k){A.d=B.x>=A.x?2:6;folha(A);bal(A,'batalha',1.2);efeitoA('musculo',A.x+6,A.y-altoA(A)*.75,{dur:.65,k:k});efeitoA('musculo',A.x+14,A.y-altoA(A)*.45,{dur:.65,k:k,em:.1});poseA(A,A.m.ba);yield pulaB(A,.7,7);paraA(A);S.vez++;}
    entra(S,W,function*(){yield esperaA(W,.2,O);yield* mostra(W,O,.9);yield quandoA(W,function(){return S.vez>1&&S.vez%2===0;},12);yield* mostra(W,O,1.15);yield quandoA(W,function(){return S.vez>3;},6);yield* contente(W,2);});
    entra(S,O,function*(){yield esperaA(O,.8,W);bal(O,'emocao',.9);if(p)yield vaiA(O,p[0],p[1],{s:7,v:ritmo(O).v*1.15});yield quandoA(O,function(){return S.vez>0;},6);yield* mostra(O,W,1);yield quandoA(O,function(){return S.vez>2;},6);yield* mostra(O,W,1.3);yield esperaA(O,.4);setTimeout(function(){if(S.ser===sceneSerial&&ws.indexOf(O)>=0&&livreP(Object.assign({},O,{cd:0}))&&!TOR)treino(O);},0);});
    var c=menoresA(pertoA(W.x,W.y,260,function(q){return q!==O&&soltoA(q);}))[0];if(c)entra(S,c,function*(){yield esperaA(c,.9,W);bal(c,'curioso',1.6);while(S.vez<4&&S.t<12)yield esperaA(c,.8,S.vez%2?O:W);yield* contente(c,2);});}
  function pulaB(W,s,h){var t=0;return function(dt){t+=dt;W.alt=t<s?Math.sin(t/s*Math.PI)*h:0;return t>=s;};}
  function camasA(W,S){var l=pertoA(W.x,W.y,320,cansadoA).slice(0,3),usados=[],q=[[-10,-2],[0,-4],[10,-2],[-6,2],[6,2],[0,3]];
    entra(S,W,function*(){olhaA(W,l[0]);yield animaA(W,W.m.ba,1);bal(W,'nota');yield pulaA(W,2,5);});
    l.forEach(function(O,i){var c=null;for(var k=0;k<14&&!c;k++){var a=k*2.4,g=46+k*5,p=cantoA(O,W.x+Math.cos(a)*g,W.y+Math.sin(a)*g*.7+6,20);if(p&&usados.every(function(o){return Math.hypot(o[0]-p[0],(o[1]-p[1])*1.5)>38;})&&Math.hypot(p[0]-EU.x,p[1]-EU.y)>26)c=p;}if(!c)return;usados.push(c);var kk=Math.max(1,Math.min(2,(O.r*2+10)/28)),em=.45+i*.35;
      jogaA('algodao',W.x,W.y-altoA(W)*.5,c[0],c[1]-6,.5,20,{em:em,k:.5});q.forEach(function(o,n){efeitoA('tufo',c[0],c[1],{volta:1,S:S,em:em+.45,z:Math.round(c[1])-9+n,pos:function(t){var a=Math.min(1,t/.35),f=S.t>58.5?Math.max(0,(60-S.t)/1.5):1;return [c[0]+o[0]*a*kk,c[1]+o[1]+2,1.3*a*kk,f];}});});
      entra(S,O,function*(){bal(O,'cansado',1.2);yield esperaA(O,em+.8,W);yield vaiA(O,c[0],c[1],{s:9,v:ritmo(O).v*1.1});if(!O.chegouA)return;bal(O,'nota',1.6);yield pulaA(O,3,15,.5);O.alt=0;var t=0;O.gcama=1;yield function(dt){t+=dt;O.alt=4;return t>.2;};bal(O,'dorme',2.4);O.cur=null;O.st=O.m.z?'dorme':'para';folha(O);t=0;var r=V3.state(O.m);yield function(dt){O.alt=4;if(r)r.energy=Math.min(100,r.energy+dt*1.6);return S.t>57;};O.alt=0;anima1(O,5,20);yield* contente(O,2);},O.st==='dorme');});}
  /* quem ganhou um sonho bom à noite acorda contente de manhã */
  function sonhosA(){if(noiteA())return;for(var id in SONHO){var W=ws.find(function(o){return o.m.id===id;});if(W&&livreP(W)&&W.st==='para'){delete SONHO[id];anima1(W,10,20,10);fila(W,reacao(W,'nota',0),8);}}}
  /* ==== os 10 eventos ==== */
  var EV_CENA={
    /* Bubble: um sobe dentro da bolha, o outro pula e estoura */
    bubble:{pode:function(){return abertoA()&&trioA(function(O){return doTipo(O,'water')&&O.m.ba;},2,280);},faz:function(S,d){var A=d[0],B=d[1],K=d[2],lado=1;
      entra(S,A,function*(){yield esperaA(A,.6,B);yield animaA(A,A.m.ba,1);jogaA('bolha',A.x,A.y-altoA(A)*.5,B.x,B.y-12,.5,12);yield esperaA(A,.45,B);S.sobe=1;yield quandoA(A,function(){return S.estoura;},14);yield* contente(A,2);});
      entra(S,B,function*(){yield quandoA(B,function(){return S.sobe;},9);var sb=sombraA(S,B),t=0;bal(B,'emocao',1.3);if(B.m.hu)poseA(B,B.m.hu);var F=efeitoA('bolhao',B.x,B.y,{volta:1,S:S,k:Math.max(.8,Math.min(1.5,altoA(B)/26)),al:.5,pos:function(){return [B.x,B.y-altoA(B)*.5-B.alt];}});
        yield function(dt){t+=dt;if(t>.6&&B.st==='fila')paraA(B);B.alt=Math.min(34,t*26)+(t>1.4?Math.sin(t*3)*3:0);return S.estoura||t>12;};tiraA(F);efeitoA('respingo',B.x,B.y-altoA(B)*.5-B.alt,{dur:.6,k:1.7});t=B.alt;yield function(dt){t-=dt*110;B.alt=Math.max(0,t);return t<=0;};sb.remove();yield* contente(B,3);anima1(B,0,5,15);});
      entra(S,K,function*(){yield quandoA(K,function(){return S.sobe;},9);yield esperaA(K,.7,B);bal(K,'curioso',1);lado=K.x>B.x?1:-1;var c=cantoA(K,B.x+lado*22,B.y+7,24);if(c)yield vaiA(K,c[0],c[1],{s:6,d:4});olhaA(K,B);yield esperaA(K,.4);yield pulaA(K,1,22,.55);yield esperaA(K,.35);yield pulaB2(K,34,.6,function(){S.estoura=1;});S.estoura=1;yield* contente(K,3);anima1(K,0,5,15);});}},
    /* Uproar: faz barulho, acorda quem cochila, e quem acordou corre atrás dele */
    uproar:{pode:function(){var h=hora();if(h<9||h>18)return null;var l=ws.filter(function(O){return soltoA(O)&&temMarca(O,1)&&O.m.ba;}),r=null;l.some(function(A){var B=pertoA(A.x,A.y,240,cochilaA)[0];if(B)r=[A,B];return !!B;});return r;},faz:function(S,d){var A=d[0],B=d[1];S.corre=[A,B];S.pega=B;S.pausa=0;
      entra(S,A,function*(){for(var i=0;i<2;i++){bal(A,'musica',1.2);efeitoA('grito',A.x,A.y-altoA(A)*.5,{dur:.8,k:1.05});yield animaA(A,A.m.ba,1);yield pulaA(A,1,5);}S.acorda=1;yield quandoA(A,function(){return S.vai;},4);bal(A,'suor',2);while(S.t<14&&!S.pegou)yield fogeA(A,S,ritmo(A).v*1.4);paraA(A);yield esperaA(A,.7,B);yield* contente(A,2);});
      entra(S,B,function*(){yield quandoS(function(){return S.acorda;},6);bal(B,'emocao',1);yield pulaA(B,1,10);yield esperaA(B,.5,A);S.vai=1;bal(B,'raiva',2.4);var t=0;yield function(dt){t+=dt;if(t>9||A.cena!==S)return true;if(t>4&&t<8.6&&Math.random()<dt*.3)bal(B,'raiva',1.4);return irAte(B,A.x,A.y,A.r+B.r+6,ritmo(A).v*(t<5?1.25:1.7),dt)===1;};S.pegou=1;paraA(B);efeitoA('poeira',(A.x+B.x)/2,(A.y+B.y)/2-10,{dur:.35});yield esperaA(B,.7,A);yield* contente(B,2);},1);}},
    /* Petal Dance: os amigos dançam em roda */
    'petal-dance':{pode:function(){if(!abertoA()||molhadoA())return null;var d=trioA(function(O){return doTipo(O,'grass');},3,320,1);if(!d)return null;var c=clareiraA(d,d[0].x,d[0].y,50,27);return c&&{d:d,c:c};},faz:function(S,q){var d=q.d,c=q.c;S.pronto=0;
      entra(S,d[0],function*(W){yield vaiA(W,c[0],c[1],{s:9});W.d=0;folha(W);yield quandoA(W,function(){return S.pronto>2;},9);S.vai=S.t;for(var i=0;i<4;i++){bal(W,'musica',1.6);yield W.m.x.length?animaA(W,sorteia(W.m.x),2):pulaA(W,3,5);yield pulaA(W,3,5);}yield quandoA(W,function(){return S.acabou;},6);yield* contente(W,2);});
      d.slice(1).forEach(function(O,i){var a=i*2.094+.5;entra(S,O,function*(){yield esperaA(O,.4+i*.3,d[0]);bal(O,'nota',1);yield vaiA(O,c[0]+Math.cos(a)*48,c[1]+Math.sin(a)*25,{s:9,d:4});S.pronto++;yield quandoA(O,function(){return S.vai;},9);if(!S.vai)return;efeitoA('petala',O.x,O.y,{volta:1,v:.8,S:S,k:.62,al:.9,dur:9.5,pos:function(){return [O.x,O.y-2];}});
        var t=0;yield function(dt){t+=dt;var w=a+t*1.35,x=c[0]+Math.cos(w)*48,y=c[1]+Math.sin(w)*25,dd=dirDe(x-O.x,y-O.y);if(O.st!=='anda'){O.st='anda';O.vel=1.5;folha(O);}if(Math.hypot(x-O.x,y-O.y)>.2)O.d=dd;var p=Math.min(1,t*1.5);O.x+=(x-O.x)*p;O.y+=(y-O.y)*p;O.alt=Math.abs(Math.sin(t*6+i))*3;return t>=9.5;};O.alt=0;S.acabou=1;olhaA(O,d[0]);yield* contente(O,2);anima1(O,0,5,20);});});}},
    /* Worry Seed: um planta, o de Água rega; a flor fica um dia e atrai visita */
    'worry-seed':{pode:function(){if(!abertoA()||FLOR||ATUAL==='neve')return null;var A=null,B=null,p=null;ws.filter(function(O){return soltoA(O)&&doTipo(O,'grass')&&O.m.ba;}).some(function(O){B=pertoA(O.x,O.y,420,function(q){return q!==O&&soltoA(q)&&doTipo(q,'water');})[0];if(B)for(var k=0;k<12&&!p;k++){var s=k%2?1:-1,x=O.x+s*(40+k*3),y=O.y+8+(k>>1)*3;if(pode({r:13,h:20,m:O.m},x,y)&&!coberto(x,y)&&!tapaTrilha(x,y)&&!naArena(x,y))p=[x,y];}if(p)A=O;return !!p;});return A&&{A:A,B:B,p:p};},faz:function(S,q){var A=q.A,B=q.B,p=q.p;
      entra(S,A,function*(){yield esperaA(A,.6,{x:p[0],y:p[1]});jogaA('semente',A.x,A.y-altoA(A)*.5,p[0],p[1]-2,.4,18,{em:.35,k:1.4});yield animaA(A,A.m.ba,1);efeitoA('broto',p[0],p[1],{volta:1,v:.6,S:S,z:'y',k:1.1,dur:20,pos:function(){return S.flor?[p[0],p[1],1,0]:null;}});S.plantou=1;yield quandoA(A,function(){return S.flor;},20);yield* contente(A,3);});
      entra(S,B,function*(){yield quandoA(B,function(){return S.plantou;},6);olhaA(B,A);bal(B,'emocao',1);var l=B.x>p[0]?1:-1,c=cantoA(B,p[0]+l*(30+B.r),p[1]+3,30);if(!c)return;yield vaiA(B,c[0],c[1],{s:14,d:4});if(!B.chegouA)return;for(var i=0;i<3;i++){B.d=p[0]>B.x?2:6;folha(B);jogaA('bolha',B.x,B.y-altoA(B)*.5,p[0]+(i-1)*5,p[1]-6,.45,12,{em:.25,k:.55});efeitoA('respingo',p[0]+(i-1)*5,p[1]-5,{em:.7,dur:.35,k:.7});yield animaA(B,B.m.ba,1);}
        yield esperaA(B,.5);S.flor=1;plantaFlor(p[0],p[1]+3);efeitoA('flor-luz',p[0],p[1]-12,{dur:1.1,k:.8});yield* contente(B,3);});}},
    /* Gust: um redemoinho leva os pequenos para cima, um de cada vez */
    gust:{pode:function(){if(!abertoA()||molhadoA())return null;var d=trioA(function(O){return doTipo(O,'flying')&&O.m.ba;},2,300);if(!d)return null;var c=clareiraA(d,d[0].x+(d[1].x>d[0].x?56:-56),d[0].y,34,20);return c&&{d:d,c:c};},faz:function(S,q){var d=q.d,c=q.c;S.vez=0;
      entra(S,d[0],function*(W){yield esperaA(W,.5,{x:c[0],y:c[1]});yield animaA(W,W.m.ba,1);efeitoA('giro',c[0],c[1]+4,{volta:1,v:1.1,S:S,al:.95,z:Math.round(c[1])+1,pos:function(t){return [c[0],c[1]+4,Math.min(1,.3+t),S.vez>1?0:.95];}});S.on=1;yield quandoA(W,function(){return S.vez>1;},24);yield* contente(W,3);});
      d.slice(1).forEach(function(O,i){entra(S,O,function*(){yield quandoA(O,function(){return S.on;},7);olhaA(O,{x:c[0],y:c[1]});if(i){bal(O,'emocao',1.4);yield quandoA(O,function(){return S.vez>0;},14);}yield vaiA(O,c[0],c[1],{s:7,v:ritmo(O).v*1.2});if(!O.chegouA){S.vez++;return;}var sb=sombraA(S,O),t=0;bal(O,'emocao',1);
        yield function(dt){t+=dt;var p=Math.min(1,t/2.8);O.alt=p<.8?Math.sin(Math.min(1,p*1.25)*Math.PI/2)*48:48*(1-(p-.8)/.2);O.x=c[0]+Math.sin(t*9)*8;O.zg=40;var dd=[0,1,2,3,4,5,6,7][Math.floor(t*14)%8];if(dd!==O.d){O.d=dd;if(O.lin!==8){O.st='anda';}folha(O);}return p>=1;};O.zg=0;O.alt=0;O.x=c[0];O.d=0;sb.remove();S.vez++;var a=cantoA(O,c[0]+(i?-44:44),c[1]+16,30);if(a)yield vaiA(O,a[0],a[1],{s:4});yield* contente(O,3);anima1(O,0,5,15);});});}},
    /* Roost: dorme, e os amigos se encostam nele */
    roost:{max:75,pode:function(){var h=hora();if(h<18||h>=20.3)return null;return trioA(function(O){return doTipo(O,'flying')&&O.m.z;},1,340,1,3);},faz:function(S,d){var A=d[0],q=[[1,5],[-1,6],[.15,-9]];
      entra(S,A,function*(){efeitoA('pena',A.x,A.y-2,{dur:1.6,k:1.05});yield esperaA(A,1.2);S.deitou=1;yield dormeA(A,66);yield* contente(A,1);});
      d.slice(1,4).forEach(function(O,i){entra(S,O,function*(){yield quandoA(O,function(){return S.deitou;},5);yield esperaA(O,.8+i*1.1,A);bal(O,'nota',1);var w=(A.r+O.r)*1.25+3,x=A.x+q[i][0]*w,y=A.y+q[i][1],c=pode(O,x,y)?[x,y]:cantoA(O,x,y,22);if(!c)return;yield vaiA(O,c[0],c[1],{s:14});if(!O.chegouA)return;O.d=A.x>O.x?2:6;yield dormeA(O,54-i*2);anima1(O,20,20,15);});});}},
    /* Calm Mind: dois Psíquicos flutuam, o pequeno tenta igual e cai */
    'calm-mind':{pode:function(){var h=hora();if(h<5.5||h>=12)return null;var l=ws.filter(function(O){return soltoA(O)&&doTipo(O,'psychic');}),r=null;l.some(function(A){var B=pertoA(A.x,A.y,260,function(O){return O!==A&&soltoA(O)&&doTipo(O,'psychic');})[0],K=B&&menoresA(pertoA(A.x,A.y,280,function(O){return O!==A&&O!==B&&soltoA(O)&&!doTipo(O,'psychic');}))[0];if(K)r=[A,B,K];return !!r;});return r;},faz:function(S,d){var A=d[0],B=d[1],K=d[2];
      [A,B].forEach(function(O,i){entra(S,O,function*(){if(i){var c=cantoA(O,A.x+(O.x>A.x?42:-42),A.y+6,40);if(c)yield vaiA(O,c[0],c[1],{s:7});}yield esperaA(O,.4);O.d=0;folha(O);var sb=sombraA(S,O),t=0,n=.3;yield function(dt){t+=dt;if(t>n){n+=1.1;efeitoA('forca-bate',O.x,O.y-altoA(O)*.5-O.alt,{dur:.6,k:.9});}O.alt=Math.min(9,t*12)+(t>.8?Math.sin(t*2.4)*2:0);S.flu=1;return S.conseguiu&&S.t>S.conseguiu+3||t>22;};sb.remove();O.alt=0;yield* contente(O,2);});});
      entra(S,K,function*(){yield quandoA(K,function(){return S.flu;},9);var c=cantoA(K,A.x+(K.x>A.x?-1:1)*-46,A.y+20,50);if(c)yield vaiA(K,c[0],c[1],{s:8});olhaA(K,A);bal(K,'emocao',1);yield esperaA(K,1);for(var i=0;i<2;i++){K.d=0;folha(K);yield pulaB(K,.55,12+i*5);efeitoA('poeira',K.x,K.y-2,{dur:.4,k:.65});if(K.m.hu){poseA(K,K.m.hu);yield quandoB(K,.3);paraA(K);}bal(K,'suor',1);yield esperaA(K,1.1,A);}
        var sb=sombraA(S,K),t=0;efeitoA('forca-bate',K.x,K.y-12,{dur:.6,k:.9});bal(K,'nota',2);S.conseguiu=S.t;yield function(dt){t+=dt;K.alt=Math.min(10,t*9)*(t>3?Math.max(0,1-(t-3)*2):1);return t>3.6;};K.alt=0;sb.remove();yield* contente(K,3);anima1(K,0,5,15);});}},
    /* Lucky Chant: um acha dois doces e divide com o amigo. Uma vez por dia */
    'lucky-chant':{pode:function(){if(evGuarda().sorte===diaA())return null;return trioA(function(O){return temMarca(O,2);},2,300,1);},faz:function(S,d){var A=d[0],B=d[1],K=d[2],g=[null,null],G=evGuarda();G.sorte=diaA();evSalva(G);
      function goma(t){var i=Math.max(0,TT_GOMA.indexOf(t));return pecaA(S,'at-goma','background-position:'+(-16*i)+'px 0');}
      function sobre(O,e,dx){poeE(e,O.x-8+dx,O.y-altoA(O)-O.alt-15,O.y+2);}
      entra(S,A,function*(){yield esperaA(A,.5,B);bal(A,'musica',1.8);yield pulaA(A,3,5);efeitoA('sorte',B.x,B.y-altoA(B)*.45,{dur:1.5,k:1.1});S.sorte=1;yield esperaA(A,2);yield* contente(A,3);});
      entra(S,B,function*(){yield quandoA(B,function(){return S.sorte;},6);yield esperaA(B,1.2);g[0]=goma(tiposT(B.m)[0]||'normal');g[1]=goma(tiposT(K.m)[0]||'fairy');var t=0,x=[B.x+16,B.x-16],y=B.y;yield function(dt){t+=dt;var p=Math.min(1,t/.45);[0,1].forEach(function(i){poeE(g[i],x[i]-8,y-14-60*(1-p*p),9000);});return p>=1;};bal(B,'emocao',1.2);yield esperaA(B,1);S.passo=function(){if(!S.deu)sobre(B,g[1],7);if(!S.comeu)sobre(B,g[0],S.deu?0:-7);if(S.deu===2&&!S.comeu2)sobre(K,g[1],0);};yield pulaA(B,2,6);
        yield vaiA(B,K.x,K.y,{d:B.r+K.r+12,s:9});olhaA(B,K);yield esperaA(B,.4);t=0;S.deu=1;var b0=[B.x,B.y-altoA(B)-8];yield function(dt){t+=dt;var p=Math.min(1,t/.45);poeE(g[1],b0[0]+(K.x-b0[0])*p-8,b0[1]+(K.y-altoA(K)-8-b0[1])*p-10*4*p*(1-p)-7,9000);return p>=1;};S.deu=2;yield esperaA(B,.7,K);if(B.m.x.length)yield animaA(B,B.m.x[0],1);S.comeu=1;g[0].remove();yield* contente(B,3);anima1(B,10,10,20);});
      entra(S,K,function*(){yield quandoA(K,function(){return S.deu===2;},18);if(S.deu!==2)return;bal(K,'alegria',1.4);yield pulaA(K,2,6);yield esperaA(K,.6);if(K.m.x.length)yield animaA(K,K.m.x[0],1);S.comeu2=1;g[1].remove();yield* contente(K,3);anima1(K,10,10,20);});}},
    /* Howl: um uiva, os outros lobos e cães respondem */
    howl:{pode:function(){var h=hora();if(h<18||h>=20.4)return null;var l=ws.filter(function(O){return soltoA(O)&&temMarca(O,4);});return l.length>1?l.slice(0,5):null;},faz:function(S,l){l.forEach(function(O,i){entra(S,O,function*(){yield esperaA(O,.6+i*.55);for(var k=0;k<3;k++){O.d=O.x<l[0].x?1:7;folha(O);efeitoA('uivo',O.x,O.y-altoA(O)-2,{dur:1,k:.85});if(!k)grito(O,0,1);yield animaA(O,O.m.x[0]||O.m.i,1);yield pulaA(O,1,2,.8);yield esperaA(O,.9+Math.random()*.4);}yield* contente(O,1);anima1(O,0,5,20);});});}},
    /* Dragon Dance: os dragões do Vale giram juntos */
    'dragon-dance':{pode:function(){if(ATUAL!=='vale')return null;var l=ws.filter(function(O){return soltoA(O)&&doTipo(O,'dragon');});if(l.length<2)return null;var A=sorteia(l),d=[A].concat(l.filter(function(O){return O!==A&&Math.hypot(O.x-A.x,O.y-A.y)<360;}).sort(function(a,b){return Math.hypot(a.x-A.x,a.y-A.y)-Math.hypot(b.x-A.x,b.y-A.y);}).slice(0,3));if(d.length<2)return null;
        var w=Math.max.apply(null,d.map(largoA)),rx=Math.max(30,Math.min(62,w*.5+14)),c=clareiraA(d,A.x,A.y,rx,rx*.55);return c&&{l:d,c:c,rx:rx};},faz:function(S,q){var l=q.l,c=q.c;S.pronto=0;l.forEach(function(O,i){var a=Math.PI+i*6.283/l.length;entra(S,O,function*(){yield esperaA(O,.4+i*.35,l[0]);if(i)bal(O,'emocao',.9);yield vaiA(O,c[0]+Math.cos(a)*q.rx,c[1]+Math.sin(a)*q.rx*.55,{s:10,d:4,v:ritmo(O).v*1.15});S.pronto++;O.d=dirDe(c[0]-O.x,c[1]-O.y);folha(O);yield quandoA(O,function(){return S.pronto>=l.length;},9);yield esperaA(O,.3+i*.15);efeitoA('aneis',O.x,O.y,{volta:1,v:.7,S:S,k:Math.max(.85,Math.min(1.5,altoA(O)/30)),dur:7,pos:function(){return [O.x,O.y-altoA(O)*.5-O.alt];}});
        var t=0;yield function(dt){t+=dt;O.alt=Math.abs(Math.sin(t*4.4))*7;var dd=Math.floor(t*5+i)%8;if(dd!==O.d||O.st!=='anda'){O.d=dd;O.st='anda';O.vel=.6;folha(O);}return t>=7;};O.alt=0;O.d=0;yield* contente(O,2);anima1(O,0,5,20);});});}}
  };
  function quandoS(f,max){var t=max;return function(dt){t-=dt;return t<=0||f();};}
  function pulaB2(W,h,s,topo){var t=0,f=0;return function(dt){t+=dt;W.alt=t<s?Math.sin(t/s*Math.PI)*h:0;if(!f&&t>=s*.45){f=1;topo();}return t>=s;};}
  /* um protagonista e n amigos por perto; menores: os pequenos. qualquer: serve qualquer tamanho */
  function trioA(f,n,raio,qualquer,max){var l=ws.filter(function(O){return soltoA(O)&&f(O);}),r=null;l.sort(function(){return Math.random()-.5;}).some(function(A){var q=pertoA(A.x,A.y,raio,function(O){return O!==A&&soltoA(O);});if(!qualquer)q=menoresA(q);if(q.length>=n)r=[A].concat(q.slice(0,max||n));return !!r;});return r;}
  function diaA(){var d=new Date();return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();}
  function evChave(){return 'pokeranch-eventos-v1:'+(V3scope||'');}
  function evGuarda(){var v=null;try{v=JSON.parse(localStorage.getItem(evChave())||'null');}catch(e){}return v&&typeof v==='object'?v:{};}
  function evSalva(v){try{localStorage.setItem(evChave(),JSON.stringify(v));}catch(e){}}
  function plantaFlor(x,y){var G=evGuarda();G.flor=G.flor||{};G.flor[ATUAL]=[Math.round(x),Math.round(y),1+Math.floor(Math.random()*3),Date.now()+864e5];evSalva(G);poeFlor(1);}
  function poeFlor(nova){FLOR=null;if(DESC||!AT)return;var q=(evGuarda().flor||{})[ATUAL];if(!Array.isArray(q)||!(q[3]>Date.now())||!(q[0]>0&&q[0]<D.w&&q[1]>0&&q[1]<D.h))return;FLOR={x:q[0],y:q[1],ate:q[3],prox:EV_CLK+60+Math.random()*90,ser:sceneSerial};FLOR.F=efeitoA('flor-'+(q[2]===2?2:q[2]===3?3:1),q[0],q[1],{volta:1,z:'y',pos:nova?function(t){return [q[0],q[1],Math.min(1,.3+t)];}:null});}
  /* de vez em quando alguém passa para ver a flor */
  function florA(){if(!AT)return;if(!FLOR||FLOR.ser!==sceneSerial){if(!EVENTO&&EV_CLK>1&&FLOR_SER!==sceneSerial){FLOR_SER=sceneSerial;poeFlor();}return;}if(Date.now()>FLOR.ate){tiraA(FLOR.F);FLOR=null;return;}
    if(EV_CLK<FLOR.prox||EVENTO||noiteA()||JOGO||TOR)return;FLOR.prox=EV_CLK+150+Math.random()*120;var O=sorteia(pertoA(FLOR.x,FLOR.y,420,function(q){return soltoA(q)&&livreP(q);}));if(!O)return;var F=FLOR,S=EVENTO=novaCena('visita-flor',24);S.vivos=1;S.dia=1;
    entra(S,O,function*(){var l=O.x>F.x?1:-1,c=cantoA(O,F.x+l*(20+O.r),F.y+5,26);if(!c)return;yield vaiA(O,c[0],c[1],{s:15,d:4});if(!O.chegouA)return;O.d=F.x>O.x?2:6;folha(O);bal(O,'nota',2);yield esperaA(O,2.4);if(O.m.x.length)yield animaA(O,O.m.x[0],1);anima1(O,0,10);yield* contente(O,2);});}
  /* no máximo um a cada 10 minutos, um por vez, só de dia, e nunca no meio de um jogo */
  var EV_TESTE=null;
  function eventoA(){if(DESC||!V3ready||EVENTO||TOR||JOGO||noiteA()||!CEU)return;if(!EU&&!EV_TESTE)return;if(!AT){if(EV_CLK>20)dadosA();return;}if(!TDADOS||EV_CLK<45&&!EV_TESTE)return;
    var G=evGuarda(),agora=Date.now();if(!EV_TESTE){if(G.ult&&agora-G.ult<6e5&&agora>=G.ult)return;if(!G.ult){G.ult=agora-6e5+15e4;evSalva(G);return;}}
    var l=Object.keys(EV_CENA).filter(function(n){return n!==EV_ANT&&(!EV_TESTE||n===EV_TESTE);}).sort(function(){return Math.random()-.5;});
    for(var i=0;i<l.length;i++){var d=EV_CENA[l[i]].pode();if(!d)continue;EV_TESTE=null;EV_ANT=l[i];G.ult=agora;evSalva(G);var S=EVENTO=novaCena(l[i],EV_CENA[l[i]].max||34);S.ev=1;S.dia=1;S.vivos=1;try{EV_CENA[l[i]].faz(S,d);}catch(e){console.error(e);fimCena(S);}return;}}
  /* ATAQUES_V1_END */
  /* ---------- Lancha do Lago (Bruno, 31/12) ----------
     Casco de 48 ângulos (Pixel Boats, MinZinn), treinador sentado em outra camada e, na proa, o Pokémon que o segue, se couber; espuma da folha do Lunick e a ondinha do PMD de esteira.
     Para subir: toque nela (ou E ao lado). No barco: toque na água navega, toque na terra encosta e desce; setas também valem.
     EU.nav=1 enquanto navega: pode() passa a aceitar só água com espaço para o casco. */
  var BARCO=null;
  function navega(x,y,k){k=k||1;var P=[[0,0],[15,0],[-15,0],[0,9],[0,-9],[10,7],[-10,7],[10,-7],[-10,-7]];for(var i=0;i<9;i++){var a=x+P[i][0]*k,b=y+P[i][1]*k;if(!molha(a,b)||tapado(a,b))return false;}return true;}
  function criaBarco(){BARCO=null;var c=C.barco;if(!c)return;
    var es=document.createElement('i'),d=document.createElement('i');es.className='barco-espuma';d.className='barco';d.setAttribute('role','button');d.setAttribute('aria-label','Lancha');d.title='Lancha';
    es.style.backgroundImage='url('+u+'img/reserva/barco/espuma.webp?v=1)';camada.appendChild(es);camada.appendChild(d);
    var tr=document.createElement('i');tr.className='barco barco-gente';tr.style.display='none';camada.appendChild(tr);
    BARCO={el:d,es:es,tr:tr,af:0,c:c,x:c.x,y:c.y,ang:c.f*7.5,v:0,fora:0,rx:0,q:0,t:0,pil:null,folha:null};
    (BETA_MODE?['hajime','solana']:['piedro','solana']).forEach(function(g){if(!DESC){var im=new Image();im.src=u+(g==='hajime'?'img/reserva/barco/sentado-hajime-3c10a381.png':g==='piedro'?'img/reserva/barco/sentado-piedro-8c7ac47f.png':'img/reserva/barco/sentado-hitomi-3a62e448.png');}});
    d.addEventListener('click',function(e){if(DESC||JOGO&&(JOGO.w==='mira'||JOGO.w==='encontro'))return;e.stopPropagation();fechaMenu();if(EU&&EU.nav)desce();else embarca();});
    desenhaBarco(0);}
  /* o toque foi em outro lugar do mapa: a rota que só desvia de alguém pela boca da trilha não sai por ela */
  function vaiPraLonge(p){var f=EU.rota&&EU.rota[EU.rota.length-1];return !!f&&Math.hypot(f[0]-p[1],f[1]-p[2])>70;}
  function distBarco(){return BARCO&&EU?Math.hypot(BARCO.x-EU.x,BARCO.y-EU.y):1e9;}
  function barcoEmCasa(){var B=BARCO;if(!B)return;if(COMP&&COMP.bordo)saiBordo(COMP);B.x=B.c.x;B.y=B.c.y;B.ang=B.c.f*7.5;B.v=0;desenhaBarco(0);}
  function embarca(){if(!BARCO||DESC)return;
    if(!EU){GEN=defaultTrainer();try{localStorage.setItem(betaTrainerKey(),GEN);}catch(e){}marcaEu();criaEu();}
    if(!EU||EU.nav||EU.pulo)return;
    if(distBarco()<58){acabaJogo();EU.rota=[];EU.querBarco=0;pulaEu(BARCO.x,BARCO.y,1);return;}
    EU.rota=caminho(EU,BARCO.x,BARCO.y,{aproximar:true});EU.desvios=0;EU.querBarco=1;}
  /* o companheiro vai na proa, sentado; quem é grande demais para o casco espera na margem (Bruno, 31/12: "Sim, sobe junto") */
  function cabe(W){var k=W.m.k||1;return (W.m.lw||20)*k<=32.5&&(W.m.ch||24)*k<=42.5;}
  function assento(){var B=BARCO,a=B.ang*Math.PI/180;return [B.x+Math.sin(a)*14,B.y+4-Math.cos(a)*12];}
  function sobeBordo(W){W.bordo=1;W.ilhado=0;W.alt=0;W.cam=null;W.vel=1;if(W.vau)W.vau.style.display='none';W.corteB=Math.round((W.m.ch||24)*.24);W.raso=Math.round(W.corteB*(W.m.k||1));W.st='para';W.clipB=null;folha(W);sentaBordo(W);fila(W,reacao(W,'nota',0),0);}
  function saiBordo(W){W.bordo=0;W.zb=null;W.raso=0;W.rasoC=null;W.el.style.clipPath='';W.renderY=null;}
  function sentaBordo(W){var B=BARCO,p=assento(),a=B.ang*Math.PI/180;W.x=p[0];W.y=p[1]+(B.bob||0);W.zb=Math.round(B.y+8)+(Math.cos(a)<.05?2:1);
    if(!W.s)return;var o=W.s[4][W.lin===8?W.d:W.lin===2?W.lado+(W.perfil&&W.s[4].length>=4?2:0):0]||0;if(W.clipB!==o){W.clipB=o;W.el.style.clipPath='inset(-300px -300px '+(o+W.corteB)+'px -300px)';}
    desenha(W);}
  function desembarca(W){var best=null,bn=1e9;saiBordo(W);
    for(var r=18;r<=62;r+=6)for(var k=0;k<16;k++){var a=k*Math.PI/8,x=EU.x+Math.cos(a)*r,y=EU.y+Math.sin(a)*r,ok=podeChao(W,x,y);if(!ok&&!podeChao({r:6,h:30},x,y)||perto(W,x,y)&&r<50)continue;var n=r+(ok?0:40)+(molha(x,y-1)?18:0);if(n<bn){bn=n;best=[x,y];}}
    if(!best)best=[EU.x,EU.y+1];W.d=dirDe(best[0]-W.x,best[1]-W.y);W.pulo={x0:W.x,y0:W.y,x1:best[0],y1:best[1],t:0};W.ilhado=0;EU.rastro=[];}
  function pulaEu(x,y,nav){EU.d=dirDe(x-EU.x,y-EU.y);EU.nav=0;EU.pulo={x0:EU.x,y0:EU.y,x1:x,y1:y,t:0,nav:nav};EU.el.style.visibility='';}
  /* lugar para pôr o pé perto do barco: terra antes de água rasa, e do lado para onde se quer ir */
  function margem(x,y,so){var B=BARCO,best=null,bn=1e9;
    for(var r=16;r<=60;r+=4)for(var k=0;k<24;k++){var a=k*Math.PI/12,px=B.x+Math.cos(a)*r,py=B.y+Math.sin(a)*r*.9+3,seco=!molha(px,py-1);if(so&&!seco)continue;
      if(!podeChao({r:6,h:30},px,py)||perto({r:6,x:EU.x,y:EU.y,m:{},eu:1},px,py))continue;
      var n=r+(seco?0:34)+(x==null?0:Math.hypot(px-x,py-y)*.8);if(n<bn){bn=n;best=[px,py];}}
    return best;}
  function desce(x,y,so){if(!EU||!EU.nav||EU.pulo)return false;var p=margem(x,y,so);if(!p){if(!so)avisoJogo('Encoste numa margem para descer',1);return false;}
    BARCO.v=0;EU.r=6;EU.rota=[];EU.alvoTerra=null;pulaEu(p[0],p[1],0);return true;}
  function chegouPulo(){var p=EU.pulo;EU.pulo=null;EU.x=p.x1;EU.y=p.y1;EU.alt=0;EU.rastro=[];
    if(p.nav){EU.nav=1;EU.r=17;EU.anda=0;EU.x=BARCO.x;EU.y=BARCO.y;EU.el.style.visibility='hidden';if(EU.vau)EU.vau.style.display='none';if(COMP&&!cabe(COMP))avisoJogo(apelido(COMP)+(COMP.m.n?' vai nadando do lado':' não cabe na lancha e espera na margem'),1);}
    else{EU.nav=0;EU.r=6;if(p.vai)EU.rota=trajeto(EU,p.vai[0],p.vai[1],true);
      if(COMP&&COMP.bordo)desembarca(COMP);
      else if(COMP&&!COMP.pulo){var c=caminhoAte(COMP,EU.x,EU.y),f=c[c.length-1];COMP.ilhado=distEu(COMP)>espacoEu(COMP)+20&&!(f&&Math.hypot(f[0]-EU.x,f[1]-EU.y)<44)?1:0;if(!COMP.ilhado)EU.rastro=c;}}
    if(!p.nav&&molha(EU.x,EU.y-1)||p.nav)pingo(EU.x,EU.y+(p.nav?8:0));
    gradeProxima=null;desenhaEu();desenhaBarco(0);}
  function passoPuloEu(dt){var p=EU.pulo;p.t=Math.min(1,p.t+dt/.38);EU.x=p.x0+(p.x1-p.x0)*p.t;EU.y=p.y0+(p.y1-p.y0)*p.t;EU.alt=Math.sin(p.t*Math.PI)*16;EU.anda=0;if(p.t>=1)chegouPulo();else desenhaEu();segueCamera();}
  /* rota com folga da margem; se não couber, com o casco justo */
  function rotaBarco(x,y){var r,f;EU.folga=1.5;r=trajeto(EU,x,y,true);EU.folga=1;f=r[r.length-1];if(!f||Math.hypot(f[0]-x,f[1]-y)>14){var q=trajeto(EU,x,y,true),g=q[q.length-1];if(g&&(!f||Math.hypot(g[0]-x,g[1]-y)<Math.hypot(f[0]-x,f[1]-y)-6))r=q;}return r;}
  function tocaNoBarco(x,y){   /* toque no mapa com o treinador no barco */
    EU.alvoTerra=!molha(x,y)?[x,y]:null;EU.rota=rotaBarco(x,y);EU.presoB=0;EU.refaz=0;
    if(EU.alvoTerra&&!EU.rota.length)encosta();}
  function encosta(){var a=EU.alvoTerra;EU.alvoTerra=null;var p=margem(a[0],a[1],true)||margem(a[0],a[1]);if(!p||Math.hypot(p[0]-a[0],p[1]-a[1])>150)return;desce(a[0],a[1],!!margem(a[0],a[1],true));if(EU.pulo)EU.pulo.vai=a;}
  function andaBarco(dt){var B=BARCO,vx=(TECLA.r?1:0)-(TECLA.l?1:0),vy=(TECLA.d?1:0)-(TECLA.u?1:0),tecla=vx||vy,VM=112,quer=0,alvo=B.ang;
    if(tecla){EU.rota=[];EU.alvoTerra=null;quer=VM;}
    else if(EU.rota.length){
      while(EU.rota.length>1&&reto(EU,B.x,B.y,EU.rota[1][0],EU.rota[1][1]))EU.rota.shift();
      var p=EU.rota[0],dd=Math.hypot(p[0]-B.x,p[1]-B.y),fim=EU.rota.length===1;vx=p[0]-B.x;vy=p[1]-B.y;
      if(dd<(fim?7:EU.rota.length>1&&reto(EU,B.x,B.y,EU.rota[1][0],EU.rota[1][1])?16:4)){EU.rota.shift();if(!EU.rota.length){quer=0;if(EU.alvoTerra){encosta();if(EU.pulo)return;}}else quer=VM*.7;}
      else quer=fim?Math.min(VM,Math.max(16,dd*1.7)):VM;}
    if(quer&&(vx||vy))alvo=Math.atan2(vx,-vy)*180/Math.PI;
    var dif=((alvo-B.ang)%360+540)%360-180,giro=Math.min(Math.abs(dif),(150+B.v*.9)*dt);
    if(quer)B.ang=(B.ang+(dif<0?-giro:giro)+360)%360;
    var cs=Math.cos(dif*Math.PI/180);if(quer)quer*=Math.max(Math.abs(dif)>70?.06:.3,cs);   /* perde velocidade na curva fechada */
    B.v+=Math.max(-150*dt,Math.min((B.v<quer?95:150)*dt,quer-B.v));if(B.v<1&&!quer)B.v=0;
    if(B.v>0){var a=B.ang*Math.PI/180,sp=B.v*dt,nx=B.x+Math.sin(a)*sp,ny=B.y-Math.cos(a)*sp,ok=1;
      /* quem está nadando abre caminho */
      proximos(nx,ny,22+raioMax).forEach(function(O){if(O===EU||O.bordo||O.pulo||O.fora||O.emCasa&&O.el.style.visibility==='hidden'||O.voa&&O.alt>0)return;var dx=O.x-nx,dy=O.y-ny,dn=Math.hypot(dx,dy)||1,lim=15+O.r;
        if(dn>=lim||dn>=Math.hypot(O.x-B.x,O.y-B.y))return;var l=(dx*Math.cos(a)+dy*Math.sin(a))<0?-1:1,s=Math.min(lim-dn,90*dt),q=[[O.x+Math.cos(a)*l*s,O.y+Math.sin(a)*l*s],[O.x+dx/dn*s,O.y+dy/dn*s]];
        if(!O.emCasa&&!O.dormindo&&!O.luta)for(var i=0;i<2;i++)if(pode(O,q[i][0],q[i][1])){O.x=q[i][0];O.y=q[i][1];B.v=Math.min(B.v,70);return;}
        ok=0;});
      if(ok&&!navega(nx,ny)){ok=0;if(navega(nx,B.y)&&Math.abs(nx-B.x)>.05){ny=B.y;ok=2;}else if(navega(B.x,ny)&&Math.abs(ny-B.y)>.05){nx=B.x;ok=2;}
        if(vx||vy){var h=Math.hypot(vx,vy),lento=Math.min(sp>0?46*dt:0,EU.rota.length?h:9),lx=B.x+vx/h*lento,ly=B.y+vy/h*lento;   /* de proa na margem: manobra devagar para o lado certo */
          if(navega(lx,ly)){nx=lx;ny=ly;ok=3;}}}
      if(ok){B.dist=(B.dist||0)+Math.hypot(nx-B.x,ny-B.y);B.x=nx;B.y=ny;if(ok>1)B.v=Math.max(20,Math.min(B.v,48));}else B.v=Math.min(B.v,12);
      if(ok===1||ok===3||Math.abs(dif)>50)EU.presoB=0;else EU.presoB=(EU.presoB||0)+dt;
      if(EU.presoB>(tecla?.5:1)){EU.presoB=0;
        if(tecla){var m1=margem(B.x+vx*60,B.y+vy*60,true);if(m1&&(m1[0]-B.x)*vx+(m1[1]-B.y)*vy>0&&desce(B.x+vx*60,B.y+vy*60,true))return;}
        else{var f1=EU.rota[EU.rota.length-1];EU.rota=[];if(EU.alvoTerra){encosta();if(EU.pulo)return;}else if(f1&&(EU.refaz=(EU.refaz||0)+1)<4)EU.rota=rotaBarco(f1[0],f1[1]);}}}
    EU.x=B.x;EU.y=B.y;EU.d=(12-Math.round(B.ang/45))%8;EU.anda=0;
    segueCamera();desenhaBarco(dt);}
  function desenhaBarco(dt){var B=BARCO;if(!B)return;var nav=EU&&EU.nav,f=Math.round(B.ang/7.5)%48,novoAssento=!!(nav&&(GEN==='hajime'||typeof TrainerSprites!=='undefined'&&TrainerSprites.ready(u,'boat',GEN))),g=nav?'sentado-'+GEN+(novoAssento?'-novo':''):'';B.t+=dt;
    if(B.folha!==g){B.folha=g;if(!B.el.style.backgroundImage)B.el.style.backgroundImage='url('+u+'img/reserva/barco/lancha.webp?v=1)';if(nav){B.tr.style.backgroundImage='url('+u+(GEN==='hajime'?'img/reserva/barco/sentado-hajime-3c10a381.png':novoAssento?TrainerSprites.config(GEN).paths.boat:'img/reserva/barco/sentado-'+GEN+'.webp?v=1')+')';B.tx=B.ty=null;}B.tr.style.display=nav?'':'none';B.el.classList.toggle('nav',!!nav);B.el.title=nav?'Descer da lancha':'Lancha';B.el.setAttribute('aria-label',nav?'Descer da lancha':'Subir na lancha');}
    if(B.f!==f){B.f=f;B.el.style.backgroundPosition=B.tr.style.backgroundPosition=(-64*(f%8))+'px '+(-72*(f>>3))+'px';}
    var anda=B.v>14,bob=calmo||!anda?0:[0,0,-1,-1][Math.floor(B.t*6.2)%4],x=Math.round(B.x-32),y=Math.round(B.y-36)+bob,z=Math.round(B.y+8);
    if(B.px!==x||B.py!==y){B.px=x;B.py=y;B.el.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+EUK+')';}
    if(B.pz!==z){B.pz=z;B.el.style.zIndex=z;B.es.style.zIndex=z-1;}
    if(nav){var leva=COMP&&COMP.bordo?1:0,an=B.ang*Math.PI/180;B.bob=bob;B.af+=(leva*7-B.af)*Math.min(1,dt*8);   /* com alguém na proa, o treinador senta mais para trás */
      var tx=Math.round(B.x-32-Math.sin(an)*B.af),ty=Math.round(B.y-36+Math.cos(an)*B.af*.7)+bob,tz=z+(leva&&Math.cos(an)>=.05?2:1);
      if(B.tx!==tx||B.ty!==ty){B.tx=tx;B.ty=ty;B.tr.style.transform='translate3d('+tx+'px,'+ty+'px,0) scale('+(novoAssento?1:EUK)+')';}if(B.tz!==tz){B.tz=tz;B.tr.style.zIndex=tz;}
      if(leva)sentaBordo(COMP);}
    var e=anda?Math.min(1,(B.v-14)/50):0;if(B.eo!==(e=Math.round(e*10)/10)){B.eo=e;B.es.style.opacity=e;}
    if(e){var d=Math.round(B.ang/45)%8,q=calmo?0:Math.floor(B.t*8)%4,a=B.ang*Math.PI/180;B.es.style.backgroundPosition=(-48*d)+'px '+(-16*q)+'px';
      B.es.style.transform='translate3d('+Math.round(B.x-24+Math.sin(a)*7)+'px,'+Math.round(B.y+(B.c.b[f]-11)*EUK-(Math.cos(a)>.3?2:0))+'px,0) scale('+EUK+')';}
    if(B.dist>16&&dt){B.dist=0;if(anda&&!calmo&&LEVE<2)esteira();}}
  /* esteira: ondinhas que abrem para os lados e somem */
  function esteira(){var B=BARCO,a=B.ang*Math.PI/180,c=Math.cos(a),s=Math.sin(a);[-1,1].forEach(function(l){var o=document.createElement('i');o.className='ondinha esteira';
      o.style.left=Math.round(B.x-s*20+c*l*4-12)+'px';o.style.top=Math.round(B.y+c*17+s*l*3-3)+'px';o.style.setProperty('--ex',(c*l*20).toFixed(1)+'px');o.style.setProperty('--ey',(s*l*12).toFixed(1)+'px');
      o.style.backgroundImage='url('+u+'img/reserva/fx/agua.png?v=1)';camada.appendChild(o);setTimeout(o.remove.bind(o),1300);});}
  /* plaquinha Subir ou Descer, só perto dela */
  function passoBarco(){var B=BARCO;if(!B||DESC)return;var t=!EU||EU.pulo||JOGO||MENU?'':EU.nav?B.v<20&&margem()?'Descer':'':distBarco()<58?'Subir':'';
    if(t!==B.pt){B.pt=t;if(B.pil){B.pil.remove();B.pil=null;}
      if(t){B.pil=pilula('menu-barco');var b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-label',t==='Subir'?'Subir na lancha':'Descer da lancha');b.addEventListener('click',function(){if(EU&&EU.nav)desce();else embarca();});B.pil.appendChild(b);if(t==='Subir')poeIlha(B.pil);B.pil.style.transformOrigin='50% 100%';B.pk='';}}
    if(B.pil){var y=B.y-(EU.nav?COMP&&COMP.bordo?Math.cos(B.ang*Math.PI/180)>.3?56:42:34:30),k=Math.round(B.x)+','+Math.round(y)+','+S;if(k!==B.pk){B.pk=k;B.pil.style.transform='translate3d('+Math.round(B.x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%) scale('+(1/S).toFixed(4)+')';}}}
  /* ILHA_V1_START ---------- a lancha também leva à Ilha das Marés (EXP-MAP-01) ----------
     O mapa, o motor de campo e a tela ficam em expedicoes/ilha.js (gerado de previa/ilha-das-mares), que só é baixado quando alguém escolhe ir.
     Vai o treinador escolhido e o Pokémon que o segue, ou ele sozinho. Não lê nem grava save: na volta, tudo está onde ficou. */
  var ILHA_P=null;
  function poeIlha(pil){if(!document.querySelector('meta[name="ilha-das-mares"]'))return;var b=document.createElement('button');b.type='button';b.textContent='Ilha das Marés';b.setAttribute('aria-label','Ir de lancha à Ilha das Marés');b.addEventListener('click',vaiIlha);pil.style.display='grid';pil.appendChild(b);}
  function trazIlha(){if(window.IlhaDasMares)return Promise.resolve(window.IlhaDasMares);
    return ILHA_P||(ILHA_P=new Promise(function(ok,no){var s=document.createElement('script');s.src=u+document.querySelector('meta[name="ilha-das-mares"]').content;s.onload=function(){window.IlhaDasMares?ok(window.IlhaDasMares):no(new Error('ilha'));};s.onerror=function(){s.remove();no(new Error('ilha'));};document.head.appendChild(s);}).catch(function(e){ILHA_P=null;throw e;}));}
  function podeIlha(){return !EXPL&&!DESC&&V3ready&&EU&&!EU.pulo&&!EU.nav&&!JOGO&&!MENU&&!TOR&&!painelAberto()&&distBarco()<58;}
  function vaiIlha(){if(!podeIlha())return;
    var ser=sceneSerial,esc=V3scope,W=COMP&&COMP.segue&&V3.following(COMP.m)&&!COMP.emCasa&&!COMP.dormindo?COMP:null,m=W&&(W.m.sub&&W.m.seco?Object.assign({},W.m,W.m.seco):W.m),sessao=EXPL={e:null,som:[['vento-arvores',.14],['vento',.07]],dentro:0,api:null};
    function valido(){return EXPL===sessao&&V3scope===esc&&sceneSerial===ser;}
    EU.rota=[];EU.rastro=[];TECLA={};fechaMenu();EU.d=dirDe(BARCO.x-EU.x,BARCO.y-EU.y);desenhaEu();
    trazIlha().then(function(I){if(!valido())return;var c=TrainerSprites.config(GEN);
      sessao.api=I.abre({base:u,treinador:{src:u+c.paths.land,idle:c.idleStatic?[1000]:c.idleDurations,corre:c.runCounts},companheiro:m?{nome:apelido(W),src:m.at[0],w:m.w,alto:m.ch||24,largo:m.lw||20}:null,valido:valido,
        aoEntrar:function(){if(!valido())return false;sessao.dentro=1;stepAudio.reset();waterAudio.reset();ambiente();return true;},
        aoSair:function(){if(EXPL!==sessao)return;sessao.dentro=0;TECLA={};if(EU){EU.saiu=performance.now();EU.spriteClock=null;}},
        falhou:function(){if(EXPL===sessao)avisoJogo('Não deu para chegar à ilha agora. Tente de novo com internet',1);},
        aoFechar:function(){if(EXPL===sessao)EXPL=null;ambiente();}});
    }).catch(function(){if(EXPL!==sessao)return;EXPL=null;avisoJogo('Não deu para chegar à ilha agora. Tente de novo com internet',1);});}
  /* ILHA_V1_END */
  /* EXPEDICOES_V1_START ---------- entradas das Expedições no próprio rancho (Bruno, 31/12: "Ligar no PokeRanch") ----------
     O lugar aparece no mapa (bolhas, monte de terra, moita) e a plaquinha só surge quando o treinador chega perto. Entra quem está seguindo e aprende o golpe.
     Os mapas de dentro, o motor e a tela ficam em expedicoes/explorar.js (gerado de previa/expedicoes-mapas); enquanto a expedição está aberta o rancho espera. */
  var ENTR=null;
  function poeEntrada(){if(ENTR&&ENTR.pil)ENTR.pil.remove();ENTR=null;if(DESC||!C||typeof Explorar==='undefined')return;var ser=sceneSerial;
    expedDados().then(function(R){if(ser!==sceneSerial||ENTR)return;var e=R.lista().filter(function(x){return x.entrada.area===ATUAL;})[0];if(!e)return;
      var m=e.entrada.marca,el=document.createElement('div');el.className='exped-marca';el.setAttribute('aria-hidden','true');
      if(m.tipo==='bolhas'){el.innerHTML='<i></i><i></i><i></i>';el.style.transform='translate3d('+(m.x-12)+'px,'+(m.y-14)+'px,0)';el.style.zIndex=m.y;}
      ENTR={e:e,R:R,el:el,ser:ser,pil:null,pt:'',pk:''};if(m.tipo==='peca')pecaEntrada(m);camada.appendChild(el);}).catch(function(){});}
  function pecaEntrada(p){var el=ENTR.el,m=ENTR.e.entrada.marca;if(!p){el.style.display='none';return;}
    el.style.cssText='width:'+p.w+'px;height:'+p.h+'px;background-image:url('+u+p.img+');z-index:'+(p===m?m.y:m.y-24)+';transform:translate3d('+Math.round(m.x-p.w/2)+'px,'+(m.y-p.h)+'px,0)';}
  function distEntrada(){return ENTR&&ENTR.ser===sceneSerial&&EU?Math.hypot(ENTR.e.entrada.x-EU.x,ENTR.e.entrada.y-EU.y):1e9;}
  function podeEntrar(){return !!ENTR&&ENTR.ser===sceneSerial&&!EXPL&&!(typeof Explorar!=='undefined'&&Explorar.aberta())&&V3ready&&V3scope&&EU&&!EU.pulo&&!EU.nav&&!JOGO&&!MENU&&!TOR&&distEntrada()<=ENTR.e.entrada.raio+8;}
  function passoEntrada(){var N=ENTR;if(!N)return;
    if(!N.pre&&EU&&COMP&&distEntrada()<170){N.pre=1;Explorar.prepara(u,N.e.id).catch(function(){N.pre=0;});}
    var h=N.e.requisito.habilidade,t=!podeEntrar()?'':COMP&&N.R.elegibilidade(N.e.id,expedQuem(COMP.m)).pode?N.e.entrada.acao:'Precisa de '+h.nome;
    if(t!==N.pt){N.pt=t;if(N.pil){N.pil.remove();N.pil=null;}
      if(t){N.pil=pilula('menu-barco menu-exped');var b=document.createElement('button');b.type='button';b.textContent=t;b.addEventListener('click',usaEntrada);N.pil.appendChild(b);N.pil.style.transformOrigin='50% 100%';N.pk='';}}
    if(N.pil){var y=EU.y-42,k=Math.round(EU.x)+','+Math.round(y)+','+S;if(k!==N.pk){N.pk=k;N.pil.style.transform='translate3d('+Math.round(EU.x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%) scale('+(1/S).toFixed(4)+')';}}}
  function usaEntrada(){if(!podeEntrar())return;var N=ENTR,e=N.e,h=e.requisito.habilidade.nome,W=COMP,q=W&&expedQuem(W.m),r=N.R.elegibilidade(e.id,q);
    if(!r.pode){if(W&&W.st!=='anda')fila(W,[{s:W.m.i,t:1.6,b:'duvida'},{s:W.m.i,t:.05,b:0}],0);
      avisoJogo(r.motivo==='sem-companheiro'?e.entrada.falta:r.motivo==='sem-dados'?'Ainda não sei quais golpes '+q.nome+' aprende':q.nome+' não aprende '+h+(r.motivo==='outra-forma'?' nesta forma':'')+'. '+e.entrada.falta,1);return;}
    if(!W.segue||!V3.following(W.m)||W.nada||W.pulo||W.bordo||distEu(W)>espacoEu(W)+90){avisoJogo(q.nome+' ainda está chegando',1);return;}
    entraExped(N,W,q);}
  function entraExped(N,W,q){var e=N.e,m=e.entrada.marca,id=e.id,esc=V3scope,h=e.requisito.habilidade.id,ser=sceneSerial;
    var store,guardado;try{store=registroExpedicoes(localStorage,esc,N.R);guardado=store.read();}catch(x){}
    if(!guardado||!guardado.ok){avisoJogo('O registro das Expedições não pode ser lido. Nenhum dado foi alterado.',1);return;}
    N.R.carrega(guardado.data);
    var sessao=EXPL={e:e,som:AMB_EXP[id],fora:0,api:null};
    function valido(){return EXPL===sessao&&V3scope===esc&&sceneSerial===ser&&COMP===W&&W.segue&&V3.following(W.m);}
    EU.rota=[];EU.rastro=[];TECLA={};fechaMenu();if(N.pil){N.pil.remove();N.pil=null;}N.pt='';
    EU.d=dirDe(m.x-EU.x,m.y-EU.y);desenhaEu();W.cam=null;W.q=[];W.cur=null;semBalao(W);grito(W,0,1);W.d=dirDe(m.x-W.x,m.y-W.y);
    /* o golpe: mergulha na água, cava o monte ou corta a moita, com os efeitos do PMD */
    if(h==='dive'){W.pulo={x0:W.x,y0:W.y,x1:m.x,y1:m.y,t:0};setTimeout(function(){if(!valido())return;golpeExped('mergulho',56,8,m.x,m.y+12,.62);if(ws.indexOf(W)>=0)W.el.style.opacity='0';},430);}
    else{fila(W,[{s:W.m.ba||W.m.i,n:1}],0);setTimeout(function(){if(!valido())return;somGolpe();if(h==='dig')golpeExped('cava',56,9,m.x,m.y+12,.7);else{golpeExped('corte',72,9,m.x,m.y+24,.45);golpeExped('folhas',48,10,m.x,m.y+6,.75);}},230);setTimeout(function(){if(valido()&&ENTR===N)pecaEntrada(m.depois);},520);}
    EU.el.classList.add('exped-foi');
    function agora(d){if(!valido())return false;var r=store.update(id,d,q,Date.now());if(!r.ok)avisoJogo('Não foi possível guardar a expedição. Nenhum registro anterior foi alterado.',1);return r.ok;}
    sessao.api=Explorar.abre({base:u,id:id,espera:520,achadas:N.R.progresso(id).descobertas.filter(function(d){return d.achada;}).map(function(d){return d.id;}),
      companheiro:{nome:q.nome,src:W.m.at[0],w:W.m.w,k:W.m.k||1,alto:W.m.ch||24,largo:W.m.lw||20},eu:{src:trainerLand(GEN),n:EUN[GEN]||[2,4,6,4,2,4,6,4],k:EUK,gender:GEN,novo:typeof TrainerSprites!=='undefined'?TrainerSprites.preload(u,GEN):null},
      som:function(){somGolpe();},valido:valido,
      aoEntrar:function(){if(!agora(null))return false;sessao.dentro=1;stepAudio.reset();waterAudio.reset();ambiente();return true;},
      aoAchar:function(d){return agora(d);},
      aoSair:function(){if(EXPL!==sessao)return;sessao.dentro=0;if(V3scope===esc&&sceneSerial===ser)voltaExped(e,ser);},
      falhou:function(){if(EXPL===sessao)avisoJogo('Não deu para entrar agora. Tente de novo com internet',1);},
      aoFechar:function(){if(EXPL===sessao)EXPL=null;ambiente();}});}
  function golpeExped(n,l,q,x,y,t){if(!camada||calmo)return;var g=document.createElement('i');g.className='exped-golpe';g.style.cssText='width:'+l+'px;height:'+l+'px;background-image:url('+u+'img/expedicoes/mapas/fx-'+n+'.png?v='+EXPLORAR_DADOS.v+');transform:translate3d('+Math.round(x-l/2)+'px,'+Math.round(y-l)+'px,0);z-index:'+Math.round(y+4)+';--fim:'+(-l*q)+'px;--n:'+q+';--t:'+t+'s';camada.appendChild(g);setTimeout(function(){g.remove();},t*1000);}
  /* de volta ao rancho, no ponto de retorno, com o companheiro do lado */
  function voltaExped(e,ser){var r=e.retorno;if(ser!==sceneSerial&&ATUAL!==r.area)abre(r.area);if(!EU)return;
    EU.el.classList.remove('exped-foi');EU.x=r.x;EU.y=r.y;EU.d=r.olha;EU.alt=0;EU.pulo=null;EU.rota=[];EU.anda=0;EU.saiu=performance.now();gradeProxima=null;desenhaEu();
    if(COMP){var W=COMP;W.pulo=null;W.q=[];W.cur=null;W.el.style.opacity='';semBalao(W);poeCompanheiro();W.d=EU.d;fila(W,reacao(W,'alegria',0),0);}
    if(e.entrada.marca.tipo==='bolhas'){golpeExped('mergulho',56,8,e.entrada.marca.x,e.entrada.marca.y+12,.62);pingo(EU.x,EU.y);}
    centraEu();EU.d=0;desenhaEu();}
  /* EXPEDICOES_V1_END */
  /* INPUT-01_START — fonte separada para QA: ferramentas de entrada física no bundle do rancho. */
  var GP=typeof RanchGamepad!=='undefined'&&typeof navigator.getGamepads==='function'&&!DESC?RanchGamepad.createHost({window:window,document:document,navigator:navigator}):null;
  var GPZERO={x:0,y:0},GPFRAME=GPZERO,GPpausado=false,GPaviso=null;
  function gpDialogo(){
    var ds=document.querySelectorAll('dialog[open]');
    if(ds.length){
      if(ds.length!==1)return {desconhecido:true};
      var d=ds[0],fechar=null,filtro=null;
      if(d.id==='mj-folha'){
        fechar=function(){var b=d.querySelector('.mj-fecha');if(b)b.click();var n=document.querySelector('.mapa-btn');if(n&&n.isConnected)n.focus({preventScroll:true});};
        filtro=function(e){return !e.matches('.install,.voltar');};
      }else if(TOR&&d===TOR.painel&&d.classList.contains('tor-chave'))fechar=function(){gpParaT();};
      else if(d.id==='rancho-mapa'&&mapaUI&&mapaUI.aberto())fechar=function(){mapaUI.fecha();};
      else if(d.id==='rancho-diario'&&diarioUI&&diarioUI.shown()){
        fechar=function(){diarioUI.close();};
        // Backup/restauração e arquivamento continuam com o fluxo de toque/teclado.
        filtro=function(e){return !e.closest('.diario-backup,.diario-espaco');};
      }else if(d.classList.contains('quadro-hoje')&&quadroUI&&quadroUI.aberto())fechar=function(){quadroUI.fecha();};
      else if(d.id==='rancho-ficha'&&FICHA&&FICHA.aberta()){
        fechar=function(){FICHA.fecha();};
        // Ações de evolução ficam de fora nesta primeira etapa de controle.
        filtro=function(e){return !e.matches('.fi-evoluir')&&!e.closest('.fi-evo-bts');};
      }else if(d.id==='rancho-exped'&&expedUI&&expedUI.aberto())fechar=function(){expedUI.fecha();};
      return fechar?{root:d,close:fechar,allow:filtro}:{desconhecido:true};
    }
    if(painelAberto())return {desconhecido:true};
    if(MURAL&&MURAL.el.isConnected)return {root:MURAL.el,close:function(){fechaMural();var b=camada.querySelector('.mural-bt');if(b)b.focus({preventScroll:true});}};
    if(MENU&&MENU.el&&MENU.el.isConnected)return {root:MENU.el,close:function(){
      var W=MENU&&MENU.W;if(W)W.el.classList.remove('on');fechaMenu();
      if(W&&W.el.isConnected)W.el.focus({preventScroll:true});
    }};
    return null;
  }
  function gpInterage(){
    if(TOR){torceT();return;}
    if(!EU||JOGO||MENU||painelAberto())return;
    if(postoInteract())return;
    if(ATUAL==='dojo'&&C.torneio&&Math.hypot(EU.x-C.torneio.mural[0],EU.y-C.torneio.mural[1])<110){EU.rota=[];abreMural(true);return;}
    var m=null,md=280;ws.forEach(function(W){if(W===EU||!W.el.isConnected||W.el.style.visibility==='hidden'||W.x<vx0||W.x>vx0+vw||W.y<vy0||W.y>vy0+vh||!opcoes(W).length)return;var d=distEu(W);if(d<md){md=d;m=W;}});
    if(m){EU.rota=[];abreMenu(m,true);if(MENU&&MENU.W===m){MENU.el.classList.add('gp-roda');MENU.el.tabIndex=-1;}}
  }
  function gpParaT(){if(TOR){var pendente=TOR.E.win.length<7;paraT();if(pendente)avisoJogo('O torneio espera você no mural',1,'punho');}}
  function gpPulaT(){if(TOR&&!TOR.painel){var b=TOR.dica.querySelector('button');if(b&&/^(Pular|Ver a chave)$/.test(b.textContent))b.click();}}
  function gpMenu(){
    if(TOR){gpParaT();return;}
    var b=document.querySelector('.comandos .mapa-btn');
    if(b&&b.isConnected&&!b.disabled&&EU){EU.rota=[];b.click();}
  }
  function gpPausa(){GPFRAME=GPZERO;if(GP&&!GPpausado){GP.suspend();GPpausado=true;}}
  function passoGamepad(){
    if(!GP){GPFRAME=GPZERO;return;}GPpausado=false;
    var pads=RanchGamepad.readPhysical(navigator),tem=Array.prototype.some.call(pads,function(p){return p&&p.connected!==false&&p.mapping==='standard';});
    if(!tem){
      // Não percorre DOM ou elenco em cada frame num aparelho sem controle.
      GPFRAME=GP.frame({scene:sceneSerial,actor:EU,notReady:true},pads);GPaviso=null;return;
    }
    var dialogo=gpDialogo();
    GPFRAME=GP.frame({actor:TOR||EU,scene:sceneSerial,spectator:!!TOR,notReady:!EU||!C||!V3ready,native:TECLA,
      specialMode:!!(DESC||EXPL||DOJO_MANUAL||JOGO||CENA&&/^(evolucao|teleport)/.test(CENA.n||'')),
      // A câmera e a atividade do treinador bloqueiam o campo, não um painel HOME já aberto.
      fieldBusy:!TOR&&!!(EU&&(EU.nav||EU.pulo||EU.querBarco)||garden&&(garden.help||garden.approach)),
      cameraBusy:!TOR&&!!box.camLivre,unknownPanel:!!(dialogo&&dialogo.desconhecido),panel:dialogo&&!dialogo.desconhecido?dialogo:null,
      // Abertura/fechamento de cena, ator e painel invalida as entradas mantidas.
      interact:gpInterage,openMenu:gpMenu,back:gpParaT,skip:gpPulaT
    },pads);
    if(GPFRAME.owner===null){GPaviso=null;return;}
    if(MENU&&MENU.el.classList.contains('gp-roda')&&!MENU.gpHint){MENU.gpHint=true;var ps=GPFRAME.profile==='playstation';avisoJogo('←/→ escolhe · '+(ps?'✕':'A')+' confirma · '+(ps?'○':'B')+' volta',1);}
    var id=GPFRAME.owner+':'+GPFRAME.profile;
    if(id!==GPaviso){GPaviso=id;var hint=GPFRAME.profile==='playstation'?'Controle: ✕ interage · ○ volta · Options abre áreas':GPFRAME.profile==='xbox'?'Controle: A interage · B volta · Menu abre áreas':'Controle: confirmar · voltar · menu abre áreas';
      if(!document.querySelector('dialog[open]')&&!MENU&&!JOGO&&!TOR)avisoJogo(hint,1);}
  }
  /* INPUT-01_END */

  function andaEu(dt){if(!EU)return;var vx=0,vy=0;
    if(EXPL)return;   /* está numa expedição */
    if(correndo()){correEu(dt);return;}
    if(TOR)TECLA={};   /* no torneio ele assiste do lugar dele */
    if(EU.pulo){passoPuloEu(dt);return;}
    if(EU.nav){andaBarco(dt);return;}
    if(EU.querBarco){if(TECLA.l||TECLA.r||TECLA.u||TECLA.d)EU.querBarco=0;else if(distBarco()<58){embarca();return;}else if(!EU.rota.length){EU.querBarco=0;avisoJogo('Não dá para chegar na lancha daqui',1);}}
    /* descanso: o Piedro anda sozinho, vai até um Pokémon acordado e troca uma reação com ele */
    /* caminho do Piedro no descanso (Bruno, 29/12): só vai aonde dá para chegar, corta caminho em linha reta quando está livre,
       desvia de quem está no caminho em vez de parar, e segue o Pokémon se ele andar */
    if(DESC){EU.pausa=(EU.pausa||0)-dt;EU.rpT=(EU.rpT||0)-dt;
      if(EU.alvo){var A=EU.alvo,da=Math.hypot(A.x-EU.x,A.y-EU.y);
        if(da<34||!EU.rota.length){EU.rota=[];EU.alvo=null;EU.ult=A;if(da<50){EU.d=dirDe(A.x-EU.x,A.y-EU.y);balaoEu(sorteia(['alegria','musica','amor']));if((A.cd||0)<=0)cutuca(A);EU.pausa=2.5+Math.random()*2.5;}else EU.pausa=.6;}
        else{EU.seg=(EU.seg||0)-dt;if(EU.seg<=0){EU.seg=.7;var fim=EU.rota[EU.rota.length-1];if(Math.hypot(fim[0]-A.x,fim[1]-A.y)>28){var nr=rotaAte(EU,A);if(nr)EU.rota=nr;else{EU.rota=[];EU.alvo=null;EU.pausa=1;}}}}}
      /* Bruno, 31/12: no descanso e no papel de parede o treinador não anda mais à toa. Vai sempre até um Pokémon (nunca o mesmo duas vezes seguidas),
         sobe um balãozinho na cabeça dele e depois escolhe outro. Quem está lutando, voando ou nadando fica de fora; quem dorme só entra se todos dormem, e não é acordado. */
      else if(!EU.rota.length&&EU.pausa<=0){var ok=false,base=ws.filter(function(W){return W!==EU&&!W.m.npc&&!W.fora&&!W.partiuV3&&!W.emCasa&&!(W.voa&&W.alt>0)&&!W.luta&&!W.nada&&!W.nav&&!W.bordo;}),
          acord=base.filter(function(W){return !W.dormindo&&W.st!=='dorme';}),cs=(acord.length?acord:base),sem=cs.filter(function(W){return W!==EU.ult;});if(sem.length)cs=sem;
        cs=cs.slice().sort(function(){return Math.random()-.5;});
        for(var tt=0;tt<Math.min(6,cs.length)&&!ok;tt++){var A2=cs[tt],r2=rotaAte(EU,A2);if(r2){EU.rota=r2;EU.alvo=A2;ok=true;}}
        EU.pausa=ok?0:2;}
      /* corta caminho: pula pontos da rota quando dá para ir reto até o seguinte */
      while(EU.rota.length>1&&retoFolga(EU,EU.x,EU.y,EU.rota[1][0],EU.rota[1][1],2))EU.rota.shift();}
    var gpv=RanchGamepad.direction(TECLA,TOR?GPZERO:GPFRAME);vx=gpv.x;vy=gpv.y;
    if(vx||vy){EU.rota=[];}else if(EU.rota.length){var p=EU.rota[0],ex=p[0]-EU.x,ey=p[1]-EU.y,ed=Math.hypot(ex,ey);if(ed<.01){EU.rota.shift();}else{vx=ex/ed;vy=ey/ed;}}
    var mv=vx||vy;
    if(mv){var n=Math.hypot(vx,vy),velEu=(!DESC&&!TOR&&!JOGO?87:58)*(VENTOA||1),sp=EU.rota.length?Math.min(ed,velEu*dt):velEu*dt,nx=EU.x+vx/n*sp,ny=EU.y+vy/n*sp;EU.d=dirDe(vx,vy);
      if(!reto(EU,EU.x,EU.y,nx,ny)){var dx_=nx-EU.x,dy_=ny-EU.y;if(Math.abs(dx_)>.05&&reto(EU,EU.x,EU.y,nx,EU.y))ny=EU.y;else if(Math.abs(dy_)>.05&&reto(EU,EU.x,EU.y,EU.x,ny))nx=EU.x;else{nx=EU.x;ny=EU.y;EU.rota=[];}   /* raspou numa quina: escorrega em vez de travar */
        if(EU.rota.length){EU.raspa=(EU.raspa||0)+dt;if(EU.raspa>1.2){EU.raspa=0;EU.rota=[];}}}else EU.raspa=0;
      var vizinhos=proximos(nx,ny,(EU.r+raioMax)*1.15);for(var i=0;i<vizinhos.length;i++){var O=vizinhos[i];if(O===EU||O.fora||O.segue||O.vem||O.brinca||O.cena||O.emCasa&&O.el.style.visibility==='hidden'||O.voa&&O.alt>0||!DESC&&tapaTrilha(O.x,O.y,O.r))continue;var dn=Math.hypot(nx-O.x,ny-O.y);
        if(dn<(EU.r+O.r)*1.15&&dn<Math.hypot(EU.x-O.x,EU.y-O.y)){
          if(!DESC&&EU.rota.length&&EU.desvios<2){
            var meta=EU.rota[EU.rota.length-1];
            if(Math.hypot(meta[0]-O.x,meta[1]-O.y)>(EU.r+O.r)*1.15){
              EU.desvios++;
              var desvio=caminho(EU,meta[0],meta[1],{obst:[{x:O.x,y:O.y,r:(EU.r+O.r)*1.15}]});
              if(desvio.length){EU.rota=desvio;nx=EU.x;ny=EU.y;break;}
            }
          }
          if(DESC&&O!==EU.alvo&&EU.alvo&&EU.rpT<=0){EU.rpT=.4;var nr2=rotaAte(EU,EU.alvo,obstaculosEu(EU.alvo).concat([{x:O.x,y:O.y,r:(EU.r+O.r)*1.25}]));if(nr2){EU.rota=nr2;nx=EU.x;ny=EU.y;break;}}   /* alguém no caminho: refaz a rota contornando */
          if(DESC&&O!==EU.alvo){var px_=-vy/n*sp,py_=vx/n*sp,lado_=((O.x-EU.x)*px_+(O.y-EU.y)*py_)>0?-1:1;   /* desvia para o lado oposto ao do Pokémon */
            var sx_=EU.x+px_*lado_,sy_=EU.y+py_*lado_;if(pode(EU,sx_,sy_)){nx=sx_;ny=sy_;break;}
            nx=EU.x;ny=EU.y;EU.trava=(EU.trava||0)+dt;if(EU.trava>1.5){EU.trava=0;EU.rota=[];EU.pausa=.5;}break;}
          nx=EU.x;ny=EU.y;EU.rota=[];if((O.cd||0)<=0)cutuca(O);break;}}
      if(GEN==='piedro') avancaPiedro(EU,nx,ny);
      else {EU.anda=1;EU.ft+=dt;if(EU.ft>.4/(EU.n[EU.d]||2)){EU.ft=0;EU.f++;}var dst=Math.hypot(nx-EU.x,ny-EU.y),nrun=(typeof TrainerSprites!=='undefined'?TrainerSprites.config(GEN).runCounts[EU.d]:6);EU.spritePhase=dst>.001?((EU.spritePhase||0)+dst/((DESC||TOR||JOGO?58:87)*nrun*.11))%1:0;}
      EU.vx=nx-EU.x;EU.vy=ny-EU.y;EU.x=nx;EU.y=ny;
      if(COMP){var ra=EU.rastro||(EU.rastro=[]),ul=ra[ra.length-1];if(!ul||Math.hypot(ul[0]-nx,ul[1]-ny)>=5)ra.push([nx,ny]);if(ra.length>120)ra.shift();}   /* rastro para o companheiro */
      segueCamera();}
    else{EU.anda=0;EU.f=0;EU.fase=0;EU.spritePhase=0;}
    desenhaEu();
    /* chegou na ponta da trilha: passa para a área vizinha (só depois de se afastar da entrada, e nunca andando para dentro do mapa: tocar na lancha ou no chão, parado na entrada, tirava o treinador dali) */
    var sd=C.saidas||{},perto_=false;
    for(var l in sd){var p=sd[l],dd=Math.hypot(EU.x-p[1],EU.y-p[2]);if(dd<34)perto_=true;
      var na=(l==='L'&&EU.x<18||l==='R'&&EU.x>D.w-18)&&Math.abs(EU.y-p[2])<30||(l==='T'&&EU.y<44||l==='B'&&EU.y>D.h-12)&&Math.abs(EU.x-p[1])<38;
      if(na&&!DESC&&!(JOGO&&JOGO.alvo)&&!(EU.saiu&&performance.now()-EU.saiu<700)&&mv&&(l==='L'?EU.vx<=0:l==='R'?EU.vx>=0:l==='T'?EU.vy<=0:EU.vy>=0)&&(EU.vx||EU.vy||TECLA.l||TECLA.r||TECLA.u||TECLA.d||gpv.x||gpv.y)&&!vaiPraLonge(p)){var volta=C===D.cenas[p[0]]?null:Object.keys(D.cenas).filter(function(k){return D.cenas[k]===C;})[0];TECLA={};abre(p[0],volta);return;}}
    if(!perto_)EU.saiu=0;}
  var KEYS={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d'};
  addEventListener('keydown',function(e){var k=KEYS[e.code];if(!k||!EU||painelAberto())return;var t=e.target;if(t&&(t.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(t.tagName)))return;TECLA[k]=1;e.preventDefault();});
  addEventListener('keyup',function(e){var k=KEYS[e.code];if(k)TECLA[k]=0;});
  addEventListener('blur',function(){TECLA={};});
  var EUB=document.querySelectorAll('.reserva .eu-bt');
  function marcaEu(){EUB.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.eu===GEN);});}
  EUB.forEach(function(b){b.addEventListener('click',function(){if(MJ&&GEN===b.dataset.eu)return;GEN=GEN===b.dataset.eu?null:b.dataset.eu;try{GEN?localStorage.setItem(betaTrainerKey(),GEN):localStorage.removeItem(betaTrainerKey());}catch(e){}marcaEu();criaEu();poeCompanheiro();});});
  try{diarioUI=criaDiario();}catch(e){console.warn('Diário indisponível',e);}
  try{FICHA=criaFichaRancho();}catch(e){console.warn('Ficha indisponível',e);}
  try{expedUI=criaExpedicoesRancho();}catch(e){console.warn('Expedições indisponíveis',e);}
  try{mapaUI=criaMapaRancho();}catch(e){console.warn('Mapa indisponível',e);}
  marcaEu();
  escala();var h=location.hash.slice(1);abre(D.cenas[h]?h:'centro');
  if(DESC)contaV3(null);
  else if(!BETA_MODE){ttFb().then(function(F){F.quem(function(u){porta(u).then(function(abre){if(abre)contaV3(u&&u.uid);});});}).catch(function(){portaMostra();contaV3(null);});setTimeout(function(){if(PORTA_SAI)return;portaMostra();if(!V3ready&&V3pendingUid===undefined&&!NUVEM.uid)contaV3(null);},6000);}
  setInterval(atualizaMundoV3,5000);
  addEventListener('pagehide',function(){fechaDojoManual();posicoesV3();salvaV3();diarioStore.flush();});
  document.addEventListener('visibilitychange',function(){if(document.hidden){posicoesV3();salvaV3();diarioStore.flush();}else if(V3ready){D.mons.forEach(function(m){V3.tick(m,{offline:true,activity:'rest'});});}});
  // Read-only QA, only explicit local preview flag and test host.
  if(QS.has('rancho-teste')&&/^(localhost|127\.0\.0\.1|test\.local)$/.test(location.hostname))window.ranchoV3Teste={gamepad:function(){return Object.assign({},GPFRAME);},roda:function(){return MENU&&{id:MENU.W.m.id,acao:document.activeElement.dataset.gpKey||null,acoes:[].slice.call(MENU.el.querySelectorAll('[data-gp-key]')).map(function(e){return e.dataset.gpKey;})};},rodaReconstroi:function(){if(MENU){MENU.k=null;passoMenu(0);}},torneio:function(){return TOR&&{fase:TOR.f,seu:TOR.E.seu,win:TOR.E.win.slice(),par:TOR.par.slice(),forte:TOR.forte};},tipoEncontro:function(a,b){var A=ws.find(function(W){return W.m.id===a;}),B=ws.find(function(W){return W.m.id===b;});return A&&B&&A!==B?tipoEncontro(A,B):null;},encontro:function(a,b){var A=ws.find(function(W){return W.m.id===a&&!W.fora;}),B=ws.find(function(W){return W.m.id===b&&!W.fora;});if(!V3ready||!A||!B||A===B)return false;encontro(A,B);return true;},avisa:function(t){avisoJogo(t,1);},ocupa:function(i,v){ws.forEach(function(W){if(W.m.id===i)W.treinando=v;});},ficha:function(i){var m=D.mons.filter(function(x){return x.id===i;})[0];return !!(m&&FICHA&&FICHA.abre(m));},morador:function(i){var l=D.mons.filter(function(x){return x.id===i;}),m=l[0],W=ws.filter(function(o){return o.m.id===i;});return m&&{n:l.length,ws:W.length,nm:m.nm||m.r,dex:m.dex||0,a:m.a,nature:m.nature,sh:!!m.sh,am:m.am||[],dr:!!m.dr,ret:m.ret||'',mesmo:!W[0]||W[0].m===m,x:W[0]&&W[0].x,y:W[0]&&W[0].y,alt:W[0]&&W[0].alt,cama:!!(W[0]&&W[0].emCasa),nada:!!(W[0]&&W[0].nada),segue:!!(W[0]&&W[0].segue),visivel:!!(W[0]&&W[0].el.style.visibility!=='hidden'),pos:W[0]&&W[0].el.style.transform,corte:W[0]&&W[0].el.style.clipPath};},cena:function(){return CENA&&{n:CENA.n,t:CENA.t,trocou:!!CENA.trocou};},restos:function(){return camada.querySelectorAll('.evo-vulto').length;},lembrancas:function(){return diarioStore.entries().filter(function(e){return e.type==='evolution';}).map(function(e){return [e.people[0].id,e.from,e.to];});},nuvem:function(){return {estado:NUVEM.estado,chave:NUVEM.chave,parada:NUVEM.parada>Date.now(),texto:nuvemTexto()};},sincroniza:function(le){return nuvemSincroniza(le===false?'sobe':typeof le==='string'?le:'abre');},treina:function(a,b){var q=[a,b].map(function(i){return D.mons.filter(function(x){return x.id===i;})[0];});V3.training(q[0],q[1],3,false);diarioEvento('dojo',q,'dojo',{from:'treino'});return V3.bond(q[0],q[1]).value;},brinca:function(i){var m=D.mons.filter(function(x){return x.id===i;})[0];V3.play(m);return V3.state(m).affinity;},fichaDe:function(i){var m=D.mons.filter(function(x){return x.id===i;})[0];if(!m||!FICHA)return null;FICHA.abre(m);var a=document.querySelector('.fi-card'),h=a&&a.href;FICHA.fecha();return h;},motor:function(){return motorAudio.stats();},relacao:function(a,b){var f=function(i){return {m:D.mons.filter(function(m){return m.id===i;})[0]};},A=f(a),B=f(b);return A.m&&B.m?[A.m.nm||A.m.r,B.m.nm||B.m.r,rival(A,B)?'rival':amigo(A,B)?'amigo':'nada']:null;},snapshot:function(){return V3.snapshot();},scope:function(){return V3scope;},persistence:function(){return {fresh:V3rosterFresh,writable:V3saveWritable};},steps:function(){return stepAudio.stats();},water:function(){return waterAudio.stats();},vai:function(x,y){EU.x=x;EU.y=y;desenhaEu();},poe:function(i,x,y,st,tt,cd){var W=ws.filter(function(O){return !O.eu&&(i?O.m.id===i:!O.m.id);})[0];if(!W||W.est||W.emCasa||W.fora)return false;largaTudo(W);W.x=x;W.y=y;W.alt=0;W.st=st||'para';W.tt=tt==null?60:tt;W.cd=cd||0;folha(W);gradeProxima=null;return true;},nivel:function(){return LEVE;},cenario:function(){return CEN&&{ver:CEN.ver,objs:CEN.objs.length};},pode:function(x,y,r,h){return pode({r:r||6,h:h||30},x,y);},camas:function(){return ws.map(function(W){return {n:W.m.r,casa:W.casa,em:!!W.emCasa};});},alvos:function(){return ALVOS_Q.map(function(A){return [A.tipos[0],A.x,A.y,!!A.quebrado];});},graph:function(){return JSON.parse(JSON.stringify(worldGraph));},visible:function(){return ws.map(function(W){return {id:W.m.id,hidden:!!(W.fora||W.el.style.visibility==='hidden'),x:W.x,y:W.y,state:W.st,trip:W.viagem,follow:!!W.segue,play:!!W.brinca,call:!!W.vem,garden:!!W.jardinando};});},trainer:function(){return EU&&{x:EU.x,y:EU.y,nav:!!EU.nav};},barco:function(){return BARCO&&{x:BARCO.x,y:BARCO.y,ang:BARCO.ang,v:BARCO.v,pil:BARCO.pt,comp:COMP&&{ilhado:!!COMP.ilhado,bordo:!!COMP.bordo,x:Math.round(COMP.x),y:Math.round(COMP.y)}};},navega:navega,molha:molha,segue:function(id){var W=ws.filter(function(O){return O.m.id===id;})[0];if(W)segue(W);return !!(W&&W.segue);},aprende:function(e){return expedDados().then(function(R){return ws.filter(function(W){return !W.eu&&R.elegibilidade(e,expedQuem(W.m)).pode;}).map(function(W){return W.m.id;});});},entrada:function(){return ENTR&&{id:ENTR.e.id,pil:ENTR.pt,d:distEntrada(),comp:COMP&&{id:COMP.m.id,x:COMP.x,y:COMP.y,d:distEu(COMP),st:COMP.st}};},game:function(){return JOGO&&{w:JOGO.w,n:JOGO.n,bx:JOGO.bx,by:JOGO.by};}};
  if(postoQA)window.postoFieldQA={state:function(){return {ready:!!postoReady,active:postoActive,error:postoError,paused:postoPaused,pending:postoPending,weather:CEU&&CEU.tipo,reducedMotion:calmo,area:ATUAL,interior:postoInfo&&postoInfo.interior,painted:postoInfo&&postoInfo.painted.length,material:postoInfo&&postoInfo.playerMaterial,actors:ws.length,player:EU&&{x:EU.x,y:EU.y},frameCache:postoInfo&&postoInfo.frameCache,metrics:{n:postoMetrics.n,total:postoMetrics.total,start:postoMetrics.start,last:postoMetrics.last},physics:postoReady&&postoReady.physicsStats,audio:postoView?postoView.audio.stats:postoInfo&&postoInfo.audio,objectAnimations:postoInfo&&postoInfo.objectAnimations,coverage:postoInfo&&postoInfo.coverage,feedback:postoInfo&&postoInfo.feedback.stats,rainUnderShelter:postoInfo&&postoInfo.rainUnderShelter,fountainGain:postoInfo&&postoInfo.feedback.ambience.waterGain,leafBlits:postoInfo&&postoInfo.list.find(q=>q.id==='player')?.blits.filter(b=>b.sheet==='effects').map(b=>({x:b.dx,y:b.dy,w:b.w,h:b.h,sx:b.sx}))};},place:function(x,y){if(!postoActive||!EU||!postoReady.fits(x,y,7))return false;EU.x=x;EU.y=y;EU.rota=[];desenhaEu();centraEu();return true;}};
  /* Pokémon do time editável (Firebase): os novos ganham folhas montadas aqui mesmo com as sprites do PMD SpriteCollab,
     e as edições trocam apelido e Nature dos que já moram no rancho */
  (function(){if(typeof ttLe!=='function')return;
    function img(src){function decode(url,revoke){return new Promise(function(ok,no){var i=new Image();i.crossOrigin='anonymous';i.onload=function(){if(revoke)URL.revokeObjectURL(url);ok(i);};i.onerror=function(e){if(revoke)URL.revokeObjectURL(url);no(e);};i.src=url;});}
      if(!ttPmdAsset(src))return decode(src,false);
      return ttPmdFetch(src).then(function(r){return r.blob();}).then(function(blob){return decode(URL.createObjectURL(blob),true);});}
    function anims(base){return ttPmdFetch(base+'AnimData.xml').then(function(r){if(!r.ok)throw 0;return r.text();}).then(function(t){var x=new DOMParser().parseFromString(t,'text/xml'),o={};
      [].forEach.call(x.getElementsByTagName('Anim'),function(a){var g=function(n){var e=a.getElementsByTagName(n)[0];return e?e.textContent:null;},n=g('Name');if(g('CopyOf')){o[n]=g('CopyOf');return;}   /* cópia: a imagem é a do original, guardada em [3] */
        o[n]=[+g('FrameWidth'),+g('FrameHeight'),[].map.call(a.getElementsByTagName('Duration'),function(d){return +d.textContent;}),n];});
      Object.keys(o).forEach(function(k){var v=o[k],i=0;while(typeof v==='string'&&i++<9)v=o[v];o[k]=v;});return o;});}
    function pes(cv,fh,fw){var g=cv.getContext('2d'),d=g.getImageData(0,0,cv.width,cv.height).data,r=[],xw=fw||cv.width;
      for(var row=0;row<cv.height/fh;row++){var b=-1;for(var y=row*fh+fh-1;y>=row*fh&&b<0;y--)for(var x=0;x<xw;x++)if(d[(y*cv.width+x)*4+3]){b=y-row*fh;break;}r.push(b<0?0:fh-b-1);}return r;}
    function faixa(im,fh,linhas){var c=document.createElement('canvas');c.width=im.width;c.height=fh*linhas.length;var g=c.getContext('2d');linhas.forEach(function(l,i){g.drawImage(im,0,l*fh,im.width,fh,0,i*fh,im.width,fh);});return c;}
    /* folha avulsa: já vem pronta numa imagem só, no mesmo formato dos moradores antigos */
    function montaAvulsa(p,A){var tp=p.tipos||[],m=Object.assign(JSON.parse(JSON.stringify(A)),{a:p.area,r:(p.apelido?p.apelido+' · ':'')+p.nome,id:'x-'+p._id,ret:ttRetrato(p),dex:+p.dex,nature:p.nature,pe:TT_FAM[p.nature]||p.fam,eq:p.regiao,
        at:[TT_BASE+A.at[0],A.at[1],A.at[2]],gr:'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/'+(+p.dex)+'.ogg'});
      ['nome','sid'].forEach(function(c){delete m[c];});m.tipos=tp;m.tp=tp[0];if(tp.indexOf('dragon')>=0)m.dr=1;
      if(tp[0]==='water'&&p.area==='lago'){m.n=1;m.meio=.35;}else if(tp.indexOf('flying')>=0&&m.f)m.v=1;
      return img(m.at[0]).then(function(){return m;});}
    function monta(p){p=Object.assign({},p,{area:ttAreaValida(p.area)?p.area:ttAreaTipo(p.tipos)});
      return ttAvulsas().then(function(L){var A=L[ttChave(p)];return A?montaAvulsa(p,A):montaPMD(p);}).then(function(m){m.fm=p.fm||'';m._brilha=!!p.shiny;return m;});}   /* a forma decide o que ele aprende (Expedições) */
    function montaPMD(p){var base=ttCorpo(p);
      return anims(base).then(function(A){if(!A.Walk||!A.Idle)throw 0;
        /* as mesmas animações dos moradores antigos: comer, pose e pulo (ações), golpe (batalha) e dor (encontros) */
        var tem=function(l){return l.filter(function(n){return A[n];})[0];},
          EXT=[['Eat','x'],['Pose','x'],['Hop','x']].filter(function(e){return A[e[0]];})
          /* todo Pokémon luta e treina (Bruno, 31/12): sem Attack ou Hurt na folha, vale o golpe parecido que ele tiver e, em último caso, o passo e a pose parada */
          .concat([[tem(['Attack','Strike','Swing','Charge','Shoot','Double','Walk']),'ba'],[tem(['Hurt','Pain','Cringe','Idle']),'hu']]);
        /* voadores novos (Bruno, 30/12: o Charizard voava com a folha de andar): a pose de voo do PMD; Hover inteiro, ou só asa fechada/aberta do FlapAround;
           quem não tem nenhuma das duas voa com a folha de andar */
        /* Charizard e Dragonite só andam: o PMD não tem pose de voo para eles (Bruno, 30/12). Pelo mesmo motivo, os outros voadores sem pose de voo cuja folha de andar é a pé:
           Farfetch'd, Doduo, Dodrio, Scyther, Zapdos de Galar, Hoothoot, Xatu, Gligar, Delibird, Archen, Vullaby, Hawlucha, Rowlet, Dartrix, Oricorio e Cramorant (revisão de 31/12). O Hover do Talonflame é uma pirueta: ele voa com a folha de andar, que já bate as asas */
        var NAOVOA={6:1,83:1,84:1,85:1,123:1,149:1,163:1,178:1,207:1,225:1,566:1,629:1,701:1,722:1,723:1,741:1,845:1};if(+p.dex===145&&p.fm)NAOVOA[145]=1;
        var VNOME=NAOVOA[+p.dex]||+p.dex===663?null:(A.Hover?'Hover':A.FlapAround?'FlapAround':null);
        if((p.tipos||[]).indexOf('flying')>=0&&VNOME&&A[VNOME])EXT.push([VNOME,'f']);
        return Promise.all([img(base+A.Walk[3]+'-Anim.png'),img(base+A.Idle[3]+'-Anim.png'),A.Sleep?img(base+A.Sleep[3]+'-Anim.png').catch(function(){return null;}):null]
          .concat(EXT.map(function(e){return img(base+A[e[0]][3]+'-Anim.png').catch(function(){return null;});}))).then(function(I){
          var W=A.Walk,Id=A.Idle,wc=faixa(I[0],W[1],[0,1,2,3,4,5,6,7].slice(0,I[0].height/W[1])),
            ic=faixa(I[1],Id[1],I[1].height/Id[1]>=8?[1,7,2,6]:[0,0]),zc=I[2]?faixa(I[2],A.Sleep[1],[0]):null,
            fs=[['w',wc,W],['i',ic,Id]].concat(zc?[['z',zc,A.Sleep]]:[]);
          EXT.forEach(function(e,j){var im=I[3+j],X=A[e[0]];if(!im&&e[1]==='ba'){im=I[0];X=W;}if(!im&&e[1]==='hu'){im=I[1];X=Id;}if(!im)return;
            if(e[1]==='f'){var fa=e[0]==='FlapAround',cf=document.createElement('canvas');cf.width=fa?X[0]*2:im.width;cf.height=im.height;cf.getContext('2d').drawImage(im,0,0);
              fs.push(['f',faixa(cf,X[1],im.height/X[1]>=8?[0,1,2,3,4,5,6,7]:[0,0,0,0,0,0,0,0]),fa?[X[0],X[1],[9,9]]:X,true]);return;}fs.push([e[1],faixa(im,X[1],im.height/X[1]>=8?(e[1]==='ba'||e[1]==='hu'?[1,7,2,6]:[1,7]):[0,0]),X,e[0]!=='Eat'&&e[0]!=='Pose']);});
          var at=document.createElement('canvas');at.width=Math.max.apply(null,fs.map(function(f){return f[1].width;}));at.height=fs.reduce(function(t,f){return t+f[1].height;},0);
          var g=at.getContext('2d'),y=0,m={a:p.area,r:(p.apelido?p.apelido+' · ':'')+p.nome,x:[],id:'x-'+p._id,ret:ttRetrato(p),dex:+p.dex,nature:p.nature,pe:TT_FAM[p.nature]||p.fam,eq:p.regiao,k:({149:1.5})[+p.dex]||p.k||1.1};m.diarySpecies=p.nome;if(p.shiny)m.sh=1;
          /* pelo tipo (Bruno, 29/12): Água como tipo principal nada no Lago, com metade do corpo na água; quem é Voador voa */
          if(p.dex)m.gr='https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/'+(+p.dex)+'.ogg';   /* grito pelo número (PokeAPI/cries) */
          var tp=m.tipos=p.tipos||[];m.tp=tp[0];if(tp.indexOf('dragon')>=0)m.dr=1;if(tp[0]==='water'&&p.area==='lago'){m.n=1;m.meio=.35;}else if(tp.indexOf('flying')>=0&&!NAOVOA[+p.dex])m.v=1;
          fs.forEach(function(f){g.drawImage(f[1],0,y);var e=[f[2][0],f[2][1],f[2][2].length,f[2][2],pes(f[1],f[2][1],f[3]?f[2][0]:0),y];if(f[0]==='x')m.x.push(e);else m[f[0]]=e;y+=f[1].height;});
          var d=ic.getContext('2d').getImageData(0,0,Id[0],Id[1]).data,x0=1e9,x1=-1,y0=1e9,y1=-1;
          for(var yy=0;yy<Id[1];yy++)for(var xx=0;xx<Id[0];xx++)if(d[(yy*Id[0]+xx)*4+3]){x0=Math.min(x0,xx);x1=Math.max(x1,xx);y0=Math.min(y0,yy);y1=Math.max(y1,yy);}
          m.ch=y1-y0+1;m.lw=x1-x0+1;
          /* tamanho pela altura da Pokédex, a mesma régua dos moradores antigos, também para baixo (revisão de 31/12: com o piso de 1,1, uns 230 entravam maiores que os moradores).
             O Raichu fica como está (Bruno, 30/12) e o Dragonite tem tamanho próprio */
          var tam=ttEspecies().then(function(L){var e=null;(L||[]).forEach(function(v){if(v[0]===+p.dex&&(!e||(p.fm?v[6]&&String(v[6]).split('/').pop()===String(p.fm).split('/').pop().padStart(4,'0'):!v[6])))e=v;});
            if(e&&e[3]&&!({149:1})[+p.dex])m.k=+p.dex===26&&!p.fm?1.1:ttTamK(e[3]/10,m.ch);}).catch(function(){});
          return tam.then(function(){return new Promise(function(ok){at.toBlob(function(bl){m.at=[URL.createObjectURL(bl),at.width,at.height];ok(m);});});});});});}

    MONTA_CARD=monta;
    function betaTimes(cards){
      var eq=Object.create(null),names={heartgold:'HeartGold',soulsilver:'SoulSilver','firered':'FireRed','leafgreen':'LeafGreen','lets-go-pikachu':"Let's Go, Pikachu!",'lets-go-eevee':"Let's Go, Eevee!",'legends-za':'Legends: Z-A','legends-arceus':'Legends: Arceus',go:'Pokémon GO',champions:'Pokémon Champions'};
      cards.forEach(function(card){
        var name=names[card.gameId]||String(card.gameId).split('-').map(function(p){return p.charAt(0).toUpperCase()+p.slice(1);}).join(' ');
        BetaNames[card.id]=name;
        eq[card.id]={n:name,m:[]};
      });
      return eq;
    }
    /* Beta residents: accept authenticated private cards only. A switch or
       logout hides the old ranch and returns to the catalog before any new
       data can be rendered or saved under another account. */
    function betaPrivate(){
      return new Promise(function(ok,no){
        var started=false;
        if(!window.PokeRanchBeta)return no(new Error('Adaptador do beta indisponível. Recarregue a página.'));
        PokeRanchBeta.onAuth(function(user,error){
          if(BetaExiting)return;
          if(error){if(!started)no(error);else betaExit();return;}
          if(!user){betaExit();if(!started)no(new Error('Entre com sua conta Google.'));return;}
          if(BetaUID&&BetaUID!==user.uid){betaExit();return;}
          if(started)return;
          started=true;BetaUID=user.uid;
          (typeof PokeRanchBeta.linked==='function'?PokeRanchBeta.linked().catch(function(){return false;}):Promise.resolve(false)).then(function(mesma){
            if(BetaExiting)return;
            if(mesma){BetaExiting=true;betaNotice('Abrindo o seu rancho…');var q=new URLSearchParams(location.search);q.delete('beta');q.set('conta','beta');location.replace(u+'rancho.html?'+q+location.hash);return;}
            entra(user);
          });
        });
        function entra(user){
          var profile=document.querySelector('.reserva .perfil');
          if(profile)profile.textContent=user.displayName||'Seu rancho';
          try{GEN=localStorage.getItem(betaTrainerKey());if(GEN!=='hajime'&&GEN!=='solana')GEN='hajime';localStorage.setItem(betaTrainerKey(),GEN);}catch(e){GEN='hajime';}
          marcaEu();criaEu();
          PokeRanchBeta.ranchRoster().then(function(data){
            if(BetaExiting||data.uid!==BetaUID)throw new Error('A conta mudou.');
            var eq=betaTimes(data.cards);
            var pair=[data.rows,[]];pair.fresh=true;
            contaV3('beta:'+BetaUID);
            ok({pair:pair,teams:eq});
          }).catch(no);
        }
      });
    }
    function betaLoadSprites(list,fn){
      var out=new Array(list.length),i=0,done=0;
      function worker(){var at=i++;
        if(BetaExiting||at>=list.length)return Promise.resolve();
        return Promise.resolve(fn(list[at])).then(function(m){out[at]=m;done++;if(!BetaExiting)betaNotice('Carregando seus Pokémon… '+done+' / '+list.length);return worker();});
      }
      return Promise.all(Array.from({length:Math.min(5,list.length)},worker)).then(function(){if(BetaExiting)throw new Error('A conta mudou.');return out;});
    }
    // Some catalog forms have no full PMD walk sheet. Use an actual game sprite
    // as the visual fallback, not a skipped resident. If remote art is offline,
    // keep an identified neutral placeholder with the full gameplay identity.
    function betaFallback(p){
      var sources=[ttSprite3(p,p.shiny?'ani-shiny':'ani')];
      if(!p.fm)sources.push('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'+(p.shiny?'shiny/':'')+(+p.dex)+'.png');
      function tryImg(i){return i>=sources.length?Promise.resolve(null):img(sources[i]).catch(function(){return tryImg(i+1);});}
      return tryImg(0).then(function(im){
        var c=document.createElement('canvas'),g=c.getContext('2d'),W=48,H=48,ch=22,lw=22,ret=im?im.src:null;
        c.width=W;c.height=H*12;g.imageSmoothingEnabled=false;
        var one=document.createElement('canvas'),og=one.getContext('2d');one.width=W;one.height=H;og.imageSmoothingEnabled=false;
        if(im)try{
          // Crop transparent margins for native-looking, nearest-neighbor sprite.
          var raw=document.createElement('canvas');raw.width=im.naturalWidth;raw.height=im.naturalHeight;
          var rg=raw.getContext('2d');rg.drawImage(im,0,0);var d=rg.getImageData(0,0,raw.width,raw.height).data,x0=raw.width,y0=raw.height,x1=-1,y1=-1;
          for(var y=0;y<raw.height;y++)for(var x=0;x<raw.width;x++)if(d[(y*raw.width+x)*4+3]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
          if(x1>=x0&&y1>=y0){
            var sw=x1-x0+1,sh=y1-y0+1,k=Math.min(1,44/sw,43/sh);lw=Math.max(1,Math.round(sw*k));ch=Math.max(1,Math.round(sh*k));
            og.drawImage(raw,x0,y0,sw,sh,Math.floor((W-lw)/2),H-ch-3,lw,ch);
          }else im=null;
        }catch(e){im=null;}
        if(!im){
          ret=null;og.fillStyle='#547067';og.fillRect(13,22,22,22);og.fillStyle='#a4c0ae';og.fillRect(16,25,16,16);og.fillStyle='#244b42';og.font='bold 14px monospace';og.textAlign='center';og.fillText('?',24,38);
        }
        for(var row=0;row<12;row++){
          g.save();
          if(row===5||row===6||row===7||row===9||row===11){g.translate(W,row*H);g.scale(-1,1);g.drawImage(one,0,0);}else g.drawImage(one,0,row*H);
          g.restore();
        }
        var w=[W,H,1,[12],Array(8).fill(3),0],idle=[W,H,1,[12],Array(4).fill(3),H*8];
        var m={a:p.area,r:(p.apelido?p.apelido+' · ':'')+p.nome,id:'x-'+p._id,ret:ret||ttRetrato(p),dex:+p.dex,nature:p.nature,pe:TT_FAM[p.nature]||'ge',eq:p.regiao,k:1,diarySpecies:p.nome,tipos:p.tipos,tp:p.tipos[0],fm:p.fm||'',w:w,i:idle,ba:idle.slice(),hu:idle.slice(),x:[],ch:ch,lw:lw};
        if(p.shiny)m.sh=1;if(p.tipos.indexOf('dragon')>=0)m.dr=1;
        if(p.tipos[0]==='water'&&p.area==='lago'){m.n=1;m.meio=.35;}
        m._betaPlaceholder=!im;
        m.gr='https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/'+(+p.dex)+'.ogg';
        return ttEspecies().then(function(L){var sp=L.find(function(x){return x[0]===+p.dex&&(x[6]||'')===(p.fm||'');});if(sp&&sp[3])m.k=ttTamK(sp[3]/10,ch);}).catch(function(){}).then(function(){return new Promise(function(ok,no){c.toBlob(function(blob){if(!blob)return no(new Error('Sprite indisponível.'));m.at=[URL.createObjectURL(blob),c.width,c.height];ok(m);});});});
      });
    }
    var betaSheets=new Map();
    function betaMonta(p){
      // Share only public sprite art for duplicate species in the same habitat;
      // no personality, id, nickname or account state is reused.
      var key=[p.dex,p.fm||'',!!p.shiny,p.area].join('|'),sheet=betaSheets.get(key);
      if(!sheet){
        sheet=monta(p).then(function(m){if(!m.ret)m.ret=ttRetrato(p);return m;}).catch(function(){return betaFallback(p);});
        betaSheets.set(key,sheet);
      }
      return sheet.then(function(m){return Object.assign({},m,{a:p.area,r:(p.apelido?p.apelido+' · ':'')+p.nome,id:'x-'+p._id,dex:+p.dex,diarySpecies:p.nome,nature:p.nature,pe:TT_FAM[p.nature]||'ge',eq:p.regiao});});
    }
    /* os cards criados no beta por quem tem a conta vinculada; sem login, sem rede ou com outra conta, o rancho abre como sempre */
    function vincRows(){
      var vazio={rows:[],teams:{}};if(!VINC)return Promise.resolve(vazio);
      return new Promise(function(ok){
        var uid,pronto=false,t=setTimeout(function(){fim(vazio);},8000);
        function fim(v){if(pronto)return;pronto=true;clearTimeout(t);ok(v);}
        PokeRanchBeta.onAuth(function(user,error){
          var novo=!error&&user?user.uid:null;
          if(uid!==undefined)return;   /* saiu ou trocou de conta: porta() tira esta página da tela */
          uid=novo;if(!uid)return fim(vazio);
          PokeRanchBeta.linked().then(function(sim){if(!sim)return fim(vazio);return PokeRanchBeta.ranchRoster().then(function(d){if(!pronto)fim({rows:d.rows,teams:betaTimes(d.cards)});});})
            .catch(function(e){console.warn('Cards do beta indisponíveis',e);fim(vazio);});
        });
      });
    }
    var TDX=BETA_MODE?null:(location.search.match(/[?&]tt-dex=(\d+)/)||[])[1];   /* teste: simula um Pokémon novo no rancho */
    var privateBeta=BETA_MODE?betaPrivate():null;
    var VINC_P=vincRows();
    var EQ_P=BETA_MODE?privateBeta.then(function(data){return data.teams;}):fetch(u+'equipes.json').then(function(x){if(!x.ok)throw 0;return x.json();}).catch(function(){return {};});   /* times dos cards, gerado por tools/equipes.py */
    Promise.all([BETA_MODE?privateBeta.then(function(data){return data.pair;}):ttRoster(),ttAvulsas(),EQ_P,VINC_P]).then(function(result){var doBeta=result[3];var r=[result[0][0],result[0][1],result[1],result[2]],muda={};V3rosterFresh=result[0].fresh;
      if(BETA_MODE){
        return betaLoadSprites(r[0],betaMonta).then(function(ms){
          if(BetaExiting)throw new Error('A conta mudou.');
          D.mons=D.mons.filter(function(m){return !!m.npc;}).concat(ms);
          montaTimes(r[3],[],r[0]);
        });
      }
      function marcaHabitat(m,destino){muda[m.a]=1;if(ttAreaValida(destino))muda[destino]=1;
        Object.keys(D.cenas).forEach(function(k){if((D.cenas[k].baias||[]).some(function(b){return b[0]===m.r;}))muda[k]=1;});}
      function mudaHabitat(m,destino){if(!ttPodeMudarHabitat(m,destino)||destino===m.a)return;
        marcaHabitat(m,destino);m.a=destino;m._habMoved=true;}
      var TTP=(location.search.match(/[?&]tt-tipo=([a-z,]+)/)||[])[1];
      if(TDX)r[0].push({_id:'teste',fm:(location.search.match(/[?&]tt-fm=([a-z0-9]+)/)||[])[1],dex:+TDX,nome:'Teste',apelido:'Teste',area:TTP?(TT_AREA[TTP.split(',')[0]]||'campo'):ATUAL||'centro',tipos:TTP?TTP.split(','):[],fam:'ag',regiao:'kanto',f:15,k:1.2});
      /* liga a edição do card ao morador do rancho: sem diferença de maiúsculas (ZYGARDE / Zygarde 10% Forme),
         dupla no mesmo lugar ("Quixote e Elfya") e quem evoluiu no rancho (Carvanha virou Sharpedo, Tirtouga virou Carracosta) */
      r[0].concat(r[1]).forEach(function(e){if(e.dex&&r[2][ttChave(e)])e.f=(+e.f||0)|1;});   /* salvo antes de a folha existir */
      var ALIAS={carvanha:'sharpedo',tirtouga:'carracosta'};
      r[1].forEach(function(e){if(!e.original)return;var o=ttSlug(e.original),o2=ALIAS[o]||o;D.mons.forEach(function(m){if(m.npc||m.eq!==e.regiao)return;
        var ps=m._ps||(m._ps=m.r.split(' · ')[0].split(' e ')),k=-1;
        ps.forEach(function(p,j){var t=ttSlug(p);if(t===o||t===o2||t.indexOf(o+'-')===0)k=j;});if(k<0)return;
        if(e.oculto){m._fora=(m._fora||0)+1;if(m._fora>=ps.length)m.fora=1;}
        else if(e.dex&&ps.length===1&&(e.f&1)){m.evo=e;marcaHabitat(m,e.area);}   /* evolui com o mesmo ID; destino escolhido no card */
        else{if(e.apelido&&ttSlug(e.apelido)!==o)ps[k]=e.apelido;var resto=m.r.split(' · ').slice(1).join(' · ');m.nm=ps.join(' e ')+(resto?' · '+resto:'');if(TT_NATURES.indexOf(e.nature)>=0){m.nature=e.nature;m.pe=TT_FAM[e.nature];}else if(e.fam){m.pe=e.fam;delete m.nature;}mudaHabitat(m,e.area);}
        muda[m.a]=1;});});
      D.mons=D.mons.filter(function(m){return !m.fora;});
      var evos=D.mons.filter(function(m){return m.evo;}).map(function(m){var e=m.evo;delete m.evo;
        var destino=ttAreaValida(e.area)?e.area:m.a;
        return monta({_id:'evo-'+(m.id||ttSlug(m.r)),dex:e.dex,nome:e.nome,apelido:e.apelido||m.r.split(' · ')[0],area:destino,tipos:e.tipos,nature:e.nature||(e.fam&&e.fam!==m.pe?undefined:m.nature),fam:e.fam||m.pe,regiao:m.eq,f:e.f,fm:e.fm,k:m.k||1.1,shiny:e.shiny})
          .then(function(n){n.r=m.r;n.nm=e.apelido===e.nome?e.nome:(e.apelido||m.r.split(' · ')[0])+' · '+e.nome;n._diaryEvo=true;n.diarySpecies=e.nome;['id','am','ri','dr'].forEach(function(c){if(m[c]!==undefined)n[c]=m[c];});   /* quem evolui continua o mesmo morador: mesmas amizades, rivalidades e vínculos (Bruno, 30/12) */
            if(destino!==m.a||m._habMoved)n._habMoved=true;
            var i=D.mons.indexOf(m);if(i>=0)D.mons[i]=n;}).catch(function(){m._diaryUncertain=true;});});
      if(doBeta.rows.length)evos.push(betaLoadSprites(doBeta.rows,betaMonta).then(function(ms){ms.forEach(function(m){D.mons.push(m);muda[m.a]=1;});}).catch(function(e){console.warn('Cards do beta indisponíveis',e);}));
      return Promise.all(evos.concat(r[0].filter(function(p){return p.f&1;}).map(function(p){return monta(p).then(function(m){D.mons.push(m);muda[m.a]=1;}).catch(function(){});}))).then(function(){
        try{montaTimes(Object.assign({},r[3],doBeta.teams),r[1],r[0].concat(doBeta.rows));}catch(e){console.warn('Times indisponíveis',e);}
        if(ATUAL&&(muda[ATUAL]||ATUAL==='centro')&&Object.keys(muda).length){var euAntes=EU&&{x:EU.x,y:EU.y,d:EU.d};abre(ATUAL);
          if(euAntes&&EU&&pode(EU,euAntes.x,euAntes.y)){EU.x=euAntes.x;EU.y=euAntes.y;EU.d=euAntes.d;desenhaEu();poeCompanheiro();centraEu();}}});}).catch(function(error){V3rosterFresh=false;if(BETA_MODE){BetaFailed=true;if(!BetaExiting)betaNotice((navigator.onLine===false||error instanceof TypeError?'Sem internet para abrir o seu rancho.':error&&error.message||'Não foi possível carregar o seu rancho.')+' O progresso anterior não foi alterado.',true);}}).finally(function(){
      if(BETA_MODE&&(BetaFailed||BetaExiting||!V3rosterFresh))return;
      V3rosterReady=true;
      if(V3pendingUid!==undefined){var uid=V3pendingUid;V3pendingUid=undefined;contaV3(uid);}
      if(BETA_MODE){
        if(BetaMain){BetaMain.inert=false;BetaMain.removeAttribute('aria-busy');}
        var count=D.mons.filter(function(m){return !m.npc;}).length;
        var placeholders=D.mons.filter(function(m){return !!m._betaPlaceholder;}).length;
        if(placeholders)betaNotice('Não foi possível carregar '+placeholders+' sprite(s). Seus Pokémon continuam registrados; tente recarregar a página.');
        else if(count)BetaStatus.hidden=true;
        else betaNotice('Seu rancho está vazio. Crie um Trainer Card e adicione seus Pokémon.');
        /* no celular o aviso fica por cima do mapa: some sozinho depois de lido */
        if(!BetaStatus.hidden&&document.documentElement.classList.contains('modo-jogo'))setTimeout(function(){BetaStatus.hidden=true;},8000);
        escala();
      }
    });
  })();
  if(DESC){var ORD=[].map.call(document.querySelectorAll('.reserva .ir'),function(b){return b.dataset.ir;}).filter(function(n){return n!=='celeiro'&&D.cenas[n];}),
      SEG=Math.max(10,+(new URLSearchParams(location.search).get('t'))||45),ia=Math.max(0,ORD.indexOf(location.hash.slice(1))),II=new URLSearchParams(location.search).get('i');
    if(II!==null&&ORD.length){ia=(+II||0)%ORD.length;abre(ORD[ia]);escala();}   /* uma tela de cada vez com outro mapa (descanso em 2 monitores) */

    addEventListener('resize',escala);var lw0=0,lh0=0;setInterval(function(){if(VW()!==lw0||VH()!==lh0){lw0=VW();lh0=VH();escala();}},500);   /* no Lively a janela muda de tamanho sem avisar */
    /* à noite o Celeiro aparece uma troca sim, outra não, e cada monitor na sua vez, para os dois não mostrarem o Celeiro juntos (Bruno, 29/12) */
    var vez=0,par=(+II||0)%2,warmMap=null,warmPromise=null;
    function proximoDescanso(){return CEU&&CEU.dormir&&D.cenas.celeiro&&(vez+1)%2===par&&ATUAL!=='celeiro'?'celeiro':ORD[(ia+1)%ORD.length];}
    function aquece(nome){if(warmMap!==nome||!warmPromise){warmMap=nome;warmPromise=precarrega(nome);}return warmPromise;}
    function agendaAquecimento(){setTimeout(function(){aquece(proximoDescanso());},Math.max(0,(SEG-10)*1000));}
    agendaAquecimento();
    /* Só o mapa seguinte é aquecido, antes da transição; deadline preservado. */
    setInterval(function(){var prox=proximoDescanso();vez++;if(prox!=='celeiro')ia=(ia+1)%ORD.length;
      var ja=false,vai=function(){if(ja)return;ja=true;mapa.style.opacity='0';setTimeout(function(){abre(prox);escala();mapa.style.opacity='1';},900);};
      aquece(prox).then(vai);setTimeout(vai,8000);agendaAquecimento();},SEG*1000);}
  // Keep player input/render up to 60 Hz; residents and weather need fewer updates
  // at pixel-art walking speeds. Accumulated dt preserves actual world speed.
  /* celular fraco: se a animação ficar abaixo de ~26 quadros por segundo por uns segundos, o enfeite alivia sozinho
     (árvores e clima mais espaçados e, no segundo passo, a noite sem mistura de cores). Ninguém some do mapa. ?leve=0, 1 ou 2 fixa. */
  var MD=0,MT0=0,MC=0,FIXO=QS.get('leve');
  function nivel(n){LEVE=n;document.documentElement.classList.toggle('leve',n>0);document.documentElement.classList.toggle('leve2',n>1);if(CEU&&CEU.pinta)CEU.pinta();}
  if(FIXO!==null)nivel(Math.max(0,Math.min(2,+FIXO||0)));
  /* água rasa (desenho do Bruno, 30/12): metade da perna some e dois anéis de água abraçam as pernas, por trás e pela frente */
  /* o anel fica sob o cenário (some atrás das copas); nos Pokémon largos vão dois lado a lado, sempre na peça original do PMD, sem ampliar os pixels */
  var VAU=null;
  function vadeia(t){if(!VAU){VAU=new Image();VAU.src=u+'img/reserva/fx/agua.png?v=1';}
    var fr=calmo||LEVE>1?1:Math.floor(t/400)%3;for(var i=0;i<ws.length;i++){var W=ws[i];if(W.bordo)continue;var lado=W.eu?0:(W.m.lw||20)*(W.m.k||1)*.3;
      var m=(MF!==MA||W.atRaso)&&!W.nada&&!W.nav&&!W.pulo&&!(W.cena&&W.alt>0)&&!W.fora&&!W.emCasa&&!(W.voa&&W.alt>0)&&!W.m.sub&&W.el.style.visibility!=='hidden'&&molha(W.x,W.y-1)&&(!lado||molha(W.x-lado,W.y-1)&&molha(W.x+lado,W.y-1));
      if(!m){if(W.raso){W.raso=0;W.el.style.clipPath='';W.sfQ=null;if(W.vau)W.vau.style.display='none';W.renderY=null;W.eu?desenhaEu():desenha(W);}continue;}
      var k=W.eu?(W.renderNovo?1:EUK):W.m.k||1,o=W.eu?(W.renderNovo?4:0):W.s[4][W.lin===8?W.d:W.lin===2?W.lado+(W.perfil&&W.s[4].length>=4?2:0):0]||0,corte=W.eu?5:Math.max(2,Math.min(9,Math.round((W.m.ch||24)*.17)));
      if(!W.vau){W.vau=document.createElement('canvas');W.vau.className='vau';W.vaL=Math.round((W.m.lw||20)*k*.95)+6;if(W.eu||W.vaL<36)W.vaL=24;W.vau.width=W.vaL;W.vau.height=10;W.vaF=-1;}
      if(W.vaF!==fr&&VAU.naturalWidth){W.vaF=fr;var g=W.vau.getContext('2d'),L=W.vaL;g.imageSmoothingEnabled=false;g.clearRect(0,0,L,10);for(var a=0;a<=L-24;a+=Math.max(1,L-24))g.drawImage(VAU,fr*24,0,24,10,a,0,24,10);}
      if(W.vau.parentNode!==camada)camada.appendChild(W.vau);
      if(!W.raso||W.rasoC!==o+corte){if(!W.raso)W.vau.style.display='';W.raso=Math.round(corte*k*.6);W.rasoC=o+corte;W.el.style.clipPath='inset(-300px -300px '+(o+corte)+'px -300px)';W.renderY=null;W.eu?desenhaEu():desenha(W);}
      var x=Math.round(W.x-W.vaL/2),y=Math.round(W.y-corte*k+W.raso-4);
      if(W.vaX!==x||W.vaY!==y){W.vaX=x;W.vaY=y;W.vau.style.transform='translate3d('+x+'px,'+y+'px,0)';}
      }}
  /* ?medir: mostra no canto os quadros por segundo reais e o nível de leveza (para testar em celulares) */
  var MEDIR=QS.has('medir')?{t:performance.now(),n:0,pior:0,u:0,el:null,c:{}}:null;

  function medidor(){var a=performance.now();if(MEDIR.u)MEDIR.pior=Math.max(MEDIR.pior,a-MEDIR.u);MEDIR.u=a;MEDIR.n++;if(a-MEDIR.t<1000)return;
    if(!MEDIR.el){MEDIR.el=document.createElement('div');MEDIR.el.className='medidor';box.parentNode.appendChild(MEDIR.el);}
    var ms=Object.keys(MEDIR.c).map(function(k){return [k,MEDIR.c[k]/Math.max(1,MEDIR.n)];}).sort(function(x,y){return y[1]-x[1];}),js=ms.reduce(function(q,x){return q+x[1];},0);MEDIR.c={};
    MEDIR.el.textContent=Math.round(MEDIR.n*1000/(a-MEDIR.t))+' fps · código '+js.toFixed(1)+' ms/quadro ('+ms.slice(0,4).map(function(x){return x[0]+' '+x[1].toFixed(1);}).join(', ')+') · pior quadro '+Math.round(MEDIR.pior)+' ms · leveza '+LEVE+' · '+ws.length+' no mapa · '+document.getElementsByTagName('*').length+' elementos'+(ERROS.length?' · '+ERROS.length+' erros: '+ERROS.slice(-4).join(' ‖ '):'');MEDIR.t=a;MEDIR.n=0;MEDIR.pior=0;}
  function mede(dt){if(FIXO!==null||LEVE>1)return;MT0+=dt;if(MT0<3)return;MD+=dt;MC++;if(MD<4)return;var fps=MC/MD;MD=0;MC=0;if(fps<26){nivel(LEVE+1);MT0=0;}}
  var t0=performance.now(),npcAcc=0,weatherAcc=0,simCost=0,simSerial=sceneSerial,gardenAcc=0;
  (function loop(t){requestAnimationFrame(loop);
    if(document.hidden||DOJO_MANUAL||EXPL&&EXPL.dentro){postoPause();gpPausa();if(EU)EU.spriteClock=null;t0=t;npcAcc=weatherAcc=gardenAcc=0;return;}   /* dentro de uma expedição o rancho espera */
    /* no descanso/papel de parede e nos celulares que já pediram leveza, 30 quadros por segundo bastam: metade do trabalho para a tela (Bruno, 31/12: otimizar) */
    if(t-t0<(DESC||LEVE?30:14))return;var dt=Math.min(.1,(t-t0)/1000);t0=t;
    if(simSerial!==sceneSerial){simSerial=sceneSerial;npcAcc=weatherAcc=0;simCost=0;}
    npcAcc=Math.min(.1,npcAcc+dt);weatherAcc=Math.min(.1,weatherAcc+dt);
    var npcDelay=LEVE>1||ws.length>200||simCost>12?.064:LEVE||ws.length>96||simCost>7?.047:.030;
    var due=npcAcc>=npcDelay;
    if(due||!gradeProxima)indexaProximos();
    var _m=MEDIR?performance.now():0;function _c(k){if(!MEDIR)return;var n=performance.now();MEDIR.c[k]=(MEDIR.c[k]||0)+n-_m;_m=n;}
    stepAudio.begin();
    var euPasso=EU,euX=euPasso&&euPasso.x,euY=euPasso&&euPasso.y,euChao=SOM&&stepAudio.eligible(euPasso);
    try{var euX0=EU?EU.x:0,euY0=EU?EU.y:0,comp0=COMP;try{passoGamepad();}catch(er){GPFRAME=GPZERO;if(GP)try{GP.dispose();}catch(_){}GP=null;console.warn('Controle indisponível; teclado e toque continuam.',er);}andaEu(dt);passeiaJunto(comp0,euX0,euY0,dt);if(SOM&&!postoActive&&EU&&EU===euPasso)stepAudio.observe(EU,euX,euY,euChao,dt,t);}catch(er){console.error(er);}
    if(simSerial!==sceneSerial){npcAcc=weatherAcc=0;simSerial=sceneSerial;diarioPasso=null;return;}
    if(COMP)try{diarioCaminha(euPasso,euX,euY,dt);}catch(e){}else if(diarioPasso)diarioPasso=null;
    _c('eu');if(DESC&&(D.w*S>VW()+1||D.h*S>VH()+1))panDescanso(dt);
    try{passoAgua(t);pintaCenario(t);ALVOS_Q.forEach(frenteAlvo);if(EU)frenteDe(EU);if(BARCO)frente(EU&&EU.nav?(BARCO.F=BARCO.F||{el:BARCO.tr}):BARCO,BARCO.x-38,BARCO.y-46,BARCO.x+38,BARCO.y+38,BARCO.pz+(EU&&EU.nav?2:0));if(BARCO&&BARCO.F)escondeFrente(EU&&EU.nav?BARCO:BARCO.F);}catch(er){console.error(er);}
    _c('cenario');if(MA&&(MF!==MA||CENA&&CENA.agua))vadeia(t);_c('agua');
    mede(dt);if(MEDIR)medidor();
    if(weatherAcc>=(LEVE?.09:ws.length>200||simCost>12?.064:.030)){try{CEU&&CEU.passo(weatherAcc);}catch(er){console.error(er);}weatherAcc=0;}
    _c('clima');if(due){var dtn=npcAcc,started=performance.now();npcAcc=0;BUSCAS=0;
      for(var i=0;i<ws.length;i++){var W=ws[i];if(W.eu)continue;
        var passoX=W.x,passoY=W.y,passoChao=SOM&&stepAudio.eligible(W);
        try{passo(W,dtn);if(SOM&&!postoActive)stepAudio.observe(W,passoX,passoY,passoChao,dtn,t);
          if(W.voa||W.x>vx0-80&&W.x<vx0+vw+80&&W.y>vy0-80&&W.y<vy0+vh+120){desenha(W);frenteDe(W);}else{escondeFrente(W);tiraSurfe(W);}}
        catch(er){if(!W.erro){W.erro=1;console.error(er);}W.st='para';W.viagem=null;W.finalCombate=null;W.tt=2;W.q=[];try{folha(W);}catch(e2){}}}
      simCost=simCost*.9+(performance.now()-started)*.1;
      for(var j=ws.length-1;j>=0;j--)if(ws[j].partiuV3)removeMoradorV3(ws[j]);
    }
    _c('pokemon');if(postoActive)postoDraw(t);else{stepAudio.flush(t);waterAudio.update(t);}motorAudio.update(t);_c('som');
    try{passoG(dt);passoJogo(dt);passoMenu(dt);passoTorneio(dt);passoBarco();passoEntrada();if(ATUAL==='jardim'){gardenAcc+=dt;if(gardenAcc>=.25){gardenTick(gardenAcc);gardenAcc=0;}}else gardenAcc=0;}catch(er){console.error(er);acabaJogo();fechaMenu();paraT();}
    _c('jogo');
    try{lembraTick(dt);}catch(er){console.error(er);LEM.t=60;}
    try{cenaTick(dt);passoFx(dt);}catch(er){console.error(er);limpaCenas(0,1);}
    _c('cenas');
  })(t0);
})();
(function(){
  var dd=document.getElementById('time-dados');if(!dd)return;
  var INFO=JSON.parse(dd.textContent),REG=INFO.r,boards=[].slice.call(document.querySelectorAll('section#card,section#hof'));if(!boards.length)return;
  var QUEM=null,TESTE=/[?&]tt-teste/.test(location.search),ADD=[],ED={},EDITOR=TESTE;
  /* o nome fica no último filho: em alguns cards há a Mega Stone entre o retrato e o nome */
  function lab(s){return s.lastElementChild;}
  function slots(b){return [].slice.call(b.querySelectorAll('div[style^="width:136px;display:flex;flex-direction:column"]'));}
  function hofs(b){return [].slice.call(b.querySelectorAll('div[style*="justify-content:space-between;align-items:flex-end"] > div, div[style*="justify-content:space-around;align-items:flex-end"] > div'));}
  var VAZIO='<div style="width:120px;height:120px;display:flex;align-items:center;justify-content:center;font-size:48px;color:#5878C0">?</div>';
  /* guarda o estado original de cada quadradinho, para refazer o card do zero a cada mudança */
  /* a lista de quadradinhos é guardada uma vez só: mexer no style muda o texto do atributo e a busca por ele deixa de achar (era o bug do Spyro sumindo) */
  boards.forEach(function(b){b._L=slots(b);b._H=hofs(b);slots(b).forEach(function(s){var l=lab(s);s._w=s.firstElementChild.innerHTML;s._l=l.textContent;s._ls=l.getAttribute('style');s._cheio=!!s.firstElementChild.querySelector('img.pk');
      s._st=s.getAttribute('style');s._html=s.innerHTML;s._win=s.firstElementChild.cloneNode(false).outerHTML;s._lab=l.cloneNode(false).outerHTML;});
    hofs(b).forEach(function(h){h._h=h.innerHTML;h._s=h.getAttribute('style');});});
  var PARTY=document.querySelector('#pokemon .party'),CONT=document.querySelector('#pokemon h2 b');
  var MONS=PARTY?[].slice.call(PARTY.querySelectorAll('.mon')).map(function(m){var b=m.querySelector('.bar b'),y=m.querySelector('.say');return {el:m,ape:b?b.textContent:'',say:y?y.textContent:''};}):[],CONT0=CONT?+CONT.textContent:0;
  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function secao(){if(!PARTY)return;
    [].slice.call(PARTY.querySelectorAll('.mon.tt-novo')).forEach(function(m){m.remove();});var n=CONT0;
    MONS.forEach(function(o){var e=ED[ttSlug(o.ape)],b=o.el.querySelector('.bar b'),y=o.el.querySelector('.say');o.el.style.display='';if(b)b.textContent=o.ape;if(y)y.textContent=o.say;
      var sp=o.el.querySelector('.spr'),es=o.el.querySelector('.bar span:not(.chips)');if(sp){if(o.sp===undefined){o.sp=sp.innerHTML;o.es=es?es.textContent:'';}sp.innerHTML=o.sp;if(es)es.textContent=o.es;}
      if(!e)return;if(e.oculto){o.el.style.display='none';n--;return;}if(b&&e.apelido)b.textContent=e.apelido;if(y&&e.ins)y.textContent=e.ins;
      if(e.dex&&sp){var pe={dex:e.dex,sid:e.sid,f:e.f,fm:e.fm,shiny:e.shiny!==undefined?!!e.shiny:/alt="Shiny /.test(o.sp)},pa=(INFO.d3?'ani':'gen5ani')+(pe.shiny?'-shiny':'');
        sp.innerHTML='<img src="'+ttSprite3(pe,pa)+'" alt="'+esc((pe.shiny?'Shiny ':'')+e.nome)+'" loading="lazy" style="image-rendering:pixelated;max-width:130px;max-height:124px" onerror="this.src=\''+ttRetrato(pe)+'\';this.style.width=\'96px\'">';if(es)es.textContent=e.nome;}});
    ADD.forEach(function(p){var pasta=(INFO.d3?'ani':'gen5ani')+(p.shiny?'-shiny':''),d=document.createElement('div');d.className='mon reveal in tt-novo';
      d.innerHTML='<div class="spr"><img src="'+ttSprite3(p,pasta)+'" alt="'+esc((p.shiny?'Shiny ':'')+p.nome)+'" loading="lazy" style="image-rendering:pixelated;max-width:130px;max-height:124px" onerror="this.src=\''+ttRetrato(p)+'\';this.style.width=\'96px\'"></div>'+
        '<div class="bar">'+(p.shiny?'<span class=chips><i class="chip sh">Shiny</i></span>':'')+'<b>'+esc(p.apelido||p.nome)+'</b><span>'+esc(p.nome)+'</span></div>'+(p.ins?'<p class="say">'+esc(p.ins)+'</p>':'');
      PARTY.appendChild(d);n++;});
    if(CONT)CONT.textContent=n;}
  function shinyOrig(s){return /<img class="pk"[^>]*alt="Shiny /.test(s._html||'');}
  function evoP(e,s){return {dex:e.dex,nome:e.nome,sid:e.sid,f:e.f,fm:e.fm,shiny:e.shiny!==undefined?e.shiny:shinyOrig(s)};}
  function ultimo(l){var u=-1;l.forEach(function(s,i){if(s._cheio)u=i;});return u;}
  function rotulo(s,t,cinza){var l=lab(s);l.textContent=t;l.setAttribute('style',(s._ls||'').replace(/;?color:#8098D0/,'')+(cinza?';color:#8098D0':';white-space:nowrap'));}
  /* cria quadradinhos que faltam (até 12), copiando o último; no Hall of Fame entram na mesma fileira */
  function extra(L,H,quer){
    while(L.length<quer){var ref=L[L.length-1],row=ref.parentNode;
      if(row.querySelectorAll(':scope > div').length>=6){var nr=row.cloneNode(false);nr.classList.add('tt-extra');row.parentNode.insertBefore(nr,row.nextSibling);row=nr;}
      var n=ref.cloneNode(false);n.classList.add('tt-extra');n.setAttribute('style',ref._st);n.innerHTML=ref._win+ref._lab;n.firstElementChild.innerHTML=VAZIO;n._w=VAZIO;n._l='???';n._ls=ref._ls;n._st=ref._st;n._win=ref._win;n._lab=ref._lab;n._html=n.innerHTML;n._cheio=false;row.appendChild(n);L.push(n);}
    while(H.length&&H.length<quer){var hrow=H[H.length-1].parentNode,hn=document.createElement('div');hn.className='tt-extra';hn._s='display:block';hn._h='';hn.setAttribute('style','display:block');hrow.appendChild(hn);H.push(hn);}
  }
  /* a placa (card ou Hall of Fame) encolhe quando sobram fileiras vazias, para não ficar mapa sobrando embaixo (Bruno, 29/12) */
  function coluna(b){var f=b.querySelector('.fit');if(!f)return null;var root=f.firstElementChild&&f.firstElementChild.firstElementChild;if(!root)return null;
    var c=[].filter.call(root.children,function(x){return x.style.flexDirection==='column';})[0];return c?{f:f,root:root,col:c}:null;}
  function mede(c){var h0=c.col.style.height;c.col.style.height='auto';var v=c.col.offsetHeight;c.col.style.height=h0;return v;}
  function encolhe(b){var c=coluna(b);if(!c||!b._h0)return;
    [].forEach.call(c.col.querySelectorAll('.win'),function(w){if(w._hh===undefined)w._hh=w.style.height;var pisos=[].filter.call(w.children,function(x){return x.style.position==='relative';});
      if(pisos.length>1)w.style.height=pisos.some(function(x){return x.style.display==='none';})?'auto':w._hh;});
    var h=Math.round(Math.min(b._h0,mede(c)+b._sobra)),px=h+'px';c.col.style.height=px;c.root.style.height=px;c.f.firstElementChild.style.height=px;c.f.dataset.h=h;
    var s=Math.min(1,c.f.clientWidth/(+c.f.dataset.w||960));c.f.style.height=(h*s)+'px';}
  boards.forEach(function(b){var c=coluna(b);if(c){b._h0=+c.f.dataset.h;b._sobra=Math.max(0,b._h0-mede(c));}});
  /* Hall of Fame: se a fileira não couber, diminui todos por igual */
  function cabe(H){var rows=[];H.forEach(function(h){var r=h.parentNode;if(r&&rows.indexOf(r)<0)rows.push(r);});
    /* poucos Pokémon ficam juntos no centro, com o espaço de um time de 6, em vez de esticar a fileira (Bruno, 29/12) */
    rows.forEach(function(r){var k=[].slice.call(r.children).filter(function(c){return c.style.display!=='none';});k.forEach(function(c){c.style.zoom='';});
      var v=k.filter(function(c){return c.style.visibility!=='hidden';}),w=0;v.forEach(function(c){w+=c.offsetWidth;});
      var med=v.length?w/v.length:0,gap=Math.max(0,(r.clientWidth-6*med)/5);
      r.style.justifyContent='center';r.style.columnGap=Math.round(gap)+'px';
      var tot=w+gap*Math.max(0,v.length-1),f=tot>r.clientWidth&&tot?r.clientWidth/tot*.97:1;if(f<1){r.style.columnGap='0px';f=w>r.clientWidth?r.clientWidth/w*.97:1;if(f<1)k.forEach(function(c){c.style.zoom=f.toFixed(3);});}});}
  function retratoAdd(p){return '<img class="pk" src="'+ttRetrato(p)+'" alt="'+esc((p.shiny?'Shiny ':'')+p.nome)+'" style="width:120px;height:120px;image-rendering:pixelated">';}
  function spriteAdd(p){var sid=ttSid(p.sid),ns=ttFormaNossa(p.fm)&&sid==='mewtwo',a=(p.shiny?'-shiny':''),b='https://play.pokemonshowdown.com/sprites/',l=[b+(INFO.d3?'ani':'gen5ani')+a+'/'+sid+'.gif',b+'ani'+a+'/'+sid+'.gif',b+'dex'+a+'/'+sid+'.png',ttRetrato(p)];if(ns)l=[ttParado(p),ttRetrato(p)];   /* Mewtwo de armadura e de capa não existem no Showdown */
    return '<div style="position:relative;display:flex;align-items:flex-end;justify-content:center"><div style="position:absolute;left:50%;bottom:-5px;transform:translateX(-50%);width:60px;height:10px;border-radius:50%;background:rgba(0,0,0,.38)"></div><img class="pk" src="'+l[0]+'" data-alt="'+l.slice(1).join(' ')+'" alt="'+sid+' animated sprite" style="position:relative;image-rendering:pixelated;max-height:118px;max-width:136px;transform:scale(1.25);transform-origin:50% 100%" onerror="var a=(this.dataset.alt||\'\').split(\' \').filter(Boolean);if(a.length){this.dataset.alt=a.slice(1).join(\' \');this.src=a[0];}else this.style.display=\'none\'"></div>';}
  /* monta o card do zero: tira os removidos, puxa os seguintes para frente, põe os novos e o [+] logo depois do último (Bruno, 29/12) */
  function desenha(){secao();
    [].slice.call(document.querySelectorAll('.tt-extra')).forEach(function(x){x.remove();});
    boards.forEach(function(b,bi){
      if(!b._L.length)return;   /* card sem quadradinhos de time (Piedro) */
      var L=b._L.slice(),H=b._H.slice(),u0=ultimo(L),it=[];
      L.forEach(function(s,i){if(i>u0||!s._cheio)return;var e=ED[ttSlug(s._l)];if(e&&e.oculto)return;   /* quadradinho vazio (???) não entra: os seguintes sobem (Bruno, 29/12) */
        if(e&&e.dex){it.push({add:evoP(e,s),evo:1,l:s._l,nome:e.apelido||s._l,cheio:true});return;}   /* evoluiu: retrato e sprite da nova espécie, no mesmo lugar */
        it.push({html:s._html,st:s._st,l:s._l,nome:e&&e.apelido||s._l,cheio:s._cheio,ls:s._ls,hh:H[i]?H[i]._h:'',hs:H[i]?H[i]._s:''});});
      ADD.forEach(function(p){it.push({add:p,nome:p.apelido||p.nome,cheio:true});});
      it=it.slice(0,12);var n=it.length,mais=EDITOR&&bi===0&&n<12;
      extra(L,H,Math.min(12,n+(mais?1:0)));
      L.forEach(function(s,i){s.classList.remove('tt-mais');s._add=null;s._orig=null;
        var q=it[i],vis=q||(mais&&i===n);
        if(!q||q.add){s.setAttribute('style',s._st);s.innerHTML=s._win+s._lab;s.firstElementChild.innerHTML=q?retratoAdd(q.add):VAZIO;if(q&&q.evo)s._orig=q.l;else if(q)s._add=q.add;}
        else{s.setAttribute('style',q.st);s.innerHTML=q.html;s._orig=q.l;}
        s.style.visibility=vis?'':'hidden';
        if(!q){rotulo(s,'???',true);return;}
        rotulo(s,q.nome,!q.cheio);});
      H.forEach(function(h,i){var q=it[i];h.style.zoom='';
        if(!q){h.innerHTML=h._h;h.setAttribute('style',h._s);h.style.visibility='hidden';h.style.display='none';return;}
        if(q.add){h.setAttribute('style','width:136px;display:flex;justify-content:center');h.innerHTML=spriteAdd(q.add);}
        else{h.setAttribute('style',q.hs);h.innerHTML=q.hh;}
        h.style.visibility='';});
      /* fileira sem nada visível some de vez, para o card não ficar com buraco */
      [L,H].forEach(function(G){var rs=[];G.forEach(function(x){if(rs.indexOf(x.parentNode)<0)rs.push(x.parentNode);});
        rs.forEach(function(r){var vis=[].some.call(r.children,function(c){return G.indexOf(c)>=0&&c.style.visibility!=='hidden';});if(r._d===undefined)r._d=r.style.display;r.style.display=vis?r._d:'none';
          if(G===H){var piso=r.parentNode;if(piso._d===undefined)piso._d=piso.style.display;piso.style.display=vis?piso._d:'none';}});});   /* no Hall of Fame some o piso inteiro da fileira vazia */
      requestAnimationFrame(function(){if(H.length)cabe(H);encolhe(b);});
      if(!EDITOR||bi>0)return;
      L.forEach(function(s,i){var w=s.firstElementChild;w.style.position='relative';
        if(i<n&&it[i].cheio){var c=document.createElement('div');c.className='tt-canto';c.innerHTML='<button type="button" class="tt-lapis" aria-label="Editar '+esc(lab(s).textContent)+'"></button>';
          c.firstChild.addEventListener('click',function(ev){ev.stopPropagation();abre(s);});w.appendChild(c);}
        else if(mais&&i===n){s.classList.add('tt-mais');w.innerHTML='<button type="button" class="tt-mais-bt" aria-label="Adicionar Pokémon"><span></span></button>';rotulo(s,'NOVO');lab(s).style.color=w.classList.contains('washi')?'#A3301E':'#FFD84A';   /* Hisui: papel claro, então o [+] vai no vermelho do selo */
          w.firstChild.addEventListener('click',function(){abre(null);});}});
    });
  }
  function carrega(){return ttRoster().then(function(r){
    ADD=r[0].filter(function(p){return p.regiao===REG;}).sort(function(a,b){return (a.criado||0)-(b.criado||0);});
    ED={};r[1].forEach(function(e){if(e.regiao===REG)ED[ttSlug(e.original)]=e;});desenha();});}
  var CONTA_N=0;
  /* botão de entrar no modo de edição, ao lado do título do Trainer Card */
  /* o login fica na tela inicial (Bruno, 29/12); aqui só mostra quem está editando */
  var h2=boards[0].querySelector('h2'),bt=document.createElement('span');bt.className='tt-entrar tt-quem';bt.hidden=true;if(h2)h2.appendChild(bt);
  ttFb().then(function(F){F.quem(function(u){QUEM=u&&u.email;var n=++CONTA_N;ttDona(u).then(function(dona){if(n!==CONTA_N)return;EDITOR=dona||TESTE;bt.hidden=!dona;if(dona)bt.textContent='Editando como '+(u.displayName||'você').split(' ')[0];desenha();});});}).catch(function(e){aviso('Não carreguei o login: '+((e&&e.message)||'erro'));});
  function aviso(t){var a=document.createElement('div');a.className='tt-aviso';a.textContent=t;document.body.appendChild(a);setTimeout(function(){a.remove();},4200);}
  /* janela de adicionar / editar */
  function abre(s){
    ttEspecies().then(function(ESP){
      var p=s&&s._add,fixo=s&&!p,orig=fixo?(s._orig||s._l):'',e=fixo?(ED[ttSlug(orig)]||{}):{},esp=null;
      function acha(d,fm){return ESP.filter(function(x){return x[0]===d&&(x[6]||'')===(fm||'');})[0]||ESP.filter(function(x){return x[0]===d;})[0];}
      if(p)esp=acha(p.dex,p.fm);
      var esp0=null,s0=fixo?(boards[0]._L.filter(function(x){return x._l===orig;})[0]||s):null;if(fixo){var alt=(s0._html.match(/<img class="pk"[^>]*alt="([^"]*)"/)||[])[1]||((s.querySelector('img.pk')||{}).alt||'');var nm=alt.replace(/^Shiny /,'').replace(/ animated sprite$/,'');
        esp0=ESP.filter(function(x){return x[1]===nm;})[0]||ESP.filter(function(x){return nm.indexOf(x[1])>=0;}).sort(function(a,b){return b[1].length-a[1].length;})[0]||null;
        esp=e.dex?(acha(e.dex,e.fm)||esp0):esp0;}
      var hab0=fixo?ttAreaOriginal(INFO.hab,orig):null,habNome=hab0&&ttAreaValida(hab0[0])?TT_ANOME[hab0[0]]:'';
      var nat=(p&&p.nature)||e.nature||(fixo&&INFO.nat[orig])||'Hardy',shiny=!!(p&&p.shiny)||(fixo&&(e.shiny!==undefined?!!e.shiny:shinyOrig(s0)));
      var fundo=document.createElement('div');fundo.className='tt-janela';
      fundo.innerHTML='<div class="tt-cx" role="dialog" aria-label="'+(s?'Editar Pokémon':'Adicionar Pokémon')+'"><div class="tt-tit">'+(s?'EDITAR POKéMON':'ADICIONAR POKéMON')+'</div>'+
        '<div class="tt-corpo"><div class="tt-ret"><img alt=""><small>Retrato e sprite vêm sozinhos</small></div><div class="tt-campos">'+
        '<label>POKéMON<input class="tt-esp" autocomplete="off" placeholder="Digite o nome em inglês"></label><div class="tt-sug" hidden></div>'+
        '<label>APELIDO<input class="tt-ape" maxlength="16" placeholder="Digite o apelido"></label>'+
        '<label>INSPIRAÇÃO DO APELIDO<textarea class="tt-ins" rows="2" maxlength="200" placeholder="De onde vem o nome (opcional)"></textarea></label>'+
        '<label>NATURE<select class="tt-nat">'+TT_NATURES.slice().sort().map(function(n){return '<option>'+n+'</option>';}).join('')+'</select></label>'+
        '<label>HABITAT NO RANCHO<select class="tt-area">'+(fixo?'<option value="keep">Habitat original'+(habNome?' — '+habNome:'')+'</option>':'')+'<option value="auto">Automático pelo tipo</option>'+Object.keys(TT_ANOME).map(function(a){return '<option value="'+a+'">'+TT_ANOME[a]+'</option>';}).join('')+'</select></label>'+
        '<label class="tt-sh">SHINY<input type="checkbox" class="tt-shi"'+(fixo?' disabled':'')+'></label></div></div>'+
        '<div class="tt-ran"><b>VAI PARA O RANCHO</b><span class="tt-ran-t"></span></div>'+
        '<div class="tt-bts">'+(s?'<button type="button" class="tt-tira">TIRAR DO CARD</button>':'')+'<button type="button" class="tt-can">CANCELAR</button><button type="button" class="tt-sal">SALVAR</button></div></div>';
      document.body.appendChild(fundo);
      var $=function(c){return fundo.querySelector(c);},iE=$('.tt-esp'),iA=$('.tt-ape'),iN=$('.tt-nat'),iI=$('.tt-ins'),iS=$('.tt-shi'),iH=$('.tt-area'),sug=$('.tt-sug'),img=$('.tt-ret img'),ran=$('.tt-ran-t');
      iH.value=fixo?(ttAreaValida(e.area)?e.area:'keep'):(p&&ttAreaValida(p.area)?p.area:'auto');
      iN.value=nat;iS.checked=shiny;var M0=fixo?MONS.filter(function(o){return o.ape===orig;})[0]:null;iI.value=p?(p.ins||''):(fixo?(e.ins||(M0?M0.say:'')):'');iA.value=p?(p.apelido||''):(fixo?(e.apelido||orig):'');if(esp)iE.value=esp[1];
      function atual(){
        var sub=!!(fixo&&hab0&&hab0[1]&&esp&&esp===esp0);
        [].forEach.call(iH.options,function(o){o.disabled=sub&&o.value!=='keep'&&o.value!=='lago';});
        if(sub&&iH.value!=='keep'&&iH.value!=='lago')iH.value='keep';
        if(!esp){img.removeAttribute('src');ran.textContent='Escolha o Pokémon para ver a área.';return;}
        var sh=iS.checked;img.src=ttRetrato({dex:esp[0],fm:esp[6],f:esp[5],shiny:sh});
        var a=ttAreaEscolhida(iH.value,esp,fixo),sugestao=ttAreaTipo(esp[2]),
          nome=a?TT_ANOME[a]:(habNome||'habitat original');
        ran.textContent='Destino: '+nome+'. '+(sub?'A sprite submersa atual precisa do Lago.':'Sugestão pelo tipo: '+TT_ANOME[sugestao]+'.')+
          ((esp[5]&1)?'':' Esse ainda não tem sprite do PMD; a espécie nova pode aparecer apenas no card.');}
      atual();
      iE.addEventListener('input',function(){var q=iE.value.trim().toLowerCase();esp=null;sug.innerHTML='';
        if(!q){sug.hidden=true;atual();return;}
        var l=ESP.filter(function(x){return x[1].toLowerCase().indexOf(q)===0;}).concat(ESP.filter(function(x){var n=x[1].toLowerCase();return n.indexOf(q)>0;})).slice(0,8);
        l.forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=x[1]+'  #'+x[0];b.addEventListener('click',function(){esp=x;iE.value=x[1];sug.hidden=true;atual();});sug.appendChild(b);});
        sug.hidden=!l.length;var ex=ESP.filter(function(x){return x[1].toLowerCase()===q;})[0];if(ex)esp=ex;atual();});
      iS.addEventListener('change',atual);iH.addEventListener('change',atual);
      function fecha(){fundo.remove();}
      $('.tt-can').addEventListener('click',fecha);fundo.addEventListener('click',function(ev){if(ev.target===fundo)fecha();});
      /* o card pode estar aberto há tempo, e ele ter evoluído no rancho: confere antes, porque gravar troca o registro inteiro */
      var lido=p||(e.original?e:null);
      function confere(){return ttRoster().then(function(r){if(!r.fresh||!p&&!fixo)return;var a=p?r[0].filter(function(x){return x._id===p._id;})[0]:r[1].filter(function(x){return x.regiao===REG&&ttSlug(x.original)===ttSlug(orig);})[0];
        if(ttMesmo(a,lido))return;fecha();carrega();aviso('Este Pokémon mudou em outro lugar. O card já está atualizado, edite de novo.');return true;});}
      function grava(col,id,dados){var b=$('.tt-sal');b.disabled=true;b.textContent='SALVANDO';
        return confere().then(function(mudou){return mudou||grava2(col,id,dados,b);});}
      function grava2(col,id,dados,b){
        return ttFb().then(function(F){return dados?F.salva(col,id,dados):F.apaga(col,id);}).then(function(){fecha();return carrega();})
          .catch(function(er){b.disabled=false;b.textContent='SALVAR';var c=(er&&er.code)||'erro';aviso(/permission/.test(c)?'O Firebase recusou a gravação para '+(QUEM||'esta conta')+'. Confira se as regras foram publicadas com esse e-mail.':'Não consegui salvar: '+c);});}
      $('.tt-sal').addEventListener('click',function(){
        var n=iN.value,ape=iA.value.trim(),antes=p?p.nome:e.dex?e.nome:esp0&&esp0[1];
        /* sem apelido, o nome acompanha a espécie, também quando o lápis desfaz uma evolução */
        if(esp&&antes&&esp[1]!==antes&&ttSlug(ape)===ttSlug(antes))ape=p||esp===esp0?'':esp[1];
        if(fixo){var d0={regiao:REG,original:orig,apelido:ape||orig,nature:n,fam:TT_FAM[n],ins:iI.value.trim(),oculto:false};
          if(!esp){iE.focus();aviso('Escolha o Pokémon da lista.');return;}
          var destino=ttAreaEscolhida(iH.value,esp,true);
          if(destino)d0.area=destino;
          if(!esp0||esp!==esp0){d0.dex=esp[0];d0.nome=esp[1];d0.sid=esp[4];d0.tipos=esp[2];d0.f=esp[5];d0.fm=esp[6]||'';d0.shiny=iS.checked;}   /* trocou a espécie: evoluiu (Bruno, 29/12) */
          return grava('edicoes',REG+'__'+ttSlug(orig),d0);}
        if(!esp){iE.focus();aviso('Escolha o Pokémon da lista.');return;}
        var t=esp[2][0],h=esp[3]/10,dados={regiao:REG,dex:esp[0],nome:esp[1],sid:esp[4],tipos:esp[2],area:ttAreaEscolhida(iH.value,esp,false),k:Math.max(.9,Math.min(1.6,1+h*.15)),
          shiny:iS.checked,f:esp[5],fm:esp[6]||'',apelido:ape,nature:n,fam:TT_FAM[n],ins:iI.value.trim(),criado:p?p.criado:Date.now()};
        grava('time',p?p._id:null,dados);});
      if(s)$('.tt-tira').addEventListener('click',function(){
        if(!confirm('Tirar '+(lab(s).textContent)+' do card e do rancho?'))return;
        if(p)grava('time',p._id,null);else grava('edicoes',REG+'__'+ttSlug(orig),{regiao:REG,original:orig,apelido:e.apelido||orig,nature:iN.value,fam:TT_FAM[iN.value],oculto:true});});
      setTimeout(function(){(fixo?iA:iE).focus();},30);
    });
  }
  carrega();
  /* voltou para o card: mostra o que mudou no rancho, se não estiver editando */
  var saiu=0;function volta(){if(!document.querySelector('.tt-janela'))carrega();}
  addEventListener('pageshow',function(ev){if(ev.persisted)volta();});document.addEventListener('visibilitychange',function(){if(document.hidden)saiu=Date.now();else if(Date.now()-saiu>5000)volta();});
})();

/* tela inicial: central de login com o Google para editar os times (Bruno, 29/12) */
(function(){var r=document.querySelector('.hero .rch');if(!r||document.getElementById('time-dados'))return;
  var w=document.createElement('div');w.className='tt-central';w.innerHTML='<button type="button" class="gbtn wide go tt-login">Entrar com Google</button><small class="tt-st">Para editar os times. Quem só visita não precisa entrar.</small>';
  /* ordem da tela inicial (Bruno, 29/12): título, texto, login, e só depois os cards e o PokeRanch */
  var lugar=document.querySelector('.hero .tt-central-lugar');if(lugar)lugar.appendChild(w);else r.parentNode.insertBefore(w,r.nextSibling);var b=w.querySelector('button'),st=w.querySelector('.tt-st'),on=false,vez=0;
  function av(t){var a=document.createElement('div');a.className='tt-aviso';a.textContent=t;document.body.appendChild(a);setTimeout(function(){a.remove();},6000);}
  ttFb().then(function(F){F.quem(function(u){var n=++vez;on=!!u;b.textContent=on?'Sair':'Entrar com Google';ttDona(u).then(function(dona){if(n!==vez)return;
    st.textContent=dona?'Conectado como '+(u.email||u.displayName||'você')+'. O [+] e o lápis já aparecem nos cards.':on?'Conectado como '+(u.email||u.displayName||'você')+'. Estes cards são de outra conta. ':'Para editar os times. Quem só visita não precisa entrar.';
    if(on&&!dona){var a=document.createElement('a');a.href='beta/';a.textContent='Abrir os meus cards';a.style.color='inherit';st.appendChild(a);}});});}).catch(function(){st.textContent='Não consegui carregar o login.';});
  function erro(e){var c=(e&&e.code)||'erro';av(c==='auth/popup-blocked'?'O navegador bloqueou a janela do Google. Libere pop-ups para piedrooh.github.io e tente de novo.':c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'?'A janela do Google foi fechada antes de terminar.':'Não consegui entrar: '+c);}
  b.addEventListener('click',function(){
    if(window.TTFB){try{(on?TTFB.sair():TTFB.entrar()).catch(erro);}catch(e){erro(e);}return;}
    ttFb().then(function(F){return on?F.sair():F.entrar();}).catch(erro);});
})();
