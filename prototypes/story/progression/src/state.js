/* Formato salvo, versão 2, e a conferência dele. Um save que o motor não poderia ter gerado é
   tratado como corrompido, nunca consertado em silêncio. */
import {digest, isId, isIdList, isInt, isRecord, isUnique, sameJson} from './common.js';
import {LIMITS, REWARD_KINDS} from './catalog.js';

export const SCHEMA_VERSION = 2;
/* eventIds guardados por execução. Os mais antigos continuam barrados pela sequência da missão. */
export const EVENT_WINDOW = 32;
/* Execuções terminadas guardadas por missão. Totais, flags e ledger não dependem das que saem. */
export const RUNS_KEPT = 2;
/* Tentativas antigas que já não estão guardadas, mas cujo runId nunca volta a valer. */
export const RETIRED_LIMIT = 8192;
/* Recompensas por execução que uma conta guarda. */
export const PER_RUN_LIMIT = 256;
const LEDGER_LIMIT = LIMITS.quests * LIMITS.rewards * 2 + PER_RUN_LIMIT, PAST_RUNS = 65;

const STATE = ['schemaVersion', 'scope', 'actorId', 'campaignId', 'revision', 'activeQuestId', 'quests', 'flags', 'ledger', 'retired', 'imported'];
const RUN = ['runId', 'questRevision', 'phase', 'paused', 'firstSequence', 'lastSequence', 'progress', 'eventIds'];
const ENTRY = ['questId', 'rewardId', 'kind', 'itemId', 'grant', 'runId', 'sequence'];
const PICK = {
  progress: ['stepId', 'targetId', 'sequence'], flag: ['flagId', 'questId', 'runId'], imported: ['source', 'questId', 'fingerprint', 'pastRunIds']
};

export function emptyState({campaignId, scope, actorId}) {
  return {schemaVersion: SCHEMA_VERSION, scope, actorId, campaignId, revision: 0, activeQuestId: null, quests: [], flags: [], ledger: [], retired: '', imported: null};
}

/* ---------- consultas ---------- */
export const recordOf = (state, questId) => state.quests.find((record) => record.questId === questId);
export const lastRun = (record) => (record ? record.runs[record.runs.length - 1] : undefined);
export function openRun(state, questId) {
  const run = lastRun(recordOf(state, questId));
  return run && run.phase === 'accepted' ? run : undefined;
}
export const ledgerKey = (entry) => entry.questId + '/' + entry.rewardId + (entry.grant === 'perRun' ? '/' + entry.runId : '');
export const allRuns = (state) => state.quests.flatMap((record) => record.runs);

/* ---------- identidade das tentativas ---------- */
/* De cada execução que sai do histórico fica uma marca de 8 caracteres, para sempre. state.retired é a lista delas, em ordem.
   Duas marcas iguais para runIds diferentes são quase impossíveis e só causariam uma recusa: o host gera outro runId. */
const MARK = 8, LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const markOf = (runId) => digest(runId).flatMap((n) => [0, 6, 12, 18].map((shift) => LETTERS[(n >>> shift) & 63])).join('');
export const retiredCount = (state) => state.retired.length / MARK;
function isRetired(state, runId) {
  const mark = markOf(runId);
  for (let at = 0; at < state.retired.length; at += MARK) if (state.retired.startsWith(mark, at)) return true;
  return false;
}
/* Este runId já foi de alguma tentativa desta conta, em qualquer missão? */
export function wasUsed(state, runId) {
  const kept = [...allRuns(state).map((run) => run.runId), ...(state.imported ? state.imported.pastRunIds : [])], mark = markOf(runId);
  return isRetired(state, runId) || kept.some((id) => markOf(id) === mark);
}
/* O eventId que ficou nesta posição, enquanto a janela ainda o guarda. */
export const eventIdAt = (run, sequence) => run.eventIds[run.eventIds.length - 1 - (run.lastSequence - sequence)];
/* O que falta para um pré-requisito. Só missão concluída e flag ligada contam. */
export function missingFor(state, requires) {
  const done = (id) => { const record = recordOf(state, id); return Boolean(record && record.completions); };
  return {quests: requires.quests.filter((id) => !done(id)), flags: requires.flags.filter((id) => !state.flags.some((flag) => flag.flagId === id))};
}
const isMet = (missing) => !missing.quests.length && !missing.flags.length;
export const chapterOpen = (rules, state, chapterId) => chapterId === null || isMet(missingFor(state, rules.chapters.get(chapterId).requires));
export const isUnlocked = (rules, state, quest) => chapterOpen(rules, state, quest.chapterId) && isMet(missingFor(state, quest.requires));

/* ---------- forma ---------- */
/* Mesma informação, campos sempre na mesma ordem: dois estados iguais viram o mesmo texto. */
const pick = (keys) => (value) => Object.fromEntries(keys.map((key) => [key, value[key]]));
function canonical(state) {
  return {
    ...pick(STATE)(state),
    quests: state.quests.map(({questId, completions, runs}) => ({
      questId, completions, runs: runs.map((run) => ({...pick(RUN)(run), progress: run.progress.map(pick(PICK.progress))}))
    })),
    flags: state.flags.map(pick(PICK.flag)),
    ledger: state.ledger.map(pick(ENTRY)),
    imported: state.imported && pick(PICK.imported)(state.imported)
  };
}

/* A aceitação é o primeiro evento da execução. Entre duas etapas só cabem pares de pausa e retomada. */
function isRun(run) {
  if (!isRecord(run, RUN) || !isId(run.runId) || !isInt(run.questRevision, 1) || typeof run.paused !== 'boolean') return false;
  if (!isInt(run.firstSequence, 1) || !isInt(run.lastSequence, run.firstSequence)) return false;
  if (!isIdList(run.eventIds, EVENT_WINDOW) || run.eventIds.length !== Math.min(EVENT_WINDOW, run.lastSequence - run.firstSequence + 1)) return false;
  if (!Array.isArray(run.progress) || run.progress.length > LIMITS.steps) return false;
  let previous = run.firstSequence;
  for (const done of run.progress) {
    if (!isRecord(done, PICK.progress) || !isId(done.stepId) || !isId(done.targetId)) return false;
    if (!isInt(done.sequence, previous + 1) || done.sequence > run.lastSequence || (done.sequence - previous) % 2 === 0) return false;
    previous = done.sequence;
  }
  if (!isUnique(run.progress.map((done) => done.stepId))) return false;
  const after = run.lastSequence - previous;
  if (run.phase === 'accepted') return run.paused === (after % 2 === 1);
  if (run.paused) return false;
  return run.phase === 'completed' ? run.progress.length > 0 && after % 2 === 1 : run.phase === 'abandoned' && after >= 1;
}

function isQuestRecord(record) {
  if (!isRecord(record, ['questId', 'completions', 'runs']) || !isId(record.questId) || !isInt(record.completions, 0)) return false;
  const {runs, completions} = record;
  if (!Array.isArray(runs) || !runs.length || !runs.every(isRun)) return false;
  const finished = runs.filter((run) => run.phase !== 'accepted').length, completed = runs.filter((run) => run.phase === 'completed').length;
  if (finished > RUNS_KEPT || finished < runs.length - 1 || (finished < runs.length && lastRun(record).phase !== 'accepted')) return false;
  if (!runs.every((run, i) => i === 0 || run.firstSequence === runs[i - 1].lastSequence + 1)) return false;
  /* começou depois do 1: execuções antigas já saíram, e por isso as guardadas estão no limite */
  return runs[0].firstSequence === 1 ? completions === completed : finished === RUNS_KEPT && completions >= completed;
}

function isCoherent(state) {
  if (!isRecord(state, STATE) || ![state.scope, state.actorId, state.campaignId].every(isId) || !isInt(state.revision, 1)) return false;
  const {quests, flags, ledger, imported, activeQuestId} = state;
  if (!Array.isArray(quests) || quests.length > LIMITS.quests || !quests.every(isQuestRecord) || !isUnique(quests.map((record) => record.questId))) return false;
  if (!Array.isArray(flags) || flags.length > LIMITS.flags || !Array.isArray(ledger) || ledger.length > LEDGER_LIMIT) return false;
  if (imported !== null && !(isRecord(imported, PICK.imported) && isId(imported.source) && isId(imported.questId) && isId(imported.fingerprint) &&
    isIdList(imported.pastRunIds, PAST_RUNS) && recordOf(state, imported.questId))) return false;
  const runs = allRuns(state);
  /* quem perdeu execuções deixou marca; quem não perdeu não tem por que ter */
  const trimmed = quests.filter((record) => record.runs[0].firstSequence > 1).length;
  if (typeof state.retired !== 'string' || !/^[A-Za-z0-9_-]*$/.test(state.retired) || state.retired.length % MARK || retiredCount(state) > RETIRED_LIMIT) return false;
  if (trimmed ? retiredCount(state) < trimmed : state.retired) return false;
  if (runs.some((run) => isRetired(state, run.runId))) return false;
  if (!isUnique([...runs.map((run) => run.runId), ...(imported ? imported.pastRunIds : [])]) || !isUnique(runs.flatMap((run) => run.eventIds))) return false;
  if (activeQuestId !== null && !(isId(activeQuestId) && openRun(state, activeQuestId) && !openRun(state, activeQuestId).paused)) return false;

  /* Flag e recompensa só nascem de uma conclusão desta conta. */
  const source = ({questId, runId}) => {
    const record = recordOf(state, questId);
    if (!record || !record.completions) return null;
    const run = record.runs.find((item) => item.runId === runId);
    return run ? run.phase === 'completed' && run : record.runs[0].firstSequence > 1 && isRetired(state, runId) && {lastSequence: null, before: record.runs[0].firstSequence};
  };
  for (const flag of flags) if (!isRecord(flag, PICK.flag) || !isId(flag.flagId) || !isId(flag.runId) || !source(flag)) return false;
  for (const entry of ledger) {
    if (!isRecord(entry, ENTRY) || ![entry.questId, entry.rewardId, entry.itemId, entry.runId].every(isId)) return false;
    if (!REWARD_KINDS.includes(entry.kind) || !['once', 'perRun'].includes(entry.grant) || !isInt(entry.sequence, 1)) return false;
    const run = source(entry);
    if (!run || (run.lastSequence === null ? entry.sequence >= run.before : entry.sequence !== run.lastSequence)) return false;
  }
  return isUnique(flags.map((flag) => flag.flagId)) && isUnique(ledger.map(ledgerKey));
}

/* {ok:true, state} com uma cópia limpa, ou {ok:false, reason}. Não olha o catálogo. */
export function validateState(value) {
  try {
    if (!isRecord(value)) return {ok: false, reason: 'corrupt-snapshot'};
    if (isInt(value.schemaVersion, SCHEMA_VERSION + 1)) return {ok: false, reason: 'future-version'};
    if (value.schemaVersion !== SCHEMA_VERSION || !isCoherent(value)) return {ok: false, reason: 'corrupt-snapshot'};
    return {ok: true, state: canonical(value)};
  } catch {
    return {ok: false, reason: 'corrupt-snapshot'};
  }
}

/* ---------- continuidade ---------- */
/* next é old com mais eventos no fim? Nada do que já tinha acontecido pode mudar. */
function runContinues(old, next) {
  if (sameJson(old, next)) return true;
  if (old.phase !== 'accepted' || next.questRevision !== old.questRevision || next.firstSequence !== old.firstSequence || next.lastSequence <= old.lastSequence) return false;
  const kept = next.progress.slice(0, old.progress.length);
  if (!sameJson(kept, old.progress) || next.progress.slice(kept.length).some((done) => done.sequence <= old.lastSequence)) return false;
  for (let sequence = Math.max(old.firstSequence, next.lastSequence - next.eventIds.length + 1); sequence <= old.lastSequence; sequence++) {
    const before = eventIdAt(old, sequence);
    if (before !== undefined && before !== eventIdAt(next, sequence)) return false;
  }
  return true;
}
function recordContinues(old, next, state) {
  if (!next || next.questId !== old.questId || next.runs[0].firstSequence < old.runs[0].firstSequence) return false;
  const find = (record, {runId}) => record.runs.find((run) => run.runId === runId);
  /* a execução que sumiu precisa ter saído por ser antiga, e deixado a marca */
  return old.runs.every((run) => { const now = find(next, run); return now ? runContinues(run, now) : next.runs[0].firstSequence > run.lastSequence && isRetired(state, run.runId); }) &&
    next.completions - old.completions >= next.runs.filter((run) => run.phase === 'completed' && (find(old, run) || {}).phase !== 'completed').length;
}

/* saved continua a história de known? Os dois já passaram por validateState. Revisão maior, sozinha, não prova nada. */
export function continues(known, saved) {
  const starts = (key) => sameJson(saved[key].slice(0, known[key].length), known[key]);
  if (saved.revision <= known.revision) return sameJson(saved, known);
  if (!['ledger', 'flags', 'retired'].every(starts) || (known.imported && !sameJson(known.imported, saved.imported))) return false;
  if (!known.quests.every((record, i) => recordContinues(record, saved.quests[i], saved))) return false;
  /* cada evento custa uma revisão; a importação da V1 traz vários de uma vez só */
  const arrived = known.imported || !saved.imported ? null : saved.imported.questId;
  const events = (state) => state.quests.filter((record) => record.questId !== arrived).reduce((sum, record) => sum + lastRun(record).lastSequence, 0);
  return events(saved) - events(known) <= saved.revision - known.revision;
}

/* ---------- catálogo ---------- */
/* As etapas feitas cabem nesta missão, na ordem que ela permite? */
export function stepsFit(quest, progress) {
  const done = new Set();
  for (const {stepId, targetId} of progress) {
    const step = quest.steps.find((item) => item.id === stepId);
    if (!step || !step.targets.includes(targetId) || !step.requires.every((id) => done.has(id))) return false;
    done.add(stepId);
  }
  return true;
}

/* O estado pode ter saído deste catálogo? null quando sim; senão, o motivo.
   Execução de uma revisão anterior da missão não é conferida etapa por etapa: as regras dela já mudaram. */
export function catalogProblem(rules, state) {
  if (state.campaignId !== rules.id) return 'campaign-mismatch';
  for (const {questId, completions, runs} of state.quests) {
    const quest = rules.quests.get(questId);
    if (!quest) return 'unknown-quest';
    for (const run of runs) {
      if (run.questRevision > quest.revision) return 'newer-catalog';
      if (run.questRevision < quest.revision) continue;
      if (!stepsFit(quest, run.progress) || !isUnlocked(rules, state, quest)) return 'corrupt-snapshot';
      if (quest.repeatPolicy === 'once' && (completions > 1 || (completions === 1 && lastRun({runs}).phase !== 'completed'))) return 'corrupt-snapshot';
      const paid = state.ledger.filter((entry) => entry.questId === questId);
      if (!paid.filter((entry) => entry.runId === run.runId).every((entry) => quest.rewards.some((reward) => isReward(reward, entry)))) return 'corrupt-snapshot';
      if (run.phase !== 'completed') continue;
      if (run.progress.length !== quest.steps.length) return 'corrupt-snapshot';
      if (!quest.rewards.every((reward) => paid.some((entry) => entry.rewardId === reward.id && (reward.grant === 'once' || entry.runId === run.runId)))) return 'corrupt-snapshot';
      if (!quest.setsFlags.every((id) => state.flags.some((flag) => flag.flagId === id))) return 'corrupt-snapshot';
    }
  }
  return state.flags.every((flag) => rules.flags.has(flag.flagId)) ? null : 'unknown-flag';
}
/* Execução aberta numa revisão que o catálogo já trocou: só pode ser abandonada, e por isso não é objetivo. */
export const isOutdated = (rules, state, questId) => { const run = openRun(state, questId); return Boolean(run && run.questRevision !== rules.quests.get(questId).revision); };
export const activeQuest = (rules, state) => (state.activeQuestId !== null && isOutdated(rules, state, state.activeQuestId) ? null : state.activeQuestId);
export const isReward = (reward, entry) => reward.id === entry.rewardId && reward.kind === entry.kind && reward.itemId === entry.itemId && reward.grant === entry.grant;
