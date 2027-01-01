import assert from 'node:assert/strict';
import test from 'node:test';
import {checkDoor, checkSpot, circleJudge, footprintJudge, judgeFor} from '../index.js';
import {catalog, gameTrails, needs, pinned} from './helpers.js';

const B = pinned('motion');
const D = pinned('geometry');
const c = catalog();
const CIRCLE = {use: 'circle', from: 'ranch'};
/* Corpo de qualquer largura na tela, com a colisão pedida. */
const wide = (w, collision = CIRCLE) => c.resolve({dex: 1, live: {lw: w, ch: 30, k: 1}, collision});
const WIDTHS = Array.from({length: 62}, (_, i) => 17 + i);
const EXTREMES = [1, 4, 11.05, 112.64, 150, 199];

const motion = async () => ({...(await B.load('src/collision.js')), ...(await B.load('index.js'))});
const geometry = () => D.load('index.js');

/* Sala de 400 × 400 cortada por um muro com um vão de `gap` px, centrado em x = 200. */
const wall = (G, gap) => G.createWorld({width: 400, height: 400, shapes: [
  {id: 'oeste', points: [{x: 0, y: 190}, {x: 200 - gap / 2, y: 190}, {x: 200 - gap / 2, y: 210}, {x: 0, y: 210}]},
  {id: 'leste', points: [{x: 200 + gap / 2, y: 190}, {x: 400, y: 190}, {x: 400, y: 210}, {x: 200 + gap / 2, y: 210}]}]});
const door = {x0: 190, y0: 20, x1: 210, y1: 120, enter: 'N', arrival: {x: 200, y: 260}};

test('círculo: de 17 a 78 px e nos extremos, passa no vão do tamanho dele e não no menor', needs(D), async () => {
  const G = await geometry();
  for (const w of [...WIDTHS, ...EXTREMES]) {
    const {collision, ranch} = wide(w);
    assert.equal(collision.radius, ranch.radius, 'sem teto nem ajuste');
    const near = {...door, arrival: {x: 200, y: 212 + Math.ceil(collision.radius)}, y1: 189 - Math.ceil(collision.radius), y0: 20};
    const reach = near.arrival.y - near.y1 <= 64;
    const ok = circleJudge(G, wall(G, 2 * collision.radius + .01));
    const tight = circleJudge(G, wall(G, 2 * collision.radius - .01));
    assert.equal(checkSpot(collision, {x: 200, y: 200}, ok).ok, true, 'largura ' + w);
    assert.deepEqual([checkSpot(collision, {x: 200, y: 200}, tight).reason, checkSpot(collision, near.arrival, tight).ok], ['no-room', true], 'largura ' + w);
    if (reach) assert.equal(checkDoor(collision, near, ok).ok, true, 'largura ' + w);
    assert.equal(checkDoor(collision, near, tight).reason, 'no-way-back', 'largura ' + w);
  }
});

test('base da FIELD-B: até 24 px de largura a do rancho cabe; acima disso vale a de sempre, e o motivo aparece', needs(B), async () => {
  const M = await motion();
  const map = M.compileMap(B.json('fixtures/casa-prova.json'));
  const judge = footprintJudge(M, map);
  for (const w of [...WIDTHS, ...EXTREMES]) {
    const {collision} = wide(w, {use: 'footprint', from: 'ranch'});
    assert.equal(collision.reason, Math.max(4, w * .32) < 8 - 1 / 16 ? null : 'footprint-over-limit', 'largura ' + w);
    assert.equal(checkSpot(collision, {x: 72, y: 88}, judge).ok, true);
    assert.equal(checkSpot(collision, {x: 110, y: 60}, judge).reason, 'no-room', 'dentro da mesa');
    assert.equal(checkDoor(collision, map.doors[0], judge).ok, collision.footprint.left <= 8);
  }
});

test('o módulo concorda com a conferência de mundo da própria FIELD-B, perfil por perfil', needs(B), async () => {
  const M = await motion();
  const maps = new Map(['campo-prova', 'casa-prova'].map((n) => [n, M.compileMap(B.json('fixtures/' + n + '.json'))]));
  const seen = new Map();
  for (const key of c.keys()) {
    const {collision} = c.resolve({dex: key, collision: {use: 'footprint', from: 'ranch'}});
    const id = JSON.stringify(collision.footprint);
    if (seen.has(id)) continue;
    const ours = [...maps.values()].every((m) => m.doors.every((d) => checkDoor(collision, d, footprintJudge(M, m)).ok));
    seen.set(id, ours);
    assert.equal(ours, M.worldProblems(maps, collision.footprint).length === 0, key);
  }
  assert.ok(seen.size > 30);
});

test('andar errado é recusado mesmo com espaço, na base e no círculo', needs(B, D), async () => {
  const [M, G] = [await motion(), await geometry()];
  const map = M.compileMap(B.json('fixtures/campo-prova.json'));
  const levelAt = (x, y) => map.ground(x, y).level;
  const judges = [footprintJudge(M, map), circleJudge(G, G.createWorld({width: 384, height: 256}), {levelAt})];
  for (const use of ['footprint', 'circle']) {
    const {collision} = c.resolve({dex: 172, collision: {use, from: 'ranch'}});
    const judge = judgeFor(collision, judges);
    assert.equal(checkSpot(collision, {x: 300, y: 40, level: 1}, judge).ok, true);
    assert.equal(checkSpot(collision, {x: 300, y: 40, level: 0}, judge).reason, 'wrong-level');
    assert.equal(checkSpot(collision, {x: 300, y: 40}, judge).ok, true, 'sem andar informado, só o espaço conta');
  }
});

test('ponto ruim: segura, oferece só um ponto seguro em que o corpo cabe, e não move ninguém', needs(D), async () => {
  const G = await geometry();
  const judge = circleJudge(G, wall(G, 30));
  const safe = Object.freeze([Object.freeze({x: 200, y: 200}), Object.freeze({x: 200, y: 245}), Object.freeze({x: 60, y: 60}), null, {x: NaN, y: 1}]);
  const point = Object.freeze({x: 190, y: 200});
  const small = checkSpot(wide(40).collision, point, judge, safe);
  assert.deepEqual([small.ok, small.hold, small.reason, small.safe], [false, true, 'no-room', safe[0]]);
  assert.equal(checkSpot(wide(78).collision, point, judge, safe).safe, safe[1], 'o mais perto não comporta este corpo');
  assert.equal(checkSpot(wide(199).collision, point, judge, [safe[0]]).safe, null);
  assert.deepEqual(checkSpot(wide(40).collision, {x: 200, y: 300}, judge, safe), {ok: true, hold: false, reason: null, safe: null});
});

test('juiz que falta, que é de outro módulo ou que quebra nunca libera', needs(D), async () => {
  const G = await geometry();
  const judge = circleJudge(G, wall(G, 60));
  const circle = wide(30).collision;
  const box = c.resolve(1).collision;
  const broken = {kind: 'circle', level: () => true, fits() { throw new Error('x'); }, walk() { throw new Error('x'); }};
  const half = {...broken, fits: () => true};
  assert.equal(judgeFor(box, [judge]), null);
  for (const [col, j, reason] of [[circle, null, 'no-judge'], [box, judge, 'no-judge'], [circle, broken, 'judge-failed']]) {
    assert.deepEqual(checkSpot(col, {x: 200, y: 300}, j, [{x: 1, y: 1}]), {ok: false, hold: true, reason, safe: null});
    assert.deepEqual(checkDoor(col, door, j), {ok: false, reason});
  }
  assert.equal(checkDoor(circle, door, half).reason, 'judge-failed');
  assert.equal(checkDoor(circle, {...door, enter: 'X'}, judge).reason, 'bad-door');
  for (const p of [null, undefined, {}, {x: NaN, y: 1}]) assert.equal(checkSpot(circle, p, judge).reason, 'bad-point');
});

test('todos os corpos do cadastro passam nas 26 passagens entre habitats do rancho publicado', () => {
  const {pairs, can} = gameTrails();
  assert.equal(pairs.length, 26);
  const seen = new Set();
  for (const key of c.keys()) {
    const {body} = c.resolve(key);
    if (seen.has(body.width)) continue;
    seen.add(body.width);
    for (const [a, b] of pairs) assert.ok(can({lw: body.lw, k: body.k}, a, b), key + ' ' + a + '→' + b);
  }
});
