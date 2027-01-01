/* Migração explícita de um save D01-R1 para a V2. Nada é consertado nem adivinhado: ou o save entra
   inteiro, ou a resposta diz por que não. Importar não autoriza usar as duas versões ao mesmo tempo. */
import {copy} from './common.js';
import {EVENT_WINDOW, catalogProblem, emptyState, isReward, isUnlocked, recordOf, stepsFit, validateState} from './state.js';
import {prepare} from './session.js';
import {readState, storageKey, withLocks, writeState} from './store.js';
import {V1_PREFIX, fingerprint, readV1} from './v1.js';

const SOURCE = 'pokeranch-quests-v1';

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
    const old = readV1(context), {imported} = saved.state || {};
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
