/* Configuração e as faixas de atualização. Tudo que é contado em "ticks" usa a batida fixa de `tick` segundos. */

export class SchedulerError extends Error {
  constructor(code, detail = '') {
    super(detail ? code + ': ' + detail : code);
    this.name = 'SchedulerError';
    this.code = code;
  }
}

export const COMPANION = 0;
export const VISIBLE = 1;
export const NEAR = 2;
export const FAR = 3;
export const REST = 4;
export const BANDS = Object.freeze(['companion', 'visible', 'near', 'far', 'rest']);

/* A roda tem 64 casas: um intervalo de até 32 ticks nunca dá a volta nela. */
export const WHEEL = 64;
const MAX_PERIOD = 32;

export const DEFAULTS = Object.freeze({
  seed: 1,
  tick: 1 / 60,
  /* O quadro mais longo que conta, igual ao laço atual do rancho. O resto do tempo é perdido, não compensado. */
  maxFrame: 0.1,
  cell: 64,
  /* De quantos em quantos ticks cada faixa anda. A dos visíveis depende de quantos são, com os limiares do laço atual. */
  periods: Object.freeze({companion: 2, near: 6, far: 16, rest: 16}),
  visiblePeriods: Object.freeze([
    Object.freeze({upTo: 96, period: 2}),
    Object.freeze({upTo: 200, period: 3}),
    Object.freeze({upTo: Infinity, period: 4})
  ]),
  /* Quanto cada faixa pode esperar a mais quando o orçamento não dá para todos. */
  slack: Object.freeze({visible: 0, near: 6, far: 16, rest: 16}),
  /* O maior pedaço de tempo que um ator recebe de uma vez. O que passar disso é descartado. */
  catchUp: Object.freeze({shown: 6, hidden: 24}),
  /* Cada micropasso cobre no máximo estes ticks. */
  maxStepTicks: 2,
  /* Atendidos por quadro mesmo com orçamento zero. É o que impede alguém de esperar para sempre. */
  minPerFrame: 4,
  /* Folga em volta da vista, em px, e largura da faixa "near", em células. */
  viewPad: Object.freeze({x: 80, top: 80, bottom: 120}),
  nearCells: 2,
  /* Distância pessoal (vezes a soma dos raios) e sobra da busca de vizinhos, em px. */
  space: 1.15,
  slop: 2,
  /* Velocidade assumida para quem não informa a sua: a maior do rancho hoje, em px/s. */
  speed: 130,
  /* Os únicos modos que andam pela fila, os mesmos da MICRO-B. Nado, voo, cama, pulo, lancha, sumiço, cena e qualquer
     nome desconhecido ficam com o anfitrião: ocupam lugar no índice, mas nunca recebem vez. */
  walkModes: Object.freeze(['walk', 'lava']),
  /* Modos parados: recebem tempo de longe em longe, para os contadores do anfitrião. */
  restModes: Object.freeze(['rest', 'sleep']),
  now: null,
  positionOf: null
});

const isNum = (v, min, max) => typeof v === 'number' && v >= min && v <= max;
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

function need(ok, what) {
  if (!ok) throw new SchedulerError('bad-option', what);
}

export function readOptions(given = {}) {
  need(given !== null && typeof given === 'object', 'options');
  for (const k of Object.keys(given)) need(Object.hasOwn(DEFAULTS, k), k);
  const o = {...DEFAULTS, ...given};
  for (const k of ['periods', 'slack', 'catchUp', 'viewPad']) {
    const part = given[k] ?? {};
    need(typeof part === 'object', k);
    for (const q of Object.keys(part)) need(Object.hasOwn(DEFAULTS[k], q), k + '.' + q);
    o[k] = {...DEFAULTS[k], ...part};
  }
  need(Number.isInteger(o.seed), 'seed');
  need(isNum(o.tick, 1 / 240, 1 / 10), 'tick');
  need(isNum(o.maxFrame, o.tick, 1) && o.maxFrame / o.tick <= MAX_PERIOD, 'maxFrame');
  need(isNum(o.cell, 8, 1024), 'cell');
  for (const k of Object.keys(o.periods)) need(isInt(o.periods[k], 1, MAX_PERIOD), 'periods.' + k);
  for (const k of Object.keys(o.slack)) need(isInt(o.slack[k], 0, 10000), 'slack.' + k);
  for (const k of Object.keys(o.catchUp)) need(isInt(o.catchUp[k], 1, 600), 'catchUp.' + k);
  for (const k of Object.keys(o.viewPad)) need(isNum(o.viewPad[k], 0, 4096), 'viewPad.' + k);
  need(Array.isArray(o.visiblePeriods) && o.visiblePeriods.length > 0, 'visiblePeriods');
  o.visiblePeriods = Array.from(o.visiblePeriods, (s, i) => {
    need(s !== null && typeof s === 'object' && typeof s.upTo === 'number' && isInt(s.period, 1, MAX_PERIOD), 'visiblePeriods');
    need(i === 0 || s.upTo > o.visiblePeriods[i - 1].upTo, 'visiblePeriods');
    return {upTo: s.upTo, period: s.period};
  });
  need(o.visiblePeriods.at(-1).upTo === Infinity, 'visiblePeriods: o último precisa valer para qualquer quantidade');
  need(isInt(o.maxStepTicks, 1, MAX_PERIOD), 'maxStepTicks');
  need(isInt(o.minPerFrame, 1, 1e6), 'minPerFrame');
  need(isInt(o.nearCells, 0, 64), 'nearCells');
  need(isNum(o.space, 1, 4), 'space');
  need(isNum(o.slop, 0, 64), 'slop');
  need(isNum(o.speed, 1, 4000), 'speed');
  for (const k of ['walkModes', 'restModes']) {
    need(Array.isArray(o[k]) && o[k].every((m) => typeof m === 'string'), k);
    o[k] = new Set(o[k]);
  }
  need(o.now === null || typeof o.now === 'function', 'now');
  need(o.positionOf === null || typeof o.positionOf === 'function', 'positionOf');
  return o;
}
