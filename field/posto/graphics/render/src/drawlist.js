/* Lista de desenho: do estado para uma sequência de peças já em ordem. Não toca em canvas e não muda o estado.

   A ordem sai de quatro chaves, nesta sequência: profundidade do pé, tipo (RANK), posição na lista do mapa e id.
   Ela não depende da ordem em que os atores chegam, então a mesma cena dá sempre a mesma imagem. */
import {elevationAt, groundDepth, levelOffset, rampElevation, surfaceRowDepth, waterAt} from './projection.js';
import {checkMap, checkState, checkTime, checkView} from './validate.js';

/** Desempate quando a profundidade é igual: o ator fica na frente do que está na mesma linha; a superfície alta cobre quem está atrás dela. */
export const RANK = Object.freeze({ground: 0, shade: 1, face: 2, strip: 3, object: 4, actor: 5, surface: 6, foreground: 7});

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const compareItems = (a, b) =>
  cmp(a.depth, b.depth) || cmp(a.rank, b.rank) || cmp(a.level, b.level) || cmp(a.seq, b.seq) || cmp(a.id, b.id);

const mod = (a, n) => ((a % n) + n) % n;
const hits = (v, x, y, w, h) => x < v.x + v.w && x + w > v.x && y < v.y + v.h && y + h > v.y;

/** Retângulo pintado de uma camada, em px do mapa. A grade não muda, então a conta é feita uma vez. */
const boxes = new WeakMap();
function layerBox(map, layer) {
  let b = boxes.get(layer);
  if (b) return b;
  const T = map.cellSize, cols = map.width / T; let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
  layer.grid.forEach((t, k) => { if (!t) return; const c = k % cols, r = Math.floor(k / cols); x0 = Math.min(x0, c); x1 = Math.max(x1, c + 1); y0 = Math.min(y0, r); y1 = Math.max(y1, r + 1); });
  b = x1 ? {x: x0 * T, y: y0 * T, w: (x1 - x0) * T, h: (y1 - y0) * T} : {x: 0, y: 0, w: 0, h: 0};
  boxes.set(layer, b);
  return b;
}

/** Corta uma superfície alta só nas linhas em que ela passa a cobrir alguém. Cada fatia entra na fila com a própria profundidade:
    assim o tampo esconde quem está atrás dele, em qualquer ponto, sem decidir nada pelo nível lógico. */
function surfaceItems(map, layer, seq, view, items, shades) {
  const b = layerBox(map, layer), end = b.y + b.h, cuts = new Set();
  if (!b.h || !hits(view, b.x, b.y, b.w, b.h)) return [];
  for (const it of items) {
    if (!it.blits || it.kind === 'shade') continue;
    let first = null;
    for (const q of it.blits) {
      if (!hits(b, q.dx, q.dy, q.w, q.h)) continue;
      if (first === null) { first = b.y; while (first < end && surfaceRowDepth(map, layer, first) < it.depth) first++; }
      if (first > b.y && first < end && first < q.dy + q.h) cuts.add(first);
    }
  }
  const rows = [b.y, ...[...cuts].sort((a, c) => a - c), end];
  return rows.slice(0, -1).map((y, k) => ({id: layer.id + ':' + y, kind: 'surface', rank: RANK.surface, level: layer.level, depth: surfaceRowDepth(map, layer, y), seq, layer, frame: 0, rows: [y, rows[k + 1]], shades}));
}

function frameOf(sprite, animation, time) {
  const a = typeof animation === 'object' && animation ? animation : {name: animation};
  const list = sprite.animations[a.name] || sprite.animations.idle;
  /* phase vem da distância andada (0 a 1 por ciclo) e evita o pé deslizando; sem ela, vale o relógio */
  const k = a.phase !== undefined ? Math.floor(mod(a.phase, 1) * list.length) : Math.floor(time / 140);
  return {frame: list[mod(k, list.length)], moving: a.name !== undefined && a.name !== 'idle' && list !== sprite.animations.idle};
}

/** Quantos px do corpo ficam dentro da água: um quarto da perna na beirada, metade na rasa (a regra do rancho) e, perto da funda,
    a média em volta do pé, para afundar aos poucos. */
export function waterCut(map, sprite, actor) {
  const x = Math.round(actor.x), y = Math.round(actor.y) - 1, here = waterAt(map, actor.level, x, y);
  const half = Math.round(sprite.leg / 2), px = [0, Math.ceil(half / 2), half, sprite.body];
  if (here < 2) return px[here];
  let s = 0;
  for (const [i, j] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) s += Math.max(half, px[waterAt(map, actor.level, x + i, y + j)]);
  return Math.round(s / 5);
}

function actorItem(map, atlas, actor, time, seq, dry) {
  const s = atlas.sprites[actor.sprite];
  const x = Math.round(actor.x), y = Math.round(actor.y), z = Math.max(0, Math.round((actor.zOffset || 0) - levelOffset(map, actor.level, actor.x, actor.y)));
  const {frame, moving} = frameOf(s, actor.animation, time);
  const wet = dry ? 0 : waterCut(map, s, actor), cut = Math.max(0, wet - z);
  const [fw, fh] = s.frame, [ax, ay] = s.anchor;
  const rows = ay - cut, dir = mod(Math.round(actor.direction || 0), 8);
  const body = {sx: s.x + frame * fw, sy: s.y + dir * fh, w: fw, h: cut ? rows : fh, dx: x - ax, dy: y - rows - Math.max(0, z - wet)};
  const blits = [body], ring = atlas.sprites.anel;
  if (cut && ring && s.ring) {
    const q = Math.floor(time / 260) % ring.frames, [rw, rh] = ring.frame;
    const half = (k) => ({sx: ring.x + q * rw, sy: ring.y + k * rh, w: rw, h: rh, dx: x - ring.anchor[0], dy: y - ring.anchor[1]});
    blits.unshift(half(0)); blits.push(half(1));
  }
  return {id: actor.id, kind: 'actor', rank: RANK.actor, level: actor.level, depth: groundDepth(map, actor.level, actor.x, actor.y), seq,
    blits, body, foot: {x, y}, cut, wet: wet > 0, moving, z};
}

function footShade(atlas, actor, item) {
  if (item.wet) return null;                                /* na água a sombra dá lugar aos anéis */
  const s = atlas.sprites[actor.sprite], base = s.shadow;
  const name = item.z > 14 ? 'sombra-pe-3' : item.z > 4 && base === 'sombra-pe' ? 'sombra-pe-2' : base;
  return {sprite: name, x: item.foot.x, y: item.foot.y - 1};
}

/** Diferença de altura, em px, em que uma sombra ainda passa de uma superfície para a vizinha (pé e alto da escada). */
const SHADE_STEP = 6;

/** Em quais superfícies a sombra cai. Quem decide é a altura do chão sob ela, que é contínua, e não o nível lógico, que troca de uma vez. */
function shadeTargets(map, atlas, shade) {
  const s = atlas.sprites[shade.sprite], x = shade.x - s.anchor[0], out = [];
  if (Math.abs(shade.elevation) <= SHADE_STEP) out.push(null);           /* chão */
  for (const l of map.layers) {
    if (l.role !== 'surface') continue;
    const r = l.ramp && map.elevation.ramps.find((q) => q.id === l.ramp), b = layerBox(map, l);
    if (r && shade.still || x >= b.x + b.w || x + s.w <= b.x) continue;
    if (Math.abs((r ? rampElevation(map, r, shade.y) : map.elevation.levels[l.level]) - shade.elevation) <= SHADE_STEP) out.push(l.id);
  }
  return out;
}

function stripItems(map, atlas, layer, seq, view, time, actors) {
  const s = atlas.sprites[layer.sprite], [fw, fh] = s.frame, T = map.cellSize, per = T / layer.pitch, out = [];
  const elev = elevationAt(map, layer.level, -1, -1);
  const r0 = Math.max(0, Math.floor(view.y / T)), r1 = Math.min(layer.rows.length - 1, Math.floor((view.y + view.h + fh) / T));
  for (let r = r0; r <= r1; r++) for (let k = 0; k < per; k++) {
    const base = r * T + (k + 1) * layer.pitch, blits = [];
    if (!hits(view, view.x, base - fh, 1, fh)) continue;
    const near = actors.filter((a) => a.moving && a.level === layer.level && a.z < 6 && Math.abs(base - a.foot.y) < 9);
    for (let q = Math.max(0, Math.floor(view.x / T)); q * T < Math.min(map.width, view.x + view.w); q++) {
      const lines = s.variants[layer.rows[r][q]];
      if (!lines) continue;
      const stirred = near.some((a) => Math.abs(q * T + T / 2 - a.foot.x) < 15);
      const f = mod(Math.floor(time / (stirred ? 90 : 520)) + q + k, s.frames);
      blits.push({sx: s.x + f * fw, sy: s.y + lines[k % lines.length] * fh, w: fw, h: fh, dx: q * T, dy: base - fh});
    }
    if (blits.length) out.push({id: layer.id + ':' + r + ':' + k, kind: 'strip', rank: RANK.strip, level: layer.level, depth: base + elev, seq, blits});
  }
  return out;
}

/**
 * @param map    fixture do mapa (README)
 * @param atlas  assets/atlas.json
 * @param state  estado renderizável do contrato: {actor, actors, camera, ...}; cada ator leva também `sprite`
 * @param view   {x, y, w, h} em px inteiros do mapa
 * @param time   ms, só para animação (água, balanço, passo sem phase)
 * @param sprites  opcional, {idDoAtor: folha}, para quem manda o estado sem `sprite`
 * @param extra    opcional, {dry(id), actors(peças), items(view), order(fila)}: efeitos de terreno de fora (FIELD-F)
 */
export function buildDrawList({map, atlas, state, view, time = 0, sprites = null, extra = null}) {
  checkMap(map, atlas); checkState(state, map, atlas, sprites); checkView(view); checkTime(time);
  const items = [], shades = new Map();
  const shade = (q) => { const s = atlas.sprites[q.sprite], b = {sx: s.x, sy: s.y, w: s.w, h: s.h, dx: q.x - s.anchor[0], dy: q.y - s.anchor[1]};
    if (hits(view, b.dx, b.dy, b.w, b.h)) for (const t of shadeTargets(map, atlas, q)) { if (!shades.has(t)) shades.set(t, []); shades.get(t).push(b); } };
  const actors = [state.actor, ...(state.actors || [])].filter(Boolean)
    .sort((a, b) => cmp(a.id, b.id))
    .map((a) => (a.sprite ? a : {...a, sprite: sprites[a.id]}))
    .map((a) => { const raw = actorItem(map, atlas, a, time, 0, !!extra && extra.dry(a.id)), it = extra?.actorBody ? extra.actorBody(a,raw) : raw, f = extra?.shadow && !extra.shadow(a.id,it) ? null : footShade(atlas, a, it); if (f) shade({...f, elevation: elevationAt(map, a.level, a.x, it.foot.y)}); return it; });

  map.layers.forEach((l, seq) => {
    if (l.role === 'strips') items.push(...stripItems(map, atlas, l, seq, view, time, actors));
    else if (l.role === 'ground') items.push({id: l.id, kind: 'ground', rank: RANK.ground, level: l.level, depth: -Infinity, seq, layer: l, frame: l.frames ? mod(Math.floor(time / l.frameMs), l.frames.length) : 0});
    else if (l.role === 'face') items.push({id: l.id, kind: 'face', rank: RANK.face, level: l.level, depth: l.anchorY, seq, layer: l, frame: 0});
    else if (l.role === 'foreground') items.push({id: l.id, kind: 'foreground', rank: RANK.foreground, level: l.level, depth: Infinity, seq, layer: l, frame: 0});
  });

  map.objects.forEach((o, n) => {
    const now = (state.objects && state.objects[o.id] && state.objects[o.id].state) || o.state, depth = groundDepth(map, o.level, o.x, o.y);
    o.parts.forEach((p, k) => {
      if (p.when && p.when !== now) return;
      const s = atlas.sprites[p.sprite], b = {sx: s.x, sy: s.y, w: s.w, h: s.h, dx: o.x - s.anchor[0], dy: o.y - s.anchor[1]};
      if (hits(view, b.dx, b.dy, b.w, b.h)) items.push({id: o.id + ':' + p.id, kind: 'object', rank: RANK.object, level: o.level, depth: depth + (p.depth || 0), seq: n * 16 + k, blits: [b]});
    });
    if (o.shade) shade({sprite: o.shade.sprite, x: o.x + o.shade.dx, y: o.y + o.shade.dy, elevation: elevationAt(map, o.level, o.x, o.y)});
  });
  for (const s of map.shades || []) shade({...s, elevation: elevationAt(map, s.level, -1, -1), still: true});
  if (shades.has(null)) items.push({id: 'sombra:chao', kind: 'shade', rank: RANK.shade, level: 0, depth: -Infinity, seq: 0, blits: shades.get(null)});
  for (const a of extra ? extra.actors(actors) : actors) if (a.blits.some((b) => hits(view, b.dx, b.dy, b.w, b.h))) items.push(a);
  if (extra) items.push(...extra.items(view));
  const high = [];
  map.layers.forEach((l, seq) => { if (l.role === 'surface') high.push(...surfaceItems(map, l, seq, view, items, shades.get(l.id) || [])); });
  const all = items.concat(high);
  return extra ? extra.order(all) : all.sort(compareItems);
}
