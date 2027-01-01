import test from 'node:test';
import assert from 'node:assert/strict';
import {DIR, THICKET, WATER, campo, casa, field, on, plain, pos, problemAt, run} from './helpers.js';

const solo = (x, y, o = {}) => field({x, y, companion: null, ...o});
const ISLAND = {x: 320, y: 208};

test('sem habilidade a água funda não abre, por nenhum lado e em nenhuma direção', () => {
  const m = campo();
  for (let a = 0; a < 48; a++) {
    for (const d of ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW']) {
      const f = solo(250 + (a % 12) * 11, a < 24 ? 168 : 249);
      run(f, 100, DIR[d], (s) => assert.equal(problemAt(m, s.actor), null));
    }
  }
});

test('com a habilidade confirmada pelo host, nada até a ilha e volta', () => {
  const f = solo(250, 200, {abilities: [WATER]});
  let swam = false;
  run(f, 70, DIR.E, (s) => { swam = swam || s.actor.animation === 'swim'; });
  assert.ok(swam);
  assert.equal(f.moveTo(ISLAND).complete, true);
  run(f, 120);
  assert.deepEqual(pos(f), ISLAND);
  assert.deepEqual(f.status().returnPermit, []);
});

test('entrada, mapa e fotografia não concedem habilidade', () => {
  const m = campo();
  m.abilities = [WATER];
  const f = solo(250, 200, {maps: [m, casa()]});
  f.snapshotView().actor.x = 320;
  f.status().abilities.push(WATER);
  run(f, 100, {dx: 1, dy: 0, abilities: [WATER]});
  assert.equal(pos(f).x, 267);
  for (const list of [null, 'cross-deep-water', [WATER, 7], ['Cross Deep']]) assert.equal(f.setAbilities(list).ok, false);
  assert.deepEqual(f.status().abilities, []);
});

test('perder a habilidade nadando não prende nem transporta: sai andando e a água fecha atrás', () => {
  const f = solo(250, 200, {abilities: [WATER]});
  run(f, 40, DIR.E);
  const before = pos(f);
  assert.ok(problemAt(campo(), before));
  assert.deepEqual(f.setAbilities([]), {ok: true, returnPermit: [WATER]});
  assert.deepEqual(pos(f), before);
  const events = run(f, 60, DIR.W);
  assert.ok(pos(f).x < 267);
  assert.deepEqual(events.filter((e) => e.type === 'return-permit').map((e) => e.abilities), [[WATER], []]);
  run(f, 120, DIR.E);
  assert.equal(pos(f).x, 267);
});

test('perder a habilidade na ilha deixa voltar para a margem', () => {
  const f = solo(250, 200, {abilities: [WATER]});
  f.moveTo(ISLAND);
  run(f, 200);
  assert.deepEqual(pos(f), ISLAND);
  assert.deepEqual(f.setAbilities([]).returnPermit, [WATER]);
  assert.equal(f.moveTo({doorId: 'porta-casa'}).complete, true);
  const events = run(f, 900);
  assert.ok(events.some((e) => e.type === 'map-changed'));
  assert.deepEqual(f.status().returnPermit, []);
});

test('abrir um save parado na ilha ou na água, sem habilidade, também tem saída', () => {
  for (const at of [ISLAND, {x: 290, y: 200}]) {
    const f = solo(at.x, at.y);
    assert.deepEqual(f.status().returnPermit, [WATER]);
    assert.deepEqual(f.status().abilities, []);
    assert.equal(f.moveTo({doorId: 'porta-casa'}).complete, true);
  }
});

test('atalho fechado bloqueia, aberto deixa passar, e há caminho a pé sem ele', () => {
  const closed = solo(80, 200);
  run(closed, 60, DIR.E);
  assert.equal(pos(closed).x, 91);
  assert.equal(closed.moveTo({x: 130, y: 200}).complete, true);
  run(closed, 400);
  assert.deepEqual(pos(closed), {x: 130, y: 200});
  const open = solo(80, 200, {abilities: [THICKET]});
  run(open, 60, DIR.E);
  assert.ok(pos(open).x > 130);
});

test('perder a habilidade dentro do atalho deixa sair, e só a que falta volta', () => {
  const f = solo(104, 200, {abilities: [THICKET, WATER]});
  assert.deepEqual(f.setAbilities([]).returnPermit, [THICKET]);
  run(f, 30, DIR.E);
  assert.ok(pos(f).x > 117);
  assert.deepEqual(f.status().returnPermit, []);
  run(f, 60, DIR.W);
  assert.equal(pos(f).x, 117);
});

test('porta que pede habilidade: recusa uma vez, e quem entrou por ela consegue voltar', () => {
  const inside = casa();
  inside.doors[0].requires = THICKET;
  const f = solo(56, 90, {maps: [campo(), inside], abilities: [THICKET]});
  run(f, 60, DIR.N);
  assert.equal(f.snapshotView().mapId, 'casa-prova');
  assert.deepEqual(f.setAbilities([]).returnPermit, [THICKET]);
  const back = run(f, 60, DIR.S);
  assert.equal(f.snapshotView().mapId, 'campo-prova');
  assert.deepEqual(back.filter((e) => e.type === 'return-permit').map((e) => e.abilities), [[THICKET], []]);
  const outside = campo();
  outside.doors[0].requires = THICKET;
  outside.doors.push({id: 'outra', trigger: {x: 320, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 328, y: 24}, to: {mapId: 'casa-prova', doorId: 'outra-saida'}});
  const two = casa();
  two.doors.push({id: 'outra-saida', trigger: {x: 16, y: 104, w: 12, h: 8}, enter: 'S', arrival: {x: 24, y: 80}, to: {mapId: 'campo-prova', doorId: 'outra'}});
  const g = solo(56, 90, {maps: [outside, two]});
  const events = run(g, 90, DIR.N).filter((e) => e.type === 'door-refused');
  assert.equal(events.length, 1);
  assert.equal(g.snapshotView().mapId, 'campo-prova');
});

test('mapa sem saída possível não vira desculpa para abrir a água funda', () => {
  const m = plain(20, 5);
  m.materials.rows = m.materials.rows.map(() => 'c'.repeat(10) + 'f'.repeat(4) + 'c'.repeat(6));
  m.collision.rows = m.collision.rows.map(() => '.'.repeat(17) + '#..');
  m.doors = [{id: 'longe', trigger: {x: 288, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 300, y: 40}, to: {mapId: 'liso', doorId: 'longe'}}];
  const f = on(m, 40, 40);
  assert.deepEqual(f.status().returnPermit, []);
  run(f, 200, DIR.E);
  assert.equal(pos(f).x, 155);
  const g = on(m, 190, 40);
  assert.deepEqual(g.status().returnPermit, [WATER]);
  run(g, 200, DIR.W);
  assert.deepEqual(g.status().returnPermit, []);
});
