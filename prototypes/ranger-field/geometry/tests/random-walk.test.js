import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld, intentDelta, moveCircle} from '../index.js';
import {gapOn, patioSource, pieces, problem, random} from './helpers.js';

test('48 passeios de 1500 passos: nunca entra em parede, nunca salta, nunca fica preso', () => {
  const source = patioSource();
  const w = createWorld(source);
  const list = pieces(source);
  for (let seed = 1; seed <= 48; seed++) {
    const rnd = random(seed);
    const body = {radius: [3, 5, 7, 7.9][seed % 4], mask: [1, 7][seed % 2], level: seed % 3 === 0 ? 1 : 0};
    let p;
    do p = {x: rnd() * 384, y: rnd() * 256}; while (gapOn(list, p, p, body) < body.radius);
    const speed = [0.6, 1.8, 7, 60][seed % 4 ^ (seed >> 2) % 4];
    let dir = intentDelta(1, 0, speed);
    for (let i = 0; i < 1500; i++) {
      if (rnd() < 0.05) {
        const a = Math.floor(rnd() * 8) * Math.PI / 4;
        dir = intentDelta(Math.cos(a), Math.sin(a), speed);
      }
      const r = moveCircle(w, body, p, dir);
      assert.equal(problem(list, body, p, dir, r), null, 'semente ' + seed + ' passo ' + i);
      assert.equal(r.overlap, 0);
      p = {x: r.x, y: r.y};
      if (i % 100 === 0) {
        /* Em todo lugar aonde se chega andando há pelo menos uma direção de saída. */
        const ways = Array.from({length: 8}, (_, k) => moveCircle(w, body, p, {x: Math.cos(k * Math.PI / 4), y: Math.sin(k * Math.PI / 4)}));
        assert.ok(ways.some((q) => q.status === 'free'));
      }
    }
  }
});
