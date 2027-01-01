/* Contas, storage, trava, prêmios e mapas sintéticos. Nada aqui lê dado real. */
import {readFileSync} from 'node:fs';
import {createMapOracle, openDecor, storageKey} from '../index.js';

export const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
export const CATALOG = json('../fixtures/catalogo-teste.json'), MAPS = json('../fixtures/mapas-teste.json');
export const A = {scope: 'conta-teste-a', actorId: 'jogador-a'}, B = {scope: 'conta-teste-b', actorId: 'jogador-b'};
export const KEY = storageKey(A.scope);

export class MemoryStorage {
  constructor(entries = []) { this.map = new Map(entries); this.writes = []; }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.writes.push(key); this.map.set(key, String(value)); }
  removeItem(key) { this.writes.push(key); this.map.delete(key); }
}

/* Trava sintética com as regras da Web Locks API: fila por nome, uma por vez, solta quando a promessa termina. */
export function fakeLocks() {
  const tails = new Map();
  return {
    request(name, options, callback) {
      const turn = (tails.get(name) || Promise.resolve()).then(() => {
        if (options.signal && options.signal.aborted) throw new DOMException('desistiu', 'AbortError');
        return callback({name, mode: options.mode});
      });
      tails.set(name, turn.catch(() => {}));
      return turn;
    }
  };
}
/* Segura a trava até release(): dá tempo de outra coisa acontecer enquanto alguém espera. */
export function hold(locks, name = KEY) {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  locks.request(name, {}, () => gate);
  return release;
}

/* Uma linha de ledger no formato que a STORY-B grava. */
export const award = (itemId, over = {}) => {
  const from = CATALOG.items.find((item) => item.id === itemId).unlockedBy[0];
  return {questId: from.questId, rewardId: from.rewardId, kind: 'decorationUnlock', itemId, grant: 'once', runId: 'run-' + from.questId, sequence: 3, ...over};
};
/* Fonte de prêmios de mentira: entries é uma lista viva, que o teste muda. */
export const awardSource = (entries = [], who = A) => ({entries, reads: 0, read() { this.reads++; return {ok: true, ...who, entries: this.entries}; }});

let count = 0;
export const freshId = () => 'op-' + (++count);

export function world(over = {}) {
  const shared = {storage: new MemoryStorage(), locks: fakeLocks(), catalog: CATALOG, maps: MAPS, actors: [], awards: awardSource(), canEdit: () => true, newId: freshId, ...over};
  shared.oracle = over.oracle || createMapOracle(shared.maps, {actors: () => shared.actors});
  shared.open = (who = A, more = {}) => opened(openDecor({...shared, ...who, ...more}));
  shared.raw = (who = A) => shared.storage.getItem(storageKey(who.scope));
  return shared;
}
export function opened(result) { if (!result.ok) throw new Error(result.reason); return result.session; }

/* Põe uma peça e confirma; devolve a resposta inteira. */
export async function put(session, itemId, x, y, {mapId = 'posto-teste', ...rest} = {}) {
  const {ok, reason, draft} = session.place({itemId, mapId, ...rest});
  if (!ok) return {ok, reason};
  draft.at(x, y);
  const result = await draft.confirm();
  if (!result.ok) draft.cancel();
  return result;
}
export const ids = (list) => list.map(({id}) => id);
export const catalogWith = (change) => { const catalog = structuredClone(CATALOG); change(Object.fromEntries(catalog.items.map((item) => [item.id, item])), catalog); return catalog; };
export const mapsWith = (change) => { const maps = structuredClone(MAPS); change(Object.fromEntries(maps.map((map) => [map.id, map]))); return maps; };
