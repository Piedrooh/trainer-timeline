import assert from 'node:assert/strict';
import test from 'node:test';
import {checkSpot, circleJudge, createTelemetry, planBodyChange} from '../index.js';
import {catalog, gameEngine, json, needs, pinned} from './helpers.js';

const D = pinned('geometry');
const LINES = Object.entries(json('evolucoes.json').e).flatMap(([a, l]) => l.map((b) => [a, b]));
const CIRCLE = {use: 'circle', from: 'ranch'};
const yes = () => true;

test('as 496 evoluções do site têm corpo real no destino, e toda troca de corpo muda a versão', () => {
  const c = catalog();
  assert.equal(LINES.length, 496);
  for (const [a, b] of LINES) {
    const [from, to] = [c.resolve(a), c.resolve(b)];
    assert.equal(to.status, 'real', b);
    assert.notEqual(from.bodyVersion, to.bodyVersion);
    assert.equal(planBodyChange(from, to, yes).changed, true);
  }
});

test('mesma colisão: o desenho e a colisão trocam na hora, sem perguntar ao mapa', () => {
  const c = catalog();
  const plan = planBodyChange(c.resolve(129), c.resolve(130), () => assert.fail('não precisava perguntar'));
  assert.deepEqual([plan.changed, plan.visual.name, plan.pending, plan.reason], [true, 'Gyarados', null, null]);
  assert.equal(planBodyChange(c.resolve(129), c.resolve(129)).changed, false);
});

test('corpo maior num canto apertado: muda o desenho, a colisão velha vale até caber, e ele não sai do lugar', needs(D), async () => {
  const G = await D.load('index.js');
  const c = catalog({collision: CIRCLE});
  const [small, big] = [c.resolve(129), c.resolve(95)];
  const world = G.createWorld({width: 304, height: 128, shapes: [{id: 'muro', points: [{x: 0, y: 0}, {x: 100, y: 0}, {x: 100, y: 46}, {x: 0, y: 46}]}]});
  const judge = circleJudge(G, world);
  const foot = {x: 50, y: 64};
  assert.equal(checkSpot(small.collision, foot, judge).ok, true);
  const plan = planBodyChange(small, big, (col) => checkSpot(col, foot, judge).ok);
  assert.deepEqual([plan.changed, plan.visual, plan.collision, plan.pending, plan.reason], [true, big, small.collision, big.collision, 'no-room']);
  assert.ok(!('x' in plan) && !('safe' in plan));
  foot.x = 200;
  const later = planBodyChange(small, big, (col) => checkSpot(col, foot, judge).ok);
  assert.deepEqual([later.collision, later.pending], [big.collision, null]);
});

test('sem resposta clara do mapa, a colisão velha continua', async () => {
  const c = catalog({collision: CIRCLE});
  const [a, b] = [c.resolve(1), c.resolve(3)];
  const loose = [];
  const catcher = (e) => loose.push(e);
  process.on('unhandledRejection', catcher);
  for (const [fits, reason] of [[undefined, 'no-oracle'], [() => undefined, 'no-oracle'], [() => false, 'no-room'], [() => 1, 'no-room'], [() => { throw new Error('x'); }, 'oracle-failed'],
    [() => Promise.resolve(true), 'async-oracle'], [() => Promise.reject(new Error('x')), 'async-oracle']]) {
    const plan = planBodyChange(a, b, fits);
    assert.deepEqual([plan.collision, plan.pending, plan.reason], [a.collision, b.collision, reason]);
  }
  await new Promise((ok) => setTimeout(ok, 20));
  process.off('unhandledRejection', catcher);
  assert.deepEqual(loose, []);
});

test('o save do rancho atravessa a evolução igual: ID, amizade, relações e Dojo, sem nada do perfil dentro', () => {
  const RanchV3 = gameEngine();
  let now = 1e12;
  const engine = RanchV3({}, {now: () => now, random: () => .5, world: {campo: ['centro'], centro: ['campo']}});
  /* Os formatos de ID que o rancho usa, com nomes inventados: fixo, fixo repetido, do [+] e do beta. */
  const mons = ['prova-s', 'prova-alfa', 'x-campo__prova', 'x-AbC123', 'x-' + 'z'.repeat(150)].map((id) => ({id, a: 'campo', nature: 'Hardy'}));
  engine.setRoster(mons);
  mons.forEach((m) => { engine.touch(m); engine.play(m); });
  engine.relate?.(mons[0], mons[1], 5, 0);
  engine.encounter(mons[0], mons[1], 'alegria', 'alegria');
  engine.finishDojo(mons[2], mons[3], 3);
  const before = JSON.stringify(engine.snapshot());
  const telemetry = createTelemetry();
  const c = catalog({telemetry});
  for (const m of mons) {
    for (const [a, b] of LINES.slice(0, 40)) planBodyChange(c.resolve({...m, dex: a}), c.resolve({...m, dex: b}), yes);
  }
  assert.equal(JSON.stringify(engine.snapshot()), before);
  const reopened = RanchV3({}, {now: () => now, random: () => .5, world: {campo: ['centro'], centro: ['campo']}, initial: JSON.parse(before)});
  assert.deepEqual(Object.keys(reopened.snapshot().residents), mons.map((m) => m.id));
  assert.equal(JSON.stringify(reopened.snapshot()), before);
  assert.doesNotMatch(before, /bodyVersion|v1\|/);
  assert.doesNotMatch(JSON.stringify(telemetry.report()), /prova|AbC123|zzz/);
});
