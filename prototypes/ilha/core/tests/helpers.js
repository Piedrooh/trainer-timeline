/* Conta, storage e host sintéticos. Nada aqui lê dado real. */
import {readFileSync} from 'node:fs';

export const FAROL = JSON.parse(readFileSync(new URL('../fixtures/ilha-farol.json', import.meta.url), 'utf8'));
export const A = {scope: 'conta-teste-a', actorId: 'jogador-a', runId: 'run-a-1'};
export const B = {scope: 'conta-teste-b', actorId: 'jogador-b', runId: 'run-b-1'};

/* tipo, alvo, mapa de cada fato da missão */
export const FACT = {
  accept: ['accept', 'npc-pescador', 'vila-mares'],
  pista: ['dialogue', 'npc-pescador', 'vila-mares'],
  pecaA: ['inspect', 'caixa-praia', 'costa-piscinas'],
  litoral: ['collect', 'componente-litoral', 'costa-piscinas'],
  dive: ['collect', 'componente-dive', 'costa-piscinas'],
  restaurar: ['interact', 'mecanismo-farol', 'farol-interior'],
  relato: ['dialogue', 'npc-pesquisador', 'observatorio-mare'],
  claim: ['claim', 'npc-pesquisador', 'observatorio-mare'],
  pause: ['pause', 'ilha-farol', 'cais-enseada'],
  resume: ['resume', 'ilha-farol', 'cais-enseada'],
  abandon: ['abandon', 'ilha-farol', 'mata-nascente']
};
export const FULL = ['accept', 'pista', 'pecaA', 'litoral', 'restaurar', 'relato', 'claim'];

/* Monta o próximo envelope válido para a sessão; `over` troca campos para os testes de recusa. */
export function envelope(session, fact, over = {}) {
  const {run, cursor} = session.snapshot(), [type, targetId, mapId] = FACT[fact], sequence = cursor.lastSequence + 1;
  return {eventId: run.runId + '-ev-' + sequence, runId: run.runId, sequence, type, mapId, actorId: run.actorId, targetId, payload: {}, ...over};
}
export const send = (session, fact, over) => session.dispatch(envelope(session, fact, over));

export class MemoryStorage {
  constructor() { this.map = new Map(); this.writes = 0; }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.writes++; this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}
