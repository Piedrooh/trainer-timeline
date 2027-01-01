import test from 'node:test';
import assert from 'node:assert/strict';
import {DIRECTIONS, STEP, directionOf} from '../index.js';
import {DIR, on, plain, pos, run} from './helpers.js';

const close = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

test('as 8 direções andam a mesma distância no mesmo tempo', () => {
  for (const [i, d] of DIRECTIONS.entries()) {
    const f = on(plain(20, 20), 160, 160);
    run(f, 60, {dx: d.x, dy: d.y});
    const p = pos(f);
    close(Math.hypot(p.x - 160, p.y - 160), 80, 1e-6);
    assert.equal(f.snapshotView().actor.direction, i);
    assert.equal(Math.sign(Math.round(p.x - 160)), Math.sign(d.x));
    assert.equal(Math.sign(Math.round(p.y - 160)), Math.sign(d.y));
  }
});

test('tamanho do vetor não muda a velocidade, e tremida do direcional não anda', () => {
  const a = on(plain(20, 20), 160, 160);
  const b = on(plain(20, 20), 160, 160);
  run(a, 30, {dx: 0.3, dy: 0.3});
  run(b, 30, {dx: 900, dy: 900});
  assert.deepEqual(pos(a), pos(b));
  const c = on(plain(20, 20), 160, 160);
  run(c, 30, {dx: 0.1, dy: 0.1});
  assert.deepEqual(pos(c), {x: 160, y: 160});
});

test('qualquer ângulo cai na direção mais próxima', () => {
  for (let a = 0; a < 360; a++) {
    if (a % 45 === 22 || a % 45 === 23) continue;
    const r = a * Math.PI / 180;
    const best = DIRECTIONS.map((d, i) => [d.x * Math.cos(r) + d.y * Math.sin(r), i]).sort((p, q) => q[0] - p[0])[0][1];
    assert.equal(directionOf(Math.cos(r), Math.sin(r)), best, 'ângulo ' + a);
  }
});

test('30, 60, 144 quadros por segundo e quadros irregulares dão o mesmo lugar', () => {
  const end = (dts) => {
    const f = on(plain(40, 20), 40, 40);
    let t = 0;
    for (let i = 0; t < 3 - 1e-9; i++) {
      const dt = Math.min(dts[i % dts.length], 3 - t);
      f.tick(dt, DIR.SE);
      t += dt;
    }
    return {...pos(f), steps: f.status().steps};
  };
  const base = end([STEP]);
  assert.equal(base.steps, 180);
  for (const dts of [[1 / 30], [1 / 144], [1 / 50], [0.004, 0.05, 0.0171, 0.2], [0.25]]) assert.deepEqual(end(dts), base);
});

test('dt longo simula no máximo 0,25 s e informa o que descartou', () => {
  const f = on(plain(40, 20), 40, 40);
  const r = f.tick(10, DIR.E);
  assert.equal(r.steps, 15);
  close(r.droppedTime, 9.75, 1e-6);
  close(pos(f).x, 60, 1e-9);
  assert.equal(f.tick(0, DIR.E).steps, 0);
});

test('entrada estranha não lança e não anda', () => {
  const f = on(plain(20, 20), 160, 160);
  for (const dt of [NaN, -1, Infinity, '1', undefined, null]) assert.equal(f.tick(dt, DIR.E).ignored, true);
  for (const i of [undefined, null, {}, {dx: NaN, dy: 1}, {dx: '1', dy: 0}, {dx: Infinity, dy: 0}, {dx: Symbol('x'), dy: 1}, 7]) f.tick(STEP, i);
  assert.deepEqual(pos(f), {x: 160, y: 160});
});

test('parado, o treinador não se mexe nem um pouco', () => {
  const f = on(plain(20, 20), 160.3, 160.7);
  run(f, 500);
  assert.deepEqual(pos(f), {x: 160.3, y: 160.7});
  assert.equal(f.snapshotView().actor.animation, 'idle');
});
