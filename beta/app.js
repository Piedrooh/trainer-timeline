/* PokéRanch beta – views and editor. All account/card persistence belongs to
   beta-data.js; this UI has no local-storage or guest-auth substitute. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = window.PokeRanchBeta;
  const NATURES = 'Hardy Lonely Brave Adamant Naughty Bold Docile Relaxed Impish Lax Timid Hasty Serious Jolly Naive Modest Mild Quiet Bashful Rash Calm Gentle Sassy Careful Quirky'.split(' ').sort();
  const HABITATS = {auto:'Automático (tipo do Pokémon)', centro:'Posto', floresta:'Floresta', campo:'Campo', neve:'Neve', jardim:'Jardim', dojo:'Dojo', usina:'Usina', montanha:'Montanha', escura:'Pântano', lago:'Lago', vale:'Vale dos Dragões', vulcao:'Vulcão', celeiro:'Celeiro'};
  const TYPES = {normal:'Normal',fire:'Fogo',water:'Água',grass:'Planta',electric:'Elétrico',ice:'Gelo',fighting:'Lutador',poison:'Venenoso',ground:'Terrestre',flying:'Voador',psychic:'Psíquico',bug:'Inseto',rock:'Pedra',ghost:'Fantasma',dragon:'Dragão',dark:'Sombrio',steel:'Aço',fairy:'Fada'};
  const AUTO = {fire:'vulcao',water:'lago',grass:'floresta',bug:'floresta',fairy:'jardim',psychic:'jardim',electric:'usina',ice:'neve',dragon:'vale',fighting:'dojo',rock:'montanha',ground:'montanha',steel:'montanha',poison:'escura',ghost:'escura',dark:'escura',normal:'campo',flying:'campo'};
  const state = {user:null, authFailure:false, epoch:0, games:[], species:[], speciesByKey:new Map(), cards:[], legacy:[], linkedShown:false, cardsLoaded:false, tab:'games', draft:null, game:null, original:'', dirty:false, busy:false, editingPokemon:-1, picked:null, speciesLimit:24, toastTimer:0, chapters:null, spare:false};
  /* Conta vinculada (Bruno, 31/12): os Trainer Cards que já existiam no site aparecem em "Meus cards" e abrem a página de sempre,
     onde o [+] e o lápis continuam valendo. Nada é copiado: é o mesmo card, com a mesma cara da página inicial (loadChapters).
     Esta lista diz a que jogo cada um pertence e serve de reserva se a página inicial não carregar. [página, capa, nome, região] */
  const LEGACY = [['hisui','legends-arceus','Legends: Arceus','Hisui'],['sinnoh','brilliant-diamond','Brilliant Diamond','Sinnoh'],['paldea-violet','violet','Violet','Paldea'],['paldea-scarlet','scarlet','Scarlet','Paldea'],['galar','sword','Sword / Shield','Galar'],['champions','champions','Champions','Champions'],['kanto','firered',"FireRed + Let's Go",'Kanto'],['kalos','x','X / Y','Kalos'],['alola','ultra-sun','Ultra Sun','Alola'],['hoenn','omega-ruby','Omega Ruby','Hoenn'],['unova-white','white','White','Unova'],['johto','heartgold','HeartGold','Johto'],['unova-white-2','white-2','White 2','Unova'],['lumiose','legends-za','Legends: Z-A','Lumiose'],['piedro','champions','Piedro','Champions'],['go','go','Pokémon GO','Mundo'],['go-30','go','Aos 30','Mundo']];
  const clean = v => String(v == null ? '' : v).trim();
  const text = (id,v) => { $(id).textContent = v; };
  const norm = v => clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  // Busca: sem acento, sem pontuação e em qualquer ordem ("mr mime", "lets go", "ninetales alola").
  const plain = v => norm(v).replace(/♀/g,'f').replace(/♂/g,'m').replace(/[^a-z0-9]+/g,'');
  const finder = q => {const words=norm(q).split(/[^a-z0-9♀♂]+/).map(plain).filter(Boolean);return v=>{const t=plain(v);return words.length?words.every(w=>t.includes(w)):norm(v).includes(norm(q));};};
  const clone = v => JSON.parse(JSON.stringify(v));
  const gameFor = id => state.games.find(g=>g.id===id);
  const safeAsset = v => typeof v === 'string' && /^(?:assets\/(?:covers|art|portraits|maps)\/|\.\.\/img\/)[A-Za-z0-9_\-/]+\.(?:png|webp|jpg|jpeg|gif)$/i.test(v) ? v : '';
  const safeHex = (v, fallback) => /^#[0-9a-f]{3,8}$/i.test(v||'') ? v : fallback;
  const pokeKey = (dex,form) => Number(dex)+'/'+clean(form);
  const speciesFor = p => state.speciesByKey.get(pokeKey(p.dex,p.form || p.fm));
  const make = (tag, cls, value) => {
    const el = document.createElement(tag);
    if(cls) el.className = cls;
    if(value != null) el.textContent = value;
    return el;
  };
  function errorText(e, fallback) {
    const code = clean(e && e.code);
    if (/popup-closed|cancelled-popup/.test(code)) return 'A janela de login foi fechada. Tente novamente.';
    if (/popup-blocked/.test(code)) return 'O navegador bloqueou a janela do Google. Libere pop-ups e tente novamente.';
    if (code==='conflict') return 'Este card mudou em outro aparelho. Volte e abra o card de novo para não perder a versão mais nova.';
    if (navigator.onLine===false || e instanceof TypeError || /network-request-failed/.test(code)) return 'Sem conexão. Verifique sua internet e tente novamente.';
    if (/^network-|unavailable/.test(code)) return 'O serviço não respondeu agora. Tente novamente em instantes.';
    if (/permission-denied|unauthenticated/.test(code)) return 'Não foi possível acessar os cards desta conta. Entre novamente e tente outra vez.';
    // Do not show external service internals, credentials or stored content in errors.
    return fallback;
  }
  // O aviso pode estar abaixo da dobra ou atrás da barra de salvar: vem para a vista.
  function errorBox(id, message) { text(id,message||''); $(id).hidden=!message; if(message&&id!=='login-error') $(id).scrollIntoView({block:'center'}); }
  function toast(message) {
    text('toast',message); $('toast').hidden=false;
    clearTimeout(state.toastTimer); state.toastTimer=setTimeout(()=>{$('toast').hidden=true;},3200);
  }
  function image(el, src, alt) {
    el.removeAttribute('src'); el.alt=alt||'';
    if(src) el.src=src;
  }
  function spriteUrls(p) {
    const e=speciesFor(p);
    if(!e) return [];
    const dex=String(e[0]).padStart(4,'0'), fm=clean(e[6]), flags=Number(e[5]||0);
    const sid=/^[a-z0-9-]{1,45}$/.test(e[4]) ? e[4] : '';
    const s=p.shiny ? '-shiny' : '';
    const list=[];
    if (/^[a-z]{1,20}$/.test(fm)) {
      list.push('../img/avulsas/parado-'+Number(e[0])+'-'+fm+'.gif');
      list.push('../img/avulsas/ret-'+Number(e[0])+'-'+fm+'.png');
    } else {
      if(sid) list.push('https://play.pokemonshowdown.com/sprites/gen5'+s+'/'+sid+'.png','https://play.pokemonshowdown.com/sprites/dex'+s+'/'+sid+'.png');
      const shiny=!!p.shiny && !!(flags&8);
      const path=dex+(fm?'/'+fm+(shiny?'/0001':''):(shiny?'/0000/0001':''));
      list.push('https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/portrait/'+path+'/Normal.png');
    }
    return list;
  }
  function spriteInto(container,p) {
    container.replaceChildren();
    const urls=spriteUrls(p);
    const img=make('img'); img.alt=(p.shiny?'Shiny ':'')+clean(p.species); img.decoding='async'; img.loading='lazy';
    img.referrerPolicy='no-referrer';
    let i=0;
    const fallback=()=> {
      if(i<urls.length) img.src=urls[i++];
      else container.replaceChildren(make('span','sprite-placeholder','#'+Number(p.dex||0)));
    };
    img.addEventListener('error',fallback); container.append(img); fallback();
  }
  async function fetchJson(path) {
    const r=await fetch(path,{credentials:'same-origin'});
    if(!r.ok) throw new Error('Catálogo indisponível');
    return r.json();
  }
  async function loadCatalog() {
    if(state.games.length && state.species.length && state.cardTemplates) return;
    const [games, species, legacy]=await Promise.all([fetchJson('games.json'),fetchJson('../especies.json'),fetchJson('trainer-card-templates.json')]);
    if(!legacy?.templates||!legacy?.mapping)throw new Error('Modelos de Trainer Card indisponíveis');state.cardTemplates=legacy;
    if(!Array.isArray(games)||!games.length||!Array.isArray(species)||!species.length) throw new Error('Catálogo inválido');
    state.games=games.filter(g=>g && /^[a-z0-9-]+$/.test(g.id) && typeof g.title==='string' && safeAsset(g.cover) && Array.isArray(g.portraits) && g.portraits.some(p=>p && safeAsset(p.src)));
    state.species=species.filter(e=>Array.isArray(e)&& Number.isInteger(e[0]) && typeof e[1]==='string');
    state.speciesByKey=new Map(state.species.map(e=>[pokeKey(e[0],e[6]),e]));
    if(!state.games.length||!state.species.length) throw new Error('Catálogo inválido');
  }
  function setTab(tab) {
    state.tab=tab;
    $('show-games').classList.toggle('active',tab==='games');
    $('show-mine').classList.toggle('active',tab==='mine');
    $('show-games').setAttribute('aria-pressed',String(tab==='games'));
    $('show-mine').setAttribute('aria-pressed',String(tab==='mine'));
    text('catalog-prompt',tab==='games'?'Escolha um jogo da sua jornada':'Escolha um card da sua jornada');
    $('game-search').setAttribute('aria-label',tab==='games'?'Buscar jogo':'Buscar card');
    renderCatalog();
  }
  function tile(g, card) {
    const b=make('button','tile'+(card?' mine':''));
    b.type='button'; b.dataset.gameId=g.id;
    if(card) b.dataset.cardId=String(card.id);
    b.style.setProperty('--c',safeHex(g.theme?.accent,'#63a783'));
    b.setAttribute('aria-label',card?'Editar Trainer Card de '+g.title+', '+clean(card.trainerName):'Criar Trainer Card de Pokémon '+g.title);
    b.append(make('span','plus',card?'›':'+'));
    if(!card && state.cardsLoaded) {
      const n=state.cards.filter(c=>c.gameId===g.id).length+state.legacy.filter(c=>c.gameId===g.id).length;
      if(n) b.append(make('span','existing-count',String(n)));
    }
    const img=make('img'); img.alt=''; img.src=safeAsset(g.art)||safeAsset(g.cover); img.decoding='async'; img.loading='lazy'; img.addEventListener('error',()=>{const fallback=safeAsset(g.cover);if(fallback&&img.getAttribute('src')!==fallback)img.src=fallback;},{once:true}); b.append(img);
    const name=make('span','name',g.title);
    if(card) name.append(make('span','card-meta',clean(card.trainerName)+' · '+(card.pokemon?.length||0)+' Pokémon'));
    b.append(name);
    b.addEventListener('click',()=>openEditor(g,card||null)); return b;
  }
  async function loadLegacy() {
    // Times fixos dos cards, menos os retirados e mais os do [+]; sem rede, os cards aparecem sem a contagem.
    let teams={}, roster=[[],[]], counted=false;
    try {
      [teams,roster]=await Promise.all([fetchJson('../equipes.json'),window.ttRoster()]);
      counted=roster.fresh||roster.cached;
    } catch(e) { /* a contagem é só um detalhe do card */ }
    return LEGACY.map(([id,gameId,title,region])=>{
      const out=new Set(roster[1].filter(e=>e.regiao===id&&e.oculto).map(e=>window.ttSlug(e.original)));
      const team=(teams[id]?.m||[]).filter(m=>!out.has(m[1])).length+roster[0].filter(p=>p.regiao===id).length;
      return {id,gameId,title,region,count:counted&&team?team:0};
    }).filter(c=>gameFor(c.gameId));
  }
  function legacyTile(c) {
    const g=gameFor(c.gameId), a=make('a','tile mine');
    a.href='../regiao/'+c.id+'.html?beta=1#card'; a.dataset.legacyId=c.id;
    a.style.setProperty('--c',safeHex(g.theme?.accent,'#63a783'));
    a.setAttribute('aria-label','Abrir Trainer Card de '+c.title+', '+c.region);
    a.append(make('span','plus','›'));
    const img=make('img'); img.alt=''; img.src=safeAsset(g.art)||safeAsset(g.cover); img.decoding='async'; img.loading='lazy'; img.addEventListener('error',()=>{const fallback=safeAsset(g.cover);if(fallback&&img.getAttribute('src')!==fallback)img.src=fallback;},{once:true});
    const name=make('span','name',c.title);
    name.append(make('span','card-meta',[c.region===c.title?'':c.region,c.count?c.count+' Pokémon':''].filter(Boolean).join(' · ')));
    a.append(img,name); return a;
  }
  /* Os capítulos da página inicial, com o retrato, a idade e o estilo de cada jogo, sem cópia: lê o index.html e a folha de estilo dele.
     Ficam num shadow DOM porque a folha do site e a do beta usam os mesmos nomes de classe. */
  async function loadChapters() {
    if(state.chapters) return;
    const read=async url=>{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw new Error('Página inicial indisponível');return r.text();};
    const page=new URL('../index.html',location.href), doc=new DOMParser().parseFromString(await read(page),'text/html');
    const list=doc.querySelector('.chapters'), sheet=doc.querySelector('link[rel="stylesheet"][href^="tt."]');
    if(!list||!sheet||!list.querySelector('a.chap')) throw new Error('Capítulos indisponíveis');
    const source=new URL(sheet.getAttribute('href'),page), fonts=[];
    const css=(await read(source)).replace(/url\((['"]?)(?!data:|%23|#)([^'")]+)\1\)/g,(_,q,file)=>'url("'+new URL(file,source)+'")')
      .replace(/@font-face\s*\{[^}]*\}/g,f=>{fonts.push(f);return '';}).replace(/:root\b/g,':host');
    if(state.chapters) return;
    // Fonte declarada dentro do shadow DOM não vale; vai para a página.
    const face=make('style',null,fonts.join('\n'));document.head.append(face);
    list.querySelectorAll('img').forEach(i=>{i.src=new URL(i.getAttribute('src'),page).href;});
    list.querySelectorAll('a.chap').forEach(a=>{
      const url=new URL(a.getAttribute('href'),page);
      a.dataset.legacyId=url.pathname.split('/').pop().replace(/\.html$/,'');
      url.searchParams.set('beta','1');url.hash='card';a.href=url.href;a.classList.remove('reveal');
    });
    const home=make('div','home');home.style.cssText='font:400 16px/1.6 Nunito,system-ui,sans-serif;color:#fff';home.append(document.importNode(list,true));
    $('chapters').attachShadow({mode:'open'}).append(make('style',null,css),home);
    state.chapters=home;
  }
  function renderChapters(shown) {
    const ids=new Set(shown.map(c=>c.id)), on=!!state.chapters&&!!shown.length;
    $('chapters').hidden=!on;
    if(on) state.chapters.querySelectorAll('a.chap').forEach(a=>{a.style.display=ids.has(a.dataset.legacyId)?'':'none';});
    return on;
  }
  function statusWithRetry(message, retry) {
    const s=$('catalog-status'); s.replaceChildren(document.createTextNode(message+' '));
    if(retry) { const b=make('button','text-button','Tentar novamente'); b.type='button'; b.addEventListener('click',retry); s.append(b); }
  }
  function renderCatalog() {
    if(!state.user) return;
    const grid=$('games-grid'); grid.replaceChildren(); $('chapters').hidden=true;
    text('catalog-total','');
    if(!state.games.length) { text('catalog-status','Carregando catálogo…'); return; }
    if(!state.cardsLoaded) { statusWithRetry('Ainda não foi possível carregar seus Trainer Cards.',()=>reloadCards(true)); return; }
    const q=norm($('game-search').value), has=finder(q);
    const found=state.tab==='games' ? state.games.filter(g=>has('Pokémon '+g.title+' '+g.region)) :
      state.cards.filter(c=>{const g=gameFor(c.gameId); return g&&(has('Pokémon '+g.title+' '+g.region+' '+c.trainerName)||norm(c.trainerName).includes(q));});
    const old=state.tab==='games' ? [] : state.legacy.filter(c=>has('Pokémon '+c.title+' '+c.region));
    const frag=document.createDocumentFragment();
    if(!renderChapters(old)) old.forEach(c=>frag.append(legacyTile(c)));
    if(state.tab==='games') found.forEach(g=>frag.append(tile(g,null)));
    else found.forEach(c=>frag.append(tile(gameFor(c.gameId),c)));
    grid.append(frag);
    const count=found.length+old.length;
    text('catalog-total',count+' '+(state.tab==='games'?(count===1?'jogo':'jogos'):(count===1?'card':'cards')));
    text('catalog-status',count?'':state.tab==='mine'&&!state.cards.length&&!state.legacy.length?'Você ainda não criou nenhum card. Escolha um jogo em Todos os jogos.':'Nenhum resultado encontrado.');
  }
  // Traz a versão nova dos cards sem mexer na tela: outro aparelho salvou, ou um Pokémon evoluiu no rancho.
  async function refreshCards() {
    const current=state.epoch;
    state.readAt=Date.now();
    try {
      const list=await api.listCards();
      if(current===state.epoch&&state.user&&state.cardsLoaded&&Array.isArray(list)&&!state.busy&&JSON.stringify(list)!==JSON.stringify(state.cards)) { state.cards=list; renderCatalog(); }
    } catch(e) { /* fica com o que já está na tela; o salvar confere a versão */ }
  }
  async function reloadCards(deepLink) {
    const current=state.epoch;
    text('catalog-status','Carregando seus Trainer Cards…');
    try {
      await loadCatalog();
      if(current!==state.epoch||!state.user) return;
      const list=await api.listCards();
      if(current!==state.epoch||!state.user) return;
      if(!Array.isArray(list)) throw new Error('Resposta de cards inválida');
      const linked=typeof api.linked==='function'&&await api.linked().catch(()=>false);
      const [legacy]=linked?await Promise.all([loadLegacy(),loadChapters().catch(()=>{})]):[[]];
      if(current!==state.epoch||!state.user) return;
      state.cards=list; state.legacy=legacy;
      ['ranch-link','ranch-mini'].forEach(id=>{$(id).href=linked?'../rancho.html?conta=beta':'../rancho.html?beta=1';});
      state.cardsLoaded=true; state.readAt=Date.now();
      if(linked&&!state.linkedShown&&!state.draft) { state.linkedShown=true; setTab('mine'); } else renderCatalog();
      returnToPlace();
      if(deepLink) {
        const wanted=new URL(location.href).searchParams.get('card');
        const card=state.cards.find(c=>clean(c.id)===wanted);
        if(card&&gameFor(card.gameId)) openEditor(gameFor(card.gameId),card);
        else if(wanted) toast('Esse Trainer Card não está disponível nesta conta.');
      }
    } catch(e) {
      if(current!==state.epoch||!state.user) return;
      state.cards=[]; state.legacy=[]; state.cardsLoaded=false;
      $('games-grid').replaceChildren();$('chapters').hidden=true;
      statusWithRetry(errorText(e,'Não foi possível carregar o catálogo e seus cards.'),()=>reloadCards(deepLink));
    }
  }
  /* Lugar na lista: quem abre um card ou o rancho e volta encontra a mesma aba, a mesma busca e a mesma altura. Só nesta janela. */
  const PLACE='pokeranch-lugar';
  function keepPlace() {
    if(!state.user||!state.cardsLoaded) return;
    try{sessionStorage.setItem(PLACE,JSON.stringify({uid:state.user.uid,tab:state.tab,q:$('game-search').value,y:state.draft?state.listY||0:Math.round(window.scrollY)}));}catch(e){}
  }
  function returnToPlace() {
    let p=null;try{p=JSON.parse(sessionStorage.getItem(PLACE)||'null');sessionStorage.removeItem(PLACE);}catch(e){}
    if(!p||!state.user||p.uid!==state.user.uid||state.draft||new URL(location.href).searchParams.has('card')) return;
    $('game-search').value=clean(p.q);setTab(p.tab==='mine'?'mine':'games');window.scrollTo(0,Number(p.y)||0);
  }
  function onAuth(user, error) {
    if(!error && user && state.user && state.user.uid && state.user.uid===user.uid) return;
    ++state.epoch;
    state.user=error?null:user||null;state.authFailure=!!error; state.cards=[];state.legacy=[];state.linkedShown=false;state.cardsLoaded=false;state.busy=false;['ranch-link','ranch-mini'].forEach(id=>{$(id).href='../rancho.html?beta=1';});
    state.draft=null;state.game=null;state.dirty=false;state.original='';
    if($('pokemon-dialog').open)$('pokemon-dialog').close();
    clearTimeout(state.toastTimer);$('toast').hidden=true;text('toast','');
    // Remove the previous account's editor content from the DOM as well as memory.
    ['trainer-name','trainer-id','nickname','species-search'].forEach(id=>{$(id).value='';});
    ['pokemon-rows','card-preview','portrait-choice','portrait-gallery','picked-icon','species-results'].forEach(id=>$(id).replaceChildren());state.legacyView=null;
    ['selected-portrait','selected-cover'].forEach(id=>image($(id),'',''));
    ['selected-game-name','picked-name','picked-types'].forEach(id=>text(id,''));
    errorBox('editor-error','');errorBox('pokemon-error','');
    state.picked=null;state.editingPokemon=-1;
    $('games-grid').replaceChildren();$('chapters').hidden=true;
    $('signed-in').hidden=!state.user;
    $('login-screen').hidden=!!state.user;
    try{if(state.user)sessionStorage.setItem('pokeranch-dentro','1');else {sessionStorage.removeItem('pokeranch-dentro');sessionStorage.removeItem(PLACE);}}catch(e){}
    $('google-login').disabled=false;text('login-button-text',error?'Atualizar página':'Entrar com Google');
    errorBox('login-error',error?'Não foi possível verificar sua conta. Atualize a página para tentar novamente.':'');
    if(state.user) {
      text('account-name',clean(user.displayName || user.email || 'Minha conta'));
      $('account-menu').open=false; $('game-search').value='';
      showCatalog();setTab('games');reloadCards(true);
    } else {
      text('account-name',''); $('account-menu').open=false;
    }
  }
  function setSaveBusy(busy) {
    state.busy=!!busy;
    $('save-card').disabled=!!busy; $('delete-card').disabled=!!busy; $('add-pokemon').disabled=!!busy;
    $('trainer-name').disabled=!!busy; $('trainer-id').disabled=!!busy; $('portrait-choice').disabled=!!busy;
    $('portrait-gallery').querySelectorAll('button').forEach(b=>{b.disabled=!!busy;});
    text('save-card',busy?'Salvando…':'Salvar Trainer Card');updateEditorStatus();
  }
  function updateEditorStatus() {
    const el=$('editor-state');el.textContent=state.busy?'Salvando…':state.dirty?'Alterações não salvas':state.draft?.id?'Card salvo':'Novo card';
    el.classList.toggle('dirty',!!state.dirty&&!state.busy);
  }
  function showCatalog() {
    $('editor-screen').hidden=true; $('catalog-screen').hidden=false; $('app-main').classList.remove('is-editor');
    const y=state.draft?state.listY||0:0;
    if(state.draft){state.draft=null;state.game=null;state.dirty=false;state.original='';if(history.state?.editor){history.replaceState(null,'');state.spare=true;}}
    window.scrollTo(0,y); // quem fecha um card continua na mesma altura da lista
  }
  function leaveEditor() {
    if(state.busy) return false;
    if(state.draft&&state.dirty&&!window.confirm('Descartar as alterações ainda não salvas?')) return false;
    const u=new URL(location.href);
    if(u.searchParams.has('card')){u.searchParams.delete('card');history.replaceState(null,'',u);}
    showCatalog(); return true;
  }
  function openEditor(game, saved) {
    if(!state.user||!state.cardsLoaded||!game||!game.portraits?.length) return;
    if(state.draft&&!leaveEditor()) return;
    clearTimeout(state.toastTimer);$('toast').hidden=true;text('toast','');
    state.game=game; state.draft=saved?clone(saved):{gameId:game.id,trainerName:'',trainerId:'',portrait:game.portraits[0].id,pokemon:[]};
    state.draft.pokemon=Array.isArray(state.draft.pokemon)?state.draft.pokemon:[];
    state.original=JSON.stringify(state.draft); state.dirty=false; state.newId='';
    state.listY=Math.round(window.scrollY);
    $('catalog-screen').hidden=true; $('editor-screen').hidden=false; $('app-main').classList.add('is-editor');
    text('editor-heading',saved?'Editar Trainer Card':'Criar Trainer Card');
    text('selected-game-name','Pokémon '+game.title+' · '+game.region);
    text('theme-badge','Tema '+game.title); image($('selected-cover'),safeAsset(game.art)||safeAsset(game.cover),'Arte de Pokémon '+game.title);
    $('trainer-name').value=clean(state.draft.trainerName);
    $('trainer-id').value=clean(state.draft.trainerId);
    const choices=$('portrait-choice'); choices.replaceChildren();
    game.portraits.filter(p=>safeAsset(p.src)).forEach(p=>{const o=make('option',null,p.label);o.value=p.id;choices.append(o);});
    choices.value=state.draft.portrait||choices.options[0]?.value||'';
    if(!choices.value&&choices.options[0])choices.selectedIndex=0;
    state.draft.portrait=choices.value;
    renderPortraitGallery();state.original=JSON.stringify(state.draft);
    $('delete-card').hidden=!saved; setSaveBusy(false);errorBox('editor-error','');
    applyTheme(game);renderRoster();renderPreview();
    // O voltar do aparelho fecha o card em vez de sair do beta.
    if(state.spare) history.replaceState({editor:1},''); else history.pushState({editor:1},'');
    state.spare=false;
    window.scrollTo(0,0);
  }
  function onBack(event) {
    state.spare=false;
    if(!state.draft) { if(event.state?.editor) history.replaceState(null,''); return; }
    const stay=()=>history.pushState({editor:1},'');
    if($('pokemon-dialog').open) { closePokemon(); stay(); }
    else if(!leaveEditor()) stay();
  }
  function syncFields() {
    if(!state.draft) return;
    state.draft.trainerName=clean($('trainer-name').value);
    state.draft.trainerId=clean($('trainer-id').value);
    state.draft.portrait=$('portrait-choice').value;
    state.dirty=JSON.stringify(state.draft)!==state.original;updateEditorStatus();
  }
  function renderPortraitGallery() {
    const gallery=$('portrait-gallery');gallery.replaceChildren();
    (state.game?.portraits||[]).filter(p=>safeAsset(p.src)).forEach(p=>{
      const b=make('button','portrait-option');b.type='button';b.dataset.portraitId=p.id;
      b.setAttribute('aria-label','Escolher '+clean(p.label));
      const img=make('img');img.src=safeAsset(p.src);img.alt='';img.style.imageRendering=p.pixel===false?'auto':'pixelated';
      b.append(img,make('span','portrait-option-name',clean(p.label)),make('span','portrait-check','✓'));
      b.addEventListener('click',()=>{if(state.busy)return;$('portrait-choice').value=p.id;syncFields();renderPreview(true);});
      gallery.append(b);
    });
  }
  function updatePortraitGallery() {
    $('portrait-gallery').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.portraitId===state.draft?.portrait)));
  }
  function applyTheme(game) {
    const entry=state.cardTemplates.mapping[game.id],layout=state.cardTemplates.templates[entry?.template];
    if(!layout)throw new Error('Modelo visual indisponível');
    const frame=$('card-preview');frame.replaceChildren();
    const wrapper=make('div','legacy-card');wrapper.dataset.template=entry.template;
    wrapper.style.width=layout.width+'px';
    // This HTML is compile-time, sanitized from the existing Alpha repository.
    // Never interpolate account data into markup; below all values use textContent.
    const template=document.createElement('template');template.innerHTML=layout.canvas;
    wrapper.append(template.content.cloneNode(true));frame.append(wrapper);
    const role=n=>wrapper.querySelector('[data-legacy="'+n+'"]');
    if(!entry.exact) {
      const accent=safeHex(game.theme?.accent,'#C89A1C');
      if(entry.template!=='hisui'){role('title').style.background=accent;role('team-label').style.background=accent;}
    }
    state.legacyView={entry,layout,wrapper,role,height:layout.height};
    frame.dataset.style=entry.template;
    frame.dataset.exact=String(entry.exact);
    frame.setAttribute('aria-label','Trainer Card de Pokémon '+game.title);
    fitLegacyCard();
  }
  function fitLegacyCard() {
    const v=state.legacyView;if(!v)return;
    const frame=$('card-preview'),scale=Math.min(1,frame.clientWidth/v.layout.width);
    if(scale>0){v.wrapper.style.transform='scale('+scale+')';frame.style.height=Math.ceil(v.height*scale)+'px';}
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(fitLegacyCard).observe($('card-preview'));
  else window.addEventListener('resize',fitLegacyCard);
  function renderRoster() {
    if(!state.draft)return;
    const list=state.draft.pokemon, rows=$('pokemon-rows');rows.replaceChildren();
    text('roster-count',list.length+' '+(list.length===1?'registrado':'registrados'));
    $('roster-empty').hidden=!!list.length;
    const frag=document.createDocumentFragment();
    list.forEach((p,i)=>{
      const row=make('div','poke-row'), icon=make('span','sprite-tile');
      spriteInto(icon,p);
      const detail=make('div');
      const name=make('b',null,clean(p.nickname)||clean(p.species));
      const e=speciesFor(p), auto=AUTO[e?.[2]?.[0]]||'campo';
      const habitat=p.habitat==='auto'||!p.habitat?(HABITATS[auto]+' (auto)'):(HABITATS[p.habitat]||p.habitat);
      const headline=make('div','poke-name');headline.append(name);
      if(p.shiny){const shiny=make('span','shiny-badge','✦');shiny.title='Shiny';headline.append(shiny);}
      const info=[...(clean(p.nickname)&&clean(p.nickname)!==clean(p.species)?[clean(p.species)]:[]),p.nature||'Hardy',habitat];
      detail.append(headline,make('small','poke-meta',info.join(' · ')));
      const edit=make('button','edit');edit.type='button';edit.title='Editar '+name.textContent;edit.setAttribute('aria-label',edit.title);edit.append(make('span','nav-icon edit-icon'));edit.addEventListener('click',()=>openPokemon(i));
      row.append(icon,detail,edit);frag.append(row);
    }); rows.append(frag);
  }
  function legacyPokemonImage(img,p) {
    const e=speciesFor(p);const paths=[];
    if(e&&typeof window.ttRetrato==='function') paths.push(window.ttRetrato({dex:e[0],fm:e[6]||'',f:e[5],shiny:!!p.shiny,sid:e[4]}));
    paths.push(...spriteUrls(p));
    let i=0;img.alt=(p.shiny?'Shiny ':'')+clean(p.species);img.referrerPolicy='no-referrer';img.loading='lazy';
    img.onerror=()=>{if(i<paths.length)img.src=paths[i++];else{img.onerror=null;img.removeAttribute('src');img.alt=clean(p.species);}};
    if(paths.length)img.src=paths[i++];
  }
  // Nome comprido diminui até caber na plaquinha; se nem assim, termina em reticências.
  function slotName(label, name) {
    const hisui=state.legacyView.entry.template==='hisui',chars=Array.from(name).length||1;
    const size=hisui?Math.min(15,Math.floor(122/(chars*.53))):Math.min(12,Math.floor(120/chars)+1);
    label.style.fontSize=Math.max(hisui?9:7,size)+'px';
    label.replaceChildren(make('span','legacy-name',name));label.title=name;
  }
  function renderPreview(fieldsOnly) {
    if(!state.draft||!state.game||!state.legacyView)return;
    const d=state.draft,g=state.game,v=state.legacyView,{role,layout}=v;
    role('name').textContent=(d.trainerName||'TREINADOR').toUpperCase();
    role('id').textContent='ID No. '+(d.trainerId||'—');
    role('version').textContent='Pokémon '+g.title;
    role('region').textContent=layout.regionLabel;
    const portrait=g.portraits.find(p=>p.id===d.portrait)||g.portraits[0],src=safeAsset(portrait?.src),im=role('portrait');
    if(im.getAttribute('src')!==src)image(im,src,clean(portrait?.label));
    im.style.imageRendering=portrait?.pixel===false?'auto':'pixelated';
    updatePortraitGallery();if(fieldsOnly)return;
    const team=role('rows');team.replaceChildren();const amount=Math.max(6,d.pokemon.length),rowCount=Math.ceil(amount/6);
    for(let r=0;r<rowCount;r++){
      const row=make('div','legacy-party-row');row.style.cssText=layout.rowStyles[Math.min(r,1)];row.style.gap='16px';
      for(let i=r*6;i<Math.min(amount,(r+1)*6);i++){
        const t=document.createElement('template');t.innerHTML=layout.slot;const slot=t.content.firstElementChild;
        slot.classList.add('legacy-slot');
        const p=d.pokemon[i],img=slot.querySelector('[data-legacy="pokemon"]'),label=slot.querySelector('[data-legacy="nickname"]');
        if(p){legacyPokemonImage(img,p);slotName(label,clean(p.nickname)||clean(p.species));}
        else {const empty=make('div','legacy-empty','?');empty.style.width=img.style.width;empty.style.height=img.style.height;img.replaceWith(empty);label.textContent='—';}
        row.append(slot);
      }
      team.append(row);
    }
    v.height=layout.height+Math.max(0,rowCount-2)*(v.entry.template==='hisui'?194:188);
    v.wrapper.firstElementChild.style.height=v.height+'px';role('content').style.height=v.height+'px';
    // O mapa da região acompanha o card quando ele passa de duas fileiras.
    const map=v.wrapper.querySelector('img.pk[alt="Mapa da região"]');if(map){map.style.height=v.height+'px';map.style.objectFit='cover';}
    v.wrapper.style.height=v.height+'px';fitLegacyCard();
  }
  function renderSpecies() {
    const q=norm($('species-search').value), digits=q.replace(/^#/,'');
    const has=finder(q), first=plain(q), rank=e=>{const n=plain(e[1]);return n===first?0:n.startsWith(first)?1:2;};
    const hits=state.species.filter(e=>has(e[1])||(/^\d+$/.test(digits)&&Number(e[0])===Number(digits)));
    // O nome igual ao digitado vem na frente: "mew" e Enter escolhe o Mew, não o Mewtwo.
    if(first)hits.sort((a,b)=>rank(a)-rank(b));
    text('species-count',hits.length+' '+(hits.length===1?'espécie ou forma':'espécies e formas'));
    const list=$('species-results');list.replaceChildren();
    const selected=!!state.picked&&q===norm(state.picked[1]);list.hidden=selected;$('species-count').hidden=selected;if(selected)return;
    const frag=document.createDocumentFragment();
    hits.slice(0,state.speciesLimit).forEach(e=>{
      const btn=make('button','species-result');btn.type='button';
      btn.setAttribute('aria-pressed',String(state.picked===e));
      btn.append(make('span','dex-number','#'+String(e[0]).padStart(4,'0')),make('span',null,e[1]));
      btn.addEventListener('click',()=>{
        state.picked=e; $('species-search').value=e[1];state.speciesLimit=24;
        if(matchMedia('(pointer:coarse)').matches)document.activeElement?.blur();else $('nickname').focus();
        errorBox('pokemon-error','');renderSpecies();renderPicked();
      });frag.append(btn);
    });
    if(hits.length>state.speciesLimit){const more=make('button','more-results','Ver mais resultados');more.type='button';more.addEventListener('click',()=>{state.speciesLimit+=60;renderSpecies();});frag.append(more);}
    if(!hits.length)frag.append(make('p','catalog-status','Nenhum Pokémon encontrado.'));
    list.append(frag);
  }
  function renderPicked() {
    $('species-picked').hidden=!state.picked;
    if(!state.picked){$('picked-icon').replaceChildren();return;}
    const e=state.picked, shiny=$('shiny').checked;
    spriteInto($('picked-icon'),{dex:e[0],form:e[6]||'',species:e[1],shiny});
    text('picked-name',(shiny?'Shiny ':'')+e[1]);
    text('picked-types',(e[2]||[]).map(t=>TYPES[t]||t).join(' · '));
  }
  function openPokemon(index) {
    if(!state.draft||state.busy)return;
    state.editingPokemon=index;
    const p=state.draft.pokemon[index], e=p&&speciesFor(p);
    state.picked=e||null;state.speciesLimit=24;
    text('pokemon-dialog-title',p?'Editar Pokémon':'Adicionar Pokémon');
    text('commit-pokemon',p?'Salvar Pokémon':'Adicionar Pokémon');
    $('species-search').value=e?e[1]:'';
    $('nickname').value=p?clean(p.nickname):'';
    $('nature').value=NATURES.includes(p?.nature)?p.nature:'Hardy';
    $('habitat').value=Object.hasOwn(HABITATS,p?.habitat)?p.habitat:'auto';
    $('shiny').checked=!!p?.shiny;
    $('remove-pokemon').hidden=!p;
    errorBox('pokemon-error','');renderSpecies();renderPicked();
    $('pokemon-dialog').showModal();if(!p)$('species-search').focus();   // ao editar, o teclado do celular não abre por cima
  }
  function closePokemon() {
    if($('pokemon-dialog').open)$('pokemon-dialog').close();
    state.picked=null;state.editingPokemon=-1;
  }
  function commitPokemon(event) {
    event.preventDefault();
    if(!state.draft)return;
    const e=state.picked;
    if(!e){errorBox('pokemon-error','Selecione uma espécie ou forma da Pokédex.');return;}
    const i=state.editingPokemon, previous=state.draft.pokemon[i];
    const p={dex:e[0],species:e[1],form:clean(e[6]),nickname:clean($('nickname').value),nature:$('nature').value,shiny:$('shiny').checked,habitat:$('habitat').value};
    if(previous?.id)p.id=previous.id;
    if(i>=0&&previous)state.draft.pokemon[i]=p;else state.draft.pokemon.push(p);
    syncFields();closePokemon();renderRoster();renderPreview();
  }
  async function saveCard(event) {
    event.preventDefault();
    if(!state.user||!state.draft||state.busy)return;
    syncFields();
    if(!state.draft.trainerName){$('trainer-name').focus();errorBox('editor-error','Preencha o nome do treinador.');return;}
    if(!state.game.portraits.some(p=>p.id===state.draft.portrait)){errorBox('editor-error','Escolha um retrato válido.');return;}
    const current=state.epoch,draft=clone(state.draft);
    // Card novo leva o mesmo identificador em toda tentativa: se a resposta se perdeu, tentar de novo não cria outro igual.
    if(!draft.id){state.newId=state.newId||window.crypto?.randomUUID?.();if(state.newId)draft.id=state.newId;}
    errorBox('editor-error','');setSaveBusy(true);
    try {
      const saved=await api.saveCard(draft);
      if(current!==state.epoch||!state.user)return;
      if(!saved||!saved.id)throw new Error('Resposta de salvamento inválida');
      const i=state.cards.findIndex(c=>c.id===saved.id);
      if(i>=0)state.cards[i]=saved;else state.cards.push(saved);
      state.dirty=false;setSaveBusy(false);if(state.tab!=='mine'||$('game-search').value)state.listY=0;leaveEditor();setTab('mine');$('game-search').value='';renderCatalog();
      toast('Trainer Card salvo. Seus Pokémon estão disponíveis no rancho.');
    } catch(e) {
      if(current!==state.epoch||!state.user)return;
      setSaveBusy(false);errorBox('editor-error',errorText(e,'Não foi possível salvar. Suas alterações continuam nesta tela; tente novamente.'));
      if(e?.code==='conflict') refreshCards();
    }
  }
  async function deleteCard() {
    if(!state.user||!state.draft?.id||state.busy)return;
    if(!window.confirm('Excluir este Trainer Card e retirar seus Pokémon do rancho? Esta ação não pode ser desfeita.'))return;
    const current=state.epoch,id=state.draft.id;
    setSaveBusy(true);errorBox('editor-error','');
    try {
      await api.deleteCard(id);
      if(current!==state.epoch||!state.user)return;
      state.cards=state.cards.filter(c=>c.id!==id);
      state.dirty=false;setSaveBusy(false);if(state.tab!=='mine')state.listY=0;leaveEditor();setTab('mine');toast('Trainer Card excluído.');
    } catch(e) {
      if(current!==state.epoch||!state.user)return;
      setSaveBusy(false);errorBox('editor-error',errorText(e,'Não foi possível excluir o card. Tente novamente.'));
    }
  }
  $('google-login').addEventListener('click',async ()=>{
    if($('google-login').disabled)return;
    if(state.authFailure){location.reload();return;}
    if(!api)return;
    $('google-login').disabled=true;text('login-button-text','Abrindo Google…');errorBox('login-error','');
    try {await api.signIn();}
    catch(e){errorBox('login-error',errorText(e,'Não foi possível entrar com Google. Tente novamente.'));}
    finally {if(!state.user){$('google-login').disabled=false;text('login-button-text','Entrar com Google');}}
  });
  $('logout').addEventListener('click',async()=>{
    if(state.busy)return;
    if(state.draft&&!leaveEditor())return;
    try{await api.signOut();}catch(e){toast(errorText(e,'Não foi possível sair da conta.'));}
  });
  // O menu da conta fecha ao tocar fora ou com Esc.
  document.addEventListener('click',e=>{const m=$('account-menu');if(m.open&&!m.contains(e.target))m.open=false;});
  document.addEventListener('keydown',e=>{const m=$('account-menu');if(e.key==='Escape'&&m.open){m.open=false;m.querySelector('summary').focus();}});
  ['ranch-link','ranch-mini'].forEach(id=>$(id).addEventListener('click',e=>{if(state.draft&&!leaveEditor())e.preventDefault();}));
  $('show-games').addEventListener('click',()=>setTab('games'));
  $('show-mine').addEventListener('click',()=>setTab('mine'));
  $('game-search').addEventListener('input',renderCatalog);
  $('back-to-catalog').addEventListener('click',leaveEditor);
  $('cancel-editor').addEventListener('click',leaveEditor);
  $('delete-card').addEventListener('click',deleteCard);
  $('card-form').addEventListener('submit',saveCard);
  ['trainer-name','trainer-id','portrait-choice'].forEach(id=>$(id).addEventListener('input',()=>{syncFields();renderPreview(true);}));
  $('add-pokemon').addEventListener('click',()=>openPokemon(-1));
  $('close-pokemon').addEventListener('click',closePokemon);
  $('pokemon-form').addEventListener('submit',commitPokemon);
  $('pokemon-dialog').addEventListener('close',()=>{state.picked=null;state.editingPokemon=-1;});
  $('species-search').addEventListener('input',()=>{
    if(state.picked&&norm($('species-search').value)!==norm(state.picked[1]))state.picked=null;
    state.speciesLimit=24;renderSpecies();renderPicked();
  });
  // Enter na busca escolhe o primeiro resultado em vez de tentar enviar sem espécie.
  $('species-search').addEventListener('keydown',e=>{
    if(e.key!=='Enter'||state.picked||!clean($('species-search').value))return;
    const first=$('species-results').querySelector('.species-result');
    if(first){e.preventDefault();first.click();}
  });
  $('change-species').addEventListener('click',()=>{state.picked=null;state.speciesLimit=24;$('species-search').value='';renderSpecies();renderPicked();$('species-search').focus();});
  $('shiny').addEventListener('change',renderPicked);
  $('remove-pokemon').addEventListener('click',()=>{
    if(!state.draft||state.editingPokemon<0)return;
    if(!window.confirm('Remover este Pokémon da jornada?'))return;
    state.draft.pokemon.splice(state.editingPokemon,1);syncFields();closePokemon();renderRoster();renderPreview();
  });
  window.addEventListener('popstate',onBack);
  window.addEventListener('pagehide',keepPlace);
  const backToPage=()=>{if(state.user&&state.cardsLoaded&&!state.draft&&!state.busy&&Date.now()-state.readAt>20000)refreshCards();};
  window.addEventListener('pageshow',e=>{if(e.persisted)backToPage();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)backToPage();});
  window.addEventListener('beforeunload',e=>{if(state.dirty||state.busy){e.preventDefault();e.returnValue='';}});
  NATURES.forEach(n=>{const o=make('option',null,n);o.value=n;$('nature').append(o);});
  Object.entries(HABITATS).forEach(([id,name])=>{const o=make('option',null,name);o.value=id;$('habitat').append(o);});
  if(!api||typeof api.onAuth!=='function') {
    state.authFailure=true; $('google-login').disabled=false;text('login-button-text','Atualizar página');
    errorBox('login-error','O serviço de login não está disponível. Atualize a página para tentar novamente.');
  } else {
    // Login do Google que não responde: em vez de "Verificando sua conta…" para sempre, oferece atualizar. Se ele chegar depois, a tela segue sozinha.
    const wait=setTimeout(()=>onAuth(null,new Error('login')),15000);
    try{api.onAuth((u,e)=>{clearTimeout(wait);onAuth(u,e);});}catch(e){clearTimeout(wait);onAuth(null,e);}
  }
})();
