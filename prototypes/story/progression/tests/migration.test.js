/* D01-R1 → V2. Os saves de fixtures/v1 saíram do motor real da D01-R1 (f73045a), com conta sintética. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {migrateFromV1} from '../index.js';
import {A, B, CATALOG, KEY, MemoryStorage, OLD_KEY, catalogWith, fakeLocks, fullRun, opened, play, questOf, sender, v1Fixture, world} from './helpers.js';

const FAROL = 'ilha-farol';
function withV1(save) { const storage = new MemoryStorage(); if (save !== undefined) storage.map.set(OLD_KEY, typeof save === 'string' ? save : JSON.stringify(save)); return world({storage}); }
const migrate = (w, over = {}) => migrateFromV1({storage: w.storage, locks: w.locks, catalog: w.catalog, ...A, ...over});
const edit = (name, change) => { const save = v1Fixture(name); change(save); return save; };
/* Recusou, não escreveu nada, e as duas chaves ficaram iguais. */
async function refused(w, reason, over) {
  const before = [...w.storage.map], writes = w.storage.writes.length;
  const result = await migrate(w, over);
  assert.deepEqual([result.ok, result.reason], [false, reason]);
  assert.deepEqual([...w.storage.map], before);
  assert.equal(w.storage.writes.length, writes);
}

test('cada situação da V1 entra igual, e a V1 fica byte a byte como estava', async () => {
  for (const [name, status, steps, next] of [
    ['em-andamento', 'active', 2, 4], ['pausada', 'paused', 1, 4], ['pronta-para-receber', 'rewardPending', 5, 7],
    ['concluida', 'completed', 5, 8], ['abandonada', 'abandoned', 1, 4], ['segunda-tentativa', 'active', 2, 4]
  ]) {
    const old = v1Fixture(name), w = withV1(old), raw = w.storage.getItem(OLD_KEY);
    assert.deepEqual(await migrate(w), {ok: true, status: 'imported'}, name);
    assert.equal(w.storage.getItem(OLD_KEY), raw);
    assert.deepEqual(w.storage.writes, [KEY]);
    const session = opened(w.open()), view = questOf(session, FAROL), save = session.snapshot(), run = save.quests[0].runs[0];
    assert.deepEqual([view.status, view.steps.filter((s) => s.status === 'done').length, view.nextSequence], [status, steps, next], name);
    assert.deepEqual([run.runId, run.progress, run.eventIds], [old.run.runId, old.progress, old.cursor.eventIds]);
    assert.deepEqual(save.ledger, old.ledger.map(({runId, sequence, ...rest}) => ({...rest, grant: 'once', runId, sequence})));
    assert.deepEqual(save.imported.pastRunIds, old.past.runIds);
    assert.deepEqual([save.scope, save.actorId, save.activeQuestId], [A.scope, A.actorId, null]);
  }
});

test('migrar de novo não muda nada, nem depois de a V2 andar', async () => {
  const w = withV1(v1Fixture('em-andamento')), old = w.storage.getItem(OLD_KEY);
  await migrate(w);
  const first = w.storage.getItem(KEY);
  for (let n = 0; n < 3; n++) assert.deepEqual(await migrate(w), {ok: true, status: 'already-imported'});
  assert.equal(w.storage.getItem(KEY), first);
  const send = sender(opened(w.open()));
  await play(send, FAROL, ['peca-a', 'restaurar']); await play(send, 'principal-um');
  const later = w.storage.getItem(KEY), writes = w.storage.writes.length;
  assert.deepEqual(await migrate(w), {ok: true, status: 'already-imported'});
  assert.equal(w.storage.getItem(KEY), later);
  assert.equal(w.storage.writes.length, writes);
  assert.equal(w.storage.getItem(OLD_KEY), old);
  /* a V1 original sumiu: o que foi importado continua valendo */
  w.storage.map.delete(OLD_KEY);
  assert.deepEqual(await migrate(w), {ok: true, status: 'already-imported'});
});

test('duas abas migram ao mesmo tempo: uma importação só', async () => {
  const w = withV1(v1Fixture('concluida'));
  const results = await Promise.all([migrate(w), migrate(w), migrate(w)]);
  assert.deepEqual(results.map((r) => r.status), ['imported', 'already-imported', 'already-imported']);
  assert.deepEqual(w.storage.writes, [KEY]);
  assert.deepEqual(w.locks.names.slice(0, 2), [OLD_KEY, OLD_KEY]);
  assert.ok(w.locks.names.includes(KEY));
});

test('recompensa já paga na V1 não é paga nem comemorada outra vez', async () => {
  const w = withV1(v1Fixture('concluida')), result = await migrate(w);
  assert.equal('effects' in result, false);
  const session = opened(w.open()), send = sender(session);
  assert.equal(questOf(session, FAROL).rewardClaimed, true);
  assert.equal((await send(FAROL, 'claim')).reason, 'reward-already-claimed');
  assert.equal((await send(FAROL, 'accept')).reason, 'quest-completed');
  assert.equal(session.snapshot().ledger.length, 1);
  /* e a que ainda ia ser paga sai uma vez, na V2 */
  const pending = withV1(v1Fixture('pronta-para-receber'));
  await migrate(pending);
  const effects = await play(sender(opened(pending.open())), FAROL, ['claim']);
  assert.equal(effects.filter((e) => e.type === 'rewardGranted').length, 1);
});

test('missão importada abandonada recomeça, sem reaproveitar runId da V1', async () => {
  const w = withV1(edit('segunda-tentativa', () => {}));
  await migrate(w);
  const send = sender(opened(w.open()));
  await send(FAROL, 'abandon');
  for (const runId of ['run-a-1', 'run-a-2']) assert.equal((await send(FAROL, 'accept', {runId})).reason, 'run-id-reused');
  await play(send, FAROL);
});

test('sem save, ou com save que nunca foi aceito: nada a importar e nada gravado', async () => {
  for (const w of [withV1(), withV1(v1Fixture('disponivel'))]) {
    assert.deepEqual(await migrate(w), {ok: true, status: 'nothing-to-import'});
    assert.deepEqual(w.storage.writes, []);
    assert.equal(questOf(opened(w.open()), FAROL).status, 'available');
  }
});

test('V2 que já tem outras missões recebe a importação sem perder nada', async () => {
  const w = withV1(v1Fixture('em-andamento')), session = opened(w.open());
  await play(sender(session), 'principal-um'); await play(sender(session), 'lateral-horta', ['accept']); await session.selectQuest('lateral-horta');
  const before = session.snapshot();
  assert.deepEqual(await migrate(w), {ok: true, status: 'imported'});
  const after = opened(w.open()).snapshot();
  assert.deepEqual({...after, quests: after.quests.slice(0, -1), imported: null, revision: before.revision}, before);
  /* a sessão que já estava aberta acompanha */
  assert.deepEqual(session.refresh(), {ok: true});
  assert.equal(questOf(session, FAROL).status, 'active');
});

test('a mesma missão já começou na V2: conflito, e nenhum lado é escolhido', async () => {
  const w = withV1(v1Fixture('concluida'));
  await sender(opened(w.open()))(FAROL, 'accept');
  await refused(w, 'quest-conflict');
});

test('V1 que andou depois da importação é avisada, não misturada', async () => {
  const w = withV1(v1Fixture('em-andamento'));
  await migrate(w);
  for (const save of [JSON.stringify(v1Fixture('concluida')), 'lixo']) { w.storage.map.set(OLD_KEY, save); await refused(w, 'v1-changed'); }
});

test('V2 corrompida ou futura nunca é sobrescrita pela migração', async () => {
  for (const [raw, reason] of [['lixo', 'corrupt-snapshot'], ['', 'corrupt-snapshot'], ['{"schemaVersion":3}', 'future-version'], ['{"schemaVersion":2}', 'corrupt-snapshot']]) {
    const w = withV1(v1Fixture('concluida'));
    w.storage.map.set(KEY, raw);
    await refused(w, reason);
  }
});

test('V1 estragada, futura, de antes da R1 ou de outra conta não entra', async () => {
  const good = JSON.stringify(v1Fixture('concluida'));
  for (const junk of ['', 'lixo', 'null', '[]', '{}', good.slice(0, -1), JSON.stringify({...v1Fixture('concluida'), schemaVersion: 0})]) await refused(withV1(junk), 'v1-corrupt');
  await refused(withV1({...v1Fixture('concluida'), schemaVersion: 2}), 'v1-future-version');
  /* formato da primeira entrega da D01: previousRunId no lugar de past */
  await refused(withV1(edit('em-andamento', (s) => { delete s.past; s.run.previousRunId = null; })), 'v1-corrupt');
  await refused(withV1(edit('em-andamento', (s) => { s.scope = B.scope; })), 'v1-scope-mismatch');
  await refused(withV1(edit('em-andamento', (s) => { s.run.actorId = B.actorId; })), 'v1-actor-mismatch');
  for (const [name, change] of [
    ['concluida', (s) => { s.ledger = []; }], ['concluida', (s) => { s.ledger.push(s.ledger[0]); }], ['concluida', (s) => { s.ledger[0].sequence = 6; }],
    ['pronta-para-receber', (s) => { s.ledger = v1Fixture('concluida').ledger; }], ['em-andamento', (s) => { s.run.paused = true; }],
    ['em-andamento', (s) => { s.cursor.eventIds.pop(); }], ['em-andamento', (s) => { s.progress.reverse(); }], ['segunda-tentativa', (s) => { s.past.runIds = ['run-a-2']; }],
    ['disponivel', (s) => { s.cursor = {lastSequence: 1, eventIds: ['x']}; }], ['em-andamento', (s) => { s.run.phase = 'rewardPending'; }]
  ]) await refused(withV1(edit(name, change)), 'v1-corrupt');
});

test('V1 bem formada que não combina com o catálogo não é adaptada à força', async () => {
  const w = (name, change = () => {}) => withV1(edit(name, change));
  await refused(w('em-andamento', (s) => { s.run.questId = 'missao-estranha'; }), 'unknown-quest');
  await refused(w('em-andamento', (s) => { s.run.questRevision = 2; }), 'revision-mismatch');
  await refused(w('em-andamento', (s) => { s.progress[0].stepId = 'etapa-estranha'; }), 'steps-mismatch');
  await refused(w('em-andamento', (s) => { s.progress[0].targetId = 'caixa-praia'; }), 'steps-mismatch');
  await refused(w('concluida', (s) => { s.progress.pop(); s.cursor.lastSequence = s.ledger[0].sequence = 6; s.cursor.eventIds.pop(); }), 'steps-mismatch');
  await refused(w('concluida', (s) => { s.ledger[0].itemId = 'outro-item'; }), 'reward-mismatch');
  await refused(w('em-andamento', (s) => { s.ledger.push({questId: 'outra', rewardId: 'premio', kind: 'decorationUnlock', itemId: 'item', runId: 'run-x', sequence: 1}); }), 'foreign-ledger-entry');
  const locked = catalogWith((c, q) => { q[FAROL].requires.quests = ['principal-um']; });
  await refused(w('em-andamento'), 'prerequisites-not-met', {catalog: locked});
  const extra = catalogWith((c, q) => { q[FAROL].rewards.push({id: 'premio-novo', kind: 'decorationUnlock', itemId: 'novo', grant: 'once'}); });
  await refused(w('concluida'), 'reward-mismatch', {catalog: extra});
  /* runId ou eventId que a V2 já usou em outra missão */
  for (const over of [{runId: 'run-a-1'}, {eventId: 'run-a-1-ev-1'}]) {
    const clash = w('em-andamento');
    await sender(opened(clash.open()))('principal-um', 'accept', over);
    await refused(clash, 'import-conflict');
  }
});

test('falha ao gravar ou sem trava: a V2 não nasce pela metade, e dá para tentar de novo', async () => {
  const w = withV1(v1Fixture('concluida')), old = w.storage.getItem(OLD_KEY), set = w.storage.setItem;
  for (const fail of [() => { throw new Error('cota'); }, (key, value) => { w.storage.setItem = set; w.storage.map.set(key, value.slice(0, 30)); }]) {
    w.storage.setItem = fail;
    assert.deepEqual(await migrate(w), {ok: false, reason: 'write-failed'});
    w.storage.setItem = set;
    assert.equal(w.storage.getItem(KEY), null);
    assert.equal(w.storage.getItem(OLD_KEY), old);
  }
  assert.deepEqual(await migrate(w, {locks: undefined}), {ok: false, reason: 'lock-unavailable'});
  assert.deepEqual(await migrate(w), {ok: true, status: 'imported'});
});

test('missão importada já concluída liga as flags dela e abre o que depende disso', async () => {
  const w = withV1(v1Fixture('concluida'));
  w.catalog = catalogWith((c, q) => { c.flags.push('farol-aceso'); q[FAROL].setsFlags = ['farol-aceso']; q['lateral-horta'].requires.flags = ['farol-aceso']; });
  assert.deepEqual(await migrate(w), {ok: true, status: 'imported'});
  const session = opened(w.open(A, {catalog: w.catalog}));
  assert.deepEqual(session.view().flags, ['farol-aceso']);
  assert.equal(questOf(session, 'lateral-horta').status, 'available');
});
