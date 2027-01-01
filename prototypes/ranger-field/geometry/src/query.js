/* Lê o corpo que pergunta e decide quais peças contam para ele. */
import {ALL_GROUPS, MAX_RADIUS, isBits, isLevel} from './common.js';
import {isShape} from './world.js';

/* body = {radius, mask?, level?, skip?, extra?}
     mask   famílias que barram este corpo; sem informar, todas barram
     level  andar atual, dado pelo host; sem informar, peças de qualquer andar barram
     skip   ids que não contam nesta consulta (porta já liberada pelo host, o próprio corpo)
     extra  peças móveis, já passadas por compileShape
   Devolve {q} ou {error}. */
export function readBody(body) {
  if (body === null || typeof body !== 'object') return {error: 'bad-body'};
  const {radius, mask = ALL_GROUPS, level = null, skip = null, extra = null} = body;
  if (!(Number.isFinite(radius) && radius > 0 && radius <= MAX_RADIUS)) return {error: 'bad-radius'};
  if (!isBits(mask)) return {error: 'bad-mask'};
  if (!isLevel(level)) return {error: 'bad-level'};
  if (skip !== null && !(skip instanceof Set)) return {error: 'bad-skip'};
  if (extra !== null && !(Array.isArray(extra) && extra.every(isShape))) return {error: 'bad-extra'};
  return {q: {radius, mask, level, skip, extra}};
}

export function counts(q, s) {
  return (s.groups & q.mask) !== 0
    && (q.level === null || s.level === null || s.level === q.level)
    && !(q.skip !== null && q.skip.has(s.id));
}
