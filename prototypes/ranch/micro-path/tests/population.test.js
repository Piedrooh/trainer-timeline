import test from 'node:test';
import assert from 'node:assert/strict';
import {createNavigator, ranchOracle} from '../index.js';
import {reserve, residentBody} from '../tools/base-rancho.mjs';
import {lcg, request} from './helpers.js';

const WIDTHS = [17, 24, 32, 40, 52, 64, 78];

function habitat(name, options) {
  const oracle = ranchOracle(reserve.cenas[name]);
  const nav = createNavigator(options);
  nav.setScene({scope: 'conta', sceneSerial: 1, mapId: name, oracle});
  const rnd = lcg(name.length * 7);
  const all = WIDTHS.map((v) => oracle.readBody(residentBody(v)));
  let hub = null;
  const free = () => { for (;;) { const p = {x: rnd() * oracle.width, y: rnd() * oracle.height}; if (all.every((b) => oracle.canStand(b, p.x, p.y)) && (!hub || nav.reaches(residentBody(78), hub, p))) return p; } };
  hub = free();
  return {oracle, nav, free};
}

test('100, 500, 501, 900 e 1500 moradores: todos são atendidos, cada um com o seu destino', () => {
  for (const n of [100, 500, 501, 900, 1500]) {
    const {nav, free} = habitat('centro');
    const goals = Array.from({length: 9}, free);
    for (let i = 0; i < n; i++) {
      const target = goals[i % 9];
      const r = nav.navigate(request({actorId: i, position: free(), target, body: residentBody(WIDTHS[i % 7]), dt: 0, speed: undefined}));
      assert(r.status === 'moving' || r.status === 'arrived', r.reason);
      if (r.status === 'moving') assert.deepEqual(r.path.at(-1), target);
    }
    assert.equal(nav.stats().actors, n);
  }
});

test('destino dividido: com os campos prontos, o dobro da população não abre casas novas', () => {
  const {nav, free} = habitat('vulcao');
  const goals = Array.from({length: 4}, free);
  const round = (n, tag) => {
    const a = nav.stats();
    for (let i = 0; i < n; i++) nav.navigate(request({actorId: tag + i, position: free(), target: goals[i % 4], body: residentBody(WIDTHS[i % 7]), dt: 0, speed: undefined}));
    const b = nav.stats();
    return b.settled + b.searched - a.settled - a.searched;
  };
  const first = round(900, 'a');
  for (let k = 0; k < 6; k++) round(900, 'b' + k);
  const later = round(1800, 'c');
  assert(first > 5000 && later < first * 0.02, first + ' → ' + later);
});

test('memória do cache respeita o teto, com muitos destinos, tamanhos e mapas, e as respostas não mudam', () => {
  const maxBytes = 2 * 1024 * 1024;
  const nav = createNavigator({maxBytes});
  const wide = createNavigator({maxBytes: 256 * 1024 * 1024});
  let same = 0;
  for (const name of ['centro', 'campo', 'floresta', 'jardim', 'centro']) {
    const {oracle, free} = habitat(name);
    for (const n of [nav, wide]) n.setScene({scope: 'conta', sceneSerial: 1, mapId: name + oracle.revision, oracle});
    const goals = Array.from({length: 30}, free);
    for (let i = 0; i < 400; i++) {
      const q = request({actorId: i, position: free(), target: goals[i % 30], body: residentBody(WIDTHS[i % 7]), dt: 0, speed: undefined});
      const a = nav.navigate(q);
      const b = wide.navigate(q);
      assert.equal(a.status, b.status);
      const size = (p) => p.reduce((s, c, k) => s + Math.hypot(c.x - (k ? p[k - 1].x : q.position.x), c.y - (k ? p[k - 1].y : q.position.y)), 0);
      /* Com ou sem campo guardado o desenho pode variar um pouco; o comprimento, não. */
      if (a.status === 'moving') { assert(Math.abs(size(a.path) - size(b.path)) <= 0.12 * size(b.path) + 8, size(a.path) + ' ' + size(b.path)); same++; }
      assert(nav.stats().cache.bytes <= maxBytes, String(nav.stats().cache.bytes));
    }
  }
  assert(same > 1500);
  assert(nav.stats().evicted > 0);
});

test('quem sai do mapa é esquecido, e a troca de cena não acumula atores', () => {
  const {nav, oracle, free} = habitat('campo');
  for (let scene = 1; scene <= 30; scene++) {
    nav.setScene({scope: 'conta', sceneSerial: scene, mapId: 'campo', oracle});
    for (let i = 0; i < 50; i++) nav.navigate(request({sceneSerial: scene, actorId: scene + '-' + i, position: free(), target: free(), body: residentBody(24)}));
    assert.equal(nav.stats().actors, 50);
  }
  for (let i = 0; i < 50; i++) assert(nav.forget('30-' + i));
  assert.equal(nav.stats().actors, 0);
  assert.equal(nav.stats().cache.maps, 1);
});
