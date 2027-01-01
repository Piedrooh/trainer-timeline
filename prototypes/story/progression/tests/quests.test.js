/* Capítulos e várias missões ao mesmo tempo, com tudo no lugar. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {A, CATALOG, catalogWith, envelope, fullRun, opened, play, questOf, sender, statusOf, types, world} from './helpers.js';

const start = (options) => { const w = world(options), session = opened(w.open()); return {...w, session, send: sender(session, A, w.catalog)}; };
const ALL = CATALOG.quests.map((quest) => quest.id);

test('conta nova: o que está aberto, o que falta para o resto, e abrir não grava', () => {
  const {session, storage} = start(), view = session.view();
  assert.deepEqual(statusOf(session, ...ALL), ['available', 'locked', 'available', 'available', 'locked', 'available']);
  assert.deepEqual(view.chapters.map((c) => [c.id, c.status]), [['capitulo-um', 'available'], ['capitulo-dois', 'locked']]);
  assert.deepEqual(questOf(session, 'principal-dois').missing, {quests: ['principal-um'], flags: ['ponte-liberada']});
  assert.deepEqual([view.revision, view.activeQuestId, view.flags], [0, null, []]);
  assert.equal(session.snapshot(), null);
  assert.deepEqual(storage.writes, []);
});

test('duas principais encadeadas com duas secundárias abertas ao mesmo tempo, intercaladas, com reabertura a cada passo', async () => {
  const w = world();
  const script = [
    ['principal-um', 'accept'], ['ilha-farol', 'accept'], ['lateral-horta', 'accept'],
    ['ilha-farol', 'pista'], ['principal-um', 'ouvir'], ['lateral-horta', 'sementes'],
    ['principal-um', 'olhar-ponte'], ['ilha-farol', 'peca-b:componente-dive'], ['ilha-farol', 'pause'],
    ['principal-um', 'achar-corda:cipo-firme'], ['lateral-horta', 'plantar'], ['principal-um', 'consertar'],
    ['principal-um', 'claim'], ['principal-dois', 'accept'], ['lateral-horta', 'claim'],
    ['ilha-farol', 'resume'], ['principal-dois', 'subir'], ['ilha-farol', 'peca-a'],
    ['principal-dois', 'tocar-sino'], ['ilha-farol', 'restaurar'], ['principal-dois', 'claim'],
    ['lateral-eco', 'accept'], ['ilha-farol', 'relato'], ['lateral-eco', 'escutar'], ['ilha-farol', 'claim'], ['lateral-eco', 'claim']
  ];
  const effects = [];
  for (const [questId, fact] of script) {
    const session = opened(w.open()), before = session.view();
    const result = await sender(session)(questId, fact);
    assert.equal(result.ok, true, questId + ' ' + fact + ' ' + result.reason);
    /* só a missão do evento anda; as outras ficam iguais, a não ser por terem aberto */
    const moved = session.view().quests.filter((quest, i) => quest.nextSequence !== before.quests[i].nextSequence).map((quest) => quest.id);
    assert.deepEqual(moved, [questId]);
    effects.push(...result.effects);
  }
  const session = opened(w.open()), view = session.view();
  assert.deepEqual(statusOf(session, 'principal-um', 'principal-dois', 'ilha-farol', 'lateral-horta', 'lateral-eco'), Array(5).fill('completed'));
  assert.deepEqual(view.chapters.map((c) => c.status), ['completed', 'completed']);
  assert.deepEqual(view.flags, ['ponte-liberada', 'horta-viva', 'sino-tocou']);
  assert.equal(view.revision, script.length);
  assert.deepEqual(effects.filter((e) => e.type === 'rewardGranted').map((e) => e.itemId), ['placa-da-ponte', 'vaso-florido', 'sino-pequeno', 'luminaria-maritima']);
  assert.deepEqual(session.snapshot().ledger.map((e) => e.rewardId), ['premio-ponte', 'premio-horta', 'premio-sino', 'recompensa-farol-v1']);
});

test('concluir a primeira principal abre o capítulo e a segunda, uma vez só', async () => {
  const {session, send} = start();
  await play(send, 'principal-um', fullRun('principal-um').slice(0, -1));
  /* objetivos prontos ainda não abrem nada: só a conclusão */
  assert.equal(questOf(session, 'principal-dois').status, 'locked');
  const {effects} = await send('principal-um', 'claim');
  assert.deepEqual(effects.map(({questId, runId, ...rest}) => rest), [
    {type: 'rewardGranted', rewardId: 'premio-ponte', kind: 'decorationUnlock', itemId: 'placa-da-ponte'},
    {type: 'questCompleted'}, {type: 'flagSet', flagId: 'ponte-liberada'},
    {type: 'chapterUnlocked', chapterId: 'capitulo-dois'}, {type: 'questUnlocked', unlockedQuestId: 'principal-dois'}
  ]);
  assert.ok(effects.every((e) => e.questId === 'principal-um' && e.runId === questOf(session, 'principal-um').runId));
  assert.equal(questOf(session, 'principal-dois').status, 'available');
});

test('pré-requisito não cumprido: nem aceitar, nem etapa, nem recompensa', async () => {
  const {session, send, storage} = start();
  assert.equal((await send('principal-dois', 'accept')).reason, 'chapter-locked');
  for (const fact of ['subir', 'tocar-sino', 'claim', 'pause', 'abandon']) assert.equal((await send('principal-dois', fact)).reason, 'not-accepted');
  assert.deepEqual(storage.writes, []);
  /* capítulo aberto não basta quando a missão ainda pede outra coisa */
  await play(send, 'principal-um');
  assert.equal((await send('lateral-eco', 'accept')).reason, 'prerequisites-not-met');
  assert.deepEqual(questOf(session, 'lateral-eco').missing, {quests: [], flags: ['sino-tocou', 'horta-viva']});
  await play(send, 'principal-dois');
  assert.equal((await send('lateral-eco', 'accept')).reason, 'prerequisites-not-met');
  await play(send, 'lateral-horta');
  assert.equal((await send('lateral-eco', 'accept')).ok, true);
});

test('abandonar a principal não abre a próxima nem atrapalha as outras', async () => {
  const {session, send} = start();
  await play(send, 'lateral-horta', ['accept', 'sementes']);
  await play(send, 'principal-um', ['accept', 'ouvir', 'abandon']);
  assert.deepEqual(statusOf(session, 'principal-um', 'principal-dois', 'lateral-horta'), ['abandoned', 'locked', 'active']);
  assert.equal(questOf(session, 'principal-um').acceptable, true);
  assert.equal((await send('principal-um', 'olhar-ponte')).reason, 'quest-abandoned');
  /* recomeça do zero, com outro runId, e a sequência da missão continua */
  assert.equal(questOf(session, 'principal-um').nextSequence, 4);
  const effects = await play(send, 'principal-um');
  assert.equal(types(effects).filter((type) => type === 'rewardGranted').length, 1);
  assert.equal(session.snapshot().quests.find((q) => q.questId === 'principal-um').runs.length, 2);
});

test('pausar uma missão não para as outras', async () => {
  const {session, send} = start();
  for (const id of ['principal-um', 'ilha-farol', 'lateral-horta']) await send(id, 'accept');
  await send('ilha-farol', 'pista');
  assert.deepEqual(types((await send('ilha-farol', 'pause')).effects), ['questPaused']);
  for (const fact of ['peca-a', 'claim']) assert.equal((await send('ilha-farol', fact)).reason, 'quest-paused');
  assert.equal((await send('ilha-farol', 'pause')).reason, 'already-paused');
  assert.equal((await send('principal-um', 'resume')).reason, 'not-paused');
  await play(send, 'principal-um', fullRun('principal-um').slice(1));
  await play(send, 'lateral-horta', fullRun('lateral-horta').slice(1));
  assert.equal(questOf(session, 'ilha-farol').status, 'paused');
  assert.deepEqual(types((await send('ilha-farol', 'resume')).effects), ['questResumed']);
  assert.deepEqual(questOf(session, 'ilha-farol').steps.map((s) => s.status), ['done', 'available', 'available', 'locked', 'locked']);
  await play(send, 'ilha-farol', ['peca-b', 'peca-a', 'restaurar', 'relato', 'claim']);
});

test('uma recompensa não sai duas vezes: nem com outro eventId, nem com outra execução', async () => {
  const {session, send} = start();
  await play(send, 'lateral-horta');
  assert.equal((await send('lateral-horta', 'claim')).reason, 'reward-already-claimed');
  assert.equal((await send('lateral-horta', 'accept')).reason, 'quest-completed');
  assert.equal(session.snapshot().ledger.length, 1);
});

test('missão repetível: o prêmio único sai uma vez, a lembrança sai por execução', async () => {
  const {session, send} = start(), runs = [];
  for (let n = 0; n < 5; n++) runs.push((await play(send, 'lateral-ronda')).filter((e) => e.type === 'rewardGranted').map((e) => e.rewardId));
  assert.deepEqual(runs, [['premio-ronda', 'lembranca-ronda'], ...Array(4).fill(['lembranca-ronda'])]);
  const view = questOf(session, 'lateral-ronda'), {ledger} = session.snapshot();
  assert.deepEqual([view.status, view.acceptable, view.completions], ['completed', true, 5]);
  assert.equal(new Set(ledger.filter((e) => e.grant === 'perRun').map((e) => e.runId)).size, 5);
  /* um runId já pago não volta, mesmo que a execução antiga já não esteja guardada */
  assert.equal(session.snapshot().quests[0].runs.length, 2);
  for (const entry of ledger) assert.equal((await send('lateral-ronda', 'accept', {runId: entry.runId})).reason, 'run-id-reused');
});

test('objetivo em destaque é opcional, só aceita missão em andamento e não muda progresso', async () => {
  const {session, send, storage, open} = start();
  assert.equal((await session.selectQuest('principal-um')).reason, 'not-accepted');
  assert.equal((await session.selectQuest('nao-existe')).reason, 'unknown-quest');
  await send('principal-um', 'accept'); await send('ilha-farol', 'accept');
  const quests = session.view().quests;
  assert.deepEqual(await session.selectQuest('ilha-farol'), {ok: true, effects: []});
  assert.deepEqual(session.view().quests, quests);
  assert.equal(opened(open()).view().activeQuestId, 'ilha-farol');
  const writes = storage.writes.length;
  assert.equal((await session.selectQuest('ilha-farol')).ok, true);
  assert.equal(storage.writes.length, writes);
  /* destacar uma não impede a outra de andar; pausar, abandonar ou concluir tira o destaque */
  assert.equal((await send('principal-um', 'ouvir')).ok, true);
  await send('ilha-farol', 'pause');
  assert.equal(session.view().activeQuestId, null);
  assert.equal((await session.selectQuest('ilha-farol')).reason, 'quest-paused');
  await session.selectQuest('principal-um'); await send('principal-um', 'abandon');
  assert.equal(session.view().activeQuestId, null);
  await play(send, 'lateral-horta', ['accept', 'sementes', 'plantar']);
  await session.selectQuest('lateral-horta'); await send('lateral-horta', 'claim');
  assert.equal(session.view().activeQuestId, null);
  await play(send, 'lateral-ronda', ['accept']); await session.selectQuest('lateral-ronda');
  assert.equal((await session.selectQuest(null)).ok, true);
  assert.equal(session.view().activeQuestId, null);
});

test('alvo, mapa, tipo, etapa e ordem errados não dão progresso', async () => {
  const {session, send, storage} = start();
  await play(send, 'principal-um', ['accept', 'ouvir']);
  const raw = [...storage.map], cases = [
    ['olhar-ponte', {mapId: 'praca-teste'}, 'wrong-map'], ['olhar-ponte', {targetId: 'sino-antigo'}, 'wrong-target'],
    ['olhar-ponte', {type: 'dialogue'}, 'wrong-type'], ['ouvir', {}, 'step-already-done'], ['consertar', {}, 'requirements-not-met'],
    ['claim', {}, 'objectives-incomplete'], ['claim', {targetId: 'npc-sineiro'}, 'wrong-target'], ['claim', {mapId: 'rio-teste'}, 'wrong-map'],
    ['pause', {targetId: 'ilha-farol'}, 'wrong-target'], ['accept', {}, 'already-accepted'], ['olhar-ponte', {runId: 'run-de-outra'}, 'wrong-run'],
    ['olhar-ponte', {questId: 'nao-existe'}, 'unknown-quest'], ['olhar-ponte', {sequence: 4}, 'sequence-gap'], ['olhar-ponte', {sequence: 1}, 'stale-sequence'],
    ['olhar-ponte', {eventId: 'ev-a-principal-um-1'}, 'duplicate-event'], ['olhar-ponte', {scope: 'conta-teste-b'}, 'wrong-scope'], ['olhar-ponte', {actorId: 'jogador-b'}, 'wrong-actor']
  ];
  for (const [fact, over, reason] of cases) assert.deepEqual(await send('principal-um', fact, over), {ok: false, reason, effects: []}, reason);
  assert.deepEqual([...storage.map], raw);
  assert.equal((await send('principal-um', 'olhar-ponte')).ok, true);
  /* eventId já usado em outra missão também não serve */
  assert.equal((await send('ilha-farol', 'accept', {eventId: 'ev-a-principal-um-1'})).reason, 'duplicate-event');
  assert.equal((await send('ilha-farol', 'accept', {runId: questOf(session, 'principal-um').runId})).reason, 'run-id-reused');
});

test('envelope torto é recusado sem lançar, e mudar o objeto depois do envio não muda o evento', async () => {
  const {session} = start(), good = envelope(session, A, CATALOG, 'principal-um', 'accept');
  const trap = new Proxy({}, {ownKeys() { throw new Error('armadilha'); }});
  for (const [raw, reason] of [
    [null, 'invalid-envelope'], ['x', 'invalid-envelope'], [[], 'invalid-envelope'], [{}, 'invalid-envelope'], [trap, 'invalid-envelope'],
    [{...good, extra: 1}, 'invalid-envelope'], [{...good, eventId: 'Com Espaço'}, 'invalid-id'], [{...good, scope: '../a'}, 'invalid-id'],
    [{...good, targetId: 'a'.repeat(65)}, 'invalid-id'], [{...good, sequence: 0}, 'invalid-sequence'], [{...good, sequence: '1'}, 'invalid-sequence'],
    [{...good, type: 'visit'}, 'unknown-type'], [{...good, type: 'complete'}, 'unknown-type'], [{...good, payload: {reward: {id: 'x'}}}, 'invalid-payload'],
    [{...good, payload: null}, 'invalid-payload'], [{...good, payload: {nota: 'a'.repeat(121)}}, 'invalid-payload']
  ]) assert.deepEqual(await session.dispatch(raw), {ok: false, reason, effects: []});
  const event = {...good, payload: {origem: 'npc', perto: true}}, pending = session.dispatch(event);
  event.questId = 'ilha-farol'; event.runId = 'outro';
  assert.equal((await pending).ok, true);
  assert.deepEqual(statusOf(session, 'principal-um', 'ilha-farol'), ['accepted', 'available']);
});

test('revisão nova da missão: execução aberta só pode ser abandonada; concluída continua valendo', async () => {
  const w = world(), send = sender(opened(w.open()));
  await play(send, 'principal-um'); await play(send, 'principal-dois', ['accept', 'subir']); await play(send, 'ilha-farol', ['accept']);
  const catalog = catalogWith((c, q) => { for (const id of ['principal-um', 'principal-dois']) { q[id].revision = 2; for (const step of q[id].steps) step.requires = []; q[id].steps[0].id = 'etapa-nova'; } });
  const session = opened(w.open(A, {catalog})), next = sender(session, A, catalog);
  assert.equal(questOf(session, 'principal-um').status, 'completed');
  assert.equal(questOf(session, 'principal-dois').outdated, true);
  assert.equal((await next('principal-dois', 'etapa-nova')).reason, 'revision-mismatch');
  assert.equal((await next('ilha-farol', 'pista')).ok, true);
  assert.equal((await next('principal-um', 'accept')).reason, 'quest-completed');
  await play(next, 'principal-dois', ['abandon', 'accept', 'etapa-nova', 'tocar-sino', 'claim']);
  /* quem ainda tem o catálogo antigo não abre nem sobrescreve o save novo */
  assert.deepEqual(w.open(), {ok: false, reason: 'newer-catalog'});
});
