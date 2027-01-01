/* Regressões da R1: corpo que já começa apertado. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {clearanceAt, createWorld, moveCircle, sweepCircle} from '../index.js';
import {TURNS, gapOn, patioSource, pieces, random, turnVector} from './helpers.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);
const P = (...v) => v.map(([x, y]) => ({x, y}));
const box = (id, x0, y0, x1, y1) => ({id, points: P([x0, y0], [x1, y0], [x1, y1], [x0, y1])});
const R7 = {radius: 7};

/* O mesmo deslocamento em `n` pedaços iguais. */
function inParts(w, body, from, delta, n) {
  let p = from;
  for (let i = 0; i < n; i++) p = moveCircle(w, body, p, {x: delta.x / n, y: delta.y / n});
  return p;
}

const SIZE = 320;
const CASES = {
  'corredor adiante, saindo da parede de trás': {from: {x: 22, y: 80}, shapes: [box('atras', 0, 0, 20, 320), box('cima', 60, 0, 80, 77), box('baixo', 60, 83, 80, 320)], stop: 60},
  'corredor formado pela própria parede em que encosta': {from: {x: 40, y: 98}, shapes: [box('chao', 0, 100, 320, 320), box('teto', 80, 60, 100, 94)], stop: 80},
  'o mesmo, com o chão feito de peças de 16 px': {from: {x: 40, y: 98}, shapes: [...Array.from({length: 20}, (_, i) => box('chao-' + i, i * 16, 100, i * 16 + 16, 116)), box('teto', 80, 60, 100, 94)], stop: 80},
  'o mesmo, com paredes sem espessura': {from: {x: 40, y: 98}, shapes: [{id: 'chao', segment: P([0, 100], [320, 100])}, {id: 'teto', segment: P([80, 94], [100, 94])}], stop: 80},
  'corredor entre a borda do mundo e uma parede': {from: {x: 40, y: 2}, shapes: [box('bloco', 80, 6, 100, 60)], stop: 80}
};

test('a 2 px da parede, avançar 90 px não atravessa um corredor de 6 px, em passo nenhum e em nenhuma rotação', () => {
  for (const [name, {from, shapes, stop}] of Object.entries(CASES)) {
    for (let i = 0; i < 8; i++) {
      const turn = (p) => TURNS[i](SIZE, p);
      const w = createWorld({width: SIZE, height: SIZE, shapes: shapes.map((s) => s.points ? {id: s.id, points: s.points.map(turn)} : {id: s.id, segment: s.segment.map(turn)})});
      const start = turn(from);
      near(clearanceAt(w, R7, start).distance, 2);
      const delta = turnVector(i, {x: 90, y: 0});
      const ends = [1, 2, 7, 90, 900].map((n) => inParts(w, R7, start, delta, n));
      for (const [k, end] of ends.entries()) {
        const along = (end.x - start.x) * delta.x / 90 + (end.y - start.y) * delta.y / 90;
        assert.ok(from.x + along < stop, name + ', rotação ' + i + ', caso ' + k + ': ' + (from.x + along));
        assert.ok(Math.hypot(end.x - ends[0].x, end.y - ends[0].y) < 1e-5, name + ': longo e curto discordam');
      }
      const one = sweepCircle(w, R7, start, delta);
      assert.equal(one.status, 'hit');
      assert.ok(Math.hypot(one.x - ends[0].x, one.y - ends[0].y) < 1e-5);
      near(Math.hypot(one.remaining.x, one.remaining.y) + one.t * 90, 90, 1e-9);
    }
  }
});

test('ao sair do aperto, o raio inteiro volta no meio do mesmo movimento', () => {
  /* Duas paredes na mesma reta, com um vão grande entre elas. Ele sai da primeira e encontra a segunda. */
  const w = createWorld({width: 320, height: 320, shapes: [box('a', 0, 100, 60, 160), box('b', 140, 100, 320, 160)]});
  const from = {x: 40, y: 98};
  const whole = moveCircle(w, R7, from, {x: 180, y: 0});
  assert.ok(whole.contacts.some((c) => c.id === 'b' && c.feature === 'corner'));
  for (const c of whole.contacts) if (c.id === 'b') near(Math.hypot(c.at.x - 140, c.at.y - 100), 7, 0.001);
  assert.equal(sweepCircle(w, R7, from, {x: 180, y: 0}).contact.id, 'b');
  /* E a mesma parede, sem o vão, continua não prendendo nas emendas. */
  const flat = createWorld({width: 320, height: 320, shapes: Array.from({length: 20}, (_, i) => box('p' + i, i * 16, 100, i * 16 + 16, 116))});
  const slide = moveCircle(flat, R7, from, {x: 120, y: 0});
  assert.deepEqual([slide.status, slide.contacts.length], ['free', 0]);
  near(slide.x, 160);
  near(slide.y, 98);
});

test('a mesma parede não prende; um degrau de meio pixel nela já é outra parede', () => {
  const go = (top) => moveCircle(createWorld({width: 320, height: 320, shapes: [box('a', 0, 100, 100, 160), box('b', 100, top, 320, 160)]}), R7, {x: 40, y: 98}, {x: 120, y: 0});
  assert.equal(go(100).status, 'free');
  assert.equal(go(101).status, 'free');
  const r = go(99.5);
  assert.equal(r.contacts[0].id, 'b');
  near(Math.hypot(r.contacts[0].at.x - 100, r.contacts[0].at.y - 99.5), 7, 0.001);
  /* Parede fina em cima da borda do mundo: é a mesma parede que a borda. */
  const edge = createWorld({width: 320, height: 160, shapes: [{id: 'fio', segment: P([80, 0], [120, 0])}]});
  assert.equal(moveCircle(edge, R7, {x: 40, y: 2}, {x: 120, y: 0}).status, 'free');
  const push = moveCircle(edge, R7, {x: 200, y: 2}, {x: 0, y: -5});
  assert.equal(push.status, 'blocked');
  near(push.contacts[0].point.y, 0);
});

test('4000 começos apertados: nunca entra mais, e depois de caber nunca volta a apertar', () => {
  const source = patioSource();
  const w = createWorld(source);
  const list = pieces(source);
  const rnd = random(66);
  let tried = 0;
  let freed = 0;
  while (tried < 4000) {
    const body = {radius: [5, 7, 10, 14][tried % 4], mask: [1, 7][tried % 2], level: 0};
    const from = {x: rnd() * 384, y: rnd() * 256};
    const c0 = gapOn(list, from, from, body);
    if (c0 < 0.2 || c0 >= body.radius) continue;
    tried++;
    const a = tried % 3 ? rnd() * 2 * Math.PI : Math.floor(rnd() * 8) * Math.PI / 4;
    const far = 10 ** (rnd() * 2.9 - 0.9);
    const delta = {x: Math.cos(a) * far, y: Math.sin(a) * far};
    const r = moveCircle(w, body, from, delta);
    /* Fiscal: anda pelo caminho devolvido de 0,25 em 0,25 px. */
    const stops = [from, ...r.contacts.map((c) => c.at), {x: r.x, y: r.y}];
    let fitted = false;
    for (let i = 1; i < stops.length; i++) {
      const [p, q] = [stops[i - 1], stops[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 0.25));
      for (let k = 0; k <= n; k++) {
        const at = {x: p.x + (q.x - p.x) * k / n, y: p.y + (q.y - p.y) * k / n};
        const c = gapOn(list, at, at, body);
        assert.ok(c >= c0 - 1e-5, JSON.stringify({body, from, delta, c0, c}));
        /* 1/16 px é o menor trecho entre duas medidas. */
        if (fitted) assert.ok(c >= body.radius - 1 / 16, JSON.stringify({body, from, delta, c}));
        if (c >= body.radius + 0.001) fitted = true;
      }
    }
    assert.ok(Math.hypot(r.moved.x, r.moved.y) <= far + 1e-9);
    if (fitted) freed++;
  }
  assert.ok(freed > 800, String(freed));
});

test('longo e curto param na mesma parede, em 1500 trechos retos sorteados que começam apertados', () => {
  const source = patioSource();
  const w = createWorld(source);
  const list = pieces(source);
  const rnd = random(12);
  let hits = 0;
  for (let tried = 0; tried < 1500;) {
    const body = {radius: [5, 7, 10][tried % 3]};
    const from = {x: rnd() * 384, y: rnd() * 256};
    const c0 = gapOn(list, from, from, body);
    if (c0 < 0.2 || c0 >= body.radius) continue;
    tried++;
    const a = rnd() * 2 * Math.PI;
    const far = rnd() * 120;
    const unit = {x: Math.cos(a), y: Math.sin(a)};
    const whole = sweepCircle(w, body, from, {x: unit.x * far, y: unit.y * far});
    let p = from;
    let gone = 0;
    for (const n = Math.ceil(far); gone < n; gone++) {
      const r = sweepCircle(w, body, p, {x: unit.x * far / n, y: unit.y * far / n});
      p = {x: r.x, y: r.y};
      if (r.status === 'hit') break;
    }
    if (whole.status === 'hit') hits++;
    const d = Math.hypot(p.x - whole.x, p.y - whole.y);
    /* O trecho apertado é medido de 1/16 a 1/4 px; daí a diferença possível, sempre menor que isso. */
    assert.ok(d < 0.05, JSON.stringify({body, from, a, far, d}));
  }
  assert.ok(hits > 500, String(hits));
});

test('a saída do aperto tem limite: ao menos 128 px, e avisa quando para antes do fim', () => {
  const w = createWorld({width: 16000, height: 320, shapes: [box('chao', 0, 100, 16000, 160)]});
  const from = {x: 20, y: 93.01};
  const r = moveCircle(w, R7, from, {x: 9000, y: 0});
  assert.deepEqual([r.status, r.truncated, r.contacts.length], ['slid', true, 0]);
  assert.ok(r.moved.x >= 128 && r.moved.x < 9000);
  near(r.moved.x + r.remaining.x, 9000);
  const s = sweepCircle(w, R7, from, {x: 9000, y: 0});
  assert.equal(s.status, 'limit');
  near(s.x, r.x);
  near(s.t * 9000 + s.remaining.x, 9000);
  /* Saindo de vez, só o começo é medido aos poucos: o resto não conta para o limite. */
  const away = moveCircle(createWorld({width: 16000, height: 320, shapes: [box('a', 0, 0, 20, 320)]}), R7, {x: 22, y: 160}, {x: 9000, y: 0});
  assert.deepEqual([away.status, away.truncated, away.x], ['free', false, 9022]);
  /* Posto exatamente a 7 px (posição arredondada), o raio cabe: não é aperto, e as outras paredes cobram os 7 px. */
  const exact = moveCircle(w, R7, {x: 20, y: 93}, {x: 9000, y: 0});
  assert.deepEqual([exact.status, exact.truncated, exact.x, exact.y, exact.overlap], ['free', false, 9020, 93, 0]);
  const gate = (top) => moveCircle(createWorld({width: 320, height: 320, shapes: [box('a', 0, 100, 320, 160), box('b', 80, 40, 100, top)]}), R7, {x: 40, y: 93}, {x: 90, y: 0});
  assert.equal(gate(86).status, 'free');
  assert.ok(gate(86.01).x < 80);
  /* Cabendo, não há limite nenhum. */
  const free = moveCircle(w, R7, {x: 20, y: 90}, {x: 9000, y: 0});
  assert.deepEqual([free.status, free.truncated], ['free', false]);
});
