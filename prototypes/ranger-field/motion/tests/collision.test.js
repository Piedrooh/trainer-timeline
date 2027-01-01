import test from 'node:test';
import assert from 'node:assert/strict';
import {DIR, campo, casa, field, on, plain, pos, problemAt, run} from './helpers.js';

const wallAt = (cols, rows, cells) => {
  const m = plain(cols, rows);
  m.collision.rows = m.collision.rows.map((r, y) => [...r].map((c, x) => (cells.some(([a, b]) => a === x && b === y) ? '#' : c)).join(''));
  return m;
};
const column = (x, rows) => Array.from({length: rows}, (_, y) => [x, y]);

test('para encostado na parede, no pixel exato, pelos quatro lados', () => {
  const m = wallAt(11, 11, [[5, 5]]);
  for (const [dir, x, y, want] of [['E', 40, 88, {x: 75, y: 88}], ['W', 140, 88, {x: 101, y: 88}], ['S', 88, 30, {x: 88, y: 78}], ['N', 88, 150, {x: 88, y: 100}]]) {
    const f = on(m, x, y);
    run(f, 120, DIR[dir]);
    assert.deepEqual(pos(f), want, dir);
    assert.equal(f.snapshotView().actor.animation, 'push');
  }
});

test('em alta velocidade e dt longo não atravessa parede de uma célula', () => {
  for (const speed of [80, 400, 1500, 4000]) {
    for (const dir of ['E', 'NE', 'SE']) {
      const f = on(wallAt(40, 20, column(12, 20)), 40, 160, {player: {speed}});
      for (let i = 0; i < 60; i++) f.tick(0.25, DIR[dir]);
      assert.equal(pos(f).x, 12 * 16 - 5, speed + ' ' + dir);
    }
  }
});

test('em alta velocidade não pula a borda do penhasco, que não tem espessura', () => {
  const m = campo();
  for (const speed of [80, 1000, 4000]) {
    const f = field({x: 180, y: 40, player: {speed}, companion: null});
    for (let i = 0; i < 40; i++) f.tick(0.25, DIR.E);
    assert.equal(pos(f).x, 14 * 16 - 5);
    assert.equal(f.snapshotView().actor.level, 0);
    assert.equal(problemAt(m, pos(f)), null);
  }
});

test('desliza na parede com a parte livre da diagonal', () => {
  const f = on(wallAt(20, 20, column(10, 20)), 155, 40);
  run(f, 60, DIR.SE);
  assert.equal(pos(f).x, 155);
  assert.ok(Math.abs(pos(f).y - (40 + 80 * Math.SQRT1_2)) < 1e-6);
  assert.equal(f.snapshotView().actor.animation, 'walk');
});

test('as emendas entre células sólidas vizinhas não prendem', () => {
  for (const dir of ['SE', 'NE']) {
    const f = on(wallAt(20, 20, column(10, 20)), 155, 160);
    let last = pos(f).y;
    run(f, 60, DIR[dir], (s) => {
      assert.ok(Math.abs(s.actor.y - last) > 0.9);
      last = s.actor.y;
    });
  }
});

test('canto interno segura; virar para fora solta na hora', () => {
  const f = on(wallAt(20, 20, [...column(10, 20), ...Array.from({length: 10}, (_, x) => [x, 10])]), 140, 140);
  run(f, 120, DIR.SE);
  assert.deepEqual(pos(f), {x: 155, y: 158});
  run(f, 1, DIR.NW);
  assert.ok(pos(f).x < 155 && pos(f).y < 158);
});

test('não corta quina: a base contorna o bloco inteiro', () => {
  const m = wallAt(11, 11, [[5, 5]]);
  for (let off = -20; off <= 20; off += 0.5) {
    for (const [dir, x, y] of [['SE', 60 + off, 60], ['SW', 116 + off, 60], ['NE', 60 + off, 118], ['NW', 116 + off, 118]]) {
      const f = on(m, x, y);
      run(f, 70, DIR[dir], (s) => assert.equal(problemAt(m, s.actor), null, dir + ' ' + off));
    }
  }
});

test('não passa entre dois blocos que só se tocam pela ponta', () => {
  const m = wallAt(11, 11, [...Array.from({length: 5}, (_, i) => [i, 5]), ...Array.from({length: 6}, (_, i) => [i + 5, 4])]);
  const f = on(m, 60, 60);
  for (const d of ['SE', 'E', 'S', 'SE', 'SW', 'S', 'SE']) run(f, 60, DIR[d]);
  assert.ok(pos(f).y < 80);
});

test('esquerda e direita são simétricas', () => {
  const m = wallAt(11, 11, [[5, 5]]);
  const a = on(m, 60, 60);
  const b = on(m, 176 - 60, 60);
  for (const [l, r] of [['SE', 'SW'], ['E', 'W'], ['S', 'S'], ['NE', 'NW'], ['SE', 'SW']]) {
    run(a, 25, DIR[l]);
    run(b, 25, DIR[r]);
    assert.ok(Math.abs(pos(a).x - (176 - pos(b).x)) < 1e-9 && Math.abs(pos(a).y - pos(b).y) < 1e-9);
  }
});

test('a borda do mapa segura a base inteira', () => {
  for (const [dir, want] of [['NW', {x: 5, y: 4}], ['SE', {x: 155, y: 158}]]) {
    const f = on(plain(10, 10), 80, 80);
    run(f, 200, DIR[dir]);
    assert.deepEqual(pos(f), want);
  }
});

test('tronco fora da grade bloqueia nos pixels dele, e a copa não muda nada', () => {
  const f = field({x: 130, y: 103, companion: null});
  run(f, 60, DIR.E);
  assert.deepEqual(pos(f), {x: 147, y: 103});
  const dressed = campo();
  dressed.layers.push({id: 'copa', kind: 'foreground', x: 130, y: 40, w: 60, h: 66, alpha: 1});
  dressed.objects.push({id: 'copa-da-arvore', image: {x: 130, y: 40, w: 60, h: 66}});
  const g = field({maps: [dressed, casa()], x: 130, y: 103, companion: null});
  run(g, 60, DIR.E);
  assert.deepEqual(pos(g), pos(f));
});

test('a casa não deixa entrar pela parede', () => {
  const m = campo();
  const f = field({x: 20, y: 48, companion: null});
  run(f, 90, DIR.E);
  assert.deepEqual(pos(f), {x: 27, y: 48});
  const g = field({x: 88, y: 80, companion: null});
  run(g, 90, DIR.N, (s) => assert.equal(problemAt(m, s.actor), null));
  assert.equal(g.snapshotView().mapId, 'campo-prova');
});
