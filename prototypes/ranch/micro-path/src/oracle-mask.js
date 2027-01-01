/* Oráculo de máscara: diz onde um corpo cabe e se ele anda de um ponto a outro sem bater, numa grade de casas cheias ou livres.
   O corpo são os mesmos seis pontos do pé que o motor do rancho confere, então um lugar vale aqui exatamente quando vale lá.
   A diferença está no trecho: em vez de amostras, cada ponto do pé é varrido por todas as casas que atravessa. */
import {CELL, need} from './common.js';

const MAX_ROOM = 255;

/* Distância, em casas, até a casa cheia mais próxima (0 se ela mesma é cheia). Fora do mapa conta como cheio. */
function rooms(blocked, cols, rows) {
  const d = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (blocked[i]) continue;
      let v = x && y && x < cols - 1 ? Math.min(d[i - 1], d[i - cols], d[i - cols - 1], d[i - cols + 1]) : 0;
      if (v > MAX_ROOM - 1) v = MAX_ROOM - 1;
      d[i] = v + 1;
    }
  }
  for (let y = rows - 1; y >= 0; y--) {
    for (let x = cols - 1; x >= 0; x--) {
      const i = y * cols + x;
      if (!d[i]) continue;
      const v = x < cols - 1 && y < rows - 1 && x ? Math.min(d[i + 1], d[i + cols], d[i + cols + 1], d[i + cols - 1]) : 0;
      if (v + 1 < d[i]) d[i] = v + 1;
    }
  }
  return d;
}

/* Pontos do pé. 'feet' são os seis do motor; 'full' enche a pegada, para nada mais fino que o corpo passar entre eles. */
function feetOf(r, footprint) {
  const f = [[0, 0], [-r, 0], [r, 0], [0, -r * 0.6], [-r * 0.7, -r * 0.5], [r * 0.7, -r * 0.5]];
  if (footprint === 'full') {
    const rows = Math.max(1, Math.ceil(r * 0.6 / 3.9));
    for (let j = 0; j <= rows; j++) {
      const up = r * 0.6 * j / rows;
      /* Meia largura da pegada nessa altura: o contorno passa pelos seis pontos. */
      const half = up <= r * 0.5 ? r * (1 - 0.3 * up / (r * 0.5)) : r * 0.7 * (1 - (up - r * 0.5) / (r * 0.1));
      const n = Math.max(1, Math.ceil(2 * half / 3.9));
      for (let i = 0; i <= n; i++) f.push([-half + 2 * half * i / n, -up]);
    }
  }
  return Float64Array.from(f.flat());
}

/* layers: {walk: Uint8Array, lava?: Uint8Array}, uma casa por byte, 1 = cheio. */
export function createMaskOracle({width, height, cell = 4, layers, foot = 2}) {
  need(Number.isInteger(cell) && cell > 0, 'bad-cell');
  need([width, height].every((v) => Number.isInteger(v) && v > 0 && v % cell === 0), 'bad-size');
  const cols = width / cell;
  const rows = height / cell;
  need(layers !== null && typeof layers === 'object' && layers.walk instanceof Uint8Array, 'bad-layers');
  const made = {};
  for (const k of ['walk', 'lava']) {
    if (layers[k] === undefined) continue;
    need(layers[k] instanceof Uint8Array && layers[k].length === cols * rows, 'bad-layers', k);
    const blocked = layers[k].slice();
    made[k] = {blocked, room: rooms(blocked, cols, rows)};
  }
  const ops = {stand: 0, sweep: 0, reads: 0};
  const log = [];
  let revision = 0;

  function readBody(b) {
    if (b === null || typeof b !== 'object') return null;
    const {r, h = 0, mode = 'walk', footprint = 'feet'} = b;
    if (![r, h].every(Number.isFinite) || !(r > 0 && r <= 256 && h >= 0 && h <= 1024) || !['feet', 'full'].includes(footprint)) return null;
    const layer = made[mode] ?? (mode === 'lava' ? made.walk : null);
    if (!layer) return null;
    return {r, h, mode, footprint, layer, feet: feetOf(r, footprint), key: mode + '|' + footprint + '|' + r + '|' + h};
  }

  function canStand(b, x, y, margin = 0) {
    ops.stand++;
    if (!(x >= b.r + margin && y >= b.h + margin && x <= width - b.r - margin && y <= height - foot - margin)) return false;
    const {feet, layer: {blocked}} = b;
    for (let i = 0; i < feet.length; i += 2) {
      const px = x + feet[i];
      const py = y + feet[i + 1];
      const c0 = Math.floor((px - margin) / cell);
      const r0 = Math.floor((py - margin) / cell);
      const c1 = margin ? Math.floor((px + margin) / cell) : c0;
      const r1 = margin ? Math.floor((py + margin) / cell) : r0;
      if (c0 < 0 || r0 < 0 || c1 >= cols || r1 >= rows) return false;
      for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { ops.reads++; if (blocked[cy * cols + cx]) return false; }
    }
    return true;
  }

  /* Todas as casas que um ponto de meia largura `m` toca indo de (ax, ay) a (ax + dx, ay + dy) estão livres? */
  function pieceFree(blocked, ax, ay, dx, dy, m) {
    const wide = Math.abs(dx) >= Math.abs(dy);
    const a = wide ? ax : ay;
    const b = wide ? ay : ax;
    const da = wide ? dx : dy;
    const db = wide ? dy : dx;
    const na = wide ? cols : rows;
    const nb = wide ? rows : cols;
    const first = Math.floor((Math.min(a, a + da) - m) / cell);
    const last = Math.floor((Math.max(a, a + da) + m) / cell);
    if (first < 0 || last >= na) return false;
    for (let i = first; i <= last; i++) {
      let t0 = 0;
      let t1 = 1;
      if (da !== 0) {
        const p = (i * cell - m - a) / da;
        const q = ((i + 1) * cell + m - a) / da;
        t0 = Math.min(1, Math.max(0, Math.min(p, q)));
        t1 = Math.max(0, Math.min(1, Math.max(p, q)));
      }
      const v0 = b + db * t0;
      const v1 = b + db * t1;
      const lo = Math.floor((Math.min(v0, v1) - m) / cell);
      const hi = Math.floor((Math.max(v0, v1) + m) / cell);
      if (lo < 0 || hi >= nb) return false;
      for (let j = lo; j <= hi; j++) { ops.reads++; if (blocked[wide ? j * cols + i : i * cols + j]) return false; }
    }
    return true;
  }

  /* O mesmo para um trecho longo: onde há espaço, salta de uma vez tudo o que com certeza está livre; perto de parede, casa por casa. */
  function lineFree(blocked, room, ax, ay, dx, dy, m) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    if (size <= cell * 2) return pieceFree(blocked, ax, ay, dx, dy, m);
    for (let gone = 0; ;) {
      const x = ax + dx * gone / size;
      const y = ay + dy * gone / size;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return false;
      ops.reads++;
      const safe = (room[cy * cols + cx] - 1) * cell - m;
      if (safe >= cell) { if (gone + safe >= size) return true; gone += safe; continue; }
      const part = Math.min(cell * 2, size - gone);
      if (!pieceFree(blocked, x, y, dx * part / size, dy * part / size, m)) return false;
      gone += part;
      if (gone >= size) return true;
    }
  }

  function canStepSegment(b, x0, y0, x1, y1, margin = 0) {
    ops.sweep++;
    const w = width - b.r - margin;
    const h = height - foot - margin;
    const r = b.r + margin;
    const top = b.h + margin;
    /* A área permitida ao pé é um retângulo, então basta conferir as duas pontas. */
    if (!(x0 >= r && x1 >= r && x0 <= w && x1 <= w && y0 >= top && y1 >= top && y0 <= h && y1 <= h)) return false;
    const {feet, layer: {blocked, room}} = b;
    for (let i = 0; i < feet.length; i += 2) if (!lineFree(blocked, room, x0 + feet[i], y0 + feet[i + 1], x1 - x0, y1 - y0, margin)) return false;
    return true;
  }

  return {
    kind: 'mask', width, height, ops,
    get revision() { return revision; },
    readBody, canStand, canStepSegment,
    /* Quanto o corpo pode sair deste ponto, para qualquer lado, sem bater. Nunca diz mais do que há. */
    clearance(b, x, y) {
      let free = Math.min(x - b.r, width - b.r - x, y - b.h, height - foot - y);
      const {feet, layer: {room}} = b;
      for (let i = 0; i < feet.length && free > 0; i += 2) {
        const cx = Math.floor((x + feet[i]) / cell);
        const cy = Math.floor((y + feet[i + 1]) / cell);
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return 0;
        free = Math.min(free, (room[cy * cols + cx] - 1) * cell);
      }
      return Math.max(0, free);
    },
    /* Nenhum ponto da casa de planejamento com centro em (x, y) serve? Só responde sim quando é certo:
       algum ponto do pé cai em casa cheia onde quer que o corpo esteja dentro dela. */
    hopeless(b, x, y) {
      const {feet, layer: {blocked}} = b;
      const half = CELL / 2;
      for (let i = 0; i < feet.length; i += 2) {
        const c0 = Math.floor((x + feet[i] - half) / cell);
        const c1 = Math.floor((x + feet[i] + half) / cell);
        const r0 = Math.floor((y + feet[i + 1] - half) / cell);
        const r1 = Math.floor((y + feet[i + 1] + half) / cell);
        let all = true;
        for (let cy = r0; cy <= r1 && all; cy++) for (let cx = c0; cx <= c1 && all; cx++) {
          ops.reads++;
          all = cx < 0 || cy < 0 || cx >= cols || cy >= rows || blocked[cy * cols + cx] === 1;
        }
        if (all) return true;
      }
      return false;
    },
    /* Corpos usados para planejar: primeiro o arredondado, que vários parecidos dividem; depois o exato. */
    planBodies(b) {
      const round = readBody({r: Math.ceil(b.r / 2) * 2, h: Math.ceil(b.h / 12) * 12, mode: b.mode, footprint: b.footprint});
      return round === null || round.key === b.key ? [b] : [round, b];
    },
    /* Obstáculo que entra ou sai do mapa: marca um retângulo de casas e muda a revisão. */
    setBlocked({x, y, width: w, height: h}, value, which = ['walk', 'lava']) {
      need([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0, 'bad-rect');
      const c0 = Math.max(0, Math.floor(x / cell));
      const r0 = Math.max(0, Math.floor(y / cell));
      const c1 = Math.min(cols, Math.ceil((x + w) / cell));
      const r1 = Math.min(rows, Math.ceil((y + h) / cell));
      for (const k of which) {
        if (!made[k]) continue;
        for (let cy = r0; cy < r1; cy++) made[k].blocked.fill(value ? 1 : 0, cy * cols + c0, cy * cols + Math.max(c0, c1));
        made[k].room.set(rooms(made[k].blocked, cols, rows));
      }
      log.push({x0: c0 * cell, y0: r0 * cell, x1: c1 * cell, y1: r1 * cell});
      if (log.length > 64) log.shift();
      return ++revision;
    },
    /* Áreas mexidas desde uma revisão, ou null se já não dá para saber. */
    changesSince(rev) { return revision - rev > log.length ? null : log.slice(log.length - (revision - rev)); }
  };
}
