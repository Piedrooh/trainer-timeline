/* As duas regras que este núcleo sabe jogar. Só entra aqui o que muda de um jogo para o outro;
   o que é igual nos dois está em damage.js e turn.js. Fonte de cada número em REGRAS.md. */
import {deepFreeze} from './common.js';

export const RULES = deepFreeze({
  /* Pokémon Champions */
  champions: {
    id: 'champions',
    paralysisSkip: [1, 8],
    /* PP fixo: 8, 12, 16 ou 20, tirado do PP base do golpe. */
    pp: 'champions',
    /* O Champions trata o PP base destes como outro. */
    basePp: {protect: 5}
  },
  /* Geração 9 da série principal (Scarlet e Violet), sem PP Up. */
  mainline9: {
    id: 'mainline9',
    paralysisSkip: [1, 4],
    pp: 'base',
    basePp: {}
  }
});

export function maxPp(rules, moveId, pp) {
  const base = Object.hasOwn(rules.basePp, moveId) ? rules.basePp[moveId] : pp;
  if (rules.pp === 'base') return base;
  return (Math.min(base, 20) / 5 + 1) * 4;
}
