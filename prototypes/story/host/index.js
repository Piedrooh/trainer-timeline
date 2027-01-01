/* Host de várias missões por conta (STORY-C, protótipo isolado).
   Liga o motor V2 (STORY-B) e a UI (D03) a um mundo, recebendo os três de fora: nada daqui importa código deles.
   Contrato, exemplos e limites no README.md. */
export {createStoryHost} from './src/host.js';
export {REACH} from './src/reach.js';
export {fenceKey, readFence} from './src/fence.js';
export {runCutover, fenceLegacyCore} from './src/cutover.js';
