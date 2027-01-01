import test from 'node:test';
import assert from 'node:assert/strict';
import {createFollowQueue, createNavigator, createShapeOracle} from '../index.js';
import {Field} from '../src/field.js';
import {Grid, weightOf} from '../src/grid.js';
import {createSearch} from '../src/search.js';
import {lcg, request, world} from './helpers.js';

const messy = (seed, n = 30) => {
  const rnd = lcg(seed);
  return Array.from({length: n}, () => ({rect: [rnd() * 300, rnd() * 220, 2 + rnd() * 40, 2 + rnd() * 40]}));
};
const ask = (nav, more) => nav.navigate(request({dt: 0, speed: undefined, ...more}));

test('campo: o custo de cada casa é o mínimo de verdade, conferido por outra conta, e pausar não muda nada', () => {
  for (const seed of [1, 2, 3]) {
    const oracle = createShapeOracle({width: 320, height: 240, shapes: messy(seed)});
    const grid = new Grid(oracle, oracle.readBody({r: 6}));
    const goal = Array.from({length: grid.size}, (_, c) => c).find((c) => c > grid.size / 2 && grid.fits(c));
    /* Referência ingênua: relaxa tudo até não mudar mais. */
    const best = new Map([[goal, 0]]);
    for (let again = true; again;) {
      again = false;
      for (const [c, g] of [...best]) for (let v = 0; v < 8; v++) {
        const n = grid.next(c, v);
        const to = n < 0 ? Infinity : g + (v > 3 ? 14 : 10) * weightOf(grid.room[n]);
        if (to < (best.get(n) ?? Infinity)) { best.set(n, to); again = true; }
      }
    }
    const far = [...best].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    const whole = new Field(grid, [[goal, 0]]);
    const slow = new Field(grid, [[goal, 0]]);
    assert.equal(whole.settle(far, Infinity), 'found');
    let calls = 0;
    while (slow.settle(far, 37) === 'budget') calls++;
    assert(calls > 10);
    for (const [c, g] of best) if (whole.has(c)) assert.equal(whole.cost[c], g);
    assert.deepEqual(whole.chain(far), slow.chain(far));
    /* A busca de um só chega ao mesmo lugar sem ficar mais que 5% acima do mínimo. */
    const one = createSearch()(grid, [[far, 0]], goal);
    let g = 0;
    one.cells.forEach((c, i) => { if (i) { const p = one.cells[i - 1]; const diag = (c % grid.cols) !== (p % grid.cols) && Math.floor(c / grid.cols) !== Math.floor(p / grid.cols); g += (diag ? 14 : 10) * weightOf(grid.room[c]); } });
    assert(g <= best.get(far) * 1.05 + 200, g + ' ' + best.get(far));
  }
});

test('campo guardado não sobrevive a mudança do mapa: 40 mudanças com destinos divididos, igual a um navegador novo', () => {
  const rnd = lcg(17);
  const oracle = createShapeOracle({width: 320, height: 240, shapes: messy(4, 12)});
  const old = createNavigator();
  const scene = {scope: 'conta', sceneSerial: 1, mapId: 'm', oracle};
  old.setScene(scene);
  const B = oracle.readBody({r: 6});
  const goals = [[20, 20], [300, 20], [20, 220], [300, 220], [160, 120]].map(([x, y]) => ({x, y}));
  let moved = 0;
  for (let k = 0; k < 40; k++) {
    if (k % 4 === 3) oracle.removeShape('novo-' + (k - 1));
    else oracle.addShape('novo-' + k, {rect: [rnd() * 260, rnd() * 190, 4 + rnd() * 60, 4 + rnd() * 50]});
    for (let i = 0; i < 40; i++) {
      const q = request({actorId: k + '-' + i, position: {x: rnd() * 320, y: rnd() * 240}, target: goals[i % 5], dt: 0, speed: undefined});
      if (!oracle.canStand(B, q.position.x, q.position.y)) continue;
      const fresh = createNavigator();
      fresh.setScene(scene);
      const a = old.navigate(q);
      assert.equal(a.status, fresh.navigate(q).status, k + ' ' + i);
      let from = q.position;
      for (const p of a.path) { assert(oracle.canStepSegment(B, from.x, from.y, p.x, p.y)); from = p; moved++; }
    }
  }
  assert(moved > 300 && old.stats().fieldHits > 100, moved + ' ' + old.stats().fieldHits);
});

test('mesmo nome de mapa com outro oráculo: nada do mapa antigo é aproveitado', () => {
  const nav = createNavigator();
  const open = createShapeOracle({width: 200, height: 200, shapes: [{rect: [100, 0, 2, 150]}]});
  const shut = createShapeOracle({width: 200, height: 200, shapes: [{rect: [100, 0, 2, 200]}]});
  for (const [serial, oracle, want] of [[1, open, 'moving'], [2, shut, 'unreachable'], [3, open, 'moving']]) {
    nav.setScene({scope: 'conta', sceneSerial: serial, mapId: 'igual', oracle});
    for (let i = 0; i < 5; i++) assert.equal(ask(nav, {sceneSerial: serial, actorId: i, position: {x: 40, y: 40 + i}, target: {x: 160, y: 40}}).status, want);
  }
});

test('teto de memória vale também para destinos ocupados com licença de parar perto', () => {
  const maxBytes = 300 * 1024;
  const w = world(640, 480, [{rect: [200, 100, 200, 200]}], {maxBytes});
  for (let i = 0; i < 60; i++) {
    const r = ask(w.nav, {actorId: i, position: {x: 30, y: 30}, target: {x: 210 + i * 3, y: 110}, approach: 60});
    assert.equal(r.status, 'moving');
    assert(w.nav.stats().cache.bytes <= maxBytes);
  }
  assert(w.nav.stats().evicted > 20);
});

test('licença de parar perto é em distância, não em caixa', () => {
  const w = world(300, 200, [{rect: [140, 80, 40, 40]}]);
  assert.equal(ask(w.nav, {position: {x: 30, y: 30}, target: {x: 160, y: 100}, approach: 25}).status, 'unreachable');
  assert.equal(ask(w.nav, {actorId: 'b', position: {x: 30, y: 30}, target: {x: 160, y: 100}, approach: 30}).status, 'moving');
});

test('com orçamento curto e sem lugar no cache, o planejamento ainda termina', () => {
  const w = world(640, 480, messy(9, 60).concat([{rect: [300, 0, 4, 440]}]), {maxBytes: 1});
  let n = 0;
  let r;
  do r = ask(w.nav, {position: {x: 305 + 20, y: 20}, target: {x: 280, y: 470}, budget: 300, body: {r: 4}}); while (r.reason === 'planning' && ++n < 200);
  assert(n > 1 && n < 200 && ['moving', 'unreachable'].includes(r.status), n + ' ' + r.status);
});

test('sem velocidade, o host empurra o ator para trás do muro: o próximo ponto é sempre alcançável em linha reta', () => {
  const w = world(300, 300, [{rect: [150, 60, 1, 180]}]);
  const B = w.oracle.readBody({r: 6});
  const q = {target: {x: 280, y: 150}};
  ask(w.nav, {...q, position: {x: 200, y: 150}});
  for (const position of [{x: 100, y: 150}, {x: 130, y: 200}, {x: 142, y: 100}, {x: 170, y: 150}]) {
    const r = ask(w.nav, {...q, position});
    assert.equal(r.status, 'moving');
    assert(w.oracle.canStepSegment(B, position.x, position.y, r.nextWaypoint.x, r.nextWaypoint.y));
  }
});

test('rastro cortado por uma parede nova não serve de saída', () => {
  const half = 6.1;
  const w = world(260, 200, [{rect: [0, 0, 100, 100.13 - half]}, {rect: [0, 100.13 + half, 100, 200 - 100.13 - half]}]);
  const go = (x, more) => ask(w.nav, {position: {x, y: 100.13}, target: {x: 30, y: 100.13}, ...more});
  for (let x = 114; x >= 30; x -= 8) go(x);
  w.oracle.addShape('tampa', {segment: [[60, 94], [60, 107]]});
  const r = go(34, {intentVersion: 2, target: {x: 200, y: 30}});
  assert.deepEqual([r.status, r.reason, r.step], ['blocked', 'no-entry', null]);
});

test('seguidor do outro lado de um muro fino não conta como "ao lado": dá a volta', () => {
  const w = world(300, 300, [{rect: [150, 0, 1, 220]}]);
  const queue = createFollowQueue(w.nav);
  const leader = {id: 'eu', x: 160, y: 60, r: 6};
  const f = {actorId: 's', x: 142, y: 60, body: {r: 5}, bodyVersion: 1, movementMode: 'walk', speed: 60};
  let r;
  let low = 0;
  for (let t = 0; t < 600; t++) {
    r = queue.update({scope: 'conta', sceneSerial: 1, dt: 1 / 30, leader, followers: [f]}).followers[0];
    if (r.step) { f.x = r.step.x; f.y = r.step.y; }
    low = Math.max(low, f.y);
  }
  assert(r.status === 'arrived' && f.x > 150 && low > 220, JSON.stringify([r.status, f.x, low]));
});
