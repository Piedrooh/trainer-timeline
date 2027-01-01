import test from 'node:test';
import assert from 'node:assert/strict';
import {compileMap} from '../index.js';
import {DIR, WATER, campo, casa, field, on, plain, pos, problemAt, run, surface} from './helpers.js';

const solo = (x, y, o = {}) => field({x, y, companion: null, ...o});

test('sobe e desce pela escada com altura contínua, e o nível troca uma vez', () => {
  const m = campo();
  const f = solo(288, 130);
  let z = 0;
  const check = (s) => {
    assert.ok(Math.abs(s.actor.zOffset - z) <= 1, 'degrau de ' + (s.actor.zOffset - z));
    assert.ok(Math.abs(s.actor.zOffset - surface(m, s.actor.x, s.actor.y)) < 1e-9);
    z = s.actor.zOffset;
  };
  const up = run(f, 90, DIR.N, check).filter((e) => e.type === 'level-changed');
  assert.deepEqual(up.map(({from, to, stairId}) => ({from, to, stairId})), [{from: 0, to: 1, stairId: 'escada-mirante'}]);
  assert.equal(f.snapshotView().actor.zOffset, 16);
  const down = run(f, 90, DIR.S, check).filter((e) => e.type === 'level-changed');
  assert.deepEqual(down.map(({from, to}) => ({from, to})), [{from: 1, to: 0}]);
  assert.equal(f.snapshotView().actor.zOffset, 0);
});

test('de baixo, nenhum ponto da borda sobe sem ser pela escada', () => {
  const m = campo();
  const starts = [];
  for (let y = 6; y < 80; y += 5) starts.push([200, y]);
  for (let x = 205; x < 384; x += 6) if (x < 265 || x > 311) starts.push([x, 102]);
  for (const [x, y] of starts) {
    for (const d of ['N', 'E', 'NE', 'NW', 'W']) {
      if (problemAt(m, {x, y})) continue;
      const f = solo(x, y);
      const events = run(f, 60, DIR[d], (s) => assert.equal(problemAt(m, s.actor), null));
      for (const e of events) if (e.type === 'level-changed') assert.equal(e.stairId, 'escada-mirante', x + ',' + y + ' ' + d);
      const a = f.snapshotView().actor;
      if (a.level === 1) assert.ok(events.some((e) => e.type === 'level-changed'), 'subiu sem escada em ' + x + ',' + y);
    }
  }
});

test('de cima, a borda do penhasco segura a base toda', () => {
  const m = campo();
  const west = solo(250, 40);
  run(west, 120, DIR.W);
  assert.deepEqual(pos(west), {x: 229, y: 40});
  const south = solo(250, 40);
  run(south, 120, DIR.S);
  assert.deepEqual(pos(south), {x: 250, y: 78});
  assert.equal(south.snapshotView().actor.level, 1);
  assert.equal(problemAt(m, pos(south)), null);
});

test('borda sem parede desenhada segura nos quatro lados, de cima e de baixo', () => {
  const m = plain(11, 11);
  m.elevation.rows = m.elevation.rows.map((r, y) => [...r].map((c, x) => (x > 3 && x < 7 && y > 3 && y < 7 ? '1' : c)).join(''));
  for (const [d, x, y] of [['E', 30, 88], ['W', 150, 88], ['S', 88, 30], ['N', 88, 150]]) {
    for (const from of [{x, y}, {x: 88, y: 88}]) {
      const f = on(m, from.x, from.y);
      const level = f.snapshotView().actor.level;
      run(f, 120, DIR[d], (s) => assert.equal(problemAt(m, s.actor), null));
      assert.equal(f.snapshotView().actor.level, level);
      assert.equal(f.snapshotView().actor.animation, 'push');
    }
  }
});

test('a lateral da escada é fechada nos dois sentidos', () => {
  const inside = solo(288, 104);
  run(inside, 60, DIR.E);
  assert.deepEqual(pos(inside), {x: 299, y: 104});
  const outside = solo(330, 104);
  run(outside, 60, DIR.W);
  assert.deepEqual(pos(outside), {x: 309, y: 104});
});

test('escada para leste e para oeste também sobe', () => {
  for (const [up, start, dir] of [['E', 24, 'E'], ['W', 136, 'W']]) {
    const m = plain(10, 3);
    const row = up === 'E' ? '0000001111' : '1111000000';
    m.elevation = {levelHeight: 12, rows: [row, row, row], stairs: [{id: 'escada', up, from: 0, to: 1, cx: 4, cy: 1, cw: 2, ch: 1}]};
    const f = on(m, start, 24);
    run(f, 110, DIR[dir]);
    assert.equal(f.snapshotView().actor.level, 1);
    assert.equal(f.snapshotView().actor.zOffset, 12);
    const g = on(m, start, 8);
    run(g, 110, DIR[dir]);
    assert.equal(g.snapshotView().actor.level, 0);
  }
});

test('dois lances seguidos levam ao segundo nível', () => {
  const m = plain(3, 10);
  m.elevation = {levelHeight: 16, rows: ['222', '222', '222', '111', '111', '111', '000', '000', '000', '000'],
    stairs: [{id: 'lance-a', up: 'N', from: 0, to: 1, cx: 1, cy: 6, cw: 1, ch: 1}, {id: 'lance-b', up: 'N', from: 1, to: 2, cx: 1, cy: 3, cw: 1, ch: 1}]};
  const f = on(m, 24, 150);
  const events = run(f, 140, DIR.N).filter((e) => e.type === 'level-changed');
  assert.deepEqual(events.map((e) => e.to), [1, 2]);
  assert.equal(f.snapshotView().actor.zOffset, 32);
});

test('grama alta se atravessa inteira, sem travar, em toda linha e nos dois sentidos', () => {
  for (let y = 148; y <= 221; y += 3) {
    for (const [x, d, far] of [[118, 'E', 212], [215, 'W', 118]]) {
      const f = solo(x, y);
      let last = x;
      run(f, 110, DIR[d], (s) => {
        if (s.actor.x > 118 && s.actor.x < 212) assert.ok(Math.abs(s.actor.x - last) > 1, 'parou em ' + last + ',' + y);
        last = s.actor.x;
      });
      assert.ok(d === 'E' ? last > far : last <= far);
    }
  }
});

test('o material muda a velocidade e é informado; a cobertura da grama fica com o renderizador', () => {
  const m = plain(30, 5);
  m.materials.rows = m.materials.rows.map(() => 'c'.repeat(10) + 'A'.repeat(20));
  const f = on(m, 200, 40);
  const seen = new Set();
  run(f, 60, DIR.E, (s) => seen.add(s.material));
  assert.deepEqual([...seen], ['tallGrass']);
  assert.ok(Math.abs(pos(f).x - (200 + 80 * 0.85)) < 1e-6);
  const s = f.snapshotView();
  assert.equal(s.actor.zOffset, 0);
  assert.equal(JSON.stringify(s).includes('alpha') || JSON.stringify(s).includes('cover'), false);
});

test('água rasa se atravessa; água funda segura na margem', () => {
  const m = campo();
  const f = solo(232, 200);
  const seen = new Set();
  run(f, 120, DIR.E, (s) => {
    seen.add(s.material);
    assert.equal(problemAt(m, s.actor), null);
  });
  assert.equal(pos(f).x, 17 * 16 - 5);
  assert.deepEqual([...seen], ['shortGrass', 'shallowWater']);
});

test('mapas impossíveis são recusados com o motivo', () => {
  const bad = (change, code) => {
    const m = campo();
    change(m);
    assert.throws(() => compileMap(m), (e) => e.name === 'FieldError' && e.code === code, code);
  };
  compileMap(campo());
  compileMap(casa());
  bad((m) => { m.schemaVersion = 2; }, 'bad-schema');
  bad((m) => { m.width = 383; }, 'bad-size');
  bad((m) => { m.cellSize = 8; }, 'bad-cell-size');
  bad((m) => { m.collision.rows.pop(); }, 'bad-rows');
  bad((m) => { m.collision.rows[0] = 'x' + m.collision.rows[0].slice(1); }, 'bad-collision-code');
  bad((m) => { m.elevation.rows[0] = 'x' + m.elevation.rows[0].slice(1); }, 'bad-elevation-code');
  bad((m) => { m.materials.legend['.'] = 'lava'; }, 'bad-material');
  bad((m) => { m.access = {}; }, 'deep-water-without-access');
  bad((m) => { m.elevation.stairs[0].to = 3; }, 'bad-stair');
  bad((m) => { m.elevation.stairs[0].up = 'S'; }, 'bad-stair');
  bad((m) => { m.elevation.stairs[0].cx = 2; }, 'bad-stair');
  bad((m) => { m.objects[1].id = 'casa'; }, 'duplicate-id');
  bad((m) => { m.objects[1].solid.x = 380; }, 'bad-rect');
  bad((m) => { m.doors[0].enter = 'NE'; }, 'bad-door');
  assert.equal(WATER, campo().access.deepWater);
});
