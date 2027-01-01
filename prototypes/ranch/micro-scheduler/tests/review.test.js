/* Contraprovas da revisão do Dot (R1). No commit 497b05b falhavam nove das onze; lista vazia e hold já passavam,
   e estão aqui para fixar o combinado. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {SCOPE, actor, crowd, drain, frameInput, ref, scene} from './helpers.js';

const here = {scope: SCOPE, sceneSerial: 1};
const state = (s, n) => JSON.stringify([s.stats(), Array.from({length: n}, (_, i) => s.statusOf('m' + i))]);

/* ---------- 1. nada muda antes de conferir ---------- */

test('quadro recusado não derruba o quadro nem a vez que estão valendo', () => {
  for (const bad of [{scope: 'conta-velha'}, {sceneSerial: 0}, {dt: NaN}, {dt: -1}, {clock: NaN}, {clock: 'x'}, null]) {
    const s = scene();
    crowd(20).forEach((a) => s.upsert(a));
    assert.equal(s.beginFrame(frameInput({dt: 0.1, view: null, clock: 100})).status, 'ok');
    const g = s.next();
    const input = bad && frameInput({dt: 0.1, clock: 200, companionId: 'm5', view: {x: 1, y: 1, w: 1, h: 1}, ...bad});
    assert.notEqual(s.beginFrame(input).status, 'ok');
    assert.equal(s.commit(g, {...g.position}), 'moving', JSON.stringify(bad));
    let more = 0;
    for (let h = s.next(); h; h = s.next()) { more++; assert.notEqual(h.band, 'companion'); s.commit(h, {...h.position}); }
    assert.equal(more, 19);
    assert.equal(s.endFrame().served, 20);
    assert.equal(s.stats().tick, 6);
    assert.equal(s.stats().abandoned, 0);
  }
});

test('lista com qualquer defeito é recusada inteira: ninguém entra, muda ou sai', () => {
  const list = crowd(40).map((a) => ({...a, intentVersion: 3, bodyVersion: 2}));
  const moved = list.map((a) => ({...a, position: {x: 5, y: 5}}));
  const swap = (i, more) => moved.map((a, k) => (k === i ? {...a, ...more} : a));
  const hole = moved.slice();
  delete hole[7];
  const trap = swap(9, {});
  Object.defineProperty(trap[9], 'radius', {get() { throw new Error('armadilha'); }});
  const cases = {
    'ator de outra conta': [swap(0, {scope: 'B'}), 'stale'],
    'ator de outro habitat': [swap(39, {sceneSerial: 0}), 'stale'],
    'só atores de outra conta': [moved.map((a) => ({...a, scope: 'B'})), 'stale'],
    'intenção velha': [swap(20, {intentVersion: 2}), 'stale'],
    'corpo velho': [swap(20, {bodyVersion: 1}), 'stale'],
    'repetido': [[...moved, moved[3]], 'invalid'],
    'raio impossível': [swap(5, {radius: -1}), 'invalid'],
    'sem nome': [swap(5, {actorId: ''}), 'invalid'],
    'nulo': [[...moved.slice(0, 30), null], 'invalid'],
    'buraco': [hole, 'invalid'],
    'leitura que lança': [trap, 'invalid']
  };
  for (const [name, [actors, status]] of Object.entries(cases)) {
    const s = scene();
    s.sync({...here, actors: list});
    s.beginFrame(frameInput({dt: 0.1, view: null}));
    const g = s.next();
    const before = state(s, 41);
    const r = s.sync({...here, actors});
    assert.equal(r.status, status, name);
    assert.deepEqual([r.added, r.updated, r.same, r.removed], [0, 0, 0, 0], name);
    assert.equal(state(s, 41), before, name);
    assert.equal(s.commit(g, {...g.position}), 'moving', name);
  }
  const s = scene();
  s.sync({...here, actors: list});
  assert.deepEqual(s.sync({...here, actors: moved.slice(0, 30)}), {status: 'ok', added: 0, updated: 30, same: 0, removed: 10});
});

test('lista vazia válida esvazia; é uma ordem, não um defeito', () => {
  const s = scene();
  s.sync({...here, actors: crowd(5)});
  assert.equal(s.sync({...here, actors: []}).removed, 5);
});

/* ---------- 2. relógio ---------- */

test('o relógio só vale quando passa do maior já visto', () => {
  const s = scene();
  const ticks = (clock, more) => { drain(s, frameInput({dt: 0.1, clock, ...more})); return s.stats().tick; };
  assert.deepEqual([100, 90, 100, 99.9, 100].map((c) => ticks(c)), [6, 6, 6, 6, 6]);
  assert.equal(ticks(100.1), 12);
  /* Pausado também conta como visto, e pausa nenhuma vira tempo. */
  assert.equal(ticks(5000, {paused: true}), 12);
  assert.equal(ticks(4000), 12);
  assert.equal(ticks(5000), 12);
  assert.equal(ticks(9000), 18);
  /* Recusado não conta como visto. */
  assert.equal(s.beginFrame(frameInput({dt: NaN, clock: 1e9})).status, 'invalid');
  assert.equal(s.beginFrame({...frameInput({dt: 0.1, clock: 1e9}), scope: 'B'}).status, 'stale');
  assert.equal(ticks(9100), 24);
  /* Habitat novo, relógio novo. */
  s.enter({scope: SCOPE, sceneSerial: 2, width: 704, height: 416});
  s.beginFrame(frameInput({sceneSerial: 2, dt: 0.1, clock: 50}));
  assert.equal(s.stats().tick, 6);
});

/* ---------- 3. a vez não pode ser alterada, e mensagem velha não vale ---------- */

test('a vez é imutável até o fundo, e uma cópia dela não entrega nada', () => {
  const s = scene();
  s.upsert(actor('a', 100, 300, {radius: 10, speed: 24}));
  s.upsert(actor('longe', 200, 300, {radius: 10, movementMode: 'external'}));
  s.beginFrame(frameInput({dt: 0.1, view: null}));
  const g = s.next();
  for (const o of [g, g.position, g.target]) assert.ok(Object.isFrozen(o));
  for (const change of [() => { g.dt = 10; }, () => { g.actorId = 'longe'; }, () => { g.position.x = 190; }, () => { g.target.x = 0; }, () => { g.extra = 1; }]) {
    assert.throws(change, TypeError);
  }
  assert.equal(s.ahead(g).status, 'moving');
  assert.equal(s.commit({...g, actorId: 'longe'}, {x: 1, y: 1}), 'stale');
  assert.equal(s.ahead({...g}).status, 'stale');
  assert.equal(s.commit(g, {x: 102, y: 300}), 'moving');
  assert.deepEqual([s.statusOf('a').x, s.statusOf('longe').x], [102, 200]);
});

test('mudar velocidade ou distância pessoal cancela a vez aberta', () => {
  for (const more of [{speed: 90}, {space: 2}]) {
    const s = scene();
    const a = actor('a', 100, 100);
    s.upsert(a);
    assert.equal(s.upsert(a), 'same');
    s.beginFrame(frameInput({dt: 0.1}));
    const g = s.next();
    assert.equal(s.upsert({...a, ...more}), 'updated');
    assert.equal(s.commit(g, {x: 101, y: 100}), 'stale');
    assert.equal(s.statusOf('a').x, 100);
    s.endFrame();
    assert.equal(drain(s, frameInput({dt: 0.1})).grants.length, 1);
  }
});

test('touch, hold e remove com versão velha, futura ou de outro modo não fazem nada', () => {
  const s = scene();
  s.upsert(actor('a', 10, 100, {intentVersion: 1}));
  s.beginFrame(frameInput({dt: 0.1}));
  const old = s.next();
  s.upsert(actor('a', 10, 100, {intentVersion: 2, target: {x: 50, y: 50}}));
  const before = JSON.stringify(s.statusOf('a'));
  const now = {...ref('a'), actorSerial: old.actorSerial, intentVersion: 2, bodyVersion: 0, movementMode: 'walk'};
  for (const r of [old, {...now, intentVersion: 1}, {...now, intentVersion: 3}, {...now, bodyVersion: 1}, {...now, movementMode: 'swim'}, {...now, target: {x: 9, y: 9}}, {...now, target: null}, {...now, intentVersion: null}]) {
    assert.equal(s.touch(r, 99, 99), 'stale');
    assert.equal(s.hold(r, 5), 'stale');
    assert.equal(s.remove(r), 'stale');
  }
  assert.equal(JSON.stringify(s.statusOf('a')), before);
  /* Com a versão de agora, ou sem versão (ordem direta do anfitrião), vale. */
  assert.equal(s.touch(now, 20, 100), 'updated');
  assert.equal(s.touch({...now, target: {x: 50, y: 50}}, 21, 100), 'updated');
  assert.equal(s.touch(ref('a'), 30, 100), 'updated');
  assert.equal(s.remove(ref('a')), 'removed');
});

test('abrir habitat só vale com número novo, também entre contas e depois de fechar', () => {
  const s = scene({}, {sceneSerial: 5});
  const size = {width: 704, height: 416};
  s.upsert({...actor('a', 1, 1), sceneSerial: 5});
  for (const late of [{scope: 'B', sceneSerial: 4}, {scope: 'B', sceneSerial: 5}, {scope: SCOPE, sceneSerial: 5}, {scope: SCOPE, sceneSerial: 1}]) {
    assert.deepEqual(s.enter({...late, ...size}), {status: 'stale'});
    assert.equal(s.stats().actors, 1);
  }
  assert.equal(s.enter({scope: 'B', sceneSerial: 6, ...size}).status, 'ok');
  assert.equal(s.leave({scope: 'B', sceneSerial: 6}).status, 'ok');
  assert.equal(s.enter({scope: SCOPE, sceneSerial: 6, ...size}).status, 'stale');
  assert.equal(s.upsert({...actor('a', 1, 1), sceneSerial: 6}), 'stale');
  assert.equal(s.enter({scope: SCOPE, sceneSerial: 7, ...size}).status, 'ok');
});

test('hold durante a vez: a entrega continua valendo, e a espera conta desde o pedido', () => {
  const back = (s) => { for (let f = 1; f < 200; f++) if (drain(s, frameInput()).grants.length) return f; return Infinity; };
  const open = () => {
    const s = scene();
    s.upsert(actor('a', 100, 100));
    s.beginFrame(frameInput({dt: 0.1}));
    const g = s.next();
    assert.equal(s.hold(g, 1), 'updated');
    return {s, g};
  };
  /* Entregue: a posição vale, e ele volta depois de 1 s. */
  let {s, g} = open();
  assert.equal(s.commit(g, {x: 101, y: 100}), 'moving');
  s.endFrame();
  assert.equal(s.statusOf('a').x, 101);
  assert.equal(back(s), 61);
  /* Entrega estragada ou nunca feita: a posição não muda, e a espera vale do mesmo jeito. */
  ({s, g} = open());
  assert.equal(s.commit(g, null), 'invalid');
  s.endFrame();
  assert.equal(back(s), 61);
  ({s} = open());
  s.endFrame();
  assert.equal(back(s), 61);
  /* Intenção nova cancela a vez e a espera. */
  ({s, g} = open());
  s.upsert(actor('a', 100, 100, {intentVersion: 1}));
  assert.equal(s.commit(g, {x: 101, y: 100}), 'stale');
  s.endFrame();
  assert.ok(back(s) <= 6);
});

/* ---------- 4. fronteira com o anfitrião e com a MICRO-B ---------- */

test('só walk e lava andam pela fila, como na MICRO-B; nado, voo, cama, pulo, lancha, sumiço, cena e nome desconhecido ficam com o anfitrião', () => {
  const s = scene();
  const modes = ['swim', 'fly', 'bed', 'fade', 'boat', 'jump', 'scripted', 'external', 'modo-novo', ''];
  modes.forEach((movementMode, i) => assert.equal(s.upsert(actor('m' + i, 100 + i, 100, {movementMode})), 'added'));
  s.upsert(actor('a', 100, 200));
  s.upsert(actor('l', 300, 200, {movementMode: 'lava'}));
  const served = new Set();
  for (let f = 0; f < 60; f++) for (const g of drain(s, frameInput()).grants) served.add(g.actorId);
  assert.deepEqual([...served].sort(), ['a', 'l']);
  assert.equal(s.stats().external, modes.length);
  /* O anfitrião pode pôr outro modo na fila, mas precisa pedir. */
  const t = scene({walkModes: ['walk', 'swim']});
  t.upsert(actor('n', 100, 100, {movementMode: 'swim'}));
  assert.equal(drain(t, frameInput({dt: 0.1})).grants[0].movementMode, 'swim');
});

test('around já sai no formato de blockers da MICRO-B: id, x, y, r, moving', () => {
  const s = scene();
  s.upsert(actor('a', 100, 300, {radius: 10}));
  s.upsert(actor('b', 118, 300, {radius: 7, movementMode: 'external'}));
  drain(s, frameInput({dt: 0.1, view: null}), (g) => {
    const [b] = s.around(g);
    assert.deepEqual({id: b.id, x: b.x, y: b.y, r: b.r, moving: b.moving}, {id: 'b', x: 118, y: 300, r: 7, moving: false});
    return {...g.position};
  });
});

/* ---------- achados quebrando a R1 de propósito ---------- */

test('limites de velocidade e distância pessoal', () => {
  const s = scene();
  for (const more of [{speed: Infinity}, {space: 8.1}, {space: NaN}]) assert.equal(s.upsert(actor('a', 1, 1, more)), 'invalid');
  assert.equal(s.upsert(actor('a', 1, 1, {space: 8})), 'added');
});

test('quem já chegou não volta a andar só por mudar de velocidade', () => {
  const s = scene();
  const a = actor('a', 100, 100);
  s.upsert(a);
  drain(s, frameInput({dt: 0.1}), (g) => ({...g.position, status: 'arrived'}));
  assert.equal(s.statusOf('a').band, 'rest');
  assert.equal(s.upsert({...a, speed: 90}), 'updated');
  assert.deepEqual([s.statusOf('a').band, s.statusOf('a').status], ['rest', 'arrived']);
});

test('alvo da mensagem precisa bater nos dois eixos', () => {
  const s = scene();
  s.upsert(actor('a', 10, 100, {target: {x: 50, y: 60}}));
  const now = {...ref('a'), actorSerial: s.statusOf('a').actorSerial};
  assert.equal(s.touch({...now, target: {x: 50, y: 61}}, 20, 20), 'stale');
  assert.equal(s.touch({...now, target: {x: 51, y: 60}}, 20, 20), 'stale');
  assert.equal(s.touch({...now, target: {x: 50, y: 60}}, 20, 20), 'updated');
});

test('hold durante a vez não põe o ator duas vezes na fila', () => {
  const s = scene();
  s.upsert(actor('a', 100, 100));
  s.beginFrame(frameInput({dt: 0.1}));
  const g = s.next();
  s.hold(g, 0.2);
  s.commit(g, {...g.position});
  s.endFrame();
  assert.equal(s.remove(ref('a')), 'removed');
  for (let f = 0; f < 90; f++) assert.equal(drain(s, frameInput()).grants.length, 0);
});

test('ahead olha só até onde dá para andar no tempo desta vez', () => {
  const s = scene();
  s.upsert(actor('a', 100, 300, {radius: 5, speed: 30, space: 1, target: {x: 400, y: 300}}));
  s.upsert(actor('b', 112, 300, {radius: 5, movementMode: 'external'}));
  const seen = {};
  drain(s, frameInput({dt: 1 / 30, view: null}), (g) => { seen[g.ticks] = s.ahead(g).status; return {...g.position}; });
  for (let f = 0; f < 5; f++) drain(s, frameInput({dt: 0.1, view: null}), (g) => { seen[g.ticks] = s.ahead(g).status; return {...g.position}; });
  assert.equal(seen[6], 'blocked');
  assert.ok(Object.entries(seen).some(([t, v]) => t < 4 && v === 'moving'), JSON.stringify(seen));
});

test('rest e sleep são parados na fila, não atores de fora', () => {
  const s = scene();
  s.upsert(actor('r', 100, 100, {movementMode: 'rest'}));
  s.upsert(actor('z', 200, 100, {movementMode: 'sleep'}));
  assert.deepEqual([s.stats().external, s.statusOf('r').band, s.statusOf('z').band], [0, 'rest', 'rest']);
});

/* ---------- R2: quem saiu e voltou com o mesmo nome é outro ---------- */

test('mensagem de antes da saída não atinge quem voltou com o mesmo nome e as mesmas versões', () => {
  const s = scene();
  const target = {x: 300, y: 300};
  s.upsert(actor('a', 100, 100, {target}));
  s.beginFrame(frameInput({dt: 0.1}));
  const old = s.next();
  const before = s.statusOf('a').actorSerial;
  assert.equal(old.actorSerial, before);
  assert.equal(s.remove(ref('a')), 'removed');
  assert.equal(s.upsert({...actor('a', 1, 1), actorSerial: before}), 'stale');
  assert.equal(s.statusOf('a').status, 'stale');
  assert.equal(s.upsert(actor('a', 200, 200, {target})), 'added');
  const state = JSON.stringify([s.statusOf('a'), s.stats()]);
  const plan = {...ref('a'), intentVersion: 0, bodyVersion: 0, movementMode: 'walk'};
  for (const r of [old, {...old}, {...ref('a'), actorSerial: before}, {...ref('a'), actorSerial: null}, {...ref('a'), actorSerial: before + 2},
    plan, {...ref('a'), target: old.target}, {...ref('a'), intentVersion: 0}]) {
    assert.equal(s.touch(r, 99, 99), 'stale');
    assert.equal(s.hold(r, 5), 'stale');
    assert.equal(s.remove(r), 'stale');
  }
  assert.equal(s.upsert({...actor('a', 99, 99), actorSerial: before}), 'stale');
  assert.equal(s.sync({...here, actors: [{...actor('a', 99, 99), actorSerial: before}]}).status, 'stale');
  assert.equal(JSON.stringify([s.statusOf('a'), s.stats()]), state);
  assert.equal(s.commit(old, {x: 99, y: 99}), 'stale');
  assert.deepEqual([s.statusOf('a').x, s.statusOf('a').y], [200, 200]);
  /* Mensagem de agora e ordem direta continuam valendo. */
  const now = s.statusOf('a').actorSerial;
  assert.notEqual(now, before);
  assert.equal(s.touch({...plan, actorSerial: now}, 201, 200), 'updated');
  assert.equal(s.touch({...ref('a'), actorSerial: now}, 202, 200), 'updated');
  assert.equal(s.upsert({...actor('a', 203, 200, {target}), actorSerial: now}), 'updated');
  assert.equal(s.hold(ref('a'), 1), 'updated');
  assert.equal(s.touch(ref('a'), 204, 200), 'updated');
  assert.equal(s.remove(ref('a')), 'removed');
});

test('sair pela lista também encerra a mensagem antiga; quem só mudou continua o mesmo', () => {
  const s = scene();
  s.sync({...here, actors: crowd(3)});
  const serial = (id) => s.statusOf(id).actorSerial;
  const [m0, m1] = [serial('m0'), serial('m1')];
  assert.equal(new Set([m0, m1, serial('m2')]).size, 3);
  s.sync({...here, actors: crowd(3).slice(1)});
  s.sync({...here, actors: crowd(3).map((a) => ({...a, intentVersion: 4, movementMode: 'external'}))});
  assert.equal(serial('m1'), m1);
  assert.notEqual(serial('m0'), m0);
  assert.equal(s.hold({...ref('m0'), actorSerial: m0}, 1), 'stale');
});
