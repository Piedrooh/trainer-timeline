/* Comportamento comum dos menus: abas, foco de folha e diálogo, aviso e chave. Não lê nem grava nada do jogo:
   quem usa passa as funções. Nenhum evento de jogo sai daqui por redesenhar a tela. */
import {icone as desenho} from './pr-icones.js';
const focaveis = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true]';
/* só o que o Tab alcança de verdade: nada escondido por CSS, inerte, desligado (também por fieldset) ou com tabindex negativo */
const alcanca = (n) => n.tabIndex >= 0 && !n.matches(':disabled') && !n.closest('[inert]') && n.getClientRects().length > 0 && getComputedStyle(n).visibility === 'visible';

/* setas, Home e End trocam de aba; aoTrocar só dispara quando a aba muda de verdade */
export function ligaAbas(lista, aoTrocar) {
  const abas = [...lista.querySelectorAll('[role=tab]')];
  const vai = (aba, foca) => {
    if (!aba || aba.getAttribute('aria-selected') === 'true') return;
    for (const a of abas) { a.setAttribute('aria-selected', String(a === aba)); a.tabIndex = a === aba ? 0 : -1; }
    if (foca) aba.focus();
    aoTrocar?.(aba.dataset.aba);
  };
  for (const a of abas) a.tabIndex = a.getAttribute('aria-selected') === 'true' ? 0 : -1;
  const clique = (e) => vai(e.target.closest('[role=tab]'));
  const tecla = (e) => {
    const i = abas.indexOf(e.target.closest('[role=tab]')); if (i < 0) return;
    const n = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1}[e.key]; if (n === undefined) return;
    e.preventDefault(); vai(abas[(n + abas.length) % abas.length], true);
  };
  lista.addEventListener('click', clique); lista.addEventListener('keydown', tecla);
  return () => { lista.removeEventListener('click', clique); lista.removeEventListener('keydown', tecla); };
}

/* Folha ou diálogo: o foco entra, circula, e volta para quem abriu. Esc pede para fechar. Empilhados, só o de cima manda.
   Em ação destrutiva, comece pelo botão seguro. */
const pilha = [];
export function prendeFoco(painel, {aoFechar, comeca} = {}) {
  if (typeof aoFechar !== 'function') throw new TypeError('prendeFoco precisa de aoFechar');
  const doc = painel.ownerDocument, antes = doc.activeElement, eu = {}, punha = !painel.hasAttribute('tabindex');
  const lista = () => [...painel.querySelectorAll(focaveis)].filter(alcanca), topo = () => pilha.at(-1) === eu;
  const entra = () => (comeca && painel.contains(comeca) && alcanca(comeca) ? comeca : lista()[0] ?? painel).focus();
  const tecla = (e) => {
    if (!topo()) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aoFechar('esc'); return; }
    if (e.key !== 'Tab') return;
    const l = lista(), i = l.indexOf(doc.activeElement);
    if (!l.length) { e.preventDefault(); painel.focus(); return; }
    if (i < 0 && painel.contains(doc.activeElement) && doc.activeElement !== painel) return;
    if (e.shiftKey ? i <= 0 : i < 0 || i === l.length - 1) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0).focus(); }
  };
  const fugiu = (e) => { if (topo() && !painel.contains(e.target)) entra(); };
  if (punha) painel.tabIndex = -1;
  pilha.push(eu); doc.addEventListener('keydown', tecla, true); doc.addEventListener('focusin', fugiu); entra();
  return () => {
    const k = pilha.indexOf(eu); if (k < 0) return;
    pilha.splice(k, 1); doc.removeEventListener('keydown', tecla, true); doc.removeEventListener('focusin', fugiu); if (punha) painel.removeAttribute('tabindex');
    if (antes?.isConnected) antes.focus();
  };
}

/* O aviso é curto e some; erro que precisa de ação não é aviso, é .pr-nota na própria tela. icone é um nome de pr-icones.js, nunca HTML. */
export function avisa(tela, texto, {icone = '', ms = 3200} = {}) {
  tela.querySelector(':scope > .pr-aviso')?.remove();
  const n = tela.ownerDocument.createElement('div'), s = tela.ownerDocument.createElement('span');
  n.className = 'pr-aviso'; n.setAttribute('role', 'status'); if (icone) n.innerHTML = desenho(icone);
  s.textContent = texto; n.append(s); tela.append(n);
  const t = setTimeout(() => n.remove(), ms);
  return () => { clearTimeout(t); n.remove(); };
}

export function ligaChave(botao, aoTrocar) {
  const f = () => { const v = botao.getAttribute('aria-checked') !== 'true'; botao.setAttribute('aria-checked', String(v)); aoTrocar?.(v); };
  botao.addEventListener('click', f); return () => botao.removeEventListener('click', f);
}
