import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, crowd, drain, frameInput, ref, scene, walk} from './helpers.js';

function until(s, id, limit = 2000) {
  for (let f = 1; f <= limit; f++) {
    const g = drain(s, frameInput(), walk()).grants.find((q) => q.actorId === id);
    if (g) return {frames: f, grant: g};
  }
  return null;
}

test('espera: some da fila pelo tempo pedido, e a espera não vira passo', () => {
  for (const seconds of [0.35, 1, 5, 20]) {
    const s = scene();
    s.upsert(actor('a', 100, 100));
    until(s, 'a');
    assert.equal(s.hold(ref('a'), seconds), 'updated');
    assert.equal(s.statusOf('a').waitTicks, Math.ceil(seconds * 60 - 1e-6));
    const back = until(s, 'a');
    assert.equal(back.frames, Math.ceil(seconds * 60 - 1e-6) + 1);
    assert.equal(back.grant.ticks, 1);
  }
});

test('espera pedida durante a própria vez vale depois da entrega', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.beginFrame(frameInput({dt: 0.1}));
  const g = s.next();
  s.hold(ref('a'), 1);
  assert.equal(s.commit(g, {x: 101, y: 100, status: 'blocked'}), 'blocked');
  s.endFrame();
  assert.equal(until(s, 'a').frames, 61);
});

test('destino, intenção, corpo ou modo novo acordam na hora; posição empurrada não', () => {
  for (const more of [{target: {x: 9, y: 9}}, {intentVersion: 1}, {bodyVersion: 1}, {movementMode: 'swim'}]) {
    const s = scene();
    s.upsert(actor('a', 100, 100));
    s.hold(ref('a'), 60);
    for (let f = 0; f < 200; f++) assert.equal(drain(s, frameInput()).grants.length, 0);
    s.upsert(actor('a', 100, 100, more));
    const back = until(s, 'a');
    assert.ok(back.frames <= 4, JSON.stringify(more));
    assert.equal(back.grant.ticks, back.frames);
  }
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.hold(ref('a'), 2);
  s.touch(ref('a'), 140, 100);
  drain(s, frameInput({view: {x: 900, y: 0, w: 10, h: 10}}));
  drain(s, frameInput());
  assert.equal(until(s, 'a').frames, 119);
});

test('espera não atrasa os outros nem custa atendimento', () => {
  const s = scene();
  crowd(900).forEach((a) => s.upsert(a));
  for (let i = 0; i < 890; i++) s.hold(ref('m' + i), 30);
  const seen = new Map();
  for (let f = 0; f < 600; f++) drain(s, frameInput()).grants.forEach((g) => seen.set(g.actorId, (seen.get(g.actorId) ?? 0) + 1));
  assert.equal(seen.size, 10);
  assert.ok([...seen.values()].every((v) => v >= 37));
});

test('espera impossível é recusada sem mexer em nada', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.upsert(actor('fora', 300, 100, {movementMode: 'boat'}));
  for (const v of [-1, NaN, Infinity, undefined, 4000]) assert.equal(s.hold(ref('a'), v), 'invalid');
  assert.equal(s.hold(ref('ninguem'), 1), 'stale');
  assert.equal(s.hold(ref('fora'), 1), 'same');
  assert.ok(until(s, 'a').frames <= 4);
});

test('espera de zero segundos devolve à fila', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.hold(ref('a'), 30);
  s.hold(ref('a'), 0);
  assert.ok(until(s, 'a').frames <= 6);
});

test('sair enquanto espera, ou passar a parado, não quebra a fila', () => {
  const s = scene();
  crowd(501).forEach((a) => s.upsert(a));
  for (let i = 0; i < 501; i++) s.hold(ref('m' + i), 0.5 + i % 7);
  for (let f = 0; f < 900; f++) {
    if (f < 200) s.remove(ref('m' + f));
    if (f >= 200 && f < 260) s.upsert({...crowd(501)[f], target: null, intentVersion: 1});
    drain(s, frameInput(), (g) => (g.target ? walk()(g) : {...g.position}));
  }
  assert.equal(s.stats().actors, 301);
  assert.equal(s.stats().pending, 0);
});
