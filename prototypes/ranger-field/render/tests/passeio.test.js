import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas, full, map} from './apoio.js';
import {buildDrawList} from '../index.js';
import {createPasseio, TRECHOS} from '../preview/passeio.js';

test('o passeio dá a volta inteira sem pisar em sólido, e toda cena dele é desenhável', () => {
  const p = createPasseio(map), seen = new Set(), wet = new Set(), lv = new Set(); let t = 0, laps = 0, last = '';
  while (t < 90 && laps < 2) {
    p.tick(1 / 60); t += 1 / 60; if (p.trecho === 'porta' && last === 'volta') laps++; last = p.trecho; seen.add(last);
    const s = p.estado({x: 0, y: 0, zoom: 1});
    for (const a of [s.actor, ...s.actors]) {
      const r = Math.floor((a.y - 1) / map.cellSize), c = Math.floor(a.x / map.cellSize);
      assert.equal(map.collision.levels[a.level][r][c], '0', `${a.id} em ${a.x.toFixed(1)},${a.y.toFixed(1)} nível ${a.level} (${last})`);
    }
    if (Math.round(t * 60) % 15 === 0) { const it = buildDrawList({map, atlas, state: s, view: full, time: t * 1000}).find((q) => q.id === s.actor.id); wet.add(it.wet); lv.add(it.level); }
  }
  assert.ok(laps >= 1, 'não fechou a volta'); assert.ok(TRECHOS.every(([k]) => seen.has(k))); assert.deepEqual([wet.size, lv.size], [2, 2]);
  console.log('    volta inteira conferida em ' + Math.round(t / laps) + ' s de passeio');
});
