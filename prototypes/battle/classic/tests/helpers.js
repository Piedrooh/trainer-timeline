import assert from 'node:assert/strict';
import {createBattleEngine} from '../index.js';
import {catalog} from '../fixtures/synthetic.js';

/* Sorteio combinado: cada teste diz só os valores que importam, na ordem. Sem combinar, tudo acerta,
   nada é crítico, o dano é o máximo, ninguém trava e nenhum efeito secundário com chance pega. */
const CALM = {accuracy: 0, critical: 23, damage: 0, effect: 99, paralysis: 7, 'confusion-hit': 99, 'confusion-damage': 0, 'confusion-turns': 3, protect: 1, 'speed-tie': 0};
export function planned(plan = {}) {
  const left = structuredClone(plan);
  return {id: 'combinado', start: () => 0, left,
    roll: (state, n, label) => {
      const value = left[label]?.length ? left[label].shift() : Math.min(CALM[label], n - 1);
      return {value, state: state + 1};
    }};
}

export const STATS = {hp: 200, attack: 100, defense: 100, 'special-attack': 100, 'special-defense': 100, speed: 100};
export const mon = (id, moves, {species = 'comum', level = 50, ...stats} = {}) => ({id, species, level, moves, stats: {...STATS, ...stats}});

/* Uma batalha com atalhos: play('toco', 'nada') joga um turno; '>x' troca para x. Recusa vira erro do teste. */
export function battle(a, b, {plan, rules = 'mainline9', seed = 1, data = catalog, random} = {}) {
  const engine = createBattleEngine({catalog: data, rules, random: random ?? planned(plan)});
  const first = engine.start({seed, sides: [{id: 'A', team: [a].flat()}, {id: 'B', team: [b].flat()}]});
  const game = {engine, state: first.state, events: [], actions: [], setup: {seed, sides: [{id: 'A', team: [a].flat()}, {id: 'B', team: [b].flat()}]},
    send(action) {
      const r = engine.reduce(game.state, action);
      assert.equal(r.ok, true, `${JSON.stringify(action)}: ${r.reason}`);
      game.state = r.state;
      game.events.push(...r.events);
      game.actions.push(action);
      return r.events;
    },
    play(x, y) {
      const out = [];
      for (const [side, word] of [['A', x], ['B', y]]) if (word) {
        const {turn, phase} = game.state;
        const action = word[0] === '>' ? {type: phase === 'replace' ? 'replace' : 'switch', side, turn, to: word.slice(1)} : {type: 'move', side, turn, move: word};
        out.push(...game.send(action));
      }
      return out;
    },
    on: (side) => { const s = game.state.sides[side === 'A' ? 0 : 1]; return s.team[s.active]; },
    field: (side) => game.state.sides[side === 'A' ? 0 : 1].field};
  return game;
}
export const only = (events, type) => events.filter((e) => e.type === type);
export const order = (events) => only(events, 'move').map((e) => e.side).join('');
