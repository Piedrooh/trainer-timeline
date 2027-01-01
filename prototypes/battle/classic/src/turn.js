/* Resolve um turno já escolhido pelos dois lados. Trabalha numa cópia do estado, que o engine entrega e recolhe. */
import {BATTLE_STATS, clamp} from './common.js';
import {effectiveness} from './catalog.js';
import {STRUGGLE, confusionDamage, hitChance, hitDamage, lowHpPower, residualDamage, staged, struggleRecoil, weightPower} from './damage.js';

/* O que vale só enquanto o Pokémon está em campo; trocar zera tudo. */
export const freshField = () => ({
  stages: Object.fromEntries(BATTLE_STATS.map((k) => [k, 0])),
  confusion: 0,          // turnos que faltam; 0 = lúcido
  protectStreak: 0,      // Protects seguidos que deram certo
  /* Os cinco de baixo duram só o turno. */
  flinch: false,
  protect: false,
  raised: false,         // subiu algum atributo neste turno
  hurt: null,            // último golpe que causou dano nele: {category, amount}
  used: null             // golpe que ele chegou a usar
});

export const activeOf = (side) => side.team[side.active];
export const standing = (side) => side.team.some((m) => m.hp > 0);
const other = (s) => 1 - s;

/* ctx: {catalog, rules, state, emit, roll}. `state` é a cópia que pode ser alterada. */
function speedOf({state}, s) {
  const mon = activeOf(state.sides[s]);
  const speed = staged(mon.stats.speed, state.sides[s].field.stages.speed);
  return mon.status === 'paralysis' ? Math.floor(speed / 2) : speed;
}

/* Os dois lados do mais rápido para o mais lento. Só sorteia quando a ordem importa e a velocidade empata. */
function bySpeed(ctx, sides) {
  if (sides.length < 2) return sides;
  const d = speedOf(ctx, sides[1]) - speedOf(ctx, sides[0]);
  const swap = d > 0 || (d === 0 && ctx.roll(2, 'speed-tie') === 1);
  return swap ? [sides[1], sides[0]] : sides;
}

const who = (ctx, s) => ({side: ctx.state.sides[s].id, pokemon: activeOf(ctx.state.sides[s]).id});

/* Tira HP e avisa. Devolve o que saiu de verdade. */
function hurt(ctx, s, amount, cause, extra = {}) {
  const mon = activeOf(ctx.state.sides[s]);
  const lost = Math.min(mon.hp, amount);
  mon.hp -= lost;
  ctx.emit({type: 'damage', ...who(ctx, s), amount: lost, hp: mon.hp, maxHp: mon.stats.hp, cause, ...extra});
  return lost;
}

/* Anuncia quem caiu, na ordem em que caiu, e fecha a luta se um lado ficou sem ninguém.
   Se os dois ficaram, vence o lado de quem caiu por último: é o que acontece com quem nocauteia e cai no próprio recuo. */
function settle(ctx, order) {
  const {state} = ctx;
  const fell = order.filter((s) => activeOf(state.sides[s]).hp === 0 && !state.sides[s].down);
  for (const s of fell) {
    state.sides[s].down = true;
    ctx.emit({type: 'faint', ...who(ctx, s)});
  }
  if (!fell.length) return false;
  const out = [0, 1].filter((s) => !standing(state.sides[s]));
  if (!out.length) return false;
  finish(ctx, out.length === 2 ? fell.at(-1) : other(out[0]), 'faint');
  return true;
}

export function finish(ctx, winner, reason) {
  const {state} = ctx;
  state.phase = 'over';
  state.choices = [null, null];
  state.result = {winner: winner === null ? null : state.sides[winner].id, draw: winner === null, reason};
  ctx.emit({type: 'end', ...state.result});
}

export function sendIn(ctx, s, to) {
  const side = ctx.state.sides[s];
  const from = activeOf(side);
  side.active = side.team.findIndex((m) => m.id === to);
  side.field = freshField();
  side.down = false;
  const mon = activeOf(side);
  ctx.emit({type: 'switch', side: side.id, from: from.id, pokemon: mon.id, hp: mon.hp, maxHp: mon.stats.hp, status: mon.status});
}

function shiftStages(ctx, s, stats) {
  const {field} = ctx.state.sides[s];
  for (const [stat, change] of Object.entries(stats)) {
    const before = field.stages[stat];
    field.stages[stat] = clamp(before + change, -6, 6);
    const real = field.stages[stat] - before;
    if (real > 0) field.raised = true;
    ctx.emit({type: 'stage', ...who(ctx, s), stat, change: real, stage: field.stages[stat]});
  }
}

const SAFE_FROM = {paralysis: ['electric'], burn: ['fire'], poison: ['poison', 'steel']};
const typesOf = (ctx, s) => ctx.catalog.species[activeOf(ctx.state.sides[s]).species].types;

function applyEffect(ctx, effect, s, primary) {
  const {state} = ctx;
  const foe = other(s);
  const target = state.sides[foe];
  switch (effect.do) {
    case 'stage':
      shiftStages(ctx, effect.who === 'self' ? s : foe, effect.stats);
      break;
    case 'status': {
      const mon = activeOf(target);
      /* Como efeito secundário, não pegar é silencioso. Como golpe de status, é uma falha que o jogador vê. */
      if (mon.status) { if (primary) ctx.emit({type: 'failed', ...who(ctx, s), reason: 'has-status'}); break; }
      if (typesOf(ctx, foe).some((t) => SAFE_FROM[effect.status].includes(t))) { if (primary) ctx.emit({type: 'immune', ...who(ctx, foe)}); break; }
      mon.status = effect.status;
      ctx.emit({type: 'status', ...who(ctx, foe), status: effect.status});
      break;
    }
    case 'confuse':
      if (effect.when === 'foe-raised-stage' && !target.field.raised) break;
      if (target.field.confusion) { if (primary) ctx.emit({type: 'failed', ...who(ctx, s), reason: 'already-confused'}); break; }
      target.field.confusion = 2 + ctx.roll(4, 'confusion-turns');
      ctx.emit({type: 'confusion', ...who(ctx, foe), started: true});
      break;
    case 'flinch':
      target.field.flinch = true;
      break;
    case 'nothing':
      ctx.emit({type: 'nothing', ...who(ctx, s)});
      break;
    default:
  }
}

/* O que pode impedir de agir, na ordem dos jogos: recuo, confusão, paralisia. Quem é impedido não gasta PP. */
function stopped(ctx, s) {
  const {field} = ctx.state.sides[s];
  const mon = activeOf(ctx.state.sides[s]);
  if (field.flinch) { ctx.emit({type: 'cannot-move', ...who(ctx, s), reason: 'flinch'}); return true; }
  if (field.confusion) {
    field.confusion--;
    ctx.emit({type: 'confusion', ...who(ctx, s), ended: field.confusion === 0});
    if (field.confusion && ctx.roll(100, 'confusion-hit') < 33) {
      hurt(ctx, s, confusionDamage({level: mon.level, attack: staged(mon.stats.attack, field.stages.attack),
        defense: staged(mon.stats.defense, field.stages.defense), roll: 100 - ctx.roll(16, 'confusion-damage')}), 'confusion');
      return true;
    }
  }
  const [n, d] = ctx.rules.paralysisSkip;
  if (mon.status === 'paralysis' && ctx.roll(d, 'paralysis') < n) { ctx.emit({type: 'cannot-move', ...who(ctx, s), reason: 'paralysis'}); return true; }
  return false;
}

/* Protect: falha se ninguém mais for agir no turno, e cada acerto seguido divide a chance por 3, até 1 em 729. */
function protect(ctx, s, foePending) {
  const {field} = ctx.state.sides[s];
  if (!foePending) { ctx.emit({type: 'failed', ...who(ctx, s), reason: 'moved-last'}); return; }
  if (field.protectStreak && ctx.roll(3 ** Math.min(field.protectStreak, 6), 'protect') !== 0) {
    field.protectStreak = 0;
    ctx.emit({type: 'failed', ...who(ctx, s), reason: 'protect-streak'});
    return;
  }
  field.protectStreak++;
  field.protect = true;
  ctx.emit({type: 'protect', ...who(ctx, s)});
}

function strike(ctx, move, s) {
  const {state, catalog} = ctx;
  const foe = other(s);
  const me = state.sides[s];
  const it = state.sides[foe];
  const mon = activeOf(me);
  const mark = activeOf(it);
  const returns = move.powerRule === 'return-physical' ? 'physical' : move.powerRule === 'return-special' ? 'special' : null;

  if (mark.hp === 0) { ctx.emit({type: 'failed', ...who(ctx, s), reason: 'no-target'}); return; }
  if (returns && me.field.hurt?.category !== returns) { ctx.emit({type: 'failed', ...who(ctx, s), reason: 'nothing-to-return'}); return; }
  if (it.field.protect) { ctx.emit({type: 'protected', ...who(ctx, foe)}); return; }
  const effect = move.type === null ? 1 : effectiveness(catalog, move.type, typesOf(ctx, foe));
  if (effect === 0 && (move.category !== 'status' || move.typeImmunity)) { ctx.emit({type: 'immune', ...who(ctx, foe)}); return; }
  if (move.accuracy !== null && ctx.roll(100, 'accuracy') >= hitChance(move.accuracy, me.field.stages.accuracy, it.field.stages.evasion)) {
    ctx.emit({type: 'missed', ...who(ctx, s)});
    return;
  }
  if (move.category === 'status') {
    for (const e of move.effects) if (e.chance === undefined || ctx.roll(100, 'effect') < e.chance) applyEffect(ctx, e, s, true);
    return;
  }

  let amount;
  let critical = false;
  if (returns) amount = Math.max(1, me.field.hurt.amount * 2);
  else {
    const physical = move.category === 'physical';
    const power = move.powerRule === 'low-hp' ? lowHpPower(mon.hp, mon.stats.hp)
      : move.powerRule === 'foe-weight' ? weightPower(catalog.species[mark.species].weight)
        : move.powerRule === 'double-after-same' && it.field.used === move.id ? move.power * 2 : move.power;
    critical = ctx.roll(24, 'critical') === 0;
    const [atk, def] = physical ? ['attack', 'defense'] : ['special-attack', 'special-defense'];
    /* Crítico ignora a queda de quem bate e a subida de quem apanha. */
    const up = me.field.stages[atk];
    const guard = it.field.stages[def];
    amount = hitDamage({level: mon.level, power, critical, effect,
      attack: staged(mon.stats[atk], critical ? Math.max(0, up) : up),
      defense: staged(mark.stats[def], critical ? Math.min(0, guard) : guard),
      roll: 100 - ctx.roll(16, 'damage'), stab: typesOf(ctx, s).includes(move.type), burned: physical && mon.status === 'burn'});
  }
  const lost = hurt(ctx, foe, amount, 'move', {move: move.id, critical, effectiveness: returns ? 1 : effect});
  it.field.hurt = {category: move.category, amount: lost};
  if (mark.hp > 0) for (const e of move.effects) if (ctx.roll(100, 'effect') < e.chance) applyEffect(ctx, e, s, false);
  if (move === STRUGGLE) hurt(ctx, s, struggleRecoil(mon.stats.hp), 'recoil');
}

/* Um golpe do começo ao fim. Devolve true se a luta acabou. */
function useMove(ctx, s, moveId, foePending) {
  const side = ctx.state.sides[s];
  const mon = activeOf(side);
  if (mon.hp === 0) return false;
  if (stopped(ctx, s)) return settle(ctx, [s]);
  const move = moveId === STRUGGLE.id ? STRUGGLE : {...ctx.catalog.moves[moveId], id: moveId};
  let pp = null;
  if (move !== STRUGGLE) {
    const slot = mon.moves.find((m) => m.id === moveId);
    slot.pp--;
    pp = slot.pp;
  }
  ctx.emit({type: 'move', ...who(ctx, s), move: move.id, pp});
  side.field.used = move.id;
  if (move.target === 'foe') strike(ctx, move, s);
  else if (move.effects[0].do === 'protect') protect(ctx, s, foePending);
  else for (const e of move.effects) if (e.chance === undefined || ctx.roll(100, 'effect') < e.chance) applyEffect(ctx, e, s, true);
  /* O alvo cai antes de quem usou o golpe. */
  return settle(ctx, [other(s), s]);
}

/* Fim do turno: todo veneno e depois toda queimadura, do mais rápido ao mais lento. A luta pode acabar entre um e outro. */
function residuals(ctx) {
  for (const status of ['poison', 'burn']) {
    const held = [0, 1].filter((s) => activeOf(ctx.state.sides[s]).hp > 0 && activeOf(ctx.state.sides[s]).status === status);
    for (const s of bySpeed(ctx, held)) {
      hurt(ctx, s, residualDamage(status, activeOf(ctx.state.sides[s]).stats.hp), status);
      if (settle(ctx, [s])) return true;
    }
  }
  return false;
}

function nextTurn(ctx) {
  const {state} = ctx;
  state.turn++;
  state.phase = 'choose';
  ctx.emit({type: 'turn', turn: state.turn});
}

export function playTurn(ctx) {
  const {state, catalog} = ctx;
  const picks = state.choices;
  state.choices = [null, null];

  /* Troca vem antes de qualquer golpe. */
  for (const s of bySpeed(ctx, [0, 1].filter((i) => picks[i].type === 'switch'))) sendIn(ctx, s, picks[s].to);

  const priority = (s) => (picks[s].move === STRUGGLE.id ? 0 : catalog.moves[picks[s].move].priority);
  let order = [0, 1].filter((i) => picks[i].type === 'move');
  if (order.length === 2) {
    const d = priority(1) - priority(0);
    order = d === 0 ? bySpeed(ctx, order) : d > 0 ? [1, 0] : [0, 1];
  }
  for (const [i, s] of order.entries()) if (useMove(ctx, s, picks[s].move, i < order.length - 1)) return;
  if (residuals(ctx)) return;

  for (const {field} of state.sides) {
    if (!field.protect) field.protectStreak = 0;
    field.flinch = false;
    field.protect = false;
    field.raised = false;
    field.hurt = null;
    field.used = null;
  }
  const need = state.sides.filter((side) => side.down).map((side) => side.id);
  if (need.length) {
    state.phase = 'replace';
    ctx.emit({type: 'replace-needed', sides: need});
  } else nextTurn(ctx);
}

/* Sem dano nem habilidade de entrada, a ordem entre dois substitutos não muda nada: entram na ordem dos lados. */
export function playReplacements(ctx) {
  const picks = ctx.state.choices;
  ctx.state.choices = [null, null];
  for (const s of [0, 1]) if (picks[s]) sendIn(ctx, s, picks[s].to);
  nextTurn(ctx);
}
