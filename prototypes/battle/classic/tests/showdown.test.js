/* Lutas já comparadas com o Pokémon Showdown, guardadas com o que ele mostrou em cada passo: quem está em campo, HP, condição,
   PP, estágios, confusão e o fim. Aqui os mesmos sorteios são entregues ao núcleo, e cada passo precisa sair igual.
   Geradas por tools/compare-showdown.mjs; nenhum código do Showdown está aqui. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattleEngine} from '../index.js';
import {catalogFromDojo} from '../adapters/dojo-data.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const catalog = catalogFromDojo(read('../../../../dojo/data.json'));
const SHORT = {paralysis: 'par', burn: 'brn', poison: 'psn'};
const STAGES = ['attack', 'defense', 'special-attack', 'special-defense', 'speed', 'accuracy', 'evasion'];

function look(state) {
  const out = [];
  for (const side of state.sides) {
    const active = side.team[side.active];
    out.push(['em campo', active.id]);
    for (const m of side.team) out.push([m.id, m.hp, m.hp && m.status ? SHORT[m.status] : null, ...m.moves.map((x) => x.pp)]);
    if (active.hp) out.push(['estágios', ...STAGES.map((k) => side.field.stages[k]), side.field.confusion]);
  }
  out.push(['fim', state.phase === 'over', state.result?.winner ?? null]);
  return out;
}

for (const rules of ['champions', 'mainline9']) {
  const file = read(`../fixtures/showdown-${rules}.json`);
  test(`${rules}: ${file.battles.length} lutas iguais ao Showdown em cada passo`, () => {
    assert.equal(file.rules, rules);
    let draws = [];
    const random = {id: 'guardado', start: () => 0, roll(state, n, label) {
      const [l, size, value] = draws.shift() ?? [];
      assert.deepEqual([label, n], [l, size]);
      return {value, state};
    }};
    const engine = createBattleEngine({catalog, rules, random});
    for (const [b, {sides, pp, steps}] of file.battles.entries()) {
      let state = structuredClone(engine.start({seed: 0, sides: sides.map((team, s) => ({id: 'AB'[s], team}))}).state);
      state.sides.forEach((side, s) => side.team.forEach((m, i) => m.moves.forEach((x, j) => { x.pp = pp[s][i][j]; })));
      for (const [i, step] of steps.entries()) {
        draws = step.draws.map((d) => [...d]);
        for (const [s, word] of step.do.entries()) if (word) {
          const {turn, phase} = state;
          const action = word[0] === '>' ? {type: phase === 'replace' ? 'replace' : 'switch', side: 'AB'[s], turn, to: word.slice(1)} : {type: 'move', side: 'AB'[s], turn, move: word};
          const r = engine.reduce(state, action);
          assert.ok(r.ok, `luta ${b}, passo ${i}: ${r.reason}`);
          for (const e of r.events) assert.ok(e.type !== 'damage' || e.amount > 0, 'dano zero não é dano');
          state = r.state;
        }
        assert.deepEqual(look(state), step.showdown, `luta ${b}, passo ${i}`);
        assert.equal(draws.length, 0, `luta ${b}, passo ${i}: sobrou sorteio`);
      }
    }
  });
}
