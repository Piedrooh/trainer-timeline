/* Host de quests, diálogo e interação do campo (FIELD-C, protótipo isolado).
   Liga o motor de missões (D01) e a UI (D03) a um mundo, recebendo os três de fora: nada daqui importa código deles.
   Contrato, exemplos e limites no README.md. */
export {createFieldHost} from './src/host.js';
export {createFieldInput} from './src/input.js';
export {locateTarget, nearestTarget, REACH} from './src/proximity.js';
