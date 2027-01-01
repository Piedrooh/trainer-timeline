import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattleEngine, mulberry32} from '../index.js';
import {catalog, moves} from '../fixtures/synthetic.js';
import {mon} from './helpers.js';

/* Lutas inteiras ao acaso. O roteiro usa um sorteio próprio; o da luta vem da semente dela. */
function dice(seed) {
  let state = mulberry32.start(seed);
  return (n) => { const r = mulberry32.roll(state, n); state = r.state; return r.value; };
}
const usable = Object.keys(moves).filter((id) => !moves[id].unsupported);
const kinds = Object.keys(catalog.species).filter((id) => id !== 'estreito');
function team(pick, tag) {
  return Array.from({length: 1 + pick(6)}, (_, i) => {
    const own = [];
    while (own.length < 1 + pick(4)) { const m = usable[pick(usable.length)]; if (!own.includes(m)) own.push(m); }
    return mon(`${tag}${i}`, own, {species: kinds[pick(kinds.length)], hp: 60 + pick(200), attack: 40 + pick(160), speed: 40 + 20 * pick(6), level: 1 + pick(100)});
  });
}

function wander(engine, seed, check = () => {}) {
  const pick = dice(seed + 5000);
  const setup = {seed, sides: [{id: 'A', team: team(pick, 'a')}, {id: 'B', team: team(pick, 'b')}]};
  let {state} = engine.start(setup);
  const actions = [];
  const events = [];
  while (state.phase !== 'over') {
    assert.ok(actions.length < 5000, 'a luta não acaba');
    const side = pick(2) ? 'A' : 'B';
    const legal = engine.legalActions(state, side);
    if (!legal.length) { assert.ok(engine.legalActions(state, side === 'A' ? 'B' : 'A').length, 'ninguém pode agir e a luta não acabou'); continue; }
    const action = legal[pick(legal.length)];
    const r = engine.reduce(state, action);
    assert.ok(r.ok, r.reason);
    check(state, r);
    state = r.state;
    actions.push(action);
    events.push(...r.events);
  }
  return {setup, actions, state, events};
}

for (const rules of ['champions', 'mainline9']) {
  const engine = createBattleEngine({catalog, rules});

  test(`${rules}: 300 lutas ao acaso terminam, sem número impossível`, () => {
    const reasons = {};
    for (let seed = 1; seed <= 300; seed++) {
      const {state, events} = wander(engine, seed, (before, {state: now}) => {
        for (const [s, side] of now.sides.entries()) {
          for (const [i, m] of side.team.entries()) {
            assert.ok(Number.isInteger(m.hp) && m.hp >= 0 && m.hp <= before.sides[s].team[i].hp, 'HP inteiro, e sem cura ele só desce');
            for (const [j, x] of m.moves.entries()) assert.ok(x.pp >= 0 && before.sides[s].team[i].moves[j].pp - x.pp <= 1);
          }
          for (const v of Object.values(side.field.stages)) assert.ok(v >= -6 && v <= 6);
          if (now.phase === 'choose') assert.ok(side.team[side.active].hp > 0, 'turno começa com os dois de pé');
        }
      });
      const standing = state.sides.map((side) => side.team.some((m) => m.hp > 0));
      const win = state.sides.findIndex((side) => side.id === state.result.winner);
      assert.ok(!standing[1 - win], 'quem perdeu não tem ninguém de pé');
      assert.equal(events.filter((e) => e.type === 'end').length, 1);
      reasons[state.result.winner] = (reasons[state.result.winner] ?? 0) + 1;
    }
    assert.ok(reasons.A > 50 && reasons.B > 50, JSON.stringify(reasons));
  });

  test(`${rules}: replay repete estado e eventos, também depois de passar por JSON`, () => {
    for (let seed = 1; seed <= 60; seed++) {
      const {setup, actions, state, events} = wander(engine, seed);
      const saved = JSON.parse(JSON.stringify(engine.record(setup, actions)));
      const again = createBattleEngine({catalog: structuredClone(catalog), rules}).replay(saved);
      assert.equal(again.ok, true, again.reason);
      assert.deepEqual(again.state, state);
      assert.deepEqual(again.events.slice(3), events, 'os três primeiros são as entradas e o turno 1');
    }
  });
}

const engine = createBattleEngine({catalog, rules: 'champions'});

test('pausar no meio, guardar como JSON e continuar dá o mesmo fim', () => {
  const {setup, actions, state} = wander(engine, 9);
  let now = engine.start(setup).state;
  for (const action of actions) now = JSON.parse(JSON.stringify(engine.reduce(now, action).state));
  assert.equal(engine.digest(now), engine.digest(state));
});

test('a ordem em que os dois escolhem não muda a luta', () => {
  const setup = {seed: 77, sides: [{id: 'A', team: [mon('a', ['toco'])]}, {id: 'B', team: [mon('b', ['toco'])]}]};
  const run = (flip) => { let {state} = engine.start(setup); while (state.phase !== 'over') for (const side of flip ? ['B', 'A'] : ['A', 'B']) { const [x] = engine.legalActions(state, side); if (x) state = engine.reduce(state, x).state; } return engine.digest(state); };
  assert.equal(run(false), run(true));
});

test('registro mexido, de outra regra ou de outro catálogo é recusado', () => {
  const {setup, actions} = wander(engine, 3);
  const rec = engine.record(setup, actions);
  assert.equal(engine.replay(rec).ok, true);
  const why = (change) => engine.replay({...structuredClone(rec), ...change}).reason;
  assert.equal(why({rules: 'mainline9'}), 'other-rules');
  assert.equal(why({catalog: 'x'}), 'other-catalog');
  assert.equal(why({random: 'x'}), 'other-random');
  assert.equal(why({v: 2}), 'other-version');
  assert.equal(why({setup: {...structuredClone(setup), seed: 4}, actions: actions.slice(0, 1)}), 'other-ending');
  assert.equal(why({actions: actions.slice(0, -1)}), 'other-ending');
  assert.equal(why({actions: [...actions, actions[0]]}), 'battle-over');
  assert.equal(why({actions: [{}]}), 'bad-action');
  assert.equal(why({setup: null}), 'bad-record');
  assert.equal(engine.replay(null).reason, 'bad-record');
  assert.throws(() => engine.record(setup, [{type: 'move'}]), TypeError);
});
