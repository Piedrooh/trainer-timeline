/* Uma chave por conta, separada do save do rancho e dos Trainer Cards. storage e locks vêm do host.
   Nunca sobrescreve save corrompido, de versão futura ou de outra conta, e nunca apaga o treino de quem saiu do rancho. */
import {fail, isPokemonId, isRecord, isScope} from './common.js';
import {applyChange, blankRecord, describe, isValidRecord, previewChange} from './record.js';

export const SAVE_VERSION = 1;
export const storageKey = (scope) => 'pokeranch-training-v1:' + scope;
/* Abaixo do que um localStorage costuma aceitar. tests/store.test.js mede um rancho grande. */
export const MAX_CHARS = 2000000;

function read(storage, scope) {
  let raw, save;
  try { raw = storage.getItem(storageKey(scope)); } catch { return fail('storage-unavailable'); }
  if (raw === null || raw === undefined) return {ok: true, raw: null, pokemon: new Map()};
  if (typeof raw !== 'string' || raw.length > MAX_CHARS) return fail('corrupt-save');
  try { save = JSON.parse(raw); } catch { return fail('corrupt-save'); }
  if (!isRecord(save) || !Number.isSafeInteger(save.version) || save.version < 1) return fail('corrupt-save');
  if (save.version > SAVE_VERSION) return fail('future-version', {version: save.version});
  if (!isRecord(save, ['version', 'scope', 'pokemon']) || !isRecord(save.pokemon)) return fail('corrupt-save');
  if (save.scope !== scope) return fail('scope-mismatch');
  const entries = Object.entries(save.pokemon);
  return entries.every(([id, record]) => isPokemonId(id) && isValidRecord(record)) ? {ok: true, raw, pokemon: new Map(entries)} : fail('corrupt-save');
}

/* Grava, relê e só então confirma. null quando deu certo. */
function write(storage, scope, before, pokemon) {
  const key = storageKey(scope), text = JSON.stringify({version: SAVE_VERSION, scope, pokemon: Object.fromEntries(pokemon)});
  if (text.length > MAX_CHARS) return 'save-too-large';
  try { storage.setItem(key, text); } catch { /* quem decide é a releitura */ }
  let now;
  try { now = storage.getItem(key); } catch { return 'write-unconfirmed'; }
  return now === text ? null : (now ?? null) === before ? 'write-failed' : 'write-conflict';
}

/* Abre o treino da conta. Não grava nada. {ok:true, session} ou {ok:false, reason}. */
export function openTraining({storage, locks, scope} = {}) {
  if (!isScope(scope)) return fail('invalid-scope');
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return fail('storage-unavailable');
  let current = read(storage, scope);
  if (!current.ok) return current;
  const recordOf = (id) => current.pokemon.get(id) ?? blankRecord();
  /* revisão com que cada evento válido chegou a esta sessão: o par não muda. Uma entrada por evento, sem poda; some quando a sessão é largada */
  const sentAt = new Map();
  const foreign = (event) => isRecord(event) && typeof event.scope === 'string' && event.scope !== scope;

  function refresh() {
    const fresh = read(storage, scope);
    if (!fresh.ok) return fresh;
    current = fresh;
    return {ok: true};
  }

  function commit(event) {
    const fresh = refresh();
    if (!fresh.ok) return fresh;
    const result = applyChange(recordOf(event?.pokemonId), event);
    /* entrada inválida não entra na memória. Daqui para baixo, os dois IDs são textos sem barra */
    if (result.reason === 'invalid-event' || result.reason === 'invalid-values') return result;
    const pair = event.pokemonId + '/' + event.eventId;
    if (!sentAt.has(pair)) sentAt.set(pair, event.rev);
    const firstRev = sentAt.get(pair);
    if (!result.ok) return result;
    /* evento antigo com a revisão trocada: seria aplicar de novo. Quem quer outra mudança manda outro eventId */
    if (firstRev !== event.rev) return fail('event-rev-changed', {rev: firstRev});
    const pokemon = new Map(current.pokemon).set(event.pokemonId, result.record);
    const problem = write(storage, scope, current.raw, pokemon);
    if (problem) { refresh(); return fail(problem); }
    refresh();
    return {ok: true, training: describe(scope, event.pokemonId, result.record)};
  }

  return {ok: true, session: {
    scope,
    /* O treino de um Pokémon, ou null se ele nunca treinou. */
    training: (id) => (current.pokemon.has(id) ? describe(scope, id, current.pokemon.get(id)) : null),
    /* IDs que têm treino guardado. Não é a lista de moradores. */
    trained: () => [...current.pokemon.keys()],
    refresh,
    preview: (event) => (foreign(event) ? fail('scope-mismatch') : previewChange(recordOf(event?.pokemonId), event)),
    /* Pede a trava da conta, relê o save, aplica e grava. Sem trava, não grava. */
    async dispatch(event) {
      if (foreign(event)) return fail('scope-mismatch');
      if (!locks || typeof locks.request !== 'function') return fail('lock-unavailable');
      /* cópia antes da espera: mudar o objeto depois de chamar não muda o pedido */
      let sent;
      try { sent = structuredClone(event); } catch { return fail('invalid-event'); }
      let started = false;
      try {
        return await locks.request(storageKey(scope), {mode: 'exclusive'}, (lock) => { started = true; return lock ? commit(sent) : fail('lock-unavailable'); });
      } catch (error) {
        if (started) throw error;
        return fail('lock-unavailable');
      }
    }
  }};
}
