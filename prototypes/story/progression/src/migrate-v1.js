/* Migração explícita de um save D01-R1 (uma missão por conta) para a V2. A chave V1 só é lida.
   Este arquivo é um adaptador do FORMATO documentado no README da D01-R1 (f73045a): não usa código de lá.
   Nada é consertado nem adivinhado: ou o save entra inteiro, ou a resposta diz por que não. */
import {copy, isId, isIdList, isInt, isRecord, isUnique} from './common.js';
import {EVENT_WINDOW, catalogProblem, emptyState, isReward, isUnlocked, recordOf, stepsFit, validateState} from './state.js';
import {prepare} from './session.js';
import {readState, storageKey, withLocks, writeState} from './store.js';

export const V1_PREFIX = 'pokeranch-quests-v1:';
const SOURCE = 'pokeranch-quests-v1';
const V1 = {chars: 65536, steps: 32, ledger: 64, events: 128, pastRuns: 64, pastEvents: 256};

/* ---------- ler a V1 ---------- */
function isV1(save) {
  if (!isRecord(save, ['schemaVersion', 'scope', 'run', 'past', 'progress', 'ledger', 'cursor']) || !isId(save.scope)) return false;
  const {run, past, progress, ledger, cursor} = save;
  if (!isRecord(run, ['runId', 'actorId', 'questId', 'questRevision', 'phase', 'paused']) || ![run.runId, run.actorId, run.questId].every(isId)) return false;
  if (!isInt(run.questRevision, 1) || typeof run.paused !== 'boolean' || (run.paused && run.phase !== 'accepted')) return false;
  if (!isRecord(cursor, ['lastSequence', 'eventIds']) || !isInt(cursor.lastSequence, 0) || !isIdList(cursor.eventIds, V1.events)) return false;
  const last = cursor.lastSequence;
  if (cursor.eventIds.length !== Math.min(last, V1.events)) return false;

  if (!isRecord(past, ['runIds', 'eventIds']) || !isIdList(past.runIds, V1.pastRuns) || !isIdList(past.eventIds, V1.pastEvents)) return false;
  if (past.runIds.includes(run.runId) || !isUnique([...past.eventIds, ...cursor.eventIds])) return false;
  if (past.runIds.length ? past.eventIds.length < Math.min(V1.pastEvents, past.runIds.length * 2) : past.eventIds.length) return false;

  if (!Array.isArray(progress) || progress.length > V1.steps) return false;
  let previous = 1;
  for (const done of progress) {
    if (!isRecord(done, ['stepId', 'targetId', 'sequence']) || !isId(done.stepId) || !isId(done.targetId) || !isInt(done.sequence, previous + 1)) return false;
    if (done.sequence > last || (done.sequence - previous) % 2 === 0) return false;
    previous = done.sequence;
  }
  if (!isUnique(progress.map((done) => done.stepId))) return false;

  if (!Array.isArray(ledger) || ledger.length > V1.ledger) return false;
  for (const entry of ledger) {
    if (!isRecord(entry, ['questId', 'rewardId', 'kind', 'itemId', 'runId', 'sequence']) || entry.kind !== 'decorationUnlock') return false;
    if (![entry.questId, entry.rewardId, entry.itemId, entry.runId].every(isId) || !isInt(entry.sequence, 1)) return false;
  }
  if (!isUnique(ledger.map((entry) => entry.questId + '/' + entry.rewardId))) return false;

  const paid = ledger.filter((entry) => entry.questId === run.questId), after = last - previous;
  if (run.phase === 'completed') return progress.length > 0 && after % 2 === 1 && paid.length === 1 && paid[0].runId === run.runId && paid[0].sequence === last;
  if (paid.length) return false;
  if (run.phase === 'available') return last === 0;
  if (run.phase === 'abandoned') return after >= 1;
  return run.phase === 'accepted' && after >= 0 && run.paused === (after % 2 === 1);
}

function readV1(storage, scope, actorId) {
  let raw, save;
  try { raw = storage.getItem(V1_PREFIX + scope); } catch { return {ok: false, reason: 'storage-unavailable'}; }
  if (raw === null || raw === undefined) return {ok: true, raw: null, save: null};
  const fail = (reason) => ({ok: false, reason, raw});
  if (typeof raw !== 'string' || raw.length > V1.chars) return fail('v1-corrupt');
  try { save = JSON.parse(raw); } catch { return fail('v1-corrupt'); }
  if (!isRecord(save)) return fail('v1-corrupt');
  if (isInt(save.schemaVersion, 2)) return fail('v1-future-version');
  if (save.schemaVersion !== 1 || !isV1(save)) return fail('v1-corrupt');
  if (save.scope !== scope) return fail('v1-scope-mismatch');
  return save.run.actorId === actorId ? {ok: true, raw, save} : fail('v1-actor-mismatch');
}

/* Percebe que a V1 mudou depois da importação. Não é segurança: é só comparação. */
function fingerprint(text) {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x85ebca6b); b ^= b >>> 13;
  }
  return [text.length, a >>> 0, b >>> 0].map((n) => n.toString(36)).join('-');
}

/* ---------- converter ---------- */
/* Regra pura: (catálogo, estado V2, save V1) → novo estado, ou o motivo. */
function convert(rules, state, save, raw) {
  const {run, past, progress, ledger, cursor} = save, fail = (reason) => ({ok: false, reason});
  const quest = rules.quests.get(run.questId);
  if (!quest) return fail('unknown-quest');
  if (recordOf(state, quest.id)) return fail('quest-conflict');
  if (run.questRevision !== quest.revision) return fail('revision-mismatch');
  if (ledger.some((entry) => entry.questId !== quest.id)) return fail('foreign-ledger-entry');
  if (!stepsFit(quest, progress) || (run.phase === 'completed' && progress.length !== quest.steps.length)) return fail('steps-mismatch');
  const entries = ledger.map(({questId, rewardId, kind, itemId, runId, sequence}) => ({questId, rewardId, kind, itemId, grant: 'once', runId, sequence}));
  if (entries.length && !(quest.rewards.length === 1 && isReward(quest.rewards[0], entries[0]))) return fail('reward-mismatch');
  if (!isUnlocked(rules, state, quest)) return fail('prerequisites-not-met');

  const completed = run.phase === 'completed';
  const flags = completed ? quest.setsFlags.filter((id) => !state.flags.some((flag) => flag.flagId === id)) : [];
  const next = {
    ...state,
    revision: state.revision + 1,
    quests: [...state.quests, {
      questId: quest.id, completions: completed ? 1 : 0,
      runs: [{
        runId: run.runId, questRevision: run.questRevision, phase: run.phase, paused: run.paused,
        firstSequence: 1, lastSequence: cursor.lastSequence, progress: copy(progress), eventIds: cursor.eventIds.slice(-EVENT_WINDOW)
      }]
    }],
    flags: [...state.flags, ...flags.map((flagId) => ({flagId, questId: quest.id, runId: run.runId}))],
    ledger: [...state.ledger, ...entries],
    imported: {source: SOURCE, questId: quest.id, fingerprint: fingerprint(raw), pastRunIds: [...past.runIds]}
  };
  /* última conferência: runId ou eventId que a V2 já usava, por exemplo */
  const checked = validateState(next);
  return checked.ok && !catalogProblem(rules, checked.state) ? {ok: true, state: checked.state} : fail('import-conflict');
}

/* {ok:true, status} com imported, already-imported ou nothing-to-import; ou {ok:false, reason}.
   Nunca devolve efeitos: o que a V1 já pagou entra no ledger sem ser pago nem comemorado de novo. */
export async function migrateFromV1({storage, locks, catalog, scope, actorId, signal} = {}) {
  const ready = prepare({storage, catalog, scope, actorId});
  if (!ready.ok) return ready;
  const {context} = ready, {rules} = context;
  return withLocks({locks, names: [V1_PREFIX + scope, storageKey(scope)], signal}, () => {
    const saved = readState(context);
    if (!saved.ok) return {ok: false, reason: saved.reason};
    const old = readV1(storage, scope, actorId), {imported} = saved.state || {};
    if (old.reason === 'storage-unavailable') return {ok: false, reason: old.reason};
    if (imported) return old.raw === null || fingerprint(old.raw) === imported.fingerprint ? {ok: true, status: 'already-imported'} : {ok: false, reason: 'v1-changed'};
    if (!old.ok) return {ok: false, reason: old.reason};
    if (!old.save || old.save.run.phase === 'available') return {ok: true, status: 'nothing-to-import'};

    const result = convert(rules, saved.state || emptyState({campaignId: rules.id, scope, actorId}), old.save, old.raw);
    if (!result.ok) return result;
    const problem = writeState(storage, saved.raw, result.state);
    if (problem && problem !== 'already-committed') return {ok: false, reason: problem};
    return {ok: true, status: 'imported'};
  });
}
