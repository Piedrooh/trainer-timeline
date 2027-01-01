import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas, full, map} from './apoio.js';
import {buildDrawList} from '../index.js';
import {createPasseio, TRECHOS} from '../preview/passeio.js';

/* o pé do boneco, com a largura que o passeio usa: nunca dentro do bloco do platô pelo nível 0, e no alto só por dentro da escada */
test('andando com as setas, ninguém entra no platô pelo norte, leste, oeste ou pela lateral da escada', () => {
  const P = {x0: 288, x1: 432, y0: 48, y1: 144}, press = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]], starts = [['volta-plato', 0], ['escada', 0]];
  for (const [from] of starts) for (let seed = 1; seed <= 6; seed++) {
    const p = createPasseio(map); p.vaiPara(from); let r = seed * 7919, up = false, was = p.estado({x: 0, y: 0, zoom: 1}).actor;
    for (let k = 0; k < 3600; k++) {
      if (k % 23 === 0) r = (r * 1103515245 + 12345) % 2147483648;
      const [dx, dy] = press[(r >> 8) % 8]; p.tick(1 / 60, {dx, dy});
      const a = p.estado({x: 0, y: 0, zoom: 1}).actor, stair = a.x >= 336 && a.x < 368 && a.y > 96 && a.y <= 144, inside = a.x > P.x0 - 5 && a.x < P.x1 + 5 && a.y > P.y0 + 1 && a.y <= P.y1;
      if (!stair && inside) assert.equal(a.level, 1, `dentro do bloco no nível 0 em ${a.x},${a.y}`);
      if (stair) assert.ok(a.x - 5 >= 336 && a.x + 5 < 368, 'corpo fora da escada em ' + a.x);
      const wasStair = was.x >= 336 && was.x < 368 && was.y > 96 && was.y <= 144; if (stair !== wasStair) assert.equal(a.x, was.x, 'entrou ou saiu pela lateral da escada');
      if (a.level === 1 && !stair && !up) { up = true; assert.ok(wasStair, 'subiu sem usar a escada'); }
      was = a;
    }
  }
});

test('empurrando de frente em cada lado, o pé para na borda', () => {
  const walk = (route, [dx, dy], n = 400) => { const p = createPasseio(map); p.vaiPara('volta-plato'); for (const [x, y] of route) for (let k = 0; k < 900; k++) { const a = p.estado({x: 0, y: 0, zoom: 1}).actor, ux = x - a.x, uy = y - a.y; if (Math.hypot(ux, uy) < 1.2) break; p.tick(1 / 60, {dx: ux, dy: uy}); } for (let k = 0; k < n; k++) p.tick(1 / 60, {dx, dy}); return p.estado({x: 0, y: 0, zoom: 1}).actor; };
  const north = walk([[446, 160], [446, 44], [400, 44]], [0, 1]); assert.ok(north.y <= 49 && north.y > 47 && north.level === 0, 'norte ' + north.y);
  const east = walk([[446, 160], [446, 90]], [-1, 0]); assert.ok(east.x >= 436 && east.x < 439 && east.level === 0, 'leste ' + east.x);
  const west = walk([[320, 160], [276, 160], [276, 90]], [1, 0]); assert.ok(west.x <= 284 && west.x > 281 && west.level === 0, 'oeste ' + west.x);
  const south = walk([[300, 160]], [0, -1]); assert.ok(south.y > 144 && south.y < 147 && south.level === 0, 'sul ' + south.y);
  const stairs = walk([[352, 160]], [0, -1]); assert.ok(stairs.y < 60 && stairs.level === 1, 'escada ' + stairs.y + ' nível ' + stairs.level);
});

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
