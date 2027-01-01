/* Núcleo de movimento de campo (protótipo FIELD-B). Sem tela, sem rede, sem relógio e sem sorteio.
   Contrato, exemplos e limites no README.md. */
export {DIRECTIONS, FieldError, MATERIALS, MAX_STEPS_PER_TICK, STEP, directionOf} from './src/common.js';
export {DEFAULT_FOOTPRINT} from './src/collision.js';
export {compileMap} from './src/map.js';
export {worldProblems} from './src/world.js';
export {DEFAULT_SPEED, DEFAULT_TERRAIN, createField} from './src/field.js';
