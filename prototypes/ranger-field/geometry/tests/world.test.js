import test from 'node:test';
import assert from 'node:assert/strict';
import {compileShape, createWorld, moveCircle} from '../index.js';
import {grid, patioSource} from './helpers.js';

const P = (...v) => v.map(([x, y]) => ({x, y}));
const poly = (...v) => ({id: 'p', points: P(...v)});

test('recusa peça impossível, com código', () => {
  for (const [s, code] of [
    [null, 'bad-shape'], [{id: 'p'}, 'bad-shape'], [{id: 'p', points: P([0, 0], [1, 0], [0, 1]), segment: P([0, 0], [1, 0])}, 'bad-shape'],
    [{...poly([0, 0], [9, 0], [0, 9]), id: ''}, 'bad-id'], [{...poly([0, 0], [9, 0], [0, 9]), id: 5}, 'bad-id'],
    [{...poly([0, 0], [9, 0], [0, 9]), groups: 0}, 'bad-groups'], [{...poly([0, 0], [9, 0], [0, 9]), groups: 1.5}, 'bad-groups'],
    [{...poly([0, 0], [9, 0], [0, 9]), level: '1'}, 'bad-level'],
    [poly([0, 0], [9, 0]), 'bad-points'], [poly([0, 0], [9, 0], [9, NaN]), 'bad-points'], [poly([0, 0], [9, 0], [9, Infinity]), 'bad-points'],
    [poly([0, 0], [9, 0], [9, 0], [0, 9]), 'bad-points'], [poly([0, 0], [5, 0], [9, 0]), 'bad-points'],
    [{id: 'p', segment: P([4, 4], [4, 4])}, 'bad-points'], [{id: 'p', segment: P([0, 0], [1, 0], [2, 0])}, 'bad-points'],
    [poly([0, 0], [16, 0], [16, 16], [8, 4]), 'not-convex'],
    /* Estrela de cinco pontas: todas as curvas são para o mesmo lado, mas o contorno se cruza. */
    [poly(...[0, 2, 4, 1, 3].map((i) => [20 + 9 * Math.cos(i * 2 * Math.PI / 5), 20 + 9 * Math.sin(i * 2 * Math.PI / 5)])), 'not-convex'],
    [poly([0, 0], [16, 16], [16, 0], [0, 16]), 'bad-points'],
    [poly([0, 0], [9, 0], [4, 0], [4, 9]), 'not-convex']
  ]) assert.throws(() => compileShape(s), {name: 'GeometryError', code}, JSON.stringify(s));
  compileShape(poly([0, 0], [5, 0], [9, 0], [9, 9]));
});

test('recusa mundo impossível, com código', () => {
  const ok = {width: 32, height: 32};
  for (const [w, code] of [
    [null, 'bad-world'], [{width: 30, height: 32}, 'bad-size'], [{width: 0, height: 32}, 'bad-size'], [{width: 1e9, height: 32}, 'bad-size'],
    [{...ok, cellSize: 0}, 'bad-cell-size'], [{...ok, shapes: {}}, 'bad-shapes'],
    [{...ok, cells: {rows: ['..'], legend: {'.': null}}}, 'bad-rows'], [{...ok, cells: {rows: ['..', '.?'], legend: {'.': null}}}, 'bad-legend'],
    [{...ok, cells: {rows: ['..', '..'], legend: {'.': 'nada'}}}, 'bad-shape-name'],
    [{...ok, shapes: [poly([0, 0], [9, 0], [0, 9]), poly([0, 0], [9, 0], [0, 9])]}, 'duplicate-id'],
    [{...ok, shapes: [poly([40, 0], [49, 0], [40, 9])]}, 'out-of-world']
  ]) assert.throws(() => createWorld(w), {code}, code);
});

test('o mundo é congelado, e consultar não muda nem ele nem a entrada', () => {
  const source = patioSource();
  const world = createWorld(source);
  assert.deepEqual(source, patioSource());
  const before = JSON.stringify(world);
  const body = Object.freeze({radius: 7, mask: 1, level: 0, skip: new Set(['pedra'])});
  const from = Object.freeze({x: 40, y: 24});
  const delta = Object.freeze({x: 300, y: 170});
  const a = moveCircle(world, body, from, delta);
  for (let i = 0; i < 20; i++) moveCircle(world, body, {x: 24 + i * 9, y: 24}, {x: i * 31 - 200, y: 190});
  assert.deepEqual(moveCircle(world, body, from, delta), a);
  assert.equal(JSON.stringify(world), before);
  assert.throws(() => { world.shapes[0].px[0] = 1; }, TypeError);
  assert.throws(() => { world.bins.push(1); }, TypeError);
  assert.throws(() => { world.shapes[0].id = 'x'; }, TypeError);
});

test('a ordem de cadastro das peças não muda nenhum resultado', () => {
  const cells = grid(['......', '..##..', '.#..#.', '..\\/..', '......', '......']);
  const shapes = createWorld(cells).shapes.map((s) => ({id: s.id, points: s.px.map((x, i) => ({x, y: s.py[i]}))}));
  const size = {width: 96, height: 96};
  const a = createWorld({...size, shapes});
  const b = createWorld({...size, shapes: [...shapes].reverse()});
  for (let k = 0; k < 720; k++) {
    const t = k * Math.PI / 360;
    const delta = {x: Math.cos(t) * 90, y: Math.sin(t) * 90};
    const [p, q] = [a, b].map((w) => moveCircle(w, {radius: 6}, {x: 48, y: 80}, delta));
    assert.deepEqual(p, q);
  }
  /* Empates exatos: canto de 90° na diagonal e emenda de frente. */
  const box = (id, x0, y0, x1, y1) => ({id, points: P([x0, y0], [x1, y0], [x1, y1], [x0, y1])});
  const tie = [box('a', 100, 0, 160, 56), box('b', 100, 56, 160, 160), box('c', 0, 100, 56, 160), box('d', 56, 100, 100, 160)];
  const [c, d] = [tie, [...tie].reverse()].map((list) => createWorld({width: 160, height: 160, shapes: list}));
  for (const delta of [{x: 80, y: 80}, {x: 80, y: 0}, {x: 0, y: 80}]) {
    const p = moveCircle(c, {radius: 7}, {x: 56, y: 56}, delta);
    assert.deepEqual(p, moveCircle(d, {radius: 7}, {x: 56, y: 56}, delta));
    assert.equal(p.contacts[0].id, delta.x ? (delta.y ? 'b' : 'a') : 'c');
  }
});

test('uma célula cheia ocupa uma posição só do índice; uma parede na divisa também', () => {
  const w = createWorld({...grid(['##', '##']), shapes: [{id: 'fio', segment: P([16, 2], [16, 14])}]});
  assert.equal(w.bins.reduce((n, b) => n + (b ? b.length : 0), 0), 5);
});
