/* Leitura, escrita e trava. Uma chave por conta; progresso, flags e ledger vão na mesma escrita.
   Nunca sobrescreve save corrompido, de versão futura ou que outra aba acabou de gravar. */
import {catalogProblem, validateState} from './state.js';

export const STORAGE_PREFIX = 'pokeranch-quests-v2:';
export const storageKey = (scope) => STORAGE_PREFIX + scope;
/* Bem abaixo do que um localStorage costuma aceitar. tests/limits.test.js mede o pior caso. */
export const MAX_CHARS = 2000000;
const fail = (reason) => ({ok: false, reason});

/* {ok:true, raw, state} (os dois null quando a conta ainda não tem save) ou {ok:false, reason}. */
export function readState({storage, rules, scope, actorId}) {
  let raw;
  try { raw = storage.getItem(storageKey(scope)); } catch { return fail('storage-unavailable'); }
  if (raw === null || raw === undefined) return {ok: true, raw: null, state: null};
  if (typeof raw !== 'string' || raw.length > MAX_CHARS) return fail('corrupt-snapshot');
  let value;
  try { value = JSON.parse(raw); } catch { return fail('corrupt-snapshot'); }
  const checked = validateState(value);
  if (!checked.ok) return checked;
  if (checked.state.scope !== scope) return fail('scope-mismatch');
  if (checked.state.actorId !== actorId) return fail('actor-mismatch');
  const reason = catalogProblem(rules, checked.state);
  return reason ? fail(reason) : {ok: true, raw, state: checked.state};
}

/* Grava, relê e só então confirma. null quando deu certo; senão, o motivo.
   Só desfaz o que for, sem dúvida, um pedaço deste mesmo texto. */
export function writeState(storage, before, state) {
  const key = storageKey(state.scope), text = JSON.stringify(state);
  if (text.length > MAX_CHARS) return 'save-too-large';
  let threw = false, now;
  try { storage.setItem(key, text); } catch { threw = true; }
  try { now = storage.getItem(key); } catch { return 'write-unconfirmed'; }
  /* deu erro, mas o texto está lá: não dá para saber quem gravou, então ninguém comemora */
  if (now === text) return threw ? 'already-committed' : null;
  if (now === before) return 'write-failed';
  if (typeof now !== 'string' || !text.startsWith(now)) return 'write-conflict';
  try { if (before === null) storage.removeItem(key); else storage.setItem(key, before); } catch { /* a falha já será informada */ }
  return 'write-failed';
}

/* Roda task() com todas as travas, pedidas na ordem dada, e devolve o que ela devolver.
   Sem trava, task não roda. locks é o navigator.locks que o host entrega. */
export async function withLocks({locks, names, signal}, task) {
  if (!locks || typeof locks.request !== 'function') return fail('lock-unavailable');
  let started = false;
  const enter = (left) => {
    if (!left.length) { started = true; return task(); }
    return locks.request(left[0], signal ? {mode: 'exclusive', signal} : {mode: 'exclusive'}, (lock) => (lock ? enter(left.slice(1)) : fail('lock-unavailable')));
  };
  try {
    return await enter(names);
  } catch (error) {
    if (started) throw error;
    return fail(signal && signal.aborted ? 'lock-aborted' : 'lock-unavailable');
  }
}
