/* Save: contas, corrupção, versão futura, falha de gravação, abas e trava. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {openStory, storageKey} from '../index.js';
import {A, B, CATALOG, KEY, MemoryStorage, catalogWith, envelope, fakeLocks, fullRun, opened, play, questOf, sender, statusOf, types, world} from './helpers.js';

const grants = (...results) => results.flatMap((r) => r.effects).filter((e) => e.type === 'rewardGranted').length;
/* Uma conta no meio do jogo: principal concluída, secundária em andamento, ronda repetida. */
async function midGame() {
  const w = world(), session = opened(w.open()), send = sender(session);
  await play(send, 'principal-um'); await play(send, 'ilha-farol', ['accept', 'pista']);
  for (let n = 0; n < 4; n++) await play(send, 'lateral-ronda');
  await session.selectQuest('ilha-farol');
  return {...w, session, send, saved: () => JSON.parse(w.storage.getItem(KEY))};
}

/* ---------- salvar e reabrir ---------- */
test('reabrir devolve a mesma coisa, sem gravar e sem repetir efeito', async () => {
  const w = await midGame(), writes = w.storage.writes.length, again = opened(w.open());
  assert.deepEqual(again.view(), w.session.view());
  assert.deepEqual(again.snapshot(), w.session.snapshot());
  assert.deepEqual(again.refresh(), {ok: true});
  assert.equal(w.storage.writes.length, writes);
  assert.ok(w.storage.writes.every((key) => key === KEY));
});

test('reenviar eventos já salvos depois de recarregar não gera efeito', async () => {
  const w = world(), events = [];
  const first = opened(w.open());
  for (const fact of fullRun('lateral-horta')) { const event = envelope(first, A, CATALOG, 'lateral-horta', fact); events.push(event); assert.equal((await first.dispatch(event)).ok, true); }
  const raw = w.storage.getItem(KEY), again = opened(w.open());
  for (const event of events) assert.deepEqual(await again.dispatch(event), {ok: false, reason: 'already-committed', effects: []});
  assert.equal(w.storage.getItem(KEY), raw);
});

/* ---------- contas ---------- */
test('duas contas no mesmo aparelho não se misturam', async () => {
  const w = world(), a = opened(w.open(A)), b = opened(w.open(B)), sendA = sender(a, A), sendB = sender(b, B);
  await play(sendA, 'principal-um'); await play(sendB, 'lateral-horta', ['accept']);
  assert.deepEqual(statusOf(a, 'principal-um', 'lateral-horta'), ['completed', 'available']);
  assert.deepEqual(statusOf(b, 'principal-um', 'lateral-horta'), ['available', 'accepted']);
  assert.equal((await sendB('principal-dois', 'accept')).reason, 'chapter-locked');
  const rawB = w.storage.getItem(storageKey(B.scope));
  /* evento da A entregue à sessão da B, com ou sem disfarce */
  const event = envelope(a, A, CATALOG, 'principal-dois', 'accept');
  assert.equal((await b.dispatch(event)).reason, 'wrong-scope');
  assert.equal((await b.dispatch({...event, scope: B.scope})).reason, 'wrong-actor');
  assert.equal((await b.dispatch({...event, scope: B.scope, actorId: B.actorId})).reason, 'chapter-locked');
  assert.equal(w.storage.getItem(storageKey(B.scope)), rawB);
  /* save da A na chave da B, ou aberto por outro jogador */
  w.storage.map.set(storageKey(B.scope), w.storage.getItem(KEY));
  assert.deepEqual(w.open(B), {ok: false, reason: 'scope-mismatch'});
  assert.deepEqual(w.open({...A, actorId: B.actorId}), {ok: false, reason: 'actor-mismatch'});
  assert.deepEqual(w.open({...A, scope: 'Conta A'}), {ok: false, reason: 'invalid-scope'});
  assert.deepEqual(w.open({...A, actorId: ''}), {ok: false, reason: 'invalid-id'});
});

/* ---------- save estragado ou do futuro ---------- */
/* Nem abre, nem é sobrescrito por quem já estava com a sessão aberta. */
async function blocked(w, raw, reason, options = {}) {
  w.storage.map.set(KEY, raw);
  const writes = w.storage.writes.length;
  assert.deepEqual(w.open(A, options), {ok: false, reason});
  assert.deepEqual(await w.send('ilha-farol', 'peca-a'), {ok: false, reason, effects: []});
  assert.equal((await w.session.selectQuest(null)).reason, reason);
  assert.equal(w.session.refresh().reason, reason);
  assert.equal(w.storage.getItem(KEY), raw);
  assert.equal(w.storage.writes.length, writes);
}
test('versão futura não abre e não é tocada', async () => {
  const w = await midGame(), save = w.saved();
  await blocked(w, JSON.stringify({...save, schemaVersion: 3}), 'future-version');
  await blocked(w, '{"schemaVersion":99,"novo":true}', 'future-version');
});
test('save corrompido não abre, não é tocado e não vira conta nova', async () => {
  const w = await midGame(), raw = w.storage.getItem(KEY);
  for (const junk of ['', 'lixo', 'null', '[]', '{}', '1', raw.slice(0, -1), raw.slice(0, 200), JSON.stringify({...w.saved(), schemaVersion: 1})]) await blocked(w, junk, 'corrupt-snapshot');
});
test('save bem formado que o motor não poderia ter gerado também é corrompido', async () => {
  const w = await midGame(), good = w.storage.getItem(KEY), quest = (s, id) => s.quests.find((q) => q.questId === id), last = (s, id) => quest(s, id).runs.at(-1);
  const cases = {
    'campo a mais': (s) => { s.nota = 1; },
    'flag sem missão concluída': (s) => { s.flags.push({flagId: 'sino-tocou', questId: 'ilha-farol', runId: last(s, 'ilha-farol').runId}); },
    'flag que sumiu': (s) => { s.flags = []; },
    'flag repetida': (s) => { s.flags.push(s.flags[0]); },
    'recompensa que sumiu': (s) => { s.ledger.shift(); },
    'recompensa repetida': (s) => { s.ledger.push(s.ledger[0]); },
    'recompensa trocada': (s) => { s.ledger[0].itemId = 'outro-item'; },
    'recompensa de missão em andamento': (s) => { s.ledger.push({questId: 'ilha-farol', rewardId: 'recompensa-farol-v1', kind: 'decorationUnlock', itemId: 'luminaria-maritima', grant: 'once', runId: last(s, 'ilha-farol').runId, sequence: 2}); },
    'conclusão sem uma etapa': (s) => { const run = last(s, 'principal-um'); run.progress.pop(); run.lastSequence = s.ledger[0].sequence = 5; run.eventIds.pop(); },
    'conclusão que não fecha': (s) => { last(s, 'principal-um').progress.pop(); },
    'etapa fora de ordem': (s) => { last(s, 'ilha-farol').progress[0].stepId = 'restaurar'; },
    'alvo de outra etapa': (s) => { last(s, 'ilha-farol').progress[0].targetId = 'caixa-praia'; },
    'total de conclusões inflado': (s) => { quest(s, 'ilha-farol').completions = 1; },
    'principal concluída duas vezes': (s) => { quest(s, 'principal-um').completions = 2; },
    'total menor do que as execuções guardadas': (s) => { quest(s, 'lateral-ronda').completions = 1; },
    'execuções esquecidas antes da hora': (s) => { quest(s, 'lateral-ronda').runs.shift(); },
    'recompensa com sequência de outro evento': (s) => { s.ledger[0].sequence = 5; },
    'lembrança antiga com sequência do futuro': (s) => { s.ledger.find((e) => e.grant === 'perRun').sequence = 99; },
    'pausa que não fecha': (s) => { last(s, 'ilha-farol').paused = true; },
    'sequência adiantada': (s) => { last(s, 'ilha-farol').lastSequence = 5; },
    'buraco entre execuções': (s) => {
      const run = last(s, 'lateral-ronda'); run.firstSequence++; run.lastSequence++; run.progress[0].sequence++; s.ledger.at(-1).sequence++;
    },
    'missão repetida': (s) => { s.quests.push(s.quests[0]); },
    'eventId repetido entre missões': (s) => { last(s, 'ilha-farol').eventIds[0] = last(s, 'principal-um').eventIds[0]; },
    'runId repetido entre missões': (s) => { last(s, 'ilha-farol').runId = last(s, 'principal-um').runId; },
    'destaque em missão concluída': (s) => { s.activeQuestId = 'principal-um'; },
    'principal aceita sem pré-requisito': (s) => {
      s.quests.push({questId: 'lateral-eco', completions: 0, runs: [{runId: 'run-x', questRevision: 1, phase: 'accepted', paused: false, firstSequence: 1, lastSequence: 1, progress: [], eventIds: ['ev-x']}]});
    },
    'revisão zero': (s) => { s.revision = 0; }
  };
  for (const [name, change] of Object.entries(cases)) {
    const save = JSON.parse(good);
    change(save);
    assert.notEqual(JSON.stringify(save), good, name);
    await assert.doesNotReject(blocked(w, JSON.stringify(save), 'corrupt-snapshot'), name);
  }
  /* conta sem nenhuma execução esquecida: o total tem de bater exatamente */
  const once = world(); await play(sender(opened(once.open())), 'lateral-ronda');
  const inflated = JSON.parse(once.storage.getItem(KEY)); inflated.quests[0].completions = 5;
  once.storage.map.set(KEY, JSON.stringify(inflated));
  assert.equal(once.open().reason, 'corrupt-snapshot');
  /* o save de onde todos saíram continua abrindo */
  w.storage.map.set(KEY, good);
  assert.equal(w.open().ok, true);
});
test('save de outra campanha ou com missão que o catálogo não conhece não abre', async () => {
  const w = await midGame(), raw = w.storage.getItem(KEY);
  const other = catalogWith((c) => { c.id = 'outra-campanha'; }), smaller = catalogWith((c) => { c.quests = c.quests.filter((q) => q.id !== 'lateral-ronda'); });
  assert.equal(w.open(A, {catalog: other}).reason, 'campaign-mismatch');
  assert.equal(w.open(A, {catalog: smaller}).reason, 'unknown-quest');
  /* catálogo que cresceu abre o save antigo normalmente */
  const bigger = catalogWith((c, q) => { c.quests.push({...structuredClone(q['lateral-horta']), id: 'lateral-nova', setsFlags: []}); });
  assert.equal(questOf(opened(w.open(A, {catalog: bigger})), 'lateral-nova').status, 'available');
  assert.equal(w.storage.getItem(KEY), raw);
});
test('save apagado, voltado no tempo ou trocado com a sessão aberta: a sessão para, sem recomeçar sozinha', async () => {
  const w = world(), session = opened(w.open()), send = sender(session);
  await send('principal-um', 'accept');
  const old = w.storage.getItem(KEY);
  await send('principal-um', 'ouvir');
  w.storage.map.delete(KEY);
  assert.equal((await send('ilha-farol', 'accept')).reason, 'save-missing');
  assert.equal(w.storage.getItem(KEY), null);
  w.storage.map.set(KEY, old);
  assert.equal((await send('ilha-farol', 'accept')).reason, 'save-rolled-back');
  assert.equal(w.storage.getItem(KEY), old);
  /* mesma altura, outra história */
  const other = sender(opened(w.open()));
  await other('ilha-farol', 'accept');
  assert.equal((await send('lateral-horta', 'accept')).reason, 'diverged-snapshot');
  /* mais alta, mas sem a recompensa que esta sessão já viu */
  const rich = world(), seen = sender(opened(rich.open()));
  await play(seen, 'lateral-horta');
  const poor = world();
  await play(sender(opened(poor.open())), 'principal-um');
  rich.storage.map.set(KEY, poor.storage.getItem(KEY));
  assert.equal((await seen('ilha-farol', 'accept')).reason, 'diverged-snapshot');
  /* reabrir é a saída */
  assert.deepEqual(statusOf(opened(w.open()), 'principal-um', 'ilha-farol'), ['accepted', 'accepted']);
});

/* ---------- falha ao gravar ---------- */
test('falha de gravação: sem efeito, save anterior inteiro, e o mesmo evento pode ser reenviado', async () => {
  const w = world(), session = opened(w.open()), send = sender(session);
  await play(send, 'principal-um', fullRun('principal-um').slice(0, -1)); await play(send, 'ilha-farol', ['accept']);
  const raw = w.storage.getItem(KEY), view = session.view(), claim = envelope(session, A, CATALOG, 'principal-um', 'claim'), set = w.storage.setItem;
  const failures = {
    'cota cheia': () => { throw new Error('QuotaExceededError'); },
    'não gravou e não avisou': () => {},
    'gravou só um pedaço': (key, value) => { w.storage.setItem = set; w.storage.map.set(key, value.slice(0, 50)); throw new Error('disco'); }
  };
  for (const [name, fail] of Object.entries(failures)) {
    w.storage.setItem = fail;
    assert.deepEqual(await session.dispatch(claim), {ok: false, reason: 'write-failed', effects: []}, name);
    w.storage.setItem = set;
    assert.equal(w.storage.getItem(KEY), raw, name);
    assert.deepEqual(session.view(), view, name);
    assert.equal(questOf(session, 'principal-dois').status, 'locked');
  }
  const result = await session.dispatch(claim);
  assert.equal(result.ok, true);
  assert.equal(grants(result), 1);
});
test('primeira gravação pela metade não deixa sobra', async () => {
  const w = world(), send = sender(opened(w.open())), set = w.storage.setItem;
  w.storage.setItem = (key, value) => { w.storage.setItem = set; w.storage.map.set(key, value.slice(0, 50)); };
  assert.equal((await send('principal-um', 'accept')).reason, 'write-failed');
  assert.equal(w.storage.getItem(KEY), null);
  assert.equal((await send('principal-um', 'accept')).ok, true);
});
test('gravação que não dá para confirmar: sem efeito agora, e o ledger continua certo', async () => {
  const w = world(), session = opened(w.open()), send = sender(session);
  await play(send, 'lateral-horta', fullRun('lateral-horta').slice(0, -1));
  const claim = envelope(session, A, CATALOG, 'lateral-horta', 'claim'), get = w.storage.getItem, set = w.storage.setItem;
  w.storage.setItem = function (key, value) { set.call(this, key, value); this.getItem = () => { throw new Error('fechou'); }; };
  assert.deepEqual(await session.dispatch(claim), {ok: false, reason: 'write-unconfirmed', effects: []});
  assert.equal((await session.dispatch(claim)).reason, 'storage-unavailable');
  w.storage.getItem = get; w.storage.setItem = set;
  assert.deepEqual(await session.dispatch(claim), {ok: false, reason: 'already-committed', effects: []});
  assert.equal(questOf(session, 'lateral-horta').rewardClaimed, true);
  assert.equal(session.snapshot().ledger.length, 1);
  /* gravou e mesmo assim deu erro: também ninguém comemora */
  const other = world(), otherSession = opened(other.open()), otherSet = other.storage.setItem;
  other.storage.setItem = function (key, value) { otherSet.call(this, key, value); throw new Error('depois'); };
  assert.equal((await sender(otherSession)('principal-um', 'accept')).reason, 'already-committed');
  assert.equal(questOf(otherSession, 'principal-um').status, 'accepted');
});
test('outro escritor fora da trava grava no meio: o save dele fica', async () => {
  for (const other of ['{"schemaVersion":3}', 'texto de outro', null]) {
    const w = world(), send = sender(opened(w.open())), set = w.storage.setItem;
    await send('principal-um', 'accept');
    w.storage.setItem = function (key, value) { set.call(this, key, value); if (other === null) this.map.delete(key); else this.map.set(key, other); };
    assert.equal((await send('principal-um', 'ouvir')).reason, 'write-conflict');
    assert.equal(w.storage.getItem(KEY), other);
  }
});
test('storage bloqueado: recusa clara', () => {
  const storage = {getItem() { throw new Error('SecurityError'); }, setItem() {}, removeItem() {}};
  assert.deepEqual(openStory({storage, locks: fakeLocks(), catalog: CATALOG, ...A}), {ok: false, reason: 'storage-unavailable'});
});

/* ---------- abas ---------- */
test('três abas pedem a mesma recompensa: uma recebe o efeito, as outras só acompanham', async () => {
  const w = world();
  await play(sender(opened(w.open())), 'principal-um', fullRun('principal-um').slice(0, -1));
  const tabs = [1, 2, 3].map(() => opened(w.open())), claim = envelope(tabs[0], A, CATALOG, 'principal-um', 'claim');
  const results = await Promise.all(tabs.map((tab) => tab.dispatch(claim)));
  assert.deepEqual(results.map((r) => r.reason), [undefined, 'already-committed', 'already-committed']);
  assert.equal(grants(...results), 1);
  assert.equal(types(results.flatMap((r) => r.effects)).filter((t) => t === 'chapterUnlocked').length, 1);
  for (const tab of tabs) assert.deepEqual(tab.view(), tabs[0].view());
  assert.equal(tabs[1].snapshot().ledger.length, 1);
});
test('mesma recompensa com eventIds diferentes, na mesma aba ou em outra: paga uma vez', async () => {
  const w = world(), one = opened(w.open());
  await play(sender(one), 'lateral-ronda', ['accept', 'lampiao']);
  const two = opened(w.open()), event = envelope(one, A, CATALOG, 'lateral-ronda', 'claim');
  const results = await Promise.all([one.dispatch(event), one.dispatch({...event, eventId: 'clique-dois'}), two.dispatch({...event, eventId: 'clique-tres'})]);
  assert.deepEqual(results.map((r) => r.reason), [undefined, 'stale-sequence', 'stale-sequence']);
  assert.equal(opened(w.open()).snapshot().ledger.length, 2);
});
test('abas em missões diferentes avançam sem uma apagar a outra, mesmo atrasadas', async () => {
  const w = world(), one = opened(w.open()), two = opened(w.open());
  for (const fact of fullRun('principal-um')) assert.equal((await sender(one)('principal-um', fact)).ok, true);
  /* a aba dois nunca se atualizou e ainda assim grava em cima do que está salvo */
  for (const fact of fullRun('lateral-horta')) assert.equal((await sender(two)('lateral-horta', fact)).ok, true);
  const fresh = opened(w.open());
  assert.deepEqual(statusOf(fresh, 'principal-um', 'lateral-horta', 'principal-dois'), ['completed', 'completed', 'available']);
  assert.deepEqual(two.view(), fresh.view());
  assert.deepEqual(one.refresh(), {ok: true});
  assert.deepEqual(one.view(), fresh.view());
});
test('mesmo eventId com outro fato não reescreve a história nem passa por já salvo', async () => {
  const w = world(), one = opened(w.open());
  await play(sender(one), 'principal-um', ['accept', 'ouvir']);
  const two = opened(w.open()), mine = envelope(one, A, CATALOG, 'principal-um', 'achar-corda'), other = envelope(two, A, CATALOG, 'principal-um', 'olhar-ponte');
  assert.equal(mine.eventId, other.eventId);
  assert.equal((await one.dispatch(mine)).ok, true);
  assert.equal((await two.dispatch(other)).reason, 'duplicate-event');
  assert.equal((await two.dispatch({...mine, targetId: 'cipo-firme'})).reason, 'duplicate-event');
  assert.equal((await two.dispatch({...mine, type: 'pause', targetId: 'principal-um'})).reason, 'duplicate-event');
  assert.equal((await two.dispatch(mine)).reason, 'already-committed');
  assert.equal((await sender(two)('principal-um', 'olhar-ponte')).ok, true);
  assert.deepEqual(two.snapshot().quests[0].runs[0].progress.map((p) => p.targetId), ['npc-guia', 'corda-velha', 'ponte-caida']);
});
test('pausa, retomada e abandono repetidos são reconhecidos pelo que foram', async () => {
  const w = world(), one = opened(w.open()), events = [];
  for (const fact of ['accept', 'pause', 'resume', 'ouvir', 'pause', 'resume', 'pause', 'abandon']) {
    const event = envelope(one, A, CATALOG, 'principal-um', fact); events.push(event);
    assert.equal((await one.dispatch(event)).ok, true, fact);
  }
  const two = opened(w.open());
  for (const event of events) assert.equal((await two.dispatch(event)).reason, 'already-committed', event.type);
  for (const [n, type] of [[1, 'resume'], [2, 'pause'], [7, 'claim'], [0, 'abandon']]) assert.equal((await two.dispatch({...events[n], type})).reason, 'duplicate-event', type);
});

/* ---------- trava ---------- */
test('sem trava disponível nada é gravado; a consulta continua', async () => {
  const insecure = {request() { throw new DOMException('origem opaca', 'SecurityError'); }};
  const broken = {request: async () => { throw new DOMException('inativo', 'InvalidStateError'); }};
  const busy = {request: async (name, options, callback) => callback(null)};
  for (const locks of [undefined, null, {}, insecure, broken, busy]) {
    const w = await midGame(), raw = w.storage.getItem(KEY), session = opened(w.open(A, {locks}));
    assert.deepEqual(await sender(session)('ilha-farol', 'peca-a'), {ok: false, reason: 'lock-unavailable', effects: []});
    assert.equal((await session.selectQuest(null)).reason, 'lock-unavailable');
    assert.equal(w.storage.getItem(KEY), raw);
    assert.equal(questOf(session, 'ilha-farol').status, 'active');
  }
});
test('a trava é por conta, e leitura e gravação acontecem só com ela', async () => {
  const w = world(), inner = fakeLocks();
  let holding = 0;
  const locks = {request: (name, options, callback) => inner.request(name, options, async (lock) => { assert.equal(options.mode, 'exclusive'); holding++; try { return await callback(lock); } finally { holding--; } })};
  const set = w.storage.setItem;
  w.storage.setItem = function (...args) { assert.equal(holding, 1); set.apply(this, args); };
  const a = opened(w.open(A, {locks})), b = opened(w.open(B, {locks}));
  await sender(a, A)('principal-um', 'accept');
  /* a conta A presa não segura a conta B */
  let free;
  const held = inner.request(storageKey(A.scope), {mode: 'exclusive'}, () => new Promise((resolve) => { free = resolve; }));
  const waiting = sender(a, A)('principal-um', 'ouvir');
  assert.equal((await sender(b, B)('principal-um', 'accept')).ok, true);
  assert.equal(questOf(a, 'principal-um').status, 'accepted');
  free(); await held;
  assert.equal((await waiting).ok, true);
  assert.deepEqual(new Set(inner.names), new Set([storageKey(A.scope), storageKey(B.scope)]));
});
test('o host pode desistir da espera', async () => {
  const w = world(), stop = new AbortController();
  stop.abort();
  const session = opened(w.open()), event = envelope(session, A, CATALOG, 'principal-um', 'accept');
  assert.deepEqual(await session.dispatch(event, {signal: stop.signal}), {ok: false, reason: 'lock-aborted', effects: []});
  assert.deepEqual(w.storage.writes, []);
  assert.equal((await session.dispatch(event)).ok, true);
});
