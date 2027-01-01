/* As duas regras que este núcleo sabe jogar. Só entra aqui o que muda de um jogo para o outro;
   o que é igual nos dois está em damage.js e turn.js. Fonte de cada número em REGRAS.md. */
import {deepFreeze} from './common.js';

export const RULES = deepFreeze({
  /* Os números do Pokémon Champions que as fontes secundárias dão. Não é o Champions inteiro: ver LIMITS. */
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

/* O que esta arena de prova ainda não faz. A tela que abrir uma luta mostra `notice` ao jogador. */
export const LIMITS = deepFreeze({
  notice: 'Regras limitadas, sem habilidades nem itens.',
  missing: ['habilidades', 'itens', 'Mega Evolução', 'sono', 'congelamento', 'veneno grave', 'duplas', 'clima e terreno', 'cura', 'armadilhas', 'golpes de vários acertos', 'golpes de dois turnos', 'troca forçada']
});

export function maxPp(rules, moveId, pp) {
  const base = Object.hasOwn(rules.basePp, moveId) ? rules.basePp[moveId] : pp;
  if (rules.pp === 'base') return base;
  return (Math.min(base, 20) / 5 + 1) * 4;
}
