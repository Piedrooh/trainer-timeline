/* Regra pura: (catálogo, estado, evento) → novo estado + efeitos, ou a recusa com o motivo.
   Não altera o que recebe. Proximidade, mapa e elegibilidade já foram conferidos pelo host. */
import {isId, isInt, isRecord} from './common.js';
import {STEP_TYPES} from './catalog.js';
import {EVENT_WINDOW, PER_RUN_LIMIT, RETIRED_LIMIT, RUNS_KEPT, activeQuest, allRuns, chapterOpen, eventIdAt, isOutdated, isUnlocked, lastRun, ledgerKey, markOf, openRun, recordOf, retiredCount, wasUsed} from './state.js';

const CONTROL = ['pause', 'resume', 'abandon'];
export const EVENT_TYPES = ['accept', ...STEP_TYPES, ...CONTROL, 'claim'];
const IDS = ['eventId', 'scope', 'questId', 'runId', 'mapId', 'actorId', 'targetId'];
const ENVELOPE = [...IDS, 'sequence', 'type', 'payload'];

/* Payload é anotação do host: raso, pequeno, nunca decide progresso e não é salvo. */
function isPayload(payload) {
  return isRecord(payload) && Reflect.ownKeys(payload).length <= 8 && Reflect.ownKeys(payload).every((key) => {
    const value = payload[key];
    return typeof key === 'string' && /^[a-zA-Z][a-zA-Z0-9]{0,31}$/.test(key) &&
      (value === null || typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && value.length <= 120));
  });
}

/* Copia o envelope uma vez só: mudar o objeto de fora enquanto a trava não vem não muda o evento. */
export function readEvent(raw) {
  try {
    if (!isRecord(raw, ENVELOPE)) return {reason: 'invalid-envelope'};
    const {payload, ...event} = raw;
    if (!IDS.every((key) => isId(event[key]))) return {reason: 'invalid-id'};
    if (!isInt(event.sequence, 1)) return {reason: 'invalid-sequence'};
    if (!EVENT_TYPES.includes(event.type)) return {reason: 'unknown-type'};
    if (!isPayload(payload)) return {reason: 'invalid-payload'};
    return {event};
  } catch {
    return {reason: 'invalid-envelope'};
  }
}

/* Este fato já está no save, igual? Compara posição, tipo e alvo, e não só o eventId. */
function isCommitted(quest, record, event) {
  const run = record.runs.find((item) => item.runId === event.runId);
  if (!run || event.sequence < run.firstSequence || event.sequence > run.lastSequence) return false;
  if (eventIdAt(run, event.sequence) !== event.eventId) return false;
  const step = run.progress.find((done) => done.sequence === event.sequence);
  if (step) return event.targetId === step.targetId && quest.steps.some((item) => item.id === step.stepId && item.type === event.type);
  if (event.sequence === run.firstSequence) return event.type === 'accept';
  if (event.sequence === run.lastSequence && run.phase !== 'accepted') return event.type === (run.phase === 'completed' ? 'claim' : 'abandon');
  const previous = run.progress.reduce((last, done) => (done.sequence < event.sequence ? done.sequence : last), run.firstSequence);
  return event.type === ((event.sequence - previous) % 2 === 1 ? 'pause' : 'resume');
}

function contactProblem(contact, event) {
  if (event.targetId !== contact.targetId) return 'wrong-target';
  return event.mapId === contact.mapId ? null : 'wrong-map';
}

function findStep(quest, run, event) {
  const byTarget = quest.steps.filter((step) => step.targets.includes(event.targetId));
  if (!byTarget.length) return {reason: 'wrong-target'};
  const byType = byTarget.filter((step) => step.type === event.type);
  if (!byType.length) return {reason: 'wrong-type'};
  const here = byType.filter((step) => step.mapId === event.mapId);
  if (!here.length) return {reason: 'wrong-map'};
  const done = new Set(run.progress.map((item) => item.stepId)), left = here.filter((step) => !done.has(step.id));
  if (!left.length) return {reason: 'step-already-done'};
  const step = left.find((item) => item.requires.every((id) => done.has(id)));
  return step ? {step} : {reason: 'requirements-not-met'};
}

const perRun = (quest) => quest.rewards.filter((reward) => reward.grant === 'perRun').length;
/* Recompensas por execução já pagas mais as que as execuções abertas ainda vão pagar: aceitar só se couber. */
function perRunTotal(rules, state) {
  const open = state.quests.filter((record) => openRun(state, record.questId)).reduce((sum, record) => sum + perRun(rules.quests.get(record.questId)), 0);
  return open + state.ledger.filter((entry) => entry.grant === 'perRun').length;
}

function accept(rules, state, quest, event) {
  const wrong = contactProblem(quest.accept, event);
  if (wrong) return {reason: wrong};
  const record = recordOf(state, quest.id) || {questId: quest.id, completions: 0, runs: []};
  if (openRun(state, quest.id)) return {reason: 'already-accepted'};
  if (quest.repeatPolicy === 'once' && record.completions) return {reason: 'quest-completed'};
  if (!chapterOpen(rules, state, quest.chapterId)) return {reason: 'chapter-locked'};
  if (!isUnlocked(rules, state, quest)) return {reason: 'prerequisites-not-met'};
  if (wasUsed(state, event.runId)) return {reason: 'run-id-reused'};
  if (perRun(quest) && perRunTotal(rules, state) + perRun(quest) > PER_RUN_LIMIT) return {reason: 'reward-limit'};
  /* terminar esta execução vai tirar outra do histórico: só começa se ainda couber a marca dela */
  const leaving = state.quests.filter((item) => openRun(state, item.questId) && item.runs.length > RUNS_KEPT).length + 1;
  if (record.runs.length >= RUNS_KEPT && retiredCount(state) + leaving > RETIRED_LIMIT) return {reason: 'run-limit'};
  const run = {
    runId: event.runId, questRevision: quest.revision, phase: 'accepted', paused: false,
    firstSequence: event.sequence, lastSequence: event.sequence, progress: [], eventIds: [event.eventId]
  };
  const next = {...record, runs: [...record.runs, run]};
  return {state: {...state, quests: record.runs.length ? state.quests.map((item) => (item === record ? next : item)) : [...state.quests, next]}, effects: [{type: 'questAccepted'}]};
}

/* Troca a execução aberta pela versão nova e acerta o que depende dela. */
function withRun(state, questId, event, change) {
  const record = recordOf(state, questId), old = lastRun(record);
  const run = {...old, ...change, lastSequence: event.sequence, eventIds: [...old.eventIds, event.eventId].slice(-EVENT_WINDOW)};
  let runs = [...record.runs.slice(0, -1), run], {retired} = state;
  if (run.phase !== 'accepted') { retired += runs.slice(0, -RUNS_KEPT).map((item) => markOf(item.runId)).join(''); runs = runs.slice(-RUNS_KEPT); }
  const next = {...record, completions: record.completions + (run.phase === 'completed' ? 1 : 0), runs};
  const stopped = run.paused || run.phase !== 'accepted';
  return {
    ...state,
    retired,
    activeQuestId: stopped && state.activeQuestId === questId ? null : state.activeQuestId,
    quests: state.quests.map((item) => (item === record ? next : item))
  };
}

/* O que abriu por causa desta conclusão. Só informa: abrir é consequência do estado, não do efeito. */
function opened(rules, before, after) {
  const chapters = [...rules.chapters.keys()].filter((id) => !chapterOpen(rules, before, id) && chapterOpen(rules, after, id));
  const quests = [...rules.quests.values()].filter((quest) => !isUnlocked(rules, before, quest) && isUnlocked(rules, after, quest));
  return [...chapters.map((chapterId) => ({type: 'chapterUnlocked', chapterId})), ...quests.map((quest) => ({type: 'questUnlocked', unlockedQuestId: quest.id}))];
}

function claim(rules, state, quest, run, event) {
  const wrong = contactProblem(quest.claim, event);
  if (wrong) return {reason: wrong};
  if (run.progress.length !== quest.steps.length) return {reason: 'objectives-incomplete'};
  const {runId} = run, paid = new Set(state.ledger.map(ledgerKey));
  const entries = quest.rewards
    .map((reward) => ({questId: quest.id, rewardId: reward.id, kind: reward.kind, itemId: reward.itemId, grant: reward.grant, runId, sequence: event.sequence}))
    .filter((entry) => !paid.has(ledgerKey(entry)));
  const flags = quest.setsFlags.filter((id) => !state.flags.some((flag) => flag.flagId === id));
  /* Conclusão, flags e recompensas nascem no mesmo estado: não existe uma sem as outras. */
  const after = {
    ...withRun(state, quest.id, event, {phase: 'completed'}),
    flags: [...state.flags, ...flags.map((flagId) => ({flagId, questId: quest.id, runId}))],
    ledger: [...state.ledger, ...entries]
  };
  return {
    state: after,
    effects: [
      ...entries.map(({rewardId, kind, itemId}) => ({type: 'rewardGranted', rewardId, kind, itemId})),
      {type: 'questCompleted'},
      ...flags.map((flagId) => ({type: 'flagSet', flagId})),
      ...opened(rules, state, after)
    ]
  };
}

function apply(rules, state, quest, event) {
  if (event.type === 'accept') return accept(rules, state, quest, event);
  const last = lastRun(recordOf(state, quest.id)), run = openRun(state, quest.id);
  if (!run) {
    if (!last || last.runId !== event.runId) return {reason: 'not-accepted'};
    if (last.phase === 'abandoned') return {reason: 'quest-abandoned'};
    return {reason: event.type === 'claim' ? 'reward-already-claimed' : 'quest-completed'};
  }
  if (run.runId !== event.runId) return {reason: 'wrong-run'};
  /* as etapas mudaram numa revisão nova: esta execução só pode ser abandonada e recomeçada */
  if (isOutdated(rules, state, quest.id) && event.type !== 'abandon') return {reason: 'revision-mismatch'};

  if (CONTROL.includes(event.type)) {
    if (event.targetId !== quest.id) return {reason: 'wrong-target'};
    if (event.type === 'abandon') return {state: withRun(state, quest.id, event, {phase: 'abandoned', paused: false}), effects: [{type: 'questAbandoned'}]};
    if ((event.type === 'pause') === run.paused) return {reason: run.paused ? 'already-paused' : 'not-paused'};
    return {state: withRun(state, quest.id, event, {paused: !run.paused}), effects: [{type: run.paused ? 'questResumed' : 'questPaused'}]};
  }
  if (run.paused) return {reason: 'quest-paused'};
  if (event.type === 'claim') return claim(rules, state, quest, run, event);

  const {step, reason} = findStep(quest, run, event);
  if (!step) return {reason};
  const progress = [...run.progress, {stepId: step.id, targetId: event.targetId, sequence: event.sequence}];
  const effects = [{type: 'stepCompleted', stepId: step.id, targetId: event.targetId}];
  if (progress.length === quest.steps.length) effects.push({type: 'objectivesComplete'});
  return {state: withRun(state, quest.id, event, {progress}), effects};
}

/* event já passou por readEvent. */
export function reduce(rules, state, event) {
  if (event.scope !== state.scope) return {ok: false, reason: 'wrong-scope'};
  if (event.actorId !== state.actorId) return {ok: false, reason: 'wrong-actor'};
  const quest = rules.quests.get(event.questId);
  if (!quest) return {ok: false, reason: 'unknown-quest'};
  const record = recordOf(state, quest.id), expected = record ? lastRun(record).lastSequence + 1 : 1;
  if (record && isCommitted(quest, record, event)) return {ok: false, reason: 'already-committed'};
  if (allRuns(state).some((run) => run.eventIds.includes(event.eventId))) return {ok: false, reason: 'duplicate-event'};
  if (event.sequence !== expected) return {ok: false, reason: event.sequence < expected ? 'stale-sequence' : 'sequence-gap'};

  const result = apply(rules, state, quest, event);
  if (result.reason) return {ok: false, reason: result.reason};
  const mark = {questId: quest.id, runId: event.runId};
  return {ok: true, state: {...result.state, activeQuestId: activeQuest(rules, result.state), revision: state.revision + 1}, effects: result.effects.map((effect) => ({...effect, ...mark}))};
}

/* Objetivo em destaque: escolha da tela, não fato de missão. Não muda progresso e pode ser vazio. */
export function selectQuest(rules, state, questId) {
  if (questId !== null) {
    if (!isId(questId) || !rules.quests.has(questId)) return {ok: false, reason: 'unknown-quest'};
    const run = openRun(state, questId);
    if (!run) return {ok: false, reason: 'not-accepted'};
    if (isOutdated(rules, state, questId)) return {ok: false, reason: 'revision-mismatch'};
    if (run.paused) return {ok: false, reason: 'quest-paused'};
  }
  return {ok: true, state: questId === state.activeQuestId ? state : {...state, activeQuestId: questId, revision: state.revision + 1}, effects: []};
}
