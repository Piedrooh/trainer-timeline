/* Leitor do save da D01-R1 (uma missão por conta). A chave V1 nunca é escrita por aqui.
   É um adaptador do FORMATO documentado no README da D01-R1 (f73045a): não usa código de lá. */
import {digest, isId, isIdList, isInt, isRecord, isUnique} from './common.js';

export const V1_PREFIX = 'pokeranch-quests-v1:';
const V1 = {chars: 65536, steps: 32, ledger: 64, events: 128, pastRuns: 64, pastEvents: 256};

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

export function readV1({storage, scope, actorId}) {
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

/* Percebe qualquer mudança na V1 depois da importação. Não é segurança: é só comparação. */
export const fingerprint = (text) => [text.length, ...digest(text)].map((n) => n.toString(36)).join('-');

/* A V2 pode mudar agora? null quando sim; senão, o motivo. Só vale com a trava da V1 na mão.
   Importada: qualquer diferença na V1 suspende a conta inteira, porque os dois ledgers deixaram de contar a mesma história.
   Não importada: a V2 joga, mas não paga a missão que a V1 já tem, nem paga nada se a V1 estiver ilegível. */
export function v1Problem(context, state, event) {
  const old = readV1(context);
  if (old.reason === 'storage-unavailable') return old.reason;
  if (old.raw === null) return null;
  if (state && state.imported) return fingerprint(old.raw) === state.imported.fingerprint ? null : 'v1-changed';
  if (!event || event.type !== 'claim') return null;
  if (!old.ok) return old.reason;
  const {run, ledger} = old.save;
  return (run.phase !== 'available' && run.questId === event.questId) || ledger.some((entry) => entry.questId === event.questId) ? 'v1-not-imported' : null;
}
