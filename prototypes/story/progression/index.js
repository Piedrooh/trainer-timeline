/* Progressão de história com várias missões por conta (protótipo STORY-B, V2).
   Sem tela, sem rede, sem relógio e sem sorteio. Contrato e exemplos no README.md. */
export {StoryError} from './src/common.js';
export {validateCatalog} from './src/catalog.js';
export {SCHEMA_VERSION} from './src/state.js';
export {EVENT_TYPES} from './src/reducer.js';
export {STORAGE_PREFIX, storageKey} from './src/store.js';
export {openStory} from './src/session.js';
export {V1_PREFIX} from './src/v1.js';
export {migrateFromV1} from './src/migrate-v1.js';
