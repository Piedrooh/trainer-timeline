import test from 'node:test';
import assert from 'node:assert/strict';
import {DIR, WATER, campo, field, on, plain, pos, problemAt, random, run} from './helpers.js';

const pal = (f) => f.snapshotView().actors[0];
const gap = (s) => Math.hypot(s.actor.x - s.actors[0].x, s.actor.y - s.actors[0].y);

/* O companheiro anda no máximo 1,25 × a velocidade: um transporte apareceria aqui. */
function watch(f, map, abilities) {
  let last = pal(f);
  return (s) => {
    const p = s.actors[0];
    assert.ok(Math.hypot(p.x - last.x, p.y - last.y) <= 80 / 60 * 1.25 + 1e-6, 'companheiro pulou');
    if (map) assert.equal(problemAt(map, p, abilities), null);
    last = p;
  };
}

test('acompanha atrás, para perto, e não anda enquanto o treinador está parado', () => {
  const f = on(plain(40, 10), 40, 80, {companion: {}});
  run(f, 200, DIR.E, watch(f));
  const s = f.snapshotView();
  assert.ok(gap(s) > 15 && gap(s) < 30, 'distância ' + gap(s));
  assert.equal(s.actors[0].animation, 'walk');
  assert.equal(s.actors[0].direction, 2);
  run(f, 60);
  const rest = pal(f);
  assert.equal(rest.animation, 'idle');
  run(f, 120);
  assert.deepEqual(pal(f), rest);
});

test('contorna a casa, a árvore e sobe a escada pela trilha, sem atravessar nada', () => {
  const m = campo();
  const f = field({x: 20, y: 20});
  const check = watch(f, m);
  const levels = new Set();
  for (const to of [{x: 64, y: 80}, {x: 140, y: 103}, {x: 180, y: 103}, {x: 240, y: 40}, {x: 360, y: 20}, {x: 20, y: 230}]) {
    f.moveTo(to);
    run(f, 900, DIR[0], (s) => {
      check(s);
      levels.add(s.actors[0].level);
    });
    assert.ok(gap(f.snapshotView()) < 30);
  }
  assert.deepEqual([...levels].sort(), [0, 1]);
});

test('o treinador passa por ele sem ficar preso, e ele não repete a volta inteira', () => {
  const f = on(plain(60, 10), 40, 80, {companion: {}});
  run(f, 200, DIR.E);
  const x = pos(f).x;
  const was = pal(f).x;
  run(f, 90, DIR.W, (s) => assert.ok(s.actors[0].x < was + 12, 'foi até o fim da volta'));
  assert.ok(Math.abs(x - 120 - pos(f).x) < 1e-6);
  run(f, 60);
  assert.ok(gap(f.snapshotView()) < 30);
});

test('trilha fechada: acha outro caminho a pé', () => {
  const m = plain(20, 20);
  const f = on(m, 40, 160, {companion: {}});
  run(f, 90, DIR.E);
  const c = pal(f);
  assert.equal(f.setBlocker('npc', {x: c.x + 6, y: 100, w: 6, h: 120}).ok, true);
  run(f, 100, DIR.E, watch(f));
  run(f, 400, DIR[0], watch(f));
  assert.ok(gap(f.snapshotView()) < 30);
});

test('sem nenhum caminho ele espera; quando abre, volta andando; o treinador nunca para por causa dele', () => {
  const m = plain(30, 5);
  m.collision.rows = ['#'.repeat(30), '#'.repeat(30), '.'.repeat(30), '#'.repeat(30), '#'.repeat(30)];
  const f = on(m, 24, 40, {companion: {}});
  run(f, 60, DIR.E);
  const check = watch(f);
  const c = pal(f);
  f.setBlocker('npc', {x: c.x + 6, y: 32, w: 4, h: 16});
  const x = pos(f).x;
  run(f, 120, DIR.E, check);
  assert.ok(Math.abs(pos(f).x - x - 160) < 1e-6);
  assert.equal(pal(f).waiting, true);
  const held = pal(f);
  run(f, 300, DIR[0], check);
  assert.equal(pal(f).x, held.x);
  f.setBlocker('npc', null);
  run(f, 400, DIR[0], check);
  assert.equal(pal(f).waiting, false);
  assert.ok(gap(f.snapshotView()) < 30);
});

test('reunir o companheiro só acontece quando o host pede, e fica registrado', () => {
  const f = on(plain(30, 10), 40, 80, {companion: {}});
  const events = run(f, 100, DIR.E);
  assert.equal(events.some((e) => e.type === 'companion-regrouped'), false);
  f.regroupCompanion();
  assert.equal(gap(f.snapshotView()), 0);
  assert.equal(pal(f).together, true);
  assert.ok(run(f, 1).some((e) => e.type === 'companion-regrouped'));
  assert.equal(on(plain(5, 5), 40, 40).regroupCompanion().ok, false);
});

test('atravessa a porta junto e só se separa andando', () => {
  const f = field({x: 56, y: 100});
  run(f, 60, DIR.N);
  const s = f.snapshotView();
  assert.equal(s.mapId, 'casa-prova');
  assert.equal(s.actors[0].level, 0);
  run(f, 60, DIR.N, watch(f));
  assert.equal(pal(f).together, false);
  run(f, 90, DIR.S);
  assert.equal(f.snapshotView().mapId, 'campo-prova');
  assert.equal(problemAt(campo(), pal(f)), null);
});

test('habilidade perdida com ele ainda na água: ele sai nadando, sem transporte', () => {
  const m = campo();
  const f = field({x: 320, y: 208, abilities: [WATER]});
  f.moveTo({x: 240, y: 208});
  const check = watch(f, m, [WATER]);
  run(f, 30, DIR[0], check);
  while (problemAt(m, pos(f))) run(f, 1, DIR[0], check);
  assert.ok(problemAt(m, pal(f)));
  f.setAbilities([]);
  run(f, 10, DIR[0], check);
  assert.deepEqual(f.status().returnPermit, []);
  assert.deepEqual(f.status().companionPermit, [WATER]);
  run(f, 300, DIR[0], check);
  assert.equal(problemAt(m, pal(f)), null);
  assert.deepEqual(f.status().companionPermit, []);
  assert.ok(gap(f.snapshotView()) < 30);
});

test('companheiro com base maior que a do treinador é recusado', () => {
  assert.throws(() => on(plain(5, 5), 40, 40, {companion: {footprint: {left: 7, right: 7, up: 4, down: 2}}}), (e) => e.code === 'bad-footprint');
  const f = on(plain(30, 10), 40, 80, {companion: {footprint: {left: 3, right: 3, up: 2, down: 1}}});
  run(f, 120, DIR.E);
  assert.ok(gap(f.snapshotView()) < 30);
});

test('o rosto dele não treme numa curva', () => {
  const f = on(plain(40, 40), 60, 60, {companion: {}});
  const faces = [];
  run(f, 240, (i) => (i < 120 ? DIR.E : DIR.S), (s) => { if (s.actors[0].direction !== faces.at(-1)) faces.push(s.actors[0].direction); });
  assert.ok(faces.length <= 4, faces.join());
  assert.equal(random(1)(), random(1)());
});
