/* Leitura, escrita e trava. Uma chave por conta, só deste protótipo: nenhum save do rancho ou das missões é tocado. */
import {fail} from './common.js';
import {validateState} from './state.js';

export const STORAGE_PREFIX = 'pokeranch-decor-proto-v1:';
export const storageKey = (scope) => STORAGE_PREFIX + scope;
export const MAX_CHARS = 500000;

/* {ok:true, raw, state} (os dois null quando a conta ainda não tem save) ou {ok:false, reason}. */
export function readState({storage, scope, actorId, catalogId}) {
  let raw, value;
  try { raw = storage.getItem(storageKey(scope)); } catch { return fail('storage-unavailable'); }
  if (raw === null) return {ok: true, raw, state: null};
  if (typeof raw !== 'string' || raw.length > MAX_CHARS) return fail('corrupt-save');
  try { value = JSON.parse(raw); } catch { return fail('corrupt-save'); }
  const checked = validateState(value);
  if (!checked.ok) return checked;
  const {state} = checked;
  if (state.scope !== scope) return fail('scope-mismatch');
  if (state.actorId !== actorId) return fail('actor-mismatch');
  return state.catalogId === catalogId ? {ok: true, raw, state} : fail('catalog-mismatch');
}

/* Grava, relê e só então confirma. null quando deu certo; senão, o motivo.
   O texto leva o opId desta operação: se ele está lá, fomos nós, mesmo que setItem tenha dado erro. */
export function writeState(storage, before, state) {
  const key = storageKey(state.scope), text = JSON.stringify(state);
  if (text.length > MAX_CHARS) return 'save-too-large';
  let now;
  try { storage.setItem(key, text); } catch { /* quem decide é a releitura */ }
  try { now = storage.getItem(key); } catch { return 'write-unconfirmed'; }
  if (now === text) return null;
  if (now === before) return 'write-failed';
  /* só desfaz o que for, sem dúvida, um pedaço deste mesmo texto */
  if (typeof now !== 'string' || !text.startsWith(now)) return 'write-conflict';
  try { if (before === null) storage.removeItem(key); else storage.setItem(key, before); } catch { /* a falha já será informada */ }
  return 'write-failed';
}

/* Roda task() com a trava da conta. Sem trava, task não roda. locks é o navigator.locks que o host entrega. */
export async function withLock({locks, scope, signal}, task) {
  if (!locks || typeof locks.request !== 'function') return fail('lock-unavailable');
  let started = false;
  try {
    return await locks.request(storageKey(scope), signal ? {mode: 'exclusive', signal} : {mode: 'exclusive'}, (lock) => {
      if (!lock) return fail('lock-unavailable');
      started = true;
      return task();
    });
  } catch (error) {
    if (started) throw error;
    return fail(signal && signal.aborted ? 'lock-aborted' : 'lock-unavailable');
  }
}
