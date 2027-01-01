import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CatalogError, compileCatalog, createBattleEngine, effectiveness} from '../index.js';
import {catalog, moves} from '../fixtures/synthetic.js';

const edit = (change) => { const c = structuredClone(catalog); change(c); return c; };
const problem = (change) => {
  try { compileCatalog(edit(change)); } catch (error) { assert.ok(error instanceof CatalogError); return error.problems.map((p) => `${p.path}:${p.code}`); }
  return [];
};

test('catálogo bom é copiado e congelado', () => {
  const raw = structuredClone(catalog);
  const compiled = compileCatalog(raw);
  raw.moves.toco.power = 999;
  assert.equal(compiled.moves.toco.power, 40);
  assert.throws(() => { compiled.moves.toco.power = 1; }, TypeError);
});

test('a impressão digital muda com qualquer número e não com a ordem das chaves', () => {
  const base = compileCatalog(catalog).fingerprint;
  assert.notEqual(compileCatalog(edit((c) => { c.moves.toco.power = 41; })).fingerprint, base);
  const flipped = {...catalog, moves: Object.fromEntries(Object.entries(moves).reverse())};
  assert.equal(compileCatalog(flipped).fingerprint, base);
});

test('dado faltando ou inventado recusa o catálogo inteiro', () => {
  const cases = {
    'source:missing-source': (c) => { delete c.source; },
    'moves:missing': (c) => { c.moves = {}; },
    'typechart.normal.luz:unknown-type': (c) => { c.typechart.normal.luz = 2; },
    'typechart.normal.ghost:bad-multiplier': (c) => { c.typechart.normal.ghost = 1.3; },
    'moves.toco.type:unknown-type': (c) => { c.moves.toco.type = 'luz'; },
    'moves.toco.power:bad-power': (c) => { c.moves.toco.power = null; },
    'moves.toco.pp:bad-pp': (c) => { c.moves.toco.pp = 12; },
    'moves.toco.accuracy:bad-accuracy': (c) => { c.moves.toco.accuracy = 0; },
    'moves.toco.priority:bad-priority': (c) => { c.moves.toco.priority = 9; },
    'moves.toco.recarga:unknown-field': (c) => { c.moves.toco.recarga = 1; },
    'moves.desespero.powerRule:unknown-power-rule': (c) => { c.moves.desespero.powerRule = 'sorte'; },
    'moves.desespero.power:power-and-rule': (c) => { c.moves.desespero.power = 40; },
    'moves.afia.power:status-with-power': (c) => { c.moves.afia.power = 10; },
    'moves.afia.effects:status-without-effect': (c) => { c.moves.afia.effects = []; },
    'moves.afia.effects.0.stats.sorte:unknown-stat': (c) => { c.moves.afia.effects[0].stats = {sorte: 1}; },
    'moves.espelho.unsupported:missing-reason': (c) => { c.moves.espelho.unsupported = true; },
    'species.comum.types:bad-types': (c) => { c.species.comum.types = ['normal', 'normal']; },
    'species.comum.weight:bad-weight': (c) => { delete c.species.comum.weight; },
    'species.comum.learnset:unknown-move:voar': (c) => { c.species.comum.learnset.push('voar'); }
  };
  for (const [expected, change] of Object.entries(cases)) assert.ok(problem(change).includes(expected), `${expected} em ${problem(change)}`);
});

test('efeito que o núcleo não sabe executar nunca é ignorado', () => {
  assert.deepEqual(problem((c) => { c.moves.toxina.effects[0].status = 'sleep'; }), ['moves.toxina.effects.0.status:unsupported-status']);
  assert.deepEqual(problem((c) => { c.moves.toco.effects = [{do: 'heal', chance: 50}]; }), ['moves.toco.effects.0:unknown-effect']);
  assert.deepEqual(problem((c) => { delete c.moves.trava.effects[0].chance; }), ['moves.trava.effects.0.chance:missing-chance']);
  assert.deepEqual(problem((c) => { c.moves.trava.effects[0].turns = 3; }), ['moves.trava.effects.0.turns:unknown-field']);
});

test('todos os problemas vêm de uma vez', () => {
  assert.equal(problem((c) => { c.moves.toco.type = 'x'; c.moves.brasa.pp = 1; c.species.vulto.types = []; }).length, 3);
});

test('tabela de tipos: dobro, metade, quatro vezes, um quarto, neutro e zero', () => {
  const c = compileCatalog(catalog);
  assert.equal(effectiveness(c, 'electric', ['water', 'flying']), 4);
  assert.equal(effectiveness(c, 'grass', ['flying', 'poison']), 0.25);
  assert.equal(effectiveness(c, 'water', ['fire', 'ground']), 4);
  assert.equal(effectiveness(c, 'electric', ['water', 'ground']), 0);
  assert.equal(effectiveness(c, 'grass', ['water', 'flying']), 1);
  assert.equal(effectiveness(c, 'normal', ['normal']), 1);
});

test('o motor exige regra conhecida e sorteador completo', () => {
  assert.throws(() => createBattleEngine({catalog}), TypeError);
  assert.throws(() => createBattleEngine({catalog, rules: 'constructor'}), TypeError);
  assert.throws(() => createBattleEngine({catalog, rules: 'champions', random: {id: 'x'}}), TypeError);
  const whole = {id: 'x', start: () => 0, roll: (state) => ({value: 0, state})};
  for (const key of Object.keys(whole)) assert.throws(() => createBattleEngine({catalog, rules: 'champions', random: {...whole, [key]: undefined}}), TypeError, key);
});
