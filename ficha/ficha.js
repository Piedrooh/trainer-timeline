/* Ficha do morador (Bruno, 31/12, Briefing 2): o que o rancho já sabe de cada Pokémon. Só mostra: nada aqui escreve na simulação, no save ou no diário.
   Abre pelo nome na plaquinha. As ligações com o rancho ficam em tools/tt.js (FICHA); o molde do painel é o do Diário (.rancho-diario). */
/* mesma ordem dos quadros em tools/retratos.py */
var FICHA_EMO=['Normal','Happy','Joyous','Inspired','Surprised','Determined','Shouting','Angry','Sigh','Dizzy','Worried','Stunned','Sad','Pain','Teary-Eyed','Crying'];
/* o nome é o do próprio arquivo do retrato, traduzido (Bruno, 31/12: "conforme a nomenclatura de cada portrait"). A ficha escreve o nome do retrato que está na tela */
var FICHA_NOME={Normal:'Normal',Happy:'Feliz',Joyous:'Alegre',Inspired:'Inspirado',Surprised:'Surpreso',Determined:'Determinado',Shouting:'Gritando',Angry:'Bravo',Sigh:'Suspirando',Dizzy:'Zonzo',Worried:'Preocupado',Stunned:'Atordoado',Sad:'Triste',Pain:'Com dor','Teary-Eyed':'Com lágrimas',Crying:'Chorando'};
/* rosto pelo humor e pelo que acabou de acontecer; se o Pokémon não tiver esse retrato, vale o seguinte da lista e por fim o normal.
   Tristeza, dor e choro (Sad, Pain, Teary-Eyed, Crying) não são usados aqui, para não soar como pedido de cuidado. */
/* perdeu no Dojo, pela família da Nature (1/1/2027): os mesmos rostos do balão (PERDEU em tools/tt.js) */
var FICHA_PERDEU={ag:['Determined','Shouting','Angry'],fi:['Determined','Shouting','Angry'],tr:['Sigh','Dizzy','Worried'],cu:['Sigh','Dizzy','Worried'],ge:['Sigh','Dizzy','Worried'],re:['Worried','Stunned','Surprised'],ar:['Angry','Shouting','Determined']};
function fichaRosto(r,fam){
  var h=r.mood,e=r.lastEvent;
  if(h==='happy')return ['Happy','Joyous'];
  if(h==='curious')return ['Inspired','Surprised'];
  if(h==='excited')return ['Joyous','Happy'];   /* brincou, encontrou um amigo ou venceu */
  if(h==='tired')return r.energy<12?['Dizzy','Sigh']:['Sigh','Dizzy'];
  if(h==='lonely')return ['Worried'];
  if(h==='uncomfortable')return ['Stunned','Worried'];
  if(h==='frustrated'&&e==='dojo'&&FICHA_PERDEU[fam])return FICHA_PERDEU[fam];
  if(h==='frustrated')return e==='encounter'?['Shouting','Angry']:['Angry','Shouting'];   /* discutiu com um rival, ou perdeu no Dojo */
  return r.area==='dojo'?['Determined']:['Normal'];   /* no Dojo, pronto para lutar */
}
/* qual da lista ele tem de verdade. m = máscara de ficha/retratos.json */
function fichaTem(lista,m){for(var i=0;i<lista.length;i++){var k=FICHA_EMO.indexOf(lista[i]);if(k>=0&&(m>>k&1))return lista[i];}return 'Normal';}
/* função pura: estado do rancho -> dados da ficha. d = {foto: V3.snapshot(), mons, entradas: diarioStore.entries(), hoje: 'aaaa-mm-dd', frase(e)}.
   Lê a foto, e não V3.state(): state() cria o registro de quem ainda não tem um. Quem não está na foto aparece como recém-chegado. */
function fichaDoMorador(m,d){
  if(!m||m.npc||!m.id)return null;
  var res=d.foto&&d.foto.residents||{},lacos=d.foto&&d.foto.bonds||{},tem=Object.prototype.hasOwnProperty.call(res,m.id),
    r=Object.assign({home:m.a,area:m.a,energy:78,affinity:20,mood:'calm',wins:0,losses:0,lastEvent:''},tem?res[m.id]:null);
  r.home=m.a;   /* o habitat vem do Trainer Card, como no motor */
  function nome(x){return String(x.nm||x.r||'Pokémon').split(' · ')[0];}
  var n=nome(m),esp=String(m.diarySpecies||String(m.r||m.nm||'').split(' · ').pop()),por=new Map(),peso=new Map();
  (d.mons||[]).forEach(function(x){if(x&&!x.npc&&x.id&&x.id!==m.id&&!por.has(x.id))por.set(x.id,x);});
  Object.keys(lacos).forEach(function(k){var b=lacos[k];if(!b||b.a!==m.id&&b.b!==m.id)return;peso.set(b.a===m.id?b.b:b.a,+b.value||0);});
  function lista(a,id){return Array.isArray(a)&&a.indexOf(id)>=0;}
  var amigos=[],rivais=[];
  por.forEach(function(x){
    /* as mesmas regras de amigo() e rival() do rancho; quem é rival não entra como amigo */
    var v=peso.get(x.id)||0,dragoes=!!(m.dr&&x.dr),ri=lista(m.ri,x.id)||lista(x.ri,m.id),am=lista(m.am,x.id)||lista(x.am,m.id);
    if(dragoes||ri||v<=-30)rivais.push({m:x,v:v,dito:ri&&!dragoes});
    else if(am||v>=24)amigos.push({m:x,v:v,dito:am});
  });
  function tres(l,s){return l.map(function(q,i){return [q,i];}).sort(function(a,b){return b[0].dito-a[0].dito||s*(b[0].v-a[0].v)||a[1]-b[1];}).slice(0,3).map(function(q){return {id:q[0].m.id,nome:nome(q[0].m),m:q[0].m};});}
  var lem=(d.entradas||[]).filter(function(e){return e&&Array.isArray(e.people)&&e.people.some(function(p){return p&&p.id===m.id;});})
    .sort(function(a,b){return b.time-a.time;}).slice(0,5).map(function(e){return {dia:fichaDia(e.day,d.hoje),data:e.day,texto:d.frase?d.frase(e):''};});
  return {id:m.id,nome:n,especie:esp===n?'':esp,nature:m.nature||'',casa:r.home,agora:r.area||r.home,emCasa:(r.area||r.home)===r.home,
    humor:FICHA_NOME[fichaRosto(r,m.pe)[0]],rosto:fichaRosto(r,m.pe),coracoes:Math.max(0,Math.min(5,Math.floor((+r.affinity||0)/20))),
    amigos:tres(amigos,1),rivais:tres(rivais,-1),vitorias:r.wins||0,derrotas:r.losses||0,lembrancas:lem,card:/^[A-Za-z0-9_-]{1,160}$/.test(m.eq||'')?m.eq:''};
}
function fichaDia(dia,hoje){
  var a=String(dia||'').split('-').map(Number),h=String(hoje||'').split('-').map(Number);if(a.length!==3||!a[0])return '';
  var n=Math.round((Date.UTC(h[0],h[1]-1,h[2])-Date.UTC(a[0],a[1]-1,a[2]))/864e5);
  return n===0?'Hoje':n===1?'Ontem':a[2]+' '+['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][a[1]-1]+(a[0]!==h[0]?' '+a[0]:'');
}
/* retratos nos balões (Bruno, 31/12: "ao invés dos pokémon se comunicarem por balões com emojis, vamos usar esses portraits").
   Uma folha por morador, a mesma da ficha, baixada uma vez. agora(m,lista) responde na hora: {css, nome} se o retrato já chegou; senão null, e avisa em depois(). */
/* O retrato tem 40 pixels e no painel nem sempre cai num múltiplo exato da tela (Windows a 125%): no modo pixelado os pixels saem desiguais.
   Aqui cada pixel vira 3x3 e o navegador reduz a partir daí, então todos ficam do mesmo tamanho. depois(ok, endereço) */
var RETR_LISO={};
function retratoLiso(u,depois){
  var g=RETR_LISO[u];if(g){if(g.fim)depois(g.ok,g.v);else g.l.push(depois);return;}
  g=RETR_LISO[u]={l:[depois],fim:0,ok:0,v:u};
  function acaba(ok,v){g.fim=1;g.ok=ok;g.v=v||u;var l=g.l;g.l=[];l.forEach(function(f){f(ok,g.v);});}
  (function tenta(cors){
    var i=new Image();if(cors&&/^https?:/.test(u))i.crossOrigin='anonymous';
    i.onload=function(){try{var c=document.createElement('canvas'),x;c.width=i.naturalWidth*3;c.height=i.naturalHeight*3;x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(i,0,0,c.width,c.height);
      c.toBlob(function(b){acaba(1,b&&URL.createObjectURL(b));});}catch(e){acaba(1);}};
    i.onerror=function(){if(i.crossOrigin)tenta(0);else acaba(0);};i.src=u;})(1);
}
function criaRetratos(base){
  var RET=null,DADOS=null,IMG={};
  function indice(){if(!RET)RET=fetch(base+'ficha/retratos.json').then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(t){DADOS=t;return t;}).catch(function(){RET=null;return {};});return RET;}
  function img(u,f){var g=IMG[u];if(!g){g=IMG[u]={ok:0,l:[]};var i=new Image();i.onload=function(){g.ok=1;fim();};i.onerror=function(){g.ok=-1;fim();};i.src=u;}
    function fim(){var l=g.l;g.l=[];l.forEach(function(x){x();});}
    if(f&&!g.ok)g.l.push(f);return g.ok;}
  function urls(m,lista){return (/\/Normal\.png$/.test(m.ret)?lista.concat('Normal'):['']).map(function(e){return [e?m.ret.replace(/Normal\.png$/,e+'.png'):m.ret,e||'Normal'];});}
  function agora(m,lista,depois){
    if(m.ret){var l=urls(m,lista);for(var i=0;i<l.length;i++){var k=img(l[i][0],depois);if(!k)return null;if(k>0)return {css:'background-image:url('+l[i][0]+');background-size:100% 100%',nome:l[i][1]};}return null;}
    if(!DADOS){indice().then(function(){if(depois&&DADOS)depois();});return null;}
    var q=Object.prototype.hasOwnProperty.call(DADOS,m.id)&&DADOS[m.id];if(!q)return null;
    var u=base+'img/ficha/'+q[0];if(img(u,depois)<1)return null;
    var e=fichaTem(lista,q[1]),n=FICHA_EMO.indexOf(e);return {css:'background-image:url('+u+');background-size:400% 400%;background-position:'+(n%4)*100/3+'% '+Math.floor(n/4)*100/3+'%',nome:e};
  }
  return {agora:agora,pede:function(m){if(m.ret)img(m.ret);else if(DADOS)agora(m,['Normal']);else indice().then(function(){if(DADOS)agora(m,['Normal']);});}};
}
/* o painel. o = {base, nomes, mapa, pronto(), dados(), retratoCru(m), card(slug), aoAbrir(m), aoFechar(m)} */
function criaFicha(o){
  var dialog=document.createElement('dialog'),aberta=false,quem=null,RET=null;
  dialog.id='rancho-ficha';dialog.className='rancho-diario rancho-ficha';dialog.setAttribute('aria-labelledby','ficha-nome');
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e;}
  function junta(p){for(var i=1;i<arguments.length;i++)if(arguments[i])p.appendChild(arguments[i]);return p;}
  /* os retratos só são baixados quando uma ficha abre */
  function retratos(){if(!RET)RET=fetch(o.base+'ficha/retratos.json').then(function(r){if(!r.ok)throw 0;return r.json();}).catch(function(){RET=null;return {};});return RET;}
  function retrato(m,rosto,diz){   /* diz(expressão): qual retrato ficou na tela, ou nada se só houver o sprite */
    var c=el('span','fi-ret');c.setAttribute('aria-hidden','true');
    function cru(){c.replaceChildren(o.retratoCru(m));c.classList.add('cru');if(diz)diz('');}
    if(m.ret){   /* entrou pelo [+] ou evoluiu no card: retrato direto do PMD SpriteCollab, com a expressão quando ela existe */
      var l=/\/Normal\.png$/.test(m.ret)?rosto.map(function(e){return m.ret.replace(/Normal\.png$/,e+'.png');}):[];if(l.indexOf(m.ret)<0)l.push(m.ret);
      (function vai(){if(!l.length){cru();return;}var u=l.shift();retratoLiso(u,function(ok,v){if(!ok){vai();return;}var im=el('img');im.alt='';im.src=v;c.replaceChildren(im);if(diz)diz((u.match(/\/([A-Za-z-]+)\.png$/)||[])[1]);});})();return c;}
    retratos().then(function(t){var q=Object.prototype.hasOwnProperty.call(t,m.id)&&t[m.id];if(!q){cru();return;}
      var k=FICHA_EMO.indexOf(fichaTem(rosto,q[1]));if(diz)diz(FICHA_EMO[k]);
      var i=el('i'),u=o.base+'img/ficha/'+q[0];retratoLiso(u,function(ok,v){i.style.backgroundImage='url('+v+')';});i.style.backgroundPosition=(k%4)*100/3+'% '+Math.floor(k/4)*100/3+'%';i.dataset.rosto=FICHA_EMO[k];c.replaceChildren(i);});
    return c;
  }
  function lugar(rotulo,a,cls){var q=el('div',cls),mini=document.querySelector('.reserva [data-ir="'+a+'"] img');
    if(mini){var im=el('img');im.alt='';im.src=mini.src;q.appendChild(im);}
    return junta(q,junta(el('div'),el('small','',rotulo),el('b','',o.nomes[a]||'Rancho')));}
  function gente(t,l){if(!l.length)return null;var g=el('div','fi-gr'),h=el('h3','fi-t',t),ul=el('ul');
    l.forEach(function(p){ul.appendChild(junta(el('li','fi-q'),retrato(p.m,['Normal']),el('span','',p.nome)));});return junta(g,h,ul);}
  function monta(m,foca){
    var f=fichaDoMorador(m,o.dados());if(!f)return false;
    var x=el('button','diario-x','×');x.type='button';x.setAttribute('aria-label','Fechar ficha');x.onclick=fecha;
    var h=el('h2','',f.nome),hum=el('span','fi-hum',f.humor);h.id='ficha-nome';hum.style.visibility='hidden';
    function diz(e){hum.textContent=FICHA_NOME[e]||f.humor;hum.style.visibility='';}
    var sub=[f.especie,f.nature&&'Nature '+f.nature].filter(Boolean).join(' · '),cor=el('span','fi-cor');cor.setAttribute('role','img');cor.setAttribute('aria-label',f.coracoes+' de 5 corações');
    for(var i=0;i<5;i++)cor.appendChild(el('i',i<f.coracoes?'':'v'));
    var amg=gente('Amigos',f.amigos),riv=gente('Rivais',f.rivais),lem=el('div','fi-bl'),card=f.card&&o.card(f.card),total=f.vitorias+f.derrotas;
    lem.appendChild(el('h3','fi-t','Lembranças'));
    if(f.lembrancas.length){var ul=el('ul','fi-mem');f.lembrancas.forEach(function(e){var t=el('time','',e.dia);t.dateTime=e.data;ul.appendChild(junta(el('li'),t,el('span','',e.texto)));});lem.appendChild(ul);}
    else lem.appendChild(el('p','fi-nota','As próximas lembranças aparecem aqui.'));
    var a=null;if(card){a=el('a','fi-card','Trainer Card · '+card+' ›');a.href=o.link?o.link(f.card):o.base+'regiao/'+f.card+'.html';}
    function n(q,um,mais){return q+' '+(q===1?um:mais);}
    dialog.replaceChildren(
      junta(el('div','fi-top'),retrato(m,f.rosto,diz),junta(el('div'),h,sub?el('p','',sub):null,hum),x),
      f.emCasa?junta(el('div','fi-lug'),lugar('Em casa',f.casa,'um')):junta(el('div','fi-lug'),lugar('Mora em',f.casa),lugar('Agora em',f.agora)),
      junta(el('div','fi-bl fi-lin'),el('h3','fi-t','Amizade com você'),cor));
    evoBotao(m,f,foca);
    if(amg||riv)dialog.appendChild(junta(el('div','fi-bl fi-gente'),amg,riv));
    /* o meio desta linha é o lugar da medalha individual do Dojo (Fase 4) */
    junta(dialog,junta(el('div','fi-bl fi-lin fi-dojo'),el('h3','fi-t','Dojo'),el('span','fi-dj',total?n(f.vitorias,'vitória','vitórias')+' · '+n(f.derrotas,'derrota','derrotas'):'Ainda não lutou')),lem,a);
    dialog.scrollTop=0;return true;
  }
  /* Evoluir (pedido do Bruno, 31/12): só aparece em quem tem para onde evoluir. o.evolucoes(m) -> [{nome, ret}]; o.evolui(m, opção) -> a cena, já guardada */
  function evoBotao(m,f,foca){if(!o.evolucoes)return;
    o.evolucoes(m).then(function(l){if(!l.length||quem!==m||!aberta||dialog.querySelector('.fi-evoluir'))return;var b=el('button','fi-evoluir','Evoluir');b.type='button';b.onclick=function(){evoTela(m,f,l);};
      dialog.insertBefore(b,dialog.querySelector('.fi-lug').nextSibling);if(foca)b.focus({preventScroll:true});});}
  function evoTela(m,f,l){
    var op=l.length===1?l[0]:null,x=el('button','diario-x','×'),h=el('h2','',l.length>1?'Escolha a evolução de '+f.nome:'Evoluir '+f.nome+'?'),cx=el('div','fi-evo'+(l.length>2?' muitos':'')),nao=el('button','','Agora não'),sim=el('button','sim','Evoluir'),av=el('p','fi-nota');
    x.type=nao.type=sim.type='button';x.setAttribute('aria-label','Fechar ficha');x.onclick=fecha;h.id='ficha-nome';av.setAttribute('role','status');av.hidden=true;
    function cara(r,n){return junta(el('span','fi-q'),r,el('span','',n));}
    var de=cara(retrato(m,['Normal']),f.especie||f.nome),seta=el('i','fi-seta'),para=el('div','fi-para');seta.setAttribute('aria-hidden','true');
    l.forEach(function(q){var c=cara(retrato({ret:q.ret},['Happy','Joyous']),q.nome);if(l.length>1){var b=el('button');b.type='button';b.setAttribute('aria-pressed','false');b.appendChild(c);b.onclick=function(){op=q;sim.disabled=false;[].forEach.call(para.children,function(z){z.setAttribute('aria-pressed',z===b);});};c=b;}para.appendChild(c);});
    sim.disabled=!op;nao.onclick=function(){monta(m,true);};
    sim.onclick=function(){if(!op)return;sim.disabled=nao.disabled=true;sim.textContent='Evoluindo…';av.hidden=true;
      var lenta=setTimeout(function(){av.textContent='Internet lenta. Ainda tentando…';av.hidden=false;},8000);   /* senão parece travado */
      o.evolui(m,op).then(function(cena){clearTimeout(lenta);if(quem===m)fecha();cena();},function(e){clearTimeout(lenta);sim.disabled=nao.disabled=false;sim.textContent='Evoluir';var t=e&&e.message||'Não deu para evoluir agora.';
        if(!aberta||!av.isConnected){if(o.avisa)o.avisa(f.nome+' não evoluiu. '+t);return;}   /* fechou a ficha enquanto guardava */
        av.textContent=t;av.hidden=false;sim.focus({preventScroll:true});});};
    dialog.replaceChildren(junta(el('div','fi-evo-top'),h,x),junta(cx,de,seta,para),junta(el('div','fi-evo-bts'),av,nao,sim));dialog.scrollTop=0;(l.length>1?para.firstChild:sim).focus({preventScroll:true});
  }
  function poe(){if(aberta)dialog.style.setProperty('--diario-top',Math.max(12,Math.min(o.mapa.getBoundingClientRect().top,innerHeight-380))+'px');}
  function abre(m){
    if(aberta||!o.pronto()||!monta(m))return false;
    if(!dialog.isConnected)document.body.appendChild(dialog);
    aberta=true;quem=m;o.aoAbrir(m);poe();
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    dialog.querySelector('.diario-x').focus({preventScroll:true});return true;
  }
  function fecha(){
    if(!aberta)return;var m=quem;aberta=false;quem=null;
    if(dialog.open&&dialog.close)dialog.close();else dialog.removeAttribute('open');
    var f=o.aoFechar(m);if(f&&f.isConnected)f.focus({preventScroll:true});
  }
  dialog.addEventListener('cancel',function(e){e.preventDefault();fecha();});
  dialog.addEventListener('click',function(e){if(e.target===dialog){var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)fecha();}});
  addEventListener('resize',poe,{passive:true});addEventListener('scroll',poe,{passive:true});
  return {abre:abre,fecha:fecha,aberta:function(){return aberta;},quem:function(){return quem;}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={fichaDoMorador:fichaDoMorador,fichaRosto:fichaRosto,fichaDia:fichaDia,fichaTem:fichaTem,NOME:FICHA_NOME,criaRetratos:criaRetratos,EMO:FICHA_EMO};
