/* O mundo de mentira segue o formato do contrato e tem o que a missão pede. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createMockWorld, center} from '../mocks/world.js';
import {definition} from './reviewed.js';

const MATERIALS = ['shortGrass', 'tallGrass', 'shallowWater', 'deepWater', 'stone', 'stairs', 'ground'];
test('formato do estado e dos mapas', () => {
  const w = createMockWorld({actorId: 'jogador-a'});
  for (const id of ['vila-mares', 'costa-piscinas', 'farol-interior', 'observatorio-mare']) {
    w.place(id, center(11, 9)); const s = w.state(), m = w.map();
    for (const k of ['mapId', 'width', 'height', 'actor', 'actors', 'camera', 'material']) assert(k in s, k);
    for (const a of [s.actor, ...s.actors]) for (const k of ['id', 'x', 'y', 'level', 'zOffset', 'direction', 'animation']) assert(k in a, k);
    assert.deepEqual(Object.keys(m), ['schemaVersion', 'id', 'width', 'height', 'cellSize', 'collision', 'elevation', 'materials', 'doors', 'objects', 'layers']);
    assert.equal(s.width, 384); assert.equal(s.height, 256); assert.equal(m.materials.cells.length, 16); assert(m.materials.cells.every((r) => r.length === 24 && r.every((c) => MATERIALS.includes(c))));
    for (const d of m.doors) { w.place(d.toMapId, d.toEntry); assert(w.map().doors.some((b) => b.toMapId === id), 'volta de ' + d.id); w.place(id, center(11, 9)); }
  }
});
test('todo alvo da missão existe no mapa que a definição pede', () => {
  const w = createMockWorld({actorId: 'jogador-a'});
  for (const {mapId, targets} of [...definition.steps, {mapId: definition.accept.mapId, targets: [definition.accept.targetId]}, {mapId: definition.claim.mapId, targets: [definition.claim.targetId]}]) {
    w.place(mapId, center(11, 9)); for (const t of targets) assert([...w.state().actors, ...w.map().objects].some((o) => o.id === t), t);
  }
});
test('linha entre os pés: parede e penhasco barram, água funda e campo aberto não', () => {
  const w = createMockWorld({actorId: 'jogador-a'}), line = (mapId, a, b, level = 0) => { w.place(mapId, center(11, 9)); return w.clearInteractionPath({mapId, from: {...center(...a), level}, to: {...center(...b), level}, targetId: 'x'}); };
  assert.equal(line('costa-piscinas', [3, 3], [5, 3]), false); assert.equal(line('costa-piscinas', [3, 2], [5, 2]), true); assert.equal(line('costa-piscinas', [12, 10], [12, 11]), true);
  assert.equal(line('vila-mares', [15, 4], [17, 4]), false); assert.equal(line('vila-mares', [15, 2], [17, 2]), false, 'platô no meio'); assert.equal(line('vila-mares', [17, 2], [19, 2], 1), true);
  assert.equal(w.clearInteractionPath({mapId: 'outro', from: {...center(1, 1), level: 0}, to: {...center(1, 1), level: 0}}), false);
});
test('penhasco barra, escada sobe, água funda e árvore barram', () => {
  const w = createMockWorld({actorId: 'jogador-a'}), go = (a, b, level = 0) => w.step({...center(...a), level}, center(...b));
  assert.equal(go([15, 2], [16, 2]), null); assert.equal(go([18, 5], [18, 4]), 0); assert.equal(go([18, 4], [18, 3]), 1); assert.equal(go([18, 4], [18, 5], 1), 0); assert.equal(go([5, 11], [6, 11]), null); assert.equal(go([12, 8], [13, 8]), null); assert.equal(go([2, 6], [3, 6]), 0);
});
