import assert from 'node:assert/strict';
import test from 'node:test';
import {speciesKey} from '../index.js';
import {catalog} from './helpers.js';

const c = catalog();
const boom = {get dex() { throw new Error('x'); }};
const trap = new Proxy({}, {get() { throw new Error('x'); }});

test('a mesma espécie em todos os formatos que o site salva', () => {
  for (const v of [83, '83', '0083', {dex: 83}, {dex: '83', fm: ''}, {dex: 83, form: ''}]) assert.equal(speciesKey(v), '83');
  for (const v of ['83/0001', '0083/0001', {dex: 83, fm: '0001'}, {dex: '0083', form: '0001'}]) assert.equal(speciesKey(v), '83/0001');
  assert.equal(speciesKey({dex: 592, fm: 'femea'}), '592/femea');
});

test('entrada estranha nunca lança e sempre devolve um corpo seguro com motivo', () => {
  for (const v of [undefined, null, '', 'x', '0', 0, -1, 1.5, NaN, Infinity, 1e9, '__proto__', 'constructor', [], {}, () => 1, true, Symbol('a'), boom, trap, '6/../7', '6/', {dex: {}}, {dex: NaN}]) {
    const p = c.resolve(v);
    assert.deepEqual([p.status, p.key, [...p.reasons], p.body.width], ['fallback', null, ['bad-key'], 22]);
  }
  for (const fm of ['../x', '1', 'ABC', 7, {}, '__proto__']) {
    const p = c.resolve({dex: 6, fm});
    assert.deepEqual([p.key, [...p.reasons]], ['6', ['bad-form']], String(fm));
  }
});

test('morador com medida estranha: vale o catálogo, com motivo', () => {
  const good = c.resolve(25).body;
  for (const live of [{}, {lw: 0, ch: 9}, {lw: -3, ch: 9}, {lw: NaN, ch: 9}, {lw: Infinity, ch: 9}, {lw: '20', ch: 20}, {lw: 20, ch: 20, k: 0}, {lw: 1e200, ch: 1, k: 1e200}, {lw: 5e-324, ch: 1, k: .1}, 7, 'a', trap]) {
    const p = c.resolve({dex: 25, live});
    assert.deepEqual([{...p.body}, [...p.reasons]], [{...good}, ['bad-live-body']]);
  }
  for (const w of [[], [1, 2], [0, 5, 1, [1], [1]], [5, 5, 1, [1], ['a']], 'x', trap]) assert.deepEqual([...c.resolve({dex: 25, live: {lw: 20, ch: 20, k: 1, w}}).reasons], ['bad-live-sheet']);
});

test('perguntar por chaves inventadas não guarda nada nem muda as verdadeiras', () => {
  const before = JSON.stringify(c.resolve(25));
  for (let i = 2000; i < 6000; i++) assert.equal(c.resolve(i).status, 'fallback');
  assert.equal(JSON.stringify(c.resolve(25)), before);
});

test('mexer no que entrou ou tentar mexer no que saiu não muda o catálogo', () => {
  const p = c.resolve(25);
  assert.throws(() => { p.body.lw = 1; }, TypeError);
  const live = {lw: 20, ch: 20, k: 1, w: [40, 40, 1, [1], [3, 3, 3, 3, 3, 3, 3, 3], 0]};
  const q = c.resolve({dex: 25, live});
  live.lw = 99;
  live.w[4][0] = 99;
  assert.deepEqual([q.body.lw, q.anchor.feet[0]], [20, 3]);
});
