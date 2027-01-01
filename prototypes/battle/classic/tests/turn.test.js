import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mulberry32} from '../index.js';
import {battle, mon, only, order} from './helpers.js';

const fast = (id, moves, extra) => mon(id, moves, {speed: 150, ...extra});

test('mais rápido age primeiro, e prioridade vale mais que velocidade', () => {
  const g = battle(fast('a', ['toco', 'lerdo']), mon('b', ['toco', 'rapido']));
  assert.equal(order(g.play('toco', 'toco')), 'AB');
  assert.equal(order(g.play('toco', 'rapido')), 'BA');
  assert.equal(order(g.play('lerdo', 'toco')), 'BA');
});

test('quem escolhe primeiro não age primeiro', () => {
  const g = battle(mon('a', ['toco']), fast('b', ['toco']));
  const {turn} = g.state;
  g.send({type: 'move', side: 'B', turn, move: 'toco'});
  assert.equal(order(g.send({type: 'move', side: 'A', turn, move: 'toco'})), 'BA');
});

test('empate de velocidade é sorteado, e só quando importa', () => {
  const g = battle(mon('a', ['toco', 'rapido']), mon('b', ['toco']), {plan: {'speed-tie': [0, 1, 1]}});
  const order1 = order(g.play('toco', 'toco'));
  const order2 = order(g.play('toco', 'toco'));
  assert.deepEqual([order1, order2], ['AB', 'BA']);
  /* Prioridade diferente: o terceiro sorteio combinado continua guardado. */
  assert.equal(order(g.play('rapido', 'toco')), 'AB');
  assert.equal(order(g.play('toco', 'toco')), 'BA');
});

test('mesma semente, mesmo desempate; outras sementes dão a outra ordem', () => {
  const run = (seed) => order(battle(mon('a', ['toco']), mon('b', ['toco']), {seed, random: mulberry32}).play('toco', 'toco'));
  const all = Array.from({length: 400}, (_, seed) => run(seed));
  assert.deepEqual(Array.from({length: 400}, (_, seed) => run(seed)), all);
  const first = all.filter((o) => o === 'AB').length;
  assert.ok(first > 150 && first < 250, `A primeiro em ${first} de 400`);
});

test('estágio e paralisia mudam a ordem', () => {
  const g = battle(mon('a', ['embala', 'toco'], {speed: 60}), mon('b', ['toco', 'choque']));
  assert.equal(order(g.play('embala', 'toco')), 'BA');
  assert.equal(order(g.play('toco', 'choque')), 'AB');
  assert.equal(g.on('A').status, 'paralysis');
  assert.equal(order(g.play('toco', 'toco')), 'BA', '60 com +2 é 120; paralisado, 60');
});

test('troca vem antes de golpe, e quem entra é quem apanha', () => {
  const g = battle([mon('a1', ['toco']), mon('a2', ['toco'])], fast('b', ['rapido']));
  const ev = g.play('>a2', 'rapido');
  assert.deepEqual(ev.filter((e) => ['switch', 'damage'].includes(e.type)).map((e) => `${e.type}:${e.pokemon}`), ['switch:a2', 'damage:a2']);
  assert.equal(g.state.sides[0].team[0].hp, 200);
});

test('trocar zera estágios e confusão, e a condição fica', () => {
  const g = battle([mon('a1', ['afia', 'nada']), mon('a2', ['nada'])], mon('b', ['toxina', 'tontura', 'nada']));
  g.play('afia', 'toxina');
  g.play('nada', 'tontura');
  assert.equal(g.field('A').stages.attack, 2);
  assert.ok(g.field('A').confusion > 0);
  g.play('>a2', 'nada');
  g.play('>a1', 'nada');
  assert.equal(g.field('A').stages.attack, 0);
  assert.equal(g.field('A').confusion, 0);
  assert.equal(g.on('A').status, 'poison');
});

test('PP desce um por uso, e quem troca não gasta', () => {
  const g = battle([mon('a1', ['toco']), mon('a2', ['toco'])], mon('b', ['nada']));
  g.play('toco', 'nada');
  g.play('>a2', 'nada');
  assert.deepEqual(g.state.sides[0].team.map((m) => m.moves[0].pp), [9, 10]);
});

test('sem PP em tudo só resta Struggle, que cobra um quarto do HP máximo', () => {
  const g = battle(mon('a', ['curto'], {hp: 202}), mon('b', ['nada'], {hp: 900}));
  for (let i = 0; i < 5; i++) {
    assert.equal(g.engine.reduce(g.state, {type: 'move', side: 'A', turn: g.state.turn, move: 'struggle'}).reason, 'has-pp');
    g.play('curto', 'nada');
  }
  assert.equal(g.engine.reduce(g.state, {type: 'move', side: 'A', turn: g.state.turn, move: 'curto'}).reason, 'no-pp');
  assert.deepEqual(g.engine.legalActions(g.state, 'A').map((x) => x.move), ['struggle']);
  const ev = g.play('struggle', 'nada');
  assert.deepEqual(only(ev, 'damage').map((e) => e.cause), ['move', 'recoil']);
  assert.equal(g.on('A').hp, 202 - 51, '202 / 4 = 50,5, e meio sobe');
});

test('Struggle não tem tipo: acerta fantasma, sem bônus nem resistência', () => {
  const g = battle(mon('a', ['curto'], {speed: 200}), mon('b', ['nada'], {species: 'vulto', hp: 900}));
  for (let i = 0; i < 5; i++) assert.equal(only(g.play('curto', 'nada'), 'immune').length, 1);
  const [hit] = only(g.play('struggle', 'nada'), 'damage');
  assert.equal(hit.effectiveness, 1);
  assert.equal(hit.amount, 24, 'floor(floor(22 * 50) / 50) + 2');
});

test('quem cai não age, e o substituto entra antes do turno seguinte', () => {
  const g = battle(fast('a', ['toco']), [mon('b1', ['toco'], {hp: 1}), mon('b2', ['toco'])]);
  const ev = g.play('toco', 'toco');
  assert.equal(order(ev), 'A');
  assert.equal(g.state.phase, 'replace');
  assert.equal(g.state.turn, 1);
  assert.deepEqual(g.engine.legalActions(g.state, 'A'), []);
  assert.deepEqual(g.engine.legalActions(g.state, 'B'), [{type: 'replace', side: 'B', turn: 1, to: 'b2'}]);
  g.play(null, '>b2');
  assert.equal(g.state.turn, 2);
  assert.equal(g.on('B').id, 'b2');
});

test('golpe contra quem já caiu no mesmo turno falha e gasta PP; preparo próprio funciona', () => {
  const g = battle([fast('a', ['curto'], {hp: 4}), mon('a2', ['nada'])], mon('b', ['toco', 'afia'], {hp: 900}));
  for (let i = 0; i < 5; i++) g.play('curto', 'afia');
  const s = structuredClone(g.state);
  s.sides[0].team[0].hp = 1;
  g.state = s;
  const ev = g.play('struggle', 'toco');
  assert.deepEqual(only(ev, 'failed').map((e) => e.reason), ['no-target']);
  assert.equal(g.on('B').moves[0].pp, 9);
  assert.equal(g.state.phase, 'replace');
  g.state = s;
  assert.equal(only(g.play('struggle', 'afia'), 'stage').length, 1, 'preparo próprio não precisa de alvo');
});
