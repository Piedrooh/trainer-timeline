/* Conferência manual com o movimento de verdade da FIELD-B. Não entra em node --test: precisa da pasta dela, que fica em outra branch.
     git worktree add --detach /tmp/fb origin/duet/ranger-field-motion
     FIELD_B=/tmp/fb/prototypes/ranger-field/motion node prototypes/ranger-field/render/tests/com-field-b.mjs */
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {map, scene, visible} from './apoio.js';
import {buildDrawList, groundDepth} from '../index.js';
import {atlas, full} from './apoio.js';
if (!process.env.FIELD_B) throw new Error('diga onde está a FIELD-B: FIELD_B=/caminho/motion');
const {createField} = await import(pathToFileURL(path.join(process.env.FIELD_B, 'index.js')).href);

/* o mesmo mapa nos dois: daqui sai a arte, e a parte física vira o formato de lá */
const T = 16, top = (r, c) => r >= 3 && r < 7 && c >= 18 && c < 27, stair = (r, c) => r >= 6 && r < 9 && c >= 21 && c < 23;
const rows = (f) => Array.from({length: map.height / T}, (_, r) => Array.from({length: map.width / T}, (_, c) => f(r, c)).join(''));
const legend = Object.fromEntries(Object.entries(map.materials.legend).filter(([, v]) => v)), m0 = map.materials.levels[0], m1 = map.materials.levels[1];
const physical = {schemaVersion: 1, id: map.id, width: map.width, height: map.height, cellSize: T,
  collision: {rows: rows((r, c) => (map.collision.levels[top(r, c) || stair(r, c) ? 1 : 0][r][c] === '1' ? '#' : '.'))},
  elevation: {levelHeight: 16, rows: rows((r, c) => (top(r, c) && !stair(r, c) ? '1' : '0')), stairs: [{id: 'escada-plato', up: 'N', from: 0, to: 1, cx: 21, cy: 6, cw: 2, ch: 3}]},
  materials: {rows: rows((r, c) => (top(r, c) || stair(r, c) ? m1 : m0)[r][c]), legend}, access: {deepWater: 'nadar'}, objects: [], doors: [], layers: []};
const mine = {...map, elevation: {...map.elevation, zPerLevel: 16}}, high = new Set(['plato-tampo', 'plato-face', 'escada']);

function go(name, x, y, input, secs, check, level = 0) {
  const f = createField({maps: [physical], start: {mapId: map.id, x, y, direction: 0}, player: {id: 't'}, companion: null, abilities: []}); let last = null;
  for (let k = 0; k < secs * 60; k++) {
    f.tick(1 / 60, input(k)); const s = f.snapshotView(), a = s.actor, l = buildDrawList({map: mine, atlas, state: s, view: full, sprites: {t: 'exploradora'}}), it = l.find((q) => q.id === 't');
    assert.equal(it.z, 0, name + ': altura somada duas vezes'); const d = groundDepth(mine, a.level, a.x, a.y); if (last !== null) assert.ok(Math.abs(d - last) < 3, name + ': salto na ordem'); last = d;
    if (k % 6 === 0 && a.level === 0) {
      const v = visible(scene([{...a, sprite: 'exploradora', zOffset: 0, animation: 'idle'}]), 't'), behind = l.slice(l.indexOf(it) + 1).some((q) => q.kind === 'surface');
      assert.ok(v.seen.length > 0 || behind, name + ': sumiu sem motivo');
    }
  }
  const a = f.snapshotView().actor; check(a); console.log('ok   ' + name + ': parou em ' + a.x.toFixed(1) + ', ' + a.y.toFixed(1) + ', nível ' + a.level);
}
assert.ok(mine.layers.filter((l) => high.has(l.id)).length === 3);
go('norte', 380, 30, () => ({dx: 0, dy: 1}), 3, (a) => assert.ok(a.y <= 48.05 && a.level === 0));
go('leste', 460, 90, () => ({dx: -1, dy: 0}), 3, (a) => assert.ok(a.x >= 436 && a.level === 0));
go('oeste', 262, 90, () => ({dx: 1, dy: 0}), 3, (a) => assert.ok(a.x <= 284 && a.level === 0));
go('sul, no paredão', 300, 170, () => ({dx: 0, dy: -1}), 3, (a) => assert.ok(a.y >= 144 && a.level === 0));
go('escada', 352, 170, () => ({dx: 0, dy: -1}), 2, (a) => assert.ok(a.y < 96 && a.level === 1));
go('escada, ida e volta', 352, 170, (k) => ({dx: 0, dy: k < 90 ? -1 : 1}), 3.2, (a) => assert.ok(a.y > 144 && a.level === 0));
go('lateral da escada', 352, 130, () => ({dx: 1, dy: 0}), 2, (a) => assert.ok(a.x < 368));
