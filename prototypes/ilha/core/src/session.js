/* Uma execução da missão em memória: createQuestSession do contrato. */
import {QuestCoreError, clone, isId} from './common.js';
import {validateDefinition} from './definition.js';
import {MAX_PAST_RUNS, initialSnapshot, matchesDefinition, pastAfter, validateSnapshot} from './snapshot.js';
import {completedSteps, objectivesDone, reduce} from './reducer.js';

function checkedDefinition(definition) {
  const {ok, errors} = validateDefinition(definition);
  if (!ok) throw new QuestCoreError('invalid-definition', errors.join('; '));
  return clone(definition);
}
function checkedSnapshot(value, definition) {
  const {ok, reason, snapshot} = validateSnapshot(value);
  if (!ok) throw new QuestCoreError(reason);
  if (snapshot.run.questId !== definition.id) throw new QuestCoreError('quest-mismatch');
  if (snapshot.run.questRevision !== definition.revision) throw new QuestCoreError('revision-mismatch');
  if (!matchesDefinition(snapshot, definition)) throw new QuestCoreError('corrupt-snapshot');
  return snapshot;
}
function needId(name, value) {
  if (!isId(value)) throw new QuestCoreError('invalid-id', name);
}

function statusOf(definition, state) {
  const {phase, paused} = state.run;
  if (phase !== 'accepted') return phase;
  if (paused) return 'paused';
  if (objectivesDone(definition, state)) return 'rewardPending';
  return state.progress.length ? 'active' : 'accepted';
}
function viewOf(definition, state) {
  const done = completedSteps(state), status = statusOf(definition, state), running = state.run.phase === 'accepted';
  return {
    status,
    steps: definition.steps.map((step) => ({
      id: step.id,
      status: done.has(step.id) ? 'done' : running && step.requires.every((id) => done.has(id)) ? 'available' : 'locked',
      text: step.text
    })),
    rewardClaimable: status === 'rewardPending',
    rewardClaimed: state.run.phase === 'completed'
  };
}

/* commit(snapshot) roda entre a regra e a memória: se não devolver ok, não há efeito a mostrar.
   Em already-committed, outra aba já tinha salvo este mesmo evento: a memória acompanha o save, sem repetir o efeito.
   Uso interno da sessão com storage; quem chama createQuestSession não precisa dele. */
export function buildSession({definition, scope, actorId, runId, snapshot}, commit = null) {
  const rules = checkedDefinition(definition);
  needId('scope', scope); needId('actorId', actorId); needId('runId', runId);
  let state;
  if (snapshot === undefined || snapshot === null) state = initialSnapshot({definition: rules, scope, actorId, runId});
  else {
    state = checkedSnapshot(snapshot, rules);
    if (state.scope !== scope) throw new QuestCoreError('scope-mismatch');
    if (state.run.actorId !== actorId) throw new QuestCoreError('actor-mismatch');
    if (state.run.runId !== runId) throw new QuestCoreError('run-mismatch');
  }
  return {
    dispatch(event) {
      const result = reduce(rules, state, event);
      if (!result.ok) return {ok: false, reason: result.reason, effects: []};
      if (commit) {
        const saved = commit(clone(result.state));
        if (!saved.ok) {
          if (saved.reason === 'already-committed') state = result.state;
          return {ok: false, reason: saved.reason, effects: []};
        }
      }
      state = result.state;
      return {ok: true, effects: result.effects};
    },
    snapshot: () => clone(state),
    view: () => viewOf(rules, state)
  };
}

export function createQuestSession({definition, scope, actorId, runId, snapshot} = {}) {
  return buildSession({definition, scope, actorId, runId, snapshot});
}

/* Depois de abandonar: nova execução, do zero, com outro runId. O ledger da conta vai junto.
   Não serve para missão em andamento nem já paga. */
export function nextRunSnapshot({definition, snapshot, runId} = {}) {
  const rules = checkedDefinition(definition), old = checkedSnapshot(snapshot, rules);
  needId('runId', runId);
  if (old.run.phase !== 'abandoned') throw new QuestCoreError('run-not-abandoned');
  const past = pastAfter(old);
  if (past.runIds.includes(runId)) throw new QuestCoreError('run-id-reused');
  if (past.runIds.length > MAX_PAST_RUNS) throw new QuestCoreError('run-limit');
  return initialSnapshot({definition: rules, scope: old.scope, actorId: old.run.actorId, runId, past, ledger: old.ledger});
}
