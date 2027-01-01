/* R1: as duas falhas da revisão do Dot na entrega 6344a71, e o que fica à volta delas. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORY_LIMIT, STATS, openTraining, storageKey} from '../index.js';
import {A, MAX, MemoryLocks, MemoryStorage, cards, change, confirmed, open, six} from './helpers.js';

const ID = cards.faisca.id, KEY = storageKey(A), Z = [0, 0, 0, 0, 0, 0], ONE = [4, 0, 0, 0, 0, 0];
const opens = (record) => {
  const storage = new MemoryStorage(), raw = JSON.stringify({version: 1, scope: A, pokemon: {[ID]: record}});
  storage.data.set(KEY, raw);
  const reason = openTraining({storage, locks: new MemoryLocks(), scope: A}).reason ?? 'ok';
  assert.equal(storage.getItem(KEY), raw); assert.equal(storage.writes, 0);   /* nunca repara */
  return reason;
};
/* linhas [type, target, before, after]; o registro fica com o último valor de cada alvo */
const build = (lines, {rev = lines.length, ...over} = {}) => {
  const record = {rev, ivs: null, hyper: Z, ev: Z, sp: Z, history: lines.map(([type, target, before, after], i) => ({rev: rev - lines.length + 1 + i, eventId: 'e' + i, type, target, before, after}))};
  for (const [, target, , after] of lines) record[target] = after;
  return {...record, ...over};
};

test('o save impossível da revisão é recusado: zerar que termina com 4', () => {
  assert.equal(opens(build([['reset', 'ev', Z, ONE]])), 'corrupt-save');
});

test('cada tipo só aceita o que ele consegue fazer', () => {
  const up = ['set', 'ev', Z, [8, 8, 0, 0, 0, 0]], hyper = ['hyper', 'hyper', Z, [1, 1, 0, 0, 0, 0]];
  for (const good of [[up, ['reset', 'ev', up[3], Z]], [up, ['set', 'ev', up[3], ONE]], [['add', 'ev', Z, ONE], ['add', 'ev', ONE, [4, 0, 0, 0, 0, 8]]], [hyper, ['reset', 'hyper', hyper[3], Z]],
    [['ivs', 'ivs', null, Z], ['ivs', 'ivs', Z, ONE]], [['add', 'sp', Z, ONE], hyper]]) assert.equal(opens(build(good)), 'ok', JSON.stringify(good));
  for (const bad of [
    [up, ['reset', 'ev', up[3], ONE]], [['add', 'sp', Z, ONE], ['reset', 'sp', ONE, [0, 1, 0, 0, 0, 0]]], [hyper, ['reset', 'hyper', hyper[3], [1, 0, 0, 0, 0, 0]]],
    [up, ['add', 'ev', up[3], ONE]], [up, ['add', 'ev', up[3], [12, 4, 0, 0, 0, 0]]], [up, ['add', 'ev', up[3], up[3]]], [['add', 'sp', Z, ONE], ['add', 'sp', ONE, Z]],
    [hyper, ['hyper', 'hyper', hyper[3], [1, 0, 0, 0, 0, 0]]], [hyper, ['hyper', 'hyper', hyper[3], [1, 0, 1, 0, 0, 0]]],
    [['hyper', 'ev', Z, ONE]], [['add', 'hyper', Z, [1, 0, 0, 0, 0, 0]]], [['set', 'ivs', null, Z]], [['reset', 'ivs', Z, Z]], [['ivs', 'ivs', Z, ONE]], [['ivs', 'ivs', null, null]]
  ]) assert.equal(opens(build(bad)), 'corrupt-save', JSON.stringify(bad));
});

test('histórico cortado: o que já existia tem de caber nas mudanças que saíram', () => {
  const lines = (from) => Array.from({length: HISTORY_LIMIT}, (_, i) => ['add', 'ev', [from + 4 * i, 0, 0, 0, 0, 0], [from + 4 * i + 4, 0, 0, 0, 0, 0]]);
  const cut = (hidden, from, over) => opens(build(lines(from), {rev: HISTORY_LIMIT + hidden, ...over}));
  assert.equal(cut(1, 4), 'ok');
  assert.equal(cut(1, 0, {sp: ONE}), 'ok');
  assert.equal(cut(2, 0), 'ok');                                          /* somou e zerou */
  assert.equal(cut(4, 4, {sp: ONE, hyper: [1, 0, 0, 0, 0, 0], ivs: Z}), 'ok');
  assert.equal(cut(0, 4), 'corrupt-save');
  assert.equal(cut(0, 0, {sp: ONE}), 'corrupt-save');
  assert.equal(cut(1, 0), 'corrupt-save');                                /* uma mudança sempre deixa algo */
  assert.equal(cut(1, 4, {sp: ONE}), 'corrupt-save');
  assert.equal(cut(3, 4, {sp: ONE, hyper: [1, 0, 0, 0, 0, 0], ivs: Z}), 'corrupt-save');
});

test('tudo o que o próprio módulo grava reabre, em 3 mil mudanças com todos os tipos', async () => {
  let seed = 7; const rnd = (n) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0, Math.floor(seed / 4294967296 * n));
  const {storage, session} = open(); let done = 0;
  for (let n = 0; n < 3000; n++) {
    const target = ['ev', 'sp', 'hyper', 'ivs'][rnd(4)], stat = STATS[rnd(6)], top = target === 'ev' ? 120 : 15;
    const over = target === 'ivs' ? {type: 'ivs', values: six(...STATS.map(() => rnd(32)))} : target === 'hyper' ? (rnd(3) ? {type: 'hyper', values: [stat]} : {type: 'reset', values: null})
      : [{type: 'add', values: {[stat]: 1 + rnd(top)}}, {type: 'set', values: six(...STATS.map(() => rnd(top / 2)))}, {type: 'reset', values: null}][rnd(3)];
    if ((await confirmed(session, {pokemonId: 'p' + rnd(40), target, ...over})).ok) done++;
    if (n < 400 || n % 50 === 0) assert.equal(openTraining({storage, locks: new MemoryLocks(), scope: A}).ok, true, 'mudança ' + n);
  }
  assert.ok(done > 1500, done + ' aplicadas');
});

test('evento que já saiu do histórico e volta com a revisão trocada não é aplicado de novo', async () => {
  const {session, storage, go} = open();
  const old = change({values: {attack: 4}});
  await session.dispatch(old);
  for (let i = 0; i < HISTORY_LIMIT; i++) await go({values: {speed: 4}});
  const now = session.training(ID), raw = storage.getItem(KEY);
  assert.ok(!now.history.some((entry) => entry.eventId === old.eventId));
  assert.equal((await session.dispatch(old)).reason, 'stale-revision');
  assert.deepEqual(await session.dispatch({...old, rev: now.rev}), {ok: false, reason: 'event-rev-changed', rev: 0});
  assert.equal(storage.getItem(KEY), raw);
});

test('evento recusado por revisão antiga também não pode só trocar a revisão: precisa de outro eventId', async () => {
  const one = open(), two = open(A, one.storage, one.locks);
  await two.go({values: {speed: 4}});
  const late = change({values: {attack: 4}});
  assert.deepEqual(await one.session.dispatch(late), {ok: false, reason: 'stale-revision', rev: 1});
  assert.equal((await one.session.dispatch({...late, rev: 1})).reason, 'event-rev-changed');
  assert.equal((await one.session.dispatch({...late, rev: 1, eventId: 'novo-pedido'})).ok, true);
  /* o mesmo eventId em outro Pokémon é outro par */
  assert.equal((await one.session.dispatch({...late, pokemonId: 'outro'})).ok, true);
});

test('limite conhecido: a sessão nova não lembra o par, então guardar evento e revisão juntos é dever do host', async () => {
  const {session, storage, locks, go} = open();
  const old = change({values: {attack: 4}});
  await session.dispatch(old);
  for (let i = 0; i < HISTORY_LIMIT; i++) await go({values: {speed: 4}});
  const again = open(A, storage, locks).session;
  assert.equal((await again.dispatch(old)).reason, 'stale-revision');      /* repetir como foi enviado é sempre seguro */
  const after = open(A, storage, locks).session;
  assert.equal((await after.dispatch({...old, rev: HISTORY_LIMIT + 1})).ok, true);
});

test('corrigir IV e confirmar continuam funcionando com o par fixo', async () => {
  const {session, go} = open();
  await go({type: 'ivs', target: 'ivs', values: six(1)});
  const event = change({rev: 1, type: 'ivs', target: 'ivs', values: MAX});
  const asked = await session.dispatch(event);
  assert.equal(asked.reason, 'confirmation-required');
  assert.equal((await session.dispatch({...event, confirm: session.preview(event).confirm})).ok, true);
});
