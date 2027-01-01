import {test} from 'node:test';
import assert from 'node:assert/strict';
import {battle, mon, only} from './helpers.js';

const slow = {speed: 10};

test('vitória de um é derrota do outro, e a luta para na hora', () => {
  const g = battle(mon('a', ['toco']), mon('b', ['toco'], {hp: 1, ...slow}));
  const ev = g.play('toco', 'toco');
  assert.deepEqual(g.state.result, {winner: 'A', draw: false, reason: 'faint'});
  assert.equal(ev.at(-1).type, 'end');
  assert.equal(only(ev, 'move').length, 1);
  assert.equal(g.state.phase, 'over');
  assert.deepEqual(g.engine.legalActions(g.state, 'A'), []);
  for (const action of [{type: 'move', side: 'A', turn: 1, move: 'toco'}, {type: 'forfeit', side: 'B'}, {type: 'time-up'}]) assert.equal(g.engine.reduce(g.state, action).reason, 'battle-over');
});

test('só acaba quando o time inteiro caiu', () => {
  const g = battle(mon('a', ['toco']), [mon('b1', ['toco'], {hp: 1, ...slow}), mon('b2', ['toco'], {hp: 1, ...slow})]);
  g.play('toco', 'toco');
  assert.equal(g.state.result, null);
  g.play(null, '>b2');
  g.play('toco', 'toco');
  assert.equal(g.state.result.winner, 'A');
});

test('desistir vale em qualquer fase, mesmo depois de escolher, e não precisa de turno', () => {
  const fresh = () => battle(mon('a', ['toco']), [mon('b1', ['toco'], {hp: 1, ...slow}), mon('b2', ['toco'])]);
  const g = fresh();
  g.send({type: 'move', side: 'A', turn: 1, move: 'toco'});
  g.send({type: 'forfeit', side: 'A'});
  assert.deepEqual(g.state.result, {winner: 'B', draw: false, reason: 'forfeit'});
  const r = fresh();
  r.play('toco', 'toco');
  assert.equal(r.state.phase, 'replace');
  r.send({type: 'forfeit', side: 'A'});
  assert.equal(r.state.result.winner, 'B');
});

test('tempo é do host: o da partida empata, o de um jogador dá a vitória ao outro', () => {
  const g = battle(mon('a', ['toco']), mon('b', ['toco']));
  g.send({type: 'time-up'});
  assert.deepEqual(g.state.result, {winner: null, draw: true, reason: 'time-up'});
  const h = battle(mon('a', ['toco']), mon('b', ['toco']));
  h.send({type: 'time-up', side: 'A'});
  assert.deepEqual(h.state.result, {winner: 'B', draw: false, reason: 'time-up'});
});

test('os dois últimos caem no mesmo golpe: vence quem usou Struggle, que cai por último', () => {
  const g = battle(mon('a', ['curto'], {hp: 4, ...slow}), mon('b', ['nada'], {hp: 145}));
  for (let i = 0; i < 5; i++) g.play('curto', 'nada');
  assert.equal(g.on('B').hp, 5);
  const s = structuredClone(g.state);
  s.sides[0].team[0].hp = 1;
  g.state = s;
  const ev = g.play('struggle', 'nada');
  assert.deepEqual(only(ev, 'faint').map((e) => e.side), ['B', 'A']);
  assert.deepEqual(g.state.result, {winner: 'A', draw: false, reason: 'faint'});
});

test('Struggle que não nocauteia pode custar a luta', () => {
  const g = battle(mon('a', ['curto'], {hp: 4}), mon('b', ['nada'], {hp: 900}));
  for (let i = 0; i < 5; i++) g.play('curto', 'nada');
  const s = structuredClone(g.state);
  s.sides[0].team[0].hp = 1;
  g.state = s;
  g.play('struggle', 'nada');
  assert.equal(g.state.result.winner, 'B');
});

/* Deixa os dois com a condição e 1 de HP, e joga um turno parado. */
function lastBreath(statusA, statusB, speedA, speedB, plan) {
  const g = battle(mon('a', ['nada'], {speed: speedA}), mon('b', ['nada'], {speed: speedB}), {plan});
  const s = structuredClone(g.state);
  Object.assign(s.sides[0].team[0], {hp: 1, status: statusA});
  Object.assign(s.sides[1].team[0], {hp: 1, status: statusB});
  g.state = s;
  g.play('nada', 'nada');
  return g.state.result.winner;
}

test('os dois cairiam no fim do turno: o mais rápido cai antes e perde', () => {
  assert.equal(lastBreath('poison', 'poison', 100, 50), 'B');
  assert.equal(lastBreath('burn', 'burn', 50, 100), 'A');
  /* Um sorteio para quem age primeiro, outro para quem sofre primeiro. */
  assert.equal(lastBreath('poison', 'poison', 100, 100, {'speed-tie': [0, 1]}), 'A');
  assert.equal(lastBreath('poison', 'poison', 100, 100, {'speed-tie': [0, 0]}), 'B');
});

test('veneno vem antes de queimadura, seja quem for o mais rápido', () => {
  assert.equal(lastBreath('burn', 'poison', 100, 50), 'A');
  assert.equal(lastBreath('poison', 'burn', 50, 100), 'B');
});

test('dois caem no fim do turno com reserva: os dois escolhem substituto', () => {
  const g = battle([mon('a1', ['nada']), mon('a2', ['nada'])], [mon('b1', ['nada'], slow), mon('b2', ['nada'])]);
  const s = structuredClone(g.state);
  for (const side of s.sides) Object.assign(side.team[0], {hp: 1, status: 'poison'});
  g.state = s;
  const ev = g.play('nada', 'nada');
  assert.deepEqual(ev.at(-1), {type: 'replace-needed', sides: ['A', 'B']});
  g.play('>a2', null);
  assert.equal(g.state.phase, 'replace', 'espera o outro');
  assert.equal(g.on('A').id, 'a1', 'e não mostra quem vai entrar');
  g.play(null, '>b2');
  assert.deepEqual([g.on('A').id, g.on('B').id, g.state.turn], ['a2', 'b2', 2]);
});
