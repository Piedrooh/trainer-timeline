/* Passagens, quinas, diagonais e bordas, no campo de verdade (cópia da FIELD-B com a proposta). */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DIR, STEP, actor, box, bridgeOf, campo, casa, encosta, field, gap, plain, round, run, walls} from './helpers.js';

const SKIN = 1 / 4096;
const legacy = {kind: 'footprint'};
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

/* Corredor reto de largura w entre dois blocos, com a entrada larga dos dois lados. */
const corridor = (w, flat) => plain(12, 12, {objects: flat ? [box('a', 64, 0, 64, 90), box('b', 64, 90 + w, 64, 102 - w)] : [box('a', 0, 64, 90, 64), box('b', 90 + w, 64, 102 - w, 64)]});

test('corredor: o círculo passa a partir do dobro do raio, e a base antiga a partir de 10 px em pé e 6 px deitada', () => {
  for (const flat of [false, true]) {
    for (let w = 4; w <= 22; w++) {
      const map = corridor(w, flat);
      for (const [profile, least] of [[legacy, flat ? 6 : 10], [round(3), 7], [round(5), 11], [round(7), 15], [round(7.5), 16], [round(10), 21]]) {
        /* A base antiga não é centrada no pé: 4 px para cima e 2 para baixo. */
        const mid = 90 + w / 2 + (flat && profile === legacy ? 1 : 0);
        const f = field(profile, {maps: [map], ...(flat ? {x: 30, y: mid} : {x: mid, y: 30})});
        run(f, 130, flat ? DIR.E : DIR.S);
        const end = actor(f)[flat ? 'x' : 'y'];
        assert.equal(end > 140, w >= least, `largura ${w} deitado ${flat} perfil ${JSON.stringify(profile)}: ${end}`);
      }
    }
  }
});

test('o vão de 14 px da casa: a base antiga, r3 e r5 passam; r7 só cabe no pixel exato do meio', () => {
  const go = (profile, x) => {
    const f = field(profile, {mapId: 'casa-prova', x, y: 40});
    run(f, 90, DIR.S);
    return actor(f).y;
  };
  const list = walls(casa());
  for (const x of [135, 136, 136.75, 137]) {
    for (const p of [legacy, round(3), round(5)]) assert.ok(go(p, x) > 80, x + ' ' + JSON.stringify(p));
    const y = go(round(7), x);
    /* O vão tem duas vezes o raio, sem sobra: no meio exato a distância é 7 dos dois lados, e 7 cabe. */
    if (x === 137) assert.ok(y > 80);
    else assert.ok(y < 52 && gap(list, x, 52) < 7, x + ': r7 entrou até ' + y);
    assert.ok(go(round(7.25), Math.min(x, 136.75)) < 52);
  }
});

test('parado contra a parede: 5, 2 e 4 px na base antiga, e o raio em qualquer lado no círculo', () => {
  const map = plain(11, 11, {objects: [box('bloco', 80, 80, 16, 16)]});
  const sides = [[DIR.E, {x: 40, y: 88}, (p) => 80 - p.x, 5], [DIR.W, {x: 136, y: 88}, (p) => p.x - 96, 5], [DIR.S, {x: 88, y: 40}, (p) => 80 - p.y, 2], [DIR.N, {x: 88, y: 136}, (p) => p.y - 96, 4]];
  for (const [d, from, far, want] of sides) {
    const old = field(legacy, {maps: [map], ...from});
    run(old, 60, d);
    assert.equal(far(actor(old)), want);
    for (const r of [3, 5, 7, 12]) {
      const f = field(round(r), {maps: [map], ...from});
      run(f, 60, d);
      near(far(actor(f)), r + SKIN, 1e-6);
      assert.equal(actor(f).animation, 'push');
    }
  }
});

test('borda do mapa: nunca sai, em nenhum dos quatro lados e cantos', () => {
  for (const r of [3, 7, 14]) for (const d of ['N', 'S', 'E', 'W', 'NE', 'SW', 'NW', 'SE']) {
    const f = field(round(r), {maps: [plain(8, 8)], x: 64, y: 64});
    run(f, 120, DIR[d]);
    const {x, y} = actor(f);
    if (DIR[d].dx) near(DIR[d].dx > 0 ? 128 - x : x, r + SKIN, 1e-6);
    if (DIR[d].dy) near(DIR[d].dy > 0 ? 128 - y : y, r + SKIN, 1e-6);
  }
});

test('quina externa: o círculo contorna e segue; a base antiga prende no mesmo pedido', () => {
  const map = plain(12, 12, {objects: [box('bloco', 80, 80, 32, 32)]});
  /* O pé 4 px para fora da linha do bloco. */
  const from = {x: 76, y: 40};
  const old = field(legacy, {maps: [map], ...from});
  run(old, 90, DIR.S);
  assert.equal(actor(old).y, 78);
  const f = field(round(7), {maps: [map], ...from});
  const list = walls(map);
  run(f, 90, DIR.S, (v) => assert.ok(gap(list, v.actor.x, v.actor.y) >= 7));
  assert.ok(actor(f).y > 100, 'parou em ' + actor(f).y);
  near(actor(f).x, 73, 0.02);
});

test('canto interno: empurrar em diagonal não treme', () => {
  const map = plain(8, 8, {collision: {rows: ['........', '........', '........', '........', '....####', '........', '........', '........'].map((r, y) => (y < 4 ? '.....###' : y === 4 ? '########' : r))}});
  for (const r of [3, 5, 7]) {
    const f = field(round(r), {maps: [map], x: 40, y: 30});
    run(f, 60, DIR.SE);
    const stop = actor(f);
    near(stop.x, 80 - r, 1e-2);
    near(stop.y, 64 - r, 1e-2);
    run(f, 60, DIR.SE, (v) => {
      near(v.actor.x, stop.x, 1e-6);
      near(v.actor.y, stop.y, 1e-6);
    });
  }
});

test('diagonal: 1/√2 por eixo, e encostado na parede sobra só a parte paralela', () => {
  const b = bridgeOf([plain(20, 20)]);
  const r = b.move({mapId: 'liso', profile: round(7), from: {x: 100, y: 100}, intent: {dx: 1, dy: 1}, distance: 10});
  near(r.moved.x, 10 * Math.SQRT1_2, 1e-9);
  const w = b.move({mapId: 'liso', profile: round(7), from: {x: 100, y: 7.5}, intent: {dx: 1, dy: -1}, distance: 10});
  near(w.moved.x, 10 * Math.SQRT1_2, 1e-6);
  assert.equal(w.status, 'slid');
});

test('encosta em 45° feita de peças: o círculo desliza sem parar; a base antiga para no degrau', () => {
  const {map, refine} = encosta();
  const list = walls(map, refine);
  const go = (profile) => {
    const f = field(profile, {maps: [map], refine: {[map.id]: refine}, x: 24, y: 40});
    const seen = [];
    run(f, 200, DIR.S, (v) => seen.push({...v.actor}));
    return seen;
  };
  const old = go(legacy).at(-1);
  assert.ok(old.y < 100, 'base antiga em ' + old.y);
  for (const r of [3, 5, 7]) {
    const seen = go(round(r));
    for (const p of seen) assert.ok(gap(list, p.x, p.y) >= r);
    const sliding = seen.filter((p, i) => i && p.y > 90 && p.y < 150 && p.x > 30);
    assert.ok(sliding.length > 20);
    /* A 45° sobra metade do pedido em cada eixo: 80 px/s × 1/60 s ÷ 2. */
    for (let i = 1; i < sliding.length; i++) {
      near(sliding[i].x - sliding[i - 1].x, 80 / 60 / 2, 1e-3);
      near(sliding[i].y - sliding[i - 1].y, 80 / 60 / 2, 1e-3);
    }
  }
});

test('obstáculo móvel: barra, some e volta a abrir; em cima de alguém é recusado', () => {
  const f = field(round(7), {maps: [plain(12, 6)], x: 40, y: 48});
  assert.equal(f.setBlocker('npc', {x: 44, y: 44, w: 10, h: 10}).reason, 'covers-actor');
  assert.equal(f.setBlocker('npc', {x: 100, y: 0, w: 12, h: 96}).ok, true);
  run(f, 90, DIR.E);
  near(actor(f).x, 93 - SKIN, 1e-6);
  /* Fino e longe demais para a FIELD-D receber como está. */
  assert.equal(f.setBlocker('npc', {x: 104, y: -900000, w: 0.001, h: 950000}).ok, true);
  run(f, 90, DIR.E);
  near(actor(f).x, 97, 0.05);
  assert.equal(f.setBlocker('npc', null).ok, true);
  run(f, 60, DIR.E);
  assert.ok(actor(f).x > 140);
});

test('quadros de 30 a 144 por segundo acabam no mesmo lugar', () => {
  const ends = [30, 60, 90, 144].map((fps) => {
    const f = field(round(7), {maps: [campo(), casa()], x: 184, y: 136});
    for (let i = 0; i < fps * 2; i++) f.tick(1 / fps, DIR.NE);
    for (let i = 0; i < fps; i++) f.tick(1 / fps, DIR.S);
    return actor(f);
  });
  for (const e of ends) {
    near(e.x, ends[1].x, STEP * 80 + 1e-6);
    near(e.y, ends[1].y, STEP * 80 + 1e-6);
  }
});

test('obstáculo do lado de fora do mapa não aperta quem está na borda', () => {
  const f = field(round(7), {maps: [plain(8, 8)], x: 40, y: 64});
  assert.equal(f.setBlocker('longe', {x: -60, y: 0, w: 20, h: 128}).ok, true);
  run(f, 60, DIR.W);
  near(actor(f).x, 7 + SKIN, 1e-9);
});
