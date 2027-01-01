/* Ilha das Marés · UI de conversa, objetivos e interação (D03, protótipo isolado).
   mountQuestUI(root, {onIntent}) -> {render(view), destroy()}

   A UI só mostra o que o host manda e só devolve intenções {type, targetId}.
   Ela não sabe de mapa, não confere distância, não guarda nada e nunca diz que algo foi concluído:
   quem decide é o host, no próximo render(). O formato de `view` está no README. */

const TIPOS = new Set(['accept', 'dialogue', 'inspect', 'collect', 'interact', 'pause', 'resume', 'abandon', 'claim']);
const ACOES = {dialogue: 'Falar', inspect: 'Olhar', collect: 'Pegar', interact: 'Usar'};
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FEITO = new Set(['done', 'complete', 'completed']);
const AGORA = new Set(['active', 'available', 'current']);
const NO_HUD = new Set(['accepted', 'active', 'paused', 'objectivesComplete', 'rewardPending']);
const ANDA = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);
const LETRA_MS = 24, CHIP_MS = 5000, AVISO_MS = 4200, TRAVA_MS = 600;

const intencao = x => !!x && TIPOS.has(x.type) && typeof x.targetId === 'string' && ID.test(x.targetId);
const lista = x => Array.isArray(x) ? x : [];
const texto = x => typeof x === 'string' ? x : '';

export function mountQuestUI(root, {onIntent} = {}) {
  if (!root || root.nodeType !== 1) throw new TypeError('mountQuestUI: root precisa ser um elemento');
  if (typeof onIntent !== 'function') throw new TypeError('mountQuestUI: onIntent precisa ser uma função');
  if (root.dataset.ilhaUi !== undefined) throw new Error('mountQuestUI: já existe uma UI montada neste elemento');

  const doc = root.ownerDocument, win = doc.defaultView, corta = new win.AbortController(), sinal = {signal: corta.signal};
  const relogios = new Set();
  const espera = (fn, ms) => { const t = win.setTimeout(() => { relogios.delete(t); fn(); }, ms); relogios.add(t); return t; };
  const para = t => { win.clearTimeout(t); relogios.delete(t); };
  const calmo = () => !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- peças da tela ---------- */
  const el = (tag, classe, pai, attrs) => {
    const e = doc.createElement(tag); e.className = classe;
    if (tag === 'button') e.type = 'button';
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (pai) pai.appendChild(e); return e;
  };
  const serie = (mountQuestUI.n = (mountQuestUI.n || 0) + 1), id = n => 'iq' + serie + '-' + n;
  const caixa = el('div', 'iq');

  const missao = el('div', 'iq-missao', caixa); missao.hidden = true;
  const chip = el('button', 'iq-chip', missao, {'aria-expanded': 'false', 'aria-controls': id('diario')});
  const farol = el('span', 'iq-farol', chip, {'aria-hidden': 'true'});
  farol.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 9h6l1.6 11H7.4z" fill="currentColor"/><path d="M8.6 5.2 12 2.6l3.4 2.6V8H8.6z" fill="currentColor"/><path d="M5.6 5.2 2.6 4M5.6 7.6l-3 1.2M18.4 5.2l3-1.2M18.4 7.6l3 1.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const chipTexto = el('span', 'iq-chip-texto', chip);
  const chipTecla = el('kbd', 'iq-tecla', chip, {'aria-hidden': 'true'}); chipTecla.textContent = 'Q';
  const diario = el('section', 'iq-diario', missao, {id: id('diario'), 'aria-labelledby': id('titulo')}); diario.hidden = true;
  const titulo = el('h2', 'iq-titulo', diario, {id: id('titulo')});
  const passos = el('ol', 'iq-passos', diario);
  const pe = el('div', 'iq-pe', diario);

  const acao = el('button', 'iq-acao', caixa); acao.hidden = true;
  const acaoNome = el('span', 'iq-acao-nome', acao);
  const bola = el('span', 'iq-bola', acao, {'aria-hidden': 'true'});
  bola.innerHTML = '<svg viewBox="0 0 72 72"><circle class="iq-laco-fundo" cx="36" cy="36" r="32"/><circle class="iq-laco" cx="36" cy="36" r="32" pathLength="100"/></svg><b class="iq-dedo">A</b><b class="iq-tec">E</b>';

  const veu = el('div', 'iq-veu', caixa); veu.hidden = true;
  const fala = el('div', 'iq-fala', caixa, {role: 'dialog', 'aria-labelledby': id('nome'), 'aria-describedby': id('leitor')}); fala.hidden = true;
  const opcoes = el('div', 'iq-opcoes', fala, {role: 'group', 'aria-label': 'Respostas'}); opcoes.hidden = true;
  const quadro = el('div', 'iq-quadro', fala);
  const rosto = el('div', 'iq-rosto', quadro, {'aria-hidden': 'true'});
  const nome = el('div', 'iq-nome', quadro, {id: id('nome')});
  const frase = el('p', 'iq-frase', quadro, {'aria-hidden': 'true'});
  const dita = el('span', 'iq-dita', frase), resto = el('span', 'iq-resto', frase);
  const segue = el('button', 'iq-segue', quadro, {'aria-label': 'Continuar'});
  el('i', 'iq-seta', segue);

  const ganho = el('div', 'iq-ganho', caixa, {role: 'dialog', 'aria-labelledby': id('ganho')}); ganho.hidden = true;
  const carta = el('button', 'iq-carta', ganho);
  const ganhoImg = el('span', 'iq-ganho-img', carta, {'aria-hidden': 'true'});
  const ganhoTxt = el('span', 'iq-ganho-txt', carta, {id: id('ganho')});
  const ganhoPre = el('small', '', ganhoTxt), ganhoNome = el('strong', '', ganhoTxt), ganhoTipo = el('small', '', ganhoTxt);
  ganhoPre.textContent = 'Você recebeu';

  const aviso = el('div', 'iq-aviso', caixa, {role: 'status'});
  const leitor = el('div', 'iq-leitor', caixa, {id: id('leitor'), role: 'status'});
  root.appendChild(caixa);

  /* recorte de uma folha de sprites: {src, x, y, w, h}. A escala (inteira) fica no CSS, em --z */
  function sprite(pai, s) {
    pai.textContent = '';
    if (!s || !texto(s.src)) return false;
    const j = el('span', 'iq-sprite', pai), i = el('img', '', j, {alt: '', draggable: 'false'});
    j.style.setProperty('--w', (s.w || 32) + 'px'); j.style.setProperty('--h', (s.h || 32) + 'px');
    i.style.left = -(s.x || 0) + 'px'; i.style.top = -(s.y || 0) + 'px'; i.src = s.src;
    return true;
  }

  /* ---------- estado só de tela ---------- */
  let vivo = true, aberta = null, fechada = null, linha = 0, pronta = true, letra = 0, sel = 0;
  let interacao = null, missaoAtual = null, premio = null, recebida = null, voltaFoco = null;
  let diarioAberto = false, confirmando = false, travada = '', trava = 0, chipRelogio = 0, avisoRelogio = 0, avisoId = null;
  const marca = {};                                                // última versão desenhada de cada parte
  const mudou = (k, v) => { const s = JSON.stringify(v === undefined ? null : v); if (marca[k] === s) return false; marca[k] = s; return true; };

  function modo() { return premio ? 'ganho' : aberta ? 'fala' : diarioAberto ? 'diario' : 'livre'; }

  function arruma() {
    const m = modo();
    root.dataset.ilhaUi = m;                                       // o host lê daqui se o treinador pode andar
    ganho.hidden = m !== 'ganho'; fala.hidden = m !== 'fala'; veu.hidden = m !== 'fala' && m !== 'ganho';
    acao.hidden = !interacao || m === 'fala' || m === 'ganho';
    missao.hidden = !missaoAtual || m === 'fala' || m === 'ganho';
    diario.hidden = !diarioAberto; chip.setAttribute('aria-expanded', String(diarioAberto));
  }

  /* ---------- intenções ---------- */
  function emite(i) {
    if (!vivo || !intencao(i)) return;
    const chave = i.type + ' ' + i.targetId;
    if (travada === chave) return;                                 // dois toques seguidos viram um pedido só
    travada = chave; para(trava); trava = espera(() => { travada = ''; }, TRAVA_MS);
    onIntent({type: i.type, targetId: i.targetId});
  }
  /* falar com alguém ou responder libera o mesmo diálogo para abrir de novo, se o host repetir o id */
  function pede(i) { fechada = null; emite(i); }

  /* ---------- foco ---------- */
  const foca = e => { try { e.focus({preventScroll: true}); } catch (_) { e.focus(); } };
  function guardaFoco() { if (!voltaFoco) voltaFoco = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : doc.body; }
  function devolveFoco() {
    if (modo() === 'fala' || modo() === 'ganho') return;
    const f = voltaFoco; voltaFoco = null;
    if (f && f !== doc.body && f.isConnected && !f.closest('[hidden]')) foca(f);
    else if (caixa.contains(doc.activeElement)) doc.activeElement.blur();
  }

  /* ---------- diálogo ---------- */
  function abreFala(d) {
    guardaFoco();
    aberta = d; linha = 0; diarioAberto = confirmando = false;
    nome.textContent = texto(d.name); nome.hidden = !texto(d.name);
    quadro.classList.toggle('sem-rosto', !sprite(rosto, d.portrait));
    arruma(); if (modo() === 'fala') mostraLinha();
  }
  function mostraLinha() {
    const t = texto(aberta.lines[linha]);
    para(letra); opcoes.hidden = true; opcoes.textContent = ''; quadro.classList.remove('pronta');
    leitor.textContent = (texto(aberta.name) ? aberta.name + ': ' : '') + t;
    pronta = false; foca(segue);
    if (calmo()) return terminaLinha();
    let n = 0; const letras = Array.from(t);
    const passo = () => {
      dita.textContent = letras.slice(0, n).join(''); resto.textContent = letras.slice(n).join('');
      if (n >= letras.length) return terminaLinha();
      n++; letra = espera(passo, LETRA_MS);
    };
    passo();
  }
  function terminaLinha() {
    para(letra); pronta = true;
    dita.textContent = texto(aberta.lines[linha]); resto.textContent = '';
    const fim = linha >= aberta.lines.length - 1, c = fim ? aberta.choices : [];
    quadro.classList.add('pronta'); quadro.classList.toggle('fim', fim);
    if (!c.length) return;
    sel = 0; opcoes.hidden = false;
    c.forEach((o, i) => {
      const b = el('button', 'iq-opcao', opcoes); b.textContent = o.label;
      b.onclick = () => escolhe(i); b.onfocus = () => { sel = i; };
    });
    foca(opcoes.firstChild);
  }
  function avanca() {
    if (!aberta) return;
    if (!pronta) return terminaLinha();
    if (linha < aberta.lines.length - 1) { linha++; return mostraLinha(); }
    if (!aberta.choices.length) fechaFala();                       // com respostas na tela, só elas decidem
  }
  function escolhe(i) {
    const o = aberta && aberta.choices[i]; if (!o) return;
    fechaFala(); if (o.intent) pede(o.intent);
  }
  function fechaFala() {
    if (!aberta) return;
    para(letra); fechada = aberta.id; aberta = null; leitor.textContent = '';
    arruma(); devolveFoco();
  }

  /* ---------- recompensa ---------- */
  function abreGanho(r) {
    guardaFoco(); para(letra);
    premio = r; diarioAberto = false;
    sprite(ganhoImg, r.image); ganhoNome.textContent = texto(r.name); ganhoTipo.textContent = texto(r.kind); ganhoTipo.hidden = !texto(r.kind);
    arruma(); foca(carta);
  }
  function fechaGanho() {
    if (!premio) return;
    premio = null; arruma();
    if (aberta) mostraLinha(); else devolveFoco();
  }

  /* ---------- objetivos ---------- */
  function desenhaMissao(q) {
    const s = lista(q.steps), ativos = s.filter(p => AGORA.has(p.status)), pausada = q.status === 'paused';
    const agora = pausada ? 'Missão pausada' : ativos.length ? texto(ativos[0].text) : q.rewardClaimable ? 'Recompensa esperando' : texto(q.title);
    missao.classList.toggle('pausada', pausada);
    if (mudou('chip', agora)) {
      chipTexto.textContent = agora; chip.classList.add('cheia');
      para(chipRelogio); chipRelogio = espera(() => chip.classList.remove('cheia'), CHIP_MS);
    }
    chip.setAttribute('aria-label', 'Objetivos: ' + agora);
    titulo.textContent = texto(q.title); passos.textContent = '';
    for (const p of s) {
      const f = FEITO.has(p.status), a = !f && AGORA.has(p.status), li = el('li', f ? 'feito' : a ? 'agora' : 'depois', passos);
      if (f || a) { li.textContent = texto(p.text); if (f) el('span', 'iq-leitor', li).textContent = ' (feito)'; }
      else li.setAttribute('aria-label', 'Ainda por descobrir');
    }
    desenhaPe();
  }
  function desenhaPe() {
    const q = missaoAtual, dentro = pe.contains(doc.activeElement); pe.textContent = ''; if (!q) return;
    const b = (t, classe, fn) => { const x = el('button', classe, pe); x.textContent = t; x.onclick = fn; };
    if (confirmando) {
      el('span', 'iq-certeza', pe).textContent = 'Largar a missão?';
      b('Largar', 'perigo', () => { confirmando = false; fechaDiario(); pede2('abandon'); });
      b('Ficar', '', () => { confirmando = false; desenhaPe(); });
      return;
    }
    if (q.status === 'paused') b('Retomar', '', () => pede2('resume'));
    else if (q.status === 'accepted' || q.status === 'active') b('Pausar', '', () => pede2('pause'));
    if (q.status !== 'rewardPending' && !q.rewardClaimable) b('Largar', 'leve', () => { confirmando = true; desenhaPe(); foca(pe.lastChild); });
    if (dentro) foca(pe.firstChild || chip);                       // trocar os botões não solta o foco do teclado
  }
  const pede2 = type => emite({type, targetId: missaoAtual && missaoAtual.id});
  function trocaDiario() { if (diarioAberto) fechaDiario(); else { diarioAberto = true; confirmando = false; desenhaPe(); arruma(); } }
  function fechaDiario() { if (!diarioAberto) return; const dentro = diario.contains(doc.activeElement); diarioAberto = confirmando = false; arruma(); if (dentro) foca(chip); }

  /* ---------- toque e mouse ---------- */
  chip.addEventListener('click', trocaDiario, sinal);
  acao.addEventListener('click', () => { if (interacao) pede(interacao); }, sinal);
  segue.addEventListener('click', avanca, sinal);
  veu.addEventListener('click', () => premio ? fechaGanho() : avanca(), sinal);
  carta.addEventListener('click', fechaGanho, sinal);

  /* ---------- teclado: um ouvinte só, na captura, para o host não andar durante a conversa ---------- */
  doc.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const alvo = e.target && e.target.closest ? e.target : doc.body;
    if (alvo.closest('input,textarea,select,[contenteditable]')) return;
    const m = modo(), k = e.code, botao = alvo.closest('button,a[href],summary');
    const nativo = k === 'Enter' || k === 'NumpadEnter' || k === 'Space', confirma = nativo || k === 'KeyE';
    const engole = () => { e.preventDefault(); e.stopPropagation(); };

    if (m === 'fala' || m === 'ganho') {
      if (ANDA.has(k)) {
        engole(); const n = opcoes.hidden ? 0 : opcoes.children.length;
        const d = k === 'ArrowDown' || k === 'KeyS' ? 1 : k === 'ArrowUp' || k === 'KeyW' ? -1 : 0;
        if (m === 'fala' && n && d) { sel = (sel + d + n) % n; foca(opcoes.children[sel]); }
      } else if (k === 'Escape') { engole(); if (!e.repeat) { if (m === 'ganho') fechaGanho(); else fechaFala(); } }
      else if (confirma) {
        if (e.repeat) return engole();                             // segurar a tecla não pula a conversa nem aceita nada
        if (nativo && botao && caixa.contains(botao)) return e.stopPropagation();   // o botão em foco já clica sozinho
        if (nativo && botao) return;
        engole();
        if (m === 'ganho') fechaGanho(); else if (!opcoes.hidden) escolhe(sel); else avanca();
      }
      return;
    }
    if (e.repeat) { if (nativo && botao && caixa.contains(botao)) engole(); return; }
    if (k === 'KeyQ' && missaoAtual) { engole(); trocaDiario(); }
    else if (k === 'Escape' && m === 'diario') { engole(); fechaDiario(); }
    else if (interacao && (k === 'KeyE' || nativo && !botao)) { engole(); pede(interacao); }
  }, {capture: true, signal: corta.signal});

  /* ---------- render ---------- */
  function render(view) {
    if (!vivo) return;
    const v = view || {}, q = v.quest || null;

    const i = v.interaction; interacao = intencao(i) && ACOES[i.type] ? {type: i.type, targetId: i.targetId} : null;
    if (mudou('acao', interacao && [interacao, i.label]) && interacao) {
      const t = texto(i.label) || ACOES[i.type];
      acaoNome.textContent = t; acao.setAttribute('aria-label', t);
      bola.classList.remove('fecha'); void bola.offsetWidth; bola.classList.add('fecha');   // o laço se fecha em volta do botão
    }

    missaoAtual = q && NO_HUD.has(q.status) && ID.test(texto(q.id)) ? {id: q.id, status: q.status, rewardClaimable: !!q.rewardClaimable} : null;
    if (!missaoAtual) { diarioAberto = confirmando = false; marca.chip = undefined; }
    if (mudou('missao', q && [q.id, q.title, q.status, q.steps, !!q.rewardClaimable]) && missaoAtual) { confirmando = false; desenhaMissao(q); }

    /* só comemora quando vê a virada: reabrir com a recompensa já recebida não repete a festa */
    const rc = q ? q.id + (q.rewardClaimed === true ? ' sim' : ' nao') : null, virou = q && recebida === q.id + ' nao' && rc === q.id + ' sim';
    if (q) recebida = rc;

    const a = v.notice;
    if (a && texto(a.text) && a.id !== avisoId) {
      avisoId = a.id; aviso.textContent = a.text; aviso.classList.add('vendo');
      para(avisoRelogio); avisoRelogio = espera(() => { aviso.classList.remove('vendo'); aviso.textContent = ''; }, AVISO_MS);
    } else if (!a) avisoId = null;

    arruma();
    if (virou && q.reward) abreGanho(q.reward);

    const d = v.dialogue;
    if (!d || !lista(d.lines).length) { fechada = null; if (aberta) { fechaFala(); fechada = null; } return; }
    if (d.id === fechada) return;
    if (!mudou('fala', d) && aberta) return;
    abreFala({id: d.id, name: d.name, portrait: d.portrait, lines: d.lines.map(texto),
      choices: lista(d.choices).filter(c => c && texto(c.label) && (!c.intent || intencao(c.intent))).map(c => ({label: c.label, intent: c.intent ? {type: c.intent.type, targetId: c.intent.targetId} : null}))});
  }

  function destroy() {
    if (!vivo) return;
    vivo = false; corta.abort(); relogios.forEach(t => win.clearTimeout(t)); relogios.clear();
    caixa.remove(); delete root.dataset.ilhaUi;
  }

  arruma();
  return {render, destroy};
}
