/* Lista de desenho: do estado para uma sequência de peças já em ordem. Não toca em canvas e não muda o estado.

   A ordem sai de quatro chaves, nesta sequência: profundidade do pé, tipo (RANK), posição na lista do mapa e id.
   Ela não depende da ordem em que os atores chegam, então a mesma cena dá sempre a mesma imagem. */
import {elevationAt, existsAt, groundDepth, levelOffset, waterAt} from './projection.js';

/** Desempate quando a profundidade é igual: o ator fica na frente do que está na mesma linha. */
export const RANK = Object.freeze({ground: 0, shade: 1, strip: 2, object: 3, actor: 4, foreground: 5});

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const compareItems = (a, b) =>
  cmp(a.depth, b.depth) || cmp(a.rank, b.rank) || cmp(a.level, b.level) || cmp(a.seq, b.seq) || cmp(a.id, b.id);

const mod = (a, n) => ((a % n) + n) % n;
const hits = (v, x, y, w, h) => x < v.x + v.w && x + w > v.x && y < v.y + v.h && y + h > v.y;

/** Profundidade do chão de um nível: o 0 fica embaixo de tudo; os de cima entram na fila pela beirada do norte. */
function levelDepth(map, level) {
  if (!level) return -Infinity;
  const l = map.layers.find((q) => q.role === 'ground' && q.level === level);
  return l ? l.anchorY : -Infinity;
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

function actorItem(map, atlas, actor, time, seq) {
  const s = atlas.sprites[actor.sprite];
  if (!s) throw new Error('ator sem folha: ' + actor.id + ' (' + actor.sprite + ')');
  const x = Math.round(actor.x), y = Math.round(actor.y), z = Math.max(0, Math.round((actor.zOffset || 0) - levelOffset(map, actor.level, actor.x, actor.y)));
  const {frame, moving} = frameOf(s, actor.animation, time);
  const wet = waterCut(map, s, actor), cut = Math.max(0, wet - z);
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

/** Recorta a sombra para dentro do nível dela, célula por célula. */
function shadeBlits(map, atlas, level, shade) {
  const s = atlas.sprites[shade.sprite], x0 = shade.x - s.anchor[0], y0 = shade.y - s.anchor[1];
  if (!level) return [{sx: s.x, sy: s.y, w: s.w, h: s.h, dx: x0, dy: y0}];
  const T = map.cellSize, out = [];
  for (let cy = Math.floor(y0 / T) * T; cy < y0 + s.h; cy += T) for (let cx = Math.floor(x0 / T) * T; cx < x0 + s.w; cx += T) {
    if (!existsAt(map, level, cx, cy)) continue;
    const a = Math.max(x0, cx), b = Math.max(y0, cy), w = Math.min(x0 + s.w, cx + T) - a, h = Math.min(y0 + s.h, cy + T) - b;
    if (w > 0 && h > 0) out.push({sx: s.x + a - x0, sy: s.y + b - y0, w, h, dx: a, dy: b});
  }
  return out;
}

function stripItems(map, atlas, layer, seq, view, time, actors) {
  const s = atlas.sprites[layer.sprite], [fw, fh] = s.frame, T = map.cellSize, per = T / layer.pitch, out = [];
  const elev = Math.round(elevationAt(map, layer.level, -1, -1));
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
 */
export function buildDrawList({map, atlas, state, view, time = 0, sprites = null}) {
  const items = [], shades = new Map();
  const shade = (level, s) => { if (!shades.has(level)) shades.set(level, []); shades.get(level).push(s); };
  const actors = [state.actor, ...(state.actors || [])].filter(Boolean)
    .sort((a, b) => cmp(a.id, b.id))
    .map((a) => (a.sprite || !sprites ? a : {...a, sprite: sprites[a.id]}))
    .map((a) => { const it = actorItem(map, atlas, a, time, 0), f = footShade(atlas, a, it); if (f) shade(a.level, f); return it; });

  map.layers.forEach((l, seq) => {
    if (l.role === 'strips') items.push(...stripItems(map, atlas, l, seq, view, time, actors));
    else if (l.role === 'ground') items.push({id: l.id, kind: 'ground', rank: RANK.ground, level: l.level, depth: l.level ? l.anchorY : -Infinity, seq, layer: l, frame: l.frames ? mod(Math.floor(time / l.frameMs), l.frames.length) : 0});
    else if (l.role === 'foreground') items.push({id: l.id, kind: 'foreground', rank: RANK.foreground, level: l.level, depth: Infinity, seq, layer: l, frame: 0});
  });

  map.objects.forEach((o, n) => {
    const now = (state.objects && state.objects[o.id] && state.objects[o.id].state) || o.state, depth = groundDepth(map, o.level, o.x, o.y);
    o.parts.forEach((p, k) => {
      if (p.when && p.when !== now) return;
      const s = atlas.sprites[p.sprite], b = {sx: s.x, sy: s.y, w: s.w, h: s.h, dx: o.x - s.anchor[0], dy: o.y - s.anchor[1]};
      if (hits(view, b.dx, b.dy, b.w, b.h)) items.push({id: o.id + ':' + p.id, kind: 'object', rank: RANK.object, level: o.level, depth: depth + (p.depth || 0), seq: n * 16 + k, blits: [b]});
    });
    if (o.shade) shade(o.level, {sprite: o.shade.sprite, x: o.x + o.shade.dx, y: o.y + o.shade.dy});
  });
  for (const s of map.shades || []) shade(s.level, s);
  for (const [level, list] of shades) {
    const blits = list.flatMap((s) => shadeBlits(map, atlas, level, s)).filter((b) => hits(view, b.dx, b.dy, b.w, b.h));
    if (blits.length) items.push({id: 'sombra:' + level, kind: 'shade', rank: RANK.shade, level, depth: levelDepth(map, level), seq: 0, blits});
  }
  for (const a of actors) if (a.blits.some((b) => hits(view, b.dx, b.dy, b.w, b.h))) items.push(a);
  return items.sort(compareItems);
}

/** Confere o mapa antes de desenhar, para o erro aparecer com nome e não como um buraco na tela. */
export function checkMap(map, atlas) {
  const bad = [], n = (map.width / atlas.tileSize) * (map.height / atlas.tileSize);
  if (map.schemaVersion !== 1) bad.push('schemaVersion ' + map.schemaVersion);
  const ids = new Set();
  for (const l of map.layers) {
    if (ids.has(l.id)) bad.push('camada repetida: ' + l.id);
    ids.add(l.id);
    if (!['ground', 'strips', 'foreground'].includes(l.role)) bad.push(l.id + ': papel desconhecido ' + l.role);
    if (l.role === 'strips') { if (!atlas.sprites[l.sprite]) bad.push(l.id + ': sem sprite ' + l.sprite); continue; }
    if (l.role === 'ground' && l.level && typeof l.anchorY !== 'number') bad.push(l.id + ': nível ' + l.level + ' sem anchorY');
    for (const g of l.frames || [l.grid]) if (!g || g.length !== n || g.some((t) => !(t >= 0 && t < atlas.tiles))) bad.push(l.id + ': grade inválida');
  }
  for (const o of map.objects) {
    if (ids.has(o.id)) bad.push('id repetido: ' + o.id);
    ids.add(o.id);
    for (const s of [...o.parts.map((p) => p.sprite), ...(o.shade ? [o.shade.sprite] : [])]) if (!atlas.sprites[s]) bad.push(o.id + ': sem sprite ' + s);
  }
  for (const s of map.shades || []) if (!atlas.sprites[s.sprite]) bad.push(s.id + ': sem sprite ' + s.sprite);
  if (bad.length) throw new Error('mapa ' + map.id + ': ' + bad.join('; '));
  return map;
}
