/* Cabe ou não cabe. O mapa é perguntado a um oráculo; aqui ficam só as regras entre decorações. */
import {isBasic} from './catalog.js';
import {isId} from './common.js';
import {LIMITS, unlockOf} from './state.js';

/* Canto superior esquerdo e medida da base. Girar 90 ou 270 troca largura e altura. */
export function pieceOf(rules, placement) {
  const {base, layer} = rules.items.get(placement.itemId), turned = placement.rotation % 180 !== 0;
  return {id: placement.id, x: placement.x, y: placement.y, w: turned ? base.h : base.w, h: turned ? base.w : base.h, layer};
}
const overlaps = (a, b) => a.layer === b.layer && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/* Lista de motivos ([] quando cabe), ou null quando o oráculo não deu uma resposta que se entenda. Ele recebe uma cópia da pergunta. */
function ask(oracle, request) {
  try {
    const answer = oracle.check(structuredClone(request));
    return answer && answer.ok === true && Array.isArray(answer.reasons) && answer.reasons.every(isId) ? answer.reasons : null;
  } catch { return null; }
}

/* A conta pode usar esta peça, deste jeito? */
export function itemProblem(rules, state, {itemId, variant, rotation, x, y}) {
  const item = rules.items.get(itemId);
  if (!item) return 'unknown-item';
  if (!isBasic(item) && !unlockOf(state, itemId)) return 'locked';
  if (!item.variants.includes(variant) || !item.rotations.includes(rotation)) return 'item-changed';
  return x % rules.grid || y % rules.grid ? 'off-grid' : null;
}

/* O que está de pé num mapa e o que ficou guardado, com o motivo. Nada é apagado: o que não cabe mais volta sozinho quando couber. */
export function arrange(rules, oracle, state, mapId, skipId = null) {
  const active = [], dormant = [], fit = [], count = new Map();
  for (const placement of state.placements) {
    const used = (count.get(placement.itemId) || 0) + 1, item = rules.items.get(placement.itemId);
    count.set(placement.itemId, used);
    if (placement.mapId !== mapId || placement.id === skipId) continue;
    const reason = itemProblem(rules, state, placement) || (item.copies !== null && used > item.copies ? 'over-copies' : null);
    if (reason) dormant.push({placement, reason}); else fit.push({placement, piece: pieceOf(rules, placement)});
  }
  /* Quase sempre tudo cabe, e uma pergunta só resolve. Senão, divide ao meio até achar quem não cabe; a peça mais antiga tem a vez. */
  function admit(list) {
    if (!list.length) return;
    const pieces = list.map(({piece}) => piece), placed = active.map(({piece}) => piece);
    const clash = pieces.some((piece, i) => placed.some((other) => overlaps(other, piece)) || pieces.some((other, j) => j > i && overlaps(other, piece)));
    const reasons = clash ? ['occupied'] : ask(oracle, {mapId, pieces, placed, purpose: 'keep'});
    if (reasons && !reasons.length) active.push(...list);
    else if (!reasons || list.length === 1) dormant.push(...list.map(({placement}) => ({placement, reason: reasons ? reasons[0] : 'oracle-unavailable'})));
    else { const half = Math.ceil(list.length / 2); admit(list.slice(0, half)); admit(list.slice(half)); }
  }
  admit(fit);
  return {active, dormant};
}

/* Todos os motivos para não pôr esta peça aqui agora. [] quer dizer que pode. others vem de arrange(), sem a própria peça. */
export function problems(rules, oracle, state, placement, others) {
  const own = itemProblem(rules, state, placement);
  if (own) return [own];
  const rest = state.placements.filter(({id}) => id !== placement.id), {copies} = rules.items.get(placement.itemId);
  if (copies !== null && rest.filter(({itemId}) => itemId === placement.itemId).length >= copies) return ['no-copies-left'];
  if (rest.length >= LIMITS.placements) return ['layout-full'];
  if (rest.filter(({mapId}) => mapId === placement.mapId).length >= LIMITS.placementsPerMap) return ['map-full'];
  const piece = pieceOf(rules, placement), reasons = [];
  /* peça guardada continua dona do lugar dela, para ter aonde voltar */
  const near = rest.filter(({mapId, itemId}) => mapId === placement.mapId && rules.items.has(itemId)).map((other) => pieceOf(rules, other));
  if (near.some((other) => overlaps(other, piece))) reasons.push('occupied');
  const map = ask(oracle, {mapId: placement.mapId, pieces: [piece], placed: others.active.map((entry) => entry.piece), purpose: 'place'});
  return map ? [...new Set([...reasons, ...map])] : ['oracle-unavailable'];
}
