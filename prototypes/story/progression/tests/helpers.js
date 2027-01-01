/* Contas, storage, travas e host sintéticos. Nada aqui lê dado real. */
import {readFileSync} from 'node:fs';
import {openStory, storageKey, V1_PREFIX} from '../index.js';

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
export const CATALOG = json('../fixtures/campanha-teste.json');
export const v1Fixture = (name) => json('../fixtures/v1/' + name + '.json');
export const A = {scope: 'conta-teste-a', actorId: 'jogador-a'};
export const B = {scope: 'conta-teste-b', actorId: 'jogador-b'};
export const KEY = storageKey(A.scope), OLD_KEY = V1_PREFIX + A.scope;

/* Catálogo com uma mudança, sem tocar no original. */
export function catalogWith(change) { const catalog = structuredClone(CATALOG); change(catalog, Object.fromEntries(catalog.quests.map((q) => [q.id, q]))); return catalog; }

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
    names: [],
    request(name, options, callback) {
      this.names.push(name);
      const turn = (tails.get(name) || Promise.resolve()).then(() => {
        if (options.signal && options.signal.aborted) throw new DOMException('desistiu', 'AbortError');
        return callback({name, mode: options.mode});
      });
      tails.set(name, turn.catch(() => {}));
      return turn;
    }
  };
}

export function world({catalog = CATALOG, storage = new MemoryStorage(), locks = fakeLocks()} = {}) {
  return {storage, locks, catalog, open: (who = A, over = {}) => openStory({storage, locks, catalog, ...who, ...over})};
}
export function opened(result) { if (!result.ok) throw new Error(result.reason); return result.session; }

/* O próximo fato possível de uma missão, com eventId e runId determinísticos, como duas abas gerariam.
   fact: accept, pause, resume, abandon, claim, ID de etapa ou ID de etapa + ':' + alvo. */
export function envelope(session, who, catalog, questId, fact, over = {}) {
  const quest = catalog.quests.find((item) => item.id === questId), view = session.view().quests.find((item) => item.id === questId);
  const [stepId, target] = fact.split(':'), step = quest.steps.find((item) => item.id === stepId), sequence = view.nextSequence;
  const fresh = 'run-' + who.scope.slice(-1) + '-' + questId + '-' + sequence, runId = fact === 'accept' || !view.runId ? fresh : view.runId;
  const [type, targetId, mapId] = step ? [step.type, target || step.targets[0], step.mapId]
    : ['accept', 'claim'].includes(fact) ? [fact, quest[fact].targetId, quest[fact].mapId] : [fact, questId, 'praca-teste'];
  return {eventId: 'ev-' + who.scope.slice(-1) + '-' + questId + '-' + sequence, scope: who.scope, actorId: who.actorId, questId, runId, sequence, type, targetId, mapId, payload: {}, ...over};
}
export const sender = (session, who = A, catalog = CATALOG) => (questId, fact, over) => session.dispatch(envelope(session, who, catalog, questId, fact, over));

/* Todos os fatos de uma missão, na ordem do catálogo. */
export const fullRun = (questId, catalog = CATALOG) => ['accept', ...catalog.quests.find((quest) => quest.id === questId).steps.map((step) => step.id), 'claim'];
export async function play(send, questId, facts = fullRun(questId)) {
  const effects = [];
  for (const fact of facts) {
    const result = await send(questId, fact);
    if (!result.ok) throw new Error(questId + ' ' + fact + ': ' + result.reason);
    effects.push(...result.effects);
  }
  return effects;
}
export const types = (effects) => effects.map((effect) => effect.type);
export const questOf = (session, id) => session.view().quests.find((quest) => quest.id === id);
export const statusOf = (session, ...ids) => ids.map((id) => questOf(session, id).status);
