/* Contraprovas da revisão da primeira entrega: chegada em lugar inválido, pedido atrasado e custo fora do orçamento. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createFollowQueue, createMaskOracle, createNavigator, createShapeOracle, createSlots, ranchOracle} from '../index.js';
import {reserve, residentBody} from '../tools/base-rancho.mjs';
import {dist, f06, lcg, request, walk, world} from './helpers.js';

const DT = 1 / 30;
const still = {dt: 0, speed: undefined};

test('ocupado não é chegada: em cima do destino ou a um passo dele, com qualquer raio de chegada', () => {
  const shapes = createShapeOracle({width: 200, height: 200, shapes: [{rect: [20, 20, 8, 8]}]});
  const reserveMap = ranchOracle(reserve.cenas.campo);
  const body = residentBody(24);
  const read = reserveMap.readBody(body);
  let wall = null;
  for (let y = 2; !wall; y += 4) for (let x = 2; x < reserveMap.width && !wall; x += 4) if (!reserveMap.canStand(read, x, y)) wall = {x, y};
  for (const [oracle, b, p] of [[shapes, {r: 6}, {x: 22, y: 22}], [reserveMap, body, wall]]) {
    const nav = createNavigator();
    nav.setScene({scope: 'conta', sceneSerial: 1, mapId: 'm', oracle});
    for (const more of [{}, {arriveRadius: 50}, {approach: 40}, {dt: 0}, {target: {x: p.x + 0.3, y: p.y}}]) {
      const r = nav.navigate(request({actorId: 'a' + JSON.stringify(more), position: p, target: p, body: b, ...more}));
      assert.deepEqual([r.status, r.reason, r.step, r.path, r.exact], ['blocked', 'unsafe-start', null, [], undefined]);
    }
  }
});

test('já tinha chegado e o lugar deixou de servir: parede nova ou corpo maior tiram a chegada; quando abre, chega de novo', () => {
  const w = world(200, 200, [{rect: [60, 0, 4, 90]}]);
  const p = {x: 75, y: 50};
  const ask = (more) => { const r = w.nav.navigate(request({position: p, target: p, ...more})); return [r.status, r.reason]; };
  assert.deepEqual(ask(), ['arrived', null]);
  assert.deepEqual(ask({bodyVersion: 2, body: {r: 14}}), ['blocked', 'unsafe-start']);
  assert.deepEqual(ask({bodyVersion: 3, body: {r: 6}}), ['arrived', null]);
  w.oracle.addShape('caixa', {rect: [74, 49, 4, 4]});
  assert.deepEqual(ask({bodyVersion: 3}), ['blocked', 'unsafe-start']);
  w.oracle.removeShape('caixa');
  assert.deepEqual(ask({bodyVersion: 3}), ['arrived', null]);
});

const crew = (n, x, y, more) => Array.from({length: n}, (_, i) => ({actorId: 's' + i, x: x - i * 3, y, body: {r: 4}, bodyVersion: 1, movementMode: 'walk', speed: 60, ...more}));
const WALLS = [{rect: [240, 0, 8, 90]}, {rect: [240, 110, 8, 190]}, {rect: [240, 370, 8, 30]}];

/* Duas filas idênticas; uma delas ouve pedidos atrasados no meio de cada passo. As duas têm que andar igual, resposta por resposta. */
function twin(late, {queueVersion, ticks = 400} = {}) {
  const run = (noisy) => {
    const w = world(500, 400, WALLS);
    const queue = createFollowQueue(w.nav);
    const leader = {id: 'eu', x: 180, y: 100, r: 6};
    const team = [...crew(3, 150, 100), {...crew(1, 110, 110)[0], actorId: 'grande', body: {r: 24}}];
    const log = [];
    for (let t = 0; t < ticks; t++) {
      if (leader.x < 430) leader.x += 2;
      const q = {scope: 'conta', sceneSerial: 1, queueVersion, dt: DT, leader, followers: team};
      if (noisy && t > 0) {
        const r = late({...q, leader: {...leader}, followers: team.map((f) => ({...f}))}, queue, w);
        assert.deepEqual([r.status, r.followers.every((f) => f.status === 'stale' && f.step === null)], ['stale', true]);
        assert.equal(queue.size, 4);
      }
      const r = queue.update(q);
      log.push(JSON.stringify(r));
      r.followers.forEach((f, i) => { if (f.step) Object.assign(team[i], f.step); });
    }
    return log;
  };
  const clean = run(false);
  assert.deepEqual(run(true), clean);
  assert(clean.some((l) => l.includes('"replanReason":"start"')), 'o grande precisou do navegador');
}

test('fila: pedido atrasado de outra conta ou cena não muda nada, nem tamanho, nem rastro, nem caminho', () => {
  twin((q, queue) => queue.update({...q, scope: 'outra'}));
  twin((q, queue) => queue.update({...q, sceneSerial: 0, leader: null, followers: q.followers.slice(0, 1)}));
  twin((q, queue) => queue.update({...q, scope: 'outra', leader: {id: 'eu', x: NaN, y: 0, r: 1}, followers: []}));
});

test('fila com versão: lista ou treinador de antes são recusados sem encostar na fila', () => {
  twin((q, queue) => queue.update({...q, queueVersion: 4, followers: q.followers.slice(1)}), {queueVersion: 5});
  twin((q, queue) => queue.update({...q, queueVersion: 4, leader: {...q.leader, id: 'outro'}}), {queueVersion: 5});
  twin((q, queue) => queue.update({...q, queueVersion: 4, leader: null}), {queueVersion: 5});
  /* Mesma versão com outra lista se contradiz; sem versão, não dá para saber. */
  twin((q, queue) => queue.update({...q, followers: [...q.followers].reverse()}), {queueVersion: 5});
  twin((q, queue) => queue.update({...q, queueVersion: undefined}), {queueVersion: 5});
});

test('versão da fila continua valendo depois de um cancelamento, e recomeça em outra cena', () => {
  const w = world(400, 200, []);
  const queue = createFollowQueue(w.nav);
  const q = {scope: 'conta', sceneSerial: 1, dt: DT, leader: {id: 'eu', x: 200, y: 100, r: 6}, followers: crew(2, 100, 100)};
  assert.equal(queue.update({...q, queueVersion: 3}).status, 'ok');
  assert.equal(queue.update({...q, queueVersion: 4, leader: null}).reason, 'leader-gone');
  assert.deepEqual([queue.update({...q, queueVersion: 3}).reason, queue.size], ['queue', 0]);
  assert.equal(queue.update({...q, queueVersion: 5}).status, 'ok');
  w.nav.setScene({scope: 'conta', sceneSerial: 2, mapId: 'mapa', oracle: w.oracle});
  assert.equal(queue.update({...q, queueVersion: 9}).reason, 'scene');
  assert.equal(queue.update({...q, sceneSerial: 2, queueVersion: 0}).status, 'ok');
  assert.throws(() => queue.update({...q, sceneSerial: 2, queueVersion: -1}), {code: 'bad-queue-version'});
});

test('troca de conta e volta: cada uma começa do zero, e o atrasado da anterior não entra na nova', () => {
  const w = world(500, 400, WALLS);
  const queue = createFollowQueue(w.nav);
  const q = (scope, sceneSerial, x) => ({scope, sceneSerial, dt: DT, leader: {id: 'eu', x, y: 100, r: 6}, followers: crew(3, 100, 100)});
  for (let k = 0; k < 5; k++) queue.update(q('conta', 1, 150 + k * 8));
  w.nav.setScene({scope: 'outra', sceneSerial: 1, mapId: 'mapa', oracle: w.oracle});
  assert.equal(queue.update(q('conta', 1, 200)).reason, 'scene');
  const first = JSON.stringify(queue.update(q('outra', 1, 190)));
  for (let k = 0; k < 5; k++) assert.equal(queue.update(q('conta', 1, 200)).reason, 'scene');
  assert.equal(queue.size, 3);
  /* De volta à primeira conta, com os mesmos números de antes: igual a uma fila que nunca viu nada. */
  w.nav.setScene({scope: 'conta', sceneSerial: 1, mapId: 'mapa', oracle: w.oracle});
  const again = JSON.stringify(queue.update(q('conta', 1, 190)));
  const fresh = world(500, 400, WALLS);
  assert.equal(again, JSON.stringify(createFollowQueue(fresh.nav).update(q('conta', 1, 190))));
  assert.equal(first, again);
});

test('papéis separados: o mesmo Pokémon anda pelo host, vira seguidor e volta, sem um apagar nem recusar o outro', () => {
  const w = world(500, 400, WALLS);
  const queue = createFollowQueue(w.nav);
  const other = createFollowQueue(w.nav);
  const big = {actorId: 's0', x: 215, y: 110, body: {r: 24}, bodyVersion: 1, movementMode: 'walk', speed: 60};
  const mine = (more) => w.nav.navigate(request({actorId: 's0', intentVersion: 57, body: {r: 24}, position: {x: big.x, y: big.y}, target: {x: 60, y: 300}, ...still, ...more}));
  assert.equal(mine().replanReason, 'start');
  const q = {scope: 'conta', sceneSerial: 1, dt: DT, leader: {id: 'eu', x: 320, y: 100, r: 6}, followers: [big]};
  /* Como seguidor, com a contagem própria da fila, não é recusado por causa da intenção 57. */
  let r;
  for (let k = 0; k < 5; k++) { r = queue.update(q); assert.equal(r.followers[0].status, 'moving', r.followers[0].reason); }
  assert.equal(other.update(q).followers[0].status, 'moving');
  assert.equal(w.nav.stats().actors, 3);
  /* O registro do host continua inteiro: nada a refazer, e a intenção antiga segue recusada. */
  assert.equal(mine().replanReason, null);
  assert.equal(mine({intentVersion: 56}).status, 'stale');
  queue.update({...q, followers: []});
  assert.equal(w.nav.stats().actors, 2);
  assert.equal(mine().replanReason, null);
  /* Sai da fila e volta: recomeça sem conflito com o que já tinha pedido. */
  assert.equal(queue.update(q).followers[0].status, 'moving');
  assert.equal(other.update(q).followers[0].replanReason, null);
  assert.equal(w.nav.navigate(request({role: ''})).reason, 'bad-input');
});

test('seguidor nada, voa ou dorme e volta a andar: larga o pedido antigo e retoma a pé, sem salto', () => {
  const w = world(500, 400, WALLS);
  const queue = createFollowQueue(w.nav);
  const big = {actorId: 'g', x: 150, y: 110, body: {r: 24}, bodyVersion: 1, movementMode: 'walk', speed: 60};
  const tick = () => {
    const [r] = queue.update({scope: 'conta', sceneSerial: 1, dt: DT, leader: {id: 'eu', x: 320, y: 100, r: 6}, followers: [big]}).followers;
    if (r.step) { assert(dist(big, r.step) <= 60 * 1.8 * DT + 1e-6); Object.assign(big, r.step); }
    return r;
  };
  for (let k = 0; k < 20; k++) tick();
  for (const mode of ['swim', 'fly', 'boat', 'bed', 'jump', 'scripted']) {
    big.movementMode = mode;
    const r = tick();
    assert.deepEqual([r.handled, r.step, queue.size, w.nav.stats().actors], [false, null, 0, 0]);
    big.movementMode = 'walk';
    for (let k = 0; k < 10; k++) assert.equal(tick().status, 'moving', mode);
  }
  let r;
  for (let k = 0; k < 1500 && (r = tick()).status !== 'arrived'; k++);
  assert.equal(r.status, 'arrived');
});

test('vagas pedidas depois da troca de cena: não há lugar, e quem já tinha continua na lista', () => {
  const w = world(300, 300, []);
  const slots = createSlots(w.nav, {x: 150, y: 150});
  assert(slots.claim('a', {r: 6}, {x: 20, y: 20}));
  w.nav.setScene({scope: 'outra', sceneSerial: 1, mapId: 'mapa', oracle: w.oracle});
  assert.deepEqual([slots.claim('b', {r: 6}, {x: 20, y: 20}), slots.claim('a', {r: 6}, {x: 20, y: 20}), slots.size], [null, null, 1]);
});

/* ---- Trabalho caro ---- */

const WIDTHS = [17, 24, 32, 40, 52, 64, 78];
function habitat(name) {
  const oracle = ranchOracle(reserve.cenas[name]);
  const open = () => { const nav = createNavigator(); nav.setScene({scope: 'conta', sceneSerial: 1, mapId: name, oracle}); return nav; };
  const all = WIDTHS.map((v) => oracle.readBody(residentBody(v)));
  const rnd = lcg(5);
  const free = () => { for (;;) { const p = {x: rnd() * oracle.width, y: rnd() * oracle.height}; if (all.every((b) => oracle.canStand(b, p.x, p.y))) return p; } };
  return {oracle, open, free};
}
const sizeOf = (from, path) => path.reduce((s, c, k) => s + dist(c, k ? path[k - 1] : from), 0);

test('quadro com limite: 300 pedidos juntos se dividem em quadros, todos saem, com a mesma resposta de quem não tem limite', () => {
  const {open, free} = habitat('centro');
  const list = Array.from({length: 300}, (_, i) => request({actorId: i, position: free(), target: free(), body: residentBody(WIDTHS[i % 7]), ...still}));
  const whole = open();
  const want = list.map((q) => whole.navigate(q));
  for (const most of [200, 2000]) {
    const nav = open();
    const got = new Map();
    let frames = 0;
    let spent = 0;
    while (got.size < list.length) {
      nav.beginFrame({work: most});
      assert(++frames < 20000);
      const before = nav.stats().work;
      const order = [];
      list.forEach((q, i) => {
        if (got.has(i)) return;
        const r = nav.navigate(q);
        if (r.reason === 'planning') { assert.deepEqual([r.status, r.step], ['blocked', null]); return; }
        got.set(i, r);
        order.push(i);
      });
      /* A vez é de quem esperou primeiro. */
      assert.deepEqual(order, [...order].sort((a, b) => a - b));
      const used = nav.stats().work - before;
      assert(used < most + 2500, 'quadro de ' + used);
      spent += used;
    }
    assert(frames >= spent / (most + 2500) && frames > 3, String(frames));
    list.forEach((q, i) => {
      assert.equal(got.get(i).status, want[i].status);
      if (want[i].status === 'moving') assert(Math.abs(sizeOf(q.position, got.get(i).path) - sizeOf(q.position, want[i].path)) <= 0.12 * sizeOf(q.position, want[i].path) + 8);
    });
    assert.equal(nav.stats().waiting, 0);
  }
});

test('andar não é trabalho de planejamento: com o quadro esgotado, quem já tem caminho continua andando', () => {
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const q = request({position: {x: 400, y: 270}, target: {x: 200, y: 150}});
  let r = w.nav.navigate(q);
  w.nav.beginFrame({work: 1});
  w.nav.navigate(request({actorId: 'caro', position: {x: 30, y: 30}, target: {x: 600, y: 440}}));
  assert.equal(w.nav.navigate(request({actorId: 'depois', position: {x: 30, y: 30}, target: {x: 600, y: 440}})).reason, 'planning');
  r = w.nav.navigate({...q, position: r.step});
  assert.deepEqual([r.status, r.work], ['moving', 0]);
});

test('fila do planejamento: quem some, é esquecido, chega ou muda de cena não segura os outros', () => {
  const far = {position: {x: 20, y: 120}, target: {x: 620, y: 300}};
  for (const leave of ['some', 'esquecido', 'chega', 'inseguro', 'cena']) {
    const w = world(640, 480, f06.worlds.orchard.shapes);
    const a = request({actorId: 'a', ...far, ...still});
    const b = request({actorId: 'b', ...far, ...still});
    w.nav.beginFrame({work: 20});
    assert.equal(w.nav.navigate(a).reason, 'planning');
    assert.equal(w.nav.navigate(b).reason, 'planning');
    assert.equal(w.nav.stats().waiting, 2);
    let serial = 1;
    if (leave === 'esquecido') w.nav.forget('a');
    if (leave === 'chega') assert.equal(w.nav.navigate({...a, target: a.position}).status, 'arrived');
    if (leave === 'inseguro') { const s = f06.worlds.orchard.shapes.find((v) => v.rect).rect; assert.equal(w.nav.navigate({...a, position: {x: s[0] + 1, y: s[1] + 1}}).reason, 'unsafe-start'); }
    if (leave === 'cena') w.nav.setScene({scope: 'conta', sceneSerial: serial = 2, mapId: 'mapa', oracle: w.oracle});
    /* Quem avisou que não precisa mais sai na hora. Quem só sumiu segura a fila por 8 quadros, não mais. */
    assert.equal(w.nav.stats().waiting, leave === 'some' ? 2 : leave === 'cena' ? 0 : 1);
    let frames = 0;
    let r;
    do { w.nav.beginFrame({work: 400}); frames++; r = w.nav.navigate({...b, sceneSerial: serial}); } while (r.reason === 'planning' && frames < 500);
    assert.equal(r.status, 'moving', leave);
    assert(frames < 150, leave + ' ' + frames);
  }
});

test('pedido atrasado não mexe em quem espera a vez', () => {
  const run = (noisy) => {
    const w = world(640, 480, f06.worlds.orchard.shapes);
    const q = request({intentVersion: 5, bodyVersion: 3, position: {x: 20, y: 120}, target: {x: 620, y: 300}, ...still});
    const log = [];
    for (let k = 0; k < 400 && log.at(-1)?.status !== 'moving'; k++) {
      w.nav.beginFrame({work: 100});
      if (noisy && k > 0) for (const more of [{scope: 'outra'}, {sceneSerial: 0}, {intentVersion: 4}, {bodyVersion: 2}, {position: null}]) assert.notEqual(w.nav.navigate({...q, ...more}).status, 'moving');
      log.push(w.nav.navigate(q));
    }
    return log;
  };
  const clean = run(false);
  assert(clean.length > 5 && clean.at(-1).status === 'moving');
  assert.deepEqual(run(true), clean);
});

test('no meio da conta o mapa muda, o destino muda ou o ator é empurrado: a resposta vale para o que é agora', () => {
  const until = (w, q) => { let r; for (let k = 0; k < 3000; k++) { w.nav.beginFrame({work: 60}); r = w.nav.navigate(typeof q === 'function' ? q(k) : q); if (r.reason !== 'planning') return r; } return r; };
  const start = () => { const w = world(400, 300, [{rect: [200, 0, 4, 250]}]); const q = request({position: {x: 40, y: 40}, target: {x: 360, y: 40}, ...still}); w.nav.beginFrame({work: 60}); for (let k = 0; k < 5; k++) { w.nav.beginFrame({work: 60}); assert.equal(w.nav.navigate(q).reason, 'planning'); } return {w, q}; };
  const check = (w, from, r) => { assert.equal(r.status, 'moving', r.reason); let a = from; const b = w.oracle.readBody({r: 6}); for (const p of r.path) { assert(w.oracle.canStepSegment(b, a.x, a.y, p.x, p.y)); a = p; } };
  let {w, q} = start();
  w.oracle.addShape('resto', {rect: [200, 250, 4, 50]});
  assert.equal(until(w, q).status, 'unreachable');
  ({w, q} = start());
  const other = {...q, intentVersion: 2, target: {x: 40, y: 280}};
  const r = until(w, other);
  check(w, q.position, r);
  assert.deepEqual(r.path.at(-1), other.target);
  ({w, q} = start());
  /* Empurrado a cada quadro: mesmo assim termina. */
  let at;
  const pushed = until(w, (k) => ({...q, position: at = {x: 40 + (k % 7) * 2, y: 40 + (k % 5)}}));
  check(w, at, pushed);
});

test('volta em torno de alguém e chegada perto de destino ocupado também param no limite e terminam', () => {
  const w = world(640, 480, []);
  const q = {position: {x: 40, y: 240}, target: {x: 600, y: 240}};
  const calls = {waits: 0};
  const people = [{id: 'p', x: 110, y: 240, r: 14, moving: false}, {id: 'q', x: 110, y: 210, r: 14, moving: false}];
  const got = walk(w, {...q, live: () => { w.nav.beginFrame({work: 40}); return {blockers: people}; }}, {until: (r) => { if (r.reason === 'planning') calls.waits++; return !['moving', 'blocked'].includes(r.status); }});
  assert.equal(got.result?.status, 'arrived');
  assert(calls.waits > 5 && w.nav.stats().detours > 0, JSON.stringify([calls, w.nav.stats().detours]));
  for (const p of got.seen) for (const b of people) assert(dist(p, b) >= 6 + b.r);
  /* Destino no meio de um bloco, com 300 px de tolerância: a procura de um lugar perto também é fatiada. */
  const big = world(900, 700, [{rect: [300, 200, 300, 300]}]);
  let r;
  let frames = 0;
  let worst = 0;
  do { big.nav.beginFrame({work: 300}); r = big.nav.navigate(request({position: {x: 50, y: 350}, target: {x: 450, y: 350}, approach: 300, ...still})); worst = Math.max(worst, r.work); frames++; } while (r.reason === 'planning' && frames < 5000);
  assert.equal(r.status, 'moving');
  assert(frames > 20 && worst < 1500, frames + ' ' + worst);
});

test('ninguém passa na frente de quem já espera, nem com gente nova pedindo antes a cada quadro', () => {
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const late = request({actorId: 'espera', position: {x: 20, y: 120}, target: {x: 620, y: 300}, ...still});
  let served = null;
  for (let k = 0; k < 600 && served === null; k++) {
    w.nav.beginFrame({work: 300});
    for (let i = 0; i < 3; i++) w.nav.navigate(request({actorId: 'novo' + k + '-' + i, position: {x: 620, y: 20 + (k * 7 + i) % 90}, target: {x: 20 + (k * 11 + i) % 90, y: 460}, ...still}));
    if (w.nav.navigate(late).status === 'moving') served = k;
  }
  assert(served !== null, 'nunca foi atendido');
});

test('levado para o outro lado do muro no meio da conta: o caminho sai de onde ele está agora', () => {
  const w = world(400, 300, [{rect: [200, 0, 4, 250]}]);
  const q = request({position: {x: 40, y: 40}, target: {x: 360, y: 40}, ...still});
  for (let k = 0; k < 5; k++) { w.nav.beginFrame({work: 60}); assert.equal(w.nav.navigate(q).reason, 'planning'); }
  const at = {x: 190, y: 120};
  let r;
  do { w.nav.beginFrame({work: 60}); r = w.nav.navigate({...q, position: at}); } while (r.reason === 'planning');
  assert.equal(r.status, 'moving');
  let a = at;
  for (const p of r.path) { assert(w.oracle.canStepSegment(w.oracle.readBody({r: 6}), a.x, a.y, p.x, p.y)); a = p; }
  assert(dist(at, r.path[0]) < 180);
});

test('volta que perdeu o motivo sai da fila; duas voltas ao mesmo tempo, com orçamento curto, terminam as duas', () => {
  const ring = (x, y) => Array.from({length: 11}, (_, i) => ({id: 'p' + i, x: x + Math.cos(i * 0.5 - 2.5) * 34, y: y + Math.sin(i * 0.5 - 2.5) * 34, r: 9, moving: false}));
  const w = world(640, 480, []);
  const ask = (actorId, y, more) => request({actorId, position: {x: 100, y}, target: {x: 600, y}, blockers: ring(100, y), ...more});
  w.nav.beginFrame({work: 30});
  assert.equal(w.nav.navigate(ask('a', 120)).reason, 'planning');
  assert.equal(w.nav.stats().waiting, 1);
  w.nav.beginFrame({work: 30});
  assert.equal(w.nav.navigate(ask('a', 120, {blockers: []})).status, 'moving');
  assert.equal(w.nav.stats().waiting, 0);
  w.nav.beginFrame({work: null});
  const done = new Set();
  for (let k = 0; k < 200 && done.size < 2; k++) for (const [id, y] of [['b', 120], ['c', 360]]) if (!done.has(id) && w.nav.navigate(ask(id, y, {budget: 20})).reason !== 'planning') done.add(id);
  assert.equal(done.size, 2);
});

test('sem limite, ou tirando o limite, responde na hora; valor ruim é erro', () => {
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const q = request({position: {x: 20, y: 120}, target: {x: 620, y: 300}, ...still});
  w.nav.beginFrame({work: 10});
  assert.equal(w.nav.navigate(q).reason, 'planning');
  w.nav.beginFrame({work: null});
  const r = w.nav.navigate(q);
  assert(r.status === 'moving' && r.work > 10);
  for (const bad of [undefined, 0, -1, NaN, '5']) assert.throws(() => w.nav.beginFrame({work: bad}), {code: 'bad-work'});
});
