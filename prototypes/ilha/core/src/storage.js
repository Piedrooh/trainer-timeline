/* Leitura e escrita conservadoras, uma chave por conta. Progresso e ledger vão na mesma escrita.
   Nunca sobrescreve save corrompido, de versão futura ou mais novo que o da memória. */
import {isId} from './common.js';
import {pastAfter, validateSnapshot} from './snapshot.js';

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

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* O novo continua, sem reescrever, tudo o que já está salvo? null quando sim; senão, o motivo.
   Todo evento fora das etapas é pausa, retomada ou fim, e validateSnapshot já conferiu essa conta. Por isso
   etapas iguais até a altura salva significam a mesma história, e não só um eventId que coincide. */
function conflict(saved, next) {
  if (saved.run.actorId !== next.run.actorId) return 'actor-mismatch';
  if (saved.run.questId !== next.run.questId) return 'quest-mismatch';
  if (saved.run.questRevision !== next.run.questRevision) return 'revision-mismatch';
  if (!same(saved.ledger, next.ledger.slice(0, saved.ledger.length))) return 'ledger-regression';
  /* entrada nova no ledger, só a da própria conclusão */
  if (saved.run.phase !== 'completed' && next.ledger.length - saved.ledger.length !== (next.run.phase === 'completed' ? 1 : 0)) return 'diverged-snapshot';

  /* outra execução: só logo depois de um abandono, levando o passado inteiro da conta */
  if (saved.run.runId !== next.run.runId) {
    return saved.run.phase === 'abandoned' && same(next.past, pastAfter(saved)) ? null : 'run-conflict';
  }
  const height = saved.cursor.lastSequence, ahead = next.cursor.lastSequence - height;
  if (ahead < 0) return 'stale-snapshot';
  if (ahead === 0 || ['completed', 'abandoned'].includes(saved.run.phase) || !same(saved.past, next.past)) return 'diverged-snapshot';
  if (!same(saved.progress, next.progress.filter((p) => p.sequence <= height))) return 'diverged-snapshot';
  return sameEventIds(saved.cursor, next.cursor) ? null : 'diverged-snapshot';
}

/* Compara todos os eventIds que os dois lados ainda guardam. Sem nenhum em comum não há como provar a continuidade. */
function sameEventIds(saved, next) {
  if (saved.lastSequence === 0) return true;
  const from = next.lastSequence - next.eventIds.length, offset = saved.lastSequence - saved.eventIds.length;
  const kept = saved.eventIds.slice(Math.max(0, from - offset));
  return kept.length > 0 && same(kept, next.eventIds.slice(Math.max(0, offset - from), saved.lastSequence - from));
}

/* Relê o que ficou gravado: null quando é este texto, ou o motivo da falha. Só desfaz o que for, sem dúvida, um pedaço deste mesmo texto:
   qualquer outra coisa pode ser o save de outra aba e fica como está. */
function confirmWrite(storage, key, text, before, threw) {
  let now;
  try { now = storage.getItem(key); } catch { return 'write-failed'; }
  if (now === text) return threw ? 'already-committed' : null;
  if (now === before) return 'write-failed';
  if (typeof now !== 'string' || !text.startsWith(now)) return 'write-conflict';
  try { if (before === null) storage.removeItem(key); else storage.setItem(key, before); } catch { /* a falha já será informada */ }
  return 'write-failed';
}

/* {ok:true} só quando ESTA chamada gravou e releu o texto. Se o mesmo snapshot já estava lá, devolve
   already-committed: nada se perdeu, mas o efeito é de quem gravou primeiro.
   Sem trava, duas abas ainda podem gravar entre a leitura e a escrita uma da outra: ver lock.js. */
export function save(storage, scope, snapshot) {
  if (!isId(scope)) return fail('invalid-scope');
  const checked = validateSnapshot(snapshot);
  if (!checked.ok) return checked;
  if (checked.snapshot.scope !== scope) return fail('scope-mismatch');
  const saved = readRaw(storage, scope);
  if (!saved.ok) return fail(saved.reason);

  const key = storageKey(scope), text = JSON.stringify(checked.snapshot);
  if (saved.snapshot) {
    if (JSON.stringify(saved.snapshot) === text) return fail('already-committed');
    const reason = conflict(saved.snapshot, checked.snapshot);
    if (reason) return fail(reason);
  }
  let threw = false;
  try { storage.setItem(key, text); } catch { threw = true; /* cota cheia, modo privado */ }
  const reason = confirmWrite(storage, key, text, saved.raw, threw);
  return reason ? fail(reason) : {ok: true};
}
