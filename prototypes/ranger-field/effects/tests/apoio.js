import {createFieldEffects} from '../index.js';
import {catalog} from './atlas-sintetico.js';

export const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
export {catalog};

export const rules = freeze({
  grass: {cover: 'foot-effect', coverEffect: 'moita', stepEffect: 'folhas'}, painted: {cover: 'strips', stepEffect: 'folhas'},
  shallow: {cover: 'waterline', submerge: 'legs', stepEffect: 'respingo'}, deep: {cover: 'waterline', submerge: 'body'},
  ground: {cover: 'none', stepEffect: 'poeira'}, stone: {cover: 'none'},
});
const all = {cover: true, steps: true, shade: true, water: true};
export const profiles = freeze({
  pessoa: {footWidth: 14, leg: 8, body: 13, coverMax: 9, cycle: 24, footfalls: [0, .5], spread: 3, accepts: all},
  pequeno: {footWidth: 10, leg: 4, body: 8, coverMax: 4, cycle: 14, footfalls: [0, .5], spread: 2, accepts: all},
  grande: {footWidth: 46, leg: 14, body: 30, coverMax: 14, cycle: 48, footfalls: [0, .25, .5, .75], spread: 9, accepts: all},
  voador: {footWidth: 20, leg: 6, body: 12, coverMax: 9, cycle: 20, footfalls: [0], spread: 0, accepts: {cover: false, steps: false, shade: true, water: false}},
});

export const actor = (id, x, y, o = {}) => ({id, x, y, level: 0, elevation: 0, jump: 0, grounded: true, material: 'grass', direction: 2, profile: 'pessoa', shaded: false, ...o});
export const make = (o = {}) => createFieldEffects({catalog, rules, profiles, ...o});
/** Um quadro com a entrada congelada: se o módulo tentar mudar algo de quem chama, o teste quebra. */
export const frame = (fx, time, actors, mapId = 'm') => fx.update(freeze({mapId, time, actors}));
export const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
