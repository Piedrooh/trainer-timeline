import test from 'node:test';
import assert from 'node:assert/strict';
import {SHAPE_NAMES, compileShape, shapePoints} from '../index.js';

/* Cada peça descrita de novo, por desigualdade, em vez de vértices. x e y de 0 a 1 dentro da célula. */
const toward = {n: (x, y) => 1 - y, s: (x, y) => y, e: (x) => x, w: (x) => 1 - x};
function solid(name, x, y) {
  const [kind, a, b] = name.split('-');
  /* Distância até o lado em que a peça se apoia, e avanço na direção em que ela sobe. */
  const height = a && a.length === 1 ? 1 - toward[a](x, y) : 0;
  if (kind === 'full') return true;
  if (kind === 'half') return height <= 0.5;
  if (kind === 'corner') return toward[a[0]](x, y) + toward[a[1]](x, y) >= 1;
  return height <= toward[b](x, y) / 2 + (kind === 'slab' ? 0.5 : 0);
}

test('há 25 peças diferentes: cheia, 4 metades, 4 cantos de 45°, 8 rampas baixas e 8 altas', () => {
  const count = (k) => SHAPE_NAMES.filter((n) => n.startsWith(k)).length;
  assert.deepEqual([count('full'), count('half'), count('corner'), count('wedge'), count('slab')], [1, 4, 4, 8, 8]);
  const key = (n) => shapePoints(n).map((p) => p.x + ',' + p.y).sort().join(' ');
  assert.equal(new Set(SHAPE_NAMES.map(key)).size, 25);
});

test('os vértices batem com a descrição de cada peça, ponto a ponto', () => {
  for (const name of SHAPE_NAMES) {
    const s = compileShape({id: 'p', points: shapePoints(name)});
    for (let i = 0; i < 48; i++) {
      for (let j = 0; j < 48; j++) {
        const x = (i + 0.37) / 48;
        const y = (j + 0.61) / 48;
        let inside = true;
        for (let k = 0; k < s.n; k++) if ((x * 16 - s.px[k]) * s.nx[k] + (y * 16 - s.py[k]) * s.ny[k] > 0) inside = false;
        assert.equal(inside, solid(name, x, y), name + ' em ' + x + ',' + y);
      }
    }
  }
});

test('as normais saem para fora e têm tamanho 1, nas duas ordens de vértices', () => {
  for (const name of SHAPE_NAMES) {
    for (const points of [shapePoints(name), shapePoints(name).reverse()]) {
      const s = compileShape({id: 'p', points});
      const cx = points.reduce((a, p) => a + p.x, 0) / points.length;
      const cy = points.reduce((a, p) => a + p.y, 0) / points.length;
      for (let k = 0; k < s.n; k++) {
        assert.ok((cx - s.px[k]) * s.nx[k] + (cy - s.py[k]) * s.ny[k] < 0, name);
        assert.ok(Math.abs(Math.hypot(s.nx[k], s.ny[k]) - 1) < 1e-12);
      }
    }
  }
});

test('a peça acompanha a posição e o tamanho da célula', () => {
  assert.deepEqual(shapePoints('corner-se', 32, 48, 8).map((p) => [p.x, p.y]).sort(), [[32, 56], [40, 48], [40, 56]].sort());
  assert.throws(() => shapePoints('inventada'), {code: 'bad-shape-name'});
});
