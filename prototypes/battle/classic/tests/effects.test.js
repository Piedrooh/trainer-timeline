import {test} from 'node:test';
import assert from 'node:assert/strict';
import {battle, mon, only, order} from './helpers.js';

const hits = (events) => only(events, 'damage').filter((e) => e.cause === 'move').map((e) => e.amount);
const slow = {speed: 10};

test('dano de referência: nível 50, 100 contra 100, poder 40, com e sem bônus de mesmo tipo', () => {
  /* floor(22 * 40 * 100 / 100 / 50) + 2 = 19; com mesmo tipo, 28,5 desce para 28. */
  const g = battle(mon('a', ['toco']), mon('b', ['toco'], {species: 'peixe', ...slow}), {plan: {damage: [0, 0, 15, 15]}});
  assert.deepEqual(hits(g.play('toco', 'toco')), [28, 19]);
  assert.deepEqual(hits(g.play('toco', 'toco')), [24, 16], 'pior sorteio, 85%');
});

test('super efetivo dobra, duplo quadruplica, resistido corta e imune não causa nada', () => {
  const against = (move, species) => {
    const g = battle(mon('a', [move], {species: 'comum'}), mon('b', ['nada'], {species, ...slow}));
    return g.play(move, 'nada');
  };
  const plain = hits(against('faisca', 'comum'))[0];
  assert.equal(plain, 28);
  assert.deepEqual(hits(against('faisca', 'peixe')), [56]);
  assert.deepEqual(hits(against('faisca', 'gaivota')), [112]);
  assert.deepEqual(hits(against('faisca', 'pilha')), [14]);
  const immune = against('faisca', 'vulcao');
  assert.deepEqual(hits(immune), []);
  assert.equal(only(immune, 'immune').length, 1);
  assert.equal(only(against('tremor', 'gaivota'), 'immune').length, 1);
});

test('imune gasta PP e não sorteia nada', () => {
  const g = battle(mon('a', ['tremor']), mon('b', ['nada'], {species: 'gaivota', ...slow}));
  const before = g.state.rng;
  g.play('tremor', 'nada');
  assert.equal(g.on('A').moves[0].pp, 9);
  assert.equal(g.state.rng, before);
});

test('crítico vale 1,5 e ignora ataque baixo de quem bate e defesa alta de quem apanha', () => {
  const g = battle(mon('a', ['toco', 'nada']), mon('b', ['assusta', 'nada'], {species: 'peixe', ...slow}), {plan: {critical: [23, 0]}});
  g.play('nada', 'assusta');
  assert.equal(g.field('A').stages.attack, -2);
  assert.deepEqual(hits(g.play('toco', 'nada')), [15], 'ataque 50: floor(22 * 40 * 50 / 100 / 50) + 2 = 10, com mesmo tipo 15');
  assert.deepEqual(hits(g.play('toco', 'nada')), [42], 'ataque 100: 19, crítico 28, com mesmo tipo 42');
});

test('estágios param em +6 e -6 e avisam mudança zero', () => {
  const g = battle(mon('a', ['afia']), mon('b', ['nada']));
  for (let i = 0; i < 3; i++) g.play('afia', 'nada');
  const [e] = only(g.play('afia', 'nada'), 'stage');
  assert.deepEqual([e.change, e.stage], [0, 6]);
});

test('precisão: erra no limite, e precisão menos evasão conta junto', () => {
  const g = battle(mon('a', ['incerto', 'nada']), mon('b', ['encolhe', 'cega', 'nada'], slow), {plan: {accuracy: [69, 70, 0, 41, 42]}});
  assert.equal(only(g.play('incerto', 'nada'), 'missed').length, 0);
  assert.equal(only(g.play('incerto', 'nada'), 'missed').length, 1);
  g.play('nada', 'encolhe');
  g.play('nada', 'cega');
  /* 70 com dois estágios para baixo: floor(70 * 3 / 5) = 42. */
  assert.equal(only(g.play('incerto', 'nada'), 'missed').length, 0);
  assert.equal(only(g.play('incerto', 'nada'), 'missed').length, 1);
});

test('paralisia: metade da velocidade, trava às vezes, e quem trava não gasta PP', () => {
  for (const [rules, n] of [['mainline9', 4], ['champions', 8]]) {
    const g = battle(mon('a', ['toco']), mon('b', ['choque', 'nada'], slow), {rules, plan: {paralysis: [0, 1]}});
    g.play('toco', 'choque');
    const pp = g.on('A').moves[0].pp;
    const r = g.engine.reduce(g.state, {type: 'move', side: 'A', turn: 2, move: 'toco'});
    const end = g.engine.reduce(r.state, {type: 'move', side: 'B', turn: 2, move: 'nada'});
    assert.equal(end.draws.find((d) => d.label === 'paralysis').n, n, `${rules}: 1 em ${n}`);
    assert.deepEqual(only(end.events, 'cannot-move').map((e) => e.reason), ['paralysis']);
    assert.equal(end.state.sides[0].team[0].moves[0].pp, pp);
  }
});

test('queimadura: 1/16 por turno e metade do dano físico, não do especial', () => {
  const g = battle(mon('a', ['toco', 'brasa']), mon('b', ['febre', 'nada'], {species: 'peixe', ...slow}));
  g.play('toco', 'febre');
  assert.equal(g.on('A').hp, 200 - 12);
  assert.deepEqual(hits(g.play('toco', 'nada')), [14]);
  assert.deepEqual(hits(g.play('brasa', 'nada')), [14], '28 pela resistência da água, sem cortar de novo');
});

test('veneno: 1/8 por turno', () => {
  const g = battle(mon('a', ['nada'], {hp: 207}), mon('b', ['toxina', 'nada']));
  g.play('nada', 'toxina');
  assert.equal(g.on('A').hp, 207 - 25);
});

test('tipos que não pegam condição, e uma condição por vez', () => {
  const tries = [['choque', 'pilha'], ['choque', 'vulcao'], ['febre', 'vulcao'], ['toxina', 'lata']];
  for (const [move, species] of tries) {
    const g = battle(mon('a', [move]), mon('b', ['nada'], {species, ...slow}));
    assert.equal(only(g.play(move, 'nada'), 'immune').length, 1, `${move} em ${species}`);
    assert.equal(g.on('B').status, null);
  }
  const g = battle(mon('a', ['toxina', 'febre']), mon('b', ['nada'], slow));
  g.play('toxina', 'nada');
  assert.deepEqual(only(g.play('febre', 'nada'), 'failed').map((e) => e.reason), ['has-status']);
  assert.equal(g.on('B').status, 'poison');
});

test('confusão: dura de 2 a 5, pode bater em si, e acaba sem perder a vez', () => {
  const g = battle(mon('a', ['toco']), mon('b', ['tontura', 'nada'], {speed: 200}), {plan: {'confusion-turns': [0], 'confusion-hit': [32]}});
  const ev = g.play('toco', 'tontura');
  assert.deepEqual(only(ev, 'damage').map((e) => [e.side, e.cause, e.amount]), [['A', 'confusion', 19]], 'poder 40, sem bônus de tipo');
  assert.equal(g.on('A').moves[0].pp, 10);
  const next = g.play('toco', 'nada');
  assert.ok(only(next, 'confusion').some((e) => e.ended));
  assert.equal(only(next, 'move').filter((e) => e.side === 'A').length, 1);
});

test('recuo só pega quem ainda ia agir, e dura o turno', () => {
  const g = battle(mon('a', ['trava']), mon('b', ['toco'], slow), {plan: {effect: [29, 30]}});
  const ev = g.play('trava', 'toco');
  assert.deepEqual(only(ev, 'cannot-move').map((e) => e.reason), ['flinch']);
  assert.equal(order(ev), 'A');
  assert.equal(only(g.play('trava', 'toco'), 'cannot-move').length, 0);
  const late = battle(mon('a', ['trava'], slow), mon('b', ['toco']), {plan: {effect: [0, 99]}});
  late.play('trava', 'toco');
  assert.equal(only(late.play('trava', 'toco'), 'cannot-move').length, 0, 'não passa para o turno seguinte');
});

test('efeito secundário não atinge quem caiu', () => {
  const g = battle(mon('a', ['racha-guarda']), [mon('b', ['nada'], {hp: 1, ...slow}), mon('b2', ['nada'])]);
  assert.equal(only(g.play('racha-guarda', 'nada'), 'stage').length, 0);
});

test('Protect bloqueia golpe e praga, falha em sequência e falha se agir por último', () => {
  const g = battle(mon('a', ['escudo']), mon('b', ['toco', 'choque', 'escudo', 'nada'], slow), {plan: {protect: [0, 8, 2]}});
  assert.equal(only(g.play('escudo', 'toco'), 'protected').length, 1);
  assert.equal(only(g.play('escudo', 'choque'), 'protected').length, 1, 'segunda vez: 1 em 3, saiu');
  assert.deepEqual(only(g.play('escudo', 'toco'), 'failed').map((e) => e.reason), ['protect-streak'], 'terceira: 1 em 9, não saiu');
  assert.equal(only(g.play('escudo', 'toco'), 'protected').length, 1, 'a falha zera a conta');
  const both = battle(mon('a', ['escudo']), mon('b', ['escudo'], slow));
  assert.deepEqual(only(both.play('escudo', 'escudo'), 'failed').map((e) => [e.side, e.reason]), [['B', 'moved-last']]);
});

test('Counter e Mirror Coat devolvem o dobro do dano certo, e falham sem ele', () => {
  const g = battle(mon('a', ['troco-fisico', 'troco-especial'], {hp: 400}), mon('b', ['toco', 'faisca', 'nada'], {hp: 900}));
  assert.deepEqual(hits(g.play('troco-fisico', 'toco')), [28, 56]);
  assert.deepEqual(only(g.play('troco-fisico', 'faisca'), 'failed').map((e) => e.reason), ['nothing-to-return']);
  assert.deepEqual(hits(g.play('troco-especial', 'faisca')), [28, 56]);
  assert.deepEqual(only(g.play('troco-especial', 'nada'), 'failed').map((e) => e.reason), ['nothing-to-return'], 'dano do turno anterior não conta');
  const ghost = battle(mon('a', ['troco-fisico']), mon('b', ['susto'], {species: 'vulto'}), {});
  ghost.play('troco-fisico', 'susto');
  assert.equal(only(ghost.events, 'damage').length, 0, 'fantasma não acerta normal, nem apanha de lutador');
});

test('poder que depende da luta: HP baixo, peso do alvo e Round repetido', () => {
  const low = (hp) => { const g = battle(mon('a', ['desespero', 'nada'], {hp: 48, ...slow}), mon('b', ['toco', 'nada'], {attack: 1, species: 'peixe'}));
    const s = structuredClone(g.state); s.sides[0].team[0].hp = hp; g.state = s; return hits(g.play('desespero', 'nada'))[0]; };
  /* Poder 20, 40, 80, 100, 150 e 200, com mesmo tipo. */
  assert.deepEqual([48, 33, 32, 17, 16, 10, 9, 5, 4, 2, 1].map(low), [15, 15, 28, 28, 55, 55, 69, 69, 102, 102, 135]);
  const weigh = (species) => hits(battle(mon('a', ['laco-pesado'], {species: 'peixe'}), mon('b', ['nada'], {species, ...slow})).play('laco-pesado', 'nada'))[0];
  assert.deepEqual(['peixe', 'gaivota', 'comum', 'pilha', 'vulcao'].map(weigh), [10, 19, 28, 37, 54]);
  const g = battle(mon('a', ['coro', 'nada'], {species: 'peixe'}), mon('b', ['coro', 'nada'], {species: 'peixe', ...slow}));
  assert.deepEqual(hits(g.play('coro', 'coro')), [28, 54]);
  assert.deepEqual(hits(g.play('nada', 'coro')), [28]);
});

test('confusão condicional só pega quem subiu atributo no mesmo turno', () => {
  const g = battle(mon('a', ['castigo'], slow), mon('b', ['afia', 'nada']), {plan: {effect: [99, 99, 99]}});
  g.play('castigo', 'afia');
  assert.ok(g.field('B').confusion > 0);
  const calm = battle(mon('a', ['castigo'], slow), mon('b', ['afia', 'nada']));
  calm.play('castigo', 'nada');
  assert.equal(calm.field('B').confusion, 0);
});
