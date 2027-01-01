/* O chão, a água e a colisão de verdade do rancho, lidos do repositório na hora. Andantes sintéticos. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createMicroScheduler} from '../index.js';
import {population, scheduled} from '../tools/habitat.mjs';

const view = {x: 200, y: 0, w: 234, h: 416};

for (const [place, n] of [['centro', 100], ['lago', 500], ['lago', 501], ['vulcao', 900], ['lago', 900], ['aberto', 1200]]) {
  test(place + ', ' + n + ' moradores: ninguém pisa em parede ou água, ninguém salta, todos têm a vez', () => {
    const pop = population(place, n, 3);
    const run = scheduled(pop, {createMicroScheduler, view});
    const last = new Map(pop.ws.map((W) => [W.id, 0]));
    const at = new Map(pop.ws.map((W) => [W.id, [W.x, W.y]]));
    let f = 0;
    run.served = (g) => {
      const W = pop.ws[+g.actorId.slice(1)];
      const [x, y] = at.get(W.id);
      assert.ok(pop.H.pode(W, W.x, W.y), W.id);
      assert.ok(Math.hypot(W.x - x, W.y - y) <= W.v * g.dt + 1e-9, W.id);
      at.set(W.id, [W.x, W.y]);
      last.set(W.id, f);
    };
    for (f = 1; f <= 1200; f++) run.frame(f % 50 ? 1 / 60 : 0.25);
    /* O descanso mais longo de um andante calmo passa de 10 s. */
    for (const [id, t] of last) assert.ok(1200 - t < 660, id);
    assert.equal(run.sched.stats().actors, n);
    assert.ok(pop.ws.reduce((a, W) => a + W.walked, 0) > 0);
  });
}

test('obstáculo que entra na frente para quem vinha, e ele segue quando sai', () => {
  const pop = population('aberto', 1, 1);
  const W = pop.ws[0];
  Object.assign(W, {x: 1000, y: 1000, r: 9, h: 24, path: [[1000, 1000], [1400, 1000]], leg: 1, v: 24});
  const run = scheduled(pop, {createMicroScheduler});
  const here = {scope: 'conta-teste', sceneSerial: 1, intentVersion: 0, bodyVersion: 0, target: null};
  for (let f = 0; f < 60; f++) run.frame(1 / 60);
  assert.ok(W.x > 1015);
  const wall = W.x + 40;
  run.sched.upsert({...here, actorId: 'caixote', movementMode: 'external', position: {x: wall, y: 1000}, radius: 9});
  for (let f = 0; f < 120; f++) run.frame(1 / 60);
  assert.ok(wall - W.x >= 18 * W.reach - 1e-6);
  const stopped = W.x;
  run.sched.remove({...here, actorId: 'caixote'});
  for (let f = 0; f < 180; f++) run.frame(1 / 60);
  assert.ok(W.x > stopped + 20 || W.dir === -1);
});
