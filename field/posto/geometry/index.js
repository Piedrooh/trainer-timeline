/* Geometria de colisão de campo (protótipo FIELD-D). Opcional: não substitui a colisão da FIELD-B.
   Sem tela, sem velocidade própria, sem relógio e sem sorteio. Contrato, exemplos e limites no README.md. */
export {CELL, GROUPS, GeometryError, MAX_RADIUS, SKIN} from './src/common.js';
export {SHAPE_NAMES, shapePoints} from './src/shapes.js';
export {compileShape, createWorld} from './src/world.js';
export {clearanceAt, sweepCircle} from './src/sweep.js';
export {moveCircle} from './src/move.js';
export {intentDelta} from './src/intent.js';
