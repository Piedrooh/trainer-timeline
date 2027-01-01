/* Confere um estado que veio de fora (guardado, copiado, editado) antes de jogar com ele. O estado que o próprio motor
   devolve sempre passa; o que não poderia existir é recusado antes de qualquer conta. */
import {BATTLE_STATS, hasOnly, isInt, isList, isStats, isText} from './common.js';
import {STATUSES} from './catalog.js';
import {STRUGGLE} from './damage.js';
import {maxPp} from './rules.js';
import {activeOf, standing} from './turn.js';

const STATE_KEYS = ['seed', 'rng', 'turn', 'phase', 'sides', 'choices', 'result'];
const FLAGS = ['flinch', 'protect', 'raised'];
const isFlag = (v) => typeof v === 'boolean';

/* Por que o lado não pode escolher isto agora, ou null. Vale para a ação que chega e para a escolha guardada no estado. */
export function choiceProblem(side, {type, move, to}) {
  if (type === 'move') {
    const {moves} = activeOf(side);
    if (move === STRUGGLE.id) return moves.some((m) => m.pp > 0) ? 'has-pp' : null;
    const slot = moves.find((m) => m.id === move);
    return !slot ? 'unknown-move' : slot.pp > 0 ? null : 'no-pp';
  }
  const target = side.team.findIndex((m) => m.id === to);
  if (target < 0) return 'unknown-pokemon';
  if (target === side.active) return 'already-active';
  return side.team[target].hp > 0 ? null : 'fainted';
}

function monProblem(mon, {catalog, rules}) {
  if (!hasOnly(mon, ['id', 'species', 'level', 'stats', 'hp', 'status', 'moves'])) return '';
  if (!isText(mon.id)) return '.id';
  const species = isText(mon.species) && Object.hasOwn(catalog.species, mon.species) ? catalog.species[mon.species] : null;
  if (!species || species.unsupported) return '.species';
  if (!isInt(mon.level, 1, 100)) return '.level';
  if (!isStats(mon.stats)) return '.stats';
  if (!isInt(mon.hp, 0, mon.stats.hp)) return '.hp';
  if (mon.status !== null && !STATUSES.includes(mon.status)) return '.status';
  if (!isList(mon.moves, 1, 4) || new Set(mon.moves.map((m) => m?.id)).size !== mon.moves.length) return '.moves';
  const bad = mon.moves.findIndex((m) => !hasOnly(m, ['id', 'pp', 'maxPp']) || !species.learnset.includes(m.id) || catalog.moves[m.id].unsupported ||
    m.maxPp !== maxPp(rules, m.id, catalog.moves[m.id].pp) || !isInt(m.pp, 0, m.maxPp));
  return bad < 0 ? null : `.moves.${bad}`;
}

/* `over`: a luta pode ter acabado no meio de um turno, com as marcas do turno ainda de pé. Fora disso elas estão limpas. */
function fieldProblem(field, over) {
  if (!hasOnly(field, ['stages', 'confusion', 'protectStreak', ...FLAGS, 'hurt', 'used'])) return '';
  if (!hasOnly(field.stages, BATTLE_STATS) || BATTLE_STATS.some((k) => !isInt(field.stages[k], -6, 6))) return '.stages';
  if (!isInt(field.confusion, 0, 5)) return '.confusion';
  if (!isInt(field.protectStreak, 0, Number.MAX_SAFE_INTEGER)) return '.protectStreak';
  for (const k of FLAGS) if (!isFlag(field[k]) || (field[k] && !over)) return `.${k}`;
  const {hurt, used} = field;
  if (hurt !== null && !(over && hasOnly(hurt, ['category', 'amount']) && ['physical', 'special'].includes(hurt.category) && isInt(hurt.amount, 1, 9999))) return '.hurt';
  if (used !== null && !(over && isText(used))) return '.used';
  return null;
}

function sideProblem(side, over, ctx) {
  if (!hasOnly(side, ['id', 'active', 'down', 'field', 'team'])) return '';
  if (!isText(side.id)) return '.id';
  if (!isList(side.team, 1, 6)) return '.team';
  for (const [i, mon] of side.team.entries()) { const p = monProblem(mon, ctx); if (p !== null) return `.team.${i}${p}`; }
  if (new Set(side.team.map((m) => m.id)).size !== side.team.length) return '.team';
  if (!isInt(side.active, 0, side.team.length - 1)) return '.active';
  if (side.down !== (activeOf(side).hp === 0)) return '.down';
  const p = fieldProblem(side.field, over);
  return p === null ? null : `.field${p}`;
}

function resultProblem({sides, result}) {
  if (!hasOnly(result, ['winner', 'draw', 'reason'])) return true;
  const {winner, draw, reason} = result;
  if (winner === null) return draw !== true || reason !== 'time-up' || !sides.every(standing);
  const w = sides.findIndex((side) => side.id === winner);
  if (w < 0 || draw !== false || !['faint', 'forfeit', 'time-up'].includes(reason)) return true;
  /* Quem perde por nocaute não tem ninguém de pé; num abandono ou no tempo, os dois ainda tinham. */
  return standing(sides[1 - w]) === (reason === 'faint') || (reason !== 'faint' && !standing(sides[w]));
}

/* Caminho do primeiro problema ('sides.0.team.1.hp'), '' para o estado inteiro, ou null se está bom. */
export function stateProblem(state, {stamp, catalog, rules, random}) {
  const marks = Object.keys(stamp);
  if (!hasOnly(state, [...marks, ...STATE_KEYS])) return '';
  for (const k of marks) if (state[k] !== stamp[k]) return k;
  if (!isInt(state.seed, 0, 0xffffffff)) return 'seed';
  if (state.rng === undefined || (random.valid && !random.valid(state.rng))) return 'rng';
  if (!isInt(state.turn, 1, Number.MAX_SAFE_INTEGER)) return 'turn';
  const {phase, sides, choices, result} = state;
  if (!['choose', 'replace', 'over'].includes(phase)) return 'phase';
  if (!isList(sides, 2, 2)) return 'sides';
  for (const [s, side] of sides.entries()) { const p = sideProblem(side, phase === 'over', {catalog, rules}); if (p !== null) return `sides.${s}${p}`; }
  if (sides[0].id === sides[1].id) return 'sides';
  if (!isList(choices, 2, 2)) return 'choices';

  if (phase === 'over') return choices.some((c) => c !== null) ? 'choices' : resultProblem(state) ? 'result' : null;
  if (result !== null) return 'result';
  if (!sides.every(standing) || sides.some((side) => side.down) !== (phase === 'replace')) return 'phase';
  /* Só fica guardada a escolha de quem ainda espera o outro. */
  const waiting = sides.filter((side, s) => (phase === 'choose' || side.down) && choices[s] === null);
  if (!waiting.length) return 'choices';
  for (const [s, c] of choices.entries()) {
    if (c === null) continue;
    const fits = phase === 'replace' ? sides[s].down && hasOnly(c, ['type', 'to']) && c.type === 'replace'
      : (hasOnly(c, ['type', 'move']) && c.type === 'move') || (hasOnly(c, ['type', 'to']) && c.type === 'switch');
    if (!fits || choiceProblem(sides[s], c) !== null) return `choices.${s}`;
  }
  return null;
}
