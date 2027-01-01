/* Conferência de tudo que entra. Dado inválido para aqui, com nome e motivo, antes de qualquer pixel: nada de NaN no meio do quadro. */

export class FieldRenderError extends Error {
  /** @param code motivo curto e estável  @param detail onde está o problema */
  constructor(code, detail) { super(code + ': ' + detail); this.name = 'FieldRenderError'; this.code = code; this.detail = detail; }
}

const int = Number.isInteger, num = Number.isFinite, obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => obj(o) && Object.prototype.hasOwnProperty.call(o, k);
export function need(ok, code, detail) { if (!ok) throw new FieldRenderError(code, detail); }
const show = (v) => (typeof v === 'number' || v === undefined ? String(v) : JSON.stringify(v));
const text = (v) => typeof v === 'string' && v.length > 0;
const MAX = 32768;                                             /* lado máximo de mapa e de coordenada de peça, em px */
const at = (v) => int(v) && Math.abs(v) <= MAX;

/* mapa e atlas não mudam depois de conferidos, então cada par só é conferido uma vez */
const done = new WeakMap();

export function checkAtlas(a) {
  need(obj(a), 'bad-atlas', 'atlas ausente');
  for (const k of ['tileSize', 'tileColumns', 'tiles']) need(int(a[k]) && a[k] > 0, 'bad-atlas', k + ' ' + show(a[k]));
  need(obj(a.sprites), 'bad-atlas', 'sprites');
  for (const [n, s] of Object.entries(a.sprites)) {
    need(obj(s) && at(s.x) && at(s.y) && s.x >= 0 && s.y >= 0 && at(s.w) && at(s.h) && s.w > 0 && s.h > 0, 'bad-sprite', n);
    if (s.anchor) need(s.anchor.length === 2 && s.anchor.every(at), 'bad-sprite', n + ': anchor');
    if (s.frame) need(s.frame.length === 2 && s.frame.every((v) => int(v) && v > 0), 'bad-sprite', n + ': frame');
    if (s.frames !== undefined) need(int(s.frames) && s.frames > 0 && s.frame && s.frames * s.frame[0] <= s.w, 'bad-sprite', n + ': frames');
    if (!s.animations) continue;
    need(s.frame && s.anchor && (s.directions === undefined || s.directions === 8) && 8 * s.frame[1] <= s.h && at(s.leg) && at(s.body) && s.leg > 0 && s.body >= s.leg && s.body <= s.anchor[1], 'bad-actor-sheet', n);
    need(Array.isArray(s.animations.idle), 'bad-actor-sheet', n + ': sem idle');
    for (const [k, l] of Object.entries(s.animations)) need(Array.isArray(l) && l.length > 0 && l.every((f) => int(f) && f >= 0 && (f + 1) * s.frame[0] <= s.w), 'bad-actor-sheet', n + ': ' + k);
    need(has(a.sprites, s.shadow), 'bad-actor-sheet', n + ': shadow ' + show(s.shadow));
  }
  return a;
}

const checkRows = (rows, cols, count, where) => need(Array.isArray(rows) && rows.length === count && rows.every((r) => typeof r === 'string' && r.length === cols), 'bad-rows', where + ' precisa de ' + count + ' linhas de ' + cols);

export function checkMap(map, atlas) {
  need(obj(map), 'bad-map', 'mapa ausente');
  if (obj(atlas) && done.get(map) === atlas) return map;
  checkAtlas(atlas);
  const T = atlas.tileSize, {width: W, height: H} = map;
  need(map.schemaVersion === 1, 'bad-schema', 'schemaVersion ' + show(map.schemaVersion));
  need(text(map.id), 'bad-id', 'mapa');
  need([W, H].every((v) => int(v) && v > 0 && v <= MAX && v % T === 0), 'bad-size', show(W) + ' x ' + show(H));
  need(map.cellSize === T, 'bad-size', 'cellSize ' + show(map.cellSize));
  const cols = W / T, count = H / T, sprite = (n, where) => need(has(atlas.sprites, n), 'missing-sprite', where + ': ' + show(n));
  const anchored = (n, where) => { sprite(n, where); need(atlas.sprites[n].anchor, 'bad-sprite', where + ': ' + n + ' sem anchor'); };

  const e = map.elevation ?? {levels: {0: 0}};
  need(obj(e) && obj(e.levels) && has(e.levels, '0') && Object.values(e.levels).every((v) => num(v) && v >= 0), 'bad-elevation', 'levels');
  if (e.zPerLevel !== undefined) need(num(e.zPerLevel) && e.zPerLevel >= 0, 'bad-elevation', 'zPerLevel ' + show(e.zPerLevel));
  need(e.ramps === undefined || Array.isArray(e.ramps), 'bad-elevation', 'ramps');
  const level = (v, where) => need(int(v) && has(e.levels, String(v)), 'bad-level', where + ': ' + show(v)), ramps = new Set();
  for (const r of e.ramps || []) {
    need(obj(r) && text(r.id) && !ramps.has(r.id), 'bad-ramp', 'id ' + show(r && r.id)); ramps.add(r.id);
    need([r.x, r.y, r.w, r.h].every(int) && r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H, 'bad-ramp', r.id + ': retângulo');
    need(r.axis === 'y', 'bad-ramp', r.id + ': axis ' + show(r.axis)); level(r.fromLevel, r.id); level(r.toLevel, r.id);
    const up = e.levels[r.toLevel] - e.levels[r.fromLevel]; need(up > 0 && up <= r.h, 'bad-ramp', r.id + ': sobe ' + up + ' px em ' + r.h);
  }

  const ids = new Set(), id = (v, where) => { need(text(v), 'bad-id', where); need(!ids.has(v), 'duplicate-id', v); ids.add(v); };
  need(Array.isArray(map.layers) && map.layers.length > 0, 'bad-layers', 'layers');
  for (const l of map.layers) {
    need(obj(l), 'bad-layers', show(l)); id(l.id, 'camada');
    need(['ground', 'strips', 'face', 'surface', 'foreground'].includes(l.role), 'bad-role', l.id + ': ' + show(l.role)); level(l.level, l.id);
    if (l.role === 'strips') {
      sprite(l.sprite, l.id); const s = atlas.sprites[l.sprite];
      need(s.frame && s.frame[0] === T && int(s.frames) && obj(s.variants) && Object.values(s.variants).every((v) => Array.isArray(v) && v.length > 0 && v.every((k) => int(k) && k >= 0 && (k + 1) * s.frame[1] <= s.h)), 'bad-sprite', l.id + ': variants');
      need(int(l.pitch) && l.pitch > 0 && T % l.pitch === 0, 'bad-strips', l.id + ': pitch ' + show(l.pitch)); checkRows(l.rows, cols, count, l.id);
      for (const r of l.rows) for (const c of r) need(c === '.' || has(s.variants, c), 'bad-strips', l.id + ': variante ' + c);
      continue;
    }
    if (l.frames !== undefined) need(l.role === 'ground' && Array.isArray(l.frames) && l.frames.length > 0 && num(l.frameMs) && l.frameMs > 0, 'bad-frames', l.id);
    for (const g of l.frames || [l.grid]) {
      need(Array.isArray(g) && g.length === cols * count, 'bad-grid', l.id + ': tamanho');
      for (let k = 0; k < g.length; k++) need(int(g[k]) && g[k] >= 0 && g[k] < atlas.tiles, 'bad-grid', l.id + ': tile ' + show(g[k]) + ' na posição ' + k);   /* for: forEach pula buracos */
    }
    if (l.role === 'ground') need(l.level === 0, 'bad-layers', l.id + ': chão de nível ' + l.level + ' precisa ser surface');
    if (l.role === 'face') need(int(l.anchorY) && l.anchorY > 0 && l.anchorY <= H, 'bad-anchor', l.id + ': anchorY ' + show(l.anchorY));
    if (l.role === 'surface') {
      need(int(l.frontY) && l.frontY > 0 && l.frontY <= H, 'bad-anchor', l.id + ': frontY ' + show(l.frontY));
      need(l.ramp === undefined ? l.level > 0 : ramps.has(l.ramp), 'bad-ramp', l.id + ': ' + show(l.ramp));
    }
  }
  need(Array.isArray(map.objects), 'bad-objects', 'objects');
  for (const o of map.objects) {
    need(obj(o), 'bad-objects', show(o)); id(o.id, 'objeto'); need(at(o.x) && at(o.y), 'bad-position', o.id + ': ' + show(o.x) + ', ' + show(o.y)); level(o.level, o.id);
    need(Array.isArray(o.parts) && o.parts.length > 0, 'bad-objects', o.id + ': parts');
    for (const p of o.parts) { need(obj(p) && text(p.id), 'bad-objects', o.id + ': parte'); anchored(p.sprite, o.id + ':' + p.id); need(p.depth === undefined || at(p.depth), 'bad-position', o.id + ':' + p.id + ': depth ' + show(p.depth)); }
    if (o.shade) { anchored(o.shade.sprite, o.id); need(at(o.shade.dx) && at(o.shade.dy), 'bad-position', o.id + ': sombra'); }
  }
  need(map.shades === undefined || Array.isArray(map.shades), 'bad-shades', 'shades');
  for (const s of map.shades || []) { need(obj(s), 'bad-shades', show(s)); id(s.id, 'sombra'); anchored(s.sprite, s.id); need(at(s.x) && at(s.y), 'bad-position', s.id); level(s.level, s.id); }
  const m = map.materials;
  if (m !== undefined) {
    need(obj(m) && obj(m.levels) && obj(m.legend), 'bad-materials', 'levels e legend');
    for (const [k, r] of Object.entries(m.levels)) { level(Number(k), 'materials'); checkRows(r, cols, count, 'materials ' + k); }
    if (m.water !== undefined) {
      need(obj(m.water) && int(m.water.cellSize) && m.water.cellSize > 0 && W % m.water.cellSize === 0 && H % m.water.cellSize === 0, 'bad-materials', 'water.cellSize');
      checkRows(m.water.rows, W / m.water.cellSize, H / m.water.cellSize, 'water'); need(m.water.rows.every((r) => /^[0-3]*$/.test(r)), 'bad-materials', 'water: só 0 a 3');
    }
  }
  done.set(map, atlas);
  return map;
}

export function checkCamera(c) {
  need(obj(c), 'bad-camera', 'câmera ausente');
  need(num(c.x) && num(c.y) && Math.abs(c.x) <= MAX && Math.abs(c.y) <= MAX, 'bad-camera', 'posição ' + show(c.x) + ', ' + show(c.y));
  need(int(c.zoom) && c.zoom >= 1 && c.zoom <= 64, 'bad-camera', 'zoom ' + show(c.zoom));
  return c;
}

export const checkDirection = (v, where) => need(int(v) && v >= 0 && v <= 7, 'bad-direction', where + ': ' + show(v));
export const checkTime = (v) => need(num(v) && v >= 0, 'bad-time', show(v));

export function checkView(v) { need(obj(v) && [v.x, v.y, v.w, v.h].every(int) && v.w > 0 && v.h > 0, 'bad-view', show(v)); }

export function checkState(state, map, atlas, sprites) {
  need(obj(state), 'bad-state', 'estado ausente');
  need(state.mapId === undefined || state.mapId === map.id, 'wrong-map', show(state.mapId) + ' no mapa ' + map.id);
  need(state.actors === undefined || Array.isArray(state.actors), 'bad-state', 'actors');
  const ids = new Set(), levels = (map.elevation || {levels: {0: 0}}).levels;
  for (const a of [...(state.actor ? [state.actor] : []), ...(state.actors || [])]) {
    need(obj(a) && text(a.id), 'bad-actor', 'id ' + show(a && a.id)); need(!ids.has(a.id), 'duplicate-id', a.id); ids.add(a.id);
    need(num(a.x) && num(a.y) && Math.abs(a.x) <= MAX && Math.abs(a.y) <= MAX, 'bad-position', a.id + ': ' + show(a.x) + ', ' + show(a.y));
    need(int(a.level) && has(levels, String(a.level)), 'bad-level', a.id + ': ' + show(a.level)); checkDirection(a.direction, a.id);
    need(a.zOffset === undefined || num(a.zOffset), 'bad-position', a.id + ': zOffset ' + show(a.zOffset));
    if (obj(a.animation)) need(text(a.animation.name) && (a.animation.phase === undefined || num(a.animation.phase)), 'bad-animation', a.id + ': ' + show(a.animation));
    else need(a.animation === undefined || text(a.animation), 'bad-animation', a.id + ': ' + show(a.animation));
    const s = a.sprite ?? (sprites || {})[a.id]; need(has(atlas.sprites, s) && atlas.sprites[s].animations, 'missing-sprite', a.id + ': ' + show(s));
  }
  if (state.objects !== undefined) {
    need(obj(state.objects), 'bad-state', 'objects');
    for (const [k, v] of Object.entries(state.objects)) { need(map.objects.some((o) => o.id === k), 'unknown-object', k); need(obj(v) && (v.state === undefined || text(v.state)), 'bad-state', 'objects.' + k); }
  }
  return state;
}
