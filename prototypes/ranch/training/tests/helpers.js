import {readFileSync} from 'node:fs';
import {FORMATS, STATS, defineFormat, openTraining} from '../index.js';

const load = () => JSON.parse(readFileSync(new URL('../fixtures/pokemon.json', import.meta.url), 'utf8'));
export const freeze = (value) => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
/* congeladas de propósito: se o módulo tentar mexer no card ou na espécie, o teste quebra */
export const {especies, cards} = freeze(load());
/* a mesma conta da série, mas com o IV de cada um: recusa quem não tem */
export const ESTRITA = defineFormat({...FORMATS['serie-nv50'], id: 'teste-iv-proprio', ivs: 'own', hyper: true, source: 'README, fontes F1 a F4'});
export const A = 'conta-teste-a', B = 'conta-teste-b';
export const six = (...row) => Object.fromEntries(STATS.map((stat, i) => [stat, row[i] ?? 0]));
export const MAX = six(31, 31, 31, 31, 31, 31);

export class MemoryStorage {
  constructor() { this.data = new Map(); this.writes = 0; }
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
  setItem(key, text) { this.writes++; this.data.set(key, String(text)); }
}
/* uma fila por nome, como navigator.locks */
export class MemoryLocks {
  constructor() { this.queue = new Map(); }
  request(name, options, task) {
    const turn = (this.queue.get(name) ?? Promise.resolve()).then(() => task({name}));
    this.queue.set(name, turn.catch(() => {}));
    return turn;
  }
}

let serial = 0;
export const change = (over) => ({eventId: 'evento-' + ++serial, scope: A, pokemonId: cards.faisca.id, rev: 0, type: 'add', target: 'ev', values: {attack: 4}, confirm: null, ...over});
export function open(scope = A, storage = new MemoryStorage(), locks = new MemoryLocks()) {
  const {ok, reason, session} = openTraining({storage, locks, scope});
  if (!ok) throw new Error(reason);
  /* faz a mudança na revisão atual e devolve o resultado */
  const go = (over) => {
    const id = over.pokemonId ?? cards.faisca.id;
    return session.dispatch(change({scope, rev: session.training(id)?.rev ?? 0, ...over}));
  };
  return {storage, locks, session, go};
}
/* muda confirmando, como a tela faria depois do sim */
export async function confirmed(session, over) {
  const event = change({scope: session.scope, rev: session.training(over.pokemonId ?? cards.faisca.id)?.rev ?? 0, ...over});
  return session.dispatch({...event, confirm: session.preview(event).confirm});
}
