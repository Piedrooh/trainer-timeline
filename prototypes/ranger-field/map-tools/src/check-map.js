/* Um mapa sozinho: formato, grades, planos, escadas, entidades e portas.
   Três degraus, e cada um só roda se o anterior deixou o mapa legível: formato → grades → sentido. */
import {readFileSync} from 'node:fs';
import {finding} from './codes.js';
import {overlap, polygonHitsBox, polygonProblem} from './geometry.js';
import {ALONG, CELL, OPPOSITE, buildModel, inBox, planesOf, toBox} from './model.js';
import {MAX_POINTS, meshSize, pointsText} from './reach.js';
import {checkRefine} from './refine.js';
import {schemaErrors} from './schema.js';

const SCHEMAS = Object.fromEntries(['map', 'world', 'art'].map((n) => [n, JSON.parse(readFileSync(new URL('../schema/' + n + '.schema.json', import.meta.url)))]));
/* A história mora no schema do mundo, porque é ele que a recebe. */
SCHEMAS.story = {$defs: SCHEMAS.world.$defs, $ref: '#/$defs/story'};
const TILED = new Set(['ground', 'face', 'surface', 'foreground']);
/* Do fundo para a frente. */
export const BANDS = Object.freeze(['backdrop', 'base', 'detail-low', 'detail-high', 'sorted', 'actors', 'over']);
const BAND_OF = {ground: ['backdrop', 'base', 'detail-low', 'detail-high'], strips: ['sorted'], face: ['sorted'], surface: ['sorted'], foreground: ['over']};
const bandIndex = (p) => BANDS.indexOf(p.role === 'actors' ? 'actors' : p.band);

const pathText = (path) => path.map((p, i) => (typeof p === 'number' ? '[' + p + ']' : (i ? '.' : '') + p)).join('') || '(documento)';

/* Erros de formato de um dos documentos, já com código. */
export function checkFormat(name, doc) {
  const id = name === 'map' && typeof doc?.id === 'string' ? doc.id : null;
  return schemaErrors(SCHEMAS[name], doc).map((e) => {
    const code = e.rule === 'unknown' || e.rule === 'not-here' ? 'unknown-field'
      : e.rule === 'required' && e.path[0] === 'entities' && e.path[2] === 'role' ? 'entity-without-role' : 'bad-format';
    const named = e.path[0] === 'entities' && doc.entities?.[e.path[1]]?.id;
    return finding(code, id, pathText(e.path), (named ? named + ': ' : '') + e.message);
  });
}

/* Tamanhos, letras, andares, IDs e nomes. Depois disto as grades podem ser lidas sem susto. */
function checkGrids(map, art, world, say) {
  const {width, height} = map;
  if (width % CELL || height % CELL) { say('bad-size', 'width/height', width + ' x ' + height); return; }
  const cols = width / CELL;
  const rows = height / CELL;
  const sized = (list, where, w = cols, h = rows) => {
    const wrong = list.length !== h ? list.length + ' linhas em vez de ' + h : list.findIndex((r) => r.length !== w);
    if (wrong === -1) return true;
    say('grid-size', where, typeof wrong === 'string' ? wrong : 'linha ' + wrong + ' tem ' + list[wrong].length + ' letras em vez de ' + w);
    return false;
  };
  /* Uma letra errada costuma se repetir: um aviso por letra, com o primeiro lugar. */
  const letters = (list, where, ok) => {
    const bad = new Map();
    list.forEach((r, cy) => [...r].forEach((ch, cx) => { if (!ok(ch)) bad.set(ch, bad.get(ch) ?? {cx, cy}); }));
    for (const [ch, at] of bad) say('unknown-code', where, JSON.stringify(ch), at);
  };

  const levels = map.levels.map((l) => l.level);
  if (map.levels.some((l, i) => l.level !== i || (i === 0 ? l.rise !== 0 : l.rise <= map.levels[i - 1].rise))) say('bad-levels', 'levels', JSON.stringify(map.levels));
  const known = (level, where) => { if (!levels.includes(level)) say('unknown-level', where, String(level)); };

  const {collision, level, material, materialLegend} = map.grids;
  if (sized(collision, 'grids.collision')) letters(collision, 'grids.collision', (ch) => ch === '#' || ch === '.');
  if (sized(level, 'grids.level')) letters(level, 'grids.level', (ch) => /^[0-9]$/.test(ch) && levels.includes(Number(ch)));
  if (sized(material, 'grids.material')) letters(material, 'grids.material', (ch) => Object.hasOwn(materialLegend, ch));
  if (map.waterMask) {
    const n = map.waterMask.cellSize;
    if (sized(map.waterMask.rows, 'waterMask', width / n, height / n)) letters(map.waterMask.rows, 'waterMask', (ch) => /^[0-3]$/.test(ch));
  }

  if (map.actorShade && sized(map.actorShade.rows, 'actorShade')) letters(map.actorShade.rows, 'actorShade', (ch) => ch === 's' || ch === '.');

  const ids = new Set();
  const claim = (id) => { if (ids.has(id)) say('duplicate-id', id); ids.add(id); };
  const sprite = (name, type, where) => {
    const s = Object.hasOwn(art.sprites, name) ? art.sprites[name] : null;
    if (!s || s.type !== type) say('unknown-art', where, name + (s ? ' é ' + s.type + ', não ' + type : ''));
    else if (type === 'actor') sprite(s.shade, 'shade', where);
  };
  for (const g of map.planeGroups) {
    claim(g.id);
    g.levels.forEach((l) => known(l, g.id));
    for (const p of g.planes) {
      claim(p.id);
      if (p.role === 'actors') continue;
      known(p.level, p.id);
      const ok = sized(p.rows, p.id);
      if (p.role === 'strips') {
        sprite(p.sprite, 'strips', p.id);
        const variants = art.sprites[p.sprite]?.variants ?? [];
        if (ok) letters(p.rows, p.id, (ch) => ch === '.' || variants.includes(ch));
        continue;
      }
      for (const name of Object.values(p.legend)) if (!Object.hasOwn(art.tiles, name)) say('unknown-art', p.id, name);
      if (ok) letters(p.rows, p.id, (ch) => ch === '.' || Object.hasOwn(p.legend, ch));
    }
  }

  const inside = (p) => p.x >= 0 && p.y >= 0 && p.x < width && p.y < height;
  const boxed = (r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= width && r.y + r.h <= height;
  const ability = (name, where) => { if (name !== undefined && !world.abilities.includes(name)) say('unknown-ability', where, name); };
  for (const name of Object.values(map.access)) ability(name, 'access');
  for (const name of map.expectsAbilities ?? []) ability(name, 'expectsAbilities');
  for (const s of map.stairs) { claim(s.id); known(s.from, s.id); known(s.to, s.id); }
  for (const e of map.entities) {
    claim(e.id);
    known(e.level, e.id);
    if (e.id === world.player.id || e.id === world.player.companionId) say('reserved-id', e.id);
    if (!inside(e)) say('out-of-bounds', e.id, e.x + ', ' + e.y);
    if (e.solid && !boxed(e.solid)) say('out-of-bounds', e.id, 'solid');
    const parts = (e.parts ?? []).map((p) => p.id);
    for (const id of new Set(parts.filter((id, i) => parts.indexOf(id) !== i))) say('duplicate-id', e.id + '.parts', id);
    ability(e.solid?.opensWith, e.id);
    ability(e.requiresAbility, e.id);
    for (const a of e.expectsAbilities ?? []) ability(a, e.id);
    if (e.sprite) sprite(e.sprite, 'actor', e.id);
    for (const p of e.parts ?? []) sprite(p.sprite, 'object', e.id);
    if (e.shade) sprite(e.shade.sprite, 'shade', e.id);
  }
  for (const d of map.doors) {
    claim(d.id);
    known(d.level, d.id);
    ability(d.requiresAbility, d.id);
    if (!boxed(d.trigger)) say('out-of-bounds', d.id, 'trigger');
    if (!inside(d.arrival)) say('out-of-bounds', d.id, 'arrival');
  }
  for (const p of map.safePoints) { claim(p.id); known(p.level, p.id); if (!inside(p)) say('out-of-bounds', p.id, p.x + ', ' + p.y); }
  for (const s of map.shades ?? []) { claim(s.id); known(s.level, s.id); sprite(s.sprite, 'shade', s.id); if (!inside(s)) say('out-of-bounds', s.id, s.x + ', ' + s.y); }
  for (const s of map.collisionShapes ?? []) { claim(s.id); known(s.level, s.id); }
  const asked = (map.bodies ?? []).map((b) => b.id);
  for (const id of new Set(asked.filter((id, i) => asked.indexOf(id) !== i))) say('duplicate-id', 'bodies', id);
}

/* Junta células vizinhas, para dizer "12 células perto de 3,4" em vez de 12 linhas. */
export function clusters(cells) {
  const left = new Map(cells.map((c) => [c.cx + ',' + c.cy, c]));
  const out = [];
  while (left.size) {
    const first = left.values().next().value;
    const stack = [first];
    left.delete(first.cx + ',' + first.cy);
    let count = 0;
    while (stack.length) {
      const c = stack.pop();
      count++;
      for (const [x, y] of Object.values(ALONG)) {
        const key = (c.cx + x) + ',' + (c.cy + y);
        if (left.has(key)) { stack.push(left.get(key)); left.delete(key); }
      }
    }
    out.push({at: {cx: first.cx, cy: first.cy}, count});
  }
  return out;
}

function checkStairs(model, say) {
  const {map, cols, rows} = model;
  const owner = new Map();
  for (const s of map.stairs) {
    const {cx, cy, cw, ch} = s.cell;
    if (s.to !== s.from + 1) say('stair-shape', s.id, 'vai do andar ' + s.from + ' ao ' + s.to, {cx, cy});
    if (cx + cw > cols || cy + ch > rows) { say('stair-shape', s.id, 'sai do mapa', {cx, cy}); continue; }
    let blocked = false;
    for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) {
      const key = x + ',' + y;
      if (owner.has(key)) { say('stair-shape', s.id, 'cruza ' + owner.get(key), {cx: x, cy: y}); return; }
      owner.set(key, s.id);
      if (model.solid(x, y)) blocked = true;
    }
    if (blocked) say('stair-blocked', s.id, null, {cx, cy});
    for (const [side, want] of [[s.up, s.to], [OPPOSITE[s.up], s.from]]) {
      let open = false;
      for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) {
        const nx = x + ALONG[side][0];
        const ny = y + ALONG[side][1];
        if (!model.inside(nx, ny) || model.stairOf(nx, ny) === s || model.solid(nx, ny)) continue;
        if (model.edge(nx, ny, OPPOSITE[side]) === want) open = true;
      }
      if (!open) say('stair-disconnected', s.id, 'o lado ' + side + ' não chega ao andar ' + want, {cx, cy});
    }
  }
  const loose = [];
  const plain = new Set();
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const s = model.stairOf(cx, cy);
    const isStairs = model.materialOf(cx, cy) === 'stairs';
    if (isStairs && !s) loose.push({cx, cy});
    if (s?.kind === 'stairs' && !isStairs) plain.add(s.id);
  }
  for (const g of clusters(loose)) say('stair-material', null, g.count + ' célula(s) de material stairs sem escada', g.at);
  for (const id of plain) say('stair-material', id, 'tem célula de outro material');
}

function checkPlanes(model, art, world, say) {
  const {map, cols, rows} = model;
  const rise = new Map(map.levels.map((l) => [l.level, l.rise]));
  const inGroup = new Map();
  for (const g of map.planeGroups) {
    for (const l of g.levels) { if (inGroup.has(l)) say('level-without-group', g.id, 'andar ' + l + ' também está em ' + inGroup.get(l)); inGroup.set(l, g.id); }
    const marks = g.planes.filter((p) => p.role === 'actors').length;
    if (marks !== (g.levels.length ? 1 : 0)) say('actor-marker', g.id, marks + ' marcador(es) para ' + g.levels.length + ' andar(es)');
    const wrong = g.planes.filter((p) => p.role !== 'actors' && !BAND_OF[p.role].includes(p.band));
    for (const p of wrong) say('plane-band', p.id, p.role + ' em ' + p.band);
    g.planes.forEach((p, i) => { const q = g.planes[i - 1]; if (!wrong.length && i && bandIndex(p) < bandIndex(q)) say('plane-order', p.id, BANDS[bandIndex(p)] + ' depois de ' + BANDS[bandIndex(q)]); });
    for (const p of g.planes) {
      if (p.role === 'actors') continue;
      const stair = p.stairId && map.stairs.find((s) => s.id === p.stairId);
      const fits = (!g.levels.length || g.levels.includes(p.level))
        && (p.role !== 'ground' || p.level === 0)
        && (p.role !== 'surface' || p.level > 0)
        && (!p.stairId || (stair && stair.to === p.level));
      if (!fits) say('plane-level', p.id, p.role + ' no andar ' + p.level + (p.stairId && !stair ? ', escada ' + p.stairId + ' não existe' : ''));
    }
  }
  for (const l of map.levels) if (!inGroup.has(l.level)) say('level-without-group', null, 'andar ' + l.level);

  const planes = planesOf(map);
  const cellsWhere = (test) => { const list = []; for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) if (test(cx, cy)) list.push({cx, cy}); return list; };
  const report = (code, where, cells, detail) => { for (const g of clusters(cells)) say(code, where, g.count + ' célula(s)' + (detail ? ', ' + detail : ''), g.at); };
  const painted = (p, cx, cy) => p.rows[cy][cx] !== '.';
  const tile = (p, cx, cy) => (painted(p, cx, cy) ? art.tiles[p.legend[p.rows[cy][cx]]] : null);

  const surfaces = planes.filter((p) => p.role === 'surface');
  const faces = planes.filter((p) => p.role === 'face');
  const grounds = planes.filter((p) => p.role === 'ground');

  /* Parede pintada em célula livre. Na face, qualquer coisa pintada é parede. Foreground fica de fora: copa não barra ninguém. */
  for (const p of planes) {
    if (!TILED.has(p.role) || p.role === 'foreground') continue;
    report('wall-walkable', p.id, cellsWhere((x, y) => !model.solid(x, y) && (p.role === 'face' ? painted(p, x, y) : tile(p, x, y)?.wall)));
  }

  /* Tampo e escada contra a grade de andares. */
  for (const p of surfaces) {
    const stair = p.stairId ? map.stairs.find((s) => s.id === p.stairId) : null;
    report('surface-level-conflict', p.id, cellsWhere((x, y) => painted(p, x, y) && (p.stairId ? model.stairOf(x, y) !== stair : model.stairOf(x, y) !== null || model.levelOf(x, y) !== p.level)));
  }
  report('level-without-surface', null, cellsWhere((x, y) => {
    const s = model.stairOf(x, y);
    const level = s ? s.to : model.levelOf(x, y);
    return level > 0 && !surfaces.some((p) => p.level === level && (p.stairId ?? null) === (s?.id ?? null) && painted(p, x, y));
  }));
  const high = [...surfaces, ...faces];
  report('surface-overlap', null, cellsWhere((x, y) => high.filter((p) => painted(p, x, y)).length > 1));

  /* Linhas de apoio. Cada surface e cada face tem uma só, então ela precisa ser a da peça mais ao sul. */
  const lowest = (p, extra) => { let y = -1; for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) if (painted(p, cx, cy)) y = Math.max(y, (cy + 1) * CELL + extra(cx, cy)); return y; };
  /* Altura entre este andar e o chão logo abaixo da beirada, descendo na mesma coluna. */
  const drop = (level) => (cx, cy) => {
    let y = cy + 1;
    while (y < rows && (faces.some((f) => painted(f, cx, y)) || model.levelOf(cx, y) === level && !model.stairOf(cx, y))) y++;
    const below = y < rows ? (model.stairOf(cx, y) ? model.stairOf(cx, y).to : model.levelOf(cx, y)) : 0;
    return Math.max(0, rise.get(level) - rise.get(Math.min(level, below)));
  };
  for (const p of surfaces) {
    const want = p.stairId ? lowest(p, () => 0) : lowest(p, drop(p.level));
    if (want >= 0 && p.frontY !== want) say('front-line-mismatch', p.id, 'frontY ' + p.frontY + ', esperado ' + want);
  }
  for (const p of faces) {
    const want = lowest(p, () => 0);
    if (want >= 0 && p.anchorY !== want) say('front-line-mismatch', p.id, 'anchorY ' + p.anchorY + ', esperado ' + want);
  }

  /* Da beirada sul de um andar alto até o chão, o paredão ocupa a diferença de altura. */
  report('ledge-without-face', null, cellsWhere((x, y) => {
    const level = model.levelOf(x, y);
    if (!level || model.stairOf(x, y) || y + 1 >= rows || model.stairOf(x, y + 1) || model.levelOf(x, y + 1) >= level) return false;
    const lines = Math.ceil((rise.get(level) - rise.get(model.levelOf(x, y + 1))) / CELL);
    for (let k = 1; k <= lines && y + k < rows; k++) if (!faces.some((f) => painted(f, x, y + k))) return true;
    return false;
  }));

  /* Água e folha pintadas contra o material. */
  /* Um detalhe por cima (folha na água, pedrinha) não muda o que o chão é, a não ser que ele mesmo seja água. */
  const top = (x, y) => {
    for (const p of [...grounds].reverse()) { const t = tile(p, x, y); if (t && (p.band === 'base' || p.band === 'backdrop' || t.material)) return t; }
    return null;
  };
  const wet = (x, y) => { const m = model.materialOf(x, y); return m === 'shallowWater' || m === 'deepWater' ? m : undefined; };
  report('tile-material-conflict', null, cellsWhere((x, y) => !model.levelOf(x, y) && top(x, y)?.material !== wet(x, y)));
  const strips = planes.filter((p) => p.role === 'strips');
  report('strip-material-conflict', null, cellsWhere((x, y) => {
    const level = model.levelOf(x, y);
    return (world.terrain[model.materialOf(x, y)].cover === 'strips') !== strips.some((p) => p.level === level && painted(p, x, y)) || strips.some((p) => p.level !== level && painted(p, x, y));
  }));
  if (map.waterMask) {
    const n = map.waterMask.cellSize;
    const k = CELL / n;
    /* Só o miolo: 2 x 2 quadradinhos quando a máscara é de 4 px; com 8 px a célula inteira é miolo. */
    const core = k === 4 ? [1, 2] : [0, 1];
    report('water-mask-conflict', null, cellsWhere((x, y) => {
      const m = wet(x, y);
      return core.some((j) => core.some((i) => {
        const v = Number(map.waterMask.rows[y * k + j][x * k + i]);
        return m === 'deepWater' ? v !== 3 : m === 'shallowWater' ? v !== 1 && v !== 2 : v !== 0;
      }));
    }));
  }

  /* Sólido sem explicação visual. */
  const bodies = map.entities.filter((e) => e.solid || e.parts).map((e) => (e.solid ? toBox(e.solid) : {x0: e.x - 8, y0: e.y - 8, x1: e.x + 8, y1: e.y + 1}));
  report('invisible-wall', null, cellsWhere((x, y) => model.solid(x, y)
    && !planes.some((p) => TILED.has(p.role) && (p.role === 'face' || p.role === 'foreground' ? painted(p, x, y) : tile(p, x, y)?.wall))
    && !bodies.some((b) => overlap(b, {x0: x * CELL, y0: y * CELL, x1: (x + 1) * CELL, y1: (y + 1) * CELL}))));

  /* Arte provisória num mapa final. */
  if (map.stage === 'final') {
    const rough = (a) => a && (a.placeholder ?? art.stage === 'placeholder');
    const used = new Map();
    const note = (name, item, where) => { if (rough(item) && !used.has(name)) used.set(name, where); };
    for (const p of planes) {
      if (p.role === 'strips') note(p.sprite, art.sprites[p.sprite], p.id);
      else if (p.role !== 'actors') for (const name of Object.values(p.legend)) note(name, art.tiles[name], p.id);
    }
    for (const e of map.entities) for (const name of [e.sprite, art.sprites[e.sprite]?.shade, e.shade?.sprite, ...(e.parts ?? []).map((q) => q.sprite)]) if (name) note(name, art.sprites[name], e.id);
    for (const s of map.shades ?? []) note(s.sprite, art.sprites[s.sprite], s.id);
    for (const name of new Set(map.grids.material.flatMap((r) => [...r]).map((ch) => map.grids.materialLegend[ch]))) {
      for (const e of [world.terrain[name].coverEffect, world.terrain[name].stepEffect]) if (e) note(e, art.effects[e], 'terrain.' + name);
    }
    for (const [name, where] of used) say('placeholder-as-final', where, name);
  }
}

const SOCIAL = (e) => e.interactions?.includes('dialogue');

function checkEntities(model, art, say) {
  const {map} = model;
  for (const e of map.entities) {
    const acts = e.interactions ?? [];
    if (e.role === 'scenery' ? acts.length || e.requiresAbility || e.expectsAbilities
      : e.role === 'npc' ? acts.length !== 1 || !SOCIAL(e)
      : !acts.length || SOCIAL(e)) say('interaction-role', e.id, e.role + ' com ' + (acts.join(' e ') || 'nenhuma interação'), {x: e.x, y: e.y});
    if (e.parts?.some((p) => p.when) && !e.parts.some((p) => p.when && p.when === e.state)) say('entity-state', e.id, 'state ' + (e.state ?? 'ausente'));
    if (!e.solid && e.parts?.some((p) => art.sprites[p.sprite].blocks)) say('object-without-body', e.id, null, {x: e.x, y: e.y});
    /* A FIELD-A só desenha pessoa por sprite e objeto por parts, e a FIELD-C só tira pessoa de npc. Trocado, fica invisível. */
    const [has, extra] = e.role === 'npc' ? ['sprite', 'parts'] : ['parts', 'sprite'];
    if (!e[has] || e[extra]) say('entity-without-art', e.id, e.role + (e[has] ? ' com ' + extra + ' além de ' + has : ' sem ' + has + (e[extra] ? ', só com ' + extra : '')), {x: e.x, y: e.y});
    if (e.role === 'scenery') continue;

    const at = {x: e.x, y: e.y};
    if (model.levelAt(e) !== e.level) say('entity-level', e.id, 'diz ' + e.level + ', o chão ali é ' + model.levelAt(e), at);
    if (e.solid && !inBox(toBox(e.solid), e)) say('body-away-from-foot', e.id, null, at);
    const cx = Math.floor(e.x / CELL);
    const cy = Math.floor(e.y / CELL);
    const other = map.entities.find((o) => o !== e && o.solid && e.x > o.solid.x && e.x < o.solid.x + o.solid.w && e.y > o.solid.y && e.y < o.solid.y + o.solid.h);
    if (model.solid(cx, cy) || other) say('entity-in-wall', e.id, other ? 'dentro de ' + other.id : 'célula sólida', at);
    const needs = map.access[model.materialOf(cx, cy)];
    /* Conversa pode ser da margem: basta dizer que é de propósito. O resto precisa da habilidade do material. */
    const meant = e.requiresAbility === needs || (SOCIAL(e) && e.expectsAbilities?.includes(needs));
    if (needs && !meant) say('target-in-gated-material', e.id, model.materialOf(cx, cy) + ' pede ' + needs, at);
  }
  const bodies = map.entities.filter((e) => e.solid);
  bodies.forEach((a, i) => { for (const b of bodies.slice(i + 1)) if (overlap(toBox(a.solid), toBox(b.solid))) say('body-overlap', a.id, 'com ' + b.id, {x: a.solid.x, y: a.solid.y}); });
}

function checkPlaces(model, say) {
  const {map} = model;
  for (const d of map.doors) {
    /* A FIELD-B abre a porta para qualquer pé dentro do gatilho, sem olhar o andar: um pedaço fora dele já é uma entrada errada. */
    const off = model.levelsIn(toBox(d.trigger)).find((q) => q.level !== d.level);
    if (off) say('door-level', d.id, 'gatilho pega o andar ' + off.level + ', porta diz ' + d.level, {x: off.x, y: off.y});
    else if (model.levelAt(d.arrival) !== d.level) say('door-level', d.id, 'chegada no andar ' + model.levelAt(d.arrival) + ', porta diz ' + d.level, d.arrival);
    if (d.entityId && !map.entities.some((e) => e.id === d.entityId)) say('door-entity', d.id, d.entityId);
  }
  for (const p of map.safePoints) if (model.levelAt(p) !== p.level) say('entity-level', p.id, 'diz ' + p.level + ', o chão ali é ' + model.levelAt(p), {x: p.x, y: p.y});
  if (!map.safePoints.length) say('no-safe-point', null);
  for (const s of map.collisionShapes ?? []) {
    const problem = polygonProblem(s.points, map.width, map.height);
    if (problem) { say('shape-invalid', s.id, problem); continue; }
    const loose = [];
    for (let cy = 0; cy < model.rows; cy++) for (let cx = 0; cx < model.cols; cx++) {
      if (!model.solid(cx, cy) && polygonHitsBox(s.points, {x0: cx * CELL, y0: cy * CELL, x1: (cx + 1) * CELL, y1: (cy + 1) * CELL})) loose.push({cx, cy});
    }
    for (const g of clusters(loose)) say('shape-not-covered', s.id, g.count + ' célula(s)', g.at);
  }
}

/* Devolve {findings, model}. model = null quando o mapa não chegou a ser legível. budget.left é quanto de malha ainda cabe nesta conferência. */
export function checkMap(map, art, world, budget = {left: MAX_POINTS}) {
  const findings = checkFormat('map', map);
  if (findings.length) return {findings, model: null};
  const say = (code, where, detail, at) => { findings.push(finding(code, map.id, where, detail, at)); };
  checkGrids(map, art, world, say);
  if (findings.length) return {findings, model: null};
  const points = meshSize(map, world);
  if (points > budget.left) { say('too-big', null, 'a malha do treinador pede ' + pointsText(points) + ', e cabem ' + pointsText(budget.left)); return {findings, model: null}; }
  budget.left -= points;

  const model = buildModel(map);
  if (Object.values(map.grids.materialLegend).includes('deepWater') && !map.access.deepWater && map.grids.material.some((r, cy) => [...r].some((_, cx) => model.materialOf(cx, cy) === 'deepWater'))) say('deep-water-without-access', 'access');
  checkStairs(model, say);
  checkPlanes(model, art, world, say);
  checkEntities(model, art, say);
  checkPlaces(model, say);
  checkRefine(model, say);
  return {findings, model};
}
