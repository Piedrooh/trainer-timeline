/* O mundo que o círculo enxerga é o mapa da FIELD-B, e peça autorada só tira parede, nunca acrescenta. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {THICKET, WATER, box, bridgeOf, campo, casa, encosta, gap, motion, plain, random, round, walls} from './helpers.js';

const fixtures = () => [[campo()], [casa()], [encosta().map, encosta().refine]];
const solo = (m) => ({...m, doors: []});

test('em 12 mil pontos, o círculo cabe exatamente onde a distância à parede é pelo menos o raio', () => {
  for (const [source, refine = []] of fixtures()) {
    const map = solo(source);
    const b = bridgeOf([map], {[map.id]: refine});
    const list = walls(map, refine);
    const rnd = random(map.width);
    let yes = 0;
    for (let i = 0; i < 4000; i++) {
      const at = {x: rnd() * map.width, y: rnd() * map.height};
      const abilities = [WATER, THICKET].filter(() => rnd() < 0.5);
      const radius = [3, 5, 7, 7.5, 10, 14][i % 6];
      const d = gap(list, at.x, at.y, abilities);
      if (Math.abs(d - radius) < 1e-6) continue;
      const r = b.locks({mapId: map.id, profile: round(radius), at, state: {abilities}});
      assert.equal(r.fits, d > radius, `${map.id} ${at.x},${at.y} raio ${radius} distância ${d}`);
      yes += r.fits;
    }
    assert.ok(yes > 400 && yes < 3600, map.id + ' ' + yes);
  }
});

test('onde o círculo passa numa célula refinada, a base antiga continua barrada pela célula inteira', () => {
  const {map, refine} = encosta();
  const b = bridgeOf([map], {[map.id]: refine});
  /* Metade aberta da célula 3,8, encostada na diagonal. */
  const at = {x: 62, y: 130};
  assert.equal(b.locks({mapId: map.id, profile: round(3), at}).fits, true);
  assert.equal(b.locks({mapId: map.id, at}).fits, false);
  const list = walls(map);
  const fine = walls(map, refine);
  const rnd = random(4);
  for (let i = 0; i < 5000; i++) {
    const p = [rnd() * map.width, rnd() * map.height];
    assert.ok(gap(fine, ...p) >= gap(list, ...p) - 1e-9, 'a peça acrescentou parede em ' + p);
  }
});

test('peça autorada errada não monta', () => {
  const base = plain(6, 6, {collision: {rows: ['......', '..#...', '..##..', '......', '......', '#.....']}, objects: [box('pedra', 64, 64, 16, 16)]});
  const build = (item, map = base) => () => bridgeOf([map], {liso: Array.isArray(item) ? item : [item]});
  const ok = {cell: [2, 1], shape: 'corner-sw'};
  build(ok)();
  build({objectId: 'pedra', pieces: [{segment: [{x: 64, y: 64}, {x: 80, y: 80}]}]})();
  for (const [code, item] of [
    ['refine-target', {cell: [0, 0], shape: 'corner-sw'}], ['refine-target', {objectId: 'nada', pieces: [{segment: [{x: 0, y: 0}, {x: 9, y: 9}]}]}],
    ['refine-target', [ok, ok]], ['bad-refine', {shape: 'corner-sw'}], ['bad-refine', {...ok, objectId: 'pedra'}], ['bad-refine', {cell: [2, 1]}],
    ['bad-refine', {cell: [2, 1], shape: 'corner-sw', pieces: []}], ['bad-refine', {objectId: 'pedra', shape: 'corner-sw'}], ['bad-refine', null], ['bad-refine', [, ok]],
    ['bad-refine', {...ok, level: 1}], ['bad-refine', {...ok, requiresAbility: WATER}], ['bad-refine', {cell: [2], shape: 'corner-sw'}],
    ['bad-shape', {cell: [2, 1], shape: 'redondo'}], ['bad-shape', {cell: [2, 1], pieces: [null]}], ['bad-shape', {cell: [2, 1], pieces: [{points: [{x: 32, y: 16}, {x: 33, y: 16}]}]}],
    ['refine-outside', {cell: [2, 1], pieces: [{points: [{x: 30, y: 16}, {x: 48, y: 16}, {x: 48, y: 32}]}]}]
  ]) assert.throws(build(item), {code}, JSON.stringify(item));
  assert.throws(() => bridgeOf([base], {outro: [ok]}), {code: 'refine-target'});
  /* Água funda não é sólido: quem a abre é a habilidade, não uma peça. */
  const wet = plain(6, 6, {materials: {rows: Array(6).fill('ffcccc'), legend: {c: 'ground', f: 'deepWater'}}});
  assert.throws(build({cell: [1, 1], shape: 'corner-sw'}, wet), {code: 'refine-target'});
});

test('célula refinada não abre para outro nível, escada nem material com habilidade', () => {
  const rows = (c, edits) => Array.from({length: 6}, (_, y) => Array.from({length: 6}, (_, x) => edits[x + ',' + y] ?? c).join(''));
  const make = (levels, extra = {}) => plain(6, 6, {collision: {rows: rows('.', {'2,2': '#'})}, elevation: {levelHeight: 16, rows: rows('0', levels), stairs: []}, ...extra});
  const item = {cell: [2, 2], shape: 'corner-sw'};
  const build = (map, it = item) => () => bridgeOf([map], {liso: [it]});
  build(make({}))();
  /* corner-sw abre para cima e para a direita; embaixo e à esquerda continua fechada. */
  assert.throws(build(make({'2,1': '1'})), {code: 'refine-level'});
  assert.throws(build(make({'3,2': '1'})), {code: 'refine-level'});
  build(make({'1,2': '1', '2,3': '1'}))();
  assert.throws(build(make({}, {materials: {rows: rows('c', {'2,2': 'f'}), legend: {c: 'ground', f: 'deepWater'}}})), {code: 'refine-gated'});
  const stair = plain(6, 6, {collision: {rows: rows('.', {'2,2': '#', '2,0': '.'})},
    elevation: {levelHeight: 16, rows: rows('0', Object.fromEntries([0, 1, 2, 3, 4, 5].map((x) => [x + ',0', '1']))), stairs: [{id: 'escada', up: 'N', from: 0, to: 1, cx: 3, cy: 1, cw: 1, ch: 2}]}});
  assert.throws(build(stair), {code: 'refine-level'});
  build(stair, {cell: [2, 2], shape: 'corner-se'})();
  /* Vizinha sólida inteira pode ter qualquer nível: por ela ninguém passa. */
  build(plain(6, 6, {collision: {rows: rows('.', {'2,2': '#', '3,2': '#'})}, elevation: {levelHeight: 16, rows: rows('0', {'3,2': '1'}), stairs: []}}))();
  /* Duas vizinhas refinadas: a divisa aberta entre elas também é conferida. */
  const two = plain(6, 6, {collision: {rows: rows('.', {'2,2': '#', '3,2': '#'})}, elevation: {levelHeight: 16, rows: rows('0', {'3,2': '1', '3,1': '1', '4,2': '1'}), stairs: []}});
  assert.throws(() => bridgeOf([two], {liso: [{cell: [2, 2], shape: 'half-s'}, {cell: [3, 2], shape: 'half-s'}]}), {code: 'refine-level'});
});

test('objeto refinado com habilidade continua pedindo a habilidade', () => {
  const {map, refine} = encosta();
  const b = bridgeOf([map], {[map.id]: refine});
  const go = (abilities) => b.move({mapId: map.id, profile: round(5), from: {x: 212, y: 64}, intent: {dx: 1, dy: 1}, distance: 30, state: {abilities}});
  assert.notEqual(go([]).status, 'free');
  assert.ok(gap(walls(map, refine), go([]).x, go([]).y) >= 5);
  assert.equal(go([THICKET]).status, 'free');
});

test('a ponte recusa módulos incompletos, mapas repetidos e mapa diferente do que leu', () => {
  assert.throws(() => bridgeOf([campo()], undefined, {...motion, moveBody: undefined}), {code: 'bad-motion'});
  assert.throws(() => bridgeOf([]), {code: 'bad-maps'});
  assert.throws(() => bridgeOf([casa(), casa()]), {code: 'duplicate-map'});
  const b = bridgeOf([plain(6, 6)]);
  const other = motion.compileMap(plain(8, 6));
  const f = b.footprint(round(5));
  assert.throws(() => f.collider.overlapsSolid({map: other, pass: new Set(), blockers: []}, 50, 50), {code: 'map-changed'});
  assert.throws(() => f.collider.overlapsSolid({map: motion.compileMap(solo(casa())), pass: new Set(), blockers: []}, 50, 50), {code: 'map-changed'});
});

test('mapa com habilidades demais para as famílias da FIELD-D não monta', () => {
  const map = (n) => plain(40, 4, {objects: Array.from({length: n}, (_, i) => box('atalho-' + i, i * 16, 0, 16, 16, {requiresAbility: 'chave-' + i}))});
  const b = bridgeOf([map(31)]);
  const at = (i, abilities) => b.locks({mapId: 'liso', profile: round(3), at: {x: i * 16 + 8, y: 8}, state: {abilities}}).fits;
  for (const i of [0, 15, 30]) {
    assert.equal(at(i, ['chave-' + i]), true);
    assert.equal(at(i, ['chave-' + (i + 1) % 31]), false);
  }
  assert.throws(() => bridgeOf([map(32)]), {code: 'too-many-abilities'});
});

test('ponto seguro declarado onde o raio não cabe é avisado', () => {
  const map = plain(8, 8, {safePoints: [{x: 6, y: 60}, {x: 60, y: 60}]});
  assert.deepEqual(bridgeOf([map]).validate(round(7)), [{code: 'safe-point-does-not-fit', mapId: 'liso', id: '6,60'}]);
  assert.deepEqual(bridgeOf([map]).validate(round(5)), []);
});

/* As quatro perguntas, uma a uma, como a FIELD-B as faz. */
test('collider: caminho livre, chegada, sobra do passo e barrado', () => {
  const map = plain(12, 12, {objects: [box('bloco', 80, 80, 32, 32)]});
  const c = bridgeOf([map]).footprint(round(7)).collider;
  const space = {map: motion.compileMap(map), pass: new Set(), blockers: []};
  assert.equal(c.hullFree(space, 40, 40, 40, 40), true);
  assert.equal(c.hullFree(space, 75, 90, 75, 90), false);
  /* Começo apertado nunca é caminho livre, mesmo saindo da parede. */
  assert.equal(c.hullFree(space, 75, 90, 40, 90), false);
  assert.equal(c.hullFree(space, 40, 90, 75, 90), false);
  assert.equal(c.hullFree(space, 40, 40, 150, 150), false);
  /* Diagonal até alinhar e depois reto, como a FIELD-B: este caminho passa por cima do bloco; a linha direta não passaria. */
  assert.equal(c.hullFree(space, 60, 60, 150, 72), true);
  assert.equal(c.hullFree(space, 150, 72, 60, 60), true);
  const r = c.stepToward(space, {x: 40, y: 40}, {x: 46, y: 42}, 10);
  assert.equal(r.arrived, true);
  assert.ok(Math.abs(r.left - (10 - 2 * Math.SQRT2 - 4)) < 1e-9);
  const part = c.stepToward(space, {x: 40, y: 40}, {x: 60, y: 48}, 2);
  assert.ok(!part.arrived && !part.blocked && Math.abs(part.x - 40 - Math.SQRT2) < 1e-9 && Math.abs(part.y - 40 - Math.SQRT2) < 1e-9);
  const stop = c.stepToward(space, {x: 72, y: 90}, {x: 90, y: 90}, 5);
  assert.deepEqual([stop.arrived, stop.blocked], [false, true]);
});
