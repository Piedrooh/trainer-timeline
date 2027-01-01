import test from 'node:test';
import assert from 'node:assert/strict';
import {footPoint, footfalls} from '../index.js';
import {actor, frame, freeze, make, seeded} from './apoio.js';

const V = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].map(([x, y]) => { const d = Math.hypot(x, y); return [x / d, y / d]; });
/** Anda em linha reta e devolve cada efeito que nasceu, uma vez só. */
function walk({direction = 2, px = 120, speed = 64, fps = 60, o = {}}) {
  const fx = make(), seen = new Map(), frames = Math.ceil(px / speed * fps), [dx, dy] = V[direction];
  for (let k = 0; k <= frames; k++) { const d = k * speed / fps, f = frame(fx, k * 1000 / fps, [actor('t', 400 + dx * d, 400 + dy * d, {direction, material: 'ground', ...o})]); for (const s of f.steps) if (!seen.has(s.id)) seen.set(s.id, s); }
  return [...seen.values()];
}

test('o passo é ligado à distância: um a cada meio ciclo, em qualquer velocidade', () => {
  for (const speed of [20, 64, 108, 200]) assert.equal(walk({px: 121, speed}).length, 10, speed + ' px/s');
});

test('8 direções: mesma conta de passos, um pé de cada lado, e o lado gira com a direção', () => {
  for (let direction = 0; direction < 8; direction++) {
    const s = walk({direction, px: 121}); assert.equal(s.length, 10, 'direção ' + direction);
    const [dx, dy] = V[direction], side = s.map((q) => (q.x - 400) * -dy + (q.y - 400) * dx);
    for (let k = 1; k < side.length; k++) assert.ok(side[k] * side[k - 1] < 0, `direção ${direction}: ${side.map((v) => v.toFixed(1))}`);
    assert.deepEqual(footPoint(10, 10, direction, 0, 0), {x: 10, y: 10});
  }
});

test('de 10 a 240 quadros por segundo os passos caem nos mesmos lugares', () => {
  const base = walk({fps: 60, px: 190}).map((s) => [s.x, s.y]); assert.equal(base.length, 15);
  for (const fps of [10, 15, 30, 48, 120, 144, 240]) {
    const now = walk({fps, px: 190}); assert.ok(Math.abs(now.length - base.length) <= 1, fps + ' fps');
    now.slice(0, 15).forEach((s, k) => assert.ok(Math.abs(s.x - base[k][0]) <= 1 && s.y === base[k][1], fps + ' fps, passo ' + k));
  }
});

test('parado, girando, batendo na parede ou no ar não solta nada', () => {
  const still = make(); for (let k = 0; k < 200; k++) assert.equal(frame(still, k * 16, [actor('t', 50, 60, {material: 'ground', direction: k % 8})]).steps.length, 0);
  const wall = make(); for (let k = 0; k < 200; k++) assert.equal(frame(wall, k * 16, [actor('t', 50, 60, {material: 'ground', phase: k / 30})]).steps.length, 0);
  const air = make(); for (let k = 0; k < 200; k++) assert.equal(frame(air, k * 16, [actor('t', 50 + k, 60, {material: 'ground', jump: 5})]).steps.length, 0);
  assert.equal(walk({o: {profile: 'voador'}}).length, 0); assert.equal(walk({o: {material: 'stone'}}).length, 0); assert.equal(walk({o: {material: 'deep'}}).length, 0);
});

test('cada material solta o seu, e o que já saiu fica onde caiu', () => {
  for (const [material, effect] of [['ground', 'poeira'], ['grass', 'folhas'], ['painted', 'folhas'], ['shallow', 'respingo']]) assert.deepEqual([...new Set(walk({o: {material}}).map((s) => s.effect))], [effect]);
  const fx = make(); frame(fx, 0, [actor('t', 50, 60, {material: 'ground'})]);
  const s = frame(fx, 16, [actor('t', 63, 60, {material: 'ground'})]).steps[0], later = frame(fx, 100, [actor('t', 70, 90, {material: 'grass'})]).steps.find((q) => q.id === s.id);
  assert.deepEqual([later.x, later.y, later.effect], [s.x, s.y, 'poeira']); assert.ok(later.frame > s.frame);
});

test('o efeito acaba no tempo dele, e repetir o mesmo instante não muda nada', () => {
  const fx = make(), at = (t, x) => frame(fx, t, [actor('t', x, 60, {material: 'ground'})]);
  at(0, 50); const a = at(100, 63); assert.equal(a.steps.length, 1); assert.deepEqual(at(100, 63), {...a, actors: new Map([['t', {...a.actors.get('t'), walked: 0}]])});
  assert.equal(at(370, 63).steps.length, 1); assert.equal(at(373, 63).steps.length, 0);      /* nasceu em 92,3 ms e dura 280 */
});

test('teletransporte, troca de mapa e de sessão recomeçam sem rastro', () => {
  const fx = make(), g = (t, x, m) => frame(fx, t, [actor('t', x, 60, {material: 'ground'})], m);
  g(0, 50); assert.ok(g(16, 63).steps.length); assert.equal(g(32, 500).steps.length, 1); assert.equal(g(48, 500).steps.length, 1);
  assert.equal(g(64, 513).steps.length, 2); assert.equal(g(80, 514, 'outro').steps.length, 0); assert.equal(g(96, 527, 'outro').steps.length, 1);
  assert.equal(fx.update({session: 'b', mapId: 'outro', time: 10, actors: [actor('t', 540, 60, {material: 'ground'})]}).steps.length, 0);
});

test('fase de quem chama: o toque cai na virada da fase e não soma com a distância', () => {
  const fx = make(), got = []; let n = 0;
  for (let k = 0; k <= 120; k++) { const f = frame(fx, k * 16, [actor('t', 50 + k, 60, {material: 'ground', phase: k / 40})]); if (f.steps.some((s) => s.id === 't~' + n)) { got.push(k); n++; } assert.ok(Math.abs(f.actors.get('t').phase - (k / 40) % 1) < 1e-9); }
  assert.deepEqual(got, [20, 40, 60, 80, 100, 120]);
  const back = make(); for (let k = 0; k < 60; k++) assert.equal(frame(back, k * 16, [actor('t', 50 + k, 60, {material: 'ground', phase: -k / 40})]).steps.length, 0);
});

test('a fase devolvida anda com a distância e serve para a animação', () => {
  const fx = make(); let last = frame(fx, 0, [actor('t', 50, 60)]).actors.get('t').phase; assert.equal(last, 0);
  for (let k = 1; k < 100; k++) { const p = frame(fx, k * 16, [actor('t', 50 + k, 60)]).actors.get('t').phase; assert.ok(Math.abs((((p - last) % 1) + 1) % 1 - 1 / 24) < 1e-9); last = p; }
});

test('toques: nenhum perdido e nenhum repetido, seja qual for o corte do caminho', () => {
  const r = seeded(7);
  for (let n = 0; n < 300; n++) {
    const marks = [0, .25, .5].slice(0, 1 + n % 3), total = r() * 9; let c = 0, got = 0, left = total;
    while (left > 1e-12) { const d = Math.min(left, r() * 1.7); got += footfalls(marks, c % 1, d).length; c += d; left -= d; }
    assert.ok(Math.abs(got - footfalls(marks, 0, total).length) <= 1);
  }
  assert.deepEqual(footfalls([0, .5], 0, 0), []); assert.deepEqual(footfalls([0, .5], 0, 1).map((q) => q.foot), [1, 0]);
});

test('a ordem em que os atores chegam não muda nada, e um não mexe no outro', () => {
  const r = seeded(3), who = Array.from({length: 40}, (_, k) => ({id: 'p' + k, x: r() * 400, y: r() * 400, vx: r() * 4 - 2, vy: r() * 4 - 2, profile: ['pessoa', 'pequeno', 'grande', 'voador'][k % 4], material: ['grass', 'ground', 'shallow'][k % 3]}));
  const a = make(), b = make(), alone = who.map(() => make()), bare = (l) => l.map(({id, ...s}) => s);   /* o número do efeito conta todo mundo junto */
  for (let k = 0; k < 90; k++) {
    const now = who.map((w) => actor(w.id, w.x + w.vx * k, w.y + w.vy * k, {profile: w.profile, material: w.material, shaded: k % 20 < 9}));
    const fa = frame(a, k * 16, now), fb = frame(b, k * 16, [...now].sort((q, w) => (q.x - w.x))); assert.deepEqual(new Set(fa.steps.map((s) => JSON.stringify(s))), new Set(fb.steps.map((s) => JSON.stringify(s)))); assert.deepEqual([...fa.actors], [...fb.actors]);
    now.forEach((q, i) => { const f = frame(alone[i], k * 16, [q]); assert.deepEqual(f.actors.get(q.id), fa.actors.get(q.id)); assert.deepEqual(bare(f.steps), bare(fa.steps.filter((s) => s.actorId === q.id))); });
  }
});

test('quem sai do mapa não deixa estado, e o teto só tira efeito antigo', () => {
  const fx = make({maxSteps: 5}), crowd = (k) => Array.from({length: 30}, (_, n) => actor('p' + n, 50 + k * 4 + n, 60, {material: 'ground'}));
  let f; for (let k = 0; k < 20; k++) f = frame(fx, k * 16, crowd(k));
  assert.equal(f.actors.size, 30); assert.equal(f.steps.length, 5); assert.ok(f.dropped > 0); assert.equal(fx.size.actors, 30);
  frame(fx, 400, crowd(20).slice(0, 2)); assert.equal(fx.size.actors, 2); fx.reset(); assert.deepEqual(fx.size, {actors: 0, steps: 0});
});

test('andando de lado, a própria poeira fica sempre atrás do corpo, seja qual for o pé', () => {
  for (const direction of [2, 6]) for (const s of walk({direction, px: 121})) assert.equal(s.depth, 400);
  const south = walk({direction: 0, px: 121}); for (const s of south) assert.ok(s.depth >= 400 && s.depth <= 521);
});
