/* Motor de quests da Ilha das Marés (protótipo D01). Sem tela, sem rede, sem relógio e sem sorteio:
   a mesma sequência de eventos dá sempre o mesmo resultado. Contrato e exemplos no README.md. */
export {QuestCoreError} from './src/common.js';
export {validateDefinition} from './src/definition.js';
export {SCHEMA_VERSION, EVENT_ID_WINDOW, validateSnapshot} from './src/snapshot.js';
export {EVENT_TYPES} from './src/reducer.js';
export {createQuestSession, nextRunSnapshot} from './src/session.js';
export {STORAGE_PREFIX, storageKey, load, save} from './src/storage.js';
export {lockName, withAccountLock} from './src/lock.js';
export {openQuestSession, restartQuestSession} from './src/persistent-session.js';
