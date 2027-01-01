/* Desbloqueio e decoração do rancho (protótipo DECOR-01).
   Sem tela, sem rede, sem relógio, sem sorteio e sem preço. Contrato e exemplos no README.md. */
export {validateCatalog} from './src/catalog.js';
export {SCHEMA_VERSION, LIMITS} from './src/state.js';
export {STORAGE_PREFIX, storageKey} from './src/store.js';
export {storyAwards} from './src/awards.js';
export {createMapOracle} from './src/map-oracle.js';
export {openDecor} from './src/session.js';
