/* Constantes e peças pequenas que todos os módulos usam. */
export const CELL = 16;
/* Passo próprio da simulação. Não é uma unidade medida no Ranger. */
export const STEP = 1 / 60;
/* Um tick nunca simula mais que isto (0,25 s). O resto do tempo é descartado e informado. */
export const MAX_STEPS_PER_TICK = 15;
/* Maior trecho andado de uma vez antes de reavaliar terreno, porta e colisão. */
export const SUBSTEP = 1;

export const MATERIALS = Object.freeze(['shortGrass', 'tallGrass', 'shallowWater', 'deepWater', 'stone', 'stairs', 'ground']);

/* Direção 0 a 7, em sentido anti-horário a partir de "para baixo". y cresce para baixo. */
const D = Math.SQRT1_2;
export const DIRECTIONS = Object.freeze([
  {name: 'S', x: 0, y: 1}, {name: 'SE', x: D, y: D}, {name: 'E', x: 1, y: 0}, {name: 'NE', x: D, y: -D},
  {name: 'N', x: 0, y: -1}, {name: 'NW', x: -D, y: -D}, {name: 'W', x: -1, y: 0}, {name: 'SW', x: -D, y: D}
].map(Object.freeze));

export const CARDINAL = Object.freeze({N: DIRECTIONS[4], S: DIRECTIONS[0], E: DIRECTIONS[2], W: DIRECTIONS[6]});

/* Erro de montagem (mapa, fixture ou opção impossível). Entrada ruim durante o jogo nunca lança. */
export class FieldError extends Error {
  constructor(code, detail) {
    super(detail ? code + ': ' + detail : code);
    this.name = 'FieldError';
    this.code = code;
  }
}

/* Vetor qualquer → direção 0 a 7, ou -1 quando não há direção. */
export function directionOf(dx, dy, deadzone = 0) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return -1;
  const size = Math.hypot(dx, dy);
  if (size === 0 || size < deadzone) return -1;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  /* tan(22,5°): abaixo disso é reto, acima é diagonal. */
  const T = Math.SQRT2 - 1;
  const h = ax > ay * T ? Math.sign(dx) : 0;
  const v = ay > ax * T ? Math.sign(dy) : 0;
  return DIRECTIONS.findIndex((d) => Math.sign(d.x) === h && Math.sign(d.y) === v);
}
