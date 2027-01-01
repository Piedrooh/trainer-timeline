import test from 'node:test';
import assert from 'node:assert/strict';
import {createField} from '../index.js';
import {DIR, THICKET, WATER, campo, casa, field, on, plain, pos, problemAt, random, run, surface} from './helpers.js';

const levelAt = (m, p) => {
  const s = m.elevation.stairs.find((q) => p.x >= q.cx * 16 && p.x < (q.cx + q.cw) * 16 && p.y >= q.cy * 16 && p.y < (q.cy + q.ch) * 16);
  return s ? Math.round(surface(m, p.x, p.y) / m.elevation.levelHeight) : Number(m.elevation.rows[Math.floor(p.y / 16)][Math.floor(p.x / 16)]);
};
/* Pergunta como o host faz: pés com o nível anotado no mapa, a não ser que o teste troque. */
const ask = (f, m, a, b, extra = {}) => f.clearInteractionPath({mapId: m.id, from: {level: levelAt(m, a), ...a}, to: {level: levelAt(m, b), ...b}, targetId: 'alvo', ...extra});
const both = (f, m, a, b, want, note) => {
  assert.equal(ask(f, m, a, b), want, note);
  assert.equal(ask(f, m, b, a), want, (note ?? '') + ' (ao contrário)');
};
const at = (cx, cy) => ({x: cx * 16 + 8, y: cy * 16 + 8});
const walls = (rows) => plain(rows[0].length, rows.length, {collision: {rows}});
const solo = (o = {}) => field({companion: null, ...o});

test('campo aberto deixa, parede no meio não, mesmo com o alvo a 32 px', () => {
  const m = walls(['.....', '..#..', '.....']);
  const f = on(m, 8, 24);
  both(f, m, at(1, 1), at(3, 1), false);
  both(f, m, at(1, 0), at(3, 0), true);
  both(f, m, at(1, 1), at(1, 1), true);
  both(f, m, at(0, 1), at(1, 1), true);
});

test('diagonais: canto de parede no caminho barra, e passar ao lado dele não', () => {
  const m = walls(['.....', '.....', '..#..', '.....', '.....']);
  const f = on(m, 8, 8);
  both(f, m, at(1, 1), at(3, 3), false);
  both(f, m, at(1, 3), at(3, 1), false);
  both(f, m, at(1, 1), at(3, 1), true);
  both(f, m, at(0, 2), at(2, 0), true);
  /* A linha rente à quina: 2 px de folga, nem mais nem menos. */
  for (const [d, want] of [[1.9, false], [2, true], [2.1, true]]) both(f, m, {x: 20, y: 32 - d}, {x: 60, y: 32 - d}, want, 'folga ' + d);
});

test('fresta entre dois blocos que só se tocam pela quina não deixa falar', () => {
  const m = walls(['....', '.#..', '..#.', '....']);
  const f = on(m, 8, 8);
  both(f, m, at(2, 1), at(1, 2), false);
  const open = walls(['....', '.#..', '....', '....']);
  both(on(open, 8, 8), open, at(2, 1), at(1, 2), false);
  both(on(open, 8, 8), open, at(2, 1), at(2, 2), true);
});

test('encostado na parede, fala com quem está ao longo dela', () => {
  const m = walls(['.......', '.......', '#######', '.......', '.......']);
  const f = on(m, 24, 20);
  run(f, 60, DIR.S);
  const foot = pos(f);
  assert.equal(foot.y, 30);
  both(f, m, foot, {x: 56, y: 30}, true);
  both(f, m, foot, {x: 24, y: 52}, false);
  /* Resto de arredondamento de uma rota não vira parede. */
  both(f, m, {x: 24, y: 30 + 5e-8}, {x: 56, y: 30 + 5e-8}, true);
});

test('casa, tronco fora da grade e mesa barram; camada e copa não', () => {
  const m = campo();
  m.layers.push({id: 'copa', kind: 'foreground', x: 130, y: 40, w: 60, h: 66});
  const f = solo({maps: [m, casa()]});
  both(f, m, {x: 26, y: 48}, {x: 102, y: 48}, false, 'casa');
  both(f, m, {x: 145, y: 103}, {x: 175, y: 103}, false, 'tronco');
  both(f, m, {x: 145, y: 80}, {x: 175, y: 80}, true, 'copa');
  both(f, m, {x: 120, y: 180}, {x: 150, y: 180}, true, 'grama alta');
  const room = casa();
  const g = createField({maps: [campo(), room], start: {mapId: 'casa-prova', x: 72, y: 90}, companion: null});
  both(g, room, {x: 115, y: 46}, {x: 115, y: 76}, false, 'mesa');
  both(g, room, {x: 72, y: 46}, {x: 72, y: 76}, true);
});

test('níveis: penhasco, lateral de escada e nível anotado errado barram; a ponta da escada não', () => {
  const m = campo();
  const f = solo();
  both(f, m, {x: 216, y: 40}, {x: 232, y: 40}, false, 'penhasco');
  both(f, m, {x: 232, y: 40}, {x: 262, y: 40}, true, 'em cima do platô');
  both(f, m, {x: 288, y: 125}, {x: 288, y: 100}, true, 'pé da escada');
  both(f, m, {x: 288, y: 90}, {x: 288, y: 70}, true, 'topo da escada');
  both(f, m, {x: 288, y: 105}, {x: 288, y: 85}, false, 'metades da escada em níveis diferentes');
  both(f, m, {x: 298, y: 106}, {x: 314, y: 106}, false, 'lateral da escada, mesmo nível');
  /* O platô no meio: os dois pés no nível 0, um de cada lado. */
  const ridge = plain(5, 1, {elevation: {levelHeight: 16, rows: ['00100'], stairs: []}});
  both(on(ridge, 8, 8), ridge, at(1, 0), at(3, 0), false, 'platô no meio');
  const q = {mapId: m.id, targetId: 'alvo', from: {x: 216, y: 40, level: 0}};
  for (const level of [0, 1, 2, -1, 0.5, '1', null, undefined]) assert.equal(f.clearInteractionPath({...q, to: {x: 232, y: 40, level}}), false, 'nível ' + level);
  assert.equal(f.clearInteractionPath({...q, from: {x: 216, y: 40, level: 1}, to: {x: 200, y: 40, level: 1}}), false);
});

test('atalho fechado barra e aberto deixa; água funda não é parede', () => {
  const m = campo();
  const a = {x: 90, y: 200};
  const b = {x: 118, y: 200};
  both(solo(), m, a, b, false);
  both(solo({abilities: [THICKET]}), m, a, b, true);
  both(solo({abilities: [WATER]}), m, a, b, false);
  both(solo(), m, {x: 264, y: 200}, {x: 290, y: 200}, true);
});

/* Porta no meio do chão, para haver alguém do outro lado dela no mesmo mapa. */
function gateway(gate) {
  const a = plain(8, 3, {id: 'rua', doors: [{id: 'portao', trigger: {x: 64, y: 16, w: 8, h: 16}, enter: 'E', arrival: {x: 40, y: 24}, to: {mapId: 'dentro', doorId: 'volta'}, ...gate}]});
  const b = plain(5, 3, {id: 'dentro', doors: [{id: 'volta', trigger: {x: 0, y: 16, w: 8, h: 16}, enter: 'W', arrival: {x: 40, y: 24}, to: {mapId: 'rua', doorId: 'portao'}}]});
  return [a, b];
}
const FRONT = {x: 56, y: 24};
const BEHIND = {x: 84, y: 24};

test('porta fechada barra quem está do outro lado, e não quem está na frente dela', () => {
  const make = (gate, opts) => {
    const maps = gateway(gate);
    return [createField({maps, start: {mapId: 'rua', x: 24, y: 24}, companion: null, ...opts}), maps[0]];
  };
  const cases = [[{}, {}, true], [{requiresAbility: 'chave'}, {}, false], [{requiresAbility: 'chave'}, {abilities: ['chave']}, true],
    [{requiresSteps: ['ler-diario']}, {}, false], [{requiresSteps: ['ler-diario']}, {canPassQuestGate: () => true}, true],
    [{requiresSteps: ['ler-diario']}, {canPassQuestGate: () => { throw new Error('x'); }}, false],
    [{requiresAbility: 'chave', requiresSteps: ['ler-diario']}, {canPassQuestGate: () => true}, false]];
  for (const [gate, opts, want] of cases) {
    const [f, m] = make(gate, opts);
    both(f, m, FRONT, BEHIND, want, JSON.stringify(gate));
    both(f, m, FRONT, {x: 69, y: 24}, true, 'na frente da soleira');
    both(f, m, {x: 69, y: 18}, {x: 40, y: 10}, true, 'de dentro do gatilho para trás');
  }
  /* Lá dentro, a porta por onde a pessoa veio está aberta para ela, mesmo depois de largar a missão. */
  const [out, hall] = gateway({requiresSteps: ['ler-diario']});
  hall.doors[0] = {...hall.doors[0], trigger: {x: 16, y: 16, w: 8, h: 16}, requiresSteps: ['ler-diario']};
  let active = true;
  const inside = createField({maps: [out, hall], start: {mapId: 'rua', x: 40, y: 24}, companion: null, canPassQuestGate: () => active});
  run(inside, 60, DIR.E);
  assert.equal(inside.snapshotView().mapId, 'dentro');
  active = false;
  both(inside, hall, {x: 30, y: 24}, {x: 8, y: 24}, true);
  const fresh = createField({maps: [out, hall], start: {mapId: 'dentro', x: 40, y: 24}, companion: null, canPassQuestGate: () => active});
  both(fresh, hall, {x: 30, y: 24}, {x: 8, y: 24}, false);
  let asked = 0;
  const [f, m] = make({requiresSteps: ['ler-diario']}, {canPassQuestGate: () => { asked++; return true; }});
  ask(f, m, FRONT, {x: 30, y: 24});
  assert.equal(asked, 0, 'perguntou por um portão que não está no caminho');
});

test('obstáculo móvel no meio barra; o corpo do próprio alvo não, e o nome dele não abre outro', () => {
  const m = plain(8, 3);
  const f = on(m, 8, 24);
  const npc = {x: 60, y: 20, w: 10, h: 8};
  assert.equal(f.setBlocker('npc-a', npc).ok, true);
  const to = {x: 65, y: 24};
  assert.equal(ask(f, m, {x: 40, y: 24}, to, {targetId: 'npc-a'}), true);
  assert.equal(ask(f, m, {x: 40, y: 24}, to, {targetId: 'npc-b'}), false);
  assert.equal(ask(f, m, {x: 40, y: 24}, {x: 90, y: 24}, {targetId: 'npc-a'}), false, 'o pé do alvo não está no corpo');
  f.setBlocker('npc-a', null);
  assert.equal(ask(f, m, {x: 40, y: 24}, {x: 90, y: 24}), true);
  /* Um objeto sólido do mapa segue a mesma regra. */
  const g = solo();
  assert.equal(ask(g, campo(), {x: 145, y: 103}, {x: 160, y: 103}, {targetId: 'arvore'}), true);
  assert.equal(ask(g, campo(), {x: 145, y: 103}, {x: 175, y: 103}, {targetId: 'arvore'}), false);
});

test('durante o retorno nada se alcança, nem alvo livre ao lado; em chão seguro volta ao normal', () => {
  const m = campo();
  const f = solo({x: 184, y: 136, abilities: [WATER]});
  f.moveTo({x: 320, y: 208});
  run(f, 600);
  const here = pos(f);
  const beside = {x: here.x + 8, y: here.y};
  both(f, m, here, beside, true);
  f.setAbilities([]);
  assert.deepEqual(f.status().returnPermit, [WATER]);
  both(f, m, here, beside, false, 'na ilha');
  both(f, m, {x: 184, y: 136}, {x: 200, y: 136}, false, 'longe dali');
  f.moveTo({x: 184, y: 136});
  let wet = 0;
  run(f, 600, DIR[0], (s) => {
    const p = {x: s.actor.x, y: s.actor.y};
    const active = f.status().returnPermit.length > 0;
    wet += active;
    assert.equal(ask(f, m, p, p), !active);
  });
  assert.ok(wet > 20);
  both(f, m, {x: 184, y: 136}, {x: 200, y: 136}, true);
  /* Recuperar a habilidade no meio também encerra a trava. */
  const g = solo({x: 320, y: 208});
  both(g, m, here, beside, false);
  g.setAbilities([WATER]);
  both(g, m, here, beside, true);
});

test('preso atrás de uma porta que pede a habilidade perdida, também fica travado', () => {
  const room = casa();
  room.doors[0].requiresAbility = THICKET;
  const f = createField({maps: [campo(), room], start: {mapId: 'campo-prova', x: 56, y: 90}, companion: null, abilities: [THICKET]});
  run(f, 60, DIR.N);
  both(f, room, {x: 40, y: 90}, {x: 60, y: 90}, true);
  f.setAbilities([]);
  both(f, room, {x: 40, y: 90}, {x: 60, y: 90}, false);
  run(f, 90, DIR.S);
  both(f, campo(), {x: 56, y: 90}, {x: 76, y: 90}, true);
});

test('pergunta estranha responde false, sem lançar e sem mexer no campo', () => {
  const m = campo();
  const f = solo();
  f.moveTo({x: 20, y: 136});
  const before = JSON.stringify([f.snapshotView(), f.status()]);
  const good = {mapId: m.id, from: {x: 184, y: 136, level: 0}, to: {x: 200, y: 136, level: 0}, targetId: 'alvo'};
  assert.equal(f.clearInteractionPath(good), true);
  const bad = [undefined, null, 7, {}, {...good, mapId: 'casa-prova'}, {...good, from: null}, {...good, to: undefined}, {...good, to: {x: NaN, y: 1, level: 0}},
    {...good, to: {x: '200', y: 136, level: 0}}, {...good, to: {x: -1, y: 136, level: 0}}, {...good, to: {x: 1e308, y: 136, level: 0}}, {...good, from: {x: 64, y: 48, level: 0}}];
  for (const q of bad) assert.equal(f.clearInteractionPath(q), false, JSON.stringify(q));
  assert.equal(JSON.stringify([f.snapshotView(), f.status()]), before);
});

test('4000 pares sorteados batem com um fiscal que percorre a linha pixel a pixel', () => {
  const m = campo();
  const f = solo({abilities: [WATER, THICKET]});
  const all = [WATER, THICKET];
  /* Um quadradinho de lado 2r desce a linha; ele acusa sólido ou degrau de penhasco dentro dele. */
  const hits = (a, b, r) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.1) || 1;
    for (let i = 0; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n;
      const y = a.y + (b.y - a.y) * i / n;
      const spots = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r], [x, y]];
      const heights = [];
      for (const [px, py] of spots) {
        if (m.collision.rows[Math.floor(py / 16)][Math.floor(px / 16)] === '#') return true;
        if (m.objects.some((o) => o.solid && !o.requires && px > o.solid.x && px < o.solid.x + o.solid.w && py > o.solid.y && py < o.solid.y + o.solid.h)) return true;
        heights.push(surface(m, px, py));
      }
      /* Corrimão: a lateral da escada é fechada até embaixo, onde a diferença de altura é quase zero. */
      const s = m.elevation.stairs[0];
      const rail = [s.cx * 16, (s.cx + s.cw) * 16].some((v) => x - r < v && x + r > v);
      if (rail && y + r > s.cy * 16 && y - r < (s.cy + s.ch) * 16) return true;
      if (Math.max(...heights) - Math.min(...heights) > r * 2 + 0.01) return true;
    }
    return false;
  };
  const rnd = random(7);
  let yes = 0;
  let no = 0;
  for (let i = 0; i < 4000; i++) {
    /* Metade em qualquer lugar, metade perto de casa, tronco, penhasco, pedra e escada. */
    const [cx, cy] = [[64, 48], [160, 103], [224, 40], [104, 180], [288, 96], [240, 84]][Math.floor(rnd() * 6)];
    const a = i % 2 ? {x: 10 + rnd() * 360, y: 10 + rnd() * 230} : {x: cx + (rnd() - 0.5) * 90, y: Math.max(8, cy + (rnd() - 0.5) * 70)};
    const angle = rnd() * Math.PI * 2;
    const reach = (i % 3 ? 90 : 34) * rnd();
    const b = {x: a.x + Math.cos(angle) * reach, y: a.y + Math.sin(angle) * reach};
    if (b.x < 6 || b.y < 6 || b.x > 378 || b.y > 250 || problemAt(m, a, all) || problemAt(m, b, all) || levelAt(m, a) !== levelAt(m, b)) continue;
    const got = ask(f, m, a, b);
    assert.equal(ask(f, m, b, a), got);
    if (hits(a, b, 1.95)) assert.equal(got, false, JSON.stringify([a, b]));
    else if (!hits(a, b, 2.05)) assert.equal(got, true, JSON.stringify([a, b]));
    got ? yes++ : no++;
  }
  assert.ok(yes > 1000 && no > 100, yes + ' livres, ' + no + ' barrados');
});

test('linha quase reta, com menos de 1 px de desvio, é conferida no ponto em que passa pela quina', () => {
  const m = walls(['........', '........', '....#...', '........']);
  const f = on(m, 20, 20);
  both(f, m, {x: 20, y: 29.5}, {x: 100, y: 30.4}, false, 'raspa na quina');
  both(f, m, {x: 20, y: 30.2}, {x: 100, y: 29.3}, true, 'já saiu quando chega na quina');
});
