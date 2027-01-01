/* Perfis de corpo e locomoção dos Pokémon (protótipo FIELD-H). Sem tela, sem rede, sem relógio, sem sorteio e sem save.
   Contrato, origem de cada número e limites no README.md. */
export {ProfileError} from './src/common.js';
export {speciesKey} from './src/keys.js';
export {ranchRadius, ranchReach, rulerScale} from './src/body.js';
export {B_LEGACY_FOOTPRINT, B_SIDE_LIMIT, D_RADIUS_LIMIT, companionFootprint, resolveCollision} from './src/collision.js';
export {createCatalog} from './src/catalog.js';
export {planBodyChange} from './src/change.js';
export {checkDoor, checkSpot, circleJudge, footprintJudge, judgeFor} from './src/placement.js';
export {createTelemetry} from './src/telemetry.js';
