/* Navegação local do rancho (protótipo MICRO-B). Opcional, sem tela, sem relógio, sem sorteio e sem gravar nada.
   Recebe destino, corpo e ritmo prontos do motor atual e devolve só por onde andar. Contrato e limites no README.md. */
export {COMFORT, NavError, PLAN, WALK_MODES} from './src/common.js';
export {createMaskOracle} from './src/oracle-mask.js';
export {createShapeOracle} from './src/oracle-shapes.js';
export {createGeometryOracle} from './src/oracle-geometry.js';
export {ranchOracle} from './src/ranch.js';
export {createNavigator} from './src/navigator.js';
export {createFollowQueue} from './src/followers.js';
export {createSlots} from './src/slots.js';
