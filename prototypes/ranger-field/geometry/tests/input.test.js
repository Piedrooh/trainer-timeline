import test from 'node:test';
import assert from 'node:assert/strict';
import {clearanceAt, createWorld, moveCircle, sweepCircle} from '../index.js';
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
