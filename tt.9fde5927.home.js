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
