/* Trava por conta, com a Web Locks API que o host entrega (navigator.locks).
   O localStorage não tem "gravar só se ninguém mexeu": ler, conferir e gravar só é seguro entre abas aqui dentro. */
import {isId} from './common.js';
import {storageKey} from './storage.js';

const refuse = (reason) => ({ok: false, reason, effects: []});

export function lockName(scope) {
  return storageKey(scope);
}

/* Roda task() com a conta só para esta aba e devolve o que ela devolver. A trava fica presa até task terminar.
   Sem trava, task NÃO roda: a resposta é lock-unavailable, e o host deixa a missão só para consulta.
   signal (AbortSignal do host) desiste da espera: lock-aborted. Erro dentro de task passa direto para quem chamou. */
export async function withAccountLock({locks, scope, signal} = {}, task) {
  if (!isId(scope)) return refuse('invalid-scope');
  if (!locks || typeof locks.request !== 'function') return refuse('lock-unavailable');
  let started = false;
  try {
    return await locks.request(lockName(scope), signal ? {mode: 'exclusive', signal} : {mode: 'exclusive'}, (lock) => {
      if (!lock) return refuse('lock-unavailable');
      started = true;
      return task();
    });
  } catch (error) {
    if (started) throw error;
    return refuse(signal && signal.aborted ? 'lock-aborted' : 'lock-unavailable');
  }
}
