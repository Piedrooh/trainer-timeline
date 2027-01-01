/* Lê peças de parede e monta um mundo parado, com um índice por célula para consultas locais.
   O mundo não muda depois de criado. O que se move (porta, NPC) entra por consulta, em `extra`. */
import {CELL, MAX_SIDE, isBits, isLevel, isPoint, need} from './common.js';
import {shapePoints} from './shapes.js';

const MAX_POINTS = 32;
const MIN_EDGE = 1 / 64;
const LIMIT = MAX_SIDE * 2;

/* Só o que saiu daqui já conferido entra nas consultas. */
const madeShapes = new WeakSet();
const madeWorlds = new WeakSet();
export const isShape = (s) => madeShapes.has(s);
export const isWorld = (w) => madeWorlds.has(w);

const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 64;

/* Confere e prepara uma peça: polígono convexo ({points}) ou parede sem espessura ({segment: [a, b]}).
   A ordem dos vértices pode ser qualquer uma das duas; a normal sai sempre para fora. */
export function compileShape(source) {
  need(source !== null && typeof source === 'object', 'bad-shape');
  const {id, groups = 1, level = null} = source;
  need(isId(id), 'bad-id', String(id));
  need(isBits(groups) && groups !== 0, 'bad-groups', id);
  need(isLevel(level), 'bad-level', id);
  const thin = source.segment !== undefined;
  need(thin !== (source.points !== undefined), 'bad-shape', id + ': use points ou segment');
  let points = thin ? source.segment : source.points;
  need(Array.isArray(points) && points.length <= MAX_POINTS, 'bad-points', id);
  /* Array.from troca buraco por undefined, que a conferência recusa. */
  points = Array.from(points);
  need(thin ? points.length === 2 : points.length >= 3, 'bad-points', id);
  need(points.every((p) => isPoint(p) && Math.abs(p.x) <= LIMIT && Math.abs(p.y) <= LIMIT), 'bad-points', id);
  points = points.map(({x, y}) => ({x, y}));

  let area = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    need(Math.hypot(q.x - p.x, q.y - p.y) >= MIN_EDGE, 'bad-points', id + ': lado curto demais');
    /* Contas relativas ao primeiro vértice, para não perder precisão longe da origem. */
    area += (p.x - points[0].x) * (q.y - points[0].y) - (q.x - points[0].x) * (p.y - points[0].y);
  });
  if (!thin) {
    need(Math.abs(area) > MIN_EDGE * MIN_EDGE, 'bad-points', id + ': sem área');
    if (area < 0) points.reverse();
  }

  const n = points.length;
  const shape = {id, groups, level, n, px: [], py: [], ex: [], ey: [], len: [], nx: [], ny: [],
    x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity};
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const q = points[(i + 1) % n];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const ex = (q.x - p.x) / len;
    const ey = (q.y - p.y) / len;
    shape.px.push(p.x);
    shape.py.push(p.y);
    shape.ex.push(ex);
    shape.ey.push(ey);
    shape.len.push(len);
    /* Somar 0 troca -0 por 0. */
    shape.nx.push(ey);
    shape.ny.push(-ex + 0);
    shape.x0 = Math.min(shape.x0, p.x);
    shape.y0 = Math.min(shape.y0, p.y);
    shape.x1 = Math.max(shape.x1, p.x);
    shape.y1 = Math.max(shape.y1, p.y);
  }
  /* Convexo: nenhum vértice passa para fora de nenhum lado. Também recusa contorno que se cruza. */
  for (let i = 0; i < n && !thin; i++) {
    for (const p of points) {
      const out = (p.x - shape.px[i]) * shape.nx[i] + (p.y - shape.py[i]) * shape.ny[i];
      need(out <= 1e-7, 'not-convex', id + ': divida em peças convexas');
    }
  }
  for (const k of ['px', 'py', 'ex', 'ey', 'len', 'nx', 'ny']) Object.freeze(shape[k]);
  madeShapes.add(shape);
  return Object.freeze(shape);
}

/* Peças vindas de uma grade de caracteres: cada letra da legenda é uma peça ou `null` (vazio). */
function readCells({rows, legend}, cols, count, cell) {
  need(Array.isArray(rows) && rows.length === count && Array.from(rows).every((r) => typeof r === 'string' && r.length === cols),
    'bad-rows', 'a grade precisa de ' + count + ' linhas de ' + cols);
  need(legend !== null && typeof legend === 'object', 'bad-legend');
  const list = [];
  rows.forEach((row, cy) => [...row].forEach((c, cx) => {
    need(Object.hasOwn(legend, c), 'bad-legend', c + ' em ' + cx + ',' + cy);
    const spec = typeof legend[c] === 'string' ? {shape: legend[c]} : legend[c];
    if (spec === null) return;
    list.push({id: 'cell-' + cx + '-' + cy, points: shapePoints(spec.shape, cx * cell, cy * cell, cell), groups: spec.groups, level: spec.level});
  }));
  return list;
}

export function createWorld(source) {
  need(source !== null && typeof source === 'object', 'bad-world');
  const {width, height, cellSize = CELL, cells, shapes = []} = source;
  need(Number.isInteger(cellSize) && cellSize >= 4 && cellSize <= 256, 'bad-cell-size', String(cellSize));
  for (const side of [width, height]) need(Number.isInteger(side) && side > 0 && side <= MAX_SIDE && side % cellSize === 0, 'bad-size', String(side));
  need(Array.isArray(shapes), 'bad-shapes');
  const cols = width / cellSize;
  const rows = height / cellSize;

  const ids = new Set();
  const list = [...(cells === undefined ? [] : readCells(cells, cols, rows, cellSize)), ...shapes].map((s) => {
    const shape = compileShape(s);
    need(!ids.has(shape.id), 'duplicate-id', shape.id);
    ids.add(shape.id);
    need(shape.x1 >= 0 && shape.y1 >= 0 && shape.x0 <= width && shape.y0 <= height, 'out-of-world', shape.id);
    return shape;
  });

  /* Cada célula guarda as peças que passam por ela. Uma peça que só encosta na vizinha não é repetida lá. */
  const first = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v / cellSize)));
  const last = (a, b, n) => Math.max(first(a, n), Math.min(n - 1, Math.ceil(b / cellSize) - 1));
  const bins = new Array(cols * rows).fill(null);
  for (const s of list) {
    for (let cy = first(s.y0, rows); cy <= last(s.y0, s.y1, rows); cy++) {
      for (let cx = first(s.x0, cols); cx <= last(s.x0, s.x1, cols); cx++) (bins[cy * cols + cx] ??= []).push(s);
    }
  }
  bins.forEach((b) => b && Object.freeze(b));
  const world = Object.freeze({width, height, cellSize, cols, rows, shapes: Object.freeze(list), bins: Object.freeze(bins)});
  madeWorlds.add(world);
  return world;
}
