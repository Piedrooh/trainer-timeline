/* Formato salvo, versão 1. Tudo que pode ser conferido é conferido: um snapshot que não poderia
   ter saído do motor é tratado como corrompido, nunca consertado em silêncio. */
import {hasExactKeys, isId, isPlainObject} from './common.js';

export const SCHEMA_VERSION = 1;
/* Quantos eventIds ficam guardados. Os mais antigos continuam barrados pela sequência. */
export const EVENT_ID_WINDOW = 128;
export const PHASES = ['available', 'accepted', 'completed', 'abandoned'];
const MAX_LEDGER = 64, MAX_PROGRESS = 32;

export function initialSnapshot({definition, scope, actorId, runId, previousRunId = null, ledger = []}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    scope,
    run: {runId, previousRunId, actorId, questId: definition.id, questRevision: definition.revision, phase: 'available', paused: false},
    progress: [],
    ledger,
    cursor: {lastSequence: 0, eventIds: []}
  };
}

/* Mesma informação, sempre com os campos na mesma ordem: dois snapshots iguais viram o mesmo texto. */
function canonical(s) {
  return {
    schemaVersion: s.schemaVersion,
    scope: s.scope,
    run: {runId: s.run.runId, previousRunId: s.run.previousRunId, actorId: s.run.actorId, questId: s.run.questId, questRevision: s.run.questRevision, phase: s.run.phase, paused: s.run.paused},
    progress: s.progress.map((p) => ({stepId: p.stepId, targetId: p.targetId, sequence: p.sequence})),
    ledger: s.ledger.map((l) => ({questId: l.questId, rewardId: l.rewardId, kind: l.kind, itemId: l.itemId, runId: l.runId, sequence: l.sequence})),
    cursor: {lastSequence: s.cursor.lastSequence, eventIds: [...s.cursor.eventIds]}
  };
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const isUnique = (list) => new Set(list).size === list.length;

function isCoherent(s) {
  if (!hasExactKeys(s, ['schemaVersion', 'scope', 'run', 'progress', 'ledger', 'cursor']) || !isId(s.scope)) return false;
  const {run, progress, ledger, cursor} = s;
  if (!hasExactKeys(run, ['runId', 'previousRunId', 'actorId', 'questId', 'questRevision', 'phase', 'paused'])) return false;
  if (!isId(run.runId) || !(run.previousRunId === null || isId(run.previousRunId)) || run.previousRunId === run.runId) return false;
  if (!isId(run.actorId) || !isId(run.questId) || !isCount(run.questRevision) || run.questRevision < 1) return false;
  if (!PHASES.includes(run.phase) || typeof run.paused !== 'boolean' || (run.paused && run.phase !== 'accepted')) return false;

  if (!hasExactKeys(cursor, ['lastSequence', 'eventIds']) || !isCount(cursor.lastSequence) || !Array.isArray(cursor.eventIds)) return false;
  const last = cursor.lastSequence;
  if (cursor.eventIds.length !== Math.min(last, EVENT_ID_WINDOW) || !cursor.eventIds.every(isId) || !isUnique(cursor.eventIds)) return false;

  /* A aceitação é sempre o evento 1, então as etapas começam no 2. */
  if (!Array.isArray(progress) || progress.length > MAX_PROGRESS) return false;
  let previous = 1;
  for (const p of progress) {
    if (!hasExactKeys(p, ['stepId', 'targetId', 'sequence']) || !isId(p.stepId) || !isId(p.targetId)) return false;
    if (!isCount(p.sequence) || p.sequence <= previous || p.sequence > last) return false;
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
  if (run.phase === 'completed') {
    return own.length === 1 && own[0].runId === run.runId && own[0].sequence === last && progress.length > 0 && last > previous;
  }
  if (own.length) return false;
  if (run.phase === 'available') return last === 0;
  /* pausar e abandonar também são eventos: vêm depois da aceitação e da última etapa */
  return run.phase === 'abandoned' || run.paused ? last > previous : last >= 1;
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
