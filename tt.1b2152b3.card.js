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

