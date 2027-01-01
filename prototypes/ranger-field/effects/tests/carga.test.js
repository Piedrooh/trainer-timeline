/* 100 e 500 atores com a FIELD-A de verdade. O tempo impresso é desta máquina e do canvas de mentira: não é fps nem prevê celular. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded} from './apoio.js';
import {openField} from './campo.js';

const F = await openField(), {A, map, atlas} = F, view = {x: 0, y: 0, w: map.width, h: map.height};
const pct = (l, p) => [...l].sort((a, b) => a - b)[Math.floor(l.length * p)].toFixed(2);

for (const total of [100, 500]) test(total + ' atores: ninguém some, cada moita no seu ator, e o custo medido', () => {
  const r = seeded(total), {fx, bridge} = F.open(), crowd = Array.from({length: total}, (_, k) => ({id: 'p' + k, x: 40 + r() * 400, y: 30 + r() * 270, vx: r() * 2 - 1, vy: r() * 2 - 1, profile: ['pessoa', 'pequeno', 'grande'][k % 3]}));
  const upd = [], list = [], plain = []; let bushes = 0, steps = 0, tinted = 0;
  for (let k = 0; k < 120; k++) {
    for (const q of crowd) { q.x += q.vx; q.y += q.vy; if (q.x < 20 || q.x > 460) q.vx *= -1; if (q.y < 24 || q.y > 310) q.vy *= -1; }
    const now = crowd.map((q, n) => F.who(q.id, q.x, q.y, {direction: n % 8, profile: q.profile, shaded: n % 5 === 0, jump: (k + n) % 50 === 0 ? 6 : 0})), state = F.state(now), input = F.input(now, k * 16);
    const t0 = performance.now(), v = fx.update(input), t1 = performance.now(), l = A.buildDrawList({map, atlas, state, view, time: k * 16, extra: bridge.frame(v)}), t2 = performance.now(); A.buildDrawList({map, atlas, state, view, time: k * 16}); const t3 = performance.now();
    if (k > 20) { upd.push(t1 - t0); list.push(t2 - t1); plain.push(t3 - t2); }
    assert.equal(v.actors.size, total); const got = l.filter((i) => i.kind === 'actor'); assert.equal(got.length, total);
    for (const q of now) { const c = v.actors.get(q.id).cover; assert.equal(c?.kind === 'foot-effect', q.material === 'tallGrass' && !q.jump); }
    for (const i of got) { const own = i.blits.filter((b) => b.image && b.image === F.fxImage || b.image && b !== i.blits.find((z) => z.w === i.body.w && z.h === i.body.h)); if (v.actors.get(i.id).cover?.kind === 'foot-effect' && !i.wet) { bushes++; assert.ok(own.length >= 4); } if (v.actors.get(i.id).tint) tinted++; }
    for (let n = 1; n < got.length; n++) assert.ok(got[n - 1].depth <= got[n].depth);
    steps = Math.max(steps, v.steps.length); assert.equal(v.dropped, 0);
  }
  assert.ok(bushes > total && tinted > total && steps > total / 10); assert.equal(fx.size.actors, total); assert.ok(bridge.tints <= 512);
  console.log(`    ${total} atores (ms, mediana / p95): efeitos ${pct(upd, .5)} / ${pct(upd, .95)}; fila com encaixe ${pct(list, .5)} / ${pct(list, .95)}; fila da FIELD-A sozinha ${pct(plain, .5)} / ${pct(plain, .95)}; até ${steps} efeitos de passo vivos`);
  assert.ok(+pct(upd, .5) < 30, 'folga larga, só para pegar conta que explodiu');
});

test('501 não é diferente de 500: não há teto de atores', () => {
  const {fx} = F.open(); for (const n of [500, 501, 1200]) { const now = Array.from({length: n}, (_, k) => F.who('p' + k, 60 + k % 70, 205 + k % 30)); assert.equal(fx.update(F.input(now, 0)).actors.size, n); }
});
