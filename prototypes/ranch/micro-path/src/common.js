/* Números e conferências usados por todos. Distâncias em pixels do mapa. */

/* Folga mínima ao planejar. Como o passo é conferido sem ela, um trecho planejado nunca é recusado só por arredondamento. */
export const PLAN = 1 / 64;
/* Folga que o caminho prefere manter das paredes quando há espaço. */
export const COMFORT = 2;
/* Lado da casa da grade de planejamento. É o mesmo da máscara do rancho. */
export const CELL = 4;
/* Só estes jeitos de andar são daqui. Barco, nado, voo, pulo e cama continuam com as regras próprias do motor. */
export const WALK_MODES = Object.freeze(['walk', 'lava']);
/* Maior dt aceito de uma vez: o mesmo teto do laço do rancho. O que passar disso é descartado, não compensado. */
export const MAX_DT = 0.1;

export class NavError extends Error {
  constructor(code, detail = '') {
    super(detail ? code + ': ' + detail : code);
    this.name = 'NavError';
    this.code = code;
  }
}
export function need(ok, code, detail) { if (!ok) throw new NavError(code, detail); }

export const isPoint = (p) => p !== null && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.y);

/* Distância do ponto (px, py) ao trecho a→b. */
export function pointToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const size = dx * dx + dy * dy;
  const t = size > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / size)) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/* Número fixo entre 0 e 1 tirado de um texto. Serve para desempatar sem usar sorteio nenhum. */
export function hash01(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
