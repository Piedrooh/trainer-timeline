import test from 'node:test';
import assert from 'node:assert/strict';
import {SCOPE, actor, crowd, deepFreeze, drain, frameInput, ref, scene, walk} from './helpers.js';
import {createMicroScheduler, SchedulerError} from '../index.js';

/* Abre uma concessão para 'a', faz a mudança e confere que o resultado antigo é recusado sem mexer em nada. */
function changeDuring(change, {after} = {}) {
  const s = scene();
  s.upsert(actor('a', 100, 100, {intentVersion: 5, bodyVersion: 5}));
  s.beginFrame(frameInput({dt: 0.1}));
  const g = s.next();
  assert.equal(g.actorId, 'a');
  change(s);
  const before = s.statusOf('a');
  assert.equal(s.commit(g, {x: 999, y: 999}), 'stale');
  assert.deepEqual(s.statusOf('a'), before);
  s.endFrame();
  if (after) after(s);
}
const base = {intentVersion: 5, bodyVersion: 5};
const again = (test) => (s) => {
  for (let f = 0; f < 6; f++) {
    const g = drain(s, frameInput(), walk()).grants[0];
    if (g) return test(g);
  }
  assert.fail('não voltou para a fila');
};

test('intenção nova cancela o passo antigo', () => changeDuring(
  (s) => assert.equal(s.upsert(actor('a', 100, 100, {...base, intentVersion: 6})), 'updated'),
  {after: again((g) => assert.equal(g.intentVersion, 6))}));

test('alvo novo cancela o passo antigo, mesmo com a mesma intenção', () => changeDuring(
  (s) => s.upsert(actor('a', 100, 100, {...base, target: {x: 50, y: 50}})),
  {after: again((g) => assert.deepEqual(g.target, {x: 50, y: 50}))}));

test('evolução cancela o passo antigo e já vale com o corpo novo', () => changeDuring(
  (s) => s.upsert(actor('a', 100, 100, {...base, bodyVersion: 6, radius: 25})),
  {after: (s) => {
    assert.equal(s.densityAt(130, 100, 6), 1);
    again((g) => assert.equal(g.bodyVersion, 6))(s);
  }}));

test('modo novo cancela o passo antigo', () => changeDuring(
  (s) => s.upsert(actor('a', 100, 100, {...base, movementMode: 'lava'})),
  {after: again((g) => assert.equal(g.movementMode, 'lava'))}));

test('posição mudada por fora cancela o passo antigo', () => changeDuring(
  (s) => assert.equal(s.touch(ref('a'), 300, 300), 'updated'),
  {after: again((g) => assert.ok(g.position.y === 300))}));

test('passar para as mãos do anfitrião tira da fila e continua ocupando lugar', () => changeDuring(
  (s) => s.upsert(actor('a', 100, 100, {...base, movementMode: 'boat'})),
  {after: (s) => {
    for (let f = 0; f < 60; f++) assert.equal(drain(s, frameInput()).grants.length, 0);
    assert.equal(s.densityAt(100, 100, 1), 1);
    s.upsert(actor('a', 100, 100, base));
    again((g) => assert.ok(g.ticks <= 4))(s);
  }}));

test('sair e voltar com o mesmo nome não revive o passo antigo', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.beginFrame(frameInput({dt: 0.1}));
  const g = s.next();
  s.remove(ref('a'));
  s.upsert(actor('a', 100, 100));
  assert.equal(s.commit(g, {x: 1, y: 1}), 'stale');
  assert.equal(s.statusOf('a').x, 100);
});

for (const [name, to] of [['outro habitat', {scope: SCOPE, sceneSerial: 2}], ['outra conta', {scope: 'outra-conta', sceneSerial: 2}]]) {
  test(name + ': nada da fila antiga sobrevive, mesmo com os mesmos nomes', () => {
    const s = scene();
    crowd(501).forEach((a) => s.upsert(a));
    s.beginFrame(frameInput({dt: 0.1}));
    const g = s.next();
    assert.deepEqual(s.enter({...to, width: 704, height: 416}), {status: 'ok'});
    assert.equal(s.next(), null);
    assert.equal(s.commit(g, {x: 1, y: 1}), 'stale');
    assert.equal(s.endFrame().status, 'idle');
    assert.equal(s.stats().actors, 0);
    /* Quem ainda fala do lugar antigo é recusado. */
    assert.equal(s.upsert(actor('m1', 100, 100)), 'stale');
    assert.equal(s.sync({scope: SCOPE, sceneSerial: 1, actors: crowd(3)}).status, 'stale');
    assert.equal(s.beginFrame(frameInput()).status, 'stale');
    assert.equal(s.next(), null);
    assert.equal(s.upsert({...actor('m1', 100, 100), ...to}), 'added');
    assert.equal(s.beginFrame(frameInput({...to, dt: 0.1})).status, 'ok');
    assert.equal(s.next().actorId, 'm1');
  });
}

test('abertura atrasada de um habitat já trocado é recusada', () => {
  const s = scene({}, {sceneSerial: 7});
  assert.deepEqual(s.enter({scope: SCOPE, sceneSerial: 6, width: 704, height: 416}), {status: 'stale'});
  assert.equal(s.upsert({...actor('a', 1, 1), sceneSerial: 7}), 'added');
});

test('versão mais velha é recusada e não muda nada', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100, base));
  assert.equal(s.upsert(actor('a', 1, 1, {...base, intentVersion: 4})), 'stale');
  assert.equal(s.upsert(actor('a', 1, 1, {...base, bodyVersion: 4, intentVersion: 9})), 'stale');
  assert.equal(s.statusOf('a').x, 100);
  assert.equal(s.upsert(actor('a', 100, 100, base)), 'same');
});

test('só vale uma entrega por concessão, e quem não entrega volta para a fila', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.upsert(actor('b', 300, 100));
  s.beginFrame(frameInput({dt: 0.1}));
  const g = s.next();
  const h = s.next();
  assert.notEqual(g.actorId, h.actorId);
  assert.equal(s.commit(g, {x: 1, y: 1}), 'stale');
  assert.equal(s.commit(h, {x: 302, y: 100}), 'moving');
  assert.equal(s.commit(h, {x: 1, y: 1}), 'stale');
  s.endFrame();
  assert.equal(s.stats().abandoned, 1);
  const seen = new Set();
  for (let f = 0; f < 6; f++) drain(s, frameInput()).grants.forEach((q) => seen.add(q.actorId));
  assert.equal(seen.size, 2);
});

test('entrega estragada não muda a posição nem prende o ator', () => {
  for (const bad of [null, undefined, {}, {x: NaN, y: 1}, {x: 1, y: Infinity}, {x: 1, y: 1, status: 'voou'}]) {
    const s = scene();
    s.upsert(actor('a', 100, 100));
    s.beginFrame(frameInput({dt: 0.1}));
    assert.equal(s.commit(s.next(), bad), 'invalid');
    s.endFrame();
    assert.equal(s.statusOf('a').x, 100);
    assert.equal(drain(s, frameInput({dt: 0.1})).grants.length, 1);
  }
});

test('lista inteira: inclui, atualiza, repete e tira', () => {
  const s = scene();
  const here = {scope: SCOPE, sceneSerial: 1};
  const list = crowd(900);
  assert.equal(s.sync({...here, actors: list}).added, 900);
  assert.equal(s.sync({...here, actors: list}).same, 900);
  const c = s.sync({...here, actors: list.slice(0, 501)});
  assert.deepEqual([c.same, c.removed], [501, 399]);
  assert.equal(s.stats().actors, 501);
  assert.equal(s.sync({...here}).status, 'invalid');
  assert.equal(s.sync(null).status, 'invalid');
});

test('entradas congeladas bastam: nada do que entra é escrito', () => {
  const s = scene();
  const list = deepFreeze(crowd(100));
  s.sync(deepFreeze({scope: SCOPE, sceneSerial: 1, actors: list}));
  for (let f = 0; f < 30; f++) drain(s, deepFreeze(frameInput({companionId: 'm1', budget: {ops: 50}})), (g) => deepFreeze(walk()(deepFreeze(g))));
  assert.equal(s.stats().actors, 100);
});

test('entrada ruim não lança e não conta tempo', () => {
  const s = scene();
  const bad = [null, undefined, 3, 'x', {}];
  for (const v of bad) {
    assert.equal(s.upsert(v), v !== null && typeof v === 'object' ? 'stale' : 'invalid');
    assert.equal(s.beginFrame(v).status, 'stale');
    assert.equal(s.commit(v, v), 'stale');
    assert.equal(s.remove(v), 'stale');
    assert.equal(s.touch(v, 1, 1), 'stale');
    assert.equal(s.hold(v, 1), 'stale');
    assert.equal(s.leave(v).status, 'stale');
  }
  for (const more of [{actorId: ''}, {actorId: 7}, {position: null}, {position: {x: NaN, y: 1}}, {radius: 0}, {radius: Infinity},
    {target: {x: 1}}, {intentVersion: -1}, {bodyVersion: 1.5}, {movementMode: 3}, {speed: 0}, {space: 0.5}]) {
    assert.equal(s.upsert(actor('a', 1, 1, more)), 'invalid', JSON.stringify(more));
  }
  for (const dt of [NaN, -1, undefined, '1', Infinity]) assert.equal(s.beginFrame(frameInput({dt})).status, 'invalid');
  assert.equal(s.beginFrame(frameInput({clock: NaN})).status, 'invalid');
  assert.equal(s.next(), null);
  assert.deepEqual([s.stats().actors, s.stats().tick], [0, 0]);
  s.upsert(actor('constructor', 1, 1));
  s.upsert(actor('__proto__', 1, 1));
  assert.equal(s.stats().actors, 2);
});

test('configuração ou habitat impossível é erro de montagem', () => {
  for (const o of [{foo: 1}, {cell: 0}, {tick: 1}, {periods: {far: 99}}, {periods: {longe: 2}}, {minPerFrame: 0}, {now: 3}, {visiblePeriods: []},
    {visiblePeriods: [{upTo: 10, period: 2}]}, {visiblePeriods: [{upTo: 10, period: 2}, {upTo: 5, period: 2}]}, {restModes: [1]}, {walkModes: 'walk'}]) {
    assert.throws(() => createMicroScheduler(o), SchedulerError, JSON.stringify(o));
  }
  const s = createMicroScheduler();
  for (const p of [null, {}, {scope: '', sceneSerial: 1, width: 1, height: 1}, {scope: 'a', sceneSerial: -1, width: 1, height: 1},
    {scope: 'a', sceneSerial: 1, width: 0, height: 1}, {scope: 'a', sceneSerial: 1, width: 1, height: 0}, {scope: 'a', sceneSerial: 1, width: 1, height: NaN}]) {
    assert.throws(() => s.enter(p), SchedulerError);
  }
  assert.equal(s.upsert(actor('a', 1, 1)), 'stale');
  s.enter({scope: SCOPE, sceneSerial: 1, width: 704, height: 416});
  s.upsert(actor('a', 1, 1));
  assert.equal(s.leave({scope: SCOPE, sceneSerial: 2}).status, 'stale');
  assert.equal(s.stats().actors, 1);
  assert.equal(s.leave({scope: SCOPE, sceneSerial: 1}).status, 'ok');
  assert.equal(s.beginFrame(frameInput()).status, 'stale');
  assert.equal(s.densityAt(1, 1, 50), 0);
});

test('aviso atrasado de outra conta ou de outro habitat não toca em quem está vivo, mesmo com o mesmo nome', () => {
  const now = {scope: 'conta-nova', sceneSerial: 4};
  const s = scene({}, now);
  crowd(50).forEach((a) => s.upsert({...a, ...now}));
  for (const old of [{scope: SCOPE, sceneSerial: 4}, {scope: 'conta-nova', sceneSerial: 3}, {scope: SCOPE, sceneSerial: 9}, {}]) {
    s.beginFrame({...frameInput(now), dt: 0.1});
    const g = s.next();
    const before = JSON.stringify([s.stats(), s.statusOf(g.actorId)]);
    const id = g.actorId;
    assert.equal(s.remove({...old, actorId: id}), 'stale');
    assert.equal(s.touch({...old, actorId: id}, 1, 1), 'stale');
    assert.equal(s.hold({...old, actorId: id}, 60), 'stale');
    assert.equal(s.upsert({...actor(id, 1, 1, {intentVersion: 99}), scope: undefined, sceneSerial: undefined, ...old}), 'stale');
    assert.equal(s.sync({...old, actors: []}).status, 'stale');
    assert.equal(s.leave(old).status, 'stale');
    assert.equal(JSON.stringify([s.stats(), s.statusOf(id)]), before);
    /* A vez que estava aberta continua valendo. */
    assert.equal(s.commit(g, {...g.position}), 'moving');
    s.endFrame();
  }
  assert.equal(s.stats().actors, 50);
});
