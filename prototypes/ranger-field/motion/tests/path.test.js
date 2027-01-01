import test from 'node:test';
import assert from 'node:assert/strict';
import {DIR, WATER, campo, field, on, plain, pos, problemAt, random, run} from './helpers.js';

const solo = (x, y, o = {}) => field({x, y, companion: null, ...o});
const ends = (events) => events.filter((e) => e.type === 'path-ended').map((e) => e.reason);

/* Nenhum passo pode andar mais que a velocidade: qualquer salto para um ponto do caminho aparece aqui. */
function noJumps(f, map, abilities) {
  let last = pos(f);
  return (s) => {
    const d = Math.hypot(s.actor.x - last.x, s.actor.y - last.y);
    assert.ok(d <= 80 / 60 + 1e-6, 'pulou ' + d);
    if (map) assert.equal(problemAt(map, s.actor, abilities), null);
    last = s.actor;
  };
}

test('vai até o ponto tocado, contornando casa e árvore, sem salto nem corte de quina', () => {
  const m = campo();
  for (const [from, to] of [[{x: 56, y: 80}, {x: 60, y: 20}], [{x: 130, y: 103}, {x: 180, y: 103}], [{x: 20, y: 230}, {x: 130, y: 240}], [{x: 200, y: 40}, {x: 240, y: 40}]]) {
    const f = solo(from.x, from.y);
    assert.equal(f.moveTo(to).complete, true);
    assert.deepEqual(ends(run(f, 900, DIR[0], noJumps(f, m))), ['arrived']);
    assert.ok(Math.hypot(pos(f).x - to.x, pos(f).y - to.y) < 1e-5);
  }
});

test('para subir o penhasco, o caminho passa pela escada', () => {
  const f = solo(200, 40);
  f.moveTo({x: 240, y: 40});
  const levels = run(f, 900).filter((e) => e.type === 'level-changed');
  assert.deepEqual(levels.map((e) => e.stairId), ['escada-mirante']);
});

test('tocar numa parede, na água funda ou fora do mapa leva só até perto', () => {
  const m = campo();
  for (const to of [{x: 64, y: 48}, {x: 290, y: 200}, {x: 2000, y: 130}]) {
    const f = solo(184, 136);
    assert.equal(f.moveTo(to).complete, false);
    assert.deepEqual(ends(run(f, 900, DIR[0], noJumps(f, m))), ['partial']);
  }
  const shut = plain(9, 9);
  shut.collision.rows = ['.........', '.........', '..#####..', '..#...#..', '..#...#..', '..#...#..', '..#####..', '.........', '.........'];
  const g = on(shut, 72, 72);
  assert.deepEqual(g.moveTo({x: 72, y: 72 + 64}).complete, false);
  run(g, 200, DIR[0], noJumps(g, shut));
  const h = on(shut, 72, 88);
  assert.deepEqual(h.moveTo({x: 72, y: 136}), {ok: false, reason: 'unreachable'});
});

test('com a habilidade o caminho usa a água funda; sem ela, não', () => {
  const ISLAND = {x: 320, y: 208};
  assert.equal(solo(250, 200).moveTo(ISLAND).complete, false);
  assert.equal(solo(250, 200, {abilities: [WATER]}).moveTo(ISLAND).complete, true);
});

test('obstáculo novo no caminho: recalcula de onde está, sem voltar nem pular', () => {
  const m = plain(20, 20);
  const f = on(m, 40, 160);
  f.moveTo({x: 280, y: 160});
  const check = noJumps(f);
  run(f, 60, DIR[0], check);
  const before = pos(f);
  assert.equal(f.setBlocker('npc', {x: 150, y: 120, w: 16, h: 80}).ok, true);
  assert.deepEqual(pos(f), before);
  const events = run(f, 600, DIR[0], (s) => {
    check(s);
    const {x, y} = s.actor;
    assert.ok(x + 5 <= 150 || x - 5 >= 166 || y + 2 <= 120 || y - 4 >= 200, 'dentro do obstáculo');
  });
  assert.ok(events.some((e) => e.type === 'path-replanned'));
  assert.deepEqual(ends(events), ['arrived']);
});

test('passagem fechada: espera, e segue se abrir; se não abrir, desiste parado', () => {
  const m = plain(20, 5);
  m.collision.rows = ['##########.#########', '##########.#########', '....................', '####################', '####################'];
  const make = () => {
    const f = on(m, 24, 40);
    f.moveTo({x: 296, y: 40});
    run(f, 30);
    f.setBlocker('npc', {x: 100, y: 32, w: 16, h: 16});
    return f;
  };
  const a = make();
  run(a, 80, DIR[0], noJumps(a));
  a.setBlocker('npc', null);
  assert.deepEqual(ends(run(a, 600, DIR[0], noJumps(a))), ['arrived']);
  const b = make();
  assert.deepEqual(ends(run(b, 600, DIR[0], noJumps(b))), ['blocked']);
  assert.equal(b.status().route, null);
});

test('obstáculo que fica mudando de lugar não faz o cálculo rodar para sempre', () => {
  const f = on(plain(20, 20), 40, 160);
  f.moveTo({x: 290, y: 160});
  const events = [];
  for (let i = 0; i < 3000; i++) {
    const p = pos(f);
    f.setBlocker('npc', {x: p.x + 7, y: p.y - 20, w: 8, h: 40});
    events.push(...run(f, 1));
  }
  assert.equal(ends(events).length, 1);
  assert.ok(events.filter((e) => e.type === 'path-replanned').length <= 41);
});

test('teclado cancela o toque na hora, e um toque novo troca o anterior', () => {
  const f = solo(184, 136);
  f.moveTo({x: 20, y: 136});
  run(f, 10);
  const x = pos(f).x;
  assert.deepEqual(ends(run(f, 5, DIR.E)), ['cancelled']);
  assert.ok(pos(f).x > x);
  f.moveTo({x: 20, y: 136});
  f.moveTo({x: 184, y: 20});
  assert.deepEqual(ends(run(f, 400)), ['replaced', 'arrived']);
  f.moveTo({x: 20, y: 136});
  f.cancelMove();
  const stop = pos(f);
  assert.deepEqual(ends(run(f, 60)), ['cancelled']);
  assert.deepEqual(pos(f), stop);
});

test('tocar no chão não entra na casa pelo caminho; tocar na porta entra', () => {
  for (const [from, to] of [[{x: 30, y: 72}, {x: 90, y: 72}], [{x: 90, y: 69}, {x: 30, y: 69}]]) {
    const f = solo(from.x, from.y);
    assert.equal(f.moveTo(to).complete, true);
    assert.equal(run(f, 300).some((e) => e.type === 'map-changed'), false);
  }
  for (const to of [{doorId: 'porta-casa'}, {x: 56, y: 68}]) {
    const f = solo(184, 136);
    assert.equal(f.moveTo(to).complete, true);
    assert.equal(run(f, 400).filter((e) => e.type === 'map-changed').length, 1);
  }
});

test('destino sem sentido é recusado sem mexer no caminho atual', () => {
  const f = solo(184, 136);
  f.moveTo({x: 20, y: 136});
  for (const bad of [null, {}, {x: NaN, y: 1}, {doorId: 'nenhuma'}]) assert.equal(f.moveTo(bad).ok, false);
  assert.ok(f.status().route);
});

test('em 200 labirintos sorteados: se há caminho célula a célula, ele acha; e sempre chega sem encostar errado', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rnd = random(seed);
    const m = plain(14, 12);
    m.collision.rows = m.collision.rows.map((r, y) => [...r].map((_, x) => (rnd() < 0.34 && !(x < 2 && y < 2) ? '#' : '.')).join(''));
    const gx = 1 + Math.floor(rnd() * 13);
    const gy = 1 + Math.floor(rnd() * 11);
    /* Busca simples, só em quatro direções, feita aqui para conferir a do núcleo. */
    const seen = new Set(['0,0']);
    const queue = [[0, 0]];
    while (queue.length) {
      const [x, y] = queue.shift();
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (m.collision.rows[b]?.[a] === '.' && !seen.has(a + ',' + b)) {
          seen.add(a + ',' + b);
          queue.push([a, b]);
        }
      }
    }
    const f = on(m, 8, 8);
    const r = f.moveTo({x: gx * 16 + 8, y: gy * 16 + 8});
    assert.equal(!!r.complete, seen.has(gx + ',' + gy), 'semente ' + seed);
    if (r.ok) {
      const events = run(f, 1500, DIR[0], noJumps(f, m));
      assert.deepEqual(ends(events), [r.complete ? 'arrived' : 'partial'], 'semente ' + seed);
    }
  }
});
