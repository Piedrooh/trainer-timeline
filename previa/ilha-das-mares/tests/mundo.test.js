import test from 'node:test';
import assert from 'node:assert/strict';
import {alcance, areas, mapa, mundo, modulos, pasta} from './apoio.js';

test('o validador da FIELD-E aceita as três cenas com o círculo de raio 7', async () => {
  const {validateWorld} = await pasta.validador(), r = validateWorld(mundo, {maxPoints: 2e9});
  assert.deepEqual(r.findings.filter((f) => f.severity === 'erro'), []);
  /* só dois avisos de edição: a arte já pinta o relevo, e a base retangular de 10 x 6 não entra em todo canto onde o círculo entra */
  assert.deepEqual([...new Set(r.findings.map((f) => f.code))].sort(), ['ledge-without-face', 'unreachable-area']);
  for (const b of r.bodies) assert.deepEqual(b.missed ?? [], [], b.mapId);
});

test('as 13 áreas da R9 se alcançam a pé e têm um ponto seguro cada', () => {
  const p = alcance('ilha', 856, 1664), m = mapa('ilha');
  assert.equal(areas.length, 13); assert.equal(m.safePoints.length, 13);
  for (const a of areas) {
    assert.ok(p.some((q) => Math.hypot(q.x - a.x, q.y - a.y) < 12), a.id);
    assert.equal(+m.grids.level[a.y >> 4][a.x >> 4], a.nivel, a.id);
  }
});

test('três andares, quatro passagens e duas subidas', () => {
  const m = mapa('ilha');
  assert.deepEqual(m.stairs.map((s) => [s.id, s.from, s.to]), [['trilha-oeste', 1, 2], ['descida-da-vila', 0, 1], ['trilha-do-leste', 1, 2], ['descida-da-fazenda', 0, 1]]);
  assert.equal(mapa('toca').stairs.length, 2);
});

test('água do mar é sólida e pede habilidade; casas e celeiro não têm porta', () => {
  const m = mapa('ilha');
  m.grids.material.forEach((l, y) => [...l].forEach((c, x) => { if (c === 'a') assert.equal(m.grids.collision[y][x], '#'); }));
  assert.equal(m.access.deepWater, 'mergulho');
  assert.deepEqual(m.doors.map((d) => d.id), ['ilha-estacao', 'ilha-toca']);
  assert.deepEqual(m.entities.filter((e) => e.kind === 'porta-fechada').map((e) => e.id).sort(), ['casa-leste-porta', 'casa-oeste-porta', 'celeiro-porta']);
  assert.equal(m.entities.filter((e) => e.kind === 'sede').length, 1);
});

test('o raio é configurável, e um corpo que não cabe é recusado com o motivo', async () => {
  const {criaCampo} = await import('../src/motor.js');
  for (const raio of [4, 5, 6, 7]) criaCampo({modulos, mundo, planos: {}, raio});
  assert.throws(() => criaCampo({modulos, mundo, planos: {}, raio: 14}), /não cabe/);
});
