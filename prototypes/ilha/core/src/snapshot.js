/* Formato salvo, versão 1. Tudo que pode ser conferido é conferido: um snapshot que não poderia
   ter saído do motor é tratado como corrompido, nunca consertado em silêncio. */
import {hasExactKeys, isId, isPlainObject} from './common.js';

export const SCHEMA_VERSION = 1;
/* Quantos eventIds ficam guardados. Os mais antigos continuam barrados pela sequência. */
export const EVENT_ID_WINDOW = 128;
export const PHASES = ['available', 'accepted', 'completed', 'abandoned'];
const MAX_LEDGER = 64, MAX_PROGRESS = 32;
/* O que a conta guarda das execuções abandonadas, para nenhum ID voltar a ser usado. */
export const MAX_PAST_RUNS = 64;
const PAST_EVENT_IDS = 256;

export function initialSnapshot({definition, scope, actorId, runId, past = {runIds: [], eventIds: []}, ledger = []}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    scope,
    run: {runId, actorId, questId: definition.id, questRevision: definition.revision, phase: 'available', paused: false},
    past,
    progress: [],
    ledger,
    cursor: {lastSequence: 0, eventIds: []}
  };
}

/* O passado de quem vier depois desta execução. Só esta conta vale: a troca de execução é conferida contra ela. */
export function pastAfter(snapshot) {
  return {
    runIds: [...snapshot.past.runIds, snapshot.run.runId],
    eventIds: [...snapshot.past.eventIds, ...snapshot.cursor.eventIds].slice(-PAST_EVENT_IDS)
  };
}

/* Mesma informação, sempre com os campos na mesma ordem: dois snapshots iguais viram o mesmo texto. */
function canonical(s) {
  return {
    schemaVersion: s.schemaVersion,
    scope: s.scope,
    run: {runId: s.run.runId, actorId: s.run.actorId, questId: s.run.questId, questRevision: s.run.questRevision, phase: s.run.phase, paused: s.run.paused},
    past: {runIds: [...s.past.runIds], eventIds: [...s.past.eventIds]},
    progress: s.progress.map((p) => ({stepId: p.stepId, targetId: p.targetId, sequence: p.sequence})),
    ledger: s.ledger.map((l) => ({questId: l.questId, rewardId: l.rewardId, kind: l.kind, itemId: l.itemId, runId: l.runId, sequence: l.sequence})),
    cursor: {lastSequence: s.cursor.lastSequence, eventIds: [...s.cursor.eventIds]}
  };
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const isUnique = (list) => new Set(list).size === list.length;

function isCoherent(s) {
  if (!hasExactKeys(s, ['schemaVersion', 'scope', 'run', 'past', 'progress', 'ledger', 'cursor']) || !isId(s.scope)) return false;
  const {run, past, progress, ledger, cursor} = s;
  if (!hasExactKeys(run, ['runId', 'actorId', 'questId', 'questRevision', 'phase', 'paused'])) return false;
  if (!isId(run.runId) || !isId(run.actorId) || !isId(run.questId) || !isCount(run.questRevision) || run.questRevision < 1) return false;
  if (!PHASES.includes(run.phase) || typeof run.paused !== 'boolean' || (run.paused && run.phase !== 'accepted')) return false;

  if (!hasExactKeys(cursor, ['lastSequence', 'eventIds']) || !isCount(cursor.lastSequence) || !Array.isArray(cursor.eventIds)) return false;
  const last = cursor.lastSequence;
  if (cursor.eventIds.length !== Math.min(last, EVENT_ID_WINDOW) || !cursor.eventIds.every(isId) || !isUnique(cursor.eventIds)) return false;

  if (!hasExactKeys(past, ['runIds', 'eventIds']) || !Array.isArray(past.runIds) || !Array.isArray(past.eventIds)) return false;
  if (past.runIds.length > MAX_PAST_RUNS || past.eventIds.length > PAST_EVENT_IDS) return false;
  const runIds = [...past.runIds, run.runId], eventIds = [...past.eventIds, ...cursor.eventIds];
  if (!runIds.every(isId) || !isUnique(runIds) || !eventIds.every(isId) || !isUnique(eventIds)) return false;
  /* abandonar pede pelo menos dois eventos: aceitar e abandonar */
  if (past.runIds.length ? past.eventIds.length < Math.min(PAST_EVENT_IDS, 2 * past.runIds.length) : past.eventIds.length) return false;

  /* A aceitação é sempre o evento 1, então as etapas começam no 2.
     Entre uma etapa e outra só cabem pares de pausa e retomada. */
  if (!Array.isArray(progress) || progress.length > MAX_PROGRESS) return false;
  let previous = 1;
  for (const p of progress) {
    if (!hasExactKeys(p, ['stepId', 'targetId', 'sequence']) || !isId(p.stepId) || !isId(p.targetId)) return false;
    if (!isCount(p.sequence) || p.sequence <= previous || p.sequence > last || (p.sequence - previous) % 2 === 0) return false;
    previous = p.sequence;
  }
  if (!isUnique(progress.map((p) => p.stepId))) return false;

  if (!Array.isArray(ledger) || ledger.length > MAX_LEDGER) return false;
  for (const l of ledger) {
    if (!hasExactKeys(l, ['questId', 'rewardId', 'kind', 'itemId', 'runId', 'sequence'])) return false;
    if (![l.questId, l.rewardId, l.itemId, l.runId].every(isId) || l.kind !== 'decorationUnlock' || !isCount(l.sequence) || l.sequence < 1) return false;
  }
  if (!isUnique(ledger.map((l) => l.questId + '/' + l.rewardId))) return false;

  /* Fase, cursor e recompensa contam a mesma história. */
  const own = ledger.filter((l) => l.questId === run.questId);
  const after = last - previous;   /* eventos depois da última etapa (ou da aceitação) */
  if (run.phase === 'completed') {
    return progress.length > 0 && after % 2 === 1 && own.length === 1 && own[0].runId === run.runId && own[0].sequence === last;
  }
  if (own.length) return false;
  if (run.phase === 'available') return last === 0;
  if (run.phase === 'abandoned') return after >= 1;
  return after >= 0 && run.paused === (after % 2 === 1);
}

/* {ok:true, snapshot} com uma cópia limpa, ou {ok:false, reason}. */
export function validateSnapshot(value) {
  try {
    if (!isPlainObject(value)) return {ok: false, reason: 'corrupt-snapshot'};
    if (Number.isSafeInteger(value.schemaVersion) && value.schemaVersion > SCHEMA_VERSION) return {ok: false, reason: 'future-version'};
    if (value.schemaVersion !== SCHEMA_VERSION || !isCoherent(value)) return {ok: false, reason: 'corrupt-snapshot'};
    return {ok: true, snapshot: canonical(value)};
  } catch {
    return {ok: false, reason: 'corrupt-snapshot'};
  }
}

/* O snapshot pode mesmo ter saído desta definição? */
export function matchesDefinition(snapshot, definition) {
  const steps = new Map(definition.steps.map((step) => [step.id, step])), done = new Set();
  for (const p of snapshot.progress) {
    const step = steps.get(p.stepId);
    if (!step || !step.targets.includes(p.targetId) || !step.requires.every((id) => done.has(id))) return false;
    done.add(p.stepId);
  }
  if (snapshot.run.phase !== 'completed') return true;
  const paid = snapshot.ledger.find((l) => l.questId === definition.id);
  return done.size === steps.size && paid.rewardId === definition.reward.id && paid.itemId === definition.reward.itemId && paid.kind === definition.reward.kind;
}
