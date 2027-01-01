/* Núcleo de batalha clássica por turnos (protótipo CLASSIC-01), separado do Dojo de ação.
   Sem tela, sem rede, sem relógio e sem salvamento. Contrato, exemplos e limites no README.md; fontes em REGRAS.md. */
export {BATTLE_STATS, CatalogError, SetupError, STATS, fingerprint} from './src/common.js';
export {compileCatalog, effectiveness} from './src/catalog.js';
export {LIMITS, RULES} from './src/rules.js';
export {mulberry32} from './src/random.js';
export {createBattleEngine} from './src/engine.js';
