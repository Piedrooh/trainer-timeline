import test from 'node:test';
import assert from 'node:assert/strict';
import {createGeometryOracle, createNavigator, ranchOracle} from '../index.js';
import {engineFor, reserve, residentBody, scenes} from '../tools/base-rancho.mjs';
import {dist, f06, geometryModule, lcg, request, walk, world, worstGap} from './helpers.js';

const size = (from, path) => path.reduce((s, p, i) => s + dist(i ? path[i - 1] : from, p), 0);
const ask = (w, more) => w.nav.navigate(request({dt: 0, speed: undefined, ...more}));
const checked = (w, from, path, r) => path.forEach((p, i) => assert(worstGap(w.shapes, i ? path[i - 1] : from, p) >= r - 1e-6, 'trecho ' + i + ' encosta'));

test('H07: quem está num bolsão côncavo sai andando, sem salto', () => {
  const w = world(320, 240, f06.worlds.pocket.shapes);
  for (let i = 0; i < f06.H07.residents; i++) {
    const r = walk(w, {actorId: 'p' + i, position: {x: 180 + (i % 7) * 0.5, y: 120 + (i % 5) * 0.5}, target: {x: 40 + i * 5, y: 120}});
    assert.equal(r.result?.status, 'arrived');
  }
});

test('bolsão fechado por parede de 1 px: unreachable dos dois lados, e a segunda pergunta não procura de novo', () => {
  const box = [{rect: [140, 80, 1, 81]}, {rect: [140, 80, 81, 1]}, {rect: [140, 160, 81, 1]}, {rect: [220, 80, 1, 81]}];
  const w = world(320, 240, box);
  for (const [from, to] of [[{x: 180, y: 120}, {x: 40, y: 120}], [{x: 40, y: 120}, {x: 180, y: 120}]]) {
    const r = ask(w, {actorId: 'x' + from.x, position: from, target: to, speed: 60, dt: 0.03});
    assert.deepEqual([r.status, r.reason, r.step, r.nextWaypoint, r.path], ['unreachable', 'no-route', null, null, []]);
  }
  const before = w.nav.stats();
  assert.equal(ask(w, {actorId: 'z', position: {x: 181, y: 121}, target: {x: 41, y: 121}}).status, 'unreachable');
  const after = w.nav.stats();
  assert.equal(after.searched + after.settled, before.searched + before.settled);
  /* Uma porta do tamanho do corpo resolve. */
  box.length = 0;
  box.push({rect: [140, 80, 1, 81]}, {rect: [140, 80, 81, 1]}, {rect: [140, 160, 81, 1]}, {rect: [220, 80, 1, 30]}, {rect: [220, 123, 1, 38]});
  assert.equal(walk(world(320, 240, box), {position: {x: 180, y: 120}, target: {x: 40, y: 120}}).result.status, 'arrived');
});

test('H08: atrás de um muro longo, 20 de 20 voltam à âncora', () => {
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const {residents, home, offset} = f06.H08;
  for (let i = 0; i < residents; i++) {
    const r = walk(w, {actorId: 'h' + i, position: {x: home[0] + offset[0] + (i % 7) * 0.5, y: home[1] + offset[1] + (i % 5) * 0.5}, target: {x: home[0], y: home[1]}});
    assert.equal(r.result?.status, 'arrived');
  }
  /* Todos dividem um destino: do terceiro em diante usam o mesmo campo. */
  const s = w.nav.stats();
  assert.deepEqual([s.fieldsBuilt, s.searches, s.fieldHits], [1, 2, 17]);
});

test('destino atrás de parede fina, em diagonal: o caminho inteiro é varrido', () => {
  for (const wall of [{segment: [[40, 200], [200, 40]]}, {segment: [[120, 0], [121, 200]]}, {rect: [20, 119, 180, 1]}]) {
    const w = world(240, 240, [wall]);
    const from = {x: 90, y: 90};
    const to = {x: 170, y: 170};
    const r = ask(w, {position: from, target: to});
    assert.equal(r.status, 'moving');
    assert(r.path.length > 1);
    checked(w, from, r.path, 6);
    assert.deepEqual(r.path.at(-1), to);
  }
});

test('quina: não corta a diagonal entre dois blocos que só se tocam na ponta', () => {
  const w = world(200, 200, [{rect: [0, 100, 100, 100]}, {rect: [100, 0, 100, 100]}]);
  assert.equal(ask(w, {position: {x: 60, y: 60}, target: {x: 150, y: 150}}).status, 'unreachable');
  const open = world(200, 200, [{rect: [0, 108, 92, 92]}, {rect: [108, 0, 92, 92]}]);
  const r = ask(open, {position: {x: 60, y: 60}, target: {x: 150, y: 150}});
  assert.equal(r.status, 'moving');
  checked(open, {x: 60, y: 60}, r.path, 6);
});

test('corredor fora do compasso da grade: passa com 1 px de sobra, não passa sem sobra', () => {
  for (const shift of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]) {
    for (const [room, want] of [[17, 'moving'], [15.9, 'unreachable']]) {
      const y = 60 + shift;
      const w = world(240, 160, [{rect: [80, 0, 80, y]}, {rect: [80, y + room, 80, 160 - y - room]}]);
      const from = {x: 30, y: 30};
      const r = ask(w, {position: from, target: {x: 210, y: 130}, body: {r: 8}});
      assert.equal(r.status, want, shift + ' ' + room);
      if (want === 'moving') checked(w, from, r.path, 8);
    }
  }
});

test('larguras de 17 a 78: cada tamanho passa na abertura que serve e recusa a menor', () => {
  for (let width = 17; width <= 78; width++) {
    const {r} = residentBody(width);
    for (const [gap, want] of [[2 * r + 1.1, 'moving'], [2 * r - 0.1, 'unreachable']]) {
      const w = world(320, 240, [{rect: [160, 0, 1, 120 - gap / 2]}, {rect: [160, 120 + gap / 2, 1, 120 - gap / 2]}]);
      const q = ask(w, {position: {x: 70, y: 60}, target: {x: 250, y: 180}, body: {r}});
      assert.equal(q.status, want, width + ' px, vão ' + gap);
      if (want === 'moving') checked(w, {x: 70, y: 60}, q.path, r);
    }
  }
});

test('tamanhos diferentes no mesmo mapa não dividem caminho errado: o pequeno corta, o grande contorna', () => {
  const w = world(400, 300, [{rect: [200, 0, 4, 100]}, {rect: [200, 120, 4, 100]}]);
  const from = {x: 120, y: 110};
  const to = {x: 290, y: 110};
  const small = ask(w, {actorId: 'p', position: from, target: to, body: {r: 6}});
  const big = ask(w, {actorId: 'g', position: from, target: to, body: {r: 25}});
  assert(size(from, small.path) < 175 && size(from, big.path) > 250);
  checked(w, from, big.path, 25);
});

test('destino em lugar cheio: sem licença é unreachable, com `approach` para no ponto livre mais perto', () => {
  const w = world(300, 200, [{rect: [140, 80, 40, 40]}]);
  const target = {x: 160, y: 100};
  assert.deepEqual([ask(w, {position: {x: 30, y: 100}, target}).reason], ['target-solid']);
  const r = walk(w, {actorId: 'b', position: {x: 30, y: 100}, target, approach: 40});
  assert.deepEqual([r.result.status, r.result.reason, r.result.exact], ['arrived', 'nearest', false]);
  assert(dist(r.pos, target) < 32, String(dist(r.pos, target)));
  assert.equal(ask(w, {actorId: 'c', position: {x: 30, y: 100}, target, approach: 10}).status, 'unreachable');
});

test('nos 13 mapas: chega em tudo o que a busca atual chega, com corpos de 17 a 78', (t) => {
  const rnd = lcg(77);
  let both = 0;
  let cut = 0;
  const ratios = [];
  for (const name of scenes) {
    const E = engineFor(name);
    const o = ranchOracle(reserve.cenas[name]);
    const nav = createNavigator();
    nav.setScene({scope: 'conta', sceneSerial: 1, mapId: name, oracle: o});
    for (const width of [17, 24, 40, 60, 78]) {
      const body = residentBody(width);
      const B = o.readBody(body);
      const points = [];
      while (points.length < 60) { const p = {x: rnd() * o.width, y: rnd() * o.height}; if (o.canStand(B, p.x, p.y)) points.push(p); }
      for (let i = 0; i < 60; i += 2) {
        const [from, to] = [points[i], points[i + 1]];
        const old = E.busca({...body, ...from, m: {}, nada: 0, lv: 0}, to.x, to.y, {});
        const r = nav.navigate(request({actorId: name + width + i, position: from, target: to, body, dt: 0, speed: undefined}));
        if (old.length) {
          /* A busca atual amostra de 2 em 2 px e às vezes aprova um trecho que corta um canto. Esse caminho não conta como existente. */
          let b = from;
          const real = old.every(([x, y]) => { const free = o.canStepSegment(B, b.x, b.y, x, y); b = {x, y}; return free; });
          if (!real) { cut++; if (r.status !== 'moving') continue; }
          both++;
          assert.equal(r.status, 'moving', JSON.stringify([name, width, from, to]));
          ratios.push(size(from, r.path) / size(from, old.map(([x, y]) => ({x, y}))));
        }
        /* A terceira pergunta em diante usa o campo guardado, não a busca: a resposta tem de ser a mesma. */
        if (i % 6 === 0) for (let k = 2; k < 6; k++) assert.equal(nav.navigate(request({actorId: name + width + i, intentVersion: k, position: from, target: to, body, dt: 0, speed: undefined})).status, r.status);
        /* Cada trecho conferido pelas regras do motor, de 0,25 em 0,25 px. */
        let a = from;
        for (const p of r.path) {
          const n = Math.ceil(dist(a, p) * 4);
          for (let k = 0; k <= n; k++) assert(E.pode({...body, m: {}, lv: 0}, a.x + (p.x - a.x) * k / n, a.y + (p.y - a.y) * k / n), name + width);
          a = p;
        }
      }
    }
  }
  t.diagnostic(both + ' caminhos comparados; em ' + cut + ' o da busca atual encosta em parede por menos de 2 px');
  assert(both > 1500, String(both));
  ratios.sort((a, b) => a - b);
  assert(ratios[ratios.length >> 1] < 1.02 && ratios.at(-1) < 1.35, [ratios[ratios.length >> 1], ratios.at(-1)].join(' '));
});

test('lugar muito justo no Lago: quem só sai virando no meio da casa tem caminho, pela busca e pelo campo', () => {
  const nav = createNavigator();
  nav.setScene({scope: 'conta', sceneSerial: 1, mapId: 'lago', oracle: ranchOracle(reserve.cenas.lago)});
  /* Caso real achado na medida: a busca achava caminho e o campo dizia que não havia. */
  const q = {position: {x: 734.7835464477539, y: 499.2062227614224}, target: {x: 1114.3449590206146, y: 86.59371687099338}, body: {r: 7.68, h: 22.8}, dt: 0, speed: undefined};
  for (let k = 1; k < 8; k++) {
    const r = nav.navigate(request({...q, intentVersion: k}));
    assert.equal(r.status, 'moving', 'vez ' + k);
    let a = q.position;
    const B = nav.oracle.readBody(q.body);
    for (const p of r.path) { assert(nav.oracle.canStepSegment(B, a.x, a.y, p.x, p.y)); a = p; }
  }
  assert(nav.stats().fieldHits > 0);
});

test('passos 1 a 1 nos mapas reais: 200 corpos andam até o destino sem pisar onde o motor proíbe', () => {
  const rnd = lcg(13);
  for (const name of ['vulcao', 'jardim', 'neve', 'celeiro']) {
    const E = engineFor(name);
    const o = ranchOracle(reserve.cenas[name]);
    const nav = createNavigator();
    nav.setScene({scope: 'conta', sceneSerial: 1, mapId: name, oracle: o});
    for (let i = 0; i < 50; i++) {
      const body = residentBody(17 + (i * 7) % 62);
      const B = o.readBody(body);
      const free = () => { for (;;) { const p = {x: rnd() * o.width, y: rnd() * o.height}; if (o.canStand(B, p.x, p.y)) return p; } };
      let pos = free();
      const target = free();
      let r;
      for (let t = 0; t < 4000; t++) {
        r = nav.navigate(request({actorId: 'r' + i, position: pos, target, body, speed: 90}));
        if (r.status !== 'moving') break;
        assert(dist(pos, r.step) <= 3 + 1e-9 && dist(pos, r.step) > 0);
        assert(E.pode({...body, m: {}, lv: 0}, r.step.x, r.step.y));
        pos = r.step;
      }
      assert(['arrived', 'unreachable'].includes(r.status), r.status + ' ' + r.reason);
    }
  }
});

test('com a FIELD-D-R1 por baixo, o mesmo navegador contorna e recusa', async (t) => {
  const g = await geometryModule();
  if (g === null) { t.skip('o commit da FIELD-D não está neste clone'); return; }
  const wall = {segment: [[100, 0], [100, 150]]};
  const oracle = createGeometryOracle(g, g.createWorld({width: 208, height: 208, shapes: [{id: 'm', segment: [{x: 100, y: 0}, {x: 100, y: 150}]}]}));
  const nav = createNavigator();
  nav.setScene({scope: 'conta', sceneSerial: 1, mapId: 'd', oracle});
  const w = {nav, shapes: [wall]};
  assert.equal(walk(w, {position: {x: 40, y: 40}, target: {x: 170, y: 40}, body: {r: 7}}).result.status, 'arrived');
  assert.equal(nav.navigate(request({actorId: 'g', position: {x: 50, y: 50}, target: {x: 150, y: 50}, body: {r: 30}})).status, 'unreachable');
});
