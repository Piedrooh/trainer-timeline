import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld, intentDelta, moveCircle} from '../index.js';
import {gapOn, grid, patioSource, pieces, problem, random} from './helpers.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

test('nenhuma distância atravessa uma parede, nem a sem espessura', () => {
  const thick = createWorld({width: 65536, height: 320, shapes: [{id: 'muro', points: [{x: 1000, y: 0}, {x: 1000.02, y: 0}, {x: 1000.02, y: 320}, {x: 1000, y: 320}]}]});
  const thin = createWorld({width: 65536, height: 320, shapes: [{id: 'fio', segment: [{x: 1000, y: 0}, {x: 1000, y: 320}]}]});
  for (const w of [thick, thin]) {
    for (const far of [1, 16, 300, 5000, 64000, 1048576]) {
      for (const tilt of [0, 0.01, -0.3, 1]) {
        for (const x of [20, 700, 992.9]) {
          const r = moveCircle(w, {radius: 7}, {x, y: 160}, {x: far, y: far * tilt});
          assert.ok(r.x <= 993, [far, tilt, x, r.x].join());
        }
      }
    }
    near(moveCircle(w, {radius: 7}, {x: 60000, y: 160}, {x: -1048576, y: 0}).x, w === thin ? 1007 : 1007.02, 0.001);
  }
});

test('destino distante na diagonal para no mesmo lugar que passos curtos, em linha reta contra a parede', () => {
  const source = grid([...Array.from({length: 19}, () => '.'.repeat(39) + '#'), '.'.repeat(39) + '#']);
  const w = createWorld(source);
  for (const angle of [[1, 0], [1, 0.3], [1, -0.2]]) {
    const total = 1200;
    const whole = moveCircle(w, {radius: 7}, {x: 30, y: 160}, intentDelta(...angle, total));
    let p = {x: 30, y: 160};
    for (let i = 0; i < 1200; i++) p = moveCircle(w, {radius: 7}, p, intentDelta(...angle, total / 1200));
    near(p.x, whole.x, 1e-5);
    near(p.y, whole.y, 1e-5);
  }
});

test('12 mil movimentos sorteados, de 0,01 a 5000 px: o caminho inteiro fica fora das paredes', () => {
  const source = patioSource();
  const w = createWorld(source);
  const list = pieces(source);
  const rnd = random(2027);
  const seen = {free: 0, slid: 0, blocked: 0};
  let most = 0;
  for (let n = 0; n < 12000; n++) {
    const body = {radius: [1, 3, 5, 7, 10, 14][n % 6], mask: [1, 3, 7, 0xffffffff][n % 4], level: [0, 1, null][n % 3]};
    const from = {x: rnd() * 384, y: rnd() * 256};
    if (gapOn(list, from, from, body) < body.radius) continue;
    const a = n % 5 === 0 ? Math.floor(rnd() * 8) * Math.PI / 4 : rnd() * 2 * Math.PI;
    const far = 10 ** (rnd() * 5.7 - 2);
    const delta = {x: Math.cos(a) * far, y: Math.sin(a) * far};
    const r = moveCircle(w, body, from, delta);
    assert.equal(problem(list, body, from, delta, r), null, JSON.stringify({n, body, from, delta, r}));
    assert.equal(r.overlap, 0);
    assert.equal(r.truncated, false);
    near(r.moved.x + r.remaining.x, delta.x, 1e-9);
    near(r.moved.y + r.remaining.y, delta.y, 1e-9);
    /* Nunca anda contra o que foi pedido. */
    assert.ok(r.moved.x * delta.x + r.moved.y * delta.y >= -1e-9);
    seen[r.status]++;
    most = Math.max(most, r.contacts.length);
  }
  assert.ok(seen.free > 1000 && seen.slid > 1000, JSON.stringify(seen));
  assert.ok(most >= 3, String(most));
});

test('curva com muitos lados: um deslocamento enorme desliza, para com segurança e avisa se cortou a conta', () => {
  /* Bacia redonda: tenta dar a volta por dentro. Com 48 lados cabe em 16 contatos; com 96, não. */
  for (const n of [48, 96]) {
    const at = (i) => ({x: 320 + 200 * Math.cos(i * 2 * Math.PI / n), y: 320 + 200 * Math.sin(i * 2 * Math.PI / n)});
    const source = {width: 640, height: 640, shapes: Array.from({length: n}, (_, i) => ({id: 'lado-' + i, segment: [at(i), at(i + 1)]}))};
    const w = createWorld(source);
    const list = pieces(source);
    let cut = 0;
    for (let k = 0; k < 360; k++) {
      const a = k * Math.PI / 180;
      for (const far of [500, 1e5]) {
        const from = {x: 320 + 190 * Math.cos(a), y: 320 + 190 * Math.sin(a)};
        const delta = {x: -Math.sin(a) * far, y: Math.cos(a) * far};
        const r = moveCircle(w, {radius: 7}, from, delta);
        assert.equal(problem(list, {radius: 7}, from, delta, r), null);
        assert.ok(r.contacts.length <= 16);
        if (r.truncated) cut++;
      }
    }
    assert.equal(cut > 0, n === 96, n + ' lados: ' + cut);
  }
});
