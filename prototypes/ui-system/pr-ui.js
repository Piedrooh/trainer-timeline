/* Comportamento comum dos menus: abas, diálogo com foco preso e devolvido, aviso e chave. Não lê nem grava nada do jogo:
   quem usa passa as funções. Nenhum evento de jogo sai daqui por redesenhar a tela. */
const focaveis = 'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex]:not([tabindex="-1"])';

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

/* Folha ou diálogo: o foco entra, circula, e volta para quem abriu. Esc fecha. Em ação destrutiva, comece pelo botão seguro. */
export function prendeFoco(painel, {aoFechar, comeca} = {}) {
  const doc = painel.ownerDocument, antes = doc.activeElement;
  const lista = () => [...painel.querySelectorAll(focaveis)].filter((n) => !n.closest('[hidden]'));
  const tecla = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aoFechar?.('esc'); return; }
    if (e.key !== 'Tab') return;
    const l = lista(); if (!l.length) return;
    const fora = !painel.contains(doc.activeElement);
    if (e.shiftKey && (fora || doc.activeElement === l[0])) { e.preventDefault(); l.at(-1).focus(); }
    else if (!e.shiftKey && (fora || doc.activeElement === l.at(-1))) { e.preventDefault(); l[0].focus(); }
  };
  painel.addEventListener('keydown', tecla);
  (comeca ?? lista()[0] ?? painel).focus();
  return () => { painel.removeEventListener('keydown', tecla); if (antes?.isConnected) antes.focus(); };
}

/* O aviso é curto e some; erro que precisa de ação não é aviso, é .pr-nota na própria tela. */
export function avisa(tela, texto, {icone = '', ms = 3200} = {}) {
  tela.querySelector(':scope > .pr-aviso')?.remove();
  const n = tela.ownerDocument.createElement('div');
  n.className = 'pr-aviso'; n.setAttribute('role', 'status'); n.innerHTML = icone;
  const s = tela.ownerDocument.createElement('span'); s.textContent = texto; n.append(s); tela.append(n);
  const t = setTimeout(() => n.remove(), ms);
  return () => { clearTimeout(t); n.remove(); };
}

export function ligaChave(botao, aoTrocar) {
  const f = () => { const v = botao.getAttribute('aria-checked') !== 'true'; botao.setAttribute('aria-checked', String(v)); aoTrocar?.(v); };
  botao.addEventListener('click', f); return () => botao.removeEventListener('click', f);
}
