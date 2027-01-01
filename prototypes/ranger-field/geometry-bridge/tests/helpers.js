/* Apoio dos testes. O fiscal lê a fixture e calcula distâncias por conta própria, sem usar src/ nem as contas da
   FIELD-B e da FIELD-D: um erro na leitura do mapa ou na colisão não se esconde nos dois lados. */
import {readFileSync} from 'node:fs';
import {createBridge} from '../index.js';
import {loadDeps} from '../tools/deps.mjs';

export const deps = await loadDeps();
export const {motion, hooked, geometry, fixture} = deps;
export const STEP = motion.STEP;
export const WATER = 'cross-deep-water';
export const THICKET = 'open-thicket';

export const campo = () => fixture('campo-prova');
export const casa = () => fixture('casa-prova');
export const encosta = () => JSON.parse(readFileSync(new URL('../fixtures/encosta-prova.json', import.meta.url), 'utf8'));
export const round = (radius) => ({kind: 'circle', radius});

export const bridgeOf = (maps, refine, kit = hooked) => createBridge({motion: kit, geometry, maps, refine});

/* Campo de verdade (cópia da FIELD-B com a proposta) andando com o perfil pedido. */
export function field(profile, opts = {}) {
  const {maps = [campo(), casa()], refine, mapId = maps[0].id, x = 184, y = 136, direction, companion = null, start, player, ...rest} = opts;
  const bridge = bridgeOf(maps, refine);
  const f = hooked.createField({maps, start: {mapId, x, y, direction, ...start}, player: {footprint: bridge.footprint(profile), ...player}, companion, ...rest});
  return Object.assign(Object.create(f), {bridge});
}

export const DIR = {N: {dx: 0, dy: -1}, S: {dx: 0, dy: 1}, E: {dx: 1, dy: 0}, W: {dx: -1, dy: 0},
  NE: {dx: 1, dy: -1}, NW: {dx: -1, dy: -1}, SE: {dx: 1, dy: 1}, SW: {dx: -1, dy: 1}, 0: {dx: 0, dy: 0}};

export function run(f, steps, input = DIR[0], each) {
  const events = [];
  for (let i = 0; i < steps; i++) {
    const r = f.tick(STEP, typeof input === 'function' ? input(i) : input);
    events.push(...r.events);
    if (each) each(f.snapshotView(), i, r.events);
  }
  return events;
}
export const actor = (f) => f.snapshotView().actor;

/* Mapa liso de um tamanho qualquer, com as diferenças que o teste pedir. */
export function plain(cols, rows, extra = {}) {
  const fill = (c) => Array.from({length: rows}, () => c.repeat(cols));
  return {schemaVersion: 1, id: 'liso', width: cols * 16, height: rows * 16, cellSize: 16, collision: {rows: fill('.')},
    elevation: {levelHeight: 16, rows: fill('0'), stairs: []}, materials: {rows: fill('c'), legend: {c: 'ground', f: 'deepWater', A: 'tallGrass'}},
    access: {deepWater: WATER}, objects: [], doors: [], safePoints: [], layers: [], ...extra};
}
export const box = (id, x, y, w, h, more) => ({id, solid: {x, y, w, h}, ...more});

/* ---- Fiscal independente ---- */

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/* As peças usadas nas fixtures, escritas à mão. */
const PIECE = {'corner-sw': [[0, 0], [16, 16], [0, 16]], 'corner-se': [[16, 0], [16, 16], [0, 16]], 'wedge-s-e': [[0, 16], [16, 8], [16, 16]], 'slab-s-e': [[0, 8], [16, 0], [16, 16], [0, 16]],
  'half-s': [[0, 8], [16, 8], [16, 16], [0, 16]]};

function heightAt(map, x, y) {
  const cx = Math.floor(x / 16);
  const cy = Math.floor(y / 16);
  const s = (map.elevation.stairs ?? []).find((q) => cx >= q.cx && cx < q.cx + q.cw && cy >= q.cy && cy < q.cy + q.ch);
  if (!s) return Number(map.elevation.rows[cy][cx]) * 16;
  const t = {N: ((s.cy + s.ch) * 16 - y) / (s.ch * 16), S: (y - s.cy * 16) / (s.ch * 16), E: (x - s.cx * 16) / (s.cw * 16), W: ((s.cx + s.cw) * 16 - x) / (s.cw * 16)}[s.up];
  return (s.from + t) * 16;
}

/* Tudo que é parede no mapa, como listas de pontos, com a habilidade que abre cada uma. */
export function walls(map, refine = []) {
  const list = [];
  const cols = map.width / 16;
  const rows = map.height / 16;
  const swapCell = new Map(refine.filter((r) => r.cell).map((r) => [r.cell.join(), r]));
  const swapObject = new Map(refine.filter((r) => r.objectId).map((r) => [r.objectId, r]));
  const piecesOf = (r, x, y) => (r.shape ? [PIECE[r.shape].map(([a, b]) => [a + x, b + y])] : r.pieces.map((p) => (p.points ?? p.segment).map((q) => [q.x, q.y])));
  const solid = (cx, cy) => map.collision.rows[cy][cx] === '#';
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const need = map.access?.[map.materials.legend[map.materials.rows[cy][cx]]];
    const swap = swapCell.get(cx + ',' + cy);
    if (swap) for (const p of piecesOf(swap, cx * 16, cy * 16)) list.push({p, need: null});
    else if (solid(cx, cy)) list.push({p: rect(cx * 16, cy * 16, 16, 16), need: null});
    else if (need) list.push({p: rect(cx * 16, cy * 16, 16, 16), need});
    /* Degrau de altura entre duas células livres: compara o chão dos dois lados da divisa. */
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (cx + dx >= cols || cy + dy >= rows || solid(cx, cy) || solid(cx + dx, cy + dy)) continue;
      const e = 1e-6;
      const edge = dx ? [[cx * 16 + 16, cy * 16], [cx * 16 + 16, cy * 16 + 16]] : [[cx * 16, cy * 16 + 16], [cx * 16 + 16, cy * 16 + 16]];
      const jump = [0.1, 0.5, 0.9].some((t) => {
        const x = edge[0][0] + (edge[1][0] - edge[0][0]) * t;
        const y = edge[0][1] + (edge[1][1] - edge[0][1]) * t;
        return Math.abs(heightAt(map, x - dx * e, y - dy * e) - heightAt(map, x + dx * e, y + dy * e)) > 0.01;
      });
      if (jump) list.push({p: edge, need: null});
    }
  }
  for (const o of map.objects) {
    if (!o.solid) continue;
    const need = o.requiresAbility ?? o.requires ?? null;
    const s = o.solid;
    for (const p of swapObject.has(o.id) ? piecesOf(swapObject.get(o.id)) : [rect(s.x, s.y, s.w, s.h)]) list.push({p, need});
  }
  const {width: w, height: h} = map;
  for (const p of [[[0, 0], [w, 0]], [[0, h], [w, h]], [[0, 0], [0, h]], [[w, 0], [w, h]]]) list.push({p, need: null});
  return list;
}

function toLine(x, y, [ax, ay], [bx, by]) {
  const l = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = l ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
  return Math.sqrt((x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2);
}

function within(x, y, pts) {
  let odd = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/* Distância do pé à parede mais próxima que barra quem tem estas habilidades. 0 = dentro dela. */
export function gap(list, x, y, abilities = []) {
  let best = Infinity;
  for (const {p, need} of list) {
    if (need && abilities.includes(need)) continue;
    if (p.length > 2 && within(x, y, p)) return 0;
    for (let i = 0; i < (p.length === 2 ? 1 : p.length); i++) best = Math.min(best, toLine(x, y, p[i], p[(i + 1) % p.length]));
  }
  return best;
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

/* Congela de ponta a ponta: se alguém mexer no que só devia ler, o teste lança. */
export function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(deepFreeze);
  }
  return o;
}
