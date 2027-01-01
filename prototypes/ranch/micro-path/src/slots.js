/* Lugares em volta de uma âncora que o motor já escolheu. Cada um que chega recebe o lugar livre mais perto do centro em que
   o corpo cabe, sem encostar em quem já está e com caminho a pé até lá. Não há número máximo: os anéis crescem enquanto houver chão. */
import {PLAN, isPoint, need} from './common.js';

const RING = 4;

export function createSlots(nav, anchor, {gap = 2} = {}) {
  need(nav && typeof nav.reaches === 'function', 'bad-navigator');
  need(isPoint(anchor) && gap >= 0, 'bad-anchor');
  const center = {x: anchor.x, y: anchor.y};
  const taken = new Map();
  /* Para cada tamanho, o primeiro anel que ainda pode ter lugar. Volta ao começo quando alguém sai ou o mapa muda. */
  const from = new Map();
  let revision = null;
  /* As vagas são da cena em que a primeira foi pedida. */
  let epoch = null;

  /* `position` é onde o Pokémon está: o lugar precisa ser alcançável a pé a partir dali. */
  function claim(actorId, body, position, movementMode = 'walk') {
    const oracle = nav.oracle;
    need(oracle !== null, 'no-scene');
    epoch ??= nav.epoch;
    /* Pedido que chegou depois da troca de cena: a âncora não é daqui. Não mexe em quem já tem lugar. */
    if (epoch !== nav.epoch) return null;
    if (revision !== oracle.revision) { revision = oracle.revision; from.clear(); }
    const shape = oracle.readBody({...body, mode: movementMode});
    need(shape !== null && isPoint(position), 'bad-claim');
    const old = taken.get(actorId);
    if (old && old.key === shape.key && oracle.canStand(shape, old.x, old.y)) return {x: old.x, y: old.y, ring: old.ring, isNew: false};
    taken.delete(actorId);
    const limit = Math.ceil(Math.hypot(oracle.width, oracle.height) / RING);
    for (let ring = from.get(shape.key) ?? 0; ring <= limit; ring++) {
      const rho = ring * RING;
      const n = Math.max(1, Math.ceil(2 * Math.PI * rho / RING));
      let free = false;
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n;
        const x = center.x + Math.cos(a) * rho;
        const y = center.y + Math.sin(a) * rho;
        if (!oracle.canStand(shape, x, y, PLAN)) continue;
        let clash = false;
        for (const t of taken.values()) if (Math.hypot(t.x - x, t.y - y) < t.r + shape.r + gap) { clash = true; break; }
        if (clash) continue;
        free = true;
        if (!nav.reaches(body, position, {x, y}, movementMode)) continue;
        taken.set(actorId, {x, y, r: shape.r, ring, key: shape.key});
        return {x, y, ring, isNew: true};
      }
      if (!free && (from.get(shape.key) ?? 0) === ring) from.set(shape.key, ring + 1);
    }
    return null;
  }

  return {
    claim,
    release(actorId) { const had = taken.delete(actorId); if (had) from.clear(); return had; },
    get size() { return taken.size; },
    list: () => [...taken].map(([actorId, t]) => ({actorId, x: t.x, y: t.y, r: t.r, ring: t.ring}))
  };
}
