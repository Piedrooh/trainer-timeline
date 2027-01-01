import test from 'node:test';
import assert from 'node:assert/strict';
import {Grid} from '../src/grid.js';
import {SCOPE, actor, crowd, drain, frameInput, random, ref, scene} from './helpers.js';

const ALL = {view: null, dt: 0.1};

/* Um quadro em que todos ficam parados; devolve o que cada um viu em volta e no caminho. */
function look(s, to) {
  const out = {};
  drain(s, frameInput(ALL), (g) => {
    out[g.actorId] = {list: s.around(g, to), ahead: s.ahead(g, to)};
    return {...g.position};
  });
  return out;
}

/* A conta certa, feita olhando todo mundo, sem índice nenhum. */
function byHand(list, g, reach, space, slop) {
  const me = list.get(g.actorId);
  const dx = g.target ? g.target.x - me.x : 0;
  const dy = g.target ? g.target.y - me.y : 0;
  const d = Math.hypot(dx, dy);
  const len = Math.min(d, reach);
  const ux = d > 0 ? dx / d : 0;
  const uy = d > 0 ? dy / d : 0;
  const out = [];
  for (const [id, q] of list) {
    if (id === g.actorId) continue;
    const t = Math.min(len, Math.max(0, (q.x - me.x) * ux + (q.y - me.y) * uy));
    const away = Math.hypot(q.x - me.x - ux * t, q.y - me.y - uy * t);
    if (away < (me.r + q.r) * space + slop) out.push(id);
  }
  return out.sort();
}

for (const n of [100, 500, 501, 900, 1500]) {
  test(n + ' moradores andando: os vizinhos batem com a conta feita sem índice', () => {
    const s = scene({}, {width: 704, height: 416});
    const list = crowd(n, 11, {width: 704, height: 416});
    /* Um em cada cinco está parado: sem trecho, só o entorno. */
    list.forEach((a, i) => { if (i % 5 === 0) a.target = null; });
    const truth = new Map(list.map((a) => [a.actorId, {x: a.position.x, y: a.position.y, r: a.radius}]));
    list.forEach((a) => s.upsert(a));
    const rnd = random(3);
    let checked = 0;
    const frames = n < 900 ? 12 : 4;
    for (let f = 0; f < frames; f++) {
      drain(s, frameInput(ALL), (g) => {
        const list = s.around(g);
        assert.deepEqual(list.map((q) => q.actorId).sort(), byHand(truth, g, 24 * g.dt, 1.15, 2));
        /* A pergunta curta e a lista completa precisam concordar. */
        const a = s.ahead(g);
        assert.equal(a.blockedBy, list.length && list[0].hit !== null ? list[0].actorId : null);
        assert.equal(a.status, a.blockedBy === null ? 'moving' : 'blocked');
        if (a.blockedBy) assert.equal(a.hit, list[0].hit);
        for (const q of list) {
          const t = truth.get(q.actorId);
          assert.ok(q.x === t.x && q.y === t.y && q.radius === t.r);
        }
        checked++;
        const to = {x: g.position.x + (rnd() - 0.5) * 90, y: g.position.y + (rnd() - 0.5) * 90};
        Object.assign(truth.get(g.actorId), to);
        return to;
      });
    }
    assert.ok(checked >= n * 0.8 * frames);
  });
}

test('atravessar células não deixa rastro nem perde ninguém', () => {
  const s = scene();
  s.upsert(actor('olha', 300, 300, {target: null, radius: 10}));
  s.upsert(actor('anda', 20, 300, {radius: 22}));
  for (let x = 20; x < 700; x += 7) {
    assert.equal(s.touch(ref('anda'), x, 300), x === 20 ? 'same' : 'updated');
    const near = Math.abs(x - 300) < 32;
    assert.equal(s.densityAt(300, 300, 10), near ? 2 : 1, String(x));
    assert.equal(s.densityAt(x, 300, 1), Math.abs(x - 300) < 11 ? 2 : 1);
  }
});

test('corpo grande é achado de longe, mesmo com o centro duas células adiante', () => {
  const s = scene();
  s.upsert(actor('grande', 500, 300, {target: null, radius: 150}));
  s.upsert(actor('pequeno', 345, 300, {radius: 5, target: {x: 600, y: 300}}));
  assert.equal(look(s).pequeno.list[0].actorId, 'grande');
});

test('fora do habitat continua achável e volta inteiro', () => {
  const s = scene();
  s.upsert(actor('a', -500, 9000));
  assert.equal(s.densityAt(-500, 9000, 1), 1);
  assert.equal(s.densityAt(10, 550, 1), 0);
  s.touch(ref('a'), 1e6, -1e6);
  assert.equal(s.densityAt(1e6, -1e6, 1), 1);
  s.touch(ref('a'), 50, 50);
  assert.equal(s.densityAt(50, 50, 1), 1);
  assert.equal(s.remove(ref('a')), 'removed');
  assert.equal(s.densityAt(50, 50, 500), 0);
});

test('a distância do contato é a conta exata, e colado indo embora não bloqueia', () => {
  const s = scene({space: 1, slop: 64});
  s.upsert(actor('a', 100, 300, {radius: 10, speed: 130, target: {x: 400, y: 300}}));
  s.upsert(actor('parede', 128, 300, {radius: 10, target: null}));
  s.upsert(actor('atras', 85, 300, {radius: 10, target: null}));
  s.upsert(actor('lado', 110, 321, {radius: 10, target: null}));
  const {list, ahead} = look(s).a;
  const hit = Object.fromEntries(list.map((q) => [q.actorId, q.hit]));
  assert.ok(Math.abs(hit.parede - 8) < 1e-9);
  assert.equal(hit.atras, null);
  assert.equal(hit.lado, null);
  assert.equal(list.length, 3);
  assert.equal(list[0].actorId, 'parede');
  assert.equal(ahead.blockedBy, 'parede');
  assert.ok(Math.abs(ahead.hit - 8) < 1e-9);
  /* Um ponto escolhido pelo módulo de passo vale no lugar do alvo. */
  assert.equal(look(s, {x: 107, y: 300}).a.ahead.status, 'moving');
  assert.equal(look(s, {x: 109, y: 300}).a.ahead.status, 'blocked');
  assert.equal(look(s, {x: 100, y: 200}).a.ahead.status, 'moving');
});

test('bloqueado diz por quem, e a resposta muda no quadro em que o obstáculo sai', () => {
  const s = scene();
  s.upsert(actor('a', 100, 300, {radius: 10, target: {x: 400, y: 300}}));
  s.upsert(actor('porta', 123.2, 300, {radius: 10, movementMode: 'external', target: null}));
  assert.equal(look(s).a.ahead.blockedBy, 'porta');
  s.touch(ref('porta'), 200, 300);
  assert.deepEqual(look(s).a.ahead, {status: 'moving', blockedBy: null, hit: null});
});

test('vizinho que andou neste mesmo quadro já aparece na posição nova', () => {
  const s = scene();
  s.upsert(actor('a', 100, 300, {radius: 10}));
  s.upsert(actor('b', 120, 300, {radius: 10}));
  const seen = {};
  drain(s, frameInput(ALL), (g) => {
    seen[g.actorId] = s.around(g)[0].x;
    return {x: g.position.x + 1, y: g.position.y};
  });
  /* O segundo a andar viu o primeiro já deslocado. */
  assert.ok((seen.a === 120 && seen.b === 101) || (seen.a === 121 && seen.b === 100));
});

test('positionOf: quem o anfitrião move é relido a cada quadro, sem avisar', () => {
  const at = new Map([['treinador', {x: 900, y: 300}]]);
  const s = scene({positionOf: (id) => at.get(id)});
  s.upsert(actor('treinador', 900, 300, {movementMode: 'external', target: null, radius: 10}));
  s.upsert(actor('a', 100, 300, {radius: 10}));
  assert.equal(look(s).a.list.length, 0);
  at.set('treinador', {x: 123, y: 300});
  assert.equal(look(s).a.ahead.blockedBy, 'treinador');
  at.set('treinador', {x: NaN, y: 300});
  assert.equal(look(s).a.ahead.blockedBy, 'treinador');
});

test('lugar cheio não recusa ninguém', () => {
  const s = scene();
  for (let i = 0; i < 2000; i++) assert.equal(s.upsert(actor('m' + i, 300, 300)), 'added');
  assert.equal(s.densityAt(300, 300, 1), 2000);
  const seen = new Set();
  for (let f = 0; f < 5; f++) drain(s, frameInput(ALL)).grants.forEach((g) => seen.add(g.actorId));
  assert.equal(seen.size, 2000);
});

test('a memória do índice volta ao sair do habitat e não cresce andando', () => {
  const s = scene();
  crowd(900).forEach((a) => s.upsert(a));
  const cells = s.stats().cells;
  for (let f = 0; f < 300; f++) drain(s, frameInput(), (g) => ({x: g.position.x + 9, y: g.position.y - 4}));
  assert.equal(s.stats().cells, cells);
  s.enter({scope: SCOPE, sceneSerial: 2, width: 704, height: 416});
  assert.deepEqual([s.stats().actors, s.stats().pending, s.stats().cells], [0, 0, 77]);
});

test('pergunta sobre concessão vencida responde stale e lista vazia', () => {
  const s = scene();
  s.upsert(actor('a', 100, 300));
  s.upsert(actor('b', 110, 300));
  s.beginFrame(frameInput(ALL));
  const g = s.next();
  assert.equal(s.around(g).length, 1);
  s.touch(ref(g.actorId), 500, 300);
  assert.equal(s.ahead(g).status, 'stale');
  assert.deepEqual(s.around(g), []);
  assert.equal(s.ahead(null).status, 'stale');
});

test('depois de muito andar, cada corpo está exatamente nas células que toca, uma vez em cada', () => {
  const g = new Grid(704, 416, 64);
  const rnd = random(21);
  const bodies = Array.from({length: 120}, () => ({x: rnd() * 704, y: rnd() * 416, r: 3 + rnd() * 50, seen: 0}));
  bodies.forEach((b) => g.add(b));
  const check = (list) => {
    for (let j = 0; j < g.rows; j++) {
      for (let i = 0; i < g.cols; i++) {
        const want = list.filter((b) => i >= g.col(b.x - b.r) && i <= g.col(b.x + b.r) && j >= g.row(b.y - b.r) && j <= g.row(b.y + b.r));
        const got = g.cells[j * g.cols + i] ?? [];
        assert.equal(got.length, want.length);
        assert.ok(want.every((b) => got.includes(b)));
      }
    }
  };
  check(bodies);
  for (let k = 0; k < 3000; k++) {
    const b = bodies[Math.floor(rnd() * 120)];
    const far = rnd() < 0.1 ? 900 : 60;
    g.move(b, b.x + (rnd() - 0.5) * far, b.y + (rnd() - 0.5) * far);
    if (k % 100 === 0) check(bodies);
  }
  while (bodies.length) g.remove(bodies.pop());
  assert.ok(g.cells.every((c) => !c || c.length === 0));
});
