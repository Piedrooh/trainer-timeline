/* Corte da V1 para a V2, com a D01-R1, a STORY-B-R1 e a FIELD-C-R1 reais e saves sintéticos. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryHost, fenceKey, fenceLegacyCore, readFence, runCutover} from '../index.js';
import {roomsFor} from '../mocks/world.js';
import {A, B, MemoryStorage, createLocks, flush, scene, story} from './cena.js';
import {folder, json, load} from './estudo.js';

folder('d03');
const core = await load('d01'), FAROL = json('d01', 'fixtures/ilha-farol.json'), CAMPAIGN = json('storyB', 'fixtures/campanha-teste.json');
const V1 = core.storageKey(A.scope), V2 = story.storageKey(A.scope), MARK = fenceKey(A.scope), ROOMS = roomsFor(CAMPAIGN);
const fixture = (name) => JSON.stringify(json('storyB', 'fixtures/v1/' + name + '.json'));
const grants = (...results) => results.flatMap((r) => r.effects ?? []).filter((e) => e.type === 'rewardGranted').length;
const phase = (w) => readFence(w.storage, A.scope).fence?.phase ?? null;
const bed = (v1 = 'pronta-para-receber') => ({storage: new MemoryStorage(v1 ? [[V1, v1.startsWith('{') ? v1 : fixture(v1)]] : []), locks: createLocks()});
const cut = (w, over) => runCutover({story, ...w, catalog: CAMPAIGN, ...A, legacyExcluded: true, ...over});
const host2 = (w, over) => scene({catalog: CAMPAIGN, rooms: ROOMS, ...w, ...over});
/* aba V1 que conhece a marca, e aba V1 publicada antes dela */
const known = (w) => fenceLegacyCore(core, {story, storage: w.storage});
const session1 = (w) => { const r = core.openQuestSession({storage: w.storage, definition: FAROL, ...A, runId: 'run-a-9'}); assert.equal(r.ok, true, r.reason); return r.session; };
const fact1 = (session, type, {targetId, mapId}) => { const {run, cursor} = session.snapshot(); return {eventId: 'v1-' + type + '-' + (cursor.lastSequence + 1), runId: run.runId, sequence: cursor.lastSequence + 1, type, mapId, actorId: A.actorId, targetId, payload: {}}; };
const pay1 = (w, engine = known(w), session = session1(w)) => engine.withAccountLock({locks: w.locks, scope: A.scope}, () => session.dispatch(fact1(session, 'claim', FAROL.claim)));
const pay2 = async (s) => { s.world.goTo('npc-pesquisador'); s.frames(); if (!s.offer()) return {ok: false, effects: []}; await s.press(); return s.labels().includes('Receber') ? s.answer('Receber') : {ok: false, effects: []}; };

test('estreia sem V1: a V2 joga direto, sem marca e sem migração', async () => {
  const w = bed(null), s = host2(w); await s.talk('npc-pescador', 'Aceitar'); assert.equal(s.row('ilha-farol').status, 'accepted');
  assert.deepEqual([...w.storage.map.keys()], [V2]); assert.equal((await pay1(w)).reason, 'story-save-found', 'a V1 não começa em cima da V2');
});

test('existe save V1 e não houve corte: a V2 não joga, e diz por quê', async () => {
  const w = bed('em-andamento'), s = host2(w); assert.equal(s.host.status().blocked, 'cutover-required'); assert.match(s.view().notice.text, /paradas por segurança/); assert.equal(s.view().quest, null);
  assert.equal((await s.host.worldFact({type: 'inspect', targetId: 'caixa-praia'})).reason, 'cutover-required'); assert.equal(w.storage.writes.length, 0);
});

test('corte completo: marca antes de migrar, V1 intacta, e a V2 continua de onde a V1 parou', async () => {
  const w = bed(), raw = w.storage.map.get(V1), order = []; const {setItem} = w.storage; w.storage.setItem = function (k, v) { order.push(k === MARK ? JSON.parse(v).phase : k); setItem.call(this, k, v); };
  const s = host2(w); assert.deepEqual(await cut(w), {ok: true, status: 'imported'}); assert.deepEqual(order, ['frozen', V2, 'v2']);
  s.storageEvent(MARK); assert.equal(s.host.status().blocked, null, 'a aba que esperava abre sozinha'); assert.equal(s.row('ilha-farol').status, 'rewardPending'); assert.equal(s.parties(), 0);
  assert.equal(grants(await pay2(s)), 1); assert.equal(s.parties(), 1); assert.equal(w.storage.map.get(V1), raw);
  assert.deepEqual(await cut(w), {ok: true, status: 'already-cut'}); assert.equal((await pay1(w)).reason, 'legacy-closed');
  await s.close(); await s.talk('npc-guia', 'Aceitar'); assert.equal(s.row('principal-um').status, 'accepted');
});

test('cada estado da V1 passa pelo corte com o mesmo total de prêmios', async () => {
  for (const [name, status, ledger] of [['disponivel', 'nothing-to-import', 0], ['em-andamento', 'imported', 0], ['pausada', 'imported', 0], ['abandonada', 'imported', 0], ['segunda-tentativa', 'imported', 0], ['concluida', 'imported', 1]]) {
    const w = bed(name), raw = w.storage.map.get(V1); assert.deepEqual(await cut(w), {ok: true, status}, name); const s = host2(w); assert.equal(s.host.status().blocked, null, name); assert.equal(s.saved(A)?.ledger.length ?? 0, ledger); assert.equal(w.storage.map.get(V1), raw); assert.equal(s.parties(), 0);
  }
  assert.deepEqual(await cut(bed(null)), {ok: true, status: 'nothing-to-import'});
});

test('V1 → V2, V2 → V1 e disputa: um prêmio só em todas as ordens', async () => {
  for (const order of ['v1 antes', 'v1 depois', 'v1 junto com o corte', 'corte junto com a v1', 'v2 e v1 juntas']) {
    const w = bed(), old = session1(w), results = [];
    if (order === 'v1 antes') results.push(await pay1(w, known(w), old));
    if (order === 'v1 junto com o corte') results.push(...(await Promise.all([pay1(w, known(w), old), cut(w)]))); else if (order === 'corte junto com a v1') results.push(...(await Promise.all([cut(w), pay1(w, known(w), old)]))); else await cut(w);
    const s = host2(w); assert.equal(s.host.status().blocked, null, order);
    if (order === 'v2 e v1 juntas') results.push(...(await Promise.all([pay2(s), pay1(w, known(w), old)]))); else results.push(await pay2(s));
    results.push(await pay1(w, known(w), old), await pay1(w)); assert.equal(grants(...results), 1, order); assert.equal(s.row('ilha-farol').status, 'completed'); assert.equal(s.saved(A).ledger.length, 1); assert.deepEqual(results.slice(-2).map((r) => r.reason), ['legacy-closed', 'legacy-closed']);
  }
});

test('interrompido em cada gravação: as duas ficam paradas, e chamar de novo termina', async () => {
  for (let n = 0; n < 3; n++) {
    const w = bed(), raw = w.storage.map.get(V1), {setItem} = w.storage; let i = 0; w.storage.setItem = function (...a) { if (i++ >= n) throw new Error('caiu'); setItem.apply(this, a); };
    const r = await cut(w); assert.equal(r.ok, false); w.storage.setItem = setItem;
    assert.deepEqual([r.reason, phase(w)], [['fence-not-saved', null], ['write-failed', 'frozen'], ['fence-not-saved', 'frozen']][n]);
    const s = host2(w); assert.equal(s.host.status().blocked, n ? 'cutover-frozen' : 'cutover-required'); if (n) assert.equal((await pay1(w)).reason, 'legacy-closed');
    assert.equal(w.storage.map.get(V1), raw); assert.equal((await cut(w)).ok, true); s.storageEvent(MARK); assert.equal(s.host.status().blocked, null); assert.equal(grants(await pay2(s), await pay1(w)), 1);
  }
});

test('migração recusada: as duas param, os dois saves ficam iguais, e só uma decisão explícita tenta de novo', async () => {
  const good = JSON.parse(fixture('pronta-para-receber')), odd = {...good, run: {...good.run, questId: 'outra-missao'}};
  for (const [text, cause] of [['{"x":', 'v1-corrupt'], [JSON.stringify({...good, schemaVersion: 7}), 'v1-future-version'], [JSON.stringify(odd), 'unknown-quest'], [JSON.stringify({...good, run: {...good.run, actorId: 'outro'}}), 'v1-actor-mismatch'], [JSON.stringify({...good, run: {...good.run, questRevision: 2}}), 'revision-mismatch']]) {
    const w = bed(text); assert.deepEqual(await cut(w), {ok: false, reason: 'cutover-refused', cause}); assert.equal(w.storage.map.get(V1), text); assert.equal(w.storage.map.has(V2), false);
    const s = host2(w); assert.equal(s.host.status().blocked, 'cutover-refused'); assert.deepEqual(s.host.journal().main, []); assert.equal((await known(w).withAccountLock({locks: w.locks, scope: A.scope}, () => assert.fail('não pode rodar'))).reason, 'legacy-closed');
    const writes = w.storage.writes.length; assert.deepEqual(await cut(w), {ok: false, reason: 'cutover-refused', cause}); assert.equal(w.storage.writes.length, writes); assert.equal((await cut(w, {retry: true})).cause, cause);
  }
});

test('recusada com a V2 já em uso: nada da V2 muda', async () => {
  const w = bed(null), s = host2(w); await s.talk('npc-pescador', 'Aceitar'); const text = w.storage.map.get(V2); w.storage.map.set(V1, fixture('em-andamento')); s.storageEvent(V1); assert.equal(s.host.status().blocked, 'cutover-required');
  assert.deepEqual(await cut(w), {ok: false, reason: 'cutover-refused', cause: 'quest-conflict'}); assert.equal(w.storage.map.get(V2), text); s.storageEvent(MARK); assert.equal(s.host.status().blocked, 'cutover-refused'); assert.equal((await s.host.worldFact({type: 'inspect', targetId: 'caixa-praia'})).ok, false);
});

test('falha passageira não vira recusa: a conta espera congelada', async () => {
  const w = bed(); assert.equal((await cut({...w, locks: null})).reason, 'lock-unavailable'); assert.equal(phase(w), null);
  let n = 0; const flaky = {request: (...a) => (++n > 2 ? Promise.reject(new Error('x')) : w.locks.request(...a))}; assert.equal((await cut({...w, locks: flaky})).reason, 'lock-unavailable'); assert.equal(phase(w), 'frozen'); assert.equal((await cut(w)).ok, true);
  const gone = new AbortController(); gone.abort(); assert.equal((await cut(bed(), {signal: gone.signal})).reason, 'lock-aborted');
});

test('duas abas cortam juntas: um corte só', async () => {
  const w = bed(), results = await Promise.all([cut(w), cut(w), cut(w)]); assert(results.every((r) => r.ok)); assert.equal(phase(w), 'v2'); assert.equal(w.storage.writes.filter((k) => k === V2).length, 1);
});

test('aba lenta que recusa depois de outra ter terminado não fecha a conta', async () => {
  const w = bed(), slow = {...story, migrateFromV1: async () => { assert.equal((await cut(w)).status, 'imported'); return {ok: false, reason: 'unknown-quest'}; }};
  assert.deepEqual(await cut(w, {story: slow}), {ok: true, status: 'already-cut'}); assert.equal(phase(w), 'v2');
});

test('marca ilegível, de outra conta ou de versão futura para as duas, e o corte não a conserta', async () => {
  const fine = {schemaVersion: 1, scope: A.scope, phase: 'v2', legacy: null, reason: null};
  for (const text of ['{', 'null', '[]', JSON.stringify({...fine, schemaVersion: 2}), JSON.stringify({...fine, scope: B.scope}), JSON.stringify({...fine, phase: 'v1'}), JSON.stringify({...fine, extra: 1})]) {
    const w = bed(); w.storage.map.set(MARK, text); assert.equal(host2(w).host.status().blocked, 'fence-invalid'); assert.equal((await pay1(w)).reason, 'fence-invalid'); assert.equal((await cut(w)).reason, 'fence-invalid'); assert.equal(w.storage.map.get(MARK), text); assert.equal(w.storage.map.has(V2), false);
  }
});

test('marca gravada enquanto a V2 espera a trava: a ação morre lá dentro', async () => {
  const w = bed(null), s = host2(w); await s.talk('npc-pescador', 'Aceitar'); const text = w.storage.map.get(V2), free = w.locks.hold(V2); s.world.goTo('npc-pescador'); const wait = s.command('pause', 'ilha-farol');
  w.storage.map.set(MARK, JSON.stringify({schemaVersion: 1, scope: A.scope, phase: 'frozen', legacy: null, reason: null})); await free(); assert.equal((await wait).reason, 'cutover-frozen'); assert.equal(w.storage.map.get(V2), text);
});

test('só conta de teste, e só com a afirmação de que não há host V1 antigo no ar', async () => {
  const w = bed(); for (const scope of ['conta-real', 'pokeranch-v3-x', '', undefined, 'conta-teste-', 'x-conta-teste-a']) assert.equal((await cut(w, {scope})).reason, 'not-a-test-account');
  for (const legacyExcluded of [undefined, false, 1, 'sim']) assert.equal((await cut(w, {legacyExcluded})).reason, 'legacy-not-excluded'); assert.equal(w.storage.writes.length, 0);
});

/* ---------- abas de antes da marca ---------- */
test('LIMITE: aba V1 de antes da marca paga outra vez depois da V2; a V2 só consegue parar a conta em seguida', async () => {
  const w = bed(), old = session1(w); await cut(w); const s = host2(w), first = await pay2(s), second = await pay1(w, core, old);
  assert.equal(grants(first, second), 2, 'se isto mudar, a D01 passou a conhecer a marca: atualizar o README'); s.storageEvent(V1); assert.equal(s.host.status().blocked, 'legacy-changed'); assert.equal((await cut(w)).reason, 'legacy-changed'); assert.equal((await cut(w, {retry: true})).reason, 'legacy-changed');
});
test('aba V1 de antes da marca grava antes da V2: a V2 para sem pagar', async () => {
  const w = bed(), old = session1(w); await cut(w); const s = host2(w); await s.press('npc-pesquisador'); const first = await pay1(w, core, old), second = await s.answer('Receber'); assert.equal(grants(first, second), 1); assert.equal(second.reason, 'legacy-changed'); assert.equal(s.parties(), 0);
});
test('aba V1 de antes da marca grava no meio do corte: o corte recusa e as duas param', async () => {
  const w = bed(), old = session1(w), {setItem} = w.storage; let done = false;
  w.storage.setItem = function (k, v) { setItem.call(this, k, v); if (k === V2 && !done) { done = true; old.dispatch(fact1(old, 'claim', FAROL.claim)); } };
  assert.deepEqual(await cut(w), {ok: false, reason: 'cutover-refused', cause: 'legacy-changed'}); assert.equal(host2(w).host.status().blocked, 'cutover-refused'); assert.equal((await cut(w, {retry: true})).cause, 'v1-changed');
});
test('sem nada para importar, uma V1 antiga que nasce depois também para a conta; arquivar a chave V1 não', async () => {
  const w = bed(null); await cut(w); const s = host2(w); await s.talk('npc-pescador', 'Aceitar'); const old = session1(w); await core.withAccountLock({locks: w.locks, scope: A.scope}, () => old.dispatch(fact1(old, 'accept', FAROL.accept))); s.storageEvent(V1); assert.equal(s.host.status().blocked, 'legacy-changed');
  const x = bed(); await cut(x); x.storage.map.delete(V1); const t = host2(x); assert.equal(t.host.status().blocked, null); assert.equal(grants(await pay2(t)), 1);
});

test('o host V1 real (FIELD-C-R1), sem mudar uma linha, para de gravar quando a marca aparece', async () => {
  const {createFieldHost, createFieldInput} = await load('fieldC'), [{content}, {createMockWorld}, {page}, {mountQuestUI}] = await Promise.all([load('fieldC', 'content/ilha-farol.js'), load('fieldC', 'mocks/world.js'), load('fieldC', 'tests/dom.js'), load('d03', 'quest-ui.js')]);
  const play = async (w, engine) => {
    const pg = page(), world = createMockWorld(A), outcomes = [], host = createFieldHost({core: engine, mountQuestUI, definition: FAROL, content, root: pg.root, world, input: createFieldInput(), storage: w.storage, locks: w.locks, identity: () => A, onOutcome: (o) => outcomes.push(o)});
    world.connect(host); world.place('observatorio-mare', {x: 9 * 16, y: 8 * 16}); host.tick(1 / 60); return {host, outcomes, async claim() { pg.pass(700); pg.root.querySelector('.iq-acao').click(); await flush(); while (!pg.root.querySelectorAll('.iq-opcao').length) pg.root.querySelector('.iq-segue').click(); pg.pass(700); [...pg.root.querySelectorAll('.iq-opcao')].find((b) => b.textContent === 'Receber').click(); await flush(); return outcomes.at(-1); }};
  };
  const before = bed(); assert.equal(grants(await (await play(before, known(before))).claim()), 1, 'sem corte, joga como sempre');
  const w = bed(), c = await play(w, known(w)); await cut(w); const r = await c.claim(); assert.equal(r.reason, 'legacy-closed'); assert.equal(grants(r, await pay2(host2(w))), 1); c.host.destroy();
});

test('o motor V2 só grava por dentro do host: sem uma ação em curso, a trava que ele recebe não abre', async () => {
  const w = bed(null); let inner; const spy = {...story, openStory: (o) => { const r = story.openStory(o); inner = r.session; return r; }}; const s = host2(w, {story: spy}); assert(s.host);
  const q = CAMPAIGN.quests[0]; assert.equal((await inner.dispatch({eventId: 'e-1', ...A, questId: q.id, runId: 'r-1', sequence: 1, type: 'accept', ...q.accept, payload: {}})).reason, 'lock-unavailable'); assert.equal(w.storage.writes.length, 0); assert.equal(typeof createStoryHost, 'function');
});
