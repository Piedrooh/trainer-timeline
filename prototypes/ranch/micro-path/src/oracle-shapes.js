/* Oráculo de formas: um círculo contra retângulos e paredes sem espessura, com distância exata.
   Serve para mapas de prova e para quem não tem máscara. Um trecho vale se a distância dele inteiro até cada forma
   é pelo menos o raio, então nenhuma parede é fina demais para ser vista. */
import {CELL, need, pointToSegment} from './common.js';

const BIN = 32;
const SLOP = 1e-9;

const pointToRect = (x, y, s) => Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.y0 - y, 0, y - s.y1));

const side = (ax, ay, bx, by, x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);

function crosses(ax, ay, bx, by, cx, cy, dx, dy) {
  const a = side(ax, ay, bx, by, cx, cy);
  const b = side(ax, ay, bx, by, dx, dy);
  const c = side(cx, cy, dx, dy, ax, ay);
  const d = side(cx, cy, dx, dy, bx, by);
  return ((a > 0 && b < 0) || (a < 0 && b > 0)) && ((c > 0 && d < 0) || (c < 0 && d > 0));
}

/* O trecho passa por dentro do retângulo? */
function enters(s, ax, ay, bx, by) {
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [[ax, bx - ax, s.x0, s.x1], [ay, by - ay, s.y0, s.y1]]) {
    if (d === 0) { if (p < lo || p > hi) return false; continue; }
    const u = (lo - p) / d;
    const v = (hi - p) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 <= t1;
}

function gapTo(s, ax, ay, bx, by) {
  if (s.thin) {
    if (crosses(ax, ay, bx, by, s.ax, s.ay, s.bx, s.by)) return 0;
    return Math.min(pointToSegment(ax, ay, s.ax, s.ay, s.bx, s.by), pointToSegment(bx, by, s.ax, s.ay, s.bx, s.by),
      pointToSegment(s.ax, s.ay, ax, ay, bx, by), pointToSegment(s.bx, s.by, ax, ay, bx, by));
  }
  if (enters(s, ax, ay, bx, by)) return 0;
  return Math.min(pointToRect(ax, ay, s), pointToRect(bx, by, s), pointToSegment(s.x0, s.y0, ax, ay, bx, by),
    pointToSegment(s.x1, s.y0, ax, ay, bx, by), pointToSegment(s.x0, s.y1, ax, ay, bx, by), pointToSegment(s.x1, s.y1, ax, ay, bx, by));
}

function read(source) {
  need(source !== null && typeof source === 'object', 'bad-shape');
  if (source.segment !== undefined) {
    const v = Array.isArray(source.segment) ? Array.from(source.segment).flat() : [];
    need(v.length === 4 && v.every(Number.isFinite), 'bad-shape', 'segment');
    const [ax, ay, bx, by] = v;
    return {thin: true, ax, ay, bx, by, x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by)};
  }
  const v = Array.isArray(source.rect) ? Array.from(source.rect) : [];
  need(v.length === 4 && v.every(Number.isFinite) && v[2] > 0 && v[3] > 0, 'bad-shape', 'rect');
  return {thin: false, x0: v[0], y0: v[1], x1: v[0] + v[2], y1: v[1] + v[3]};
}

/* shapes: [{id?, rect: [x, y, largura, altura]} | {id?, segment: [[x, y], [x, y]]}] */
export function createShapeOracle({width, height, shapes = []}) {
  need([width, height].every((v) => Number.isFinite(v) && v > 0), 'bad-size');
  need(Array.isArray(shapes), 'bad-shapes');
  const all = new Map();
  const cols = Math.ceil(width / BIN);
  const rows = Math.ceil(height / BIN);
  const bins = Array.from({length: cols * rows}, () => []);
  const ops = {stand: 0, sweep: 0, reads: 0};
  const log = [];
  let revision = 0;
  let stamp = 0;

  const range = (x0, y0, x1, y1, pad) => [Math.max(0, Math.floor((x0 - pad) / BIN)), Math.max(0, Math.floor((y0 - pad) / BIN)),
    Math.min(cols - 1, Math.floor((x1 + pad) / BIN)), Math.min(rows - 1, Math.floor((y1 + pad) / BIN))];
  function each(s, put) {
    const [c0, r0, c1, r1] = range(s.x0, s.y0, s.x1, s.y1, 0);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) put(bins[r * cols + c], r * cols + c);
  }
  function add(id, source) {
    const s = read(source);
    s.seen = 0;
    need(!all.has(id), 'duplicate-id', String(id));
    all.set(id, s);
    each(s, (bin) => bin.push(s));
    return s;
  }
  Array.from(shapes).forEach((s, i) => add(s?.id ?? 'shape-' + i, s));
  const moved = (...list) => {
    for (const {x0, y0, x1, y1} of list) { log.push({x0, y0, x1, y1}); revision++; }
    while (log.length > 64) log.shift();
    return revision;
  };

  /* Menor distância do trecho até alguma forma, sem passar de `max`. */
  function gap(ax, ay, bx, by, max) {
    const [c0, r0, c1, r1] = range(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), max);
    stamp++;
    let best = max;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        for (const s of bins[r * cols + c]) {
          if (s.seen === stamp) continue;
          s.seen = stamp;
          ops.reads++;
          best = Math.min(best, gapTo(s, ax, ay, bx, by));
        }
      }
    }
    return best;
  }
  const inside = (r, x, y) => x >= r && y >= r && x <= width - r && y <= height - r;
  function canStepSegment(b, x0, y0, x1, y1, margin = 0) {
    ops.sweep++;
    const r = b.r + margin;
    return inside(r, x0, y0) && inside(r, x1, y1) && gap(x0, y0, x1, y1, r) >= r - SLOP;
  }
  const readBody = (b) => (b !== null && typeof b === 'object' && Number.isFinite(b.r) && b.r > 0 && b.r <= 256 ? {r: b.r, key: 'c|' + b.r} : null);

  return {
    kind: 'shapes', width, height, ops,
    get revision() { return revision; },
    readBody, canStepSegment,
    canStand(b, x, y, margin = 0) {
      ops.stand++;
      const r = b.r + margin;
      return inside(r, x, y) && gap(x, y, x, y, r) >= r - SLOP;
    },
    clearance(b, x, y, max = 24) {
      const free = Math.min(max, x - b.r, y - b.r, width - b.r - x, height - b.r - y);
      return free <= 0 ? 0 : Math.max(0, gap(x, y, x, y, free + b.r) - b.r - SLOP);
    },
    hopeless(b, x, y) { const r = b.r - CELL * 0.75; return r > 0 && gap(x, y, x, y, r) < r; },
    planBodies(b) { const round = readBody({r: Math.ceil(b.r)}); return round.key === b.key ? [b] : [round, b]; },
    addShape(id, source) { return moved(add(id, source)); },
    removeShape(id) {
      const s = all.get(id);
      need(s, 'unknown-id', String(id));
      all.delete(id);
      each(s, (bin) => bin.splice(bin.indexOf(s), 1));
      return moved(s);
    },
    moveShape(id, source) {
      const old = all.get(id);
      need(old, 'unknown-id', String(id));
      read(source);
      all.delete(id);
      each(old, (bin) => bin.splice(bin.indexOf(old), 1));
      return moved(old, add(id, source));
    },
    changesSince(rev) { return revision - rev > log.length ? null : log.slice(log.length - (revision - rev)); }
  };
}
