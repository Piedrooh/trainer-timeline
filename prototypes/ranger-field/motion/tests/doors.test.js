import test from 'node:test';
import assert from 'node:assert/strict';
import {compileMap, createField, worldProblems} from '../index.js';
import {DIR, campo, casa, field, pos, problemAt, run} from './helpers.js';

const solo = (x, y, o = {}) => field({x, y, companion: null, ...o});
const changes = (events) => events.filter((e) => e.type === 'map-changed');

test('entra, chega em lugar livre, e a mesma porta traz de volta', () => {
  const f = solo(56, 90);
  const go = changes(run(f, 60, DIR.N));
  assert.equal(go.length, 1);
  assert.deepEqual({from: go[0].from, to: go[0].to, doorId: go[0].doorId, arrivalDoorId: go[0].arrivalDoorId},
    {from: 'campo-prova', to: 'casa-prova', doorId: 'porta-casa', arrivalDoorId: 'porta-saida'});
  const back = changes(run(f, 90, DIR.S));
  assert.equal(back.length, 1);
  assert.equal(back[0].sequence, 2);
  assert.equal(f.snapshotView().mapId, 'campo-prova');
  assert.equal(problemAt(campo(), pos(f)), null);
});

test('segurar a direção não faz ir e voltar sozinho', () => {
  const f = solo(56, 90);
  assert.equal(changes(run(f, 600, DIR.N)).length, 1);
  assert.equal(changes(run(f, 600, DIR.S)).length, 1);
});

test('portas viradas para o mesmo lado não entram em vaivém', () => {
  const a = casa();
  a.id = 'sala-a';
  a.doors = [{id: 'porta-a', trigger: {x: 40, y: 32, w: 16, h: 8}, enter: 'N', arrival: {x: 48, y: 60}, to: {mapId: 'sala-b', doorId: 'porta-b'}}];
  const b = casa();
  b.id = 'sala-b';
  b.doors = [{id: 'porta-b', trigger: {x: 40, y: 32, w: 16, h: 8}, enter: 'N', arrival: {x: 48, y: 42}, to: {mapId: 'sala-a', doorId: 'porta-a'}}];
  const f = createField({maps: [a, b], start: {mapId: 'sala-a', x: 48, y: 60}, companion: null});
  assert.equal(changes(run(f, 600, DIR.N)).length, 1);
  run(f, 20, DIR.S);
  assert.equal(changes(run(f, 600, DIR.N)).length, 1);
  run(f, 1);
  assert.equal(changes(run(f, 600, DIR.N)).length, 1);
});

test('um dt longo atravessa a porta uma vez só e não anda no mapa novo', () => {
  for (const speed of [80, 1200, 4000]) {
    const f = solo(56, 90, {player: {speed}});
    let r;
    for (let i = 0; i < 20; i++) {
      r = f.tick(5, DIR.N);
      if (changes(r.events).length) break;
    }
    assert.equal(changes(r.events).length, 1, 'velocidade ' + speed);
    assert.deepEqual(pos(f), {x: 72, y: 104});
    assert.ok(r.droppedTime > 0);
    assert.equal(changes(f.tick(0.016, DIR.N).events).length, 0);
  }
});

test('passar na frente da porta não entra; parar nela também não', () => {
  const f = solo(20, 70);
  assert.equal(changes(run(f, 90, DIR.E)).length, 0);
  const g = solo(56, 70);
  assert.equal(changes(run(g, 60)).length, 0);
  assert.equal(changes(run(g, 60, DIR.S)).length, 0);
});

test('nascer em cima da porta não entra sozinho; empurrar entra', () => {
  const f = solo(56, 70);
  assert.equal(changes(run(f, 60)).length, 0);
  assert.equal(changes(run(f, 5, DIR.N)).length, 1);
});

test('dar meia-volta logo na chegada funciona, mas só depois da espera de 0,25 s', () => {
  const f = solo(56, 90);
  let events = [];
  while (!changes(events).length) events = run(f, 1, DIR.N);
  const arrived = changes(events)[0].step;
  const back = changes(run(f, 40, DIR.S));
  assert.equal(back.length, 1);
  assert.equal(back[0].step, arrived + 15);
});

test('mundo com porta sem volta, chegada presa ou chegada na água é recusado', () => {
  const problems = (change) => {
    const maps = [campo(), casa()];
    change(...maps);
    assert.throws(() => createField({maps, start: {mapId: 'campo-prova', x: 184, y: 136}}), (e) => e.code === 'bad-world');
    return worldProblems(new Map(maps.map(compileMap).map((m) => [m.id, m])));
  };
  assert.deepEqual(worldProblems(new Map([campo(), casa()].map(compileMap).map((m) => [m.id, m]))), []);
  assert.match(problems((a) => { a.doors[0].to.doorId = 'nenhuma'; }).join(), /destino não existe/);
  assert.match(problems((a, b) => { b.doors[0].to.doorId = 'outra'; }).join(), /não volta/);
  assert.match(problems((a) => { a.doors[0].arrival = {x: 56, y: 50}; }).join(), /dentro de obstáculo/);
  assert.match(problems((a) => { a.doors[0].arrival = {x: 290, y: 200}; }).join(), /área com habilidade/);
  assert.match(problems((a) => { a.doors[0].arrival = {x: 56, y: 70}; }).join(), /em cima de uma porta/);
  assert.match(problems((a) => { a.doors[0].arrival = {x: 120, y: 80}; }).join(), /voltar andando/);
});

test('obstáculo móvel não pode tampar a chegada de uma porta, nem de outro mapa', () => {
  const f = solo(184, 136);
  assert.deepEqual(f.setBlocker('pedra', {x: 50, y: 74, w: 12, h: 12}), {ok: false, reason: 'covers-door'});
  assert.deepEqual(f.setBlocker('pedra', {x: 66, y: 108, w: 12, h: 4}, 'casa-prova'), {ok: false, reason: 'covers-door'});
  assert.deepEqual(f.setBlocker('pedra', {x: 180, y: 130, w: 12, h: 12}), {ok: false, reason: 'covers-actor'});
  assert.deepEqual(f.setBlocker('pedra', {x: 120, y: 74, w: 12, h: 12}), {ok: true});
  assert.deepEqual(f.setBlocker('pedra', null), {ok: true});
});
