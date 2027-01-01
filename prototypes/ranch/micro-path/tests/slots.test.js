import test from 'node:test';
import assert from 'node:assert/strict';
import {createSlots} from '../index.js';
import {dist, f06, walk, world, worstGap} from './helpers.js';

const apart = (list, gap) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => assert(dist(a, b) >= a.r + b.r + gap - 1e-9, a.actorId + ' ' + b.actorId)));

test('H09: trinta num comedouro, de tamanhos diferentes: um lugar para cada, sem sobrepor, e todos chegam andando', () => {
  const w = world(640, 480, []);
  const slots = createSlots(w.nav, {x: f06.H09.poi[0], y: f06.H09.poi[1]}, {gap: 2});
  const starts = [[100, 100], [540, 100], [100, 380], [540, 380]];
  for (let i = 0; i < f06.H09.residents; i++) {
    const [x, y] = starts[i % 4];
    const body = {r: [5, 8, 12, 20][i % 4]};
    const s = slots.claim('c' + i, body, {x, y});
    assert(s && s.isNew);
    assert.equal(walk(w, {actorId: 'c' + i, position: {x, y}, target: {x: s.x, y: s.y}, body}).result.status, 'arrived');
  }
  assert.equal(slots.size, 30);
  apart(slots.list(), 2);
});

test('sem teto: 300 no mesmo lugar continuam cabendo enquanto houver chão', () => {
  const w = world(640, 480, []);
  const slots = createSlots(w.nav, {x: 320, y: 240});
  for (let i = 0; i < 300; i++) assert(slots.claim(i, {r: 6}, {x: 20, y: 20}), String(i));
  apart(slots.list(), 2);
  /* Chão acabou de verdade: responde null em vez de empilhar. */
  const tiny = world(60, 60, []);
  const few = createSlots(tiny.nav, {x: 30, y: 30});
  const got = Array.from({length: 30}, (_, i) => few.claim(i, {r: 10}, {x: 12, y: 12}));
  assert(got.some((s) => s !== null) && got.at(-1) === null);
  apart(few.list(), 2);
});

test('lugar só vale se dá para chegar a pé: nada do outro lado do muro nem dentro de parede', () => {
  const shapes = [{rect: [330, 0, 1, 480]}, {rect: [250, 200, 30, 30]}];
  const w = world(640, 480, shapes);
  const slots = createSlots(w.nav, {x: 310, y: 240});
  for (let i = 0; i < 40; i++) {
    const s = slots.claim(i, {r: 7}, {x: 40, y: 40});
    assert(s.x < 330 && worstGap(shapes, s, s) >= 7 - 1e-6);
  }
});

test('quem já tem lugar fica com ele; quem sai devolve; quem cresce troca', () => {
  const w = world(400, 400, []);
  const slots = createSlots(w.nav, {x: 200, y: 200});
  const from = {x: 30, y: 30};
  const a = slots.claim('a', {r: 6}, from);
  const b = slots.claim('b', {r: 6}, from);
  assert.deepEqual(slots.claim('a', {r: 6}, from), {...a, isNew: false});
  assert(slots.release('a') && !slots.release('a'));
  const c = slots.claim('c', {r: 6}, from);
  assert.deepEqual([c.x, c.y], [a.x, a.y]);
  const big = slots.claim('b', {r: 30}, from);
  assert(big.isNew && (big.x !== b.x || big.y !== b.y));
  apart(slots.list(), 2);
});
