/* STORY-B-R1: continuidade do save, identidade das tentativas, objetivo obsoleto e troca da V1 pela V2.
   As falhas que o Dot reproduziu em c62a78e (docs/coordination/STORY-B-REVISAO-DOT.md) estão aqui, e as vizinhas delas. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {migrateFromV1, storageKey} from '../index.js';
import {compileCatalog} from '../src/catalog.js';
import {reduce} from '../src/reducer.js';
import {RETIRED_LIMIT, continues, retiredCount, validateState} from '../src/state.js';
import {MAX_CHARS} from '../src/store.js';
import {A, B, CATALOG, KEY, MemoryStorage, OLD_KEY, catalogWith, envelope, fullRun, opened, play, questOf, sender, statusOf, v1Fixture, world} from './helpers.js';

const FAROL = 'ilha-farol', P = 'principal-um';
const grants = (...results) => results.flatMap((r) => r.effects || []).filter((e) => e.type === 'rewardGranted').length;
const refusal = (reason) => ({ok: false, reason, effects: []});
/* A conta exata de facts, como outra aba a deixaria. */
async function saveOf(...moves) { const w = world(), send = sender(opened(w.open())); for (const [id, facts] of moves) await play(send, id, facts); return JSON.parse(w.storage.getItem(KEY)); }

/* ---------- 1. continuidade ---------- */
/* A sessão viu `seen`; o storage passa a ter `next`. Recusa tudo, não escreve e continua mostrando o que viu. */
async function stops(seen, next, name) {
  const w = world({storage: new MemoryStorage([[KEY, JSON.stringify(seen)]])}), session = opened(w.open()), view = session.view(), raw = JSON.stringify(next);
  w.storage.map.set(KEY, raw);
  assert.equal(w.open().ok, true, name + ': o save trocado é bem formado');
  assert.deepEqual(session.refresh(), {ok: false, reason: 'diverged-snapshot'}, name);
  assert.deepEqual(await sender(session)('lateral-horta', 'accept'), refusal('diverged-snapshot'), name);
  assert.deepEqual(await session.selectQuest(null), refusal('diverged-snapshot'), name);
  assert.equal(w.storage.getItem(KEY), raw, name);
  assert.deepEqual(w.storage.writes, [], name);
  assert.deepEqual(session.view(), view, name);
}
const higher = (save, change = () => {}) => { const next = structuredClone(save); next.revision += 50; change(next, (id) => next.quests.find((q) => q.questId === id)); return next; };

test('1. revisão maior com menos etapas: recusada, sem sobrescrever e sem apagar o que a sessão viu', async () => {
  const seen = await saveOf([P, ['accept', 'ouvir', 'achar-corda', 'olhar-ponte']]);
  await stops(seen, higher(await saveOf([P, ['accept', 'ouvir']])), 'três etapas viram uma');
  await stops(seen, higher(await saveOf([P, ['accept']])), 'nenhuma etapa');
  await stops(seen, higher(await saveOf([FAROL, ['accept']])), 'a missão sumiu');
  await stops(seen, higher(await saveOf([P, ['accept', 'ouvir', 'olhar-ponte', 'achar-corda', 'consertar']])), 'mais etapas, em outra ordem');
  await stops(seen, higher(await saveOf([P, ['accept', 'ouvir', 'achar-corda:cipo-firme', 'olhar-ponte', 'consertar']])), 'mesma etapa por outro alvo');
  await stops(seen, higher(await saveOf([P, ['accept', 'ouvir', 'pause', 'resume', 'achar-corda', 'olhar-ponte']])), 'pausa no meio do que já tinha passado');
  await stops(seen, higher(await saveOf([P, ['accept', 'ouvir', 'abandon', 'accept', 'ouvir', 'achar-corda', 'olhar-ponte']])), 'abandono antes do que já tinha passado');
});
test('1. a regressão é vista em qualquer missão, com ledger e flags intactos', async () => {
  const seen = await saveOf([P], [FAROL, ['accept', 'pista', 'peca-a']], ['lateral-horta', ['accept', 'sementes']]);
  await stops(seen, higher(await saveOf([P], [FAROL, ['accept', 'pista']], ['lateral-horta', ['accept', 'sementes', 'plantar']])), 'uma volta enquanto outra avança');
  await stops(seen, higher(await saveOf([P], [FAROL, ['accept', 'pista', 'peca-a', 'peca-b']])), 'uma some enquanto outra avança');
});
test('1. identidade e números da execução também precisam continuar', async () => {
  const seen = await saveOf([P, ['accept', 'ouvir', 'olhar-ponte']]), run = (quest) => quest(P).runs[0];
  await stops(seen, higher(seen, (s, quest) => { run(quest).runId = 'outro-run'; }), 'outro runId');
  await stops(seen, higher(seen, (s, quest) => { run(quest).eventIds[1] = 'outro-evento'; }), 'outro eventId');
  /* avançou mais eventos do que a revisão permite */
  const long = await saveOf([P, ['accept', 'ouvir', 'olhar-ponte', 'achar-corda', 'consertar']]);
  await stops(seen, {...long, revision: seen.revision + 1}, 'dois eventos em uma revisão');
  await stops(seen, higher(long, (s, quest) => { run(quest).eventIds[1] = 'outro-evento'; }), 'mais etapas, com outro eventId no passado');
  /* mesmos eventIds e mesma altura, outro fato */
  const paused = await saveOf([P, ['accept', 'ouvir', 'pause']]), resumed = await saveOf([P, ['accept', 'ouvir', 'pause', 'resume']]);
  await stops(paused, higher(await saveOf([P, ['accept', 'ouvir', 'abandon']])), 'abandono no lugar da pausa');
  await stops(resumed, higher(await saveOf([P, ['accept', 'ouvir', 'achar-corda', 'olhar-ponte', 'consertar']])), 'etapas no lugar de pausa e retomada');
  /* o registro da importação é o que permite perceber a V1 andando */
  const w = await imported('em-andamento'), from = JSON.parse(w.storage.getItem(KEY));
  await stops(from, higher(from, (s) => { s.imported.fingerprint = '1-a-b'; }), 'outra importação');
});
test('1. tentativas terminadas e compactadas: a continuidade legítima passa, a inventada não', async () => {
  const cycle = ['accept', 'ouvir', 'abandon'], w = world(), one = opened(w.open()), two = opened(w.open());
  await play(sender(one), P, ['accept', 'ouvir']); assert.equal(two.refresh().ok, true);
  /* a aba dois ficou na primeira tentativa; a um termina cinco e compacta o histórico */
  await play(sender(one), P, ['abandon', ...cycle, ...cycle, ...cycle, ...cycle, 'accept', 'ouvir']);
  const seen = JSON.parse(w.storage.getItem(KEY));
  assert.ok(seen.quests[0].runs[0].firstSequence > 3);
  assert.deepEqual(two.refresh(), {ok: true});
  assert.deepEqual(two.view(), one.view());
  await stops(seen, higher(await saveOf([P, [...cycle, ...cycle, 'accept', 'ouvir']])), 'menos tentativas');
  await stops(seen, higher(seen, (s) => { s.retired = s.retired.slice(8); }), 'tentativa antiga esquecida');
  await stops(seen, higher(seen, (s) => { s.retired = 'AAAAAAAA' + s.retired.slice(8); }), 'tentativa antiga trocada');
  const ronda = await saveOf(...Array(5).fill(['lateral-ronda']));
  await stops(ronda, higher(ronda, (s) => { s.quests[0].completions = 3; }), 'menos conclusões');
  await stops(ronda, higher(ronda, (s) => { s.ledger = s.ledger.filter((entry, i) => i !== 1); }), 'recompensa de execução compactada que sumiu');
});
test('1. o que outra aba faz de verdade continua passando: conclusão, pausa longa, seleção, revisão nova', async () => {
  const w = world(), one = opened(w.open()), two = opened(w.open()), send = sender(one);
  const follow = (name) => { assert.deepEqual(two.refresh(), {ok: true}, name); assert.deepEqual(two.view(), one.view(), name); };
  await play(send, P, ['accept', 'ouvir']); follow('etapa');
  for (let n = 0; n < 40; n++) await play(send, P, ['pause', 'resume']);
  follow('mais eventos do que a janela guarda');
  await one.selectQuest(P); follow('seleção');
  await play(send, P, ['achar-corda', 'olhar-ponte', 'consertar', 'claim']); follow('conclusão');
  await play(send, 'principal-dois'); for (let n = 0; n < 6; n++) await play(send, 'lateral-ronda'); follow('várias missões');
  /* catálogo novo: a execução velha é abandonada e recomeça na outra aba */
  await play(send, FAROL, ['accept', 'pista']);
  const catalog = catalogWith((c, q) => { q[FAROL].revision = 2; }), new1 = opened(w.open(A, {catalog})), new2 = opened(w.open(A, {catalog}));
  await play(sender(new1, A, catalog), FAROL, ['abandon', 'accept', 'pista', 'peca-a']);
  assert.deepEqual(new2.refresh(), {ok: true});
  assert.deepEqual(new2.view(), new1.view());
  /* a aba com o catálogo antigo para, e não apaga a revisão nova */
  const raw = w.storage.getItem(KEY);
  assert.deepEqual(await send(FAROL, 'peca-a'), refusal('newer-catalog'));
  assert.equal(w.storage.getItem(KEY), raw);
});

/* Uma história aleatória, com todos os saves pelo caminho. Com semente, e com a importação da V1 no meio de algumas. */
async function history(seed, moves, from = null) {
  let n = seed;
  const random = (max) => { n = (Math.imul(n, 1103515245) + 12345) >>> 0; return (n >>> 8) % max; };
  const w = world({storage: new MemoryStorage(from ? [[KEY, JSON.stringify(from)]] : [])}), session = opened(w.open()), send = sender(session), states = from ? [from] : [], importAt = from ? -1 : random(moves * 2);
  for (let move = 0; move < moves; move++) {
    if (move === importAt) { w.storage.map.set(OLD_KEY, JSON.stringify(v1Fixture('segunda-tentativa'))); await migrateFromV1({storage: w.storage, locks: w.locks, catalog: CATALOG, ...A}); session.refresh(); }
    const quest = CATALOG.quests[random(CATALOG.quests.length)], view = questOf(session, quest.id), step = view.steps.find((item) => item.status === 'available');
    const next = view.acceptable ? 'accept' : view.rewardClaimable ? 'claim' : view.status === 'paused' ? 'resume' : step ? step.id : 'accept';
    /* eventId diferente em cada história, para dois ramos nunca coincidirem por acaso */
    const result = random(12) === 0 ? await session.selectQuest(quest.id) : await send(quest.id, [next, next, next, 'abandon', 'pause'][random(5)], {eventId: 'ev-' + seed + '-' + move});
    if (result.ok && JSON.stringify(session.snapshot()) !== JSON.stringify(states.at(-1))) states.push(session.snapshot());
  }
  return states;
}
const facts = (state) => JSON.stringify(state.quests);
test('1. propriedade, em 60 histórias aleatórias: todo passado continua em todo futuro, nenhum futuro continua no passado, ramos não se misturam', async (t) => {
  const count = {passa: 0, volta: 0, ramo: 0};
  for (let seed = 1; seed <= 60; seed++) {
    const states = await history(seed, 90), at = (i) => states[Math.floor(i * (states.length - 1))];
    for (let i = 0; i < states.length; i += 3) for (let j = i; j < states.length; j += 4) {
      assert.equal(continues(states[i], states[j]), true, seed + ': ' + i + ' → ' + j); count.passa++;
      if (facts(states[i]) === facts(states[j])) continue;
      assert.equal(continues(states[j], {...states[i], revision: states[j].revision + 1000}), false, seed + ': ' + j + ' → ' + i); count.volta++;
    }
    const fork = at(0.5), left = (await history(seed + 1000, 30, fork)).at(-1), right = (await history(seed + 2000, 30, fork)).at(-1);
    assert.equal(continues(fork, left) && continues(fork, right), true);
    if (facts(left) === facts(fork) || facts(right) === facts(fork)) continue;
    assert.equal(continues(left, {...right, revision: right.revision + 1000}), false, seed + ': ramos'); count.ramo++;
  }
  t.diagnostic(`${count.passa} continuações aceitas, ${count.volta} regressões e ${count.ramo} ramos recusados`);
  assert.ok(count.volta > 1000 && count.ramo > 40);
});

/* ---------- 2. identidade das tentativas ---------- */
test('2. runId de tentativa compactada não volta, com a sequência certa, na mesma missão nem em outra', async () => {
  const w = world(), session = opened(w.open()), send = sender(session), old = [];
  for (let n = 0; n < 12; n++) { await play(send, P, ['accept', 'abandon']); old.push(questOf(session, P).runId); }
  const raw = w.storage.getItem(KEY);
  assert.equal(session.snapshot().quests[0].runs.length, 2);
  for (const tab of [session, opened(w.open())]) for (const runId of old) {
    assert.deepEqual(await sender(tab)(P, 'accept', {runId}), refusal('run-id-reused'), runId);
    assert.deepEqual(await sender(tab)('lateral-horta', 'accept', {runId}), refusal('run-id-reused'), runId);
  }
  assert.equal(w.storage.getItem(KEY), raw);
  assert.equal((await send(P, 'accept')).ok, true);
});
test('2. vale para missão repetível sem lembrança e para a execução que veio da V1', async () => {
  const catalog = catalogWith((c, q) => { q['lateral-ronda'].rewards.pop(); }), w = world({catalog, storage: new MemoryStorage([[OLD_KEY, JSON.stringify(v1Fixture('segunda-tentativa'))]])});
  assert.equal((await migrateFromV1({storage: w.storage, locks: w.locks, catalog, ...A})).status, 'imported');
  const session = opened(w.open()), send = sender(session, A, catalog), old = ['run-a-1', 'run-a-2'];
  await send(FAROL, 'abandon');
  for (let n = 0; n < 4; n++) { await play(send, FAROL, ['accept', 'abandon']); await play(send, 'lateral-ronda', fullRun('lateral-ronda')); old.push(questOf(session, FAROL).runId, questOf(session, 'lateral-ronda').runId); }
  for (const runId of old) for (const id of [FAROL, 'lateral-ronda', P]) assert.equal((await send(id, 'accept', {runId})).reason, 'run-id-reused', id + ' ' + runId);
});
test('2. o registro das tentativas antigas não pode sumir do save', async () => {
  const save = await saveOf([P, Array(5).fill(['accept', 'abandon']).flat()]);
  assert.equal(save.retired.length, 3 * 8);
  for (const retired of ['', save.retired + 'x', save.retired.slice(0, -8) + 'espaco !', undefined, null, 24]) {
    const w = world({storage: new MemoryStorage([[KEY, JSON.stringify({...save, retired})]])});
    assert.equal(w.open().reason, 'corrupt-snapshot', String(retired));
  }
  /* recompensa de uma execução que a conta nunca teve */
  const ronda = await saveOf(...Array(5).fill(['lateral-ronda']));
  ronda.ledger[0].runId = 'run-inventado';
  assert.equal(world({storage: new MemoryStorage([[KEY, JSON.stringify(ronda)]])}).open().reason, 'corrupt-snapshot');
  const clean = await saveOf([P, ['accept']]);
  assert.equal(world({storage: new MemoryStorage([[KEY, JSON.stringify({...clean, retired: save.retired})]])}).open().reason, 'corrupt-snapshot');
  /* save da primeira entrega da STORY-B, sem o registro: não dá para saber o que já foi usado */
  const {retired, ...before} = save;
  assert.equal(world({storage: new MemoryStorage([[KEY, JSON.stringify(before)]])}).open().reason, 'corrupt-snapshot');
});

test('2. o registro tem limite: recusa ao recomeçar, nunca ao terminar, e não segura missão nova', async () => {
  const rules = compileCatalog(CATALOG), save = await saveOf([P, Array(3).fill(['accept', 'abandon']).flat()], [FAROL, Array(2).fill(['accept', 'abandon']).flat()]);
  const fill = (count) => save.retired + Array.from({length: count - 1}, (_, n) => 'zz' + String(n).padStart(6, '0')).join('');
  let state = {...save, retired: fill(RETIRED_LIMIT - 1)}, id = 0;
  const send = (questId, type, sequence, runId) => {
    const quest = rules.quests.get(questId), contact = type === 'accept' ? quest.accept : {targetId: questId, mapId: 'praca-teste'};
    const result = reduce(rules, state, {eventId: 'limite-' + id++, ...A, questId, runId, sequence, type, ...contact});
    if (result.ok) { state = result.state; assert.equal(validateState(state).ok, true); }
    return result.ok || result.reason;
  };
  /* sobra uma marca, e ela é de quem aceitou primeiro */
  assert.equal(send(P, 'accept', 7, 'run-p'), true);
  assert.equal(send(FAROL, 'accept', 5, 'run-f'), 'run-limit');
  assert.equal(send(P, 'abandon', 8, 'run-p'), true);
  assert.equal(retiredCount(state), RETIRED_LIMIT);
  assert.equal(send(P, 'accept', 9, 'run-p-dois'), 'run-limit');
  assert.equal(send('lateral-horta', 'accept', 1, 'run-h'), true);
  /* somado ao pior caso de limits.test.js, ainda cabe */
  assert.ok(state.retired.length < MAX_CHARS * 0.05);
});

/* ---------- 3. objetivo de revisão obsoleta ---------- */
test('3. missão de revisão antiga não vira objetivo, e o destaque que já existia cai', async () => {
  const w = world(), old = opened(w.open());
  await play(sender(old), FAROL, ['accept', 'pista']); await play(sender(old), 'lateral-horta', ['accept']); await old.selectQuest(FAROL);
  const catalog = catalogWith((c, q) => { q[FAROL].revision = 2; }), raw = w.storage.getItem(KEY);
  const session = opened(w.open(A, {catalog})), send = sender(session, A, catalog), steps = questOf(session, FAROL);
  /* abrir não grava; a tela já não mostra o destaque */
  assert.equal(session.view().activeQuestId, null);
  assert.equal(w.storage.getItem(KEY), raw);
  assert.deepEqual(await session.selectQuest(FAROL), refusal('revision-mismatch'));
  assert.equal(w.storage.getItem(KEY), raw);
  /* a primeira gravação de qualquer missão limpa o destaque do save, sem mexer na missão antiga */
  assert.equal((await send('lateral-horta', 'sementes')).ok, true);
  assert.equal(session.snapshot().activeQuestId, null);
  assert.deepEqual(questOf(session, FAROL), steps);
  assert.equal((await session.selectQuest('lateral-horta')).ok, true);
  /* recomeçada na revisão nova, volta a poder */
  await play(send, FAROL, ['abandon', 'accept']);
  assert.equal((await session.selectQuest(FAROL)).ok, true);
  assert.equal(session.view().activeQuestId, FAROL);
});
test('3. tirar o destaque obsoleto à mão também limpa o save', async () => {
  const w = world(), old = opened(w.open());
  await play(sender(old), FAROL, ['accept']); await old.selectQuest(FAROL);
  const session = opened(w.open(A, {catalog: catalogWith((c, q) => { q[FAROL].revision = 2; })}));
  assert.deepEqual(await session.selectQuest(null), {ok: true, effects: []});
  assert.equal(JSON.parse(w.storage.getItem(KEY)).activeQuestId, null);
});

/* ---------- 4. troca da V1 pela V2 ---------- */
/* A V1 aqui é o save que a D01-R1 gravaria, escrito sob a trava dela. d01-r1.test.js repete com o motor real. */
const migrate = (w, over = {}) => migrateFromV1({storage: w.storage, locks: w.locks, catalog: CATALOG, ...A, ...over});
async function imported(name = 'pronta-para-receber') {
  const w = world({storage: new MemoryStorage([[OLD_KEY, JSON.stringify(v1Fixture(name))]])});
  assert.deepEqual(await migrate(w), {ok: true, status: 'imported'});
  return {...w, session: opened(w.open())};
}
const v1Writes = (w, save) => w.locks.request(OLD_KEY, {mode: 'exclusive'}, () => { w.storage.map.set(OLD_KEY, typeof save === 'string' ? save : JSON.stringify(save)); });

test('4. V1 → V2: a V1 pagou depois da importação, e a V2 para sem pagar nem gravar', async () => {
  const w = await imported(), raw = w.storage.getItem(KEY), send = sender(w.session);
  await v1Writes(w, v1Fixture('concluida'));
  assert.deepEqual(await send(FAROL, 'claim'), refusal('v1-changed'));
  /* a conta inteira para, não só a missão que veio da V1 */
  assert.deepEqual(await send(P, 'accept'), refusal('v1-changed'));
  assert.deepEqual(await w.session.selectQuest(null), refusal('v1-changed'));
  assert.deepEqual(w.session.refresh(), {ok: false, reason: 'v1-changed'});
  assert.deepEqual(await migrate(w), {ok: false, reason: 'v1-changed'});
  assert.equal(w.storage.getItem(KEY), raw);
  assert.equal(w.storage.getItem(OLD_KEY), JSON.stringify(v1Fixture('concluida')));
  /* consulta continua, e diz que está suspensa, também para quem abre agora */
  for (const session of [w.session, opened(w.open())]) assert.deepEqual([session.view().suspended, questOf(session, FAROL).status], ['v1-changed', 'rewardPending']);
});
test('4. qualquer mudança na V1 suspende: andar, pausar, estragar ou trocar de versão', async () => {
  for (const save of [v1Fixture('em-andamento'), v1Fixture('pausada'), v1Fixture('abandonada'), 'lixo', '', '{"schemaVersion":2}', JSON.stringify(v1Fixture('pronta-para-receber')) + ' ']) {
    const w = await imported();
    await v1Writes(w, save);
    assert.equal((await sender(w.session)(FAROL, 'claim')).reason, 'v1-changed');
  }
});
test('4. V2 → V1: a V2 paga uma vez; se a V1 ainda escrever depois, a V2 suspende na operação seguinte', async () => {
  const w = await imported(), paid = await sender(w.session)(FAROL, 'claim');
  assert.equal(grants(paid), 1);
  const raw = w.storage.getItem(KEY);
  await v1Writes(w, v1Fixture('concluida'));
  assert.deepEqual(await sender(w.session)(P, 'accept'), refusal('v1-changed'));
  assert.equal(w.storage.getItem(KEY), raw);
});
test('4. V1 igual ou arquivada pelo host: a V2 segue normalmente', async () => {
  const w = await imported(), send = sender(w.session);
  assert.equal(grants(await send(FAROL, 'claim')), 1);
  assert.equal(w.session.view().suspended, null);
  w.storage.map.delete(OLD_KEY);
  await play(send, P);
  assert.equal(opened(w.open()).view().suspended, null);
  /* uma aba velha recriou a chave arquivada */
  await v1Writes(w, v1Fixture('concluida'));
  assert.equal((await send('principal-dois', 'accept')).reason, 'v1-changed');
});
test('4. a conferência acontece com as duas travas na mão, a da V1 primeiro', async () => {
  const w = await imported();
  w.locks.names.length = 0;
  assert.equal((await sender(w.session)(P, 'accept')).ok, true);
  assert.deepEqual(w.locks.names, [OLD_KEY, KEY]);
  /* a V1 está no meio de um pagamento: a V2 espera e depois vê a mudança */
  /* receber segura as duas mesmo em conta que nunca teve V1 */
  const clean = world(), send = sender(opened(clean.open()));
  await play(send, 'lateral-horta');
  assert.deepEqual([clean.locks.names.slice(0, -2).includes(OLD_KEY), clean.locks.names.slice(-2)], [false, [OLD_KEY, KEY]]);
  let pay;
  const paying = w.locks.request(OLD_KEY, {mode: 'exclusive'}, () => new Promise((resolve) => { pay = () => { w.storage.map.set(OLD_KEY, JSON.stringify(v1Fixture('concluida'))); resolve(); }; }));
  const claim = sender(w.session)(FAROL, 'claim');
  await new Promise((resolve) => setTimeout(resolve, 5));
  pay(); await paying;
  assert.deepEqual(await claim, refusal('v1-changed'));
});
test('4. a V1 aparece, ou é importada por outra aba, enquanto esta espera só pela trava da V2: pede as duas e confere de novo', async () => {
  const w = world({storage: new MemoryStorage()}), session = opened(w.open());
  let free;
  const held = w.locks.request(KEY, {mode: 'exclusive'}, () => new Promise((resolve) => { free = resolve; })), waiting = sender(session)(P, 'accept');
  await new Promise((resolve) => setTimeout(resolve, 5));
  w.storage.map.set(OLD_KEY, JSON.stringify(v1Fixture('pronta-para-receber')));
  const importing = migrate(w);
  free(); await held;
  assert.equal((await waiting).ok, true);
  assert.equal((await importing).status, 'imported');
  /* uma vez pela migração, outra pela aba que esperava */
  assert.equal(w.locks.names.filter((name) => name === OLD_KEY).length, 2);
  assert.deepEqual(statusOf(opened(w.open()), P, FAROL), ['accepted', 'rewardPending']);
});
test('4. V1 não importada: a V2 não paga a missão que a V1 já tem', async () => {
  for (const name of ['em-andamento', 'pronta-para-receber', 'concluida', 'abandonada']) {
    const w = world({storage: new MemoryStorage([[OLD_KEY, JSON.stringify(v1Fixture(name))]])}), send = sender(opened(w.open()));
    await play(send, FAROL, fullRun(FAROL).slice(0, -1));
    const raw = w.storage.getItem(KEY);
    assert.deepEqual(await send(FAROL, 'claim'), refusal('v1-not-imported'), name);
    assert.equal(w.storage.getItem(KEY), raw);
    /* as outras missões não têm nada com isso */
    assert.equal(grants({effects: await play(send, P)}), 1);
  }
  /* V1 ilegível: não dá para saber o que já foi pago */
  for (const [raw, reason] of [['lixo', 'v1-corrupt'], ['{"schemaVersion":2}', 'v1-future-version'], [JSON.stringify({...v1Fixture('concluida'), scope: B.scope}), 'v1-scope-mismatch']]) {
    const w = world({storage: new MemoryStorage([[OLD_KEY, raw]])}), send = sender(opened(w.open()));
    await play(send, P, fullRun(P).slice(0, -1));
    assert.equal((await send(P, 'claim')).reason, reason);
  }
  /* V1 que nunca foi aceita não segura nada */
  const idle = world({storage: new MemoryStorage([[OLD_KEY, JSON.stringify(v1Fixture('disponivel'))]])});
  assert.equal(grants({effects: await play(sender(opened(idle.open())), FAROL)}), 1);
});
test('4. a V1 de uma conta não suspende a outra, e a V1 nunca é escrita', async () => {
  const w = await imported(), b = opened(w.open(B));
  await v1Writes(w, v1Fixture('concluida'));
  assert.equal((await sender(w.session)(P, 'accept')).reason, 'v1-changed');
  assert.equal(grants({effects: await play(sender(b, B), P)}), 1);
  assert.ok(w.storage.writes.every((key) => key === KEY || key === storageKey(B.scope)));
});
test('4. sem a trava da V1 a V2 não grava, mesmo com a própria trava disponível', async () => {
  const w = await imported(), raw = w.storage.getItem(KEY);
  const locks = {request: (name, options, callback) => (name === OLD_KEY ? callback(null) : w.locks.request(name, options, callback))};
  assert.deepEqual(await sender(opened(w.open(A, {locks})))(FAROL, 'claim'), refusal('lock-unavailable'));
  assert.equal(w.storage.getItem(KEY), raw);
});
