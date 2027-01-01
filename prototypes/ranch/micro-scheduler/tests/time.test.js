import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, crowd, drain, frameInput, scene, walk} from './helpers.js';

/* Anda 12 segundos com um quadro de dt e devolve onde cada um parou e quanto tempo recebeu. */
function run(dt, n, seconds = 12) {
  const s = scene({space: 1, slop: 0});
  crowd(n).forEach((a) => s.upsert(a));
  const time = new Map();
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    for (const g of drain(s, frameInput({dt}), walk()).grants) time.set(g.actorId, (time.get(g.actorId) ?? 0) + g.ticks);
  }
  return {s, time};
}

for (const n of [100, 500, 501, 900]) {
  test(n + ' moradores: o tempo de cada um é o mesmo a 60, 30, 20 e 10 quadros por segundo', () => {
    const base = run(1 / 60, n);
    for (const dt of [1 / 30, 1 / 20, 1 / 10]) {
      const other = run(dt, n);
      assert.equal(other.s.stats().tick, base.s.stats().tick);
      for (let i = 0; i < n; i++) {
        const a = base.s.statusOf('m' + i);
        const b = other.s.statusOf('m' + i);
        const ta = base.time.get('m' + i) + a.owedTicks;
        const tb = other.time.get('m' + i) + b.owedTicks;
        if (a.status !== 'arrived' && b.status !== 'arrived') {
          assert.equal(ta, tb, 'm' + i);
          /* No máximo a diferença do que cada um ainda tem para receber. */
          const gap = Math.abs(a.owedTicks - b.owedTicks) / 60 * 24;
          assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - gap) < 1e-6, 'm' + i);
        }
      }
    }
  });
}

test('quadro travado não vira salto: conta no máximo 0,1 s', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  drain(s, frameInput({dt: 30}));
  assert.equal(s.stats().tick, 6);
  const {grants} = drain(s, frameInput({dt: 30}), walk());
  assert.equal(grants[0].ticks, 6);
  assert.ok(Math.abs(s.statusOf('a').x - 102.4) < 1e-9);
});

test('pausa não dá tempo a ninguém, e a volta não compensa', () => {
  const s = scene();
  crowd(500).forEach((a) => s.upsert(a));
  let clock = 0;
  for (let f = 0; f < 30; f++) drain(s, frameInput({clock: clock += 16}));
  const before = s.stats().tick;
  for (let f = 0; f < 600; f++) {
    const {head, grants} = drain(s, frameInput({clock: clock += 16, paused: true}));
    assert.equal(head.status, 'paused');
    assert.equal(grants.length, 0);
  }
  assert.equal(s.stats().tick, before);
  const {grants} = drain(s, frameInput({clock: clock += 16}));
  assert.ok(grants.every((g) => g.ticks <= 17));
});

test('tela escondida por muito tempo volta com um quadro curto', () => {
  const s = scene();
  crowd(900).forEach((a) => s.upsert(a));
  for (let f = 0; f < 60; f++) drain(s, frameInput());
  const at = new Map(crowd(900).map((a) => [a.actorId, s.statusOf(a.actorId)]));
  drain(s, frameInput({dt: 3600}), walk());
  for (const [id, p] of at) {
    const q = s.statusOf(id);
    assert.ok(Math.hypot(q.x - p.x, q.y - p.y) <= 24 * 22 / 60 + 1e-9);
  }
});

test('relógio repetido ou voltando não vale tempo', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  drain(s, frameInput({clock: 1000, dt: 0.1}));
  assert.equal(s.stats().tick, 6);
  drain(s, frameInput({clock: 1000, dt: 0.1}));
  drain(s, frameInput({clock: 400, dt: 0.1}));
  assert.equal(s.stats().tick, 6);
  drain(s, frameInput({clock: 500, dt: 0.1}));
  assert.equal(s.stats().tick, 6);
  drain(s, frameInput({clock: 1100, dt: 0.1}));
  assert.equal(s.stats().tick, 12);
});

test('micropassos: nunca mais que dois ticks cada, e juntos somam o tempo todo', () => {
  const s = scene();
  crowd(900).forEach((a) => s.upsert(a));
  for (let f = 0; f < 200; f++) {
    for (const g of drain(s, frameInput({dt: f % 7 ? 1 / 60 : 0.1})).grants) {
      assert.ok(g.stepDt <= 2 / 60 + 1e-12);
      assert.ok(Math.abs(g.steps * g.stepDt - g.ticks / 60) < 1e-12);
      assert.ok(Math.abs(g.dt - g.ticks / 60) < 1e-12);
    }
  }
});

test('atraso grande é descartado, não devolvido em um passo só', () => {
  const s = scene({minPerFrame: 1});
  crowd(900).forEach((a) => s.upsert(a));
  let dropped = 0;
  for (let f = 0; f < 3000; f++) {
    const {grants, tail} = drain(s, frameInput({budget: {ops: 0}}));
    dropped += tail.droppedTicks;
    for (const g of grants) assert.ok(g.ticks <= (g.band === 'visible' ? 6 : 24));
  }
  assert.ok(dropped > 0);
  assert.equal(s.stats().droppedTicks, dropped);
});

test('quem estava parado começa a contar quando recebe destino', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100, {target: null}));
  for (let f = 0; f < 10; f++) drain(s, frameInput());
  s.upsert(actor('a', 100, 100, {intentVersion: 1}));
  let first = null;
  let frames = 0;
  while (!first) {
    frames++;
    first = drain(s, frameInput()).grants[0];
  }
  assert.equal(first.ticks, frames);
  assert.ok(frames <= 4);
  assert.equal(first.band, 'visible');
});

test('destino que muda a cada quadro não rouba o tempo de quem segue', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  let got = 0;
  for (let f = 1; f <= 120; f++) {
    s.upsert(actor('a', s.statusOf('a').x, 100, {intentVersion: f, target: {x: 400 + f, y: 100}}));
    got += drain(s, frameInput(), walk()).grants.reduce((t, g) => t + g.ticks, 0);
  }
  assert.ok(got >= 118, String(got));
});

test('quem chegou espera como parado até vir destino novo', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100, {target: {x: 101, y: 100}}));
  for (let f = 0; f < 20; f++) drain(s, frameInput(), walk());
  assert.equal(s.statusOf('a').status, 'arrived');
  assert.equal(s.statusOf('a').band, 'rest');
  assert.equal(s.upsert(actor('a', 101, 100, {target: {x: 101, y: 100}})), 'same');
  assert.equal(s.statusOf('a').band, 'rest');
  s.upsert(actor('a', 101, 100, {target: {x: 300, y: 100}}));
  assert.equal(s.statusOf('a').band, 'visible');
});
