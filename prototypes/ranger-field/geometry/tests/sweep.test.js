import test from 'node:test';
import assert from 'node:assert/strict';
import {SKIN, clearanceAt, createWorld, sweepCircle} from '../index.js';
import {gapOn, open, patioSource, pieces, random} from './helpers.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);
const P = (...v) => v.map(([x, y]) => ({x, y}));

test('contato de frente com um lado: posição, normal, ponto e sobra', () => {
  const w = open(20, 20, [{id: 'muro', points: P([100, 40], [120, 40], [120, 200], [100, 200])}]);
  const r = sweepCircle(w, {radius: 7}, {x: 50, y: 100}, {x: 86, y: 0});
  assert.equal(r.status, 'hit');
  near(r.x, 93, 0.001);
  assert.equal(r.y, 100);
  assert.deepEqual(r.contact.normal, {x: -1, y: 0});
  assert.equal(r.contact.id, 'muro');
  assert.equal(r.contact.feature, 'side');
  near(r.contact.point.x, 100);
  near(r.contact.point.y, 100);
  near(r.remaining.x, 43, 0.001);
  near(r.slide.x, 0);
  near(r.slide.y, 0);
});

test('a sobra do deslize é só a parte paralela, sem esticar', () => {
  const w = open(20, 20, [{id: 'muro', points: P([100, 0], [120, 0], [120, 320], [100, 320])}]);
  const r = sweepCircle(w, {radius: 7}, {x: 83, y: 100}, {x: 30, y: 40});
  near(r.t, 1 / 3, 1e-4);
  near(r.remaining.x, 20, 0.001);
  near(r.remaining.y, 80 / 3, 0.001);
  near(r.slide.x, 0);
  near(r.slide.y, 80 / 3, 0.001);
});

test('vértice: a normal aponta do vértice para o centro, e a posição bate com a conta à mão', () => {
  const w = open(20, 20, [{id: 'quina', points: P([100, 100], [140, 100], [140, 140], [100, 140])}]);
  const r = sweepCircle(w, {radius: 5}, {x: 60, y: 97}, {x: 100, y: 0});
  assert.equal(r.contact.feature, 'corner');
  near(r.x, 96, 0.001);
  near(r.contact.normal.x, -0.8, 1e-3);
  near(r.contact.normal.y, -0.6, 1e-3);
  assert.deepEqual(r.contact.point, {x: 100, y: 100});
});

test('passar raspando (tangente) não é contato; um centésimo para dentro é', () => {
  const w = open(20, 20, [{id: 'quina', points: P([100, 100], [140, 100], [140, 140], [100, 140])}]);
  for (const radius of [3, 7, 22]) {
    assert.equal(sweepCircle(w, {radius}, {x: 40, y: 100 - radius - SKIN}, {x: 200, y: 0}).status, 'free', 'raio ' + radius);
    assert.equal(sweepCircle(w, {radius}, {x: 40, y: 100 - radius + 0.01}, {x: 200, y: 0}).status, 'hit', 'raio ' + radius);
  }
});

test('parede sem espessura barra pelos dois lados e pelas pontas', () => {
  const w = open(20, 20, [{id: 'linha', segment: P([160, 100], [160, 220])}]);
  for (const [from, delta, want] of [[{x: 40, y: 160}, {x: 240, y: 0}, {x: 153, y: 160}], [{x: 280, y: 160}, {x: -240, y: 0}, {x: 167, y: 160}],
    [{x: 160, y: 20}, {x: 0, y: 200}, {x: 160, y: 93}], [{x: 160, y: 300}, {x: 0, y: -200}, {x: 160, y: 227}]]) {
    const r = sweepCircle(w, {radius: 7}, from, delta);
    near(r.x, want.x, 0.001);
    near(r.y, want.y, 0.001);
  }
});

test('o instante do contato confere com outra conta, em 6000 varreduras sorteadas', () => {
  const source = patioSource();
  const w = createWorld(source);
  const list = pieces(source);
  const rnd = random(41);
  let hits = 0;
  for (let n = 0; n < 6000; n++) {
    const body = {radius: [2, 3.5, 7, 7, 11, 15][n % 6], mask: [1, 3, 7][n % 3], level: n % 2};
    const from = {x: rnd() * 384, y: rnd() * 256};
    if (gapOn(list, from, from, body) < body.radius + 2 * SKIN) continue;
    const a = rnd() * 2 * Math.PI;
    const far = rnd() * 400;
    const delta = {x: Math.cos(a) * far, y: Math.sin(a) * far};
    const r = sweepCircle(w, body, from, delta);
    /* Fiscal: maior trecho livre por bisseção, medindo o caminho inteiro. */
    const at = (t) => ({x: from.x + delta.x * t, y: from.y + delta.y * t});
    const free = (t) => gapOn(list, from, at(t), body) >= body.radius + SKIN;
    let want = 1;
    if (!free(1)) {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 50; i++) free((lo + hi) / 2) ? lo = (lo + hi) / 2 : hi = (lo + hi) / 2;
      want = lo;
      hits++;
    }
    /* Raspão: a tolerância em distância é SLOP, e ela vira até ~0,01 px ao longo do caminho. */
    assert.ok(Math.abs(r.t - want) * far < 0.02, n + ': ' + r.t + ' ≠ ' + want);
    assert.ok(gapOn(list, from, r, body) >= body.radius);
    assert.ok(Math.abs(Math.hypot(r.x - from.x, r.y - from.y) - far * r.t) < 1e-9);
  }
  assert.ok(hits > 1500, String(hits));
});

test('dentro da tolerância não é contato, e um contato já encostado tem t zero, nunca negativo', () => {
  const w = open(20, 20, [{id: 'quina', points: P([100, 100], [140, 100], [140, 140], [100, 140])}]);
  const gap = 7 + SKIN;
  const half = 1 / 2097152;
  const k = Math.SQRT1_2;
  const spots = [
    {at: (d) => ({x: 120, y: 100 - d}), toward: {x: 0, y: 1}}, {at: (d) => ({x: 100 - d * k, y: 100 - d * k}), toward: {x: k, y: k}},
    {at: (d) => ({x: d, y: 250}), toward: {x: -1, y: 0}}, {at: (d) => ({x: 320 - d, y: 250}), toward: {x: 1, y: 0}},
    {at: (d) => ({x: 250, y: d}), toward: {x: 0, y: -1}}, {at: (d) => ({x: 250, y: 320 - d}), toward: {x: 0, y: 1}}
  ];
  for (const {at, toward} of spots) {
    const from = at(gap + 5);
    const go = 5 + half;
    assert.equal(sweepCircle(w, {radius: 7}, from, {x: toward.x * go, y: toward.y * go}).status, 'free');
    const touching = at(gap - half);
    const r = sweepCircle(w, {radius: 7}, touching, {x: toward.x * 3, y: toward.y * 3});
    assert.deepEqual([r.status, r.t, r.x, r.y], ['hit', 0, touching.x, touching.y]);
  }
});

test('contato com a borda do mundo diz o lado, a normal e o ponto', () => {
  const w = open(20, 10);
  for (const [delta, id, normal, point] of [[{x: -300, y: 0}, 'world-w', {x: 1, y: 0}, {x: 0, y: 80}], [{x: 300, y: 0}, 'world-e', {x: -1, y: 0}, {x: 320, y: 80}],
    [{x: 0, y: -300}, 'world-n', {x: 0, y: 1}, {x: 160, y: 0}], [{x: 0, y: 300}, 'world-s', {x: 0, y: -1}, {x: 160, y: 160}]]) {
    const {contact} = sweepCircle(w, {radius: 7}, {x: 160, y: 80}, delta);
    assert.deepEqual([contact.id, contact.normal], [id, normal]);
    near(contact.point.x, point.x);
    near(contact.point.y, point.y);
  }
});

test('clearanceAt mede a folga e o quanto entrou', () => {
  const w = open(20, 20, [{id: 'muro', points: P([100, 40], [120, 40], [120, 200], [100, 200])}]);
  assert.deepEqual(clearanceAt(w, {radius: 7}, {x: 80, y: 100}), {status: 'ok', reason: null, distance: 20, overlap: 0, fits: true});
  assert.deepEqual(clearanceAt(w, {radius: 7}, {x: 95, y: 100}), {status: 'ok', reason: null, distance: 5, overlap: 2, fits: false});
  assert.deepEqual(clearanceAt(w, {radius: 7}, {x: 110, y: 100}), {status: 'inside', reason: null, distance: 0, overlap: 7, fits: false});
  assert.equal(clearanceAt(w, {radius: 7}, {x: 200, y: 100}, 30).distance, 30);
  assert.equal(clearanceAt(w, {radius: 7}, {x: 3, y: 100}).overlap, 4);
  /* Na mesma reta de uma parede fina, mas depois da ponta dela, não é estar dentro. */
  const thin = open(20, 20, [{id: 'fio', segment: P([100, 100], [140, 100])}]);
  assert.equal(clearanceAt(thin, {radius: 7}, {x: 150, y: 100}).distance, 10);
  assert.equal(clearanceAt(thin, {radius: 7}, {x: 120, y: 100}).status, 'inside');
  const source = patioSource();
  const patio = createWorld(source);
  const list = pieces(source);
  const rnd = random(7);
  for (let i = 0; i < 2000; i++) {
    const p = {x: rnd() * 384, y: rnd() * 256};
    near(clearanceAt(patio, {radius: 1}, p).distance, Math.max(0, gapOn(list, p, p)), 1e-9);
  }
});
