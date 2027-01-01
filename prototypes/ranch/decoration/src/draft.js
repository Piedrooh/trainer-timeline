/* O fantasma da peça enquanto o jogador escolhe o lugar. Vive só na memória: cancelar, recarregar ou trocar de conta não deixa rastro. */
import {fail, isInt} from './common.js';
import {LIMITS} from './state.js';

/* desk é o que a sessão empresta: item, grid, look(placement) -> motivos, save(placement, opId, opções) e leave(). */
export function createDraft(desk, {kind, opId, start, before}) {
  const piece = {...start};
  let phase = 'open';
  const snap = (n) => Math.round(n / desk.grid) * desk.grid;
  const placed = () => piece.x !== null;

  function get() {
    const reasons = phase === 'closed' ? ['draft-closed'] : placed() ? desk.look(piece) : ['no-position'];
    return {kind, phase, ...piece, ok: phase === 'open' && reasons.length === 0, reasons};
  }
  /* Nada muda enquanto grava, nem depois que fecha. Sem saber se gravou (unsure), só cabe confirmar de novo, igual, ou cancelar e olhar o save. */
  const edit = (change) => { if (phase === 'open') change(); return get(); };

  const draft = {
    get,
    /* Coordenada do mapa em px, do canto superior esquerdo da base. Encaixa no grid; número impossível não move a peça. */
    at: (x, y) => edit(() => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || ![snap(x), snap(y)].every((n) => isInt(Math.abs(n), 0, LIMITS.coordinate))) return;
      /* fora do mapa pela esquerda ou por cima: fica na beirada, como o dedo que passou da tela */
      piece.x = Math.max(0, snap(x)); piece.y = Math.max(0, snap(y));
    }),
    /* Próxima posição que a peça permite. Peça de uma posição só continua igual. */
    rotate: () => edit(() => { const {rotations} = desk.item; piece.rotation = rotations[(rotations.indexOf(piece.rotation) + 1) % rotations.length]; }),
    setVariant: (variant) => edit(() => { if (desk.item.variants.includes(variant)) piece.variant = variant; }),
    /* Confere tudo de novo com a trava na mão e só então grava. Recusado, o rascunho continua aberto para tentar outro lugar. */
    async confirm({signal} = {}) {
      if (phase === 'saving' || phase === 'closed') return fail(phase === 'saving' ? 'draft-busy' : 'draft-closed');
      if (!placed()) return fail('no-position');
      let result, after = phase;
      phase = 'saving';
      try {
        result = await desk.save({...piece}, {opId, before, signal, stop: () => (phase === 'saving' ? null : 'cancelled')});
        if (result.reason === 'write-unconfirmed') after = 'unsure';
      } finally {
        if (phase === 'saving') phase = after;
      }
      if (result.ok) close();
      return result;
    },
    /* Antes de gravar, desiste. Depois, não desfaz nada: para isso existe undo(). */
    cancel() { const was = phase !== 'closed'; close(); return was; }
  };
  function close() { if (phase !== 'closed') { phase = 'closed'; desk.leave(draft); } }
  return draft;
}
