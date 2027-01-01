import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld, intentDelta, moveCircle} from '../index.js';
import {TURNS, grid, open, pieces, problem, turnVector} from './helpers.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);
const P = (...v) => v.map(([x, y]) => ({x, y}));
const R7 = {radius: 7};

/* Anda `n` passos iguais e confere cada um com o fiscal. */
function walk(source, body, from, delta, n, each) {
  const w = createWorld(source);
  const list = pieces(source);
  let p = from;
  for (let i = 0; i < n; i++) {
    const r = moveCircle(w, body, p, delta);
    assert.equal(problem(list, body, p, delta, r), null, 'passo ' + i);
    if (each) each(r, i);
    p = {x: r.x, y: r.y};
  }
  return p;
}

const wallRight = {width: 320, height: 320, cells: grid(Array.from({length: 20}, () => '..........#.........')).cells};

test('paredão: para a 7 px, e a diagonal vira só a parte paralela', () => {
  const end = walk(wallRight, R7, {x: 120, y: 40}, {x: 2, y: 0}, 60);
  near(end.x, 153, 0.001);
  assert.equal(end.y, 40);
  const d = intentDelta(1, 1, 1.8);
  walk(wallRight, R7, end, d, 90, (r) => {
    near(r.moved.x, 0, 1e-6);
    near(r.moved.y, 1.8 * Math.SQRT1_2, 1e-9);
    assert.equal(r.status, 'slid');
  });
});

test('emenda entre peças: desliza por 18 células sem tranco e sem uma normal torta', () => {
  for (const dir of [1, -1]) {
    for (const step of [0.37, 1.8, 15.9, 47]) {
      const from = {x: 160 - 7.5, y: dir > 0 ? 12 : 308};
      const d = intentDelta(1, dir, step);
      walk(wallRight, R7, from, d, Math.floor(280 / (step * Math.SQRT1_2)), (r, i) => {
        near(r.moved.y, d.y, 1e-9);
        for (const c of r.contacts) assert.deepEqual(c.normal, {x: -1, y: 0}, 'passo ' + i);
      });
    }
  }
});

/* Rampa de 45° feita de triângulos, com células cheias por baixo. */
const stairs45 = grid(['..........', '........./', '......../#', '......./##', '....../###', '...../####', '..../#####', '.../######', '../#######', './########']);

test('parede de 45° feita de triângulos: desliza reto, e de frente não escorrega', () => {
  const from = {x: 30, y: 60};
  const east = intentDelta(1, 0, 1.8);
  let last = null;
  walk(stairs45, R7, from, east, 90, (r) => {
    if (r.status === 'slid' && last === 'slid') {
      /* 1,8 px para o lado viram 1,8 × cos 45° na diagonal. */
      near(Math.hypot(r.moved.x, r.moved.y), 1.8 * Math.SQRT1_2, 1e-6);
      near(r.moved.x, -r.moved.y, 1e-9);
      near(r.contacts[0].normal.x, -Math.SQRT1_2, 1e-9);
    }
    last = r.status;
  });
  const head = walk(stairs45, R7, from, intentDelta(1, 1, 1.8), 200);
  const again = walk(stairs45, R7, head, intentDelta(1, 1, 1.8), 50, (r) => assert.equal(r.status, 'blocked'));
  assert.ok(Math.hypot(again.x - head.x, again.y - head.y) < 1e-9);
});

/* Rampa 2:1: peça baixa + peça alta por degrau de duas células. */
const ramp21 = grid(['............', '............', '..........aA', '........aA##', '......aA####', '....aA######', '..aA########', 'aA##########', '############', '############']);

test('rampa 2:1 em comprimentos diferentes: inclinação constante, sem parar nas emendas', () => {
  const k = 2 / Math.sqrt(5);
  for (const step of [0.9, 1.8, 6, 20]) {
    let sliding = 0;
    walk(ramp21, R7, {x: 20, y: 90}, {x: step, y: 0}, Math.floor(120 / step), (r) => {
      if (r.contacts.length && r.contacts[0].at.x === r.x - r.moved.x) {
        sliding += r.moved.x;
        near(Math.hypot(r.moved.x, r.moved.y), step * k, 1e-6);
        near(r.moved.x, -2 * r.moved.y, 1e-9);
      }
    });
    assert.ok(sliding > 45, step + ': ' + sliding);
  }
});

test('canto côncavo formado por peças: 90°, 45° + parede e vértice para dentro seguram sem tremer', () => {
  const pits = [
    [grid(['......', '......', '......', '.....#', '....##', '######']), {x: 30, y: 30}, intentDelta(1, 1, 3)],
    [grid(['......#', '......#', '......#', '...../#', '..../##', '#######']), {x: 40, y: 30}, intentDelta(1, 0.2, 3)],
    [grid(['#....#', '#....#', '#....#', '#\\../#', '######', '######']), {x: 48, y: 20}, {x: 0.5, y: 3}]
  ];
  for (const [source, from, d] of pits) {
    const rest = walk(source, R7, from, d, 80);
    const after = walk(source, R7, rest, d, 60);
    assert.ok(Math.hypot(after.x - rest.x, after.y - rest.y) < 1e-5, JSON.stringify([rest, after]));
    /* E sai na hora para o lado livre, com o passo inteiro. */
    const back = moveCircle(createWorld(source), R7, after, {x: -d.x, y: -d.y});
    assert.equal(back.status, 'free');
  }
});

test('duas paredes no mesmo instante: o canto exato não deixa passar nem empurra', () => {
  const source = {width: 160, height: 160, shapes: [{id: 'a', points: P([100, 0], [160, 0], [160, 160], [100, 160])}, {id: 'b', points: P([0, 100], [100, 100], [100, 160], [0, 160])}]};
  const w = createWorld(source);
  const r = moveCircle(w, R7, {x: 50, y: 50}, {x: 80, y: 80});
  near(r.x, 93, 0.001);
  near(r.y, 93, 0.001);
  assert.equal(r.contacts.length, 2);
  assert.deepEqual(new Set(r.contacts.map((c) => c.id)), new Set(['a', 'b']));
  near(r.remaining.x, 37, 0.001);
  assert.equal(moveCircle(w, R7, r, {x: 5, y: 5}).status, 'blocked');
});

test('canto aberto de 135°: empurrando para dentro fica parado; de lado, segue pela parede da frente', () => {
  /* Chão reto que vira rampa de 45°. Os nomes trocados provam que o id não decide nada aqui. */
  for (const [a, b] of [['a', 'b'], ['b', 'a']]) {
    const source = {width: 320, height: 320, shapes: [{id: a, points: P([0, 200], [160, 200], [160, 320], [0, 320])}, {id: b, points: P([160, 200], [280, 80], [280, 320], [160, 320])}]};
    const push = (deg, size) => ({x: Math.cos(deg * Math.PI / 180) * size, y: Math.sin(deg * Math.PI / 180) * size});
    const nook = walk(source, R7, {x: 100, y: 150}, push(60, 2), 120);
    near(nook.x, 160 - 7 * Math.tan(Math.PI / 8), 0.001);
    near(nook.y, 193, 0.001);
    for (const deg of [46, 60, 67.5, 80, 89]) assert.ok(Math.hypot(...Object.values(moveCircle(createWorld(source), R7, nook, push(deg, 2)).moved)) < 1e-5, String(deg));
    for (const deg of [0, 20, 40]) {
      const r = moveCircle(createWorld(source), R7, nook, push(deg, 2));
      near(Math.hypot(r.moved.x, r.moved.y), 2 * Math.cos((deg + 45) * Math.PI / 180), 1e-5);
      near(r.moved.x, -r.moved.y, 1e-5);
    }
  }
});

test('canto agudo de paredes finas: entra até onde cabe, para, e volta', () => {
  const source = {width: 320, height: 320, shapes: [{id: 'a', segment: P([40, 100], [280, 160])}, {id: 'b', segment: P([40, 220], [280, 160])}]};
  const end = walk(source, R7, {x: 60, y: 160}, {x: 6, y: 0.4}, 80);
  /* Ponta com meia abertura a: o centro para a r / sen a dela. */
  near(end.x, 280 - 7 / Math.sin(Math.atan2(60, 240)), 0.01);
  near(end.y, 160, 0.01);
  walk(source, R7, end, {x: -6, y: 0}, 10, (r) => assert.equal(r.status, 'free'));
});

test('rampa que termina em parede: não sobe a parede empurrando de frente', () => {
  const source = {width: 160, height: 160, shapes: [{id: 'rampa', points: P([40, 120], [100, 60], [100, 120])}, {id: 'muro', points: P([100, 0], [160, 0], [160, 160], [100, 160])}]};
  const end = walk(source, R7, {x: 20, y: 90}, {x: 2, y: 0}, 120);
  const after = walk(source, R7, end, {x: 2, y: 0}, 60);
  assert.ok(Math.hypot(after.x - end.x, after.y - end.y) < 1e-6);
  near(end.x, 93, 0.001);
  near(end.y, 160 - 93 - 7 * Math.SQRT2, 0.001);
});

test('corredor de uma célula: o raio 7 passa reto e na diagonal; o raio 8 não cabe', () => {
  const rows = ['............', '............', '#####.######', '#####.######', '#####.######', '............', '............'];
  for (const x of [87, 88, 89]) assert.ok(walk(grid(rows), R7, {x, y: 16}, {x: 0, y: 1.8}, 45).y > 88, String(x));
  walk(grid(rows), R7, {x: 88, y: 40}, intentDelta(1, 1, 1.8), 20, (r) => assert.ok(r.moved.y > 1.2));
  assert.ok(walk(grid(rows), {radius: 8}, {x: 88, y: 12}, {x: 0, y: 1.8}, 60).y < 33);
  /* Curva de 90° em corredor de uma célula. */
  const bend = grid(['#######', '#....##', '####.##', '####.##', '####.##', '#######']);
  const corner = walk(bend, R7, {x: 24, y: 24}, intentDelta(1, 0, 1.8), 40);
  near(corner.x, 73, 0.001);
  assert.ok(walk(bend, R7, corner, intentDelta(0, 1, 1.8), 40).y > 72);
});

test('não passa entre duas peças que só se tocam pela ponta', () => {
  const source = grid(['......', '......', '..##..', '##....', '......', '......']);
  let p = {x: 48, y: 20};
  for (const [x, y] of [[-1, 1], [-1, 0], [0, 1], [-1, 1], [1, 1], [0, 1], [-1, 1]]) p = walk(source, R7, p, intentDelta(x, y, 1.8), 40);
  assert.ok(p.y < 48 && p.x < 32);
});

test('afastar-se da parede nunca é contato, em qualquer ângulo para fora', () => {
  const w = createWorld(wallRight);
  const p = moveCircle(w, R7, {x: 120, y: 160}, {x: 80, y: 0});
  for (let deg = 90; deg <= 270; deg++) {
    const a = deg * Math.PI / 180;
    const r = moveCircle(w, R7, p, {x: Math.cos(a) * 3, y: Math.sin(a) * 3});
    assert.equal(r.status, 'free', String(deg));
    near(Math.hypot(r.moved.x, r.moved.y), 3, 1e-9);
  }
});

test('girar ou espelhar o mundo gira ou espelha o resultado, nas oito posições', () => {
  const base = [{id: 'a', points: P([100, 100], [160, 70], [160, 100])}, {id: 'b', points: P([160, 70], [200, 70], [200, 130], [160, 130])},
    {id: 'c', points: P([60, 180], [100, 140], [140, 180])}, {id: 'd', segment: P([40, 60], [90, 30])}];
  for (let k = 0; k < 64; k++) {
    const a = k * Math.PI / 32;
    for (const far of [3, 40, 230]) {
      const d = {x: Math.cos(a) * far, y: Math.sin(a) * far};
      const from = {x: 120, y: 118};
      const r = moveCircle(open(16, 16, base), R7, from, d);
      for (let i = 1; i < 8; i++) {
        const t = (p) => TURNS[i](256, p);
        const w = open(16, 16, base.map((s) => s.points ? {id: s.id, points: s.points.map(t)} : {id: s.id, segment: s.segment.map(t)}));
        const q = moveCircle(w, R7, t(from), turnVector(i, d));
        const want = t(r);
        assert.ok(Math.hypot(q.x - want.x, q.y - want.y) < 1e-6 && q.status === r.status, [k, far, i].join());
      }
    }
  }
});

test('parede em ângulo qualquer: a posição fica a 7 px e o passo é o cosseno do ângulo', () => {
  for (let deg = 5; deg <= 85; deg += 5) {
    const a = deg * Math.PI / 180;
    const t = {x: Math.cos(a), y: Math.sin(a)};
    const source = {width: 640, height: 640, shapes: [{id: 'linha', segment: P([320 - t.x * 300, 320 - t.y * 300], [320 + t.x * 300, 320 + t.y * 300])}]};
    /* Começa encostado, do lado de cima, e empurra para baixo. */
    const w = createWorld(source);
    let p = moveCircle(w, R7, {x: 320 + t.y * 60, y: 320 - t.x * 60}, {x: -t.y * 80, y: t.x * 80});
    near((p.x - 320) * t.y - (p.y - 320) * t.x, 7, 0.001);
    for (let i = 0; i < 20; i++) {
      const r = moveCircle(w, R7, p, {x: 0, y: 2});
      near(Math.hypot(r.moved.x, r.moved.y), 2 * Math.sin(a), 1e-9);
      p = r;
    }
  }
});

test('intentDelta normaliza só a intenção', () => {
  for (const [x, y] of [[1, 0], [1, 1], [-3, 4], [1e300, 1e300], [1e-300, -1e-300]]) {
    const d = intentDelta(x, y, 1.5);
    near(Math.hypot(d.x, d.y), 1.5, 1e-12);
  }
  for (const v of [[0, 0, 1], [NaN, 1, 1], [1, 1, NaN], [1, 1, 0], [1, 1, -2], [Infinity, 0, 1], ['1', 0, 1]]) assert.deepEqual(intentDelta(...v), {x: 0, y: 0});
});
