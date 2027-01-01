import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORY_LIMIT, STATS} from '../index.js';
import {A, B, MAX, MemoryLocks, MemoryStorage, cards, change, confirmed, freeze, open, six} from './helpers.js';

const ID = cards.faisca.id;

test('zerar pede confirmação, mostra antes e depois, e não muda nada sem o sim', async () => {
  const {session, storage, go} = open();
  await go({type: 'set', values: six(0, 252, 0, 0, 4, 252)});
  const raw = storage.getItem('pokeranch-training-v1:' + A);
  const event = change({rev: 1, type: 'reset', values: null});
  const preview = session.preview(event);
  assert.deepEqual(preview.before, six(0, 252, 0, 0, 4, 252));
  assert.deepEqual(preview.after, six());
  assert.deepEqual(preview.lowers, ['attack', 'special-defense', 'speed']);
  assert.equal(preview.needsConfirm, true);
  assert.deepEqual(await session.dispatch(event), {ok: false, reason: 'confirmation-required', lowers: preview.lowers});
  assert.equal((await session.dispatch({...event, confirm: 'sim'})).reason, 'confirmation-mismatch');
  assert.equal(storage.getItem('pokeranch-training-v1:' + A), raw);
  assert.deepEqual((await session.dispatch({...event, confirm: preview.confirm})).training.ev, six());
});

test('depois de zerar, o histórico guarda a distribuição e ela volta com um set', async () => {
  const {session, go} = open();
  const spread = six(0, 252, 0, 0, 4, 252);
  await go({type: 'set', values: spread});
  await confirmed(session, {type: 'reset', values: null});
  const last = session.training(ID).history.at(-1);
  assert.equal(last.type, 'reset');
  assert.deepEqual(last.before, spread);
  assert.deepEqual((await go({type: 'set', values: last.before})).training.ev, spread);
});

test('o sim vale para a mudança mostrada: outro alvo, outro Pokémon, outra conta ou revisão não passam', async () => {
  const {session, go} = open();
  await go({type: 'set', values: six(8)});
  await go({type: 'set', target: 'sp', values: six(8)});
  await go({type: 'set', values: six(8), pokemonId: 'outro'});
  const event = change({rev: 2, type: 'reset', values: null});
  const {confirm} = session.preview(event);
  assert.equal((await session.dispatch({...event, target: 'sp', confirm})).reason, 'confirmation-mismatch');
  assert.equal((await session.dispatch({...event, pokemonId: 'outro', rev: 1, confirm})).reason, 'confirmation-mismatch');
  assert.equal((await session.dispatch({...event, type: 'set', values: six(4), confirm})).reason, 'confirmation-mismatch');
  await go({values: {speed: 4}});
  assert.equal((await session.dispatch({...event, confirm})).reason, 'stale-revision');
  assert.equal((await session.dispatch({...event, rev: 3, confirm})).reason, 'confirmation-mismatch');
  assert.deepEqual(session.training(ID).ev, six(8, 0, 0, 0, 0, 4));
});

test('redistribuir: só pede confirmação quando algum atributo perde', async () => {
  const {session, go} = open();
  assert.equal((await go({type: 'set', values: six(4, 4)})).ok, true);
  assert.equal((await go({type: 'set', values: six(4, 8)})).ok, true);
  assert.deepEqual(await go({type: 'set', values: six(0, 252)}), {ok: false, reason: 'confirmation-required', lowers: ['hp']});
  assert.equal((await confirmed(session, {type: 'set', values: six(0, 252)})).ok, true);
});

test('IV original: registrar é livre, corrigir pede confirmação', async () => {
  const {session, go} = open();
  assert.equal((await go({type: 'ivs', target: 'ivs', values: six(10, 20, 30, 0, 5, 31)})).ok, true);
  assert.equal((await go({type: 'ivs', target: 'ivs', values: MAX})).reason, 'confirmation-required');
  const fixed = await confirmed(session, {type: 'ivs', target: 'ivs', values: MAX});
  assert.deepEqual(fixed.training.history.at(-1).before, six(10, 20, 30, 0, 5, 31));
});

test('treinar o IV não troca o IV original', async () => {
  const {session, go} = open();
  await go({type: 'ivs', target: 'ivs', values: six(10, 20, 30, 0, 5, 31)});
  await go({type: 'hyper', target: 'hyper', values: ['speed', 'hp']});
  await go({type: 'hyper', target: 'hyper', values: ['attack']});
  const t = session.training(ID);
  assert.deepEqual(t.ivs, six(10, 20, 30, 0, 5, 31));
  assert.deepEqual(t.hyper, ['hp', 'attack', 'speed']);
  assert.equal((await go({type: 'hyper', target: 'hyper', values: ['hp']})).reason, 'no-change');
  assert.equal((await go({type: 'reset', target: 'hyper', values: null})).reason, 'confirmation-required');
  assert.deepEqual((await confirmed(session, {type: 'reset', target: 'hyper', values: null})).training.hyper, []);
  assert.deepEqual(session.training(ID).ivs, six(10, 20, 30, 0, 5, 31));
});

test('o mesmo evento não conta duas vezes, e o eventId não serve para outra mudança', async () => {
  const {session} = open();
  const event = change({values: {attack: 200}});
  assert.equal((await session.dispatch(event)).ok, true);
  assert.equal((await session.dispatch(event)).reason, 'already-applied');
  assert.equal((await session.dispatch({...event, rev: 1})).reason, 'already-applied');
  assert.equal((await session.dispatch({...event, rev: 1, values: {attack: 4}})).reason, 'event-id-reused');
  assert.equal((await session.dispatch({...event, rev: 1, type: 'set', values: null})).reason, 'event-id-reused');
  assert.deepEqual(session.training(ID).ev, six(0, 200));
});

test('evento que já saiu do histórico continua barrado pela revisão', async () => {
  const {session, go} = open();
  const first = change({values: {attack: 4}});
  await session.dispatch(first);
  for (let i = 0; i < HISTORY_LIMIT + 3; i++) await go({values: {attack: 4}});
  const t = session.training(ID);
  assert.equal(t.history.length, HISTORY_LIMIT);
  assert.ok(!t.history.some((entry) => entry.eventId === first.eventId));
  assert.equal((await session.dispatch(first)).reason, 'stale-revision');
  assert.deepEqual(t.ev, six(0, 4 * (HISTORY_LIMIT + 4)));
  assert.equal(t.rev, HISTORY_LIMIT + 4);
});

test('nada a mudar não gasta revisão nem grava', async () => {
  const {session, storage, go} = open();
  assert.equal((await go({type: 'reset', values: null})).reason, 'no-change');
  assert.equal((await go({type: 'set', values: six()})).reason, 'no-change');
  assert.equal(session.training(ID), null);
  assert.equal(storage.writes, 0);
});

test('o evento recebido não é alterado, e mudar o objeto depois de pedir não muda o pedido', async () => {
  const {session} = open();
  const event = freeze(change({values: {attack: 4}}));
  assert.equal((await session.dispatch(event)).ok, true);
  const late = change({rev: 1, values: {attack: 4}});
  const waiting = session.dispatch(late);
  late.values.attack = 200;
  assert.deepEqual((await waiting).training.ev, six(0, 8));
});

test('o que a sessão devolve é cópia', async () => {
  const {session, go} = open();
  const {training} = await go({values: {attack: 4}});
  training.ev.attack = 999; training.history.length = 0;
  session.training(ID).hyper.push('hp');
  assert.deepEqual(session.training(ID).ev, six(0, 4));
  assert.equal(session.training(ID).history.length, 1);
  assert.deepEqual(session.training(ID).hyper, []);
});

test('20 mil mudanças sorteadas, com lixo no meio: os limites nunca são furados e o save sempre reabre', async () => {
  let seed = 20270101;
  const rnd = (n) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0, Math.floor(seed / 4294967296 * n));
  const storage = new MemoryStorage(), locks = new MemoryLocks();
  const sides = {[A]: open(A, storage, locks), [B]: open(B, storage, locks)}, ids = ['p1', 'p2', 'p3'];
  const model = {}; let applied = 0, refused = 0;
  for (let n = 0; n < 20000; n++) {
    const scope = rnd(2) ? A : B, {session} = sides[scope], id = ids[rnd(3)], key = scope + id;
    const now = (model[key] ??= {ev: six(), sp: six(), rev: 0});
    const target = rnd(2) ? 'ev' : 'sp', cap = target === 'ev' ? [252, 510] : [32, 66], type = ['add', 'add', 'add', 'set', 'set', 'reset'][rnd(6)];
    const pick = () => (rnd(25) ? rnd(cap[0] / 2 + 3) : [-1, 1.5, cap[0] + 1, NaN][rnd(4)]);
    const values = type === 'reset' ? null : type === 'set' ? six(...STATS.map(pick)) : {[STATS[rnd(6)]]: pick()};
    const event = change({scope, pokemonId: id, rev: rnd(15) ? now.rev : rnd(now.rev + 3), type, target, values});
    if (rnd(3)) event.confirm = session.preview(event).confirm ?? null;
    /* a conta esperada, feita do jeito mais direto possível */
    const next = type === 'reset' ? six() : type === 'set' ? values : {...now[target], ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, now[target][k] + v]))};
    const row = STATS.map((stat) => next[stat]), given = Object.values(values ?? {});
    const legal = event.rev === now.rev && row.every((v) => Number.isInteger(v) && v >= 0 && v <= cap[0]) && row.reduce((a, b) => a + b, 0) <= cap[1] && given.every((v) => Number.isInteger(v) && v >= (type === 'add' ? 1 : 0));
    const differs = STATS.some((stat) => next[stat] !== now[target][stat]), lowers = STATS.some((stat) => next[stat] < now[target][stat]);
    const expected = legal && differs && (!lowers || event.confirm !== null);
    const result = await session.dispatch(event);
    assert.equal(result.ok, expected, JSON.stringify({event, now, result}));
    if (result.ok) { applied++; now[target] = {...next}; now.rev++; } else refused++;
    if (now.rev) {
      const t = session.training(id);
      assert.deepEqual([t.ev, t.sp, t.rev], [now.ev, now.sp, now.rev]);
    }
    if (n % 500 === 0) for (const s of [A, B]) assert.equal(open(s, storage, locks).session.trained().length, Object.keys(model).filter((k) => k.startsWith(s) && model[k].rev).length);
  }
  assert.ok(applied > 3000 && refused > 3000, applied + ' aplicadas, ' + refused + ' recusadas');
});
