/* Entrada torta (CLASSIC-01-R1): lista com buraco, pedaço trocado, estado que não poderia existir. Nada disso lança TypeError
   nem entra em jogo: montagem ruim vira SetupError, catálogo ruim vira CatalogError, estado e registro ruins voltam com motivo. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CatalogError, LIMITS, SetupError, compileCatalog, createBattleEngine, mulberry32} from '../index.js';
import {catalog} from '../fixtures/synthetic.js';
import {battle, mon} from './helpers.js';

const engine = createBattleEngine({catalog, rules: 'champions'});
const sides = () => [{id: 'A', team: [mon('a1', ['toco', 'nada']), mon('a2', ['curto'])]}, {id: 'B', team: [mon('b1', ['toco'], {hp: 1, speed: 1}), mon('b2', ['toco'])]}];
const setup = () => ({seed: 1, sides: sides()});
const codes = (s) => engine.problemsOf(s).map((p) => `${p.path}:${p.code}`);
const hole = (list, i) => { const copy = [...list]; delete copy[i]; return copy; };

test('o caso da revisão: sides com dois buracos não começa, não tem ação e não repete', () => {
  const bad = {seed: 1, sides: new Array(2)};
  assert.deepEqual(codes(bad), ['sides.0:bad-side', 'sides.1:bad-side']);
  assert.throws(() => engine.start(bad), SetupError);
  const rec = {...engine.record(setup(), []), setup: bad};
  assert.deepEqual(engine.replay(rec), {ok: false, reason: 'bad-record'});
  const state = {...structuredClone(engine.start(setup()).state), sides: [null, null]};
  assert.deepEqual(engine.legalActions(state, 'A'), []);
  assert.equal(engine.reduce(state, {type: 'move', side: 'A', turn: 1, move: 'toco'}).reason, 'bad-state');
  assert.equal(engine.problemOfState(state), 'sides.0');
});

test('buraco em sides, team ou moves é apontado no lugar certo', () => {
  const at = (change) => { const s = setup(); change(s); return codes(s); };
  assert.deepEqual(at((s) => { s.sides = hole(s.sides, 1); }), ['sides.1:bad-side']);
  assert.deepEqual(at((s) => { s.sides[0].team = hole(s.sides[0].team, 1); }), ['sides.0.team.1:bad-member']);
  assert.deepEqual(at((s) => { s.sides[0].team = new Array(6); }).slice(0, 2), ['sides.0.team.0:bad-member', 'sides.0.team.1:bad-member']);
  assert.deepEqual(at((s) => { s.sides[1].team[0].moves = new Array(1); }), ['sides.1.team.0.moves:bad-moves']);
  assert.deepEqual(at((s) => { s.sides[0].team[0].moves = hole(['toco', 'nada'], 0); }), ['sides.0.team.0.moves:bad-moves']);
});

test('catálogo: buraco ou lista no lugar de um nome é recusado', () => {
  const at = (change) => {
    const c = structuredClone(catalog);
    change(c);
    try { compileCatalog(c); } catch (error) { assert.ok(error instanceof CatalogError, String(error)); return error.problems.map((p) => `${p.path}:${p.code}`); }
    return [];
  };
  assert.deepEqual(at((c) => { c.species.comum.types = hole(['normal', 'water'], 1); }), ['species.comum.types:bad-types']);
  assert.deepEqual(at((c) => { c.species.comum.types = ['normal', 'water', 'fire']; }), ['species.comum.types:bad-types']);
  assert.deepEqual(at((c) => { c.species.comum.types = new Array(1); }), ['species.comum.types:bad-types']);
  assert.deepEqual(at((c) => { c.species.comum.learnset = hole(['toco', 'nada'], 0); }), ['species.comum.learnset:bad-learnset']);
  assert.deepEqual(at((c) => { c.species.comum.learnset = ['toco', Symbol('x'), null]; }), ['species.comum.learnset.1:bad-move-id', 'species.comum.learnset.2:bad-move-id']);
  assert.deepEqual(at((c) => { c.moves.afia.effects = new Array(1); }), ['moves.afia.effects:bad-effects']);
  /* ['protect'] vira 'protect' quando usado como chave: passava na conferência e não fazia nada na luta. */
  assert.deepEqual(at((c) => { c.moves.escudo.effects = [{do: ['protect']}]; }), ['moves.escudo.effects.0:unknown-effect']);
  assert.deepEqual(at((c) => { c.moves.desespero.powerRule = ['low-hp']; }).slice(0, 1), ['moves.desespero.powerRule:unknown-power-rule']);
  assert.throws(() => createBattleEngine({catalog, rules: ['champions']}), TypeError);
});

test('replay: ações com buraco, ausentes ou trocadas são recusadas com motivo', () => {
  const actions = [{type: 'move', side: 'A', turn: 1, move: 'nada'}, {type: 'move', side: 'B', turn: 1, move: 'toco'}];
  const rec = structuredClone(engine.record(setup(), actions));
  assert.equal(engine.replay(rec).ok, true);
  const why = (list) => engine.replay({...rec, actions: list}).reason;
  for (const list of [hole(actions, 0), hole(actions, 1), new Array(2), new Array(2 ** 32 - 1), {length: 2}, null, undefined, 'xx']) assert.equal(why(list), 'bad-record');
  for (const junk of [null, undefined, 3, [], {}, {type: Symbol('x')}]) assert.equal(why([actions[0], junk]), 'bad-action');
  for (const list of [hole(actions, 0), undefined]) assert.throws(() => engine.record(setup(), list), /sem buracos/);
  for (const change of [(s) => { s.sides = new Array(2); }, (s) => { s.sides[0].team = new Array(3); }, (s) => { s.sides[1].team[0].moves = new Array(2); }, (s) => { delete s.sides; }]) {
    const s = setup();
    change(s);
    assert.deepEqual(engine.replay({...rec, setup: s}), {ok: false, reason: 'bad-record'});
    assert.throws(() => engine.record(s, actions), SetupError);
  }
});

/* Estados de verdade, um de cada momento da luta. */
function moments() {
  const g = battle(sides()[0].team, sides()[1].team, {rules: 'champions', random: mulberry32});
  const out = {'turno 1': g.state};
  g.play('nada', null);
  out['um já escolheu'] = g.state;
  g.play(null, 'toco');
  g.play('>a2', null);
  out['um já escolheu trocar'] = g.state;
  g.play(null, 'toco');
  while (g.state.phase === 'choose') g.play('curto', 'toco');
  out.substituto = g.state;
  out.abandono = g.engine.reduce(g.state, {type: 'forfeit', side: 'A'}).state;
  out.empate = g.engine.reduce(g.state, {type: 'time-up'}).state;
  const k = battle(mon('a1', ['toco'], {speed: 200}), mon('b1', ['toco'], {hp: 1}), {rules: 'champions', random: mulberry32});
  k.play('toco', 'toco');
  out.nocaute = k.state;
  /* Os dois lados caídos, e um já escolheu quem entra. */
  const two = battle([mon('a1', ['nada']), mon('a2', ['nada'])], [mon('b1', ['nada']), mon('b2', ['nada'])], {rules: 'champions', random: mulberry32});
  const s = structuredClone(two.state);
  for (const side of s.sides) Object.assign(side.team[0], {hp: 1, status: 'poison'});
  two.state = s;
  two.play('nada', 'nada');
  two.play('>a2', null);
  out['um já trouxe substituto'] = two.state;
  return out;
}

/* Joga até o fim com a primeira ação que der. Só precisa não lançar e acabar. */
function playOut(state) {
  for (let n = 0; state.phase !== 'over'; n++) {
    assert.ok(n < 4000, 'não acaba');
    const action = [...engine.legalActions(state, state.sides[0].id), ...engine.legalActions(state, state.sides[1].id)][0];
    assert.ok(action, 'ninguém pode agir e a luta não acabou');
    const r = engine.reduce(state, action);
    assert.ok(r.ok, r.reason);
    state = r.state;
  }
}

test('estado impossível é recusado, com o lugar do problema', () => {
  const real = moments();
  for (const [name, state] of Object.entries(real)) {
    assert.equal(engine.problemOfState(state), null, name);
    assert.equal(engine.problemOfState(JSON.parse(JSON.stringify(state))), null, name);
  }
  /* Os dois sem ninguém de pé no mesmo golpe é um fim possível. */
  const both = structuredClone(real.nocaute);
  Object.assign(both.sides[0], {down: true}).team[0].hp = 0;
  assert.equal(engine.problemOfState(both), null);
  const at = (name, change) => { const s = structuredClone(real[name]); change(s); return engine.problemOfState(s); };
  const first = (s) => s.sides[0].team[0];
  const cases = [
    ['', 'turno 1', (s) => { delete s.choices; }],
    ['', 'turno 1', (s) => { s.extra = 1; }],
    ['v', 'turno 1', (s) => { s.v = 2; }],
    ['seed', 'turno 1', (s) => { s.seed = -1; }],
    ['rng', 'turno 1', (s) => { s.rng = 'x'; }],
    ['rng', 'turno 1', (s) => { s.rng = 2 ** 32; }],
    ['turn', 'turno 1', (s) => { s.turn = 0; }],
    ['phase', 'turno 1', (s) => { s.phase = 'x'; }],
    ['phase', 'turno 1', (s) => { s.phase = 'replace'; }],
    ['phase', 'substituto', (s) => { s.phase = 'choose'; }],
    ['phase', 'substituto', (s) => { s.sides[1].team[1].hp = 0; }],
    ['sides', 'turno 1', (s) => { s.sides = new Array(2); }],
    ['sides', 'turno 1', (s) => { s.sides[1].id = 'A'; }],
    ['sides.0.id', 'turno 1', (s) => { s.sides[0].id = ''; }],
    ['sides.0', 'turno 1', (s) => { s.sides[0].nome = 'x'; }],
    ['sides.1.active', 'turno 1', (s) => { s.sides[1].active = 2; }],
    ['sides.1.active', 'turno 1', (s) => { s.sides[1].active = -1; }],
    ['sides.0.down', 'turno 1', (s) => { s.sides[0].down = true; }],
    ['sides.0.down', 'turno 1', (s) => { first(s).hp = 0; }],
    ['sides.0.team', 'turno 1', (s) => { s.sides[0].team = []; }],
    ['sides.0.team', 'turno 1', (s) => { s.sides[0].team = hole(s.sides[0].team, 1); }],
    ['sides.0.team', 'turno 1', (s) => { s.sides[0].team[1].id = 'a1'; }],
    ['sides.0.team.0', 'turno 1', (s) => { first(s).item = 'x'; }],
    ['sides.0.team.0.id', 'turno 1', (s) => { first(s).id = 1; }],
    ['sides.0.team.0.species', 'turno 1', (s) => { first(s).species = 'constructor'; }],
    ['sides.0.team.0.level', 'turno 1', (s) => { first(s).level = 101; }],
    ['sides.0.team.0.stats', 'turno 1', (s) => { first(s).stats.speed = null; }],
    ['sides.0.team.0.hp', 'turno 1', (s) => { first(s).hp = 201; }],
    ['sides.0.team.0.hp', 'turno 1', (s) => { first(s).hp = 1.5; }],
    ['sides.0.team.0.status', 'turno 1', (s) => { first(s).status = 'sleep'; }],
    ['sides.0.team.0.moves', 'turno 1', (s) => { first(s).moves = new Array(1); }],
    ['sides.0.team.0.moves', 'turno 1', (s) => { first(s).moves[1] = structuredClone(first(s).moves[0]); }],
    ['sides.0.team.0.moves.1', 'turno 1', (s) => { first(s).moves[1].id = 'espelho'; }],
    ['sides.0.team.0.moves.1', 'turno 1', (s) => { first(s).moves[1].id = 'voar'; }],
    ['sides.0.team.0.moves.0', 'turno 1', (s) => { first(s).moves[0].pp = 13; }],
    ['sides.0.team.0.moves.0', 'turno 1', (s) => { first(s).moves[0].pp = -1; }],
    ['sides.0.team.0.moves.0', 'turno 1', (s) => { first(s).moves[0].maxPp = 20; }],
    ['sides.0.field', 'turno 1', (s) => { s.sides[0].field = null; }],
    ['sides.0.field.stages', 'turno 1', (s) => { s.sides[0].field.stages.speed = 7; }],
    ['sides.0.field.stages', 'turno 1', (s) => { delete s.sides[0].field.stages.evasion; }],
    ['sides.0.field.confusion', 'turno 1', (s) => { s.sides[0].field.confusion = 6; }],
    ['sides.0.field.protectStreak', 'turno 1', (s) => { s.sides[0].field.protectStreak = -1; }],
    ['sides.0.field.flinch', 'turno 1', (s) => { s.sides[0].field.flinch = true; }],
    ['sides.0.field.protect', 'nocaute', (s) => { s.sides[0].field.protect = 1; }],
    ['sides.0.field.hurt', 'turno 1', (s) => { s.sides[0].field.hurt = {category: 'physical', amount: 3}; }],
    ['sides.1.field.hurt', 'nocaute', (s) => { s.sides[1].field.hurt.category = 'status'; }],
    ['sides.1.field.hurt', 'nocaute', (s) => { s.sides[1].field.hurt.amount = 0; }],
    ['sides.0.field.used', 'turno 1', (s) => { s.sides[0].field.used = 'toco'; }],
    ['sides.0.field.used', 'nocaute', (s) => { s.sides[0].field.used = 3; }],
    ['choices', 'turno 1', (s) => { s.choices = new Array(2); }],
    ['choices', 'turno 1', (s) => { s.choices = [{type: 'move', move: 'toco'}, {type: 'move', move: 'toco'}]; }],
    ['choices', 'substituto', (s) => { s.choices[1] = {type: 'replace', to: 'b2'}; }],
    ['choices.0', 'substituto', (s) => { s.choices[0] = {type: 'replace', to: 'a1'}; }],
    ['choices', 'abandono', (s) => { s.choices[0] = {type: 'move', move: 'toco'}; }],
    ['choices.0', 'um já escolheu', (s) => { s.choices[0].move = 'curto'; }],
    ['choices.0', 'um já escolheu', (s) => { s.choices[0].move = 'struggle'; }],
    ['choices.0', 'um já escolheu', (s) => { s.choices[0].type = 'dance'; }],
    ['choices.0', 'um já escolheu', (s) => { s.choices[0].alvo = 'b1'; }],
    ['choices.0', 'um já escolheu trocar', (s) => { s.choices[0].to = 'a1'; }],
    ['choices.0', 'um já escolheu trocar', (s) => { s.choices[0].type = 'replace'; }],
    ['choices.0', 'um já trouxe substituto', (s) => { s.choices[0].type = 'switch'; }],
    ['choices.0', 'um já trouxe substituto', (s) => { s.choices[0].to = 'a1'; }],
    /* Um a mais do que cabe. */
    ['sides', 'turno 1', (s) => { s.sides.push({...structuredClone(s.sides[0]), id: 'C'}); }],
    ['sides.0.team', 'turno 1', (s) => { for (let i = 3; i < 8; i++) s.sides[0].team.push({...structuredClone(s.sides[0].team[1]), id: `a${i}`}); }],
    ['sides.0.team.0.moves', 'turno 1', (s) => { for (const id of ['afia', 'brasa', 'onda']) first(s).moves.push({...structuredClone(first(s).moves[0]), id}); }],
    ['sides.0.field.stages', 'turno 1', (s) => { s.sides[0].field.stages.speed = -7; }],
    ['sides.1.field.hurt', 'nocaute', (s) => { s.sides[1].field.hurt.amount = 10000; }],
    ['choices', 'turno 1', (s) => { s.choices.push(null); }],
    /* Um campo com o nome trocado, no mesmo total. */
    ['sides.0.team.0', 'turno 1', (s) => { delete first(s).status; first(s).item = null; }],
    ['result', 'abandono', (s) => { s.result.winner = 'B'; for (const m of s.sides[1].team) m.hp = 0; }],
    ['result', 'turno 1', (s) => { s.result = {winner: 'A', draw: false, reason: 'faint'}; }],
    ['result', 'abandono', (s) => { s.result = null; }],
    ['result', 'abandono', (s) => { s.result.winner = 'C'; }],
    ['result', 'abandono', (s) => { s.result.draw = true; }],
    ['result', 'abandono', (s) => { s.result.reason = 'faint'; }],
    ['result', 'abandono', (s) => { s.result.reason = 'sorte'; }],
    ['result', 'empate', (s) => { s.result.draw = false; }],
    ['result', 'empate', (s) => { s.result.reason = 'faint'; }],
    ['result', 'nocaute', (s) => { s.result.winner = 'B'; }],
    ['result', 'nocaute', (s) => { s.result.reason = 'forfeit'; }],
    ['result', 'nocaute', (s) => { s.result = {winner: null, draw: true, reason: 'time-up'}; }]
  ];
  for (const [i, [path, name, change]] of cases.entries()) assert.equal(at(name, change), path, `caso ${i}: ${name}, ${change}`);
});

const JUNK = [undefined, null, true, false, -1, 0, 1, 1.5, NaN, Infinity, 1e9, 2 ** 53, '', 'x', 'A', 'toco', 'faint', 'replace', 'constructor', '__proto__', [], {}, new Array(1), new Array(2), new Array(6), [null, null], 10n, Symbol('x'), () => 1];
/* Troca cada pedaço de um JSON por cada porcaria, e também o apaga. */
function* broken(value) {
  const walk = function* walk(node, path) {
    for (const key of Object.keys(node)) {
      yield [...path, key];
      if (node[key] && typeof node[key] === 'object') yield* walk(node[key], [...path, key]);
    }
  };
  for (const path of walk(value, [])) for (const junk of [...JUNK, 'APAGAR']) {
    const copy = structuredClone(value);
    const parent = path.slice(0, -1).reduce((v, k) => v[k], copy);
    if (junk === 'APAGAR') delete parent[path.at(-1)]; else parent[path.at(-1)] = junk;
    yield [copy, `${path.join('.')} = ${String(junk === 'APAGAR' ? junk : typeof junk === 'object' ? JSON.stringify(junk) : String(junk))}`];
  }
}

test('qualquer pedaço do estado trocado por qualquer coisa: ou é recusado, ou joga até o fim, e nunca lança', () => {
  let refused = 0;
  let fine = 0;
  for (const [name, state] of Object.entries(moments())) for (const [bad, what] of broken(state)) {
    try {
      const legal = ['A', 'B'].flatMap((id) => engine.legalActions(bad, id));
      const r = engine.reduce(bad, {type: 'forfeit', side: 'A'});
      if (engine.problemOfState(bad) !== null) {
        refused++;
        assert.deepEqual([legal, r.ok, r.reason, r.state === bad], [[], false, 'bad-state', true]);
      } else { fine++; playOut(bad); }
    } catch (error) { throw new Error(`${name}, ${what}: ${error.message}`, {cause: error}); }
  }
  assert.ok(refused > 10000 && fine > 100, `${refused} recusados, ${fine} possíveis`);
});

test('qualquer pedaço da montagem ou do registro trocado: SetupError e motivo, ou uma luta de verdade', () => {
  const rec = structuredClone(engine.record(setup(), [{type: 'move', side: 'A', turn: 1, move: 'nada'}, {type: 'move', side: 'B', turn: 1, move: 'toco'}]));
  let refused = 0;
  for (const [bad, what] of broken(rec)) {
    try {
      const r = engine.replay(bad);
      assert.equal(typeof r.ok, 'boolean');
      if (!r.ok) { refused++; assert.equal(typeof r.reason, 'string'); }
      const problems = engine.problemsOf(bad.setup);
      if (problems.length) assert.throws(() => engine.start(bad.setup), SetupError); else playOut(engine.start(bad.setup).state);
    } catch (error) { throw new Error(`${what}: ${error.message}`, {cause: error}); }
  }
  assert.ok(refused > 1000, String(refused));
});

test('qualquer pedaço do catálogo trocado: CatalogError, ou um catálogo que joga', () => {
  const small = {...structuredClone(catalog), typechart: {normal: {ghost: 0}, ghost: {ghost: 2}},
    moves: Object.fromEntries(['toco', 'trava', 'desespero', 'escudo', 'afia', 'espelho'].map((id) => [id, structuredClone(catalog.moves[id])])),
    species: {comum: {name: 'Comum', types: ['normal', 'ghost'], weight: 300, learnset: ['toco', 'trava', 'desespero', 'escudo', 'afia']}}};
  let refused = 0;
  for (const [bad, what] of broken(small)) {
    try {
      let e;
      try { e = createBattleEngine({catalog: bad, rules: 'champions'}); } catch (error) { assert.ok(error instanceof CatalogError, String(error)); refused++; continue; }
      const s = {seed: 3, sides: [{id: 'A', team: [mon('a', ['toco', 'trava', 'desespero', 'afia'])]}, {id: 'B', team: [mon('b', ['escudo', 'toco'])]}]};
      if (e.problemsOf(s).length) continue;
      let {state} = e.start(s);
      for (let n = 0; state.phase !== 'over'; n++) {
        assert.ok(n < 4000, 'não acaba');
        for (const id of ['A', 'B']) { const legal = e.legalActions(state, id); if (legal.length) state = e.reduce(state, legal[n % legal.length]).state; }
        assert.equal(e.problemOfState(state), null);
      }
    } catch (error) { throw new Error(`${what}: ${error.message}`, {cause: error}); }
  }
  assert.ok(refused > 1000, String(refused));
});

test('sorteador de fora pode conferir o próprio estado; sem isso, só precisa existir algum', () => {
  const dice = {id: 'dado', start: () => ({n: 0}), roll: (state, n) => ({value: 0, state: {n: state.n + 1}})};
  const bare = createBattleEngine({catalog, rules: 'champions', random: dice});
  const strict = createBattleEngine({catalog, rules: 'champions', random: {...dice, valid: (state) => Number.isInteger(state?.n)}});
  const lost = (e, rng) => e.problemOfState({...structuredClone(e.start(setup()).state), rng});
  assert.deepEqual([lost(bare, {n: 1}), lost(bare, 'x'), lost(bare, undefined)], [null, null, 'rng']);
  assert.deepEqual([lost(strict, {n: 1}), lost(strict, 'x'), lost(strict, undefined)], [null, 'rng', 'rng']);
  assert.throws(() => createBattleEngine({catalog, rules: 'champions', random: {...dice, valid: 1}}), TypeError);
});

test('a luta avisa que as regras são limitadas', () => {
  assert.equal(engine.start(setup()).notice, 'Regras limitadas, sem habilidades nem itens.');
  assert.equal(engine.limits, LIMITS);
  for (const what of ['habilidades', 'itens']) assert.ok(LIMITS.missing.includes(what));
  assert.throws(() => { LIMITS.missing.push('x'); }, TypeError);
});

test('espécie marcada como não suportada: fica no catálogo, não entra em time nem em estado guardado', () => {
  const c = structuredClone(catalog);
  c.species.vulto.unsupported = 'só para testar a recusa';
  const e = createBattleEngine({catalog: c, rules: 'champions'});
  const s = setup();
  s.sides[0].team[0].species = 'vulto';
  assert.deepEqual(e.problemsOf(s), [{path: 'sides.0.team.0.species', code: 'unsupported-species'}]);
  assert.equal(e.catalog.species.vulto.unsupported, 'só para testar a recusa');
  const state = structuredClone(e.start(setup()).state);
  state.sides[0].team[0].species = 'vulto';
  assert.equal(e.problemOfState(state), 'sides.0.team.0.species');
  c.species.vulto.unsupported = '';
  assert.throws(() => compileCatalog(c), /missing-reason/);
});
