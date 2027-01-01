/* Os dados de verdade do repositório, só para leitura: dojo/data.json da base congelada. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattleEngine, mulberry32} from '../index.js';
import {catalogFromDojo, level50Stats, memberFromDojo} from '../adapters/dojo-data.js';
import {only, planned} from './helpers.js';

const data = JSON.parse(readFileSync(new URL('../../../../dojo/data.json', import.meta.url)));
const catalog = catalogFromDojo(data);
const engine = createBattleEngine({catalog, rules: 'champions'});
const member = (id, species, moves, nature) => memberFromDojo(data, {id, species, moves, nature});
const MINUN = '312';
const GARCHOMP = '445';
const GYARADOS = '130';
const MAGIKARP = '129';

test('o catálogo inteiro é aceito: 1.090 espécies e formas, 46 golpes, 3 deles recusados', () => {
  assert.equal(Object.keys(engine.catalog.species).length, 1090);
  assert.equal(Object.keys(engine.catalog.moves).length, 46);
  assert.deepEqual(Object.entries(engine.catalog.moves).filter(([, m]) => m.unsupported).map(([id]) => id), ['transform', 'sketch', 'teleport']);
  const stuck = Object.values(engine.catalog.species).filter((s) => s.learnset.every((m) => engine.catalog.moves[m].unsupported)).map((s) => s.name);
  assert.deepEqual(stuck.sort(), ['Ditto', 'Smeargle']);
});

test('golpe novo na fonte sem descrição de efeito não vira palpite', () => {
  const extra = structuredClone(data);
  extra.moves.tackle.effect = null;
  assert.throws(() => catalogFromDojo(extra), /tackle/);
  const sleepy = structuredClone(data);
  Object.assign(sleepy.moves.tackle.effect, {ailment: 'sleep', ailmentChance: 30});
  assert.throws(() => createBattleEngine({catalog: catalogFromDojo(sleepy), rules: 'champions'}), /unsupported-status/);
});

test('atributos no nível 50 com IV 31 batem com a tabela do DOJO-BALANCE-V3', () => {
  assert.deepEqual(Object.values(level50Stats(data.species[MINUN])), [135, 60, 70, 95, 105, 115]);
  assert.deepEqual(Object.values(level50Stats(data.species[GARCHOMP])), [183, 150, 115, 100, 105, 122]);
  assert.deepEqual(Object.values(level50Stats(data.species[MAGIKARP])), [95, 30, 75, 35, 40, 100]);
  const jolly = level50Stats(data.species[GARCHOMP], 'Jolly');
  assert.deepEqual([jolly.speed, jolly['special-attack'], jolly.attack], [134, 90, 150]);
  assert.equal(level50Stats(data.species['292']).hp, 1);
});

test('espécie que depende do que não existe aqui fica no catálogo, com o motivo, e não entra em time', () => {
  const out = Object.entries(engine.catalog.species).filter(([, s]) => s.unsupported);
  assert.deepEqual(out.map(([id, s]) => [id, s.name]), [['132', 'Ditto'], ['235', 'Smeargle'], ['292', 'Shedinja'], ['fix:wishiwashi', 'Wishiwashi']]);
  for (const [id, s] of out) {
    assert.match(s.unsupported, /não existem? neste núcleo$/);
    assert.deepEqual([s.types, s.learnset], [data.species[id].types, data.species[id].learnset.map((m) => m.id)], 'os dados seguem como vieram');
    const setup = {seed: 1, sides: [{id: 'A', team: [member('a', id, [s.learnset[0]])]}, {id: 'B', team: [member('b', MINUN, ['protect'])]}]};
    assert.deepEqual(engine.problemsOf(setup), [{path: 'sides.0.team.0.species', code: 'unsupported-species'}]);
  }
  /* A forma sozinha do Wishiwashi, e quem só perde uma habilidade, continuam entrando. */
  for (const id of ['746', '94', '289']) assert.equal(engine.catalog.species[id].unsupported, undefined);
});

/* Faixa de dano de um golpe, com o pior e o melhor sorteio e sem crítico. */
function range(attacker, move, defender, before = []) {
  return [15, 0].map((roll) => {
    const e = createBattleEngine({catalog, rules: 'champions', random: planned({damage: Array(9).fill(roll)})});
    let {state} = e.start({seed: 1, sides: [{id: 'A', team: [member('a', attacker, [...before, move])]}, {id: 'B', team: [member('b', defender, ['protect', 'tackle', 'splash'].filter((m) => catalog.species[defender].learnset.includes(m)).slice(0, 1))]}]});
    let hit;
    for (const mine of [...before, move]) {
      const foe = state.sides[1].team[0].moves[0].id;
      /* O alvo fica com HP de sobra para o dano aparecer inteiro; e, se só tem Protect, ele já o gastou. */
      const s = structuredClone(state);
      Object.assign(s.sides[1].team[0], {hp: 9999});
      s.sides[1].team[0].stats.hp = 9999;
      if (foe === 'protect') s.sides[1].team[0].moves[0].pp = 0;
      state = e.reduce(s, {type: 'move', side: 'A', turn: s.turn, move: mine}).state;
      const r = e.reduce(state, e.legalActions(state, 'B')[0]);
      state = r.state;
      hit = only(r.events, 'damage').find((x) => x.side === 'B' && x.cause === 'move')?.amount;
    }
    return hit;
  });
}

test('dano bate com os exemplos calculados à parte no DOJO-BALANCE-V3', () => {
  assert.deepEqual(range(GARCHOMP, 'earthquake', MINUN), [242, 288]);
  assert.deepEqual(range(GARCHOMP, 'dragon-claw', MINUN), [97, 115]);
  assert.deepEqual(range(MINUN, 'alluring-voice', GARCHOMP), [56, 66]);
  assert.deepEqual(range(MINUN, 'alluring-voice', GARCHOMP, ['nasty-plot']), [110, 130]);
  assert.deepEqual(range(MINUN, 'thunderbolt', GYARADOS), [168, 196]);
});

test('Elétrico não faz nada em Garchomp, e Magikarp não ganha golpe que não aprende', () => {
  const start = (moves) => engine.start({seed: 1, sides: [{id: 'A', team: [member('a', MINUN, moves)]}, {id: 'B', team: [member('b', GARCHOMP, ['protect'])]}]}).state;
  let state = engine.reduce(start(['thunderbolt']), {type: 'move', side: 'A', turn: 1, move: 'thunderbolt'}).state;
  for (let i = 0; i < 2; i++) state = engine.reduce(state, {type: 'move', side: i ? 'A' : 'B', turn: 1, move: 'protect'}).state;
  const two = engine.reduce(state, {type: 'move', side: 'A', turn: 2, move: 'thunderbolt'}).state;
  const r = engine.reduce(two, {type: 'move', side: 'B', turn: 2, move: 'protect'});
  assert.equal(r.state.sides[1].team[0].hp, 183);
  const problems = engine.problemsOf({seed: 1, sides: [{id: 'A', team: [member('a', MAGIKARP, ['hydro-pump'])]}, {id: 'B', team: [member('b', MINUN, ['protect'])]}]});
  assert.deepEqual(problems.map((p) => p.code), ['not-in-learnset']);
  assert.throws(() => start(['earthquake']), /not-in-learnset/);
});

test('Champions: PP de cada golpe do catálogo é 8, 12, 16 ou 20, e Protect tem 8', () => {
  const pp = {};
  for (const [id, s] of Object.entries(catalog.species)) for (const move of s.learnset) if (!(move in pp) && !catalog.moves[move].unsupported) {
    pp[move] = engine.start({seed: 1, sides: [{id: 'A', team: [member('a', id, [move])]}, {id: 'B', team: [member('b', MINUN, ['protect'])]}]}).state.sides[0].team[0].moves[0].maxPp;
  }
  assert.equal(Object.keys(pp).length, 43);
  assert.deepEqual([...new Set(Object.values(pp))].sort((a, b) => a - b), [8, 12, 16, 20]);
  assert.deepEqual([pp.protect, pp['hydro-pump'], pp.psychic, pp['dragon-claw'], pp.tackle], [8, 8, 12, 16, 20]);
});

test('toda espécie suportada luta até o fim no nível 50', () => {
  let rng = mulberry32.start(50);
  const pick = (n) => { const r = mulberry32.roll(rng, n); rng = r.state; return r.value; };
  const ids = Object.keys(catalog.species).filter((id) => !catalog.species[id].unsupported);
  assert.equal(ids.length, 1086);
  for (const [i, id] of ids.entries()) {
    const four = (key) => { const own = catalog.species[key].learnset.filter((m) => !catalog.moves[m].unsupported); const out = []; while (out.length < Math.min(4, own.length)) { const m = own[pick(own.length)]; if (!out.includes(m)) out.push(m); } return out; };
    const foe = ids[(i * 7 + 3) % ids.length];
    let {state} = engine.start({seed: i, sides: [{id: 'A', team: [member('a', id, four(id))]}, {id: 'B', team: [member('b', foe, four(foe))]}]});
    for (let n = 0; state.phase !== 'over'; n++) {
      assert.ok(n < 2000, `${id} contra ${foe} não acaba`);
      for (const side of ['A', 'B']) { const legal = engine.legalActions(state, side); if (legal.length) state = engine.reduce(state, legal[pick(legal.length)]).state; }
    }
    assert.equal(state.result.reason, 'faint');
  }
});
