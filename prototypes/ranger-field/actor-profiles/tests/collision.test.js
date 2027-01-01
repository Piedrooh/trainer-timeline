import assert from 'node:assert/strict';
import test from 'node:test';
import {B_LEGACY_FOOTPRINT, B_SIDE_LIMIT, D_RADIUS_LIMIT, companionFootprint} from '../index.js';
import {catalog, needs, pinned} from './helpers.js';

const B = pinned('motion');
const D = pinned('geometry');
const RANCH = {use: 'footprint', from: 'ranch'};
const CIRCLE = {use: 'circle', from: 'ranch'};

test('sem escolha, todo perfil fica na base da FIELD-B-R2, sem raio por espécie', () => {
  const c = catalog();
  for (const key of c.keys()) {
    const {collision} = c.resolve(key);
    assert.deepEqual([collision.kind, collision.origin, collision.radius, collision.reason], ['footprint', 'legacy', null, null]);
    assert.equal(collision.footprint, B_LEGACY_FOOTPRINT);
  }
});

test('a escolha vale do mais específico para o geral: pergunta, perfil, catálogo', () => {
  const c = catalog({collision: {use: 'circle', radius: 7}, overrides: {'0095': {collision: {use: 'circle', radius: 12}}, '38/0001': {}}});
  assert.equal(c.resolve(25).collision.radius, 7);
  assert.equal(c.resolve(95).collision.radius, 12);
  assert.equal(c.resolve('38/0001').collision.radius, 7);
  assert.equal(c.resolve({dex: 95, collision: {use: 'circle', radius: 9}}).collision.radius, 9);
  assert.equal(c.resolve({dex: 95, collision: {use: 'legacy'}}).collision.origin, 'legacy');
  assert.equal(c.resolve(95).collision.radius, 12, 'a pergunta anterior não ficou guardada');
});

test('o que não cabe não é encolhido: volta para a base de sempre e diz o que foi pedido', () => {
  const c = catalog();
  const wide = c.resolve({dex: 717, collision: RANCH});
  assert.deepEqual([wide.collision.origin, wide.collision.reason, wide.collision.asked.left], ['legacy', 'footprint-over-limit', 36.0625]);
  assert.ok(wide.reasons.includes('footprint-over-limit'));
  assert.equal(wide.body.width, c.resolve(717).body.width, 'o corpo continua do mesmo tamanho');
  const far = c.resolve({dex: 1, live: {lw: 250, ch: 100, k: 1}, collision: CIRCLE});
  assert.deepEqual([far.collision.reason, far.collision.asked], ['radius-over-limit', 80]);
  for (const [choice, reason] of [[{use: 'circle', radius: 0}, 'bad-radius'], [{use: 'circle'}, 'bad-radius'], [{use: 'circle', radius: 64.01}, 'radius-over-limit'],
    [{use: 'footprint', left: 5, right: 5, up: 4}, 'bad-footprint'], [{use: 'footprint', left: 5.03, right: 5, up: 4, down: 2}, 'bad-footprint'],
    [{use: 'footprint', left: 8, right: 5, up: 4, down: 2}, 'footprint-over-limit'], [{use: 'circle', from: 'altura'}, 'bad-choice'], [{}, 'bad-choice'], ['circle', 'bad-choice'], [3, 'bad-choice']]) {
    const p = c.resolve({dex: 25, collision: choice});
    assert.deepEqual([p.collision.footprint, p.collision.reason], [B_LEGACY_FOOTPRINT, reason], JSON.stringify(choice));
  }
  assert.equal(c.resolve({dex: 25, collision: {use: 'circle', radius: 64}}).collision.radius, 64);
});

test('quantos corpos de hoje cabem em cada módulo', () => {
  const c = catalog();
  const real = c.keys().filter((k) => c.resolve(k).status === 'real');
  const b = real.filter((k) => c.resolve({dex: k, collision: RANCH}).collision.reason === null);
  const d = real.filter((k) => c.resolve({dex: k, collision: CIRCLE}).collision.reason === null);
  assert.deepEqual([real.length, b.length, d.length], [1042, 383, 1042]);
});

test('a base tirada do rancho cobre os pontos que o rancho confere, arredondando para fora em até 1/16 px', () => {
  const c = catalog();
  for (const key of c.keys()) {
    const p = c.resolve({dex: key, collision: RANCH});
    const f = p.collision.reason ? p.collision.asked : p.collision.footprint;
    for (const [side, want] of [[f.left, p.ranch.radius], [f.right, p.ranch.radius], [f.up, p.ranch.radius * .6]]) assert.ok(side >= want - 1e-9 && side - want < 1 / 16, key);
  }
});

test('limites e base padrão são os do código real da FIELD-B e da FIELD-D', needs(B, D), async () => {
  const {DEFAULT_FOOTPRINT, readFootprint} = await B.load('src/collision.js');
  const {MAX_RADIUS, clearanceAt, createWorld} = await D.load('index.js');
  assert.deepEqual({...B_LEGACY_FOOTPRINT}, {...DEFAULT_FOOTPRINT});
  assert.equal(D_RADIUS_LIMIT, MAX_RADIUS);
  const side = (n) => ({left: n, right: 1, up: 1, down: 1});
  assert.doesNotThrow(() => readFootprint(side(B_SIDE_LIMIT - 1 / 16)));
  assert.throws(() => readFootprint(side(B_SIDE_LIMIT)));
  const c = catalog();
  const world = createWorld({width: 256, height: 256});
  for (const key of c.keys()) {
    readFootprint(c.resolve({dex: key, collision: RANCH}).collision.footprint);
    const {radius} = c.resolve({dex: key, collision: CIRCLE}).collision;
    assert.equal(clearanceAt(world, {radius}, {x: 128, y: 128}).fits, true, key);
  }
});

test('companheiro maior que o treinador: a FIELD-B recusa, e o módulo devolve a base do treinador', needs(B), async () => {
  const {createField} = await B.load('index.js');
  const maps = ['campo-prova', 'casa-prova'].map((n) => B.json('fixtures/' + n + '.json'));
  const open = (footprint) => createField({maps, start: {mapId: 'campo-prova', x: 184, y: 136, direction: 0}, player: {id: 'trainer'}, companion: {id: 'companion', footprint}});
  const c = catalog();
  const big = c.resolve({dex: 25, collision: RANCH}).collision;
  const small = c.resolve({dex: 425, collision: RANCH}).collision;
  assert.throws(() => open(big.footprint), {code: 'bad-footprint'});
  assert.deepEqual([companionFootprint(big).reason, companionFootprint(small).reason], ['companion-over-trainer', null]);
  for (const key of c.keys()) open(companionFootprint(c.resolve({dex: key, collision: RANCH}).collision).footprint);
  assert.equal(companionFootprint(c.resolve({dex: 25, collision: CIRCLE}).collision).reason, 'circle-not-in-field-b');
});
