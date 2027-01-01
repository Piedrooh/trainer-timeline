/* Casos pequenos que só apareceram quebrando o código de propósito. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, crowd, drain, frameInput, random, ref, scene, walk} from './helpers.js';

const turnsUntil = (s, id, input = {}, limit = 60) => {
  for (let f = 1; f <= limit; f++) if (drain(s, frameInput(input)).grants.some((g) => g.actorId === id)) return f;
  return Infinity;
};

test('quem está com o anfitrião não conta como visível, e sai sem bagunçar a fila', () => {
  const s = scene();
  crowd(96).forEach((a) => s.upsert({...a, position: {x: 100, y: 100}}));
  for (let i = 0; i < 50; i++) s.upsert(actor('barco' + i, 100, 100, {movementMode: 'boat'}));
  assert.deepEqual([s.stats().visible, s.stats().external], [96, 50]);
  for (let i = 0; i < 40; i++) s.upsert({...crowd(96)[i], position: {x: 100, y: 100}, movementMode: 'jump'});
  assert.deepEqual([s.stats().visible, s.stats().external], [56, 90]);
  for (let i = 0; i < 20; i++) s.remove(ref('m' + i));
  for (let i = 0; i < 50; i++) s.remove(ref('barco' + i));
  for (let i = 20; i < 40; i++) s.upsert({...crowd(96)[i], position: {x: 100, y: 100}});
  assert.deepEqual([s.stats().visible, s.stats().external, s.stats().actors], [76, 0, 76]);
  const seen = new Set();
  for (let f = 0; f < 6; f++) drain(s, frameInput()).grants.forEach((g) => seen.add(g.actorId));
  assert.equal(seen.size, 76);
  for (let i = 40; i < 96; i++) s.remove(ref('m' + i));
  assert.equal(s.stats().visible, 20);
});

test('distante esperando na fila passa na frente quando fica à vista', () => {
  const s = scene({minPerFrame: 1});
  crowd(300).forEach((a, i) => s.upsert({...a, position: {x: 700 + i, y: 300}}));
  s.upsert(actor('b', 1500, 300));
  const far = frameInput({view: {x: 0, y: 0, w: 10, h: 10}, budget: {ops: 0}});
  while (!s.statusOf('b').queued) drain(s, far);
  assert.equal(s.statusOf('b').band, 'far');
  const t = turnsUntil(s, 'b', {view: {x: 1490, y: 250, w: 40, h: 90}, budget: {ops: 0}}, 400);
  const u = scene({minPerFrame: 1});
  crowd(300).forEach((a, i) => u.upsert({...a, position: {x: 700 + i, y: 300}}));
  u.upsert(actor('b', 1500, 300));
  while (!u.statusOf('b').queued) drain(u, far);
  const still = turnsUntil(u, 'b', {view: {x: 0, y: 0, w: 10, h: 10}, budget: {ops: 0}}, 400);
  assert.ok(t < still - 30, t + ' contra ' + still);
});

test('atualizar posição, raio, velocidade ou distância pessoal vale na hora', () => {
  const s = scene({slop: 0});
  s.upsert(actor('a', 100, 100, {radius: 10}));
  assert.equal(s.upsert(actor('a', 400, 100, {radius: 10, target: {x: 300, y: 100}})), 'updated');
  assert.deepEqual([s.densityAt(100, 100, 5), s.densityAt(400, 100, 5)], [0, 1]);
  assert.equal(s.upsert(actor('a', 400, 400, {radius: 10, target: {x: 300, y: 100}})), 'updated');
  assert.deepEqual([s.densityAt(400, 100, 5), s.densityAt(400, 400, 5)], [0, 1]);
  s.upsert(actor('a', 800, 500, {radius: 60, bodyVersion: 1, target: null}));
  assert.deepEqual([s.densityAt(400, 400, 30), s.densityAt(855, 500, 1)], [0, 1]);
  /* A velocidade muda até onde ele olha; a distância pessoal, a partir de quando encosta. */
  s.upsert(actor('b', 200, 200, {radius: 10, speed: 10, space: 1, target: {x: 400, y: 200}}));
  s.upsert(actor('c', 226, 200, {radius: 10, target: null}));
  const see = (more) => {
    s.upsert(actor('b', 200, 200, {radius: 10, speed: 10, space: 1, target: {x: 400, y: 200}, ...more}));
    let status;
    drain(s, frameInput({view: null, dt: 0.1}), (g) => { if (g.actorId === 'b') ({status} = s.ahead(g)); return {...g.position}; });
    return status;
  };
  assert.equal(see({}), 'moving');
  assert.equal(see({speed: 100}), 'blocked');
  assert.equal(see({}), 'moving');
  assert.equal(see({space: 1.5}), 'blocked');
});

test('todo parado que recebe destino começa do zero, e o estado volta a moving', () => {
  const s = scene();
  for (let i = 0; i < 40; i++) s.upsert(actor('m' + i, 100, 100, {target: null}));
  for (let f = 0; f < 37; f++) drain(s, frameInput());
  for (let i = 0; i < 40; i++) s.upsert(actor('m' + i, 100, 100, {target: {x: 101, y: 100}}));
  const first = new Map();
  for (let f = 1; f <= 30; f++) drain(s, frameInput(), walk()).grants.forEach((g) => { if (!first.has(g.actorId)) first.set(g.actorId, [f, g.ticks]); });
  assert.equal(first.size, 40);
  for (const [f, ticks] of first.values()) assert.ok(f <= 4 && ticks === f);
  assert.equal(s.statusOf('m0').status, 'arrived');
  s.upsert(actor('m0', 101, 100, {target: {x: 300, y: 100}}));
  assert.equal(s.statusOf('m0').status, 'moving');
});

test('ponto impossível em touch é recusado; ponto à vista adianta a vez', () => {
  const s = scene();
  for (let i = 0; i < 30; i++) s.upsert(actor('m' + i, 1400, 300));
  for (let f = 0; f < 20; f++) drain(s, frameInput());
  for (const [x, y] of [[NaN, 1], [1, NaN], [Infinity, Infinity]]) assert.equal(s.touch(ref('m0'), x, y), 'invalid');
  assert.equal(s.statusOf('m0').x, 1400);
  for (let i = 0; i < 30; i++) s.touch(ref('m' + i), 100, 100);
  const seen = new Set();
  for (let f = 0; f < 4; f++) drain(s, frameInput()).grants.forEach((g) => seen.add(g.actorId));
  assert.equal(seen.size, 30);
});

test('vista ausente ou estragada vale como tudo à vista', () => {
  for (const view of [undefined, null, {}, {x: 0, y: 0}, {x: NaN, y: 0, w: 1, h: 1}, {x: 0, y: 0, w: -1, h: 5}]) {
    const s = scene();
    for (let i = 0; i < 30; i++) s.upsert(actor('m' + i, 1400, 300));
    for (let f = 0; f < 20; f++) drain(s, frameInput());
    assert.equal(s.stats().visible, 0);
    const seen = new Set();
    for (let f = 0; f < 4; f++) drain(s, frameInput({view})).grants.forEach((g) => seen.add(g.actorId));
    assert.equal(seen.size, 30, JSON.stringify(view));
    assert.equal(s.stats().visible, 30);
  }
});

test('quadro novo sem fechar o anterior recupera a vez aberta; quadro recusado deixa o atual seguir', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.beginFrame(frameInput({dt: 0.1}));
  const g = s.next();
  assert.equal(s.beginFrame(frameInput({dt: 0})).status, 'ok');
  assert.equal(s.commit(g, {x: 1, y: 1}), 'stale');
  assert.equal(s.stats().abandoned, 1);
  assert.ok(turnsUntil(s, 'a') <= 6);
  s.upsert(actor('b', 100, 100));
  s.beginFrame(frameInput({dt: 0.1}));
  assert.equal(s.beginFrame(frameInput({sceneSerial: 2})).status, 'stale');
  assert.ok(s.next());
  assert.equal(s.endFrame().status, 'ok');
  assert.equal(s.next(), null);
  assert.equal(s.endFrame().status, 'idle');
});

test('positionOf também corrige quem está na fila, na hora da vez', () => {
  const at = new Map([['a', {x: 100, y: 100}]]);
  const s = scene({positionOf: (id) => at.get(id)});
  s.upsert(actor('a', 100, 100));
  at.set('a', {x: 300, y: 120});
  const {grants} = drain(s, frameInput({dt: 0.1}));
  assert.deepEqual(grants[0].position, {x: 300, y: 120});
  assert.equal(s.densityAt(300, 120, 1), 1);
});

test('nenhuma vez sai vazia, mesmo mudando de modo enquanto espera', () => {
  const s = scene({minPerFrame: 2});
  const list = crowd(120);
  list.forEach((a) => s.upsert(a));
  const rnd = random(2);
  const version = new Map();
  const last = new Map();
  for (let f = 1; f < 900; f++) {
    for (let k = 0; k < 3; k++) {
      const i = Math.floor(rnd() * 120);
      const v = (version.get(i) ?? 0) + 1;
      version.set(i, v);
      s.upsert({...list[i], intentVersion: v, movementMode: v % 2 ? 'lava' : 'walk'});
    }
    for (const g of drain(s, frameInput({dt: f % 3 ? 1 / 60 : 1 / 240, budget: {ops: 0}})).grants) {
      assert.ok(g.ticks >= 1 && g.steps >= 1 && g.stepDt > 0);
      last.set(g.actorId, f);
    }
  }
  assert.equal(last.size, 120);
});

test('o orçamento conta vezes, micropassos e vizinhos', () => {
  const s = scene({minPerFrame: 1});
  crowd(900).forEach((a) => s.upsert(a));
  for (let f = 0; f < 60; f++) {
    let spent = 0;
    let before = 0;
    drain(s, frameInput({budget: {ops: 100}}), (g) => {
      before = spent;
      spent += 1 + g.steps + s.around(g).length;
      return {...g.position};
    });
    assert.ok(before < 100, String(before));
    if (f > 10) assert.ok(spent >= 100);
  }
  let t = 0;
  const m = scene({now: () => t, minPerFrame: 1});
  crowd(900).forEach((a) => m.upsert(a));
  const got = [];
  for (let f = 0; f < 10; f++) got.push(drain(m, frameInput({dt: 0.1, budget: {ms: 5}}), (g) => { t += 1; return {...g.position}; }).grants.length);
  assert.ok(got.every((v) => v === 5), String(got));
});

test('alvo em cima do próprio ator não quebra a conta', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100, {target: {x: 100, y: 100}}));
  s.upsert(actor('b', 110, 100));
  drain(s, frameInput({dt: 0.1, view: null}), (g) => {
    if (g.actorId === 'a') {
      assert.deepEqual(s.around(g).map((q) => [q.id, q.hit, q.distance]), [['b', null, 10]]);
      assert.equal(s.ahead(g).status, 'moving');
    }
    return {...g.position};
  });
});

test('já colado: chegar mais perto bloqueia na hora, ir embora não', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100, {radius: 10, target: {x: 300, y: 100}}));
  s.upsert(actor('b', 112, 100, {radius: 10, target: {x: 300, y: 100}}));
  s.upsert(actor('c', 300, 100, {radius: 10, target: {x: 100, y: 100}, movementMode: 'sleep'}));
  s.upsert(actor('d', 312, 100, {radius: 10, movementMode: 'boat'}));
  const seen = {};
  drain(s, frameInput({dt: 0.1, view: null}), (g) => {
    seen[g.actorId] = [s.ahead(g), s.around(g)];
    return {...g.position, status: 'blocked'};
  });
  assert.deepEqual(seen.a[0], {status: 'blocked', blockedBy: 'b', hit: 0});
  assert.equal(seen.b[0].status, 'moving');
  assert.equal(seen.a[1][0].hit, 0);
  /* walking: só quem anda por conta própria e não está esperando. */
  const walking = {};
  s.upsert(actor('e', 306, 110, {radius: 10}));
  s.upsert(actor('f', 106, 110, {radius: 10}));
  drain(s, frameInput({dt: 0.1, view: null}), (g) => {
    for (const q of s.around(g)) walking[q.id] ??= q.moving;
    return {...g.position, status: 'blocked'};
  });
  assert.equal(walking.c, false);
  assert.equal(walking.d, false);
  assert.ok(walking.e === true || walking.f === true);
  assert.ok(walking.a === false || walking.b === false);
});

test('empate no contato: o mais perto, depois o nome', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100, {radius: 10, target: {x: 300, y: 100}}));
  for (const [id, x] of [['z', 110], ['y', 105], ['x', 105], ['w', 110]]) s.upsert(actor(id, x, 100, {radius: 10, movementMode: 'boat'}));
  drain(s, frameInput({dt: 0.1, view: null}), (g) => {
    assert.equal(s.ahead(g).blockedBy, 'x');
    assert.deepEqual(s.around(g).map((q) => q.id), ['x', 'y', 'w', 'z']);
    return {...g.position};
  });
});

test('quem já estava na fila e vira companheiro é o próximo', () => {
  const s = scene({minPerFrame: 1});
  crowd(300).forEach((a) => s.upsert({...a, position: {x: 1400, y: 300}}));
  const poor = {budget: {ops: 0}};
  for (let f = 0; f < 60; f++) drain(s, frameInput(poor));
  for (let i = 290; i < 300; i++) {
    const id = 'm' + i;
    while (!s.statusOf(id).queued) drain(s, frameInput(poor));
    assert.equal(drain(s, frameInput({...poor, companionId: id})).grants[0].actorId, id);
  }
});
