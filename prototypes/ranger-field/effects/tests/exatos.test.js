/* Números exatos e limites: o que um sinal trocado ou um "menor ou igual" a mais mudaria. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {coverBlits, createFieldEffects, createRenderBridge, footPoint, inputsFromMotion, riseAt, waterTarget} from '../index.js';
import {actor, catalog, frame, make, profiles, rules} from './apoio.js';
import {Soft} from './tela.js';

const ground = (x, o) => actor('t', x, 60, {material: 'ground', ...o});
const edit = (v, f) => { const c = structuredClone(v); f(c); return c; };

test('onde cada pé pisa, nas 8 direções', () => {
  const at = (d, foot) => { const p = footPoint(100, 100, d, foot, 6); return [p.x - 100, p.y - 100]; };
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((d) => at(d, 0).map((v) => v + 0)), [[-6, 0], [-4, 2], [0, 3], [4, 2], [6, 0], [4, -2], [0, -3], [-4, -2]]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((d) => at(d, 1).map((v) => v + 0)), [[6, 0], [4, -2], [0, -3], [-4, -2], [-6, 0], [-4, 2], [0, 3], [4, 2]]);
  assert.deepEqual(footPoint(10.6, 20.6, 0, 0, 0), {x: 11, y: 21});
});

test('peça do passo: recorte, âncora, quadro e fim exatos', () => {
  const fx = make(); frame(fx, 0, [ground(50)]); const s = frame(fx, 100, [ground(74)]).steps;       /* toques em 62 e 74, aos 50 e 100 ms */
  assert.deepEqual(s.map((q) => [q.x, q.y, q.frame, q.depth, q.rank]), [[62, 59, 0, 60, 4.5], [74, 62, 0, 60, 4.5]]);
  assert.deepEqual(s[0].blits, [{sx: 0, sy: 40, w: 8, h: 6, dx: 58, dy: 54, sheet: 'effects', tint: null}]);
  const f = (t) => frame(fx, t, [ground(74)]).steps.map((q) => [q.frame, q.blits[0].sx]);
  assert.deepEqual(f(119), [[0, 0], [0, 0]]); assert.deepEqual(f(120), [[1, 8], [0, 0]]); assert.deepEqual(f(329), [[3, 24], [3, 24]]); assert.deepEqual(f(330), [[3, 24]]); assert.deepEqual(f(380), []);
});

test('peças da moita: de onde sai cada recorte, com quadro, miolo ímpar e largura ímpar', () => {
  const p = {...profiles.pessoa, footWidth: 18};
  assert.deepEqual(coverBlits(catalog.covers.moita, p, 1).front, [{sx: 16, sy: 26, w: 6, h: 12, dx: -10, dy: -9}, {sx: 22, sy: 26, w: 4, h: 12, dx: -4, dy: -9}, {sx: 22, sy: 26, w: 4, h: 12, dx: 0, dy: -9}, {sx: 26, sy: 26, w: 6, h: 12, dx: 4, dy: -9}]);
  assert.equal(coverBlits(catalog.covers.moita, p, 0).back[0].sy, 14);
  const odd = edit(catalog.covers.moita, (c) => { c.sizes.forEach((s) => { s.mid = 3; }); }); assert.equal(coverBlits(odd, {...p, footWidth: 15}, 0).bounds.x, -7);
});

test('meia perna arredonda para cima, e a funda é o corpo', () => { assert.equal(waterTarget(rules.shallow, {leg: 9, body: 17}), 5); assert.equal(waterTarget(rules.deep, {leg: 9, body: 17}), 17); assert.equal(waterTarget(rules.ground, {leg: 9, body: 17}), 0); });

test('o corte da água arredonda junto com o pulo', () => { assert.equal(frame(make(), 0, [actor('t', 5, 5, {material: 'deep', jump: .4})]).actors.get('t').cover.cut, 13); });

test('limite do teletransporte: 64 px ainda é andar, um pouco mais já não é', () => {
  for (const [d, n] of [[64, 5], [64.01, 0]]) { const fx = make(); frame(fx, 0, [ground(50)]); assert.equal(frame(fx, 50, [ground(50 + d)]).steps.length, n); }
});

test('fase: três quartos de ciclo num quadro ainda é andar para a frente', () => {
  for (const [p, n] of [[.75, 1], [.76, 0]]) { const fx = make(); frame(fx, 0, [ground(50, {phase: 0})]); assert.equal(frame(fx, 50, [ground(60, {phase: p})]).steps.length, n); }
});

test('ao passar do teto saem os mais antigos, e no teto exato não sai nenhum', () => {
  const run = (maxSteps) => { const fx = make({maxSteps}); frame(fx, 0, [ground(50)]); const f = frame(fx, 100, [ground(98)]); return [f.steps.map((s) => s.id), f.dropped]; };
  assert.deepEqual(run(4), [['t~0', 't~1', 't~2', 't~3'], 0]); assert.deepEqual(run(3), [['t~1', 't~2', 't~3'], 1]); assert.deepEqual(run(0), [[], 4]);
});

test('só vai para a fila o passo que aparece na vista, até o último pixel', () => {
  const map = {id: 'm', layers: []}, bridge = createRenderBridge({map, rules, image: new Soft(1, 1), effectsImage: new Soft(128, 96), createCanvas: (w, h) => new Soft(w, h)});
  const fx = make(); frame(fx, 0, [ground(50)]); const f = frame(fx, 50, [ground(62)]), b = f.steps[0].blits[0], n = (x, y, w = 20, h = 20) => bridge.frame(f).items({x, y, w, h}).length;
  assert.equal(f.steps.length, 1);
  assert.equal(n(b.dx - 20, b.dy), 0); assert.equal(n(b.dx - 19, b.dy), 1); assert.equal(n(b.dx + b.w, b.dy), 0); assert.equal(n(b.dx + b.w - 1, b.dy), 1);
  assert.equal(n(b.dx, b.dy - 20), 0); assert.equal(n(b.dx, b.dy - 19), 1); assert.equal(n(b.dx, b.dy + b.h), 0); assert.equal(n(b.dx, b.dy + b.h - 1), 1);
});

test('altura da escada entre o primeiro e o segundo andar, e pulo informado pelo host', () => {
  const map = {id: 'm', cellSize: 16, levelHeight: 16, levels: [{level: 0, rise: 0}, {level: 1, rise: 32}, {level: 2, rise: 48}]};
  assert.equal(riseAt(map, 24), 40); assert.equal(riseAt(map, 32), 48);
  const a = {id: 't', x: 1, y: 2, level: 0, zOffset: 8, direction: 3, material: 'ground'}, get = (jumps) => inputsFromMotion({mapId: 'm', actor: a, actors: []}, {map, profiles: {t: 'pessoa'}, jumps})[0];
  assert.deepEqual(get({t: 7}), {id: 't', x: 1, y: 2, level: 0, elevation: 16, jump: 7, grounded: false, material: 'ground', direction: 3, profile: 'pessoa', shaded: false});
  assert.equal(get({}).grounded, true); assert.equal(get({}).jump, 0); assert.throws(() => inputsFromMotion({mapId: 'x', actor: a}, {map, profiles: {}}), {code: 'wrong-map'});
});

test('valores bem no limite são aceitos', () => {
  const tight = edit(catalog, (c) => { c.width = 32; c.height = 66; c.steps = {poeira: {...c.steps.poeira, anchor: [8, 6]}, folhas: c.steps.poeira, respingo: c.steps.poeira}; c.steps.folhas.x = 0; c.height = 46; });
  assert.doesNotThrow(() => createFieldEffects({catalog: tight, rules, profiles, shade: [0, 255, 0], maxSteps: 0}));
  assert.throws(() => createFieldEffects({catalog: {...tight, width: 31}, rules, profiles}), {code: 'bad-catalog'}); assert.throws(() => createFieldEffects({catalog: {...tight, height: 45}, rules, profiles}), {code: 'bad-catalog'});
  const p = {...profiles.pessoa, footWidth: 512, leg: 13, body: 13, coverMax: 13, cycle: 2, spread: 256}; assert.doesNotThrow(() => createFieldEffects({catalog, rules, profiles: {p}}));
  assert.throws(() => createFieldEffects({catalog, rules, profiles: {p: {...p, footWidth: 513}}}), {code: 'bad-profile'}); assert.throws(() => createFieldEffects({catalog, rules, profiles: {}}), {code: 'bad-profile'});
  assert.doesNotThrow(() => frame(make(), 0, [actor('t', 32768, -32768)]));
  for (const f of [(c) => { c.covers = null; }, (c) => { c.steps = null; }, (c) => { c.height = 0; }]) assert.throws(() => createFieldEffects({catalog: edit(catalog, f), rules, profiles}), {code: 'bad-catalog'});
  assert.throws(() => createFieldEffects({catalog: edit(catalog, (c) => { c.covers.moita.sizes[1].h = 8; }), rules, profiles}), {code: 'bad-cover'});
  assert.doesNotThrow(() => createFieldEffects({catalog: edit(catalog, (c) => { c.width = 40; c.steps.respingo.frames = 1; c.steps.poeira.frames = 5; c.steps.folhas.frames = 4; }), rules, profiles}));
  for (const n of ['poeira', 'folhas']) assert.throws(() => createFieldEffects({catalog: edit(catalog, (c) => { c.width = 39; c.steps.respingo.frames = 1; c.steps.poeira.frames = n === 'poeira' ? 5 : 4; c.steps.folhas.frames = n === 'folhas' ? 4 : 3; }), rules, profiles}), {code: 'bad-catalog'});
  for (const f of [(q) => { q.p.leg = 0; }, (q) => { q.p.body = 1.5; }, (q) => { q.p.footfalls = []; }]) assert.throws(() => createFieldEffects({catalog, rules, profiles: edit({p}, f)}), {code: 'bad-profile'});
  assert.throws(() => createFieldEffects({catalog, rules: {ground: null}, profiles}), {code: 'bad-rules'});
});

test('passo na diagonal e no alto: posição e profundidade no ponto do toque, não no fim do quadro', () => {
  const fx = make(), at = (x, y) => actor('t', x, y, {material: 'ground', direction: 1, elevation: 32}); frame(fx, 0, [at(50, 60)]);
  const s = frame(fx, 100, [at(65, 80)]).steps;                     /* 25 px na linha: toques aos 12 e 24 */
  assert.deepEqual(s.map((q) => [q.x, q.y, q.depth]), [[59, 69, 102], [62, 80, 111]]);
  assert.equal(frame(fx, 327, [at(65, 80)]).steps.length, 2); assert.equal(frame(fx, 329, [at(65, 80)]).steps.length, 1); assert.equal(frame(fx, 377, [at(65, 80)]).steps.length, 0);   /* nasceram aos 48 e 96 ms */
});

test('com vários atores, o teto tira pela idade e não pelo nome', () => {
  const fx = make({maxSteps: 2}), two = (a, b) => [actor('a', a, 60, {material: 'ground'}), actor('b', b, 60, {material: 'ground'})];
  frame(fx, 0, two(50, 50)); frame(fx, 50, two(50, 63)); frame(fx, 100, two(63, 63)); assert.deepEqual(frame(fx, 110, two(63, 75)).steps.map((s) => s.id).sort(), ['a~0', 'b~1']);
  const same = make({maxSteps: 2}); frame(same, 0, two(50, 50)); assert.deepEqual(frame(same, 100, two(62, 74)).steps.map((s) => s.id).sort(), ['a~0', 'b~1']);   /* dentro do mesmo quadro também */
  const late = make(); frame(late, 5000, two(50, 50)); frame(late, 5100, two(62, 50)); assert.equal(frame(late, 5379, two(62, 50)).steps.length, 1); assert.equal(frame(late, 5380, two(62, 50)).steps.length, 0);
});

test('a mensagem diz quem e por quê', () => {
  assert.throws(() => frame(make(), 0, [ground(1, {jump: -2})]), {message: 'bad-actor: t: jump -2', detail: 't: jump -2'});
  assert.throws(() => frame(make(), 0, [ground(1, {material: 'lava'})]), {message: 'unknown-material: t: "lava"'});
});
