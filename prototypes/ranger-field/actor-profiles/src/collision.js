/* Opções de colisão por perfil. O módulo nunca escolhe sozinho: sem pedido, vale a base retangular da FIELD-B-R2.
   Nada é encolhido para caber: o que não cabe no módulo escolhido volta para a base de sempre, com o motivo. */
import {peek, positive} from './common.js';

/* DEFAULT_FOOTPRINT e o limite de readFootprint da FIELD-B-R2 (dcd9f3a). Os testes conferem com o código dela. */
export const B_LEGACY_FOOTPRINT = Object.freeze({left: 5, right: 5, up: 4, down: 2});
export const B_SIDE_LIMIT = 8;
/* MAX_RADIUS da FIELD-D-R1 (bd495a2). */
export const D_RADIUS_LIMIT = 64;
const SIDES = ['left', 'right', 'up', 'down'];

const sixteenth = (n) => Math.ceil(n * 16 - 1e-9) / 16;
const legacy = (reason = null, asked = null) => Object.freeze({kind: 'footprint', origin: 'legacy', footprint: B_LEGACY_FOOTPRINT, radius: null, reason, asked});

function footprint(sides, origin) {
  if (!SIDES.every((s) => positive(sides[s]) && Number.isInteger(sides[s] * 16))) return legacy('bad-footprint');
  const f = Object.freeze({left: sides.left, right: sides.right, up: sides.up, down: sides.down});
  if (SIDES.some((s) => f[s] >= B_SIDE_LIMIT)) return legacy('footprint-over-limit', f);
  return Object.freeze({kind: 'footprint', origin, footprint: f, radius: null, reason: null, asked: null});
}

function circle(radius, origin) {
  if (!positive(radius)) return legacy('bad-radius');
  if (radius > D_RADIUS_LIMIT) return legacy('radius-over-limit', radius);
  return Object.freeze({kind: 'circle', origin, footprint: null, radius, reason: null, asked: null});
}

/* choice:
     undefined ou {use: 'legacy'}                       base 10 × 6 da FIELD-B-R2
     {use: 'footprint', left, right, up, down}          base escrita à mão
     {use: 'footprint', from: 'ranch'}                  largura que o rancho já usa para este corpo
     {use: 'circle', radius}                            círculo da FIELD-D-R1
     {use: 'circle', from: 'ranch'}                     círculo com a meia largura que o rancho já usa */
export function resolveCollision(ranch, choice) {
  if (choice === undefined || choice === null) return legacy();
  const use = peek(choice, 'use');
  const from = peek(choice, 'from');
  if (use === 'legacy') return legacy();
  if (from !== undefined && from !== 'ranch') return legacy('bad-choice');
  if (use === 'circle') return from ? circle(ranch.radius, 'ranch') : circle(peek(choice, 'radius'), 'chosen');
  if (use === 'footprint') {
    if (!from) return footprint(Object.fromEntries(SIDES.map((s) => [s, peek(choice, s)])), 'chosen');
    /* livre(): pontos em ±r na linha do pé e em −0,6 r acima dela; abaixo do pé, nada. A FIELD-B pede um mínimo. */
    const r = sixteenth(ranch.radius);
    return footprint({left: r, right: r, up: sixteenth(ranch.radius * .6), down: 1 / 16}, 'ranch');
  }
  return legacy('bad-choice');
}

/* A FIELD-B-R2 recusa companheiro com qualquer lado maior que o do treinador. Aqui a base maior vira a do treinador, com motivo. */
export function companionFootprint(collision, trainer = B_LEGACY_FOOTPRINT) {
  if (collision.kind !== 'footprint') return Object.freeze({footprint: trainer, reason: 'circle-not-in-field-b'});
  const big = SIDES.some((s) => collision.footprint[s] > trainer[s]);
  return Object.freeze({footprint: big ? trainer : collision.footprint, reason: big ? 'companion-over-trainer' : null});
}
