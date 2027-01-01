/* D01-R1: recompensa em duas abas, histórico reescrito, identidade e gravações simultâneas.
   As intercalações são forçadas no ponto exato, então cada caso repete sempre igual. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuestSession, load, lockName, nextRunSnapshot, openQuestSession, restartQuestSession, save, storageKey, validateSnapshot, withAccountLock} from '../index.js';
import {A, B, FAROL, FULL, MemoryStorage, envelope, send} from './helpers.js';

const KEY = storageKey(A.scope), BEFORE_CLAIM = FULL.slice(0, -1);
const open = (storage) => openQuestSession({storage, definition: FAROL, ...A}).session;
const memory = (snapshot) => createQuestSession({definition: FAROL, ...A, runId: snapshot.run.runId, snapshot});
const grants = (...results) => results.flatMap((r) => r.effects).filter((e) => e.type === 'rewardGranted').length;
function play(session, facts) { for (const fact of facts) assert.equal(send(session, fact).ok, true, fact); return session; }
function saved(...facts) { const storage = new MemoryStorage(); return {storage, session: play(open(storage), facts)}; }
function keeps(storage, snapshot, reason) {
  const raw = storage.getItem(KEY), writes = storage.writes;
  assert.deepEqual(save(storage, A.scope, snapshot), {ok: false, reason});
  assert.equal(storage.getItem(KEY), raw);
  assert.equal(storage.writes, writes);
}

/* ---------- 1. a mesma recompensa em duas abas ---------- */
test('1. duas abas atrasadas, mesmo eventId: um efeito só, e a outra acompanha o save', () => {
  const {storage, session: one} = saved(...BEFORE_CLAIM), two = open(storage), event = envelope(one, 'claim');
  assert.deepEqual(envelope(two, 'claim'), event);
  const first = one.dispatch(event), second = two.dispatch(event);
  assert.equal(first.ok, true);
  assert.deepEqual(second, {ok: false, reason: 'already-committed', effects: []});
  assert.equal(grants(first, second), 1);
  assert.deepEqual(two.snapshot(), one.snapshot());
  assert.equal(two.view().rewardClaimed, true);
  assert.equal(two.dispatch(event).reason, 'duplicate-event');
  assert.equal(load(storage, A.scope).snapshot.ledger.length, 1);
});
test('1. vale para qualquer evento, não só para a recompensa', () => {
  for (let n = 0; n < FULL.length; n++) {
    const {storage, session: one} = saved(...FULL.slice(0, n)), two = open(storage), event = envelope(one, FULL[n]);
    assert.equal(one.dispatch(event).ok, true);
    assert.deepEqual(two.dispatch(event), {ok: false, reason: 'already-committed', effects: []});
    assert.deepEqual(two.view(), one.view());
  }
});
test('1. caminho manual (dispatch em memória + save): só quem gravou recebe ok', () => {
  const {storage, session} = saved(...BEFORE_CLAIM), event = envelope(session, 'claim');
  const results = [1, 2, 3].map(() => memory(load(storage, A.scope).snapshot))
    .map((tab) => { tab.dispatch(event); return save(storage, A.scope, tab.snapshot()); });
  assert.deepEqual(results, [{ok: true}, {ok: false, reason: 'already-committed'}, {ok: false, reason: 'already-committed'}]);
});

/* ---------- 2. histórico reescrito ---------- */
test('2. mesmo ID e sequência com outro conteúdo: a gravação em lote não troca a história', () => {
  const {storage} = saved('accept', 'pista'), start = load(storage, A.scope).snapshot, one = memory(start), two = memory(start);
  play(one, ['litoral']); play(two, ['pecaA']);
  assert.deepEqual(one.snapshot().cursor, two.snapshot().cursor);
  assert.deepEqual(save(storage, A.scope, one.snapshot()), {ok: true});
  keeps(storage, two.snapshot(), 'diverged-snapshot');
  for (const fact of ['dive', 'restaurar', 'relato', 'claim']) {
    play(two, [fact]);
    keeps(storage, two.snapshot(), 'diverged-snapshot');
  }
  /* quem continua a história salva passa, mesmo em lote */
  play(one, ['pecaA', 'restaurar', 'relato', 'claim']);
  assert.deepEqual(save(storage, A.scope, one.snapshot()), {ok: true});
});
test('2. mesma etapa por outra rota também é outra história', () => {
  const {storage} = saved('accept', 'pista'), start = load(storage, A.scope).snapshot, one = memory(start), two = memory(start);
  play(one, ['litoral']); play(two, ['dive', 'pecaA']);
  save(storage, A.scope, one.snapshot());
  keeps(storage, two.snapshot(), 'diverged-snapshot');
});
test('2. pausa contra etapa, e abandono contra etapa, com os mesmos IDs', () => {
  for (const [first, rest] of [['pause', ['pecaA', 'litoral']], ['abandon', ['pecaA', 'litoral']], ['abandon', ['pause', 'resume']], ['pause', ['abandon']], ['pecaA', ['pause', 'resume']], ['pecaA', ['pause', 'resume', 'pecaA']], ['pecaA', ['abandon']]]) {
    const {storage} = saved('accept', 'pista'), start = load(storage, A.scope).snapshot, one = memory(start), two = memory(start);
    play(one, [first]); play(two, rest);
    save(storage, A.scope, one.snapshot());
    keeps(storage, two.snapshot(), 'diverged-snapshot');
  }
});
test('2. IDs antigos trocados são percebidos mesmo quando o último coincide', () => {
  const build = (ids) => { const s = memory(createQuestSession({definition: FAROL, ...A}).snapshot()); ['accept', 'pista', 'pecaA', 'litoral'].forEach((f, i) => send(s, f, {eventId: ids[i]})); return s; };
  const storage = new MemoryStorage(), one = build(['a-1', 'a-2', 'a-3', 'a-4']), two = build(['a-1', 'outro', 'a-3', 'a-4']);
  assert.equal(save(storage, A.scope, one.snapshot()).ok, true);
  send(two, 'restaurar', {eventId: 'a-5'});
  keeps(storage, two.snapshot(), 'diverged-snapshot');
});
test('2. histórico maior que a janela: continua quando dá para conferir, recusa quando não dá', () => {
  const pauses = (n) => Array.from({length: n}, (_, i) => (i % 2 ? 'resume' : 'pause'));
  const {storage, session} = saved('accept', ...pauses(300)), start = session.snapshot();
  const near = play(memory(start), pauses(126)), far = play(memory(start), pauses(128));
  keeps(storage, far.snapshot(), 'diverged-snapshot');
  assert.deepEqual(save(storage, A.scope, near.snapshot()), {ok: true});
});
test('2. save com pausas que não fecham é tratado como corrompido', () => {
  const {session} = saved('accept', 'pista', 'pecaA'), odd = session.snapshot();
  odd.progress[1].sequence = 4; odd.cursor.lastSequence = 4; odd.cursor.eventIds.push('extra');
  assert.deepEqual(validateSnapshot(odd), {ok: false, reason: 'corrupt-snapshot'});
  const open = session.snapshot();
  open.cursor.lastSequence = 4; open.cursor.eventIds.push('extra');
  assert.deepEqual(validateSnapshot(open), {ok: false, reason: 'corrupt-snapshot'});
  const done = saved(...FULL).session.snapshot();
  done.cursor.lastSequence = done.ledger[0].sequence = 8; done.cursor.eventIds.push('extra');
  assert.deepEqual(validateSnapshot(done), {ok: false, reason: 'corrupt-snapshot'});
});

/* ---------- 3. identidade ---------- */
test('3. conta, jogador, missão e revisão não mudam dentro da sessão nem no save', () => {
  const {storage, session} = saved('accept'), next = play(memory(session.snapshot()), ['pista']).snapshot();
  const swap = (change) => { const s = structuredClone(next); change(s); assert.equal(validateSnapshot(s).ok, true); return s; };
  keeps(storage, swap((s) => { s.run.actorId = B.actorId; }), 'actor-mismatch');
  keeps(storage, swap((s) => { s.run.questId = 'outra-missao'; }), 'quest-mismatch');
  keeps(storage, swap((s) => { s.run.questRevision = 2; }), 'revision-mismatch');
  keeps(storage, swap((s) => { s.scope = B.scope; }), 'scope-mismatch');
  keeps(storage, swap((s) => { s.run.runId = 'run-a-2'; }), 'run-conflict');
  keeps(storage, swap((s) => { s.past = {runIds: ['run-z'], eventIds: ['z-1', 'z-2']}; }), 'diverged-snapshot');
  assert.deepEqual(save(storage, A.scope, next), {ok: true});
  assert.deepEqual(load(storage, A.scope).snapshot.run, {...session.snapshot().run});
});
test('3. o save trocado por outro jogador no meio da sessão trava o avanço', () => {
  const {storage, session} = saved('accept'), other = session.snapshot();
  other.run.actorId = B.actorId;
  storage.map.set(KEY, JSON.stringify(other));
  assert.deepEqual(send(session, 'pista'), {ok: false, reason: 'actor-mismatch', effects: []});
  assert.equal(load(storage, A.scope).snapshot.run.actorId, B.actorId);
});
test('3. ledger: não perde entrada nem ganha entrada que não seja a própria conclusão', () => {
  const {storage, session} = saved('accept'), next = play(memory(session.snapshot()), ['pista']).snapshot();
  next.ledger.push({questId: 'outra-missao', rewardId: 'outro-premio', kind: 'decorationUnlock', itemId: 'outro-item', runId: 'run-x', sequence: 3});
  assert.equal(validateSnapshot(next).ok, true);
  keeps(storage, next, 'diverged-snapshot');
});
test('3. nova execução só nasce do abandono salvo, com o passado inteiro', () => {
  const {storage, session} = saved('accept', 'pista', 'abandon');
  const snapshot = nextRunSnapshot({definition: FAROL, snapshot: session.snapshot(), runId: 'run-a-2'});
  assert.deepEqual(snapshot.past, {runIds: [A.runId], eventIds: ['run-a-1-ev-1', 'run-a-1-ev-2', 'run-a-1-ev-3']});
  const next = play(memory(snapshot), ['accept']).snapshot();
  for (const change of [
    (s) => { s.past = {runIds: [], eventIds: []}; },
    (s) => { s.past.eventIds.pop(); },
    (s) => { s.past.runIds = ['run-inventado']; }
  ]) { const s = structuredClone(next); change(s); assert.equal(validateSnapshot(s).ok, true); keeps(storage, s, 'run-conflict'); }
  const actor = structuredClone(next); actor.run.actorId = B.actorId;
  keeps(storage, actor, 'actor-mismatch');
  assert.deepEqual(save(storage, A.scope, next), {ok: true});
  /* nem um passado bem montado tira da frente uma execução que não foi abandonada */
  const padded = play(memory(next), ['pista']).snapshot();
  padded.past = {runIds: [A.runId, 'run-a-2'], eventIds: [...next.past.eventIds, ...next.cursor.eventIds]};
  padded.run.runId = 'run-a-3'; padded.cursor.eventIds = ['run-a-3-ev-1', 'run-a-3-ev-2'];
  assert.equal(validateSnapshot(padded).ok, true);
  keeps(storage, padded, 'run-conflict');
  /* execução em andamento não é trocada por outra, nem quando ainda não foi aceita */
  const idle = new MemoryStorage();
  save(idle, A.scope, createQuestSession({definition: FAROL, ...A}).snapshot());
  const stranger = play(createQuestSession({definition: FAROL, ...A, runId: 'run-a-9'}), ['accept']);
  keeps(idle, stranger.snapshot(), 'run-conflict');
});
test('3. nenhum runId ou eventId antigo volta a valer', () => {
  const storage = new MemoryStorage();
  let session = play(open(storage), ['accept', 'abandon']);
  for (let n = 2; n <= 4; n++) {
    session = restartQuestSession({storage, definition: FAROL, ...A, runId: 'run-a-' + n}).session;
    for (const old of ['run-a-1-ev-1', 'run-a-' + (n - 1) + '-ev-2']) {
      assert.deepEqual(send(session, 'accept', {eventId: old}), {ok: false, reason: 'duplicate-event', effects: []});
    }
    play(session, ['accept', 'abandon']);
  }
  for (let n = 1; n <= 4; n++) {
    assert.equal(restartQuestSession({storage, definition: FAROL, ...A, runId: 'run-a-' + n}).reason, 'run-id-reused');
  }
  for (const change of [(s) => { s.past.eventIds[0] = s.cursor.eventIds[0]; }, (s) => { s.past.runIds[0] = s.run.runId; }, (s) => { s.past.runIds[0] = s.past.runIds[1]; }]) {
    const copy = session.snapshot();
    change(copy);
    assert.equal(validateSnapshot(copy).reason, 'corrupt-snapshot');
  }
});
test('3. o passado tem limite, com recusa explícita, e o maior save possível ainda cabe', () => {
  const id = (prefix, n) => (prefix + '-' + n + '-').padEnd(63, 'x') + 'z', storage = new MemoryStorage();
  const who = {scope: id('conta', 1), actorId: id('jogador', 1)};
  let session = openQuestSession({storage, definition: FAROL, ...who, runId: id('run', 0)}).session;
  for (let n = 0; n <= 64; n++) {
    if (n) session = restartQuestSession({storage, definition: FAROL, ...who, runId: id('run', n)}).session;
    for (const [i, fact] of ['accept', 'pause', 'resume', 'pause', 'abandon'].entries()) {
      const result = send(session, fact, {eventId: id('ev', n * 10 + i)});
      assert.equal(result.ok, true, result.reason);
    }
  }
  assert.equal(session.snapshot().past.runIds.length, 64);
  assert.equal(session.snapshot().past.eventIds.length, 256);
  assert.equal(restartQuestSession({storage, definition: FAROL, ...who, runId: id('run', 65)}).reason, 'run-limit');
  assert.ok(storage.getItem(storageKey(who.scope)).length < 65536);
});

/* ---------- 4. gravações simultâneas ---------- */
/* Encaixa a ação de outra aba num ponto exato do save: antes ou depois da enésima chamada. */
function interleave(storage, method, when, action) {
  const original = storage[method].bind(storage);
  storage[method] = (...args) => {
    storage[method] = original;
    if (when === 'before') { action(); return original(...args); }
    const result = original(...args);
    action();
    return result;
  };
}
test('4. outra aba grava entre a minha escrita e a releitura: o save dela fica', () => {
  const {storage, session: one} = saved('accept', 'pista'), two = open(storage);
  let other;
  interleave(storage, 'setItem', 'after', () => {
    /* ela já tinha lido o save antigo e grava por cima */
    other = play(memory(two.snapshot()), ['dive']).snapshot();
    storage.map.set(KEY, JSON.stringify(other));
  });
  assert.deepEqual(send(one, 'pecaA'), {ok: false, reason: 'write-conflict', effects: []});
  assert.deepEqual(load(storage, A.scope).snapshot, other);
  assert.equal(one.view().steps[1].status, 'available');
});
test('4. a minha escrita falha e outra aba grava nesse meio-tempo: nada é desfeito', () => {
  for (const same of [false, true]) {
    const {storage, session: one} = saved(...BEFORE_CLAIM), two = open(storage), event = envelope(one, 'claim'), set = storage.setItem;
    let commit;
    storage.setItem = () => {
      storage.setItem = set;
      commit = two.dispatch(same ? event : {...event, eventId: 'aba-dois-claim'});
      throw new Error('QuotaExceededError');
    };
    const mine = one.dispatch(event);
    assert.equal(commit.ok, true);
    assert.deepEqual(mine, {ok: false, reason: same ? 'already-committed' : 'write-conflict', effects: []});
    assert.equal(grants(commit, mine), 1);
    assert.deepEqual(load(storage, A.scope).snapshot, two.snapshot());
  }
});
test('4. releitura com save futuro, corrompido por outro ou apagado: também fica como está', () => {
  for (const raw of ['{"schemaVersion":2}', 'lixo de outra origem', null]) {
    const {storage, session} = saved('accept');
    interleave(storage, 'setItem', 'after', () => { if (raw === null) storage.map.delete(KEY); else storage.map.set(KEY, raw); });
    assert.equal(send(session, 'pista').reason, 'write-conflict');
    assert.equal(storage.getItem(KEY), raw);
  }
});
test('4. só a sobra do próprio texto é desfeita', () => {
  for (const facts of [[], ['accept']]) {
    const {storage, session} = saved(...facts), before = storage.getItem(KEY), set = storage.setItem;
    storage.setItem = (key, value) => { storage.setItem = set; storage.map.set(key, value.slice(0, 40)); throw new Error('disco'); };
    assert.equal(send(session, facts.length ? 'pista' : 'accept').reason, 'write-failed');
    assert.equal(storage.getItem(KEY), before);
  }
});
/* Limite conhecido, registrado de propósito: sem trava, esta ordem engana qualquer conferência feita só com localStorage. */
function crossedClaims() {
  const {storage, session: one} = saved(...BEFORE_CLAIM), two = open(storage), event = envelope(one, 'claim');
  return {storage, one, two, event};
}
test('4. SEM trava, duas abas cruzadas ainda pagam duas vezes: é o motivo da trava', () => {
  const {storage, one, two, event} = crossedClaims();
  let other;
  interleave(storage, 'getItem', 'after', () => { other = two.dispatch(event); });
  const mine = one.dispatch(event);
  assert.equal(grants(mine, other), 2);
  assert.equal(load(storage, A.scope).snapshot.ledger.length, 1);
});

/* Trava sintética com as regras da Web Locks API: fila por nome, uma por vez, solta quando a promessa termina. */
function fakeLocks() {
  const tails = new Map();
  return {
    names: [],
    request(name, options, callback) {
      this.names.push(name);
      const turn = (tails.get(name) || Promise.resolve()).then(() => {
        if (options.signal && options.signal.aborted) throw new DOMException('desistiu', 'AbortError');
        return callback({name, mode: options.mode});
      });
      tails.set(name, turn.catch(() => {}));
      return turn;
    }
  };
}
test('4. COM trava, a mesma disputa paga uma vez, mesmo com host lento dentro da trava', async () => {
  const {storage, one, two, event} = crossedClaims(), locks = fakeLocks();
  const slow = (session) => withAccountLock({locks, scope: A.scope}, async () => { await null; const result = session.dispatch(event); await null; return result; });
  const results = await Promise.all([slow(one), slow(two), slow(open(storage))]);
  assert.equal(grants(...results), 1);
  assert.deepEqual(results.map((r) => r.reason), [undefined, 'already-committed', 'already-committed']);
  assert.deepEqual(new Set(locks.names), new Set([lockName(A.scope)]));
});
test('4. a trava é por conta', async () => {
  const locks = fakeLocks();
  let free;
  const held = withAccountLock({locks, scope: A.scope}, () => new Promise((resolve) => { free = resolve; }));
  assert.equal(await withAccountLock({locks, scope: B.scope}, () => 'passou'), 'passou');
  free('fim');
  assert.equal(await held, 'fim');
  assert.notEqual(lockName(A.scope), lockName(B.scope));
});
test('4. sem trava disponível, nada roda e a resposta é explícita', async () => {
  const {storage, session} = saved('accept'), raw = storage.getItem(KEY);
  const insecure = {request() { throw new DOMException('origem opaca', 'SecurityError'); }};
  const broken = {request: async () => { throw new DOMException('documento inativo', 'InvalidStateError'); }};
  const busy = {request: async (name, options, callback) => callback(null)};
  for (const locks of [undefined, null, {}, insecure, broken, busy]) {
    const result = await withAccountLock({locks, scope: A.scope}, () => assert.fail('não podia rodar'));
    assert.deepEqual(result, {ok: false, reason: 'lock-unavailable', effects: []});
  }
  assert.equal((await withAccountLock({locks: fakeLocks(), scope: 'Conta A'}, () => assert.fail('não podia rodar'))).reason, 'invalid-scope');
  assert.equal(storage.getItem(KEY), raw);
  assert.equal(session.view().status, 'accepted');
});
test('4. o host pode desistir da espera; erro dentro da tarefa aparece e solta a trava', async () => {
  const locks = fakeLocks(), stop = new AbortController();
  stop.abort();
  assert.deepEqual(await withAccountLock({locks, scope: A.scope, signal: stop.signal}, () => assert.fail('não podia rodar')), {ok: false, reason: 'lock-aborted', effects: []});
  await assert.rejects(withAccountLock({locks, scope: A.scope}, () => { throw new Error('erro do host'); }), /erro do host/);
  assert.equal(await withAccountLock({locks, scope: A.scope}, () => 'livre'), 'livre');
});
