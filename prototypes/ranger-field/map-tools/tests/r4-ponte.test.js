/* A R4 com a FIELD-G, a FIELD-B e a FIELD-D de verdade, lidas do git pelo SHA. Os raios são de prova. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {ask} from '../fixtures/defeitos.js';
import {randomWorld} from '../fixtures/sorteio.js';
import {bodyCheck, openBridge, sameDoors, sameWalk} from '../src/compat.js';
import {buildModel} from '../src/model.js';
import {PIECES, checkRefine} from '../src/refine.js';
import {openStudy} from '../src/study.js';
import {fresh} from './helpers.js';

let study = null;
let why = false;
try { study = await openStudy(); } catch (e) { why = 'módulos fora de alcance: ' + e.message.split('\n')[0]; }
const opt = {skip: why};
const round = (radius) => ({kind: 'circle', radius});
/* Sorteio com semente, para dar sempre os mesmos recortes e portas. */
function dice(seed) { let q = seed; return (n) => { q = Math.imul(q ^ (q >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((q ^ (q >>> 13)) >>> 0) % n; }; }

test('as 25 peças são as da FIELD-D, vértice por vértice', opt, () => {
  const sorted = (list) => list.map((p) => p.join()).sort();
  assert.deepEqual(Object.keys(PIECES).sort(), [...study.d.SHAPE_NAMES].sort());
  for (const [name, points] of Object.entries(PIECES)) assert.deepEqual(sorted(points.map(([x, y]) => [x * 16, y * 16])), sorted(study.d.shapePoints(name, 0, 0).map((p) => [p.x, p.y])), name);
});

test('no mundo de prova, validador e FIELD-G chegam aos mesmos pontos', opt, () => {
  const r = bodyCheck([6].map((radius) => { const b = fresh(); ask(b, radius); return b; }), study);
  assert.ok(r.ok, r.detail);
});

test('no raio máximo, 64, a resposta também é a mesma', opt, () => {
  const b = randomWorld(7, fresh());
  const map = b.maps[0];
  const grid = (ch) => Array.from({length: 24}, () => ch.repeat(24));
  Object.assign(map, {width: 384, height: 384, stairs: [], entities: [], safePoints: [{id: 'canto', x: 100, y: 100, level: 0}]});
  Object.assign(map.grids, {collision: grid('.').map((r, y) => (y === 12 ? '############............' : r)), level: grid('0'), material: grid('g')});
  const r = sameWalk(b, openBridge(b, study), map, round(64), []);
  assert.deepEqual(r.wrong.slice(0, 5), []);
  assert.ok(r.count > 10000);
});

test('a comparação com a FIELD-G acusa quando as respostas diferem', opt, () => {
  const b = fresh();
  ask(b, 6);
  const open = openBridge(b, study);
  /* A ponte anda com um raio, e o validador responde por outro. */
  const swapped = {...open, bridge: {...open.bridge, move: (q) => open.bridge.move({...q, profile: round(9)}), validate: () => open.bridge.validate(round(9))}};
  assert.ok(sameWalk(b, swapped, b.maps[0], b.world.bodies[0], []).wrong.length > 100);
  assert.ok(sameDoors(b, swapped, b.world.bodies[0]).wrong.length > 0);
});

/* Paredes sorteadas com recortes sorteados. Cada recorte precisa da mesma resposta dos dois lados antes de entrar. */
function carved(seed) {
  const b = randomWorld(seed * 7, fresh());
  const map = b.maps[0];
  const rnd = dice(seed * 977);
  /* O canto livre tem 32 px: no meio dele cabe até o raio 9. */
  Object.assign(map.safePoints[0], {x: 16, y: 16});
  const names = Object.keys(PIECES);
  const items = [];
  map.grids.collision.forEach((r, cy) => [...r].forEach((ch, cx) => { if (ch === '#' && rnd(2)) items.push({cell: [cx, cy], shape: names[rnd(names.length)]}); }));
  for (const {id, solid: s} of map.entities) if (rnd(2)) items.push({entityId: id, pieces: [rnd(2) ? {points: [[s.x, s.y + s.h], [s.x + s.w / 2, s.y], [s.x + s.w, s.y + s.h]]} : {segment: [[s.x, s.y], [s.x + s.w, s.y + s.h]]}]});
  return {b, map, items, rnd};
}

test('recortes sorteados: aceitos e recusados pelos mesmos motivos', opt, () => {
  const count = {ok: 0, no: 0};
  for (const seed of [1, 2, 3, 5, 6, 8]) {
    const {b, map, items} = carved(seed);
    const kept = [];
    for (const item of items) {
      map.refine = [...kept, item];
      const mine = [];
      checkRefine(buildModel(map), (code) => mine.push(code));
      let theirs = [];
      try { openBridge(b, study); } catch (e) { if (e.code === 'bad-stair') break; theirs = [e.code]; }
      assert.deepEqual(mine, theirs, 'semente ' + seed + ' ' + JSON.stringify(item));
      if (mine.length) count.no++; else { kept.push(item); count.ok++; }
    }
  }
  assert.ok(count.ok > 60 && count.no > 5, JSON.stringify(count));
});

for (const [name, seeds] of [['a', [1, 3, 5]], ['b', [2, 6, 8]]]) test('mapas sorteados com recortes, parte ' + name + ': o mesmo chão da FIELD-G, ponto por ponto', opt, () => {
  let points = 0;
  for (const seed of seeds) {
    const {b, map, items} = carved(seed);
    map.refine = [];
    for (const item of items) { const probs = []; const before = map.refine; map.refine = [...before, item]; checkRefine(buildModel(map), (c) => probs.push(c)); if (probs.length) map.refine = before; }
    const open = openBridge(b, study);
    for (const radius of [3.5, 6, 9]) {
      const r = sameWalk(b, open, map, round(radius), seed % 2 ? [] : b.world.abilities);
      assert.deepEqual(r.wrong.slice(0, 5), [], 'semente ' + seed + ', raio ' + radius);
      assert.ok(r.count > 0, 'semente ' + seed + ', raio ' + radius + ': nem começou');
      points += r.count;
    }
  }
  assert.ok(points > 100000, String(points));
});

test('portas sorteadas: nenhuma que a FIELD-G recusa é aprovada', opt, () => {
  let [count, tight, strict] = [0, 0, 0];
  for (const seed of [1, 2, 3, 5, 6, 8, 9, 10]) {
    const {b, map, rnd} = carved(seed);
    for (let k = 0; k < 50; k++) {
      const enter = 'NSEW'[rnd(4)];
      const [ex, ey] = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]}[enter];
      const arrival = {x: rnd(map.width), y: rnd(map.height)};
      const far = 8 + rnd(40);
      const trigger = {x: arrival.x + ex * far - 8 + rnd(8), y: arrival.y + ey * far - 8 + rnd(8), w: 8 + rnd(12), h: 8 + rnd(12)};
      if (trigger.x < 0 || trigger.y < 0 || trigger.x + trigger.w > map.width || trigger.y + trigger.h > map.height) continue;
      map.doors.push({id: 'porta-' + k, level: 0, trigger, enter, arrival, to: {mapId: map.id, doorId: 'porta-' + k}});
    }
    let open;
    try { open = openBridge(b, study); } catch (e) { assert.equal(e.code, 'bad-stair'); continue; }
    for (const radius of [2.5, 4, 5.5, 7, 9]) {
      const r = sameDoors(b, open, round(radius));
      /* Por um fio, o validador pode recusar o que a ponte aceita. O contrário nunca. */
      assert.deepEqual(r.wrong.filter((w) => w.includes('validador null')), [], 'semente ' + seed + ', raio ' + radius);
      strict += r.wrong.length;
      tight += r.tight;
      count += r.count;
    }
  }
  assert.ok(count > 800 && strict <= count / 200 && tight <= count / 20, JSON.stringify({count, tight, strict}));
});
