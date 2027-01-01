import test from 'node:test';
import assert from 'node:assert/strict';
import {checkExclusive, createFieldEffects, createRenderBridge, createTints} from '../index.js';
import {actor, catalog, frame, make, profiles, rules} from './apoio.js';

const clone = (v) => structuredClone(v), edit = (v, f) => { const c = clone(v); f(c); return c; };
const build = (o) => () => createFieldEffects({catalog, rules, profiles, ...o});

test('ator inválido é recusado com o motivo', () => {
  for (const [o, code] of [[{x: NaN}, 'bad-actor'], [{y: Infinity}, 'bad-actor'], [{x: 1e9}, 'bad-actor'], [{level: .5}, 'bad-actor'], [{elevation: undefined}, 'bad-actor'], [{elevation: -1}, 'bad-actor'], [{jump: -1}, 'bad-actor'], [{jump: undefined}, 'bad-actor'], [{grounded: 1}, 'bad-actor'],
    [{shaded: undefined}, 'bad-actor'], [{direction: 8}, 'bad-actor'], [{direction: 1.5}, 'bad-actor'], [{phase: NaN}, 'bad-actor'], [{id: ''}, 'bad-actor'],
    [{material: 'lava'}, 'unknown-material'], [{material: 'constructor'}, 'unknown-material'], [{profile: '__proto__'}, 'unknown-profile'], [{profile: undefined}, 'unknown-profile']]) assert.throws(() => frame(make(), 0, [{...actor('t', 1, 1), ...o}]), {name: 'FieldEffectsError', code}, JSON.stringify(o));
  assert.throws(() => frame(make(), 0, [actor('t', 1, 1), actor('t', 2, 2)]), {code: 'duplicate-id'});
  for (const q of [null, {}, {mapId: 'm', time: -1, actors: []}, {mapId: 'm', time: NaN, actors: []}, {mapId: 'm', time: 0}, {mapId: '', time: 0, actors: []}]) assert.throws(() => make().update(q), {code: 'bad-input'});
});

test('entrada ruim não deixa meio quadro: o próximo quadro bom sai como se ela não tivesse vindo', () => {
  const a = make(), b = make(), at = (fx, t, x) => frame(fx, t, [actor('a', x, 60, {material: 'ground'}), actor('t', x, 60)]);
  at(a, 0, 50); at(b, 0, 50);
  assert.throws(() => frame(a, 16, [actor('a', 60, 60, {material: 'ground'}), actor('t', NaN, 60)]));
  assert.deepEqual(at(a, 32, 63), at(b, 32, 63));
});

test('catálogo, regras, perfis e limites ruins param na montagem', () => {
  const c = (f) => ({catalog: edit(catalog, f)}), r = (f) => ({rules: edit(rules, f)}), p = (f) => ({profiles: edit(profiles, f)});
  for (const [o, code] of [[c((q) => { q.schemaVersion = 2; }), 'bad-catalog'], [c((q) => { q.width = 20; }), 'bad-catalog'], [c((q) => { q.covers.moita.sizes[1].h = 99; }), 'bad-catalog'], [c((q) => { q.covers.moita.sizes.reverse(); }), 'bad-cover'], [c((q) => { q.covers.moita.pace = 0; }), 'bad-cover'],
    [c((q) => { q.covers.moita.sizes[0].base = 7; }), 'bad-cover'], [c((q) => { q.covers.moita.sizes = []; }), 'bad-cover'], [c((q) => { q.steps.poeira.frameMs = 0; }), 'bad-step'], [c((q) => { q.steps.poeira.anchor = [9, 0]; }), 'bad-step'],
    [r((q) => { q.grass.cover = 'mato'; }), 'bad-rules'], [r((q) => { delete q.grass.coverEffect; }), 'bad-rules'], [r((q) => { q.ground.coverEffect = 'moita'; }), 'bad-rules'], [r((q) => { q.grass.coverEffect = 'toString'; }), 'unknown-effect'], [r((q) => { q.ground.stepEffect = 'nada'; }), 'unknown-effect'],
    [r((q) => { delete q.deep.submerge; }), 'bad-rules'], [r((q) => { q.ground.submerge = 'legs'; }), 'bad-rules'], [{rules: {}}, 'bad-rules'],
    [p((q) => { q.pessoa.footWidth = 0; }), 'bad-profile'], [p((q) => { q.pessoa.coverMax = 14; }), 'bad-profile'], [p((q) => { q.pessoa.cycle = 1; }), 'bad-profile'], [p((q) => { q.pessoa.footfalls = [.5, .5]; }), 'bad-profile'], [p((q) => { q.pessoa.footfalls = [1]; }), 'bad-profile'],
    [p((q) => { q.pessoa.body = 3; }), 'bad-profile'], [p((q) => { q.pessoa.spread = -1; }), 'bad-profile'], [p((q) => { delete q.pessoa.accepts.water; }), 'bad-profile'], [{maxTravel: 0}, 'bad-limit'], [{maxSteps: 1.5}, 'bad-limit']]) assert.throws(build(o), {name: 'FieldEffectsError', code}, JSON.stringify(o).slice(0, 80));
});

test('folha pintada onde o material já liga a moita é recusada, com a célula', () => {
  const map = (ch) => ({layers: [{id: 'capim', role: 'strips', level: 0, rows: ['..', '.a']}], materials: {legend: {g: 'grass', p: 'painted'}, levels: {0: ['gg', 'g' + ch]}}});
  assert.doesNotThrow(() => checkExclusive(map('p'), rules));
  assert.throws(() => checkExclusive(map('g'), rules), (e) => e.code === 'double-cover' && /célula 1,1/.test(e.message));
});

test('encaixe: mapa trocado e imagem ausente não passam', () => {
  const map = {id: 'm', layers: []}, effects = make(), base = {effects, map, image: {}, effectsImage: {}, createCanvas: () => null};
  assert.throws(() => createRenderBridge(base).frame(frame(effects, 0, [], 'outro')), {code: 'wrong-map'}); assert.throws(() => createRenderBridge({...base, effects: undefined}), {code: 'bad-effects'});
  assert.throws(() => createRenderBridge({...base, effectsImage: null}), {code: 'bad-image'}); assert.throws(() => createTints({}), {code: 'bad-tints'});
});
