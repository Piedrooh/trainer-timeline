/* Bordas que só apareceram ao estragar o código de propósito, uma regra por vez. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {FORMATS, HISTORY_LIMIT, SAVE_VERSION, STATS, applyChange, blankRecord, checkFormat, defineFormat, exportProfile, openTraining, previewChange, storageKey} from '../index.js';
import {A, ESTRITA, MAX, MemoryLocks, MemoryStorage, cards, change, especies, open, six} from './helpers.js';

const CHAMPIONS = FORMATS['champions-nv50'], SERIE = FORMATS['serie-nv50'];
const apply = (over, record = blankRecord()) => applyChange(record, change({rev: record.rev, ...over}));
const training = (over) => ({scope: A, pokemonId: cards.faisca.id, rev: 0, ivs: {...MAX}, hyper: [], ev: six(), sp: six(), ...over});
const opens = (pokemon, over) => {
  const storage = new MemoryStorage();
  storage.data.set(storageKey(A), JSON.stringify({version: 1, scope: A, pokemon, ...over}));
  return openTraining({storage, locks: new MemoryLocks(), scope: A}).reason ?? 'ok';
};
const entry = (over) => ({rev: 1, eventId: 'e1', type: 'set', target: 'ev', before: [0, 0, 0, 0, 0, 0], after: [4, 0, 0, 0, 0, 0], ...over});
const record = (over, line) => ({rev: 1, ivs: null, hyper: [0, 0, 0, 0, 0, 0], ev: [4, 0, 0, 0, 0, 0], sp: [0, 0, 0, 0, 0, 0], history: [entry(line)], ...over});

test('números combinados do contrato', () => {
  assert.deepEqual([SAVE_VERSION, HISTORY_LIMIT, storageKey('x')], [1, 10, 'pokeranch-training-v1:x']);
});

test('tamanho dos IDs: conta até 128, Pokémon e evento até 64, e uma letra serve', () => {
  for (const [field, max] of [['scope', 128], ['pokemonId', 64], ['eventId', 64]]) {
    for (const size of [1, max]) assert.equal(apply({[field]: 'x'.repeat(size)}).ok, true, field + size);
    assert.equal(apply({[field]: 'x'.repeat(max + 1)}).reason, 'invalid-event');
  }
});

test('um valor bom ao lado de um ruim não passa', () => {
  assert.equal(apply({values: {attack: 4, sorte: 1}}).reason, 'invalid-values');
  assert.equal(apply({values: {attack: 4, speed: -4}}).reason, 'invalid-values');
  assert.equal(apply({type: 'set', values: {...six(4), speed: undefined}}).reason, 'invalid-values');
  const {speed, ...five} = six(4);
  assert.equal(apply({type: 'set', values: {...five, sorte: speed}}).reason, 'invalid-values');
  class Pontos { constructor() { this.attack = 4; } }
  assert.equal(apply({values: new Pontos()}).reason, 'invalid-values');
});

test('os seis IVs podem ser treinados de uma vez', () => {
  const done = apply({type: 'hyper', target: 'hyper', values: [...STATS]});
  assert.deepEqual(done.record.hyper, [1, 1, 1, 1, 1, 1]);
});

test('a prévia diz ok, e a última revisão possível não dá a volta', () => {
  assert.deepEqual(previewChange(blankRecord(), change()), {ok: true, target: 'ev', before: six(), after: six(0, 4), lowers: [], needsConfirm: false, confirm: null});
  assert.equal(apply({}, {...blankRecord(), rev: Number.MAX_SAFE_INTEGER}).reason, 'revision-limit');
});

test('save coerente, mas fora dos limites, não abre', () => {
  const both = (target, after, type = 'set') => record({ev: [0, 0, 0, 0, 0, 0], [target]: after}, {type, target, after});
  assert.equal(opens({p: record()}), 'ok');
  assert.equal(opens({p: both('ev', [252, 252, 6, 0, 0, 0])}), 'ok');
  for (const bad of [both('ev', [252, 252, 7, 0, 0, 0]), both('ev', [253, 0, 0, 0, 0, 0]), both('sp', [33, 0, 0, 0, 0, 0]), both('sp', [32, 32, 3, 0, 0, 0]), both('hyper', [2, 0, 0, 0, 0, 0], 'hyper'),
    both('ev', ['4', 0, 0, 0, 0, 0]), both('sp', [4, 0, 0, 0, 0, 0], 'ivs'), record({}, {type: 5}), record({}, {type: 'toString'}), record({}, {before: [4, 0, 0, 0, 0, 0]}), record({rev: 1.5}), record({rev: '1'})]) {
    assert.equal(opens({p: bad}), 'corrupt-save', JSON.stringify(bad));
    assert.equal(opens({bom: record(), p: bad}), 'corrupt-save');
  }
  /* histórico cheio: o que saiu dele ainda é conferido pelos limites, e cada linha também */
  const long = (over, line = {}) => ({rev: 30, ivs: null, hyper: [0, 0, 0, 0, 0, 0], sp: [0, 0, 0, 0, 0, 0], ev: [40, 0, 0, 0, 0, 0], ...over,
    history: Array.from({length: 10}, (_, i) => entry({rev: 21 + i, eventId: 'e' + i, before: [4 * i, 0, 0, 0, 0, 0], after: [4 * i + 4, 0, 0, 0, 0, 0], ...(i ? {} : line)}))});
  assert.equal(opens({p: long()}), 'ok');
  assert.equal(opens({p: long({sp: [32, 32, 2, 0, 0, 0], ivs: [0, 1, 2, 3, 4, 31]})}), 'ok');
  for (const bad of [long({sp: [32, 32, 3, 0, 0, 0]}), long({hyper: [2, 0, 0, 0, 0, 0]}), long({ivs: [32, 0, 0, 0, 0, 0]}), long({}, {before: [-1, 0, 0, 0, 0, 0]}), long({}, {before: null}), long({}, {before: [4, 0, 0, 0, 0, 0]}), long({}, {type: 'ivs', target: 'ivs', before: [1, 1, 1, 1, 1, 1], after: null}), long({rev: 31})]) assert.equal(opens({p: bad}), 'corrupt-save');
});

test('formato inválido e treino inválido também param o checkFormat', () => {
  assert.deepEqual(checkFormat(null, null), {ok: false, reason: 'invalid-format'});
  assert.deepEqual(checkFormat(CHAMPIONS, {}), {ok: false, reason: 'invalid-training'});
  assert.deepEqual(checkFormat(CHAMPIONS, null), {ok: true, problems: []});
  assert.deepEqual(checkFormat(SERIE, training()), {ok: true, problems: []});
  for (const over of [{scope: 'a/b'}, {pokemonId: 'a b'}, {rev: -1}, {rev: 0.5}]) assert.equal(checkFormat(CHAMPIONS, training(over)).reason, 'invalid-training');
});

test('formato: bordas do id, do nível e da vida fixa', () => {
  const make = (over) => defineFormat({...ESTRITA, ...over});
  for (const over of [{id: 'x'.repeat(64)}, {level: 1}, {level: 100}, {fixedHpAsBase: 1}, {fixedHpAsBase: 255}]) assert.ok(make(over));
  for (const over of [{id: 'x'.repeat(65)}, {id: 5}, {fixedHpAsBase: 256}, {points: {system: 'ev', perStat: 252, total: 510, bonus: 1}}]) assert.throws(() => make(over), /invalid-format/);
});

test('textos do card no tamanho máximo que o beta aceita', () => {
  const card = {...cards.faisca, species: 'x'.repeat(100), nickname: 'x'.repeat(100), form: 'x'.repeat(32)};
  const go = (over) => exportProfile({format: CHAMPIONS, scope: A, card: {...card, ...over}, species: {...especies.brasinha, species: card.species, form: card.form}});
  assert.equal(go({}).ok, true);
  for (const over of [{species: 'x'.repeat(101)}, {nickname: 'x'.repeat(101)}, {form: 'x'.repeat(33)}]) assert.equal(go(over).reason, 'invalid-card');
});

test('host mal montado: sem getItem, sem setItem, ou trava que falha depois de gravar', async () => {
  const noop = () => null;
  for (const storage of [{getItem: noop}, {setItem: noop}]) assert.equal(openTraining({storage, scope: A}).reason, 'storage-unavailable');
  const broken = {request: async (name, options, task) => { await task({name}); throw new Error('trava caiu'); }};
  const {session, storage} = open(A, new MemoryStorage(), broken);
  /* já gravou: o erro sobe, em vez de fingir que nada aconteceu */
  await assert.rejects(session.dispatch(change({eventId: 'um-so'})), /trava caiu/);
  assert.deepEqual(open(A, storage).session.training(cards.faisca.id).ev, six(0, 4));
});

test('texto grande demais no armazenamento não é nem lido como save', () => {
  const storage = new MemoryStorage();
  storage.data.set(storageKey(A), JSON.stringify({version: 1, scope: A, pokemon: {}}) + ' '.repeat(2000000));
  assert.equal(openTraining({storage, scope: A}).reason, 'corrupt-save');
});
