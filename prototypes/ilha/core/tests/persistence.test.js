import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuestSession, load, nextRunSnapshot, openQuestSession, restartQuestSession, save, storageKey, validateSnapshot} from '../index.js';
import {A, B, FAROL, FULL, MemoryStorage, envelope, send} from './helpers.js';

const KEY = storageKey(A.scope);
function open(storage, who = A, over = {}) {
  const result = openQuestSession({storage, definition: FAROL, ...who, ...over});
  assert.equal(result.ok, true, result.reason);
  return result.session;
}
function saved(...facts) {
  const storage = new MemoryStorage(), session = open(storage);
  for (const fact of facts) assert.equal(send(session, fact).ok, true, fact);
  return {storage, session};
}

test('a chave segue o namespace do contrato', () => {
  assert.equal(KEY, 'pokeranch-quests-v1:conta-teste-a');
});

test('conta sem save: load devolve null e abrir não grava nada', () => {
  const storage = new MemoryStorage();
  assert.deepEqual(load(storage, A.scope), {ok: true, snapshot: null});
  assert.equal(open(storage).view().status, 'available');
  assert.equal(storage.writes, 0);
});

test('fechar e reabrir depois de cada passo mantém tudo', () => {
  const storage = new MemoryStorage();
  for (const fact of ['accept', 'pause', 'resume', 'pista', 'pecaA', 'pause', 'resume', 'dive', 'restaurar', 'relato', 'claim']) {
    const session = open(storage);
    assert.equal(send(session, fact).ok, true, fact);
    const again = open(storage, A, {runId: 'run-ignorado'});
    assert.deepEqual(again.snapshot(), session.snapshot());
    assert.deepEqual(again.view(), session.view());
  }
  const end = open(storage);
  assert.equal(end.view().rewardClaimed, true);
  assert.equal(send(end, 'claim').reason, 'reward-already-claimed');
  assert.equal(load(storage, A.scope).snapshot.ledger.length, 1);
});

test('caminho manual do contrato: createQuestSession + save + load', () => {
  const storage = new MemoryStorage(), session = createQuestSession({definition: FAROL, ...A});
  for (const fact of FULL.slice(0, 4)) send(session, fact);
  assert.deepEqual(save(storage, A.scope, session.snapshot()), {ok: true});
  const {snapshot} = load(storage, A.scope), again = createQuestSession({definition: FAROL, ...A, runId: snapshot.run.runId, snapshot});
  assert.deepEqual(again.view(), session.view());
});

test('recompensa e conclusão vão na mesma escrita', () => {
  const {storage, session} = saved(...FULL.slice(0, -1)), before = storage.writes;
  assert.equal(send(session, 'claim').ok, true);
  assert.equal(storage.writes, before + 1);
  const {snapshot} = load(storage, A.scope);
  assert.equal(snapshot.run.phase, 'completed');
  assert.equal(snapshot.ledger.length, 1);
});

test('contas não se misturam', () => {
  const {storage} = saved('accept', 'pista'), other = open(storage, B);
  assert.equal(other.view().status, 'available');
  send(other, 'accept');
  assert.equal(load(storage, A.scope).snapshot.progress.length, 1);
  assert.equal(load(storage, B.scope).snapshot.progress.length, 0);
  assert.equal(save(storage, B.scope, load(storage, A.scope).snapshot).reason, 'scope-mismatch');
  /* save da conta A copiado para a chave da conta B */
  storage.map.set(storageKey(B.scope), storage.getItem(KEY));
  assert.deepEqual(load(storage, B.scope), {ok: false, reason: 'scope-mismatch'});
  assert.deepEqual(openQuestSession({storage, definition: FAROL, ...A, actorId: B.actorId}), {ok: false, reason: 'actor-mismatch'});
  for (const bad of ['', 'Conta A', undefined, 'a:b']) assert.equal(load(storage, bad).reason, 'invalid-scope');
});

/* ---------- falha de escrita ---------- */
class FailingStorage extends MemoryStorage {
  constructor() { super(); this.mode = 'ok'; }
  setItem(key, value) {
    if (this.mode === 'throws') throw new Error('QuotaExceededError');
    if (this.mode === 'ignores') return;
    if (this.mode === 'truncates') { this.mode = 'ok'; super.setItem(key, value.slice(0, 20)); return; }
    super.setItem(key, value);
  }
}
for (const mode of ['throws', 'ignores', 'truncates']) {
  test('falha de escrita (' + mode + '): sem sucesso, sem efeito, save anterior intacto, e dá para tentar de novo', () => {
    for (let n = 0; n < FULL.length; n++) {
      const storage = new FailingStorage(), session = open(storage);
      for (const fact of FULL.slice(0, n)) send(session, fact);
      const raw = storage.getItem(KEY), memory = session.snapshot(), view = session.view(), event = envelope(session, FULL[n]);
      storage.mode = mode;
      assert.deepEqual(session.dispatch(event), {ok: false, reason: 'write-failed', effects: []});
      assert.equal(storage.getItem(KEY), raw);
      assert.deepEqual(session.snapshot(), memory);
      assert.deepEqual(session.view(), view);
      storage.mode = 'ok';
      assert.equal(session.dispatch(event).ok, true);
      assert.deepEqual(load(storage, A.scope).snapshot, session.snapshot());
    }
  });
}

/* R1: antes o reenvio respondia ok e repetia o efeito. Agora o save confirma a recompensa e o efeito não sai de novo. */
test('a escrita entrou mas a releitura falhou: repetir o evento confirma sem duplicar', () => {
  const {storage, session} = saved(...FULL.slice(0, -1)), event = envelope(session, 'claim');
  const get = storage.getItem, set = storage.setItem; let reads = 0, writes = 0;
  storage.getItem = function (key) { if (++reads === 2) throw new Error('leitura'); return get.call(this, key); };
  storage.setItem = function (key, value) { if (++writes === 2) throw new Error('cota'); set.call(this, key, value); };
  assert.equal(session.dispatch(event).reason, 'write-failed');
  storage.getItem = get; storage.setItem = set;
  assert.equal(load(storage, A.scope).snapshot.ledger.length, 1);
  assert.equal(session.view().rewardClaimed, false);
  assert.deepEqual(session.dispatch(event), {ok: false, reason: 'already-committed', effects: []});
  assert.equal(session.view().rewardClaimed, true);
  assert.equal(load(storage, A.scope).snapshot.ledger.length, 1);
});

test('storage ausente ou bloqueado falha de forma explícita', () => {
  const blocked = {getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() {}};
  for (const storage of [undefined, null, {}, blocked]) {
    assert.deepEqual(load(storage, A.scope), {ok: false, reason: 'storage-unavailable'});
    assert.deepEqual(openQuestSession({storage, definition: FAROL, ...A}), {ok: false, reason: 'storage-unavailable'});
    assert.deepEqual(save(storage, A.scope, createQuestSession({definition: FAROL, ...A}).snapshot()), {ok: false, reason: 'storage-unavailable'});
  }
});

/* ---------- save corrompido ou futuro ---------- */
const mid = () => saved('accept', 'pista', 'pecaA', 'litoral').session.snapshot();
const end = () => saved(...FULL).session.snapshot();
const edit = (make, change) => () => { const s = make(); change(s); return JSON.stringify(s); };
const corrupted = {
  'texto vazio': () => '',
  'não é JSON': () => '{"schemaVersion":1,',
  'null': () => 'null',
  'lista': () => '[]',
  'grande demais': () => JSON.stringify({x: 'x'.repeat(70000)}),
  'sem versão': edit(mid, (s) => { delete s.schemaVersion; }),
  'versão em texto': edit(mid, (s) => { s.schemaVersion = '1'; }),
  'versão zero': edit(mid, (s) => { s.schemaVersion = 0; }),
  'campo a mais': edit(mid, (s) => { s.saldo = 999; }),
  'campo __proto__': () => JSON.stringify(mid()).replace('{', '{"__proto__":{"a":1},'),
  'campo a menos': edit(mid, (s) => { delete s.ledger; }),
  'fase desconhecida': edit(mid, (s) => { s.run.phase = 'ganhou'; }),
  'etapa repetida': edit(mid, (s) => { s.progress[2] = {...s.progress[1], sequence: 4}; }),
  'etapas fora de ordem': edit(mid, (s) => { s.progress.reverse(); }),
  'etapa além do cursor': edit(mid, (s) => { s.progress[2].sequence = 40; }),
  'cursor sem os eventos': edit(mid, (s) => { s.cursor.lastSequence = 90; }),
  'evento repetido no cursor': edit(mid, (s) => { s.cursor.eventIds[1] = s.cursor.eventIds[0]; }),
  'recompensa sem conclusão': edit(mid, (s) => { s.ledger = end().ledger; }),
  'conclusão sem recompensa': edit(end, (s) => { s.ledger = []; }),
  'recompensa em dobro': edit(end, (s) => { s.ledger.push({...s.ledger[0]}); }),
  'recompensa de outra execução': edit(end, (s) => { s.ledger[0].runId = 'run-z'; }),
  'abandonada e pausada': edit(mid, (s) => { s.run.phase = 'abandoned'; s.run.paused = true; }),
  'pausada sem evento de pausa': edit(mid, (s) => { s.run.paused = true; }),
  'disponível com progresso': edit(mid, (s) => { s.run.phase = 'available'; })
};
/* inteiros por fora, impossíveis para esta missão */
const impossible = {
  'etapa que não existe': edit(mid, (s) => { s.progress[1].stepId = 'outra'; }),
  'alvo de outra etapa': edit(mid, (s) => { s.progress[1].targetId = 'mecanismo-farol'; }),
  'etapa sem o requisito': edit(mid, (s) => { s.progress.shift(); }),
  'concluída sem todas as etapas': edit(end, (s) => { s.progress.pop(); }),
  'item trocado na recompensa': edit(end, (s) => { s.ledger[0].itemId = 'item-raro'; })
};
function stays(storage, raw, reason) {
  assert.deepEqual(openQuestSession({storage, definition: FAROL, ...A}), {ok: false, reason});
  assert.deepEqual(restartQuestSession({storage, definition: FAROL, ...A, runId: 'run-a-2'}), {ok: false, reason});
  assert.equal(storage.getItem(KEY), raw);
  assert.equal(storage.writes, 0);
}
for (const [name, make] of Object.entries(corrupted)) {
  test('save corrompido não abre nem é sobrescrito: ' + name, () => {
    const storage = new MemoryStorage(), raw = make();
    storage.map.set(KEY, raw);
    assert.deepEqual(load(storage, A.scope), {ok: false, reason: 'corrupt-snapshot'});
    assert.deepEqual(save(storage, A.scope, end()), {ok: false, reason: 'corrupt-snapshot'});
    stays(storage, raw, 'corrupt-snapshot');
  });
}
for (const [name, make] of Object.entries(impossible)) {
  test('save impossível para a missão não abre: ' + name, () => {
    const storage = new MemoryStorage(), raw = make();
    storage.map.set(KEY, raw);
    stays(storage, raw, 'corrupt-snapshot');
  });
}
test('save de versão futura não abre nem é sobrescrito', () => {
  const storage = new MemoryStorage(), raw = JSON.stringify({schemaVersion: 2, novidade: true});
  storage.map.set(KEY, raw);
  assert.deepEqual(load(storage, A.scope), {ok: false, reason: 'future-version'});
  assert.deepEqual(save(storage, A.scope, mid()), {ok: false, reason: 'future-version'});
  stays(storage, raw, 'future-version');
});
test('o save corrompido no meio da sessão trava o avanço e fica como está', () => {
  const {storage, session} = saved('accept');
  storage.map.set(KEY, 'lixo');
  assert.equal(send(session, 'pista').reason, 'corrupt-snapshot');
  assert.equal(storage.getItem(KEY), 'lixo');
  assert.equal(session.view().status, 'accepted');
});
test('missão ou revisão diferente da salva é recusada', () => {
  const {storage} = saved('accept');
  const revision = {...FAROL, revision: 2}, quest = {...FAROL, id: 'outra-missao'};
  assert.equal(openQuestSession({storage, definition: revision, ...A}).reason, 'revision-mismatch');
  assert.equal(openQuestSession({storage, definition: quest, ...A}).reason, 'quest-mismatch');
});
test('createQuestSession recusa snapshot de outra conta, jogador ou execução', () => {
  const snapshot = mid(), make = (over) => () => createQuestSession({definition: FAROL, ...A, snapshot, ...over});
  assert.throws(make({scope: B.scope}), {code: 'scope-mismatch'});
  assert.throws(make({actorId: B.actorId}), {code: 'actor-mismatch'});
  assert.throws(make({runId: B.runId}), {code: 'run-mismatch'});
  assert.throws(make({snapshot: {}}), {code: 'corrupt-snapshot'});
  assert.throws(make({snapshot: undefined, scope: 'Conta A'}), {code: 'invalid-id'});
  assert.throws(() => createQuestSession(), {code: 'invalid-definition'});
});
test('validateSnapshot aceita toda fase que o motor produz', () => {
  for (const facts of [[], ['accept'], ['accept', 'pause'], ['accept', 'pista', 'pause', 'abandon'], FULL]) {
    const snapshot = createAt(facts);
    assert.deepEqual(validateSnapshot(snapshot), {ok: true, snapshot});
  }
});
function createAt(facts) { const s = createQuestSession({definition: FAROL, ...A}); facts.forEach((f) => send(s, f)); return s.snapshot(); }

/* ---------- duas abas ---------- */
test('duas abas: a atrasada não apaga o que a outra salvou', () => {
  const {storage, session: one} = saved('accept', 'pista'), two = open(storage);
  send(one, 'pecaA'); send(one, 'litoral');
  const raw = storage.getItem(KEY);
  assert.equal(send(two, 'dive').reason, 'stale-snapshot');
  assert.equal(storage.getItem(KEY), raw);
  /* mesma altura, história diferente */
  const three = createQuestSession({definition: FAROL, ...A, snapshot: two.snapshot()});
  send(three, 'dive', {eventId: 'aba-tres-1'}); send(three, 'pecaA', {eventId: 'aba-tres-2'});
  assert.equal(save(storage, A.scope, three.snapshot()).reason, 'diverged-snapshot');
  send(three, 'restaurar', {eventId: 'aba-tres-3'});
  assert.equal(save(storage, A.scope, three.snapshot()).reason, 'diverged-snapshot');
  assert.equal(storage.getItem(KEY), raw);
});
test('duas abas: a recompensa sai uma vez só', () => {
  const {storage, session: one} = saved(...FULL.slice(0, -1)), two = open(storage);
  assert.equal(send(one, 'claim').ok, true);
  const late = send(two, 'claim', {eventId: 'aba-dois-claim'});
  assert.deepEqual(late, {ok: false, reason: 'diverged-snapshot', effects: []});
  assert.equal(load(storage, A.scope).snapshot.ledger.length, 1);
  assert.equal(send(open(storage), 'claim').reason, 'reward-already-claimed');
});
/* R1: antes respondia ok. Com a resposta igual para as duas abas, as duas publicavam a recompensa. */
test('salvar o mesmo snapshot de novo não regrava e responde already-committed', () => {
  const {storage, session} = saved('accept'), writes = storage.writes;
  assert.deepEqual(save(storage, A.scope, session.snapshot()), {ok: false, reason: 'already-committed'});
  assert.equal(storage.writes, writes);
});

/* ---------- abandono e recomeço ---------- */
test('abandonar, reabrir e recomeçar', () => {
  const {storage, session} = saved('accept', 'pista', 'abandon');
  assert.equal(open(storage, A, {runId: 'run-a-2'}).view().status, 'abandoned');
  const writes = storage.writes, {ok, session: again} = restartQuestSession({storage, definition: FAROL, ...A, runId: 'run-a-2'});
  assert.equal(ok, true);
  assert.equal(storage.writes, writes);
  for (const fact of FULL) assert.equal(send(again, fact).ok, true, fact);
  assert.equal(load(storage, A.scope).snapshot.run.runId, 'run-a-2');
  /* a aba antiga não volta por cima */
  assert.equal(save(storage, A.scope, session.snapshot()).reason, 'ledger-regression');
});
test('execução velha não substitui a nova, e só se recomeça o que foi abandonado', () => {
  const {storage, session} = saved('accept', 'abandon');
  const snapshot = nextRunSnapshot({definition: FAROL, snapshot: session.snapshot(), runId: 'run-a-2'});
  const again = createQuestSession({definition: FAROL, ...A, runId: 'run-a-2', snapshot});
  send(again, 'accept');
  assert.equal(save(storage, A.scope, again.snapshot()).ok, true);
  assert.equal(save(storage, A.scope, session.snapshot()).reason, 'run-conflict');
  assert.equal(restartQuestSession({storage, definition: FAROL, ...A, runId: 'run-a-3'}).reason, 'run-not-abandoned');
  assert.equal(restartQuestSession({storage: new MemoryStorage(), definition: FAROL, ...A}).reason, 'run-not-abandoned');
  const done = saved(...FULL);
  assert.equal(restartQuestSession({storage: done.storage, definition: FAROL, ...A, runId: 'run-a-3'}).reason, 'run-not-abandoned');
});
