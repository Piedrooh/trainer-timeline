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
  let moving = null;
  if (extra !== null) {
    if (!Array.isArray(extra)) return {error: 'bad-extra'};
    /* Por posição, porque `every` e `forEach` pulam buracos. A lista conferida é copiada: é ela que a consulta usa. */
    moving = [];
    for (let i = 0; i < extra.length; i++) {
      const s = extra[i];
      if (!isShape(s)) return {error: 'bad-extra'};
      moving.push(s);
    }
  }
  return {q: {radius, mask, level, skip, extra: moving}};
}

export function counts(q, s) {
  return (s.groups & q.mask) !== 0
    && (q.level === null || s.level === null || s.level === q.level)
    && !(q.skip !== null && q.skip.has(s.id));
}
