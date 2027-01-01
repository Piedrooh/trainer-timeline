/* Leitura e escrita conservadoras, uma chave por conta. Progresso e ledger vão na mesma escrita.
   Nunca sobrescreve save corrompido, de versão futura ou mais novo que o da memória. */
import {isId} from './common.js';
import {EVENT_ID_WINDOW, validateSnapshot} from './snapshot.js';

export const STORAGE_PREFIX = 'pokeranch-quests-v1:';
const MAX_CHARS = 65536;
const fail = (reason) => ({ok: false, reason});

export function storageKey(scope) {
  return STORAGE_PREFIX + scope;
}

function readRaw(storage, scope) {
  if (!isId(scope)) return fail('invalid-scope');
  let raw;
  try { raw = storage.getItem(storageKey(scope)); } catch { return fail('storage-unavailable'); }
  if (raw === null || raw === undefined) return {ok: true, raw: null, snapshot: null};
  if (typeof raw !== 'string' || raw.length > MAX_CHARS) return fail('corrupt-snapshot');
  let value;
  try { value = JSON.parse(raw); } catch { return fail('corrupt-snapshot'); }
  const checked = validateSnapshot(value);
  if (!checked.ok) return checked;
  if (checked.snapshot.scope !== scope) return fail('scope-mismatch');
  return {ok: true, raw, snapshot: checked.snapshot};
}

/* {ok:true, snapshot} (null quando a conta ainda não tem save) ou {ok:false, reason}. */
export function load(storage, scope) {
  const {ok, reason, snapshot} = readRaw(storage, scope);
  return ok ? {ok, snapshot} : {ok, reason};
}

/* O novo precisa continuar o que já está salvo; senão outra aba andou e este ficou para trás. */
function conflict(saved, next) {
  const kept = next.ledger.map((l) => JSON.stringify(l));
  if (!saved.ledger.every((l) => kept.includes(JSON.stringify(l)))) return 'ledger-regression';
  if (saved.run.runId !== next.run.runId) {
    if (saved.run.phase === 'abandoned' && next.run.previousRunId === saved.run.runId) return null;
    return saved.cursor.lastSequence === 0 && next.run.previousRunId === saved.run.previousRunId ? null : 'run-conflict';
  }
  const ahead = next.cursor.lastSequence - saved.cursor.lastSequence;
  if (ahead < 0) return 'stale-snapshot';
  if (ahead === 0) return 'diverged-snapshot';       /* mesma altura e texto diferente: o igual já saiu antes */
  if (saved.cursor.lastSequence === 0) return null;
  /* o último evento salvo tem que estar no lugar certo da história nova */
  const ids = next.cursor.eventIds, last = saved.cursor.eventIds[saved.cursor.eventIds.length - 1];
  return ahead < EVENT_ID_WINDOW && ids[ids.length - 1 - ahead] === last ? null : 'diverged-snapshot';
}

function putBack(storage, key, raw) {
  try { if (raw === null) storage.removeItem(key); else storage.setItem(key, raw); } catch { /* sem mais o que fazer: a falha já será informada */ }
}

/* {ok:true} só depois de reler e conferir o que foi gravado. */
export function save(storage, scope, snapshot) {
  if (!isId(scope)) return fail('invalid-scope');
  const checked = validateSnapshot(snapshot);
  if (!checked.ok) return checked;
  if (checked.snapshot.scope !== scope) return fail('scope-mismatch');
  const saved = readRaw(storage, scope);
  if (!saved.ok) return fail(saved.reason);

  const key = storageKey(scope), text = JSON.stringify(checked.snapshot);
  if (saved.snapshot) {
    if (JSON.stringify(saved.snapshot) === text) return {ok: true};
    const reason = conflict(saved.snapshot, checked.snapshot);
    if (reason) return fail(reason);
  }
  try {
    storage.setItem(key, text);
    if (storage.getItem(key) === text) return {ok: true};
  } catch { /* cota cheia, modo privado: cai na volta ao anterior */ }
  putBack(storage, key, saved.raw);
  return fail('write-failed');
}
