import test from 'node:test';
import assert from 'node:assert/strict';
import {clearanceAt, compileShape, createWorld, moveCircle, sweepCircle} from '../index.js';
import {open} from './helpers.js';

const w = open(10, 10, [{id: 'muro', points: [{x: 80, y: 0}, {x: 96, y: 0}, {x: 96, y: 160}, {x: 80, y: 160}]}]);
const from = {x: 40, y: 40};
const delta = {x: 5, y: 5};
const body = {radius: 7};

test('entrada ruim nunca lança, não anda e diz o motivo', () => {
  const cases = [
    [[null, body, from, delta], 'bad-world'], [[{}, body, from, delta], 'bad-world'], [[{...w}, body, from, delta], 'bad-world'],
    [[w, null, from, delta], 'bad-body'], [[w, 7, from, delta], 'bad-body'],
    ...[0, -1, NaN, Infinity, '7', undefined, 65].map((radius) => [[w, {radius}, from, delta], 'bad-radius']),
    ...[-1, 1.5, '1', 2 ** 33].map((mask) => [[w, {...body, mask}, from, delta], 'bad-mask']),
    ...[1.5, '0', NaN].map((level) => [[w, {...body, level}, from, delta], 'bad-level']),
    [[w, {...body, skip: ['muro']}, from, delta], 'bad-skip'],
    [[w, {...body, extra: [{id: 'x', points: []}]}, from, delta], 'bad-extra'], [[w, {...body, extra: {}}, from, delta], 'bad-extra'],
    ...[null, undefined, {}, {x: NaN, y: 1}, {x: '1', y: 1}, {x: 1, y: Infinity}, 'x'].map((p) => [[w, body, p, delta], 'bad-position']),
    ...[null, {}, {x: NaN, y: 0}, {x: Infinity, y: 0}, {x: 2e6, y: 0}, {x: '3', y: 0}].map((d) => [[w, body, from, d], 'bad-delta'])
  ];
  for (const [args, reason] of cases) {
    for (const fn of [moveCircle, sweepCircle]) {
      const r = fn(...args);
      assert.deepEqual([r.status, r.reason], ['invalid', reason]);
      assert.deepEqual(r, fn(...args));
      if (args[2] === from) assert.deepEqual([r.x, r.y], [40, 40]);
    }
    if (reason !== 'bad-delta') assert.equal(clearanceAt(args[0], args[1], args[2]).reason, reason);
  }
  assert.equal(moveCircle(w, body, from).reason, 'bad-delta');
  assert.equal(sweepCircle(w, body, from).reason, 'bad-delta');
  assert.equal(clearanceAt(w, body, from, -1).reason, 'bad-max');
});

test('movimento zero ou minúsculo não mexe na posição', () => {
  for (const d of [{x: 0, y: 0}, {x: 1e-12, y: 0}, {x: -0, y: 1e-300}]) {
    const r = moveCircle(w, body, from, d);
    assert.deepEqual([r.status, r.x, r.y], ['still', 40, 40]);
  }
});

test('a mesma pergunta dá sempre a mesma resposta, bit a bit, em outro mundo igual', () => {
  const again = createWorld({width: 160, height: 160, shapes: [{id: 'muro', points: [{x: 80, y: 0}, {x: 96, y: 0}, {x: 96, y: 160}, {x: 80, y: 160}]}]});
  for (let i = 0; i < 360; i++) {
    const d = {x: Math.cos(i) * 77, y: Math.sin(i) * 77};
    assert.deepEqual(moveCircle(w, body, from, d), moveCircle(again, body, from, d));
  }
});

test('extra esparso ou inválido é recusado sem lançar, e nunca devolve posição ruim', () => {
  const npc = compileShape({id: 'npc', points: [{x: 50, y: 30}, {x: 60, y: 30}, {x: 60, y: 50}]});
  const hole = [npc, npc, npc];
  delete hole[1];
  const broken = [npc];
  Object.defineProperty(broken, 0, {get() { throw new Error('lido'); }});
  const {proxy, revoke} = Proxy.revocable([], {});
  revoke();
  const lists = [[, ], new Array(3), hole, Object.assign([npc], {length: 2}), new Array(4294967295), [null], [undefined], [npc, null], [{...npc}], ['npc'], [NaN], [[npc]], {0: npc, length: 1}, new Set([npc]), 'npc', 7, true];
  for (const extra of lists) {
    for (const fn of [moveCircle, sweepCircle]) {
      const r = fn(w, {...body, extra}, from, delta);
      assert.deepEqual([r.status, r.reason, r.x, r.y], ['invalid', 'bad-extra', 40, 40]);
    }
    const c = clearanceAt(w, {...body, extra}, from);
    assert.deepEqual([c.status, c.reason, c.fits], ['invalid', 'bad-extra', false]);
  }
  for (const extra of [broken, proxy]) for (const fn of [moveCircle, sweepCircle, clearanceAt]) assert.deepEqual([fn(w, {...body, extra}, from, delta).status, fn(w, {...body, extra}, from, delta).reason], ['invalid', 'bad-input']);
  /* Lista que muda depois de conferida: vale o que foi conferido. */
  const shifty = [npc];
  let reads = 0;
  Object.defineProperty(shifty, 0, {get: () => (reads++ ? null : npc)});
  assert.equal(moveCircle(w, {...body, extra: shifty}, from, {x: 9, y: 0}).contacts[0].id, 'npc');
  assert.equal(moveCircle(w, {...body, extra: []}, from, delta).status, 'free');
  assert.ok(moveCircle(w, {...body, extra: [npc]}, from, {x: 9, y: 0}).contacts.length > 0);
});

test('posição recusada volta como null, nunca NaN, infinito ou texto', () => {
  for (const p of [null, undefined, {}, {x: NaN, y: 1}, {x: '1', y: 1}, {x: 1, y: Infinity}, {get x() { throw new Error('lido'); }, y: 1}]) {
    for (const fn of [moveCircle, sweepCircle]) {
      const r = fn(w, body, p, delta);
      assert.deepEqual([r.status, r.x, r.y], ['invalid', null, null]);
    }
  }
});

test('buraco em points, segment ou rows é erro de montagem, não peça que some', () => {
  const a = {x: 0, y: 0};
  const b = {x: 20, y: 0};
  const c = {x: 0, y: 20};
  assert.throws(() => compileShape({id: 'p', points: [a, b, , c]}), {name: 'GeometryError', code: 'bad-points'});
  assert.throws(() => compileShape({id: 'p', points: new Array(3)}), {code: 'bad-points'});
  assert.throws(() => compileShape({id: 'p', segment: [a, , ]}), {code: 'bad-points'});
  assert.throws(() => createWorld({width: 32, height: 32, cells: {rows: ['##', , ], legend: {'#': 'full'}}}), {code: 'bad-rows'});
  assert.throws(() => createWorld({width: 32, height: 32, shapes: [, ]}), {code: 'bad-shape'});
});
