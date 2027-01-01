import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, crowd, drain, frameInput, random, ref, scene, walk} from './helpers.js';

const SIZES = [100, 500, 501, 900, 1500];

for (const n of SIZES) {
  test(n + ' moradores: todos entram, todos são atendidos dentro do intervalo da faixa', () => {
    const s = scene();
    crowd(n).forEach((a) => assert.equal(s.upsert(a), 'added'));
    assert.equal(s.stats().actors, n);
    const last = new Map();
    const worst = {companion: 0, visible: 0, near: 0, far: 0, rest: 0};
    const first = {...worst};
    for (let f = 1; f <= 600; f++) {
      const {grants} = drain(s, frameInput({companionId: 'm3'}));
      for (const g of grants) {
        const to = f < 60 ? first : worst;
        to[g.band] = Math.max(to[g.band], f - (last.get(g.actorId) ?? 0));
        last.set(g.actorId, f);
      }
    }
    assert.equal(last.size, n);
    for (const [id, f] of last) assert.ok(f > 600 - 16, id);
    const visible = s.stats().visible;
    const pace = visible <= 96 ? 2 : visible <= 200 ? 3 : 4;
    assert.deepEqual(worst, {companion: 2, visible: pace, near: 6, far: 16, rest: 0});
    /* No começo cada um ainda está entrando no próprio balde: até um intervalo e meio. */
    assert.ok(first.companion <= 2 && first.visible <= 6 && first.near <= 8 && first.far <= 23, JSON.stringify(first));
    assert.equal(s.stats().droppedTicks, 0);
  });

  test(n + ' moradores: a carga se espalha entre os quadros', () => {
    const s = scene();
    crowd(n).forEach((a) => s.upsert(a));
    for (let f = 0; f < 60; f++) drain(s, frameInput());
    const served = [];
    for (let f = 0; f < 480; f++) served.push(drain(s, frameInput()).grants.length);
    const mean = served.reduce((a, b) => a + b) / served.length;
    /* O laço de hoje atende os n de uma vez só. */
    assert.ok(Math.max(...served) < n * 0.55, Math.max(...served) + ' de ' + n);
    if (n >= 500) assert.ok(Math.max(...served) < mean * 1.5, Math.max(...served) + ' para média ' + mean);
  });

  test(n + ' moradores com orçamento curto: ninguém espera mais que o limite provado', () => {
    const s = scene({minPerFrame: 4});
    crowd(n).forEach((a) => s.upsert(a));
    const last = new Map();
    let worst = 0;
    const frames = Math.ceil(n / 4) * 5;
    for (let f = 1; f <= frames; f++) {
      const {grants} = drain(s, frameInput({budget: {ops: 0}}));
      assert.ok(grants.length <= 4);
      for (const g of grants) {
        worst = Math.max(worst, f - (last.get(g.actorId) ?? 0));
        last.set(g.actorId, f);
      }
    }
    assert.equal(last.size, n);
    /* Até a hora dele (um intervalo e meio), a tolerância da faixa e uma volta completa da fila. */
    const limit = 24 + 16 + Math.ceil(n / 4) + 1;
    assert.ok(worst <= limit, worst + ' > ' + limit);
  });
}

test('companheiro é sempre o primeiro, mesmo sem orçamento e longe da vista', () => {
  const s = scene();
  crowd(900).forEach((a) => s.upsert(a));
  s.upsert(actor('comp', 1500, 500));
  let turns = 0;
  for (let f = 0; f < 200; f++) {
    const {grants} = drain(s, frameInput({companionId: 'comp', budget: {ops: 0}}));
    const i = grants.findIndex((g) => g.actorId === 'comp');
    if (i >= 0) {
      assert.equal(i, 0);
      assert.equal(grants[0].band, 'companion');
      turns++;
    }
  }
  assert.equal(turns, 100);
});

test('sob falta de tempo, os visíveis esperam menos que os distantes, sem parar os distantes', () => {
  const s = scene();
  crowd(900).forEach((a) => s.upsert(a));
  const got = {visible: [], far: []};
  const last = new Map();
  for (let f = 1; f < 4000; f++) {
    for (const g of drain(s, frameInput({budget: {ops: 60}})).grants) {
      if (got[g.band] && last.has(g.actorId)) got[g.band].push(f - last.get(g.actorId));
      last.set(g.actorId, f);
    }
  }
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(mean(got.visible) < mean(got.far));
  assert.equal(last.size, 900);
});

test('o orçamento em ms usa só o relógio injetado', () => {
  let t = 0;
  const s = scene({now: () => t, minPerFrame: 1});
  crowd(900).forEach((a) => s.upsert(a));
  for (let f = 0; f < 40; f++) {
    const {grants} = drain(s, frameInput({dt: 0.1, budget: {ms: 5}}), (g) => { t += 1; return {...g.position}; });
    assert.ok(grants.length <= 5);
  }
});

test('a fila não depende da ordem de chegada', () => {
  const list = crowd(501);
  const other = [...list];
  const rnd = random(99);
  for (let i = other.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [other[i], other[j]] = [other[j], other[i]];
  }
  const run = (l) => {
    const s = scene();
    l.forEach((a) => s.upsert(a));
    const out = [];
    for (let f = 0; f < 300; f++) {
      for (const g of drain(s, frameInput({budget: {ops: 200}, companionId: 'm8'}), walk()).grants) {
        /* actorSerial é a etiqueta da entrada: segue a ordem de chegada e não influi em nada. */
        const {actorSerial, ...rest} = g;
        out.push(JSON.stringify(rest));
      }
    }
    return out;
  };
  assert.deepEqual(run(list), run(other));
});

test('entrar na vista adianta a vez; sair dela não perde tempo', () => {
  const s = scene();
  s.upsert(actor('longe', 1400, 300));
  const far = [];
  for (let f = 0; f < 64; f++) drain(s, frameInput()).grants.forEach((g) => far.push(g.ticks));
  assert.deepEqual(new Set(far.slice(2)), new Set([16]));
  const wait = [];
  const there = frameInput({view: {x: 1200, y: 100, w: 320, h: 400}});
  for (let f = 0; f < 12; f++) wait.push(drain(s, there).grants.length);
  /* Até 4 quadros para a primeira vez; depois, um quadro sim, outro não. */
  assert.ok(wait.slice(0, 4).includes(1), String(wait));
  assert.equal(wait.slice(4).reduce((a, b) => a + b), 4);
  const from = s.stats().tick - s.statusOf('longe').owedTicks;
  let got = 0;
  for (let f = 0; f < 40; f++) drain(s, frameInput()).grants.forEach((g) => { got += g.ticks; });
  assert.equal(got + s.statusOf('longe').owedTicks, s.stats().tick - from);
  assert.equal(s.statusOf('longe').band, 'far');
});

test('sem vista informada, todos contam como visíveis', () => {
  const s = scene();
  crowd(50).forEach((a) => s.upsert(a));
  const {grants} = drain(s, frameInput({view: undefined, dt: 0.1}));
  assert.equal(grants.length, 50);
  assert.ok(grants.every((g) => g.band === 'visible'));
});

test('quem entra ou sai no meio não atrapalha a fila', () => {
  const s = scene();
  const rnd = random(5);
  const alive = new Map();
  let id = 0;
  for (let f = 0; f < 1500; f++) {
    for (let k = 0; k < 4; k++) {
      if (rnd() < 0.55 || alive.size < 20) {
        const a = actor('n' + id++, rnd() * 1500, rnd() * 540);
        s.upsert(a);
        alive.set(a.actorId, f);
      } else {
        const gone = [...alive.keys()][Math.floor(rnd() * alive.size)];
        assert.equal(s.remove(ref(gone)), 'removed');
        alive.delete(gone);
      }
    }
    for (const g of drain(s, frameInput({budget: {ops: 120}}), walk()).grants) {
      assert.ok(alive.has(g.actorId));
      alive.set(g.actorId, f);
    }
    assert.equal(s.stats().actors, alive.size);
    assert.ok(s.stats().pending <= alive.size);
  }
  for (const [name, f] of alive) assert.ok(1500 - f < 140, name + ' esperou ' + (1500 - f));
});
