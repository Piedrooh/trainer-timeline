/* Mapa compilado da FIELD-B → mundo da FIELD-D. A fonte é a própria lista de caixas da FIELD-B (paredes, objetos,
   áreas com habilidade, bordas de penhasco e laterais de escada). Por isso altura, escada e acesso não são
   calculados de novo aqui: se a FIELD-B não vê parede num lugar, este mundo também não vê. */
import {BridgeError, need} from './common.js';

const CELL = 16;
/* Família das paredes que nenhuma habilidade abre. As outras famílias são uma por habilidade do mapa. */
const WALL = 1;
const MAX_ABILITIES = 31;
/* A FIELD-D recusa lado menor que isto. */
const MIN_SIDE = 1 / 64;
const SIDES = [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]];

const corners = (b) => [{x: b.x0, y: b.y0}, {x: b.x1, y: b.y0}, {x: b.x1, y: b.y1}, {x: b.x0, y: b.y1}];
const pieceOf = (b) => (b.x0 === b.x1 || b.y0 === b.y1 ? {segment: [{x: b.x0, y: b.y0}, {x: b.x1, y: b.y1}]} : {points: corners(b)});

/* Todas as caixas do mapa, sem repetir e sempre na mesma ordem. */
function boxesOf(map) {
  const all = new Set();
  map.near(0, 0, map.width, map.height, (b) => { all.add(b); });
  return [...all];
}

/* ---- Peças autoradas ---- */

/* A caixa da FIELD-B que esta peça substitui. Peça autorada só troca um sólido que já existe por outro menor:
   nunca acrescenta parede, para o perfil retangular nunca atravessar algo que só o círculo enxerga. */
function targetOf(boxes, item) {
  if (item.objectId !== undefined) return boxes.find((b) => b.id === item.objectId);
  const [cx, cy] = item.cell;
  return boxes.find((b) => b.id === null && b.requires === null && b.x0 === cx * CELL && b.y0 === cy * CELL && b.x1 === (cx + 1) * CELL && b.y1 === (cy + 1) * CELL);
}

const nameOf = (item) => (item.objectId !== undefined ? 'objeto ' + item.objectId : 'célula ' + item.cell);

function readItem(item, where) {
  need(item !== null && typeof item === 'object', 'bad-refine', where);
  const byCell = item.cell !== undefined;
  need(byCell !== (item.objectId !== undefined), 'bad-refine', where + ': use cell ou objectId');
  need(!byCell || (Array.isArray(item.cell) && item.cell.length === 2 && Array.from(item.cell).every(Number.isInteger)), 'bad-refine', where + ': cell é [coluna, linha]');
  need(byCell || typeof item.objectId === 'string', 'bad-refine', where + ': objectId');
  need((item.shape !== undefined) !== (item.pieces !== undefined), 'bad-refine', where + ': use shape ou pieces');
  need(item.shape === undefined || byCell, 'bad-refine', where + ': shape só vale para célula');
  need(item.pieces === undefined || (Array.isArray(item.pieces) && item.pieces.length > 0 && item.pieces.length <= 32), 'bad-refine', where + ': pieces');
  /* Um campo a mais seria uma promessa que ninguém cumpre. */
  for (const k of Object.keys(item)) need(['cell', 'objectId', 'shape', 'pieces'].includes(k), 'bad-refine', where + ': campo ' + k + ' não existe; nível e habilidade vêm do mapa');
}

/* Trecho de um lado da caixa coberto por sólido encostado nele? Peças convexas: basta juntar os trechos de cada uma. */
function sideCovered(pieces, box, side) {
  const flat = side === 'n' || side === 's';
  const line = {n: box.y0, s: box.y1, w: box.x0, e: box.x1}[side];
  const spans = pieces.filter((p) => p.points).map((p) => p.points.filter((q) => (flat ? q.y : q.x) === line).map((q) => (flat ? q.x : q.y)))
    .filter((v) => v.length >= 2).map((v) => [Math.min(...v), Math.max(...v)]).sort((a, b) => a[0] - b[0]);
  let to = flat ? box.x0 : box.y0;
  for (const [a, b] of spans) if (a <= to) to = Math.max(to, b);
  return to >= (flat ? box.x1 : box.y1);
}

/* Confere as peças de um mapa e devolve caixa → lista de peças novas. `map` vem do compileMap da FIELD-B. */
function readRefine(geometry, map, source, list) {
  need(Array.isArray(list), 'bad-refine', map.id);
  const boxes = boxesOf(map);
  const found = new Map();
  const cells = new Map();
  Array.from(list).forEach((item, i) => {
    const where = map.id + ' refine[' + i + ']';
    readItem(item, where);
    const box = targetOf(boxes, item);
    need(box, 'refine-target', where + ': ' + nameOf(item) + ' não é um sólido deste mapa');
    need(!found.has(box), 'refine-target', where + ': ' + nameOf(item) + ' repetido');
    let pieces;
    try {
      pieces = item.shape !== undefined ? [{points: geometry.shapePoints(item.shape, box.x0, box.y0)}] : Array.from(item.pieces, (p) => (p?.segment ? {segment: p.segment} : {points: p?.points}));
      pieces.forEach((p, n) => geometry.compileShape({id: 'p' + n, ...p}));
    } catch (e) {
      throw new BridgeError('bad-shape', where + ': ' + e.message);
    }
    for (const p of pieces) for (const q of p.points ?? p.segment) {
      need(q.x >= box.x0 && q.x <= box.x1 && q.y >= box.y0 && q.y <= box.y1, 'refine-outside', where + ': a peça sai do sólido que substitui');
    }
    found.set(box, pieces);
    if (item.cell) cells.set(item.cell.join(), {box, pieces, cx: item.cell[0], cy: item.cell[1], where});
  });

  /* O pedaço que abriu numa célula vira chão. A FIELD-B não pôs parede de penhasco ali, porque a célula era sólida;
     então ele só pode tocar chão do mesmo nível, sem escada e sem material que peça habilidade. */
  const rows = source.collision.rows;
  const centre = (cx, cy) => ({x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2});
  for (const {box, pieces, cx, cy, where} of cells.values()) {
    const c = centre(cx, cy);
    const own = map.ground(c.x, c.y);
    need(!source.access?.[map.materialAt(c.x, c.y)], 'refine-gated', where + ': o material da célula pede habilidade');
    for (const [side, dx, dy] of SIDES) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= map.cols || ny >= map.rows || sideCovered(pieces, box, side)) continue;
      if (rows[ny][nx] === '#' && !cells.has(nx + ',' + ny)) continue;
      const n = centre(nx, ny);
      const other = map.ground(n.x, n.y);
      need(other.stairId === null, 'refine-level', where + ': abre para a escada ' + other.stairId);
      need(other.level === own.level, 'refine-level', where + ': abre do nível ' + own.level + ' para o ' + other.level);
    }
  }
  return found;
}

/* ---- Mundo ---- */

/* Devolve {world, mask, idsOf}. `refined` é o resultado de readRefine para outra leitura do mesmo mapa; as caixas
   são reencontradas aqui pelo lugar e pelo nome. */
function buildWorld(geometry, map, refined) {
  const boxes = boxesOf(map);
  const names = [...new Set(boxes.map((b) => b.requires).filter((v) => v !== null))].sort();
  need(names.length <= MAX_ABILITIES, 'too-many-abilities', map.id);
  const bit = new Map(names.map((n, i) => [n, 2 ** (i + 1)]));
  const same = (a, b) => a.id === b.id && a.requires === b.requires && a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;
  const swaps = [...refined].map(([old, pieces]) => {
    const box = boxes.find((b) => same(b, old));
    need(box, 'map-changed', map.id + ': o mapa do campo não é o que a ponte leu');
    return [box, pieces];
  });
  const swap = new Map(swaps);
  const idsOf = new Map();
  const shapes = boxes.flatMap((b, i) => (swap.get(b) ?? [pieceOf(b)]).map((piece, n) => {
    const id = 'b' + i + (n ? '-' + n : '');
    if (b.requires !== null) idsOf.set(b, [...(idsOf.get(b) ?? []), id]);
    return {id, groups: b.requires === null ? WALL : bit.get(b.requires), ...piece};
  }));
  const all = names.reduce((sum, n) => sum + bit.get(n), WALL);
  const maskOf = (pass) => names.reduce((left, n) => (pass.has(n) ? left - bit.get(n) : left), all);
  return Object.freeze({world: geometry.createWorld({width: map.width, height: map.height, shapes}), maskOf, idsOf});
}

/* Caixa móvel da FIELD-B (NPC, pedra, muro da volta) → peça. Uma caixa longe do mapa ou fina demais para a FIELD-D
   é aparada ou engrossada, nunca ignorada quando encosta no mapa. */
function movingShape(geometry, map, b) {
  const far = 2 * CELL + 64;
  const cut = (lo, hi, size) => {
    const a = Math.max(-far, Math.min(size + far, lo));
    const z = Math.max(-far, Math.min(size + far, hi));
    return z - a < MIN_SIDE ? [a - MIN_SIDE / 2, a + MIN_SIDE] : [a, z];
  };
  const [x0, x1] = cut(b.x0, b.x1, map.width);
  const [y0, y1] = cut(b.y0, b.y1, map.height);
  return geometry.compileShape({id: 'moving', groups: WALL, points: corners({x0, y0, x1, y1})});
}

/* Guarda um mundo por mapa compilado e uma peça por caixa móvel. */
export function createWorlds(geometry, motion, sources, refine) {
  const plans = new Map();
  for (const source of sources) {
    const map = motion.compileMap(source);
    need(!plans.has(map.id), 'duplicate-map', map.id);
    plans.set(map.id, {map, refined: readRefine(geometry, map, source, refine[map.id] ?? [])});
  }
  for (const id of Object.keys(refine)) need(plans.has(id), 'refine-target', 'mapa ' + id);
  const built = new WeakMap();
  const moving = new WeakMap();

  function of(map) {
    if (!built.has(map)) {
      const plan = plans.get(map.id);
      need(plan && plan.map.width === map.width && plan.map.height === map.height, 'map-changed', map.id + ': mapa que a ponte não leu');
      built.set(map, buildWorld(geometry, map, plan.refined));
    }
    return built.get(map);
  }

  function shapeOf(map, box) {
    if (!moving.has(box)) moving.set(box, movingShape(geometry, map, box));
    return moving.get(box);
  }

  for (const {map} of plans.values()) of(map);
  return {of, shapeOf, maps: new Map([...plans].map(([id, p]) => [id, p.map]))};
}
