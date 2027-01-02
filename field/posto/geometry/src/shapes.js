/* Peças de parede para uma célula quadrada. São geometria elementar, montada por regra a partir do lado sólido;
   nomes e ordem são nossos.

     full           a célula inteira
     half-n|s|e|w   metade sólida encostada nesse lado
     corner-ne|...  triângulo de 45° que enche esse canto
     wedge-s-e      rampa 2:1 baixa: encostada no lado s, sobe de 0 até meia célula na direção e
     slab-s-e       rampa 2:1 alta: encostada no lado s, sobe de meia até uma célula na direção e

   Uma wedge seguida da slab de mesmo nome forma uma rampa contínua de duas células. */
import {CELL, need} from './common.js';

/* Cada lado: canto de origem, eixo ao longo do lado e eixo para dentro da célula, em unidades de célula. */
const SIDE = {
  s: {o: [0, 1], along: [1, 0], up: [0, -1], ends: ['w', 'e']},
  n: {o: [0, 0], along: [1, 0], up: [0, 1], ends: ['w', 'e']},
  w: {o: [0, 0], along: [0, 1], up: [1, 0], ends: ['n', 's']},
  e: {o: [1, 0], along: [0, 1], up: [-1, 0], ends: ['n', 's']}
};

/* Sólido encostado no lado, com uma altura em cada ponta (0 a 1). */
function against(side, first, last) {
  const {o, along, up} = SIDE[side];
  const at = (a, h) => [o[0] + along[0] * a + up[0] * h, o[1] + along[1] * a + up[1] * h];
  const points = [at(0, 0), at(1, 0)];
  if (last > 0) points.push(at(1, last));
  if (first > 0) points.push(at(0, first));
  return points;
}

const table = new Map([['full', against('s', 1, 1)]]);
for (const side of ['n', 's', 'e', 'w']) table.set('half-' + side, against(side, 0.5, 0.5));
for (const v of ['n', 's']) for (const h of ['e', 'w']) table.set('corner-' + v + h, against(v, h === 'w' ? 1 : 0, h === 'e' ? 1 : 0));
for (const [kind, low, high] of [['wedge', 0, 0.5], ['slab', 0.5, 1]]) {
  for (const side of ['n', 's', 'e', 'w']) {
    const [first, last] = SIDE[side].ends;
    table.set([kind, side, first].join('-'), against(side, high, low));
    table.set([kind, side, last].join('-'), against(side, low, high));
  }
}

export const SHAPE_NAMES = Object.freeze([...table.keys()]);

/* Vértices da peça `name` na célula cujo canto de cima à esquerda é (x, y). */
export function shapePoints(name, x = 0, y = 0, cell = CELL) {
  need(table.has(name), 'bad-shape-name', String(name));
  return table.get(name).map(([a, b]) => ({x: x + a * cell, y: y + b * cell}));
}
