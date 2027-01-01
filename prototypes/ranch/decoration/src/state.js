/* Formato salvo, versão 1, e a conferência dele. Save que o motor não poderia ter gerado é recusado, nunca consertado. */
import {copy, fail, isId, isInt, isRecord, isUnique, pick, same} from './common.js';

export const SCHEMA_VERSION = 1;
/* Limites técnicos e provisórios, de desenho e de tamanho do save. Não são capacidade de acervo. */
export const LIMITS = Object.freeze({placementsPerMap: 128, placements: 1024, ops: 32, coordinate: 65535});

const STATE = ['schemaVersion', 'scope', 'actorId', 'catalogId', 'revision', 'nextPlacement', 'unlocks', 'placements', 'ops'];
const UNLOCK = ['itemId', 'questId', 'rewardId', 'runId', 'sequence'];
const PLACEMENT = ['id', 'itemId', 'mapId', 'variant', 'rotation', 'x', 'y'];
const PREFIX = 'p';

export const emptyState = ({scope, actorId, catalogId}) => ({schemaVersion: SCHEMA_VERSION, scope, actorId, catalogId, revision: 0, nextPlacement: 1, unlocks: [], placements: [], ops: []});
export const placementId = (number) => PREFIX + number;
export const numberOf = (id) => (typeof id === 'string' && /^p[1-9][0-9]{0,14}$/.test(id) ? Number(id.slice(1)) : 0);
export const cleanPlacement = pick(PLACEMENT);

const isUnlock = (entry) => isRecord(entry, UNLOCK) && [entry.itemId, entry.questId, entry.rewardId, entry.runId].every(isId) && isInt(entry.sequence, 1);
const isPlacement = (piece) => isRecord(piece, PLACEMENT) && numberOf(piece.id) > 0 && [piece.itemId, piece.mapId, piece.variant].every(isId) &&
  [0, 90, 180, 270].includes(piece.rotation) && isInt(piece.x, 0, LIMITS.coordinate) && isInt(piece.y, 0, LIMITS.coordinate);

function isCoherent(state) {
  if (!isRecord(state, STATE) || ![state.scope, state.actorId, state.catalogId].every(isId)) return false;
  const {revision, nextPlacement, unlocks, placements, ops} = state;
  if (!isInt(revision, 1) || !isInt(nextPlacement, 1)) return false;
  /* cada gravação é uma operação só, com um opId só */
  if (!Array.isArray(ops) || ops.length !== Math.min(LIMITS.ops, revision) || !ops.every(isId) || !isUnique(ops)) return false;
  if (!Array.isArray(unlocks) || !unlocks.every(isUnlock) || nextPlacement - 1 + unlocks.length > revision) return false;
  if (!isUnique(unlocks.map((entry) => entry.itemId)) || !isUnique(unlocks.map((entry) => entry.questId + '/' + entry.rewardId))) return false;
  if (!Array.isArray(placements) || placements.length > LIMITS.placements || !placements.every(isPlacement)) return false;
  const perMap = new Map();
  for (const {mapId} of placements) perMap.set(mapId, (perMap.get(mapId) || 0) + 1);
  if ([...perMap.values()].some((count) => count > LIMITS.placementsPerMap)) return false;
  /* em ordem de criação, sem ID repetido e sem ID que ainda não saiu */
  return placements.every((piece, i) => numberOf(piece.id) < nextPlacement && (i === 0 || numberOf(placements[i - 1].id) < numberOf(piece.id)));
}

/* {ok:true, state} com uma cópia limpa, ou {ok:false, reason}. */
export function validateState(value) {
  try {
    if (value !== null && typeof value === 'object' && isInt(value.schemaVersion, SCHEMA_VERSION + 1)) return fail('future-version');
    if (!isCoherent(value) || value.schemaVersion !== SCHEMA_VERSION) return fail('corrupt-save');
    return {ok: true, state: {...pick(STATE)(value), unlocks: value.unlocks.map(pick(UNLOCK)), placements: value.placements.map(cleanPlacement), ops: copy(value.ops)}};
  } catch {
    return fail('corrupt-save');
  }
}

/* O save lido continua o que a sessão já viu? null quando sim; senão, o motivo. */
export function regression(known, saved) {
  if (!known) return null;
  if (!saved) return 'save-missing';
  const gap = saved.revision - known.revision;
  if (gap < 0) return 'save-rolled-back';
  if (gap === 0) return same(known, saved) ? null : 'diverged-save';
  const grown = saved.nextPlacement - known.nextPlacement;
  if (grown < 0 || grown + saved.unlocks.length - known.unlocks.length > gap || !same(saved.unlocks.slice(0, known.unlocks.length), known.unlocks)) return 'diverged-save';
  /* os opIds que as duas janelas ainda guardam precisam ser os mesmos, na mesma posição */
  for (let i = known.ops.length - 1, j = saved.ops.length - 1 - gap; i >= 0 && j >= 0; i--, j--) if (known.ops[i] !== saved.ops[j]) return 'diverged-save';
  return null;
}

/* A gravação que ficou sem resposta valeu? Cada revisão é uma operação só, então basta ver quem ficou com a revisão dela.
   true, false, ou null quando a janela de opIds já não alcança: aí ninguém sabe, e quem chama recusa. */
export function landed(state, {opId, revision}) {
  const gap = state.revision - revision;
  if (gap < 0) return false;
  return gap < state.ops.length ? state.ops[state.ops.length - 1 - gap] === opId : null;
}

export const unlockOf = (state, itemId) => state.unlocks.find((entry) => entry.itemId === itemId);
export const placementOf = (state, id) => state.placements.find((piece) => piece.id === id);
/* Troca, põe ou tira uma peça, mantendo a ordem de criação. */
export function withPlacement(state, id, piece) {
  const rest = state.placements.filter((item) => item.id !== id);
  if (piece) rest.push(cleanPlacement(piece));
  return rest.sort((a, b) => numberOf(a.id) - numberOf(b.id));
}
