/* Regressões da R5: peça que a FIELD-D recusaria ao montar o mundo, e mapa grande demais recusado antes de gastar memória. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {exportBridge, validateWorld} from '../index.js';
import {ask} from '../fixtures/defeitos.js';
import {openBridge} from '../src/compat.js';
import {MIN_AREA2, MIN_EDGE, polygonProblem} from '../src/geometry.js';
import {buildModel} from '../src/model.js';
import {createReach, MAX_POINTS, meshSize} from '../src/reach.js';
import {PIECES} from '../src/refine.js';
import {openStudy} from '../src/study.js';
import {main} from '../cli.js';
import {WORLD, check, codesOf, fresh, mapOf} from './helpers.js';

let study = null;
let why = false;
try { study = await openStudy(); } catch (e) { why = 'módulos fora de alcance: ' + e.message.split('\n')[0]; }
const opt = {skip: why};
const cut = (item) => { const b = fresh(); mapOf(b).refine = [item]; return b; };
const inCell = (points) => cut({cell: [2, 0], pieces: [{points}]});
const inBody = (points) => cut({entityId: 'arvore-sul', pieces: [{points: points.map(([x, y]) => [x + 145, y + 256])}]});
const asShape = (points) => { const b = fresh(); mapOf(b).collisionShapes = [{id: 'cunha', level: 0, points}]; return b; };

/* ---- peça mínima ---- */

/* Triângulo de base 8: o dobro da área é 8 vezes a altura. */
const sliver = (height) => [[32, 2], [40, 2], [46, 2 + height]];
const THIN = MIN_AREA2 / 8;

test('recorte quase sem área é recusado, e logo acima do mínimo passa, em célula, objeto e polígono solto', () => {
  for (const [name, place] of Object.entries({inCell, inBody, asShape})) {
    for (const height of [1e-7, THIN / 2, THIN * 0.99]) for (const points of [sliver(height), sliver(height).reverse()]) {
      const r = validateWorld(place(points));
      assert.deepEqual(codesOf(r), ['shape-invalid'], name + ' ' + height);
      assert.match(r.findings[0].message, /área/);
    }
    for (const points of [sliver(THIN * 1.01), sliver(THIN * 1.01).reverse()]) assert.deepEqual(codesOf(validateWorld(place(points))), [], name);
  }
});

test('lado curto demais é recusado nos três, e no mínimo passa', () => {
  const nib = (edge) => [[34, 2], [34 + edge, 2], [34, 8]];
  for (const [name, place] of Object.entries({inCell, inBody, asShape})) {
    assert.deepEqual(codesOf(validateWorld(place(nib(MIN_EDGE / 2)))), ['shape-invalid'], name);
    assert.deepEqual(codesOf(validateWorld(place(nib(MIN_EDGE)))), [], name);
  }
  const wall = (edge) => codesOf(validateWorld(cut({cell: [2, 0], pieces: [{segment: [[34, 4], [34 + edge, 4]]}]})));
  assert.deepEqual([wall(MIN_EDGE / 2), wall(MIN_EDGE)], [['shape-invalid'], []]);
});

test('a peça da revisão: a FIELD-D recusa, e agora o validador também; a de controle passa nos dois', opt, () => {
  const exact = inCell([[32, 2], [40, 2], [47, 2.0000001]]);
  assert.deepEqual(codesOf(validateWorld(exact)), ['shape-invalid']);
  assert.throws(() => openBridge(exact, study), /sem área/);
  for (const place of [inCell, inBody]) for (const [height, ok] of [[1e-7, false], [THIN * 1.01, true]]) {
    const b = place(sliver(height));
    assert.equal(validateWorld(b).ok, ok);
    if (ok) assert.doesNotThrow(() => openBridge(b, study)); else assert.throws(() => openBridge(b, study), /sem área/);
  }
});

test('peças sorteadas no limite: nenhuma que a FIELD-D recusa é aprovada', opt, () => {
  let q = 20270101;
  const rnd = () => { q = Math.imul(q ^ (q >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((q ^ (q >>> 13)) >>> 0) / 2 ** 32; };
  const count = {both: 0, neither: 0, strict: 0};
  for (let i = 0; i < 40000; i++) {
    const [x, y] = [Math.floor(rnd() * 200) * 16, Math.floor(rnd() * 200) * 16];
    /* Tamanhos de 1/1000 a 16 px, achatados ou não, com 3 a 6 vértices. */
    const size = 16 * 10 ** (-4 * rnd());
    const flat = rnd() < 0.5 ? 10 ** (-7 * rnd()) : 1;
    const n = 3 + Math.floor(rnd() * 4);
    const turn = rnd() * 6.3;
    const angles = Array.from({length: n}, () => rnd() * 2 * Math.PI).sort((a, b) => a - b);
    const points = angles.map((a) => { const [u, v] = [Math.cos(a) * size / 2, Math.sin(a) * size / 2 * flat]; return [x + 8 + u * Math.cos(turn) - v * Math.sin(turn), y + 8 + u * Math.sin(turn) + v * Math.cos(turn)]; });
    if (rnd() < 0.1) points[1] = [...points[0]];
    if (rnd() < 0.1) [points[0], points[2]] = [points[2], points[0]];
    const mine = polygonProblem(points, Infinity, Infinity) === null;
    let theirs = true;
    try { study.d.compileShape({id: 'p', points: points.map(([px, py]) => ({x: px, y: py}))}); } catch { theirs = false; }
    assert.ok(!mine || theirs, JSON.stringify(points));
    count[mine ? 'both' : theirs ? 'strict' : 'neither']++;
  }
  assert.ok(count.both > 5000 && count.neither > 5000, JSON.stringify(count));
  /* Mais exigente que a FIELD-D só por um fio. */
  assert.ok(count.strict < 400, JSON.stringify(count));
});

/* ---- mapa grande demais ---- */

test('a conta da malha vem do documento, nunca fica abaixo da malha de verdade e passa pouco dela', () => {
  const b = fresh();
  const names = Object.keys(PIECES);
  const vale = mapOf(b);
  const plain = structuredClone(vale);
  vale.refine = [{entityId: 'arvore-sul', pieces: [{points: [[177, 256], [191, 257], [184.3, 265]]}]}];
  vale.grids.collision.forEach((r, cy) => [...r].forEach((ch, cx) => { if (ch === '#') vale.refine.push({cell: [cx, cy], shape: names[(cx * 7 + cy) % names.length]}); }));
  const thin = {left: 1.5, right: 1, up: 1, down: 0.5};
  for (const map of [vale, plain, b.maps[1]]) for (const body of [null, ...[1, 1.9, 2.5, 7, 20].map((radius) => ({kind: 'circle', radius})), {kind: 'footprint', footprint: thin}]) {
    const [guess, real] = [meshSize(map, b.world, body), createReach(buildModel(map), b.world, body).points];
    assert.ok(guess >= real && guess < real * 2, map.id + ' ' + JSON.stringify(body) + ': ' + guess + ' para ' + real);
  }
});

test('o maior mapa do formato é recusado só pela conta, com qualquer corpo', () => {
  const {world} = fresh();
  const huge = {width: 32768, height: 32768, entities: [], doors: [], safePoints: []};
  for (const body of [null, {kind: 'circle', radius: 1}, {kind: 'circle', radius: 64}]) assert.ok(meshSize(huge, world, body) > MAX_POINTS);
  /* 2048 px de lado, com o raio mais fino que o formato aceita, cabe com folga. */
  const large = {...huge, width: 2048, height: 2048};
  assert.ok(meshSize(large, world, {kind: 'circle', radius: 1}) < MAX_POINTS / 5);
  assert.ok(meshSize(large, world, {kind: 'circle', radius: 7}) < MAX_POINTS / 15);
});

test('acima do limite, o mapa é recusado com um aviso só; no limite, entra', () => {
  const b = fresh();
  ask(b, 7);
  const sum = (body) => b.maps.reduce((n, m) => n + meshSize(m, b.world, body), 0);
  const [foot, wide] = [sum(null), sum(b.world.bodies[0])];
  assert.ok(foot < wide);
  const told = (maxPoints) => validateWorld(b, {maxPoints}).findings.map((f) => [f.code, f.mapId, f.where]);
  assert.deepEqual(told(wide), []);
  assert.deepEqual(told(wide - 1), [['too-big', 'vale-prova', 'redondo']]);
  assert.deepEqual(told(foot), [['too-big', 'vale-prova', 'redondo']]);
  assert.deepEqual(told(foot - 1), [['too-big', 'gruta-prova', null], ['too-big', 'vale-prova', 'redondo']]);
  assert.deepEqual(told(1).map((f) => f[1]), ['vale-prova', 'gruta-prova']);
});

test('um corpo grande demais para conferir não esconde a resposta do outro', () => {
  const r = check((b) => {
    ask(b, 8, {doors: [], targets: ['bau-cercado']}, null);
    b.world.bodies.unshift({id: 'agulha', kind: 'footprint', footprint: {left: 0.0625, right: 0.0625, up: 0.0625, down: 0.0625}});
    mapOf(b).bodies.push({id: 'agulha', doors: []});
  });
  assert.deepEqual(r.findings.map((f) => [f.code, f.where]), [['too-big', 'agulha'], ['body-target-unreachable', 'redondo/bau-cercado']]);
});

test('linha de comando: --limite', async () => {
  const run = async (...args) => { const out = []; const code = await main(args, (t) => out.push(t)); return [code, out.join('\n')]; };
  assert.equal((await run('validar', WORLD, '--limite', '0.02'))[0], 0);
  const [code, text] = await run('validar', WORLD, '--limite', '0.001');
  assert.equal(code, 1);
  assert.match(text, /too-big/);
  assert.match(text, /9,8 mil pontos, e cabem 1,0 mil pontos/);
  assert.equal((await run('exportar', WORLD, '--saida', '/tmp/nunca-gravado', '--limite', '0.001'))[0], 1);
  for (const bad of ['0', '-3', 'x']) await assert.rejects(run('validar', WORLD, '--limite', bad), /--limite/);
  assert.deepEqual(exportBridge(fresh()).issues, []);
});
