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
  const state = {user:null, authFailure:false, epoch:0, games:[], species:[], speciesByKey:new Map(), cards:[], legacy:[], linkedShown:false, cardsLoaded:false, tab:'games', draft:null, game:null, original:'', dirty:false, busy:false, editingPokemon:-1, picked:null, speciesLimit:24, toastTimer:0};
  /* Conta vinculada (Bruno, 31/12): os Trainer Cards que já existiam no site aparecem em "Meus cards" e abrem a página de sempre,
     onde o [+] e o lápis continuam valendo. Nada é copiado: é o mesmo card. [página, capa, nome, região] */
  const LEGACY = [['hisui','legends-arceus','Legends: Arceus','Hisui'],['sinnoh','brilliant-diamond','Brilliant Diamond','Sinnoh'],['paldea-violet','violet','Violet','Paldea'],['paldea-scarlet','scarlet','Scarlet','Paldea'],['galar','sword','Sword / Shield','Galar'],['champions','champions','Champions','Champions'],['kanto','firered',"FireRed + Let's Go",'Kanto'],['kalos','x','X / Y','Kalos'],['alola','ultra-sun','Ultra Sun','Alola'],['hoenn','omega-ruby','Omega Ruby','Hoenn'],['unova-white','white','White','Unova'],['johto','heartgold','HeartGold','Johto'],['unova-white-2','white-2','White 2','Unova'],['lumiose','legends-za','Legends: Z-A','Lumiose'],['piedro','champions','Piedro','Champions'],['go','go','Pokémon GO','Mundo'],['go-30','go','Aos 30','Mundo']];
  const clean = v => String(v == null ? '' : v).trim();
  const text = (id,v) => { $(id).textContent = v; };
  const norm = v => clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const clone = v => JSON.parse(JSON.stringify(v));
  const gameFor = id => state.games.find(g=>g.id===id);
  const safeAsset = v => typeof v === 'string' && /^(?:assets\/(?:covers|portraits|maps)\/|\.\.\/img\/)[A-Za-z0-9_\-/]+\.(?:png|webp|jpg|jpeg|gif)$/i.test(v) ? v : '';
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
    if (/network|unavailable/.test(code)) return 'Sem conexão com o serviço. Verifique sua internet e tente novamente.';
    if (/permission-denied|unauthenticated/.test(code)) return 'Não foi possível acessar os cards desta conta. Entre novamente e tente outra vez.';
    // Do not show external service internals, credentials or stored content in errors.
    return fallback;
  }
  function errorBox(id, message) { text(id,message||''); $(id).hidden=!message; }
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
    if(state.games.length && state.species.length) return;
    const [games, species]=await Promise.all([fetchJson('games.json'),fetchJson('../especies.json')]);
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
    $('game-search').placeholder=tab==='games'?'Buscar jogo':'Buscar card';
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
    const img=make('img'); img.alt=''; img.src=safeAsset(g.cover); img.decoding='async'; b.append(img);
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
    a.href='../regiao/'+c.id+'.html#card'; a.dataset.legacyId=c.id;
    a.style.setProperty('--c',safeHex(g.theme?.accent,'#63a783'));
    a.setAttribute('aria-label','Abrir Trainer Card de '+c.title+', '+c.region);
    a.append(make('span','plus','›'));
    const img=make('img'); img.alt=''; img.src=safeAsset(g.cover); img.decoding='async';
    const name=make('span','name',c.title);
    name.append(make('span','card-meta',[c.region===c.title?'':c.region,c.count?c.count+' Pokémon':''].filter(Boolean).join(' · ')));
    a.append(img,name); return a;
  }
  function statusWithRetry(message, retry) {
    const s=$('catalog-status'); s.replaceChildren(document.createTextNode(message+' '));
    if(retry) { const b=make('button','text-button','Tentar novamente'); b.type='button'; b.addEventListener('click',retry); s.append(b); }
  }
  function renderCatalog() {
    if(!state.user) return;
    const grid=$('games-grid'); grid.replaceChildren();
    if(!state.games.length) { text('catalog-status','Carregando catálogo…'); return; }
    if(!state.cardsLoaded) { statusWithRetry('Ainda não foi possível carregar seus Trainer Cards.',()=>reloadCards(true)); return; }
    const q=norm($('game-search').value);
    const found=state.tab==='games' ? state.games.filter(g=>norm(g.title+' '+g.region+' Pokémon').includes(q)) :
      state.cards.filter(c=>{const g=gameFor(c.gameId); return g&&norm(g.title+' '+g.region+' '+c.trainerName+' Pokémon').includes(q);});
    const old=state.tab==='games' ? [] : state.legacy.filter(c=>norm(c.title+' '+c.region+' Pokémon').includes(q));
    const frag=document.createDocumentFragment();
    old.forEach(c=>frag.append(legacyTile(c)));
    if(state.tab==='games') found.forEach(g=>frag.append(tile(g,null)));
    else found.forEach(c=>frag.append(tile(gameFor(c.gameId),c)));
    grid.append(frag);
    text('catalog-status',found.length||old.length?'':state.tab==='mine'&&!state.cards.length&&!state.legacy.length?'Você ainda não criou nenhum card. Escolha um jogo em Todos os jogos.':'Nenhum resultado encontrado.');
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
      const legacy=linked?await loadLegacy():[];
      if(current!==state.epoch||!state.user) return;
      state.cards=list; state.legacy=legacy;
      $('ranch-link').href=linked?'../rancho.html?conta=beta':'../rancho.html?beta=1';
      state.cardsLoaded=true;
      if(linked&&!state.linkedShown&&!state.draft) { state.linkedShown=true; setTab('mine'); } else renderCatalog();
      if(deepLink) {
        const wanted=new URL(location.href).searchParams.get('card');
        const card=state.cards.find(c=>clean(c.id)===wanted);
        if(card&&gameFor(card.gameId)) openEditor(gameFor(card.gameId),card);
        else if(wanted) toast('Esse Trainer Card não está disponível nesta conta.');
      }
    } catch(e) {
      if(current!==state.epoch||!state.user) return;
      state.cards=[]; state.legacy=[]; state.cardsLoaded=false;
      $('games-grid').replaceChildren();
      statusWithRetry(errorText(e,'Não foi possível carregar o catálogo e seus cards.'),()=>reloadCards(deepLink));
    }
  }
  function onAuth(user, error) {
    if(!error && user && state.user && state.user.uid && state.user.uid===user.uid) return;
    ++state.epoch;
    state.user=error?null:user||null;state.authFailure=!!error; state.cards=[];state.legacy=[];state.linkedShown=false;state.cardsLoaded=false;state.busy=false;$('ranch-link').href='../rancho.html?beta=1';
    state.draft=null;state.game=null;state.dirty=false;state.original='';
    if($('pokemon-dialog').open)$('pokemon-dialog').close();
    clearTimeout(state.toastTimer);$('toast').hidden=true;text('toast','');
    // Remove the previous account's editor content from the DOM as well as memory.
    ['trainer-name','trainer-id','nickname','species-search'].forEach(id=>{$(id).value='';});
    ['pokemon-rows','preview-team','portrait-choice','picked-icon','species-results'].forEach(id=>$(id).replaceChildren());
    ['selected-portrait','preview-portrait','selected-cover'].forEach(id=>image($(id),'',''));
    ['preview-name','preview-id','preview-version','preview-region','selected-game-name','picked-name','picked-types'].forEach(id=>text(id,''));
    errorBox('editor-error','');errorBox('pokemon-error','');
    state.picked=null;state.editingPokemon=-1;
    $('games-grid').replaceChildren();
    $('signed-in').hidden=!state.user;
    $('login-screen').hidden=!!state.user;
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
    text('save-card',busy?'Salvando…':'Salvar Trainer Card');
  }
  function showCatalog() {
    $('editor-screen').hidden=true; $('catalog-screen').hidden=false; $('app-main').classList.remove('is-editor');
    if(state.draft){state.draft=null;state.game=null;state.dirty=false;state.original='';}
    window.scrollTo(0,0);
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
    state.game=game; state.draft=saved?clone(saved):{gameId:game.id,trainerName:'',trainerId:'',portrait:game.portraits[0].id,pokemon:[]};
    state.draft.pokemon=Array.isArray(state.draft.pokemon)?state.draft.pokemon:[];
    state.original=JSON.stringify(state.draft); state.dirty=false;
    $('catalog-screen').hidden=true; $('editor-screen').hidden=false; $('app-main').classList.add('is-editor');
    text('editor-heading',saved?'Editar Trainer Card':'Criar Trainer Card');
    text('selected-game-name','Pokémon '+game.title+' · '+game.region);
    text('theme-badge','Tema '+game.title); image($('selected-cover'),safeAsset(game.cover),'Capa de Pokémon '+game.title);
    $('trainer-name').value=clean(state.draft.trainerName);
    $('trainer-id').value=clean(state.draft.trainerId);
    const choices=$('portrait-choice'); choices.replaceChildren();
    game.portraits.filter(p=>safeAsset(p.src)).forEach(p=>{const o=make('option',null,p.label);o.value=p.id;choices.append(o);});
    choices.value=state.draft.portrait||choices.options[0]?.value||'';
    if(!choices.value&&choices.options[0])choices.selectedIndex=0;
    state.draft.portrait=choices.value;
    state.original=JSON.stringify(state.draft);
    $('delete-card').hidden=!saved; setSaveBusy(false);errorBox('editor-error','');
    applyTheme(game);renderRoster();renderPreview();
    window.scrollTo(0,0);
  }
  function syncFields() {
    if(!state.draft) return;
    state.draft.trainerName=clean($('trainer-name').value);
    state.draft.trainerId=clean($('trainer-id').value);
    state.draft.portrait=$('portrait-choice').value;
    state.dirty=JSON.stringify(state.draft)!==state.original;
  }
  function applyTheme(game) {
    const el=$('card-preview'), t=game.theme||{};
    const accent=safeHex(t.accent,'#b48819');
    const panel=safeHex(t.panel,'#132849');
    el.dataset.style=game.id==='legends-arceus'?'hisui':t.style==='modern'?'modern':t.generation==='gen1'||t.generation==='gen2'?'gb':t.generation==='gen3'?'gba':'pixel';
    el.dataset.font=t.font==='round'?'modern':'pixel';
    el.style.setProperty('--theme-accent',accent);
    el.style.setProperty('--theme-panel',panel);
    el.style.setProperty('--theme-border',panel);
    el.style.setProperty('--theme-text',safeHex(t.text,'#f8f8f8'));
    const bg=safeHex(t.background,'#cddbe2');
    el.style.setProperty('--card-bg','linear-gradient(125deg,'+bg+','+accent+')');
    const map=safeAsset(t.map);el.style.setProperty('--map',map?'url("'+map+'")':'none');
    if(accent.length===7){
      const rgb=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16));
      const bright=(rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000;
      el.style.setProperty('--theme-header-text',bright>181?'#172b2d':'#fff');
    }
  }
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
      const info=[clean(p.species), 'Nature '+(p.nature||'Hardy'),habitat]; if(p.shiny)info.push('Shiny ✦');
      detail.append(name,make('small',null,info.join(' · ')));
      const edit=make('button','edit','Editar ›');edit.type='button';edit.addEventListener('click',()=>openPokemon(i));
      row.append(icon,detail,edit);frag.append(row);
    }); rows.append(frag);
  }
  function renderPreview(fieldsOnly) {
    if(!state.draft||!state.game)return;
    const d=state.draft,g=state.game;
    text('preview-name',(d.trainerName||'TREINADOR').toUpperCase());
    text('preview-id','ID No. '+(d.trainerId||'—'));
    text('preview-version',g.title.toUpperCase());text('preview-region',clean(g.region).toUpperCase());
    const portrait=g.portraits.find(p=>p.id===d.portrait)||g.portraits[0];
    const src=safeAsset(portrait?.src);
    if($('selected-portrait').getAttribute('src')!==src) image($('selected-portrait'),src,clean(portrait?.label));
    if($('preview-portrait').getAttribute('src')!==src)image($('preview-portrait'),src,clean(portrait?.label));
    // Older games use native pixel sprites; later protagonists use official art.
    ['selected-portrait','preview-portrait'].forEach(id=>{$(id).style.imageRendering=portrait?.pixel===false?'auto':'pixelated';});
    if(fieldsOnly)return;
    const team=$('preview-team');team.replaceChildren();
    const frag=document.createDocumentFragment();
    const count=Math.max(6,Math.ceil(d.pokemon.length/6)*6);
    for(let i=0;i<count;i++) {
      const pk=d.pokemon[i],slot=make('div','pk-slot'),win=make('div','win'+(!pk?' empty':''));
      if(pk){const sp=make('span','sprite-tile');spriteInto(sp,pk);win.append(sp);}
      else win.textContent='+';
      const label=make('div','win desc',pk?(clean(pk.nickname)||clean(pk.species)):'—');label.title=label.textContent;
      slot.append(win,label);frag.append(slot);
    }
    team.append(frag);
  }
  function renderSpecies() {
    const q=norm($('species-search').value), digits=q.replace(/^#/,'');
    const hits=state.species.filter(e=>norm(e[1]).includes(q)||(/^\d+$/.test(digits)&&Number(e[0])===Number(digits)));
    text('species-count',hits.length+' '+(hits.length===1?'espécie ou forma':'espécies e formas'));
    const list=$('species-results');list.replaceChildren();
    const frag=document.createDocumentFragment();
    hits.slice(0,state.speciesLimit).forEach(e=>{
      const btn=make('button','species-result');btn.type='button';
      btn.setAttribute('aria-pressed',String(state.picked===e));
      btn.append(make('span','dex-number','#'+String(e[0]).padStart(4,'0')),make('span',null,e[1]));
      btn.addEventListener('click',()=>{
        state.picked=e; $('species-search').value=e[1];state.speciesLimit=24;
        if(!document.activeElement?.matches('#nickname'))$('nickname').focus();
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
    $('pokemon-dialog').showModal();$('species-search').focus();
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
    errorBox('editor-error','');setSaveBusy(true);
    try {
      const saved=await api.saveCard(draft);
      if(current!==state.epoch||!state.user)return;
      if(!saved||!saved.id)throw new Error('Resposta de salvamento inválida');
      const i=state.cards.findIndex(c=>c.id===saved.id);
      if(i>=0)state.cards[i]=saved;else state.cards.push(saved);
      state.dirty=false;setSaveBusy(false);leaveEditor();setTab('mine');$('game-search').value='';renderCatalog();
      toast('Trainer Card salvo. Seus Pokémon estão disponíveis no rancho.');
    } catch(e) {
      if(current!==state.epoch||!state.user)return;
      setSaveBusy(false);errorBox('editor-error',errorText(e,'Não foi possível salvar. Suas alterações continuam nesta tela; tente novamente.'));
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
      state.dirty=false;setSaveBusy(false);leaveEditor();setTab('mine');toast('Trainer Card excluído.');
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
  $('ranch-link').addEventListener('click',e=>{if(state.draft&&!leaveEditor())e.preventDefault();});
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
  $('shiny').addEventListener('change',renderPicked);
  $('remove-pokemon').addEventListener('click',()=>{
    if(!state.draft||state.editingPokemon<0)return;
    if(!window.confirm('Remover este Pokémon da jornada?'))return;
    state.draft.pokemon.splice(state.editingPokemon,1);syncFields();closePokemon();renderRoster();renderPreview();
  });
  window.addEventListener('beforeunload',e=>{if(state.dirty||state.busy){e.preventDefault();e.returnValue='';}});
  NATURES.forEach(n=>{const o=make('option',null,n);o.value=n;$('nature').append(o);});
  Object.entries(HABITATS).forEach(([id,name])=>{const o=make('option',null,name);o.value=id;$('habitat').append(o);});
  if(!api||typeof api.onAuth!=='function') {
    state.authFailure=true; $('google-login').disabled=false;text('login-button-text','Atualizar página');
    errorBox('login-error','O serviço de login não está disponível. Atualize a página para tentar novamente.');
  } else {
    try{api.onAuth(onAuth);}catch(e){onAuth(null,e);}
  }
})();
