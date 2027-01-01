/* Limites: o que acontece quando a conta fica muito grande. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCatalog, LIMITS, validateCatalog} from '../src/catalog.js';
import {reduce} from '../src/reducer.js';
import {catalogProblem, emptyState, EVENT_WINDOW, PER_RUN_LIMIT, validateState} from '../src/state.js';
import {MAX_CHARS} from '../src/store.js';
import {A, CATALOG, catalogWith, opened, play, questOf, sender, world} from './helpers.js';

const long = (prefix, n) => (prefix + '-' + n + '-').padEnd(63, 'x') + 'z';

test('mais eventos do que a janela guarda: os antigos continuam barrados', async () => {
  const w = world(), session = opened(w.open()), send = sender(session);
  await send('principal-um', 'accept');
  for (let n = 0; n < EVENT_WINDOW; n++) { await send('principal-um', 'pause'); await send('principal-um', 'resume'); }
  await play(send, 'principal-um', ['ouvir']);
  assert.equal(session.snapshot().quests[0].runs[0].eventIds.length, EVENT_WINDOW);
  const old = {eventId: 'ev-a-principal-um-2', sequence: 2};
  assert.equal((await send('principal-um', 'pause', old)).reason, 'stale-sequence');
  assert.equal((await send('principal-um', 'pause', {sequence: 2})).reason, 'stale-sequence');
  assert.equal(opened(w.open()).view().revision, EVENT_WINDOW * 2 + 2);
});

test('recomeçar não tem limite, e um evento de execução esquecida nunca volta a valer', async () => {
  const w = world(), session = opened(w.open()), send = sender(session);
  for (let n = 0; n < 150; n++) await play(send, 'principal-um', ['accept', 'ouvir', 'abandon']);
  const size = w.storage.getItem('pokeranch-quests-v2:' + A.scope).length;
  assert.ok(size < 2500, 'o save não cresce com as tentativas: ' + size);
  const first = {eventId: 'ev-a-principal-um-1', runId: 'run-a-principal-um-1', sequence: 1};
  assert.equal((await send('principal-um', 'accept', first)).reason, 'stale-sequence');
  await play(send, 'principal-um');
  assert.equal(questOf(session, 'principal-um').status, 'completed');
});

test('limite de lembranças: recusa ao aceitar, nunca ao receber, e não atinge as outras missões', async () => {
  const catalog = catalogWith((c, q) => { c.quests.push({...structuredClone(q['lateral-ronda']), id: 'lateral-ronda-dois'}); });
  const w = world({catalog}), session = opened(w.open()), send = sender(session, A, catalog);
  for (let n = 0; n < PER_RUN_LIMIT - 1; n++) await play(send, 'lateral-ronda');
  /* sobra uma vaga, e ela é de quem aceitou primeiro */
  await send('lateral-ronda', 'accept');
  assert.equal((await send('lateral-ronda-dois', 'accept')).reason, 'reward-limit');
  await play(send, 'lateral-ronda', ['lampiao', 'claim']);
  assert.equal((await send('lateral-ronda', 'accept')).reason, 'reward-limit');
  await play(send, 'principal-um');
  assert.equal(opened(w.open()).snapshot().ledger.length, PER_RUN_LIMIT + 2);
});

test('a maior conta possível cabe no save: 64 missões, IDs no tamanho máximo', () => {
  const step = (n) => ({id: long('etapa', n), type: 'inspect', targets: [long('alvo', n)], mapId: 'mapa', requires: [], text: 'x'});
  const quest = (n) => ({
    id: long('missao', n), revision: 1, kind: 'side', chapterId: null, title: 'x', requires: {quests: [], flags: []}, repeatPolicy: 'repeatable',
    accept: {targetId: 'npc', mapId: 'mapa'}, steps: Array.from({length: LIMITS.steps}, (_, i) => step(i)), claim: {targetId: 'npc', mapId: 'mapa'},
    rewards: Array.from({length: LIMITS.rewards}, (_, i) => ({id: long('premio', i), kind: i ? 'decorationUnlock' : 'souvenir', itemId: long('item', i), grant: i ? 'once' : 'perRun'})),
    setsFlags: [long('flag', n), long('flag', n + LIMITS.quests)]
  });
  const quests = Array.from({length: LIMITS.quests}, (_, n) => quest(n)), catalog = {schemaVersion: 2, id: 'enorme', flags: quests.flatMap((q) => q.setsFlags), chapters: [], quests};
  assert.deepEqual(validateCatalog(catalog), {ok: true, errors: []});
  const rules = compileCatalog(catalog), who = {scope: long('conta', 1), actorId: long('jogador', 1)};
  let state = emptyState({campaignId: 'enorme', ...who}), id = 0;
  const send = (q, sequence, run, type, targetId) => {
    const result = reduce(rules, state, {eventId: long('ev', id++), ...who, questId: q.id, runId: run, sequence, type, targetId, mapId: 'mapa'});
    assert.equal(result.ok, true, result.reason); state = result.state;
  };
  for (const q of quests) for (let n = 0, sequence = 1; n < 3; n++) {
    const run = long('run', id);
    send(q, sequence++, run, 'accept', 'npc');
    for (let i = 0; i < 4; i++) { send(q, sequence++, run, 'pause', q.id); send(q, sequence++, run, 'resume', q.id); }
    for (const item of q.steps) send(q, sequence++, run, 'inspect', item.targets[0]);
    if (n < 2) send(q, sequence++, run, 'claim', 'npc');
  }
  const size = JSON.stringify(state).length;
  assert.deepEqual(validateState(state).ok && catalogProblem(rules, state), null);
  assert.ok(size < MAX_CHARS * 0.9, 'pior caso: ' + size);
});

test('os limites do catálogo são cobrados', () => {
  const over = (change) => validateCatalog(catalogWith(change)).ok;
  assert.equal(over((c, q) => { while (c.quests.length <= LIMITS.quests) c.quests.push({...structuredClone(q['lateral-ronda']), id: 'extra-' + c.quests.length}); }), false);
  assert.equal(over((c, q) => { while (q['lateral-ronda'].steps.length <= LIMITS.steps) q['lateral-ronda'].steps.push({...q['lateral-ronda'].steps[0], id: 'extra-' + q['lateral-ronda'].steps.length}); }), false);
  assert.ok(CATALOG.quests.length < LIMITS.quests);
});
