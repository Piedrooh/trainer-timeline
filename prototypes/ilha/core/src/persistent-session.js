/* Sessão que grava antes de avançar: dispatch só responde ok depois que progresso e ledger estão salvos.
   Mesma interface de createQuestSession. */
import {QuestCoreError} from './common.js';
import {buildSession, nextRunSnapshot} from './session.js';
import {load, save} from './storage.js';

function open({storage, definition, scope, actorId, runId}, pick) {
  const saved = load(storage, scope);
  if (!saved.ok) return {ok: false, reason: saved.reason};
  try {
    const snapshot = pick(saved.snapshot);
    const session = buildSession(
      {definition, scope, actorId, runId: snapshot ? snapshot.run.runId : runId, snapshot},
      (next) => save(storage, scope, next)
    );
    return {ok: true, session};
  } catch (error) {
    if (error instanceof QuestCoreError) return {ok: false, reason: error.code};
    throw error;
  }
}

/* Retoma o que a conta tem salvo; runId só é usado quando ainda não há nada. Abrir não grava. */
export function openQuestSession(options) {
  return open(options, (snapshot) => snapshot);
}

/* Recomeça depois de um abandono. A troca fica salva quando a missão for aceita de novo. */
export function restartQuestSession(options) {
  return open(options, (snapshot) => {
    if (!snapshot) throw new QuestCoreError('run-not-abandoned');
    return nextRunSnapshot({definition: options.definition, snapshot, runId: options.runId});
  });
}
