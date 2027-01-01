import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createMaskOracle, createNavigator, createShapeOracle} from '../index.js';
import {HERE, dist, f06, lcg, request, walk, world, worstGap} from './helpers.js';

const STATES = ['arrived', 'moving', 'blocked', 'stale', 'unreachable'];
const still = {speed: undefined, dt: 0};

test('pedido de outra conta, de outra cena, de intenção ou corpo antigos: stale, sem passo', () => {
  const w = world(300, 200, []);
  const q = request({position: {x: 50, y: 50}, target: {x: 250, y: 150}, intentVersion: 4, bodyVersion: 3});
  assert.equal(w.nav.navigate(q).status, 'moving');
  for (const [more, reason] of [[{scope: 'outra'}, 'scene'], [{sceneSerial: 2}, 'scene'], [{intentVersion: 3}, 'intent'], [{bodyVersion: 2}, 'body']]) {
    const r = w.nav.navigate({...q, ...more});
    assert.deepEqual([r.status, r.reason, r.step, r.nextWaypoint, r.path], ['stale', reason, null, null, []]);
  }
  assert.equal(w.nav.navigate(q).status, 'moving');
  /* Trocou de cena: o que era de antes morre na hora, e a volta ao mesmo mapa aproveita as grades. */
  w.nav.setScene({scope: 'conta', sceneSerial: 2, mapId: 'mapa', oracle: w.oracle});
  assert.equal(w.nav.navigate(q).status, 'stale');
  assert.equal(w.nav.stats().actors, 0);
  assert.equal(w.nav.navigate({...q, sceneSerial: 2, intentVersion: 1, bodyVersion: 1}).status, 'moving');
  assert.equal(createNavigator().navigate(q).status, 'stale');
});

test('barco, nado, voo, pulo, cama e roteiro não são daqui: handled false, e nada é guardado', () => {
  const w = world(300, 200, []);
  for (const movementMode of ['boat', 'swim', 'fly', 'jump', 'bed', 'scripted', undefined, null, 'toString']) {
    const r = w.nav.navigate(request({movementMode, position: {x: 50, y: 50}, target: {x: 250, y: 150}}));
    assert.deepEqual([r.status, r.reason, r.handled, r.step], ['blocked', 'mode-excluded', false, null]);
  }
  assert.equal(w.nav.stats().actors, 0);
});

test('entrada ruim nunca lança, nunca anda e sempre responde um dos cinco estados', () => {
  const w = world(300, 200, [{rect: [100, 50, 20, 100]}]);
  const good = request({position: {x: 50, y: 50}, target: {x: 250, y: 150}});
  const junk = [undefined, null, NaN, Infinity, -1, '5', {}, [], true];
  for (const k of ['actorId', 'scope', 'sceneSerial', 'intentVersion', 'bodyVersion', 'position', 'target', 'dt', 'speed', 'body', 'approach', 'budget', 'arriveRadius', 'blockers']) {
    for (const v of junk) {
      if (v === undefined && ['speed', 'approach', 'budget', 'arriveRadius', 'blockers'].includes(k)) continue;
      const r = w.nav.navigate({...good, actorId: 'j' + k, [k]: v});
      assert(STATES.includes(r.status), k);
      const fine = (k === 'budget' && v === Infinity) || (k === 'blockers' && Array.isArray(v)) || (k === 'actorId' && ['-1', '5'].includes(String(v)));
      if (!fine) { assert.notEqual(r.status, 'moving', k + ' ' + String(v)); assert.equal(r.step, null); }
    }
  }
  for (const q of [undefined, null, 3, 'a', []]) assert.equal(w.nav.navigate(q).status, 'blocked');
  for (const blockers of [new Array(1), [null], [{x: 1, y: 2}], [{id: 'b', x: NaN, y: 2, r: 3}]]) assert.equal(w.nav.navigate({...good, blockers}).reason, 'bad-input');
  assert.throws(() => w.nav.setScene({scope: 'a', sceneSerial: 1, mapId: 'x', oracle: {}}), {code: 'bad-oracle'});
});

test('o pedido não é alterado e o destino volta idêntico: congelado, funciona igual', () => {
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const q = request({position: Object.freeze({x: 400, y: 270}), target: Object.freeze({x: 200.123, y: 150.456}), body: Object.freeze({r: 6}), blockers: Object.freeze([])});
  const r = w.nav.navigate(Object.freeze(q));
  assert.deepEqual(r.path.at(-1), {x: 200.123, y: 150.456});
  assert.deepEqual(r.token, {scope: 'conta', sceneSerial: 1, actorId: 'a', intentVersion: 1, bodyVersion: 1});
  /* Mexer na resposta não mexe no que o navegador lembra. */
  r.path.length = 0;
  r.nextWaypoint.x = -50;
  assert(w.nav.navigate(q).path.length > 0 && w.nav.navigate(q).nextWaypoint.x >= 0);
});

test('H11: o ritmo que vem da Nature manda na distância, e a ordem entre ritmos se mantém', () => {
  const w = world(640, 480, []);
  const far = [24, 30, 36].map((speed) => walk(w, {actorId: 's' + speed, speed, position: {x: 40, y: 200}, target: {x: 600, y: 200}}, {ticks: 300}).pos.x - 40);
  far.forEach((d, i) => assert(Math.abs(d - [24, 30, 36][i] * 10) < 1e-6));
});

test('dt enorme, depois de uma pausa, anda no máximo um décimo de segundo', () => {
  const w = world(640, 480, []);
  const r = w.nav.navigate(request({position: {x: 40, y: 200}, target: {x: 600, y: 200}, dt: 3600}));
  assert(Math.abs(r.step.x - 46) < 1e-9);
});

test('obstáculo novo no caminho: refaz; tudo fechado: unreachable; aberto de novo: volta a andar', () => {
  for (const kind of ['formas', 'máscara']) {
    const gate = {x: 140, y: 88, width: 8, height: 24};
    let oracle;
    let close;
    let open;
    if (kind === 'formas') {
      oracle = createShapeOracle({width: 320, height: 200, shapes: [{rect: [140, 0, 8, 88]}, {rect: [140, 112, 8, 88]}]});
      close = () => oracle.addShape('porta', {rect: [gate.x, gate.y, gate.width, gate.height]});
      open = () => oracle.removeShape('porta');
    } else {
      const walk = new Uint8Array(80 * 50);
      for (let y = 0; y < 50; y++) if (y < 22 || y >= 28) walk.fill(1, y * 80 + 35, y * 80 + 37);
      oracle = createMaskOracle({width: 320, height: 200, layers: {walk}});
      close = () => oracle.setBlocked(gate, true);
      open = () => oracle.setBlocked(gate, false);
    }
    const nav = createNavigator();
    nav.setScene({scope: 'conta', sceneSerial: 1, mapId: kind, oracle});
    let pos = {x: 60, y: 60};
    const go = () => { const r = nav.navigate(request({position: pos, target: {x: 260, y: 60}})); if (r.step) pos = r.step; return r; };
    for (let t = 0; t < 20; t++) assert.equal(go().status, 'moving');
    const before = nav.stats().cache.bytes;
    close();
    const shut = go();
    assert.deepEqual([shut.status, shut.reason, shut.replanReason, shut.step], ['unreachable', 'no-route', 'map', null], kind);
    for (let t = 0; t < 5; t++) assert.equal(go().status, 'unreachable');
    open();
    assert.equal(go().replanReason, 'map');
    let r;
    for (let t = 0; t < 400 && (r = go()).status === 'moving'; t++);
    assert.equal(r.status, 'arrived', kind);
    assert(nav.stats().cache.bytes <= before * 3);
  }
});

test('cache do mapa mexido não guarda resposta velha: igual a um navegador novo, em 60 mudanças sorteadas', () => {
  const rnd = lcg(41);
  const oracle = createMaskOracle({width: 320, height: 240, layers: {walk: new Uint8Array(80 * 60)}});
  const old = createNavigator();
  old.setScene({scope: 'conta', sceneSerial: 1, mapId: 'm', oracle});
  const seen = {moving: 0, unreachable: 0};
  for (let k = 0; k < 60; k++) {
    oracle.setBlocked({x: rnd() * 300, y: rnd() * 220, width: 8 + rnd() * 90, height: 4 + rnd() * 60}, k % 3 !== 2);
    for (let i = 0; i < 12; i++) {
      const body = {r: [5, 9, 16][i % 3], h: 12};
      const B = oracle.readBody(body);
      const p = {x: rnd() * 320, y: rnd() * 240};
      const t = i % 2 ? {x: 160, y: 200} : {x: rnd() * 320, y: rnd() * 240};
      if (!oracle.canStand(B, p.x, p.y)) continue;
      const q = request({actorId: 'a' + k + '-' + i, position: p, target: t, body, ...still});
      const fresh = createNavigator();
      fresh.setScene({scope: 'conta', sceneSerial: 1, mapId: 'm', oracle});
      const a = old.navigate(q);
      const b = fresh.navigate(q);
      assert.equal(a.status, b.status, JSON.stringify([k, i, p, t, a.reason, b.reason]));
      let from = p;
      for (const c of a.path) { assert(oracle.canStepSegment(B, from.x, from.y, c.x, c.y)); from = c; }
      if (a.status in seen) seen[a.status]++;
    }
  }
  assert(seen.moving > 100 && seen.unreachable > 20, JSON.stringify(seen));
});

test('evoluiu no meio do caminho: refaz com o corpo novo, e o que não cabe mais é dito', () => {
  const w = world(400, 300, [{rect: [200, 0, 4, 140]}, {rect: [200, 160, 4, 140]}]);
  let r = walk(w, {position: {x: 60, y: 150}, target: {x: 340, y: 150}}, {ticks: 30});
  r = w.nav.navigate(request({position: r.pos, target: {x: 340, y: 150}, bodyVersion: 2, body: {r: 25}}));
  assert.deepEqual([r.status, r.replanReason, r.reason], ['unreachable', 'body', 'no-route']);
  r = w.nav.navigate(request({position: {x: 185, y: 150}, target: {x: 340, y: 150}, bodyVersion: 3, body: {r: 60}}));
  assert.deepEqual([r.status, r.reason, r.step], ['blocked', 'unsafe-start', null]);
});

test('posto em lugar onde não cabe: blocked, com o último lugar bom só como informação', () => {
  const w = world(300, 200, [{rect: [100, 50, 40, 100]}]);
  const q = request({position: {x: 50, y: 100}, target: {x: 250, y: 100}});
  w.nav.navigate(q);
  const r = w.nav.navigate({...q, position: {x: 120, y: 100}});
  assert.deepEqual([r.status, r.reason, r.step, r.path, r.lastSafe], ['blocked', 'unsafe-start', null, [], {x: 50, y: 100}]);
  assert.equal(w.nav.navigate({...q, actorId: 'novo', position: {x: 120, y: 100}}).lastSafe, null);
});

test('o host empurrou o ator: continua dali, sem puxar de volta', () => {
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const q = request({position: {x: 400, y: 270}, target: {x: 200, y: 150}});
  const a = walk(w, q, {ticks: 30});
  const r = w.nav.navigate({...q, position: {x: 480, y: 400}});
  assert.equal(r.status, 'moving');
  assert(dist(r.step, {x: 480, y: 400}) <= 2 + 1e-9);
  assert.equal(walk(w, {...q, position: {x: 480, y: 400}}).result.status, 'arrived');
  assert(a.ticks === 30);
});

test('orçamento curto: diz que está planejando, espera parado e termina em algumas chamadas', () => {
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const q = request({position: {x: 400, y: 270}, target: {x: 200, y: 150}, budget: 400});
  let waits = 0;
  let r;
  while ((r = w.nav.navigate({...q, budget: 400})).status === 'blocked') { assert.deepEqual([r.reason, r.step], ['planning', null]); assert(++waits < 60); }
  assert.equal(r.status, 'moving');
  assert(waits > 1, String(waits));
  const closed = world(320, 240, [{rect: [140, 80, 1, 81]}, {rect: [140, 80, 81, 1]}, {rect: [140, 160, 81, 1]}, {rect: [220, 80, 1, 81]}]);
  for (waits = 0; (r = closed.nav.navigate(request({position: {x: 40, y: 120}, target: {x: 180, y: 120}, budget: 50}))).status === 'blocked'; waits++) assert(waits < 200);
  assert.equal(r.status, 'unreachable');
});

test('volta pelo próprio rastro: só por trechos que o corpo varre, e sem rastro fica parado e avisa', () => {
  /* Fresta em que cabe por menos de um quarto de pixel: a grade não tem ponto nela, mas o ator está ali de verdade. */
  const half = 6.1;
  const shapes = [{rect: [0, 0, 100, 100.13 - half]}, {rect: [0, 100.13 + half, 100, 200 - 100.13 - half]}];
  const w = world(260, 200, shapes);
  const inside = {x: 30, y: 100.13};
  const lone = w.nav.navigate(request({actorId: 'sem', position: inside, target: {x: 200, y: 30}}));
  assert.deepEqual([lone.status, lone.reason, lone.step], ['blocked', 'no-entry', null]);
  const q = {actorId: 'com', target: inside, intentVersion: 1};
  /* Entrou andando pelo host, chamada a chamada, e agora quer sair. */
  for (let x = 114; x >= 30; x -= 8) w.nav.navigate(request({...q, position: {x, y: 100.13}, ...still}));
  const out = walk(w, {actorId: 'com', intentVersion: 2, position: inside, target: {x: 200, y: 30}});
  assert.equal(out.result?.status, 'arrived');
});

test('mandou andar e ninguém andou: tenta outra vez e depois avisa que está parado', () => {
  const w = world(300, 200, []);
  const seen = new Set();
  for (let t = 0; t < 80; t++) { const r = w.nav.navigate(request({position: {x: 50, y: 50}, target: {x: 250, y: 150}})); seen.add(r.status + ':' + r.reason); }
  assert(seen.has('blocked:stalled'), [...seen].join());
  assert.equal(w.nav.navigate(request({position: {x: 60, y: 55}, target: {x: 250, y: 150}})).status, 'moving');
});

test('raio de chegada não vale através de parede', () => {
  const w = world(300, 200, [{rect: [150, 0, 1, 120]}]);
  const q = request({position: {x: 142, y: 60}, target: {x: 160, y: 60}, arriveRadius: 24});
  assert.equal(w.nav.navigate(q).status, 'moving');
  assert.equal(w.nav.navigate({...q, actorId: 'b', position: {x: 170, y: 60}}).status, 'arrived');
});

test('mesma sequência, mesma resposta; nada de sorteio, relógio, tela, rede ou gravação', () => {
  const run = () => {
    const w = world(640, 480, f06.worlds.orchard.shapes);
    const rnd = lcg(8);
    return JSON.stringify(Array.from({length: 60}, (_, i) => walk(w, {actorId: 'd' + i, position: {x: 20 + rnd() * 60, y: 20 + rnd() * 400}, target: {x: 560 + rnd() * 60, y: 20 + rnd() * 400}}, {ticks: 60}).seen.at(-1)));
  };
  const real = Math.random;
  Math.random = () => { throw new Error('usou o sorteio do rancho'); };
  try { assert.equal(run(), run()); } finally { Math.random = real; }
  for (const f of readdirSync(join(HERE, 'src'))) {
    const code = readFileSync(join(HERE, 'src', f), 'utf8');
    assert(!/Math\.random|Date\b|performance|setTimeout|setInterval|requestAnimationFrame|document|window|localStorage|fetch|node:|process\./.test(code), f);
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) assert(/^\.\/[a-z-]+\.js$/.test(from), f + ' ' + from);
  }
});

test('12 mil pedidos sorteados em mundo com paredes finas: nenhum passo encosta, salta ou some', () => {
  const rnd = lcg(99);
  const shapes = Array.from({length: 14}, () => {
    const a = [rnd() * 400, rnd() * 300];
    return rnd() < 0.5 ? {segment: [a, [a[0] + (rnd() - 0.5) * 200, a[1] + (rnd() - 0.5) * 200]]} : {rect: [...a, 1 + rnd() * 30, 1 + rnd() * 30]};
  });
  const w = world(400, 300, shapes);
  const actors = [];
  while (actors.length < 40) {
    const r = 3 + rnd() * 14;
    const p = {x: rnd() * 400, y: rnd() * 300};
    if (w.oracle.canStand(w.oracle.readBody({r}), p.x, p.y)) actors.push({actorId: 'f' + actors.length, body: {r}, position: p, target: {x: rnd() * 400, y: rnd() * 300}, intentVersion: 1});
  }
  const tally = {};
  for (let t = 0; t < 300; t++) {
    for (const a of actors) {
      const r = w.nav.navigate(request({...a, speed: 30 + rnd() * 200, dt: rnd() * 0.12}));
      tally[r.status] = (tally[r.status] ?? 0) + 1;
      if (r.step) { assert(dist(a.position, r.step) <= 23); assert(worstGap(shapes, a.position, r.step) >= a.body.r - 1e-6); a.position = r.step; }
      if (r.status !== 'moving' || rnd() < 0.01) { a.target = {x: rnd() * 400, y: rnd() * 300}; a.intentVersion++; }
      assert(!(r.status === 'blocked'), r.reason);
    }
  }
  assert(tally.moving > 5000 && tally.arrived > 50 && tally.unreachable > 50, JSON.stringify(tally));
});
