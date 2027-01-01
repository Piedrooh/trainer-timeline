import test from 'node:test';
import assert from 'node:assert/strict';
import {dist, f06, lcg, request, walk, world} from './helpers.js';

const SPACING = 1.15;

test('alguém parado no caminho: dá a volta mantendo a distância de conforto', () => {
  const w = world(400, 200, []);
  const block = {id: 'b', x: 200, y: 100, r: 12, moving: false};
  let low = Infinity;
  const r = walk(w, {position: {x: 60, y: 100}, target: {x: 340, y: 100}, blockers: [block], live: (t, p) => { low = Math.min(low, dist(p, block)); return {}; }});
  assert.equal(r.result?.status, 'arrived');
  assert(low >= (6 + 12) * SPACING - 1e-6, String(low));
  assert(low < 40 && r.ticks < 170, r.ticks + ' ' + low);
});

test('corredor tapado por quem parou: blocked com o nome de quem tapa, sem andar; saiu, continua sozinho', () => {
  const w = world(400, 200, [{rect: [100, 0, 200, 85]}, {rect: [100, 115, 200, 85]}]);
  let here = true;
  let pos = {x: 60, y: 100};
  const seen = [];
  for (let t = 0; t < 900; t++) {
    const r = w.nav.navigate(request({position: pos, target: {x: 340, y: 100}, blockers: here ? [{id: 'tampa', x: 200, y: 100, r: 8}] : []}));
    if (r.status === 'blocked') { assert.deepEqual([r.reason, r.blockedBy, r.step], ['crowded', ['tampa'], null]); assert(r.retryIn > 0); }
    seen.push(r.status);
    if (r.step) pos = r.step;
    if (t === 400) { assert(pos.x < 200); here = false; }
    if (r.status === 'arrived') break;
  }
  assert.equal(seen.at(-1), 'arrived');
  assert(seen.filter((s) => s === 'blocked').length > 200);
  /* Não é unreachable: o mapa permite, quem impede é gente. */
  assert(!seen.includes('unreachable'));
});

test('com outro caminho livre, quem acha o corredor tapado vai pelo outro', () => {
  const w = world(400, 300, [{rect: [150, 0, 100, 85]}, {rect: [150, 115, 100, 70]}, {rect: [150, 215, 100, 85]}]);
  const r = walk(w, {position: {x: 100, y: 100}, target: {x: 300, y: 100}, blockers: [{id: 'b', x: 200, y: 100, r: 10}]});
  assert.equal(r.result?.status, 'arrived');
  assert(r.seen.some((p) => p.y > 185), 'não usou o outro corredor');
});

test('quem cruza andando: espera um instante, sem bater, e segue', () => {
  const w = world(400, 300, []);
  let low = Infinity;
  const at = (t) => ({id: 'm', x: 200, y: 20 + t * 1.15, r: 10, moving: true});
  const r = walk(w, {position: {x: 60, y: 100}, target: {x: 340, y: 100}, live: (t, p) => { low = Math.min(low, dist(p, at(t))); return {blockers: [at(t)]}; }}, {until: (a) => a.status === 'arrived'});
  assert.equal(r.result?.status, 'arrived');
  assert(r.log.includes('blocked'), 'esperou em algum momento');
  assert(low > 16, String(low));
  assert(r.log.filter((s) => s === 'blocked').length < 90, 'menos de 3 s parado');
});

test('encostado demais em alguém: pode sair, não pode entrar mais', () => {
  const w = world(300, 200, []);
  const b = {id: 'b', x: 150, y: 100, r: 15};
  const out = walk(w, {position: {x: 142, y: 100}, target: {x: 40, y: 100}, blockers: [b]});
  assert.equal(out.result?.status, 'arrived');
  let low = Infinity;
  walk(w, {actorId: 'c', position: {x: 142, y: 100}, target: {x: 260, y: 100}, blockers: [b], live: (t, p) => { low = Math.min(low, dist(p, b)); return {}; }});
  assert(low >= 7.4, String(low));
});

test('destino ocupado por alguém parado: chega perto, avisa e não empurra', () => {
  const w = world(300, 200, []);
  const b = {id: 'b', x: 250, y: 100, r: 10};
  let pos = {x: 50, y: 100};
  let last;
  for (let t = 0; t < 500; t++) { last = w.nav.navigate(request({position: pos, target: {x: 250, y: 100}, blockers: [b]})); if (last.step) pos = last.step; }
  assert.deepEqual([last.status, last.reason, last.blockedBy], ['blocked', 'crowded', ['b']]);
  assert(dist(pos, b) >= 16 * SPACING - 1e-6);
});

test('H06: 80 moradores passeando entre paredes: ninguém entra em parede, todos andam, ninguém fica preso', (tc) => {
  const {residents, ticks, spawn, leash} = f06.H06;
  const w = world(640, 480, f06.worlds.orchard.shapes);
  const rnd = lcg(5);
  const all = Array.from({length: residents}, (_, i) => {
    const [x, y] = spawn[i % 3];
    return {id: 'r' + i, home: {x, y}, x: x + (i % 9) * 4 - 16, y: y + Math.floor(i / 9) * 4 - 16, r: 5, moving: false, goal: null, intent: 0, walked: 0, stuck: 0};
  });
  /* Os destinos são do teste, como se viessem do motor. O navegador só recebe. */
  const pick = (a) => { for (;;) { const p = {x: a.home.x + (rnd() - 0.5) * leash, y: a.home.y + (rnd() - 0.5) * leash}; if (w.oracle.canStand(w.oracle.readBody({r: a.r}), p.x, p.y)) return p; } };
  let unreachable = 0;
  let arrived = 0;
  let gaveUp = 0;
  for (let t = 0; t < ticks; t++) {
    for (const a of all) {
      if (a.goal === null) { a.goal = pick(a); a.intent++; }
      const near = all.filter((b) => b !== a && Math.abs(b.x - a.x) < 60 && Math.abs(b.y - a.y) < 60);
      const r = w.nav.navigate(request({actorId: a.id, intentVersion: a.intent, position: {x: a.x, y: a.y}, target: a.goal, body: {r: a.r}, blockers: near, speed: 40}));
      a.moving = r.status === 'moving';
      if (r.step) { a.walked += dist(a, r.step); a.x = r.step.x; a.y = r.step.y; }
      if (r.status === 'arrived') { a.goal = null; a.stuck = 0; arrived++; }
      else if (r.status === 'moving') a.stuck = 0;
      else if (r.status === 'unreachable') unreachable++;
      /* Como no motor atual: gente demais no caminho por um tempo, escolhe outro destino. */
      else if (++a.stuck > 60) { a.goal = null; a.stuck = 0; gaveUp++; }
      assert(w.oracle.canStand(w.oracle.readBody({r: a.r}), a.x, a.y));
    }
  }
  assert.equal(unreachable, 0);
  const walked = all.map((a) => a.walked).sort((a, b) => a - b);
  assert(walked[0] > 100, 'quem menos andou: ' + walked[0]);
  tc.diagnostic(arrived + ' chegadas, ' + gaveUp + ' desistências de 2 s por lotação; quem menos andou fez ' + Math.round(walked[0]) + ' px');
  assert(gaveUp < arrived * 0.25, gaveUp + ' de ' + arrived);
});
