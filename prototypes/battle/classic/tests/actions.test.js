import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SetupError, createBattleEngine, mulberry32} from '../index.js';
import {catalog} from '../fixtures/synthetic.js';
import {STATS, battle, mon} from './helpers.js';

const engine = createBattleEngine({catalog, rules: 'champions'});
const sides = (a, b) => [{id: 'A', team: [a].flat()}, {id: 'B', team: [b].flat()}];
const codes = (setup) => engine.problemsOf(setup).map((p) => `${p.path}:${p.code}`);

test('time só entra com espécie, golpe e repertório do catálogo', () => {
  const ok = mon('b', ['toco']);
  const one = (member) => codes({seed: 1, sides: sides(member, ok)});
  assert.deepEqual(one(mon('a', ['toco'])), []);
  assert.deepEqual(one(mon('a', ['toco'], {species: 'dragao'})), ['sides.0.team.0.species:unknown-species']);
  assert.deepEqual(one(mon('a', ['toco'], {species: 'constructor'})), ['sides.0.team.0.species:unknown-species']);
  assert.deepEqual(one(mon('a', ['voar'])), ['sides.0.team.0.moves.0:unknown-move']);
  assert.deepEqual(one(mon('a', ['brasa'], {species: 'estreito'})), ['sides.0.team.0.moves.0:not-in-learnset']);
  assert.deepEqual(one(mon('a', ['espelho'], {species: 'estreito'})), ['sides.0.team.0.moves.0:unsupported-move']);
  assert.deepEqual(one(mon('a', ['toco', 'toco'])), ['sides.0.team.0.moves:repeated-move']);
  assert.deepEqual(one(mon('a', [])), ['sides.0.team.0.moves:bad-moves']);
  assert.deepEqual(one(mon('a', ['toco', 'nada', 'afia', 'brasa', 'onda'])), ['sides.0.team.0.moves:bad-moves']);
  assert.deepEqual(one({...mon('a', ['toco']), stats: {...STATS, hp: 0}}), ['sides.0.team.0.stats:bad-stats']);
  assert.deepEqual(one({...mon('a', ['toco']), stats: {...STATS, sorte: 3}}), ['sides.0.team.0.stats:bad-stats']);
  assert.deepEqual(one(mon('a', ['toco'], {level: 0})), ['sides.0.team.0.level:bad-level']);
  assert.deepEqual(one(mon('a', ['toco'], {level: 100})), []);
  assert.deepEqual(one(mon('a', ['toco'], {level: 101})), ['sides.0.team.0.level:bad-level']);
  assert.deepEqual(one(mon('a', ['toco'], {speed: 9999})), []);
  assert.deepEqual(one(mon('a', ['toco'], {speed: 10000})), ['sides.0.team.0.stats:bad-stats']);
  assert.deepEqual(one({...mon('a', ['toco']), item: 'x'}), ['sides.0.team.0.item:unknown-field'], 'item não é ignorado em silêncio');
});

test('montagem ruim lança com todos os problemas', () => {
  assert.ok(codes(null).length && codes({seed: 1, sides: []}).length);
  assert.ok(codes({seed: -1, sides: sides(mon('a', ['toco']), mon('b', ['toco']))}).includes('seed:bad-seed'));
  assert.ok(codes({seed: 1, sides: sides([], mon('b', ['toco']))}).includes('sides.0.team:bad-team-size'));
  const many = (n) => Array.from({length: n}, (_, i) => mon(`a${i}`, ['toco']));
  assert.deepEqual(codes({seed: 1, sides: sides(many(6), mon('b', ['toco']))}), []);
  assert.deepEqual(codes({seed: 1, sides: sides(many(7), mon('b', ['toco']))}), ['sides.0.team:bad-team-size']);
  assert.deepEqual(codes({seed: 1, sides: [null, {id: 'B', team: many(1)}]}), ['sides.0:bad-side']);
  assert.ok(codes({seed: 1, sides: sides([mon('a', ['toco']), mon('a', ['toco'])], mon('b', ['toco']))}).includes('sides.0.team:repeated-id'));
  assert.ok(codes({seed: 1, sides: [{id: 'A', team: [mon('a', ['toco'])]}, {id: 'A', team: [mon('b', ['toco'])]}]}).includes('sides:repeated-id'));
  assert.throws(() => engine.start({seed: 1.5, sides: sides(mon('a', ['voar']), mon('b', ['toco']))}), (e) => e instanceof SetupError && e.problems.length === 2);
});

test('a batalha abre com os dois em campo e o turno 1', () => {
  const {events} = engine.start({seed: 1, sides: sides(mon('a', ['toco']), mon('b', ['toco']))});
  assert.deepEqual(events.map((e) => [e.type, e.side ?? e.turn]), [['switch', 'A'], ['switch', 'B'], ['turn', 1]]);
});

test('ação fora de hora é recusada com o motivo e não muda nada', () => {
  const g = battle([mon('a1', ['toco']), mon('a2', ['toco'])], [mon('b1', ['toco'], {hp: 1, speed: 1}), mon('b2', ['toco'])]);
  const why = (action) => {
    const before = JSON.stringify(g.state);
    const r = g.engine.reduce(g.state, action);
    assert.equal(r.ok, false, JSON.stringify(action));
    assert.equal(r.state, g.state);
    assert.deepEqual([r.events, r.draws, JSON.stringify(g.state)], [[], [], before]);
    return r.reason;
  };
  const a = {type: 'move', side: 'A', turn: 1, move: 'toco'};
  assert.equal(why({...a, turn: 0}), 'wrong-turn');
  assert.equal(why({...a, turn: 2}), 'wrong-turn');
  assert.equal(why({...a, turn: '1'}), 'wrong-turn');
  assert.equal(why({...a, side: 'C'}), 'unknown-side');
  assert.equal(why({...a, move: 'brasa'}), 'unknown-move');
  assert.equal(why({...a, type: 'dance'}), 'bad-action');
  assert.equal(why({...a, type: 'toString'}), 'bad-action');
  assert.equal(why({...a, alvo: 'b2'}), 'bad-action');
  for (const junk of [null, undefined, 3, 'move', [], {}]) assert.equal(why(junk), 'bad-action');
  assert.equal(why({type: 'switch', side: 'A', turn: 1, to: 'a1'}), 'already-active');
  assert.equal(why({type: 'switch', side: 'A', turn: 1, to: 'b2'}), 'unknown-pokemon');
  assert.equal(why({type: 'replace', side: 'A', turn: 1, to: 'a2'}), 'wrong-phase');

  g.send(a);
  assert.equal(why(a), 'already-chosen', 'o mesmo clique duas vezes');
  assert.equal(why({type: 'switch', side: 'A', turn: 1, to: 'a2'}), 'already-chosen', 'não dá para mudar de ideia');
  g.send({...a, side: 'B'});

  assert.equal(g.state.phase, 'replace');
  assert.equal(why(a), 'wrong-phase');
  assert.equal(why({type: 'switch', side: 'B', turn: 1, to: 'b2'}), 'wrong-phase');
  assert.equal(why({type: 'replace', side: 'A', turn: 1, to: 'a2'}), 'not-your-choice');
  assert.equal(why({type: 'replace', side: 'B', turn: 1, to: 'b1'}), 'already-active');
  g.send({type: 'replace', side: 'B', turn: 1, to: 'b2'});
  assert.equal(why(a), 'wrong-turn', 'ação do turno passado que chegou atrasada');
  assert.equal(why({type: 'switch', side: 'B', turn: 2, to: 'b1'}), 'fainted');
});

test('Struggle só quando todos os golpes acabaram, e não quando acabou um', () => {
  const g = battle(mon('a', ['curto', 'toco']), mon('b', ['nada'], {hp: 9000}));
  for (let i = 0; i < 5; i++) g.play('curto', 'nada');
  const why = (move) => g.engine.reduce(g.state, {type: 'move', side: 'A', turn: 6, move}).reason;
  assert.deepEqual([why('struggle'), why('curto'), why('toco')], ['has-pp', 'no-pp', undefined]);
});

test('a escolha de um lado não aparece em evento até os dois escolherem', () => {
  const g = battle(mon('a', ['toco']), mon('b', ['toco']));
  const ev = g.send({type: 'move', side: 'A', turn: 1, move: 'toco'});
  assert.deepEqual(ev, [{type: 'chosen', side: 'A'}]);
});

test('estado recebido não é alterado, e o devolvido é congelado', () => {
  const g = battle(mon('a', ['toco']), mon('b', ['toco']));
  const mutable = JSON.parse(JSON.stringify(g.state));
  const before = JSON.stringify(mutable);
  const r = g.engine.reduce(mutable, {type: 'move', side: 'A', turn: 1, move: 'toco'});
  assert.equal(JSON.stringify(mutable), before);
  assert.throws(() => { r.state.sides[0].team[0].hp = 1; }, TypeError);
});

test('estado de outra regra, outro catálogo ou qualquer coisa é recusado', () => {
  const setup = {seed: 1, sides: sides(mon('a', ['toco']), mon('b', ['toco']))};
  const {state} = engine.start(setup);
  const action = {type: 'move', side: 'A', turn: 1, move: 'toco'};
  const other = createBattleEngine({catalog, rules: 'mainline9'});
  const changed = structuredClone(catalog);
  changed.moves.toco.power = 45;
  const newer = createBattleEngine({catalog: changed, rules: 'champions'});
  for (const e of [other, newer]) assert.equal(e.reduce(state, action).reason, 'bad-state');
  for (const junk of [null, 1, {}, []]) assert.equal(engine.reduce(junk, action).reason, 'bad-state');
  assert.deepEqual(other.legalActions(state, 'A'), []);
});

test('tudo que legalActions oferece é aceito', () => {
  const g = battle([mon('a1', ['toco', 'curto']), mon('a2', ['nada'])], mon('b', ['toco']));
  const offered = g.engine.legalActions(g.state, 'A');
  assert.deepEqual(offered.map((x) => x.move ?? `>${x.to}`), ['toco', 'curto', '>a2']);
  for (const x of offered) assert.equal(g.engine.reduce(g.state, x).ok, true);
});

test('sorteador que devolve valor fora da faixa é erro do host, não resultado', () => {
  const broken = createBattleEngine({catalog, rules: 'champions', random: {id: 'torto', start: () => 0, roll: (state, n) => ({value: n, state})}});
  const {state} = broken.start({seed: 1, sides: sides(mon('a', ['toco']), mon('b', ['toco']))});
  const one = broken.reduce(state, {type: 'move', side: 'A', turn: 1, move: 'toco'});
  assert.throws(() => broken.reduce(one.state, {type: 'move', side: 'B', turn: 1, move: 'toco'}), RangeError);
});

test('PP: base na regra principal, 8, 12, 16 ou 20 no Champions', () => {
  const pp = (rules, move) => { const e = createBattleEngine({catalog, rules}); return e.start({seed: 1, sides: sides(mon('a', [move]), mon('b', ['toco']))}).state.sides[0].team[0].moves[0].maxPp; };
  assert.deepEqual(['curto', 'toco'].map((m) => pp('mainline9', m)), [5, 10]);
  assert.deepEqual(['curto', 'toco'].map((m) => pp('champions', m)), [8, 12]);
});

test('mulberry32: cada valor de um dado de 6 sai perto de um sexto, e a semente manda', () => {
  const counts = Array(6).fill(0);
  let state = mulberry32.start(7);
  for (let i = 0; i < 60000; i++) { const r = mulberry32.roll(state, 6); state = r.state; counts[r.value]++; }
  for (const c of counts) assert.ok(c > 9600 && c < 10400, counts.join());
  assert.deepEqual(mulberry32.roll(5, 100), mulberry32.roll(5, 100));
});
