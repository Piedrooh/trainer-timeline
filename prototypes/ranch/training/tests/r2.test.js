/* R2: a regressão achada pelo Dot em 1a7f12b. Entrada inválida volta com motivo, nunca lança, e não fica na memória da sessão. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {cards, change, confirmed, open, six} from './helpers.js';

const ID = cards.faisca.id;
const loop = {}; loop.eu = loop;
const ODD = [1n, loop, [loop], null, undefined, 5, NaN, {}, [], true, '', 'a b', '__proto__', new Map([[1, loop]]), new Date(NaN), {toJSON() { throw new Error('não'); }}, {toString() { throw new Error('não'); }}, Symbol('x'), () => {}];

test('os dois casos da revisão: BigInt e objeto circular no ID', async () => {
  const {session, storage} = open('s');
  const event = {eventId: 1n, scope: 's', pokemonId: 'x', rev: 0, type: 'add', target: 'ev', values: {attack: 1}, confirm: null};
  assert.deepEqual(await session.dispatch(event), {ok: false, reason: 'invalid-event'});
  assert.deepEqual(await session.dispatch({...event, eventId: 'bom', pokemonId: loop}), {ok: false, reason: 'invalid-event'});
  assert.equal(storage.writes, 0);
});

test('qualquer valor estranho em qualquer campo volta com motivo, no dispatch e na prévia', async () => {
  const {session, storage} = open();
  for (const field of ['eventId', 'scope', 'pokemonId', 'rev', 'type', 'target', 'values', 'confirm']) for (const odd of ODD) {
    if (field === 'confirm' && odd === null) continue;
    if (field === 'eventId' && odd === '__proto__') continue;   /* só texto, e eventId nunca vira chave do save */
    const event = change({[field]: odd}), allowed = field === 'scope' ? ['invalid-event', 'scope-mismatch'] : field === 'values' ? ['invalid-values', 'invalid-event'] : field === 'confirm' ? ['invalid-event', 'confirmation-mismatch'] : field === 'rev' ? ['invalid-event', 'stale-revision'] : ['invalid-event'];
    for (const result of [await session.dispatch(event), session.preview(event)]) {
      if (field === 'confirm' && result.ok) continue;   /* a prévia não confere o texto da confirmação */
      assert.equal(result.ok, false);
      assert.ok(allowed.includes(result.reason), field + ' ' + typeof odd + ' ' + result.reason);
    }
  }
  for (const odd of ODD) assert.equal((await session.dispatch(odd)).ok, false);
  for (const odd of [1n, loop, NaN, '4']) assert.equal((await session.dispatch(change({values: {attack: odd}}))).reason, 'invalid-values');
  assert.equal(storage.writes, 0);
  assert.deepEqual(session.trained(), []);
});

test('entrada inválida não prende o eventId: o pedido corrigido, com outra revisão, passa', async () => {
  const {session, go} = open();
  await go({values: {speed: 4}});
  for (const bad of [{rev: -1}, {rev: 0, values: {attack: 1n}}, {rev: 0, type: 'nada'}, {rev: 0, extra: 1}]) {
    assert.match((await session.dispatch(change({eventId: 'mesmo-id', ...bad}))).reason, /^invalid-/);
  }
  assert.equal((await session.dispatch(change({eventId: 'mesmo-id', rev: 1}))).ok, true);
});

test('IDs parecidos são pares diferentes', async () => {
  const {session, go} = open();
  await go({pokemonId: 'a', eventId: 'b-c'});
  await go({pokemonId: 'a-b', eventId: 'inicio'});
  assert.equal((await go({pokemonId: 'a-b', eventId: 'c'})).ok, true);
  assert.equal((await go({pokemonId: 'a-b', eventId: 'b-c'})).ok, true);
  assert.equal(session.trained().length, 2);
});

test('depois de muitos eventos na mesma sessão, o primeiro continua barrado: nada é podado', async () => {
  const {session, go} = open();
  const first = change({values: {attack: 4}});
  await session.dispatch(first);
  for (let i = 0; i < 500; i++) await confirmed(session, {type: 'set', values: six(0, 4, 0, 0, 0, i % 2 ? 4 : 8)});
  const now = session.training(ID);
  assert.equal(now.rev, 501);
  assert.deepEqual(await session.dispatch({...first, rev: now.rev}), {ok: false, reason: 'event-rev-changed', rev: 0});
});
