/* As contas da luta. Funções puras: recebem números e devolvem números, sem sorteio próprio. Fontes em REGRAS.md. */
import {clamp} from './common.js';

/* Struggle não vem do catálogo: é a saída de quem ficou sem PP em tudo. Sem tipo, sempre acerta. */
export const STRUGGLE = Object.freeze({id: 'struggle', name: 'Struggle', type: null, category: 'physical', power: 50,
  accuracy: null, priority: 0, target: 'foe', effects: Object.freeze([])});
export const struggleRecoil = (maxHp) => Math.max(1, Math.round(maxHp / 4));

/* Atributo com estágio: +1 vale 1,5 e -1 vale 1/1,5, sempre arredondado para baixo. */
export function staged(stat, stage) {
  return Math.max(1, Math.floor(stage >= 0 ? stat * (2 + stage) / 2 : stat * 2 / (2 - stage)));
}

/* Precisão menos evasão, num passo só, de -6 a +6. */
export function hitChance(accuracy, accuracyStage, evasionStage) {
  const s = clamp(accuracyStage - evasionStage, -6, 6);
  return Math.floor(s >= 0 ? accuracy * (3 + s) / 3 : accuracy * 3 / (3 - s));
}

/* Multiplicador dos jogos: em 4096 avos, e a metade exata arredonda para baixo. */
const modify = (value, factor) => Math.floor((value * factor * 4096 + 2047) / 4096);

const base = (level, power, attack, defense) =>
  Math.floor(Math.floor((Math.floor(2 * level / 5) + 2) * power * attack / defense) / 50) + 2;

/* `roll` é a porcentagem sorteada, de 85 a 100. `effect` é o produto da tabela de tipos; 0 é imune e não passa daqui. */
export function hitDamage({level, power, attack, defense, critical, roll, stab, effect, burned}) {
  if (effect === 0) return 0;
  let d = base(level, power, attack, defense);
  if (critical) d = Math.floor(d * 1.5);
  d = Math.floor(d * roll / 100);
  if (stab) d = modify(d, 1.5);
  d = Math.floor(d * effect);
  if (burned) d = modify(d, 0.5);
  return Math.max(1, d);
}

/* Confuso bate em si mesmo: poder 40, físico, sem tipo e sem crítico. */
export const confusionDamage = ({level, attack, defense, roll}) => Math.max(1, Math.floor(base(level, 40, attack, defense) * roll / 100));

/* Flail: pela fração de HP em 48 avos. */
export function lowHpPower(hp, maxHp) {
  const r = Math.max(1, Math.floor(48 * hp / maxHp));
  return r < 2 ? 200 : r < 5 ? 150 : r < 10 ? 100 : r < 17 ? 80 : r < 33 ? 40 : 20;
}

/* Grass Knot: peso em hectogramas, como no catálogo (100 = 10 kg). */
export function weightPower(weight) {
  return weight >= 2000 ? 120 : weight >= 1000 ? 100 : weight >= 500 ? 80 : weight >= 250 ? 60 : weight >= 100 ? 40 : 20;
}

export const RESIDUAL = Object.freeze({poison: 8, burn: 16});
export const residualDamage = (status, maxHp) => Math.max(1, Math.floor(maxHp / RESIDUAL[status]));
