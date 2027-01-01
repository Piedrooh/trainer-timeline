/* Apoio dos testes. O fiscal calcula distâncias com contas próprias, sobre os vértices crus,
   sem usar sweep.js, move.js nem o índice do mundo: um erro lá não se esconde aqui. */
import {readFileSync} from 'node:fs';
import {createWorld, shapePoints} from '../index.js';

export const patioSource = () => JSON.parse(readFileSync(new URL('../fixtures/patio-prova.json', import.meta.url), 'utf8'));

export const LEGEND = {'.': null, '#': 'full', '/': 'corner-se', '\\': 'corner-sw', 'L': 'corner-ne', 'J': 'corner-nw',
  a: 'wedge-s-e', A: 'slab-s-e', b: 'wedge-s-w', B: 'slab-s-w'};

/* Grade de letras → fonte de mundo. */
export function grid(rows, extra = {}) {
  return {width: rows[0].length * 16, height: rows.length * 16, cells: {rows, legend: LEGEND}, ...extra};
}
export const open = (cols, rows, shapes = []) => createWorld({width: cols * 16, height: rows * 16, shapes});

/* ---- Fiscal independente ---- */

/* Todas as peças de uma fonte, como listas de pontos. */
export function pieces(source) {
  const list = [];
  if (source.cells) source.cells.rows.forEach((row, cy) => [...row].forEach((c, cx) => {
    const spec = typeof source.cells.legend[c] === 'string' ? {shape: source.cells.legend[c]} : source.cells.legend[c];
    if (spec) list.push({id: 'cell-' + cx + '-' + cy, groups: spec.groups ?? 1, level: spec.level ?? null, points: shapePoints(spec.shape, cx * 16, cy * 16)});
  }));
  for (const s of source.shapes ?? []) list.push({id: s.id, groups: s.groups ?? 1, level: s.level ?? null, points: s.points ?? s.segment});
  const {width: w, height: h} = source;
  for (const [id, a, b] of [['n', [0, 0], [w, 0]], ['s', [0, h], [w, h]], ['w', [0, 0], [0, h]], ['e', [w, 0], [w, h]]]) {
    list.push({id: 'world-' + id, groups: 0xffffffff, level: null, points: [a, b].map(([x, y]) => ({x, y}))});
  }
  return list;
}

const blocks = (p, body) => ((p.groups & (body.mask ?? 0xffffffff)) !== 0) && (body.level == null || p.level === null || p.level === body.level);

function pointToLine(p, a, b) {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const k = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
  return Math.sqrt((p.x - a.x - k * (b.x - a.x)) ** 2 + (p.y - a.y - k * (b.y - a.y)) ** 2);
}

/* Dentro do polígono? Conta cruzamentos de uma reta, serve para qualquer ordem de vértices. */
function within(p, pts) {
  let odd = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) odd = !odd;
  }
  return odd;
}

const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const crosses = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

/* Menor distância de um trecho de caminho (a → b) até uma peça. Negativa quando entra nela. */
function pathToPiece(a, b, pts) {
  if (pts.length > 2 && (within(a, pts) || within(b, pts))) return -1;
  let best = Infinity;
  for (let i = 0; i < (pts.length === 2 ? 1 : pts.length); i++) {
    const c = pts[i];
    const d = pts[(i + 1) % pts.length];
    if (crosses(a, b, c, d)) return -1;
    best = Math.min(best, pointToLine(a, c, d), pointToLine(b, c, d), pointToLine(c, a, b), pointToLine(d, a, b));
  }
  return best;
}

export function gapOn(list, a, b, body = {}) {
  let best = Infinity;
  for (const p of list) if (blocks(p, body)) best = Math.min(best, pathToPiece(a, b, p.points));
  return best;
}

/* Confere o caminho inteiro de um resultado: cada trecho entre contatos fica a pelo menos `radius` de tudo.
   Devolve o problema, ou null. É isto que prova que não houve atravessamento nem salto. */
export function problem(list, body, from, delta, r) {
  const stops = [from, ...r.contacts.map((c) => c.at), {x: r.x, y: r.y}];
  let walked = 0;
  for (let i = 1; i < stops.length; i++) {
    const d = gapOn(list, stops[i - 1], stops[i], body);
    if (d < body.radius) return 'a ' + d + ' px da parede no trecho ' + i;
    walked += Math.hypot(stops[i].x - stops[i - 1].x, stops[i].y - stops[i - 1].y);
  }
  if (walked > Math.hypot(delta.x, delta.y) * (1 + 1e-12) + 1e-9) return 'andou ' + walked + ', mais que o pedido';
  return null;
}

/* Sorteio com semente, para uma falha poder ser repetida. */
export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Gira e espelha uma fonte feita só de `shapes` em volta do centro do mundo quadrado. */
export const TURNS = Array.from({length: 8}, (_, i) => (size, p) => {
  let x = p.x - size / 2;
  let y = p.y - size / 2;
  if (i >= 4) x = -x;
  for (let k = 0; k < i % 4; k++) [x, y] = [-y, x];
  return {x: x + size / 2, y: y + size / 2};
});
export const turnVector = (i, v) => TURNS[i](0, v);
