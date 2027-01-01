/* Painel de missões (STORY-D, protótipo isolado).
   mountJournalUI(root, {journal, command, places, trainer?, onOpenChange?}) -> {open, close, toggle, sync, isOpen, destroy}

   Lê journal() e pede por command({type, questId, runId, session}), os dois da STORY-C. Não guarda nada, não decide
   progresso nem recompensa, e nunca mostra um pedido como feito: o que muda na tela vem do próximo journal().
   Antes de cada pedido a lista é lida de novo. Se a conta, a tentativa ou o que dá para fazer mudou, nada sai. */

const FEITO = new Set(['done', 'complete', 'completed']);
const AGORA = new Set(['active', 'available', 'current']);
const GRUPOS = [
  {id: 'andamento', nome: 'Em andamento', tem: new Set(['accepted', 'active', 'rewardPending'])},
  {id: 'pausadas', nome: 'Pausadas', tem: new Set(['paused'])},
  {id: 'concluidas', nome: 'Concluídas', tem: new Set(['completed'])}
];
const ABAS = [{id: 'main', nome: 'História', vazia: 'Nenhuma missão da história aberta.'}, {id: 'side', nome: 'Side Quests', vazia: 'Nenhuma side quest aberta.'}];
const PEDIDOS = {select: 'Acompanhar', resume: 'Retomar', pause: 'Pausar', abandon: 'Abandonar'};
const MUDOU = 'A lista mudou. Confira e tente de novo.', NAO_SALVOU = 'Não deu para salvar. Tente de novo.';
const AVISOS = {
  'modal-open': 'Termine a conversa primeiro.', 'busy': 'Espere um instante.', 'returning': 'Espere um instante.',
  'write-failed': NAO_SALVOU, 'write-unconfirmed': NAO_SALVOU, 'storage-unavailable': NAO_SALVOU, 'lock-aborted': NAO_SALVOU, 'lock-unavailable': NAO_SALVOU, 'host-error': NAO_SALVOU
};
const CHAO = 300;                                    // lado do pedaço de mapa na janela, igual ao .jq-chao do CSS
const AVISO_MS = 4200, FIRME_MS = 450;               // FIRME_MS: um toque dobrado em "Abandonar" não confirma sozinho
const SETA = {ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]};

const texto = (x) => (typeof x === 'string' ? x : '');
/* Quem já terminou as etapas só falta receber: como na D03, aí abandonar não vale, nem com a confirmação aberta. */
const pode = (q, type) => Boolean(q?.can?.[type]) && !(type === 'abandon' && q.rewardClaimable);
const lista = (x) => (Array.isArray(x) ? x : []);
/* [x, y] em pixels do mapa. Qualquer outra coisa deixa a janela no meio do mapa, que é o padrão do CSS. */
const ponto = (at) => Array.isArray(at) && at.length === 2 && at.every(Number.isFinite);

export function mountJournalUI(root, {journal, command, places = {}, trainer = '', onOpenChange, report, now = () => performance.now()} = {}) {
  if (!root || root.nodeType !== 1) throw new TypeError('mountJournalUI: root precisa ser um elemento');
  if (typeof journal !== 'function' || typeof command !== 'function') throw new TypeError('mountJournalUI: journal e command precisam ser funções');
  if (root.dataset.storyJournal !== undefined) throw new Error('mountJournalUI: já existe um painel montado neste elemento');
  root.dataset.storyJournal = 'fechado';

  const doc = root.ownerDocument, win = doc.defaultView, corta = new win.AbortController();
  const erro = report ?? ((e) => (win.reportError ? win.reportError(e) : win.console.error(e)));
  const serie = (mountJournalUI.n = (mountJournalUI.n || 0) + 1), id = (n) => 'jq' + serie + '-' + n;

  /* ---------- peças ---------- */
  const el = (tag, classe, pai, attrs = {}) => {
    const e = doc.createElement(tag); e.className = classe;
    if (tag === 'button') e.type = 'button';
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (pai) pai.appendChild(e);
    return e;
  };
  const diz = (e, t) => { e.textContent = t; return e; };
  const caixa = el('div', 'jq'); caixa.hidden = true;
  const veu = el('div', 'jq-veu', caixa);
  const painel = el('section', 'jq-painel', caixa, {role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id('titulo')});
  const topo = el('header', 'jq-topo', painel);
  diz(el('h2', 'jq-leitor', topo, {id: id('titulo')}), 'Missões');
  const abas = el('div', 'jq-abas', topo, {role: 'tablist', 'aria-labelledby': id('titulo')});
  const palco = el('div', 'jq-palco', painel, {role: 'tabpanel', id: id('palco')});
  const det = el('section', 'jq-det', palco, {id: id('det'), role: 'group'}), corpo = el('div', 'jq-corpo', palco);
  const fecha = el('button', 'jq-x', painel); diz(el('span', 'jq-leitor', fecha), 'Fechar');
  const aviso = el('div', 'jq-aviso', painel, {role: 'status'});
  root.appendChild(caixa);

  /* ---------- estado só de tela ---------- */
  let vivo = true, aberto = false, visto = null, marca = null, geracao = 0;
  let aba = 'main', aberta = null, certeza = null, ocupado = false, pedido = 0, avisoRelogio = 0, voltaFoco = null;
  const botoes = new Map();                             // o que pode ter foco agora, pelo nome

  /* ---------- leitura ---------- */
  /* Só entra linha desta sessão e com identidade inteira. Leitura que falha é lista indisponível, nunca a lista de antes. */
  function le() {
    let j = null;
    try { j = journal(); } catch (e) { erro(e); }
    const session = texto(j?.session) || null, ok = Boolean(session) && Array.isArray(j.main) && Array.isArray(j.side);
    const linhas = (kind) => (ok ? j[kind].filter((q) => q && q.session === session && texto(q.questId) && GRUPOS.some((g) => g.tem.has(q.status))) : []);
    const main = linhas('main'), side = linhas('side');
    return {session, main, side, chapters: ok ? lista(j.chapters) : [], fora: !ok || (Boolean(j.blocked) && !main.length && !side.length), revision: j?.revision, blocked: j?.blocked ?? null, activeQuestId: j?.activeQuestId ?? null};
  }
  const carimbo = (v) => JSON.stringify([v.session, v.revision, v.blocked, v.activeQuestId, v.fora, v.main.length, v.side.length]);
  const linha = (questId) => (visto ? [...visto.main, ...visto.side].find((q) => q.questId === questId) : null) ?? null;
  const grupoDe = (q) => GRUPOS.find((g) => g.tem.has(q.status));
  /* A missão aberta ao entrar: a que está sendo acompanhada; senão, a primeira da lista, na ordem dos grupos. Só null com a aba vazia. */
  const primeira = (kind) => [(q) => q.selected, ...GRUPOS.map((g) => (q) => grupoDe(q) === g)].map((f) => visto[kind].find(f)).find(Boolean)?.questId ?? null;

  const lugar = (mapId) => (mapId && places.maps?.[mapId]) || null;
  const mapaDa = (q, stepId) => places.quests?.[q.questId]?.[stepId === undefined ? 'claim' : 'steps']?.[stepId] ?? (stepId === undefined ? places.quests?.[q.questId]?.claim : null);
  /* O que fazer agora e onde. Etapa trancada nunca entra aqui. */
  function objetivo(q) {
    if (q.status === 'completed') return {nome: 'Concluída', onde: lugar(mapaDa(q))};
    if (q.rewardClaimable || q.status === 'rewardPending') return {nome: 'Recompensa esperando', onde: lugar(mapaDa(q))};
    const agora = lista(q.steps).find((s) => AGORA.has(s.status));
    return {nome: texto(agora?.text) || texto(q.title), onde: agora ? lugar(mapaDa(q, agora.id)) : null};
  }

  /* ---------- desenho ---------- */
  /* Botão nascido em um desenho só vale enquanto é ele que está na tela: guardado depois disso, não faz nada. */
  function botao(chave, classe, pai, fn, attrs) {
    const b = el('button', classe, pai, attrs), g = geracao;
    b.onclick = () => { if (vivo && aberto && g === geracao && b.isConnected) fn(); };
    botoes.set(chave, b);
    return b;
  }
  function foco() { for (const [chave, b] of botoes) if (b === doc.activeElement) return chave; return painel.contains(doc.activeElement) ? '' : null; }
  function foca(...chaves) { for (const c of chaves) { const b = botoes.get(c); if (b) { b.focus({preventScroll: true}); return; } } }

  function desenha(focar) {
    const antes = focar ?? foco(), rola = corpo.scrollTop;
    geracao++; botoes.clear();
    botoes.set('x', fecha);
    caixa.classList.toggle('ocupado', ocupado);
    abas.textContent = '';
    for (const a of ABAS) {
      const on = a.id === aba, n = visto[a.id].filter((q) => grupoDe(q) === GRUPOS[0]).length;
      const b = botao('aba-' + a.id, 'jq-aba', abas, () => vaiPara(a.id), {role: 'tab', 'aria-selected': String(on), 'aria-controls': id('palco'), id: id('aba-' + a.id)});
      b.tabIndex = on ? 0 : -1;
      diz(el('span', '', b), a.nome);
      if (n) { diz(el('b', '', b, {'aria-hidden': 'true'}), String(n)); diz(el('span', 'jq-leitor', b), ', ' + n + ' em andamento'); }
    }
    palco.setAttribute('aria-labelledby', id('aba-' + aba));
    caixa.classList.toggle('side', aba === 'side');
    det.textContent = corpo.textContent = '';
    const linhas = visto[aba];
    caixa.classList.toggle('sem-lista', visto.fora || !linhas.length);
    desenhaMissao(visto.fora ? null : linhas.find((q) => q.questId === aberta) ?? null);
    if (visto.fora) diz(el('p', 'jq-vazio', corpo), 'Missões indisponíveis agora.');
    else if (!linhas.length) diz(el('p', 'jq-vazio', corpo), ABAS.find((a) => a.id === aba).vazia);
    else for (const g of GRUPOS) {
      const dele = linhas.filter((q) => g.tem.has(q.status));
      if (!dele.length) continue;
      diz(el('h3', 'jq-grupo', corpo, {id: id(g.id)}), g.nome);
      const ul = el('ul', 'jq-lista ' + g.id, corpo, {'aria-labelledby': id(g.id)});
      for (const q of dele) desenhaLinha(q, ul);
    }
    corpo.scrollTop = rola;
    det.querySelector('.jq-alvo')?.scrollIntoView?.({block: 'nearest'});
    if (antes === null) return;
    const q = certeza?.questId ?? aberta;
    foca(antes, ...(certeza ? ['fica'] : []), 'quest-' + antes.replace(/^[a-z]+-/, ''), 'quest-' + q, 'aba-' + aba);
  }

  function desenhaLinha(q, ul) {
    const on = q.questId === aberta, {onde} = objetivo(q), passos = lista(q.steps), feitos = passos.filter((s) => FEITO.has(s.status)).length;
    const li = el('li', 'jq-item' + (on ? ' aberta' : ''), ul);
    const b = botao('quest-' + q.questId, 'jq-linha', li, () => abreMissao(q.questId), {'aria-controls': id('det'), ...(on && {'aria-current': 'true'})});
    const foto = el('span', 'jq-foto', b, {'aria-hidden': 'true'});
    if (onde?.thumb) foto.style.backgroundImage = 'url("' + onde.thumb + '")';
    const meio = el('span', 'jq-meio', b);
    diz(el('strong', '', meio), texto(q.title));
    if (onde || q.completions > 1) {
      const sub = el('span', 'jq-sub', meio);
      if (onde) diz(el('span', '', sub), onde.name);
      if (q.completions > 1) diz(el('span', '', sub), q.completions + ' vezes');
    }
    if (q.status !== 'completed') {
      const pips = el('span', 'jq-pips', b, {'aria-hidden': 'true'});
      for (const s of passos) el('i', FEITO.has(s.status) ? 'f' : AGORA.has(s.status) ? 'a' : '', pips);
      diz(el('span', 'jq-leitor', b), ' ' + feitos + ' de ' + passos.length + ' etapas');
    }
    if (q.selected) diz(el('span', 'jq-leitor', el('span', 'jq-estrela', b)), 'acompanhando');
  }

  /* A missão escolhida: a janela redonda do lugar com os botões em volta, e o cartão com as etapas. Sem missão, só a janela vazia. */
  function desenhaMissao(q) {
    const {nome, onde} = q ? objetivo(q) : {}, passos = lista(q?.steps), palcoDele = el('div', 'jq-heroi', det);
    det.setAttribute('aria-label', q ? texto(q.title) : 'Nenhuma missão');
    const cena = el('div', 'jq-cena', palcoDele, {'aria-hidden': 'true'}), chao = el('i', 'jq-chao', cena);
    if (onde?.scene) { chao.style.backgroundImage = 'url("' + onde.scene + '")'; if (ponto(onde.at)) chao.style.backgroundPosition = onde.at.map((n) => CHAO / 2 - n + 'px').join(' '); }
    if (trainer) el('i', 'jq-eu', cena).style.backgroundImage = 'url("' + trainer + '")';
    if (!q) return;
    if (onde) diz(el('span', 'jq-onde', palcoDele), onde.name);
    if (passos.length) {
      const feitos = passos.filter((s) => FEITO.has(s.status)).length, anel = el('div', 'jq-anel', palcoDele, {'aria-hidden': 'true'});
      const roda = el('b', '', anel); roda.style.setProperty('--feito', Math.round(feitos / passos.length * 100) + '%');
      diz(el('span', '', roda), String(feitos)); diz(el('small', '', roda), '/' + passos.length); diz(el('span', '', anel), 'Etapas');
    }

    const cartao = el('div', 'jq-cartao', det), barra = el('header', 'jq-barra', cartao), dentro = el('div', 'jq-dentro', cartao);
    const cap = q.chapterId && visto.chapters.find((c) => c.id === q.chapterId && c.status !== 'locked');
    diz(el('h3', 'jq-nome', barra), texto(q.title));
    if (cap) diz(el('span', 'jq-cap', barra), texto(cap.title));
    if (certeza?.questId === q.questId) {
      const pe = el('div', 'jq-certeza', dentro);
      diz(el('p', '', pe, {id: id('certeza')}), 'Abandonar? As etapas feitas se perdem.');
      diz(botao('sim-' + q.questId, 'jq-bt perigo', pe, () => { if (now() - certeza.em >= FIRME_MS) pede('abandon', q.questId); }, {'aria-describedby': id('certeza')}), 'Abandonar');
      diz(botao('fica', 'jq-bt fica', pe, () => { certeza = null; desenha('abandon-' + q.questId); }), 'Ficar');
      return;
    }
    const ol = el('ol', 'jq-passos', dentro);
    let alvo = null;
    for (const s of passos) {
      const f = FEITO.has(s.status), a = !f && AGORA.has(s.status), li = el('li', f ? 'feito' : a ? 'agora' : 'depois', ol);
      if (!f && !a) { li.setAttribute('aria-label', 'Ainda por descobrir'); continue; }
      diz(el('span', '', li), texto(s.text));
      const mapa = lugar(mapaDa(q, s.id));
      if (mapa) diz(el('small', '', li), mapa.name);
      if (f) diz(el('span', 'jq-leitor', li), ' (feito)'); else if (!alvo) { alvo = li; li.classList.add('jq-alvo'); }
    }
    if (!alvo) {
      const p = el('p', 'jq-alvo ' + (q.status === 'completed' ? 'fim' : 'premio'), dentro);
      diz(el('span', '', p), nome); if (onde) diz(el('small', '', p), onde.name);
    }
    if (q.outdated) diz(el('p', 'jq-nota', dentro), 'Esta missão mudou. Abandone e aceite de novo.');

    if (q.selected) diz(el('span', 'jq-selo', palcoDele), 'Acompanhando');
    const poe = (type, fn = () => pede(type, q.questId)) => { const b = diz(botao(type + '-' + q.questId, 'jq-bt redondo ' + type, palcoDele, fn), PEDIDOS[type]); if (ocupado) b.setAttribute('aria-disabled', 'true'); };
    if (pode(q, 'select') && !q.selected) poe('select');
    if (pode(q, 'resume')) poe('resume');
    if (pode(q, 'pause')) poe('pause');
    if (pode(q, 'abandon')) poe('abandon', () => { if (!ocupado) { certeza = {questId: q.questId, runId: q.runId, em: now()}; desenha('fica'); } });
  }

  /* ---------- navegar ---------- */
  function mostra() { const li = botoes.get('quest-' + aberta)?.parentNode; li?.scrollIntoView?.({block: 'nearest'}); }
  function vaiPara(kind) {
    if (kind !== aba) { aba = kind; aberta = primeira(kind); certeza = null; corpo.scrollTop = 0; }
    desenha('aba-' + aba);
  }
  function abreMissao(questId) { aberta = questId; certeza = null; desenha('quest-' + questId); mostra(); }

  function avisa(t) {
    win.clearTimeout(avisoRelogio); aviso.textContent = t; aviso.classList.toggle('vendo', Boolean(t));
    if (t) avisoRelogio = win.setTimeout(() => avisa(''), AVISO_MS);
  }

  /* ---------- acompanhar o que está salvo ---------- */
  /* Devolve false quando a lista na tela era de outra conta ou de outra montagem: nesse caso tudo já foi apagado. */
  function sync() {
    if (!vivo || !aberto) return false;
    const novo = le();
    if (novo.session !== visto.session) { limpa('session'); return false; }
    const c = carimbo(novo);
    if (c === marca) return true;
    visto = novo; marca = c;
    if (certeza && (linha(certeza.questId)?.runId !== certeza.runId || !pode(linha(certeza.questId), 'abandon'))) certeza = null;
    if (!visto[aba].some((q) => q.questId === aberta)) aberta = primeira(aba);
    desenha();
    return true;
  }

  /* ---------- pedir ---------- */
  function pede(type, questId) {
    if (ocupado) return;
    const antes = linha(questId);
    if (!sync()) return;
    const q = linha(questId);
    if (!antes || !q || q.runId !== antes.runId || !pode(q, type)) { avisa(MUDOU); return; }
    const vez = ++pedido;
    ocupado = true; certeza = null;
    desenha(type + '-' + questId);
    let volta;
    try { volta = command({type, questId, runId: q.runId, session: q.session}); } catch (e) { volta = Promise.reject(e); }
    Promise.resolve(volta).catch((e) => { erro(e); return {ok: false, reason: 'host-error'}; }).then((r) => {
      if (!vivo || vez !== pedido) return;              // a conta mudou ou o painel fechou: a resposta não é mais de ninguém aqui
      ocupado = false; marca = null;
      if (sync() && r?.ok === false) avisa(AVISOS[r.reason] ?? MUDOU);
    });
  }

  /* ---------- abrir, fechar, limpar ---------- */
  function conta(reason) { root.dataset.storyJournal = aberto ? 'aberto' : 'fechado'; if (onOpenChange) try { onOpenChange({open: aberto, reason}); } catch (e) { erro(e); } }
  function open() {
    if (!vivo || aberto) return;
    visto = le(); marca = carimbo(visto); aberto = true; certeza = null;
    aba = visto.side.some((q) => q.selected) ? 'side' : 'main'; aberta = primeira(aba);
    voltaFoco = doc.activeElement;
    caixa.hidden = false; corpo.scrollTop = 0;
    desenha('quest-' + aberta); mostra();
    conta('player');
  }
  /* Tira da tela, e da memória, tudo o que era da conta. Nada aqui é comando: fechar não pausa nem larga missão. */
  function limpa(reason) {
    if (!aberto) return;
    const dentro = painel.contains(doc.activeElement);
    aberto = ocupado = false; pedido++; geracao++; visto = marca = aberta = certeza = null;
    caixa.hidden = true; abas.textContent = det.textContent = corpo.textContent = ''; botoes.clear(); avisa('');
    const f = voltaFoco; voltaFoco = null;
    if (dentro && f?.isConnected && f !== doc.body) f.focus({preventScroll: true}); else if (dentro) doc.activeElement.blur?.();
    conta(reason);
  }

  fecha.addEventListener('click', () => limpa('player'), {signal: corta.signal});
  veu.addEventListener('click', () => limpa('player'), {signal: corta.signal});

  /* ---------- teclado ---------- */
  /* Aberto, o painel é dono do teclado: escuta na captura da janela, antes da D03 e do andar. */
  win.addEventListener('keydown', (e) => {
    if (!aberto || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const alvo = e.target?.nodeType === 1 ? e.target : doc.body;
    if (alvo !== doc.body && !root.contains(alvo)) return;
    const k = e.code, engole = () => { e.preventDefault(); e.stopPropagation(); };
    if (k === 'Tab') { e.stopPropagation(); const para = volta(e.shiftKey); if (para) { e.preventDefault(); para.focus(); } return; }
    if (k === 'Enter' || k === 'NumpadEnter' || k === 'Space') {
      if (e.repeat || !painel.contains(alvo)) return engole();          // segurar a tecla não repete o pedido
      return e.stopPropagation();                                       // o botão em foco já clica sozinho
    }
    engole();
    if (k === 'Escape' && !e.repeat) { if (certeza) { const q = certeza.questId; certeza = null; desenha('abandon-' + q); } else limpa('escape'); return; }
    const [x, y] = SETA[k] ?? [0, 0];
    if (x) { if (!e.repeat) vaiPara(ABAS[(ABAS.findIndex((a) => a.id === aba) + x + ABAS.length) % ABAS.length].id); return; }
    if (!y || visto.fora) return;
    const ordem = GRUPOS.flatMap((g) => visto[aba].filter((q) => g.tem.has(q.status))).map((q) => q.questId);
    if (!ordem.length) return;
    const naLista = foco()?.startsWith('quest-'), i = ordem.indexOf(aberta);
    abreMissao(ordem[Math.max(0, Math.min(ordem.length - 1, i < 0 ? 0 : naLista ? i + y : i))]);
  }, {capture: true, signal: corta.signal});
  /* para onde o Tab dá a volta; null = o navegador segue sozinho */
  function volta(atras) {
    const todos = [...painel.querySelectorAll('button')].filter((b) => b.tabIndex !== -1);
    const i = todos.indexOf(doc.activeElement);
    return i < 0 || (atras ? i === 0 : i === todos.length - 1) ? todos[atras ? todos.length - 1 : 0] : null;
  }

  return {
    open, close: () => limpa('host'), toggle: () => (aberto ? limpa('player') : open()), sync,
    isOpen: () => aberto,
    destroy() {
      if (!vivo) return;
      limpa('destroy'); vivo = false; corta.abort(); win.clearTimeout(avisoRelogio); caixa.remove(); delete root.dataset.storyJournal;
    }
  };
}
