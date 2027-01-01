import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_RADIUS, clearanceAt, compileShape, createWorld, intentDelta, moveCircle, sweepCircle} from '../index.js';
import {gapOn, grid, patioSource, pieces, problem} from './helpers.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);
const P = (...v) => v.map(([x, y]) => ({x, y}));
/* Tamanhos de exemplo. Não dizem qual Pokémon usa qual: isso fica para quem definir os perfis. */
const RADII = [1, 3, 5, 7, 7.5, 10, 14, 22, 40, MAX_RADIUS];

test('cada raio para à própria distância de lado, diagonal e vértice', () => {
  const source = {width: 640, height: 640, shapes: [{id: 'bloco', points: P([300, 200], [360, 200], [360, 440], [300, 440])}, {id: 'rampa', points: P([300, 500], [420, 500], [420, 620])}]};
  const w = createWorld(source);
  const list = pieces(source);
  for (const radius of RADII) {
    const body = {radius};
    near(moveCircle(w, body, {x: 100, y: 320}, {x: 400, y: 0}).x, 300 - radius, 0.001);
    const corner = sweepCircle(w, body, {x: 180, y: 80}, {x: 240, y: 240});
    near(Math.hypot(corner.x - 300, corner.y - 200), radius, 0.001);
    /* Descendo em cima da rampa de 45°, pelo lado inclinado. */
    const ramp = sweepCircle(w, body, {x: 250, y: 570}, {x: 200, y: 0});
    assert.ok(Math.abs(gapOn(list, ramp, ramp) - radius) < 0.001);
  }
});

test('vão estreito: passa quem cabe, fica quem não cabe', () => {
  const source = {width: 320, height: 160, shapes: [{id: 'a', points: P([150, 0], [170, 0], [170, 60], [150, 60])}, {id: 'b', points: P([150, 84], [170, 84], [170, 160], [150, 160])}]};
  const w = createWorld(source);
  for (const radius of [1, 5, 7, 10, 11.9]) assert.equal(moveCircle(w, {radius}, {x: 100, y: 72}, {x: 120, y: 0}).status, 'free', String(radius));
  for (const radius of [12, 12.1, 16, 22]) assert.ok(moveCircle(w, {radius}, {x: 100, y: 72}, {x: 120, y: 0}).x < 150, String(radius));
});

test('famílias: a mesma parede barra um corpo e deixa outro passar', () => {
  const source = patioSource();
  const w = createWorld(source);
  const from = {x: 264, y: 112};
  const go = (mask) => moveCircle(w, {radius: 5, mask}, from, {x: 48, y: 0});
  assert.equal(go(1).status, 'free');
  assert.ok(go(2).contacts.some((c) => c.id === 'cell-18-6'));
  assert.ok(go(3).contacts.length > 0);
  assert.ok(go(undefined).contacts.length > 0);
  /* Sem nenhuma família, só a borda do mundo segura. */
  near(moveCircle(w, {radius: 5, mask: 0}, from, {x: 900, y: 0}).x, 379, 0.001);
  /* A última das 32 famílias também vale. */
  const top = createWorld({width: 160, height: 160, shapes: [{id: 'p', segment: P([60, 0], [60, 160]), groups: 2 ** 31}]});
  near(moveCircle(top, {radius: 5, mask: 2 ** 31}, {x: 20, y: 80}, {x: 90, y: 0}).x, 55, 0.001);
  assert.equal(moveCircle(top, {radius: 5, mask: 2 ** 31 - 1}, {x: 20, y: 80}, {x: 90, y: 0}).status, 'free');
});

test('andar é dado pelo host: peça de outro andar não conta, sem andar conta tudo', () => {
  const w = createWorld({width: 160, height: 160, shapes: [
    {id: 'baixo', segment: P([60, 0], [60, 160]), level: 0}, {id: 'alto', segment: P([90, 0], [90, 160]), level: 1}, {id: 'todos', segment: P([130, 0], [130, 160])}]});
  const go = (level) => moveCircle(w, {radius: 7, level}, {x: 20, y: 80}, {x: 140, y: 0}).contacts.map((c) => c.id);
  assert.deepEqual(go(0), ['baixo']);
  assert.deepEqual(go(1), ['alto']);
  assert.deepEqual(go(2), ['todos']);
  assert.deepEqual(go(undefined), ['baixo']);
});

test('skip libera uma peça só; extra põe uma peça móvel só nesta consulta', () => {
  const w = createWorld({width: 160, height: 160, shapes: [{id: 'porta', segment: P([60, 0], [60, 160])}]});
  const npc = compileShape({id: 'npc', points: P([100, 70], [112, 70], [112, 90], [100, 90])});
  const go = (more) => moveCircle(w, {radius: 7, ...more}, {x: 20, y: 80}, {x: 120, y: 0});
  near(go({}).x, 53, 0.001);
  assert.equal(go({skip: new Set(['porta'])}).status, 'free');
  near(go({skip: new Set(['porta']), extra: [npc]}).x, 93, 0.001);
  assert.equal(go({skip: new Set(['porta', 'npc']), extra: [npc]}).status, 'free');
  near(go({}).x, 53, 0.001);
  /* A peça móvel também conta para saber se ele já começa apertado. */
  near(clearanceAt(w, {radius: 7, extra: [npc]}, {x: 96, y: 80}).overlap, 3);
  assert.equal(moveCircle(w, {radius: 7, extra: [npc]}, {x: 96, y: 80}, {x: 9, y: 0}).status, 'blocked');
});

test('começar apertado: não há empurrão; sai andando e volta a valer o raio inteiro', () => {
  const source = {width: 160, height: 160, cells: grid(Array.from({length: 10}, () => '.....#....')).cells};
  const w = createWorld(source);
  const body = {radius: 7};
  /* 5 px da parede: é onde a base da FIELD-B encosta. */
  const from = {x: 75, y: 60};
  near(clearanceAt(w, body, from).overlap, 2);
  const still = moveCircle(w, body, from, {x: 0, y: 0});
  assert.deepEqual([still.status, still.x, still.y, still.overlap], ['still', 75, 60, 2]);
  /* Empurrar a parede não entra mais. Andar ao lado não prende nas emendas. */
  assert.equal(moveCircle(w, body, from, {x: 3, y: 0}).status, 'blocked');
  let p = from;
  for (let i = 0; i < 40; i++) {
    const r = moveCircle(w, body, p, intentDelta(1, 1, 1.8));
    near(r.moved.y, 1.8 * Math.SQRT1_2, 1e-9);
    assert.ok(Math.abs(r.x - 75) < 1e-5);
    p = r;
  }
  /* Cada passo para fora anda exatamente o pedido, sem salto. */
  const out = moveCircle(w, body, p, {x: -1, y: 0});
  near(out.moved.x, -1, 1e-12);
  near(out.overlap, 2, 1e-4);
  const free = moveCircle(w, body, out, {x: -5, y: 0});
  near(moveCircle(w, body, free, {x: 20, y: 0}).x, 73, 0.001);
});

test('começar apertado entre duas paredes também não trava nem atravessa', () => {
  const source = {width: 160, height: 160, shapes: [{id: 'a', segment: P([70, 0], [70, 160])}, {id: 'b', segment: P([80, 0], [80, 160])}]};
  const w = createWorld(source);
  const r = moveCircle(w, {radius: 7}, {x: 75, y: 40}, {x: 30, y: 60});
  near(r.y, 100);
  near(r.x, 75, 1e-5);
  near(r.overlap, 2);
});

test('raspar a parede centenas de milhares de vezes não gasta a folga', () => {
  const w = createWorld({width: 160, height: 160, shapes: [{id: 'chao', points: P([0, 100], [160, 100], [160, 160], [0, 160])}]});
  /* Cada passo pede uma entrada menor que a tolerância. Somadas, elas passariam da folga. */
  for (const [y, sink, times, least] of [[90, 0.9e-9, 400000, 7], [95, 0.9e-6, 20000, 5 - 1e-4]]) {
    let p = moveCircle(w, {radius: 7}, {x: 80, y}, {x: 0, y: y === 90 ? 20 : 0});
    for (let i = 0; i < times; i++) p = moveCircle(w, {radius: 7}, p, {x: i % 2 ? 1 : -1, y: sink});
    assert.ok(100 - p.y >= least, String(100 - p.y));
  }
});

test('centro dentro de parede: não anda, avisa, e o host decide', () => {
  const source = {width: 160, height: 160, cells: grid(Array.from({length: 10}, () => '.....#....')).cells, shapes: [{id: 'fio', segment: P([30, 30], [30, 90])}]};
  const w = createWorld(source);
  for (const from of [{x: 88, y: 88}, {x: 80, y: 40}, {x: 30, y: 60}, {x: 0, y: 20}, {x: -4, y: 20}, {x: 500, y: 20}]) {
    for (const delta of [{x: 30, y: 0}, {x: -90, y: 4}, {x: 0, y: 0}]) {
      const r = moveCircle(w, {radius: 7}, from, delta);
      assert.deepEqual([r.status, r.x, r.y, r.contacts.length], ['inside', from.x, from.y, 0]);
      assert.equal(sweepCircle(w, {radius: 7}, from, delta).status, 'inside');
    }
  }
});

test('mudar de raio no lugar (crescer encostado) não move ninguém', () => {
  const source = {width: 160, height: 160, cells: grid(Array.from({length: 10}, () => '.....#....')).cells};
  const w = createWorld(source);
  const list = pieces(source);
  const p = moveCircle(w, {radius: 4}, {x: 40, y: 80}, {x: 60, y: 0});
  const big = {radius: 12};
  const r = moveCircle(w, big, p, {x: 4, y: 4});
  near(r.overlap, 8, 0.001);
  near(r.x, p.x, 1e-5);
  near(r.y, p.y + 4);
  const away = moveCircle(w, big, r, {x: -10, y: 0});
  assert.equal(away.status, 'free');
  assert.equal(problem(list, big, away, {x: 9, y: 9}, moveCircle(w, big, away, {x: 9, y: 9})), null);
});
