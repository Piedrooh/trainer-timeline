import test from 'node:test';
import assert from 'node:assert/strict';
import {SCOPE, actor, crowd, drain, frameInput, random, ref, scene, walk} from './helpers.js';
import {createMicroScheduler} from '../index.js';

/* Uma sessão cheia de acontecimentos, toda anotada. */
function session(s, place) {
  const out = [];
  const put = (a) => s.upsert({...a, ...place});
  crowd(300).forEach(put);
  put(actor('lancha', 400, 300, {movementMode: 'boat'}));
  for (let f = 0; f < 240; f++) {
    if (f === 50) s.hold(ref('m9'), 1);
    if (f === 90) put(actor('m10', 50, 50, {intentVersion: 1, target: null}));
    const view = {x: f * 4, y: 0, w: 320, h: 400};
    const {head, grants, tail} = drain(s, {...frameInput({...place, view, clock: f * 17 + 1, dt: 0.013, companionId: 'm7', budget: {ops: 150}})}, (g) => (g.target ? walk()(g) : {...g.position}));
    out.push(JSON.stringify([head, tail, grants.map((g) => ({...g, scope: 0, sceneSerial: 0}))]));
  }
  out.push(JSON.stringify(s.stats()));
  return out;
}

for (const [name, to] of [['outro habitat', {scope: SCOPE, sceneSerial: 2}], ['outra conta', {scope: 'outra', sceneSerial: 0}]]) {
  test(name + ': a fila recomeça do zero, igual a uma recém-criada', () => {
    const at = {...to, width: 1536, height: 560};
    const fresh = createMicroScheduler();
    fresh.enter(at);
    const used = scene();
    session(used, {scope: SCOPE, sceneSerial: 1});
    used.beginFrame(frameInput({dt: 0.1, clock: 1e9, companionId: 'm3'}));
    used.next();
    used.enter(at);
    assert.deepEqual(used.stats(), fresh.stats());
    assert.deepEqual(session(used, to), session(fresh, to));
  });
}

test('reabrir o mesmo habitat com o mesmo número também recomeça', () => {
  const s = scene();
  s.upsert(actor('a', 1, 1));
  assert.equal(s.enter({scope: SCOPE, sceneSerial: 1, width: 65536, height: 65536}).status, 'ok');
  assert.equal(s.stats().actors, 0);
});

test('faixas e contagem de visíveis batem com a conta feita à mão, com todos andando e a vista correndo', () => {
  const s = scene();
  crowd(501).forEach((a) => s.upsert(a));
  const rnd = random(8);
  const c = (v, max) => Math.min(max, Math.max(0, Math.floor(v / 64)));
  for (let f = 0; f < 400; f++) {
    const v = {x: 300 + Math.sin(f / 40) * 280, y: 200 + Math.cos(f / 25) * 190, w: 200, h: 90};
    const {grants} = drain(s, frameInput({view: v}), (g) => ({x: g.position.x + (rnd() - 0.5) * 30, y: g.position.y + (rnd() - 0.5) * 30}));
    const x0 = c(v.x - 80, 23), x1 = c(v.x + v.w + 80, 23), y0 = c(v.y - 80, 8), y1 = c(v.y + v.h + 120, 8);
    const band = (x, y) => {
      const i = c(x, 23), j = c(y, 8);
      if (i >= x0 && i <= x1 && j >= y0 && j <= y1) return 0;
      return i >= x0 - 2 && i <= x1 + 2 && j >= y0 - 2 && j <= y1 + 2 ? 1 : 2;
    };
    const names = ['visible', 'near', 'far'];
    for (const g of grants) assert.equal(g.band, names[band(g.position.x, g.position.y)]);
    let counted = 0;
    for (let i = 0; i < 501; i++) {
      const p = s.statusOf('m' + i);
      if (p.band === 'visible') counted++;
      /* Quem subiu de faixa já sabe; quem desceu pode só saber na próxima vez. */
      assert.ok(names.indexOf(p.band) <= band(p.x, p.y), p.band);
    }
    assert.equal(s.stats().visible, counted);
  }
});

test('o ritmo dos visíveis muda nos limiares do laço de hoje', () => {
  for (const [n, period] of [[1, 2], [96, 2], [97, 3], [200, 3], [201, 4], [900, 4]]) {
    const s = scene();
    for (let i = 0; i < n; i++) s.upsert(actor('m' + i, 100, 100));
    for (let f = 0; f < 20; f++) drain(s, frameInput());
    const turns = new Map();
    for (let f = 0; f < 12; f++) drain(s, frameInput()).grants.forEach((g) => turns.set(g.actorId, (turns.get(g.actorId) ?? 0) + 1));
    assert.ok([...turns.values()].every((v) => v === 12 / period), n + ' visíveis');
    assert.equal(turns.size, n);
  }
});

test('trocar de companheiro devolve o antigo à faixa dele', () => {
  const s = scene();
  s.upsert(actor('a', 1400, 300));
  s.upsert(actor('b', 1400, 100, {target: null}));
  const band = () => [s.statusOf('a').band, s.statusOf('b').band];
  for (let f = 0; f < 20; f++) drain(s, frameInput());
  assert.deepEqual(band(), ['far', 'rest']);
  drain(s, frameInput({companionId: 'a'}));
  assert.deepEqual(band(), ['companion', 'rest']);
  for (let f = 0; f < 20; f++) drain(s, frameInput({companionId: 'b'}));
  assert.deepEqual(band(), ['far', 'companion']);
  for (let f = 0; f < 20; f++) drain(s, frameInput({companionId: 'ninguem'}));
  assert.deepEqual(band(), ['far', 'rest']);
});

test('os números do quadro e do total batem com o que foi entregue', () => {
  const s = scene();
  crowd(501).forEach((a) => s.upsert(a));
  let served = 0;
  let late = 0;
  let wait = 0;
  for (let f = 0; f < 200; f++) {
    let near = 0;
    const {head, grants, tail} = drain(s, frameInput({budget: {ops: 40}}), (g) => { near += s.around(g).length; return {...g.position}; });
    assert.equal(tail.candidates, near);
    assert.equal(tail.served, grants.length);
    assert.equal(tail.pending, head.due - grants.length);
    assert.ok(tail.scanned >= tail.candidates);
    served += grants.length;
    grants.forEach((g) => { if (g.waited > 0) late++; wait = Math.max(wait, g.waited); });
  }
  const t = s.stats();
  assert.deepEqual([t.served, t.late, t.maxWait, t.frames, t.tick], [served, late, wait, 200, 200]);
});
