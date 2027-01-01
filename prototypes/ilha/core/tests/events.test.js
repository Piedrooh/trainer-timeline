import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuestSession, EVENT_ID_WINDOW, EVENT_TYPES} from '../index.js';
import {A, B, FACT, FAROL, envelope, send} from './helpers.js';

function at(...facts) {
  const session = createQuestSession({definition: FAROL, ...A});
  for (const fact of facts) assert.equal(send(session, fact).ok, true, fact);
  return session;
}
function refusedEvent(session, event, reason) {
  const before = session.snapshot();
  assert.deepEqual(session.dispatch(event), {ok: false, reason, effects: []});
  assert.deepEqual(session.snapshot(), before);
}

test('os tipos aceitos são os do contrato', () => {
  assert.deepEqual([...EVENT_TYPES].sort(), ['abandon', 'accept', 'claim', 'collect', 'dialogue', 'inspect', 'interact', 'pause', 'resume']);
});

test('envelope malformado é recusado sem lançar erro', () => {
  const session = at('accept'), good = envelope(session, 'pista');
  for (const bad of [undefined, null, 7, 'x', [], new Map(), new Date()]) refusedEvent(session, bad, 'invalid-envelope');
  for (const key of Object.keys(good)) { const {[key]: gone, ...rest} = good; refusedEvent(session, rest, 'invalid-envelope'); }
  refusedEvent(session, {...good, reward: 'luminaria-maritima'}, 'invalid-envelope');
  refusedEvent(session, Object.defineProperty({...good}, 'type', {enumerable: true, get() { throw new Error('armadilha'); }}), 'invalid-envelope');
});

test('ID, sequência, tipo e payload inválidos', () => {
  const session = at('accept'), good = envelope(session, 'pista');
  for (const key of ['eventId', 'runId', 'mapId', 'actorId', 'targetId']) {
    for (const bad of ['', 'Maiúscula', 'com espaco', 'a--b', '-a', 'a-', 'a_b', 'é', 'a\n', '__proto__', 'x'.repeat(65), 3, null, ['a']]) refusedEvent(session, {...good, [key]: bad}, 'invalid-id');
  }
  for (const bad of [0, -1, 1.5, NaN, Infinity, '2', null, 2 ** 53]) refusedEvent(session, {...good, sequence: bad}, 'invalid-sequence');
  for (const bad of ['battle', 'constructor', '', null]) refusedEvent(session, {...good, type: bad}, 'unknown-type');
  const nine = Object.fromEntries(Array.from({length: 9}, (_, i) => ['k' + i, i]));
  for (const bad of [null, [], 'x', {a: {}}, {a: []}, {a: NaN}, {a: undefined}, {a: () => 1}, {a: 'x'.repeat(121)}, {'chave ruim': 1}, {[Symbol('s')]: 1}, JSON.parse('{"__proto__":1}'), nine]) {
    refusedEvent(session, {...good, payload: bad}, 'invalid-payload');
  }
});

test('payload válido é aceito, não muda o progresso e não é salvo', () => {
  const session = at('accept');
  assert.equal(send(session, 'pista', {payload: {fala: 'tempestade', rewardClaimed: true, passo: 5, nota: null}}).ok, true);
  assert.equal(session.view().steps.filter((s) => s.status === 'done').length, 1);
  assert.equal(session.view().rewardClaimed, false);
  assert.ok(!JSON.stringify(session.snapshot()).includes('tempestade'));
});

test('outra conta ou outra execução não passa', () => {
  const session = at('accept');
  refusedEvent(session, envelope(session, 'pista', {actorId: B.actorId}), 'wrong-actor');
  refusedEvent(session, envelope(session, 'pista', {runId: B.runId}), 'wrong-run');
});

test('alvo, tipo e mapa errados não avançam', () => {
  const session = at('accept', 'pista');
  refusedEvent(session, envelope(session, 'pecaA', {targetId: 'pedra-qualquer'}), 'wrong-target');
  refusedEvent(session, envelope(session, 'pecaA', {type: 'collect'}), 'wrong-type');
  refusedEvent(session, envelope(session, 'pecaA', {mapId: 'vila-mares'}), 'wrong-map');
  refusedEvent(session, envelope(session, 'pause', {targetId: 'npc-pescador'}), 'wrong-target');
  const fresh = at();
  refusedEvent(fresh, envelope(fresh, 'accept', {targetId: 'npc-pesquisador'}), 'wrong-target');
  refusedEvent(fresh, envelope(fresh, 'accept', {mapId: 'cais-enseada'}), 'wrong-map');
});

test('repetir o mesmo evento não repete progresso nem recompensa', () => {
  const session = at();
  for (const fact of ['accept', 'pista', 'pecaA', 'litoral', 'restaurar', 'relato', 'claim']) {
    const event = envelope(session, fact);
    assert.equal(session.dispatch(event).ok, true);
    refusedEvent(session, event, 'duplicate-event');
    refusedEvent(session, {...event, sequence: event.sequence + 1}, 'duplicate-event');
  }
  assert.equal(session.snapshot().ledger.length, 1);
});

test('sequência: atrasada e com buraco são recusadas; recusa não gasta número', () => {
  const session = at('accept', 'pista');
  refusedEvent(session, envelope(session, 'pecaA', {eventId: 'novo-1', sequence: 1}), 'stale-sequence');
  refusedEvent(session, envelope(session, 'pecaA', {eventId: 'novo-1', sequence: 2}), 'stale-sequence');
  refusedEvent(session, envelope(session, 'pecaA', {eventId: 'novo-1', sequence: 4}), 'sequence-gap');
  assert.equal(send(session, 'pecaA', {eventId: 'novo-1'}).ok, true);
  assert.equal(session.snapshot().cursor.lastSequence, 3);
});

test('o histórico de eventos tem tamanho fixo e o evento antigo continua barrado', () => {
  const session = at('accept'), first = envelope(session, 'pause');
  assert.equal(session.dispatch(first).ok, true);
  for (let i = 0; i < EVENT_ID_WINDOW * 2; i++) assert.equal(send(session, i % 2 ? 'pause' : 'resume').ok, true);
  const {cursor} = session.snapshot();
  assert.equal(cursor.eventIds.length, EVENT_ID_WINDOW);
  assert.ok(!cursor.eventIds.includes(first.eventId));
  refusedEvent(session, first, 'stale-sequence');
});

test('snapshot e view são cópias: mexer neles não mexe na sessão', () => {
  const session = at('accept'), snapshot = session.snapshot(), view = session.view();
  snapshot.run.phase = 'completed'; snapshot.cursor.eventIds.length = 0; view.steps[0].status = 'done'; view.rewardClaimed = true;
  assert.equal(session.snapshot().run.phase, 'accepted');
  assert.equal(session.view().steps[0].status, 'available');
  assert.equal(session.view().rewardClaimed, false);
});

test('o evento recebido não é alterado nem guardado por referência', () => {
  const session = at(), event = Object.freeze(envelope(session, 'accept'));
  Object.freeze(event.payload);
  assert.equal(session.dispatch(event).ok, true);
  assert.deepEqual(event.type, FACT.accept[0]);
});
