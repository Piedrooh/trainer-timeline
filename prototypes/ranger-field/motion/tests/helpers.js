/* Apoio dos testes. O fiscal de colisão lê a fixture por conta própria, sem usar nada de src/,
   para um erro na leitura do mapa não se esconder nos dois lados. */
import {readFileSync} from 'node:fs';
import {createField, STEP} from '../index.js';

const read = (n) => JSON.parse(readFileSync(new URL('../fixtures/' + n + '.json', import.meta.url), 'utf8'));
export const campo = () => read('campo-prova');
export const casa = () => read('casa-prova');
export const WATER = 'cross-deep-water';
export const THICKET = 'open-thicket';

export function field(opts = {}) {
  const {x = 184, y = 136, mapId = 'campo-prova', maps = [campo(), casa()], ...rest} = opts;
  return createField({maps, start: {mapId, x, y, direction: opts.direction}, ...rest});
}

export const DIR = {N: {dx: 0, dy: -1}, S: {dx: 0, dy: 1}, E: {dx: 1, dy: 0}, W: {dx: -1, dy: 0},
  NE: {dx: 1, dy: -1}, NW: {dx: -1, dy: -1}, SE: {dx: 1, dy: 1}, SW: {dx: -1, dy: 1}, 0: {dx: 0, dy: 0}};

/* Mapa liso de um tamanho qualquer, com as diferenças que o teste pedir. */
export function plain(cols, rows, extra = {}) {
  const fill = (c) => Array.from({length: rows}, () => c.repeat(cols));
  return {schemaVersion: 1, id: 'liso', width: cols * 16, height: rows * 16, cellSize: 16, collision: {rows: fill('.')},
    elevation: {levelHeight: 16, rows: fill('0'), stairs: []}, materials: {rows: fill('c'), legend: {c: 'ground', f: 'deepWater', A: 'tallGrass'}},
    access: {deepWater: WATER}, objects: [], doors: [], layers: [], ...extra};
}

export function on(map, x, y, opts = {}) {
  return createField({maps: [map], start: {mapId: map.id, x, y}, companion: null, ...opts});
}

/* Anda passo a passo e entrega cada fotografia para quem quiser conferir. */
export function run(f, steps, input = DIR[0], each) {
  const events = [];
  for (let i = 0; i < steps; i++) {
    const r = f.tick(STEP, typeof input === 'function' ? input(i) : input);
    events.push(...r.events);
    if (each) each(f.snapshotView(), i, r.events);
  }
  return events;
}

export const pos = (f) => {
  const {x, y} = f.snapshotView().actor;
  return {x, y};
};

/* ---- Fiscal independente ---- */

export function surface(map, x, y) {
  const cx = Math.floor(x / 16);
  const cy = Math.floor(y / 16);
  const s = (map.elevation.stairs || []).find((q) => cx >= q.cx && cx < q.cx + q.cw && cy >= q.cy && cy < q.cy + q.ch);
  if (!s) return Number(map.elevation.rows[cy][cx]) * map.elevation.levelHeight;
  const along = {N: ((s.cy + s.ch) * 16 - y) / (s.ch * 16), S: (y - s.cy * 16) / (s.ch * 16), E: (x - s.cx * 16) / (s.cw * 16), W: ((s.cx + s.cw) * 16 - x) / (s.cw * 16)}[s.up];
  return (s.from + along) * map.elevation.levelHeight;
}

function solidPixel(map, x, y, abilities) {
  const cx = Math.floor(x / 16);
  const cy = Math.floor(y / 16);
  if (map.collision.rows[cy][cx] === '#') return 'parede';
  const need = map.access[map.materials.legend[map.materials.rows[cy][cx]]];
  if (need && !abilities.includes(need)) return 'sem habilidade';
  for (const o of map.objects) {
    const s = o.solid;
    if (s && !(o.requires && abilities.includes(o.requires)) && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return o.id;
  }
  return null;
}

/* Algum ponto da base (10 × 6 px) está onde não podia? Também acusa base atravessada num degrau de penhasco. */
export function problemAt(map, a, abilities = []) {
  const e = 1e-7;
  if (a.x - 5 < 0 || a.y - 4 < 0 || a.x + 5 > map.width || a.y + 2 > map.height) return 'fora do mapa';
  const xs = [a.x - 5 + e, a.x + 5 - e];
  const ys = [a.y - 4 + e, a.y + 2 - e];
  for (let v = Math.ceil(a.x - 5); v < a.x + 5; v++) if (v > xs[0]) xs.push(v - e, v + e);
  for (let v = Math.ceil(a.y - 4); v < a.y + 2; v++) if (v > ys[0]) ys.push(v - e, v + e);
  xs.sort((p, q) => p - q);
  ys.sort((p, q) => p - q);
  for (let i = 0; i < xs.length; i++) {
    for (let j = 0; j < ys.length; j++) {
      if (xs[i] >= a.x + 5 || ys[j] >= a.y + 2) continue;
      const hit = solidPixel(map, xs[i], ys[j], abilities);
      if (hit) return hit;
      const h = surface(map, xs[i], ys[j]);
      if (i && Math.abs(h - surface(map, xs[i - 1], ys[j])) > 1.01) return 'penhasco';
      if (j && Math.abs(h - surface(map, xs[i], ys[j - 1])) > 1.01) return 'penhasco';
    }
  }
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
