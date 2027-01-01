/* Revisão R1: o efeito não repete o nome, a composição vale só para o quadro e a pose de agora, e a configuração não muda por baixo. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRenderBridge, inputsFromMotion} from '../index.js';
import {actor, catalog, frame, make, profiles, rules} from './apoio.js';
import {openField} from './campo.js';

const F = await openField(), {who, map, atlas, A} = F, view = {x: 0, y: 0, w: map.width, h: map.height};
const list = (actors, extra) => A.buildDrawList({map, atlas, state: F.state(actors), view, extra});
const same = (a, b) => Buffer.compare(Buffer.from(a.canvas.data.buffer), Buffer.from(b.canvas.data.buffer)) === 0;
/** Anda 15 px e solta ao menos uma poeira. */
const stroll = (fx, t, o = {}) => { let f; for (let k = 0; k < 6; k++) f = fx.update({mapId: 'm', ...o, time: t + k * 16, actors: [actor('trainer', 100 + k * 3, 100)]}); return f; };

test('sair, voltar e andar de novo antes de a poeira sumir: dois efeitos vivos, dois nomes', () => {
  const fx = make(), a = stroll(fx, 0).steps.map((s) => s.id); assert.ok(a.length);
  const out = frame(fx, 82, []); assert.deepEqual(out.steps.map((s) => s.id), a, 'a poeira que já caiu continua, com o mesmo nome');
  const b = stroll(fx, 84).steps.map((s) => s.id); assert.ok(b.length > a.length); assert.equal(new Set(b).size, b.length, b.join());
});

test('o nome nunca se repete: saída, troca de mapa, de conta, teletransporte, teto e reset, com o mesmo id de ator', () => {
  const fx = make({maxSteps: 6}), born = new Map(); let t = 0, n = 0;
  const walk = (session, mapId, ids) => { for (let k = 0; k < 9; k++) { const f = fx.update({session, mapId, time: t += 16, actors: ids.map((id, i) => actor(id, 100 + k * 5 + i, 100, {material: 'ground'}))});
    assert.equal(new Set(f.steps.map((s) => s.id)).size, f.steps.length); for (const s of f.steps) { const key = [n, s.x, s.y, s.effect].join(); if (born.has(s.id)) assert.equal(born.get(s.id).split(',').slice(1).join(), key.split(',').slice(1).join()); else born.set(s.id, key); } } n++; };
  for (let round = 0; round < 5; round++) { walk('ana', 'm', ['trainer', 'par']); walk('ana', 'm', []); walk('ana', 'm', ['trainer']); walk('ana', 'outro', ['trainer', 'par']); walk('bia', 'outro', ['trainer']); walk('ana', 'm', ['trainer']); if (round % 2) { fx.reset(); t = 0; } }
  assert.ok(born.size > 60, String(born.size));
});

test('conta nova no mesmo mapa, com os mesmos ids: nada da anterior aparece, nem na volta', () => {
  const fx = make(), old = stroll(fx, 0, {session: 'ana'}); assert.ok(old.steps.length);
  const at = (session, time, x) => fx.update({session, mapId: 'm', time, actors: [actor('trainer', x, 100, {material: 'shallow'})]});
  const bia = at('bia', 90, 117); assert.deepEqual([bia.steps.length, bia.actors.get('trainer').walked, bia.actors.get('trainer').phase, bia.actors.get('trainer').cover.cut], [0, 0, 0, 4]);
  const back = at('ana', 95, 117); assert.equal(back.steps.length, 0); assert.equal(back.actors.get('trainer').walked, 0);
});

test('encaixe recusa quadro de outra sessão, atrasado, copiado, de outra instância e de antes do reset', () => {
  const {fx, bridge} = F.open(), other = F.open(), q = who('t', 90, 220), up = (time, session, k = fx) => k.update({...F.input([q], time), ...(session ? {session} : {})});
  const a = up(0, 'ana'); assert.throws(() => bridge.frame(a), {code: 'wrong-session'}); assert.throws(() => bridge.frame(a, 'bia'), {code: 'wrong-session'}); assert.doesNotThrow(() => list([q], bridge.frame(a, 'ana')));
  const held = bridge.frame(a, 'ana'), b = up(16, 'ana'); assert.throws(() => bridge.frame(a, 'ana'), {code: 'stale-frame'}); assert.throws(() => list([q], held), {code: 'stale-frame'}, 'o encaixe guardado também vence');
  assert.throws(() => bridge.frame({...b}, 'ana'), {code: 'stale-frame'}); assert.throws(() => bridge.frame(up(16, 'ana', other.fx), 'ana'), {code: 'stale-frame'}); assert.throws(() => bridge.frame(null), {code: 'stale-frame'});
  fx.reset(); assert.throws(() => bridge.frame(b, 'ana'), {code: 'stale-frame'}); assert.doesNotThrow(() => bridge.frame(up(0)));
});

test('quadro de outra pose não é desenhado: a tela anterior fica, e a moita nunca sai do pé', () => {
  const k = F.open(), then = who('t', 90, 220), now = {...who('t', 120, 210)};
  for (const [o, label] of [[{x: 120, y: 210}, 'lugar'], [{x: 91}, 'um pixel'], [{y: 219}, 'um pixel'], [{jump: 6}, 'pulo'], [{level: 1}, 'andar'], [{id: 'outro'}, 'ator']]) {
    const f = k.bridge.frame(k.fx.update(F.input([then], 0))); assert.throws(() => list([{...then, ...o}], f), {name: 'FieldEffectsError', code: 'pose-mismatch'}, label);
  }
  const f = k.bridge.frame(k.fx.update(F.input([then], 0))); assert.throws(() => list([then, who('b', 200, 160)], f), {code: 'pose-mismatch'}); assert.doesNotThrow(() => list([{...then, x: 90.3}], f), 'mesmo pixel, mesma tela');
  const two = k.bridge.frame(k.fx.update(F.input([then, who('b', 200, 160)], 0))); assert.throws(() => list([then], two), {code: 'pose-mismatch'});

  const canvas = new (F.fxImage.constructor)(240, 160), r = A.createFieldRenderer({canvas, map, atlas, image: F.image, createCanvas: (w, h) => new (F.fxImage.constructor)(w, h)}), camera = {x: 20, y: 130, zoom: 1};
  const shown = k.fx.update(F.input([then], 16)); r.render(F.state([then], camera), {extra: k.bridge.frame(shown)}); const kept = canvas.data.slice(); assert.ok(kept.some((v) => v));
  assert.throws(() => r.render(F.state([now], camera), {extra: k.bridge.frame(shown)}), {code: 'pose-mismatch'}); assert.deepEqual(canvas.data, kept);
  const fresh = r.render(F.state([now], camera), {extra: k.bridge.frame(k.fx.update(F.input([now], 32)))}).list.find((i) => i.id === 't'); assert.equal(fresh.blits[0].dx, 120 - 8);
});

test('retrato que chega atrasado é recusado sem mexer no que está valendo; sessão nova pode começar o relógio de novo', () => {
  const fx = make(), g = (time, x, session, mapId = 'm') => fx.update({session, mapId, time, actors: [actor('t', x, 60, {material: 'ground'})]});
  g(100, 50, 'ana'); const good = g(116, 63, 'ana'); assert.throws(() => g(108, 57, 'ana'), {code: 'late-input'}); assert.throws(() => g(108, 57, 'ana', 'outro'), {code: 'late-input'});
  assert.equal(fx.isCurrent(good), true); assert.equal(good.steps.length, 1); assert.deepEqual(g(116, 63, 'ana').steps, good.steps);
  assert.doesNotThrow(() => g(0, 50, 'bia')); fx.reset(); assert.doesNotThrow(() => g(0, 50, 'bia'));
  for (const session of ['', 7, {}]) assert.throws(() => g(500, 50, session), {code: 'bad-input'});
});

test('mexer na configuração depois não muda nada, e a que está em uso não aceita mudança', () => {
  const own = {catalog: structuredClone(catalog), rules: structuredClone(rules), profiles: structuredClone(profiles), shade: [200, 200, 200]}, a = make(own), b = make({shade: [200, 200, 200]});
  const run = (fx, t) => frame(fx, t, [actor('t', 50 + t / 2, 60, {shaded: true}), actor('v', 90, 60 + t / 2, {material: 'ground', profile: 'grande'}), actor('w', 9, 9, {material: 'shallow'})]);
  run(a, 0); run(b, 0);
  own.rules.grass = {cover: 'none'}; own.rules.ground.stepEffect = 'nada'; own.rules.shallow.submerge = 'body'; own.profiles.pessoa.footWidth = 200; own.profiles.pessoa.accepts.cover = false; own.profiles.grande.footfalls.length = 0;
  own.catalog.covers.moita.sizes[1].h = 99; own.catalog.steps.poeira.frameMs = NaN; own.catalog.steps.folhas.anchor[0] = 77; own.shade[0] = 0; delete own.profiles.grande;
  for (let t = 16; t < 400; t += 16) assert.deepEqual(run(a, t), run(b, t));
  assert.throws(() => { a.rules.grass.cover = 'none'; }, TypeError); assert.throws(() => { a.rules.lava = {}; }, TypeError);
  assert.throws(() => make({rules: {...rules, ground: {cover: 'none', f() {}}}}), {code: 'bad-config'});
  const plan = {above: [], layers: {}, levels: {}}, {fx} = F.open(), bridge = createRenderBridge({effects: fx, map, image: F.image, effectsImage: F.fxImage, plan, createCanvas: () => null}), two = [who('a', 180, 150), who('b', 184, 160)];
  plan.above.push('a'); const ids = list(two, bridge.frame(fx.update(F.input(two, 0)))).filter((i) => i.kind === 'actor').map((i) => i.id); assert.deepEqual(ids, ['a', 'b']);
});

test('o quadro devolvido não muda quando chega o próximo', () => {
  const fx = make(), a = stroll(fx, 0), copy = structuredClone(a); stroll(fx, 100); fx.reset(); assert.deepEqual(a, copy);
  assert.throws(() => { a.actors.get('trainer').pose.x = 1; }, TypeError); assert.throws(() => { a.session = 'x'; }, TypeError);
});

test('quem voa não é cortado pela água, não ganha anéis e mantém a sombra, na rasa e na funda; quem anda segue a FIELD-A', () => {
  const S = atlas.sprites.exploradora, k = F.open(); let t = 0;
  for (const [x, y] of [[396, 252], [330, 230], [318, 226]]) for (const jump of [0, 3, 9, 30]) {
    const fly = who('t', x, y, {profile: 'voador', jump}), walk = who('t', x, y, {jump}), plain = list([walk], null).find((i) => i.id === 't');
    const l = list([fly], k.bridge.frame(k.fx.update(F.input([fly], t++)))), it = l.find((i) => i.id === 't'); assert.equal(k.fx.update(F.input([fly], t)).actors.get('t').cover, null);
    assert.deepEqual([it.cut, it.wet, it.blits.length, it.body.h, it.body.dy], [0, false, 1, S.frame[1], y - S.anchor[1] - jump], [x, y, jump].join());
    const under = (q) => q.find((i) => i.id === 'sombra:chao').blits.some((b) => Math.abs(b.dx + b.w / 2 - x) <= 1 && Math.abs(b.dy + b.h / 2 - y) <= 4); assert.equal(under(l), true, 'a sombra fica na água, sob o pé');
    const o = F.around(fly, 80), {canvas, info} = F.draw([fly], o); for (const p of F.bodyOf(info.list.find((i) => i.id === 't'))) assert.equal(canvas.rgb(p.x - o.camera.x, p.y - o.camera.y), p.color[0] * 65536 + p.color[1] * 256 + p.color[2], 'corpo inteiro na tela');
    const w = list([walk], k.bridge.frame(k.fx.update(F.input([walk], t++)))).find((i) => i.id === 't'); assert.deepEqual(w, plain);
  }
  assert.ok(list([who('t', 396, 252)], null).find((i) => i.id === 't').cut >= 12, 'a contraprova: sem o encaixe a FIELD-A corta o corpo na funda');
});

test('perfil que recusa cobertura não recebe nenhuma: nem moita, nem folha pintada, nem água', () => {
  for (const material of Object.keys(rules)) assert.equal(frame(make(), 0, [actor('t', 5, 5, {material, profile: 'voador'})]).actors.get('t').cover, null, material);
  const q = who('t', 90, 220, {profile: 'voador'}), o = F.around(q); assert.ok(same(F.draw([q], o), F.draw([q], {...o, effects: false})));
});

test('a mesma pessoa no mesmo retrato da FIELD-B passa; o retrato seguinte com o quadro de antes, não', () => {
  const m = {id: map.id, cellSize: 16, levelHeight: 16, levels: [{level: 0, rise: 0}, {level: 1, rise: 32}]}, {fx, bridge} = F.open();
  const snap = (x) => ({mapId: map.id, actor: {id: 't', x, y: 220.4, level: 0, zOffset: 0, direction: 2, material: 'tallGrass'}, actors: []}), body = (s) => list([{...s.actor, sprite: 'exploradora', jump: 0}], bridge.frame(f));
  const f = fx.update({mapId: map.id, time: 0, actors: inputsFromMotion(snap(90.2), {map: m, profiles: {t: 'pessoa'}})}); assert.doesNotThrow(() => body(snap(90.2))); assert.throws(() => body(snap(91.3)), {code: 'pose-mismatch'});
});

test('pose com fração: vale o mesmo arredondamento da FIELD-A, no lugar e no pulo', () => {
  const {fx, bridge} = F.open(); let t = 0;
  for (const [x, y, jump] of [[90.5, 220.5, 0], [90.49, 220.51, .5], [90.6, 219.6, 6.5], [90.1, 220.9, 6.49], [90.9, 220.2, 7.8]]) { const q = who('t', x, y, {jump}); assert.doesNotThrow(() => list([q], bridge.frame(fx.update(F.input([q], t++)))), [x, y, jump].join()); }
});

test('nascidos no mesmo instante, o teto tira pela ordem em que saíram', () => {
  const fx = make({maxSteps: 2}), all = (x) => ['a', 'b', 'c', 'd'].map((id) => actor(id, x, 60, {material: 'ground'})); frame(fx, 0, all(50)); assert.deepEqual(frame(fx, 50, all(62)).steps.map((s) => s.id), ['c~2', 'd~3']);
});
