/* Paredes recortadas: troca um sólido que já existe por peças menores dentro dele, como o `refine` da FIELD-G.
   Só o corpo redondo as enxerga. A base retangular, a linha de interação e a FIELD-B continuam vendo o sólido inteiro,
   e por isso um recorte nunca pode abrir passagem entre andares nem para água funda. */
import {polygonProblem} from './geometry.js';
import {ALONG, CELL, toBox} from './model.js';

/* As peças de uma célula, pelo nome que a FIELD-D-R1 usa. Cada uma é a parte sólida, em unidades de célula.
   Uma peça encosta num lado e tem uma altura em cada ponta dele; girar o lado dá as quatro direções. */
const TURN = {s: (a, h) => [a, 1 - h], n: (a, h) => [a, h], w: (a, h) => [h, a], e: (a, h) => [1 - h, a]};
const ENDS = {s: 'we', n: 'we', w: 'ns', e: 'ns'};
const lean = (on, from, to) => [[0, 0], [1, 0], ...(to ? [[1, to]] : []), ...(from ? [[0, from]] : [])].map(([a, h]) => TURN[on](a, h));
export const PIECES = Object.freeze(Object.fromEntries([
  ['full', lean('s', 1, 1)],
  ...[...'nsew'].map((on) => ['half-' + on, lean(on, 0.5, 0.5)]),
  ...[...'ns'].flatMap((on) => [...'ew'].map((end) => ['corner-' + on + end, lean(on, ...(end === 'w' ? [1, 0] : [0, 1]))])),
  ...[['wedge', 0, 0.5], ['slab', 0.5, 1]].flatMap(([name, low, high]) => [...'nsew'].flatMap((on) => [...ENDS[on]].map((end, i) => [name + '-' + on + '-' + end, lean(on, ...(i ? [low, high] : [high, low]))])))
]));

const MIN_EDGE = 1 / 64;
const targetName = (r) => (r.cell ? 'célula ' + r.cell.join(',') : r.entityId);

/* As peças de um item, em px do mapa: listas de [x, y]. */
export function piecesOf(item) {
  if (item.shape) return [PIECES[item.shape].map(([x, y]) => [(item.cell[0] + x) * CELL, (item.cell[1] + y) * CELL])];
  return item.pieces.map((p) => p.points ?? p.segment);
}

/* O sólido que o item recorta, ou null. Corpo de npc fica de fora: ele anda, e a FIELD-B o recebe à parte. */
function solidOf(model, item) {
  if (!item.cell) { const e = model.map.entities.find((q) => q.id === item.entityId); return e?.solid && e.role !== 'npc' ? toBox(e.solid) : null; }
  const [cx, cy] = item.cell;
  return model.inside(cx, cy) && model.solid(cx, cy) ? {x0: cx * CELL, y0: cy * CELL, x1: (cx + 1) * CELL, y1: (cy + 1) * CELL} : null;
}

/* O lado da célula continua todo fechado por parede encostada nele? */
function sealed(pieces, box, at) {
  const [axis, line, lo, hi] = {N: [1, box.y0, box.x0, box.x1], S: [1, box.y1, box.x0, box.x1], W: [0, box.x0, box.y0, box.y1], E: [0, box.x1, box.y0, box.y1]}[at];
  const spans = pieces.filter((p) => p.length > 2).map((p) => p.filter((q) => q[axis] === line).map((q) => q[1 - axis])).filter((v) => v.length > 1)
    .map((v) => [Math.min(...v), Math.max(...v)]).sort((a, b) => a[0] - b[0]);
  return spans.reduce((end, [a, b]) => (a <= end ? Math.max(end, b) : end), lo) >= hi;
}

export function checkRefine(model, say) {
  const {map} = model;
  const taken = new Set();
  const cut = new Set((map.refine ?? []).filter((r) => r.cell).map((r) => r.cell.join()));
  for (const item of map.refine ?? []) {
    const name = targetName(item);
    const at = item.cell ? {cx: item.cell[0], cy: item.cell[1]} : undefined;
    const box = solidOf(model, item);
    if (!box || taken.has(name)) { say('refine-target', name, box ? 'recortado duas vezes' : 'não é um sólido parado deste mapa', at); continue; }
    taken.add(name);
    const pieces = piecesOf(item);
    const bad = pieces.map((p) => {
      if (p.some(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return Math.hypot(u - x, v - y) < MIN_EDGE; })) return 'tem lado curto demais';
      return p.length > 2 ? polygonProblem(p, Infinity, Infinity) : null;
    }).find(Boolean);
    if (bad) { say('shape-invalid', name, bad, at); continue; }
    if (pieces.some((p) => p.some(([x, y]) => x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1))) { say('refine-outside', name, null, at); continue; }
    if (!item.cell) continue;
    /* O pedaço que abriu vira chão. Ali não há beirada de penhasco nem regra de água, porque a célula era sólida. */
    const [cx, cy] = item.cell;
    const needs = map.access[model.materialOf(cx, cy)];
    if (needs) { say('refine-gated', name, model.materialOf(cx, cy) + ' pede ' + needs, at); continue; }
    for (const [way, [dx, dy]] of Object.entries(ALONG)) {
      const [nx, ny] = [cx + dx, cy + dy];
      if (!model.inside(nx, ny) || sealed(pieces, box, way) || (model.solid(nx, ny) && !cut.has(nx + ',' + ny))) continue;
      const stair = model.stairOf(nx, ny);
      if (stair || model.levelOf(nx, ny) !== model.levelOf(cx, cy)) { say('refine-level', name, 'o lado ' + way + ' abre ' + (stair ? 'para a escada ' + stair.id : 'do andar ' + model.levelOf(cx, cy) + ' para o ' + model.levelOf(nx, ny)), at); break; }
    }
  }
}

/* Os obstáculos como o corpo redondo os vê. Uma peça guarda a caixa em volta dela e a forma em `points`. */
export function refinedObstacles(model) {
  const items = model.map.refine ?? [];
  if (!items.length) return model.obstacles;
  const key = (o) => (o.type === 'cell' ? o.x0 / CELL + ',' + o.y0 / CELL : o.type === 'body' ? o.id : null);
  const swap = new Map(items.map((r) => [r.cell ? r.cell.join() : r.entityId, piecesOf(r)]));
  return model.obstacles.flatMap((o) => (swap.get(key(o)) ?? [null]).map((points) => {
    if (!points) return o;
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    return {...o, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), points};
  }));
}
