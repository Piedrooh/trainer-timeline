import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, atlas, draw, full, list, map, scene, visible} from './apoio.js';
import {buildDrawList, checkMap, compareItems, groundDepth, directionFromVector, DIRECTIONS} from '../index.js';

const pos = (l, id) => { const k = l.findIndex((q) => q.id === id); assert.notEqual(k, -1, id); return k; };
const before = (l, a, b) => assert.ok(pos(l, a) < pos(l, b), a + ' devia vir antes de ' + b);

test('chão embaixo, sombras logo depois, foreground por cima de tudo', () => {
  const l = list(scene([actor('t', 100, 150)])), k = l.map((q) => q.kind);
  assert.deepEqual(l.slice(0, 4).map((q) => q.id), ['chao', 'terra', 'agua', 'sombra:0']);
  assert.equal(l.at(-1).id, 'mata-da-frente');
  assert.equal(k.filter((q) => q === 'ground').length, 4);
});

test('a ordem não depende de como os atores chegam, nem de empate', () => {
  const a = [actor('t', 190, 200), actor('n', 196, 200, {sprite: 'jardineiro'}), actor('c', 200, 200, {sprite: 'bolota'}), actor('z', 193, 207)];
  const perms = (v) => (v.length < 2 ? [v] : v.flatMap((x, i) => perms([...v.slice(0, i), ...v.slice(i + 1)]).map((p) => [x, ...p])));
  let ref = null, px = null;
  for (const p of perms(a)) {
    const s = scene(p), ids = list(s).map((q) => q.id).join(' ');
    ref ??= ids; assert.equal(ids, ref);
    const d = Buffer.from(draw(s, {w: 240, h: 240}).canvas.data); px ??= d; assert.ok(d.equals(px));
  }
});

test('comparação é total: sem NaN, antissimétrica e sem empate entre peças diferentes', () => {
  const l = list(scene([actor('t', 200, 248), actor('n', 200, 248), actor('p', 350, 120, {level: 1})]));
  for (const a of l) for (const b of l) {
    const c = compareItems(a, b);
    assert.ok([-1, 0, 1].includes(c)); assert.equal(c, -compareItems(b, a) + 0);
    if (a !== b) assert.notEqual(c, 0, a.id + ' empata com ' + b.id);
  }
});

test('árvore, casa, muro e pedra: atrás fica embaixo, na frente fica por cima, na mesma linha o ator ganha', () => {
  for (const [id, part] of [['arvore-grande', 'copa'], ['arvore-grande', 'tronco'], ['casa', 'fachada'], ['muro', 'muro'], ['pedra-a', 'pedra'], ['placa', 'placa']]) {
    const o = map.objects.find((q) => q.id === id), p = id + ':' + part;
    before(list(scene([actor('t', o.x, o.y - 1)])), 't', p);
    before(list(scene([actor('t', o.x, o.y)])), p, 't');
    before(list(scene([actor('t', o.x, o.y + 1)])), p, 't');
  }
});

test('dois atores cruzando trocam de ordem uma vez só', () => {
  const o = [];
  for (let k = 0; k <= 40; k++) { const l = list(scene([actor('t', 200, 180 + k * .5), actor('n', 200, 200 - k * .5)])); o.push(pos(l, 't') > pos(l, 'n')); }
  assert.equal(o.filter((v, i) => i && v !== o[i - 1]).length, 1); assert.equal(o[0], false); assert.equal(o.at(-1), true);
});

test('mesmo x e y, níveis diferentes: no chão passa atrás do platô, em cima aparece inteiro', () => {
  const low = scene([actor('t', 320, 62)]), high = scene([actor('t', 320, 62, {level: 1})]);
  before(list(low), 't', 'plato'); before(list(high), 'plato', 't');
  const a = visible(low, 't'), b = visible(high, 't');
  assert.ok(a.seen.every((p) => p.y < 49), 'a beirada do platô tapa do y 48 para baixo');
  assert.equal(b.seen.length, b.all.length);
});

test('quem está embaixo do paredão passa na frente de quem está em cima', () => {
  const l = list(scene([actor('t', 300, 146), actor('n', 300, 110, {level: 1})]));
  before(l, 'plato', 'n'); before(l, 'n', 't');
});

test('escada: a profundidade cresce sem salto e não muda com a troca de nível no meio', () => {
  let last = null;
  for (let y = 90; y <= 150; y++) {
    const ramp = y > 96 && y <= 144, d = groundDepth(map, y > 144 ? 0 : 1, 352, y);
    if (ramp) assert.equal(d, groundDepth(map, 0, 352, y), 'y ' + y);
    if (last !== null) assert.ok(d - last >= 0 && d - last <= 1, 'salto em y ' + y + ': ' + last + ' → ' + d);
    last = d;
  }
});

test('pulo não muda profundidade nem o lugar da sombra', () => {
  const a = list(scene([actor('t', 240, 180)])), b = list(scene([actor('t', 240, 180, {zOffset: 12})]));
  const f = (l) => l.find((q) => q.id === 't'), sh = (l) => { const s = l.find((q) => q.id === 'sombra:0').blits.find((q) => Math.abs(q.dx + q.w / 2 - 240) < 2 && Math.abs(q.dy + q.h / 2 - 179) < 2); return s && [s.dx + s.w / 2, Math.round(s.dy + s.h / 2)]; };
  assert.equal(f(a).depth, f(b).depth); assert.equal(f(a).body.dy - f(b).body.dy, 12); assert.deepEqual(sh(a), sh(b)); assert.ok(sh(a));
});

test('porta aberta: o interior fica atrás do ator e a fachada na frente; fechada, a folha entra', () => {
  const open = list(scene([actor('t', 88, 90)], {objects: {casa: {state: 'open'}}}));
  before(open, 'casa:interior', 't'); before(open, 't', 'casa:fachada');
  assert.ok(!open.some((q) => q.id === 'casa:porta')); assert.ok(list(scene([actor('t', 88, 90)])).some((q) => q.id === 'casa:porta'));
});

test('vetor para direção na ordem S SE E NE N NW W SW', () => {
  const v = {S: [0, 1], SE: [1, 1], E: [1, 0], NE: [1, -1], N: [0, -1], NW: [-1, -1], W: [-1, 0], SW: [-1, 1]};
  DIRECTIONS.forEach((n, k) => assert.equal(directionFromVector(...v[n]), k, n)); assert.equal(directionFromVector(0, 0, 5), 5);
});

test('mapa com defeito é recusado com o nome do problema', () => {
  const bad = (f) => { const m = structuredClone(map); f(m); return () => checkMap(m, atlas); };
  assert.throws(bad((m) => { m.layers[0].grid[3] = 99999; }), /chao: grade/);
  assert.throws(bad((m) => { delete m.layers.find((l) => l.id === 'plato').anchorY; }), /plato: nível 1 sem anchorY/);
  assert.throws(bad((m) => { m.objects[0].parts[0].sprite = 'nada'; }), /casa: sem sprite nada/);
  assert.throws(bad((m) => { m.objects[1].id = 'casa'; }), /id repetido: casa/);
  assert.equal(checkMap(map, atlas), map);
});

test('estado no formato da FIELD-B: sem sprite, com zOffset que repete o nível', () => {
  const m = structuredClone(map); m.elevation.zPerLevel = 16;
  const at = (y, level, zOffset) => buildDrawList({map: m, atlas, view: full, sprites: {trainer: 'exploradora', companion: 'bolota'}, state: {mapId: m.id, actor: {id: 'trainer', x: 352.4, y, level, zOffset, direction: 4, animation: 'walk'},
    actors: [{id: 'companion', x: 300, y: 150, level: 0, zOffset: 0, direction: 2, animation: 'swim', together: false}], camera: {x: 352.4, y, zoom: 1}, material: 'stairs'}}).find((q) => q.id === 'trainer');
  for (const [y, level, z] of [[150, 0, 0], [132, 0, 4], [120, 1, 8], [108, 1, 12], [90, 1, 16]]) { const it = at(y, level, z); assert.equal(it.z, 0, 'y ' + y); assert.equal(it.body.dy, y - 30); }
  assert.equal(at(90, 1, 26).z, 10);
  assert.throws(() => list(scene([{...actor('x', 1, 1), sprite: undefined}])), /ator sem folha: x/);
});
