/* A porta de entrada: monta a batalha, confere cada ação, resolve o turno quando os dois escolheram e repete um replay. */
import {SetupError, clone, deepFreeze, fingerprint, isInt, isList, isPlain, isStats, isText} from './common.js';
import {compileCatalog} from './catalog.js';
import {STRUGGLE} from './damage.js';
import {mulberry32} from './random.js';
import {LIMITS, RULES, maxPp} from './rules.js';
import {choiceProblem, stateProblem} from './state.js';
import {activeOf, finish, freshField, playReplacements, playTurn} from './turn.js';

const STATE_VERSION = 1;
const ACTION_FIELDS = {
  move: ['type', 'side', 'turn', 'move'],
  switch: ['type', 'side', 'turn', 'to'],
  replace: ['type', 'side', 'turn', 'to'],
  forfeit: ['type', 'side'],
  'time-up': ['type', 'side']
};

/* catalog: dados crus (ver catalog.js). rules: 'champions' ou 'mainline9'. random: sorteador injetado (ver random.js). */
export function createBattleEngine({catalog: raw, rules: ruleId, random = mulberry32} = {}) {
  if (!isText(ruleId) || !Object.hasOwn(RULES, ruleId)) throw new TypeError(`rules precisa ser ${Object.keys(RULES).join(' ou ')}`);
  if (!isText(random?.id) || typeof random.start !== 'function' || typeof random.roll !== 'function' || !['undefined', 'function'].includes(typeof random.valid)) throw new TypeError('random precisa de id, start e roll; valid é opcional');
  const catalog = compileCatalog(raw);
  const rules = RULES[ruleId];
  const stamp = {v: STATE_VERSION, rules: rules.id, catalog: catalog.fingerprint, random: random.id};

  const contextFor = (state) => {
    const events = [];
    const draws = [];
    return {catalog, rules, state, events, draws,
      emit: (event) => { events.push(event); },
      roll(n, label) {
        const {value, state: next} = random.roll(state.rng, n, label);
        if (!isInt(value, 0, n - 1)) throw new RangeError(`O sorteador ${random.id} devolveu ${value} para ${label}, fora de 0 a ${n - 1}`);
        state.rng = next;
        draws.push({label, n, value});
        return value;
      }};
  };

  function checkMember(member, path, bad) {
    if (!isPlain(member)) return bad(path, 'bad-member');
    for (const key of Object.keys(member)) if (!['id', 'species', 'level', 'stats', 'moves'].includes(key)) bad(`${path}.${key}`, 'unknown-field');
    if (!isText(member.id)) bad(`${path}.id`, 'missing-id');
    if (!isInt(member.level, 1, 100)) bad(`${path}.level`, 'bad-level');
    if (!isStats(member.stats)) bad(`${path}.stats`, 'bad-stats');
    const species = isText(member.species) && Object.hasOwn(catalog.species, member.species) ? catalog.species[member.species] : null;
    if (!species) return bad(`${path}.species`, 'unknown-species');
    if (species.unsupported) return bad(`${path}.species`, 'unsupported-species');
    const moves = member.moves;
    if (!isList(moves, 1, 4)) return bad(`${path}.moves`, 'bad-moves');
    if (new Set(moves).size !== moves.length) bad(`${path}.moves`, 'repeated-move');
    moves.forEach((move, i) => {
      if (!isText(move) || !Object.hasOwn(catalog.moves, move)) bad(`${path}.moves.${i}`, 'unknown-move');
      else if (!species.learnset.includes(move)) bad(`${path}.moves.${i}`, 'not-in-learnset');
      else if (catalog.moves[move].unsupported) bad(`${path}.moves.${i}`, 'unsupported-move');
    });
    return undefined;
  }

  /* Lista o que impede uma batalha de começar. Vazia quer dizer que pode. */
  function problemsOf(setup) {
    const problems = [];
    const bad = (path, code) => { problems.push({path, code}); };
    if (!isPlain(setup)) return [{path: '', code: 'bad-setup'}];
    for (const key of Object.keys(setup)) if (key !== 'seed' && key !== 'sides') bad(key, 'unknown-field');
    if (!isInt(setup.seed, 0, 0xffffffff)) bad('seed', 'bad-seed');
    if (!Array.isArray(setup.sides) || setup.sides.length !== 2) { bad('sides', 'needs-two-sides'); return problems; }
    /* Array.from enxerga os buracos que forEach e map pulariam. */
    Array.from(setup.sides).forEach((side, s) => {
      const path = `sides.${s}`;
      if (!isPlain(side)) { bad(path, 'bad-side'); return; }
      for (const key of Object.keys(side)) if (key !== 'id' && key !== 'team') bad(`${path}.${key}`, 'unknown-field');
      if (!isText(side.id)) bad(`${path}.id`, 'missing-id');
      if (!Array.isArray(side.team) || side.team.length < 1 || side.team.length > 6) { bad(`${path}.team`, 'bad-team-size'); return; }
      Array.from(side.team).forEach((member, i) => checkMember(member, `${path}.team.${i}`, bad));
      const ids = Array.from(side.team, (m) => m?.id);
      if (new Set(ids).size !== ids.length) bad(`${path}.team`, 'repeated-id');
    });
    if (isPlain(setup.sides[0]) && setup.sides[0].id === setup.sides[1]?.id) bad('sides', 'repeated-id');
    return problems;
  }

  /* Começa a batalha com o primeiro de cada time em campo. Lança SetupError com todos os problemas de uma vez. */
  function start(setup) {
    const problems = problemsOf(setup);
    if (problems.length) throw new SetupError(problems);
    const state = {...stamp, seed: setup.seed, rng: random.start(setup.seed), turn: 1, phase: 'choose',
      sides: setup.sides.map(({id, team}) => ({id, active: 0, down: false, field: freshField(),
        team: team.map((m) => ({id: m.id, species: m.species, level: m.level, stats: {...m.stats}, hp: m.stats.hp, status: null,
          moves: m.moves.map((move) => { const max = maxPp(rules, move, catalog.moves[move].pp); return {id: move, pp: max, maxPp: max}; })}))})),
      choices: [null, null], result: null};
    const events = state.sides.map((side) => {
      const mon = activeOf(side);
      return {type: 'switch', side: side.id, from: null, pokemon: mon.id, hp: mon.hp, maxHp: mon.stats.hp, status: null};
    });
    events.push({type: 'turn', turn: 1});
    return deepFreeze({state: clone(state), events, draws: [], notice: LIMITS.notice});
  }

  /* Onde o estado deixa de ser uma batalha possível neste motor, ou null. Confere forma e coerência, não a história: HP
     trocado por outro HP possível passa, e quem prova a história é o replay. */
  const problemOfState = (state) => stateProblem(state, {stamp, catalog, rules, random});
  const sideIndex = (state, id) => state.sides.findIndex((side) => side.id === id);
  const bench = (side) => side.team.filter((m, i) => i !== side.active && m.hp > 0).map((m) => m.id);

  /* O que aquele lado pode mandar agora. Lista vazia: já escolheu, não é a vez dele ou a luta acabou. Desistir vale sempre e não aparece aqui. */
  function legalActions(state, sideId) {
    if (problemOfState(state) !== null || state.phase === 'over') return [];
    const s = sideIndex(state, sideId);
    if (s < 0 || state.choices[s]) return [];
    const side = state.sides[s];
    const turn = state.turn;
    if (state.phase === 'replace') return side.down ? bench(side).map((to) => ({type: 'replace', side: sideId, turn, to})) : [];
    const moves = activeOf(side).moves.filter((m) => m.pp > 0).map((m) => m.id);
    return [...(moves.length ? moves : [STRUGGLE.id]).map((move) => ({type: 'move', side: sideId, turn, move})),
      ...bench(side).map((to) => ({type: 'switch', side: sideId, turn, to}))];
  }

  /* Por que a ação não vale agora, ou null se vale. */
  function refusal(state, action) {
    if (problemOfState(state) !== null) return 'bad-state';
    if (state.phase === 'over') return 'battle-over';
    if (!isPlain(action) || !isText(action.type) || !Object.hasOwn(ACTION_FIELDS, action.type)) return 'bad-action';
    if (Object.keys(action).some((key) => !ACTION_FIELDS[action.type].includes(key))) return 'bad-action';
    if (action.type === 'time-up' && action.side === undefined) return null;
    const s = sideIndex(state, action.side);
    if (s < 0) return 'unknown-side';
    if (action.type === 'forfeit' || action.type === 'time-up') return null;
    if (action.turn !== state.turn) return 'wrong-turn';
    if ((action.type === 'replace') !== (state.phase === 'replace')) return 'wrong-phase';
    const side = state.sides[s];
    if (state.phase === 'replace' && !side.down) return 'not-your-choice';
    if (state.choices[s]) return 'already-chosen';
    return choiceProblem(side, action);
  }

  /* O reducer. Não altera o que recebe e não lança por causa de uma ação nem de um estado ruim.
       {ok: true, state, events, draws}     o estado novo, congelado
       {ok: false, reason, state, ...}      o mesmo estado de antes, sem evento nem sorteio */
  function reduce(state, action) {
    const reason = refusal(state, action);
    if (reason) return {ok: false, reason, state, events: [], draws: []};
    const ctx = contextFor(clone(state));
    const next = ctx.state;
    if (action.type === 'time-up' && action.side === undefined) finish(ctx, null, 'time-up');
    else {
      const s = sideIndex(next, action.side);
      if (action.type === 'forfeit' || action.type === 'time-up') finish(ctx, 1 - s, action.type);
      else {
        next.choices[s] = action.type === 'move' ? {type: 'move', move: action.move} : {type: action.type, to: action.to};
        /* Avisa que escolheu, sem contar o quê. */
        ctx.emit({type: 'chosen', side: action.side});
        if (next.phase === 'replace') { if (next.sides.every((side, i) => !side.down || next.choices[i])) playReplacements(ctx); }
        else if (next.choices[0] && next.choices[1]) playTurn(ctx);
      }
    }
    return {ok: true, ...deepFreeze({state: next, events: ctx.events, draws: ctx.draws})};
  }

  const digest = (state) => fingerprint(state);

  /* Junta o que basta para repetir a luta: de onde saiu, as ações aceitas e a impressão digital do fim. */
  function record(setup, actions) {
    if (!isList(actions)) throw new TypeError('actions precisa ser uma lista sem buracos');
    const run = play(setup, actions);
    if (!run.ok) throw new TypeError(`Ação ${run.at} recusada: ${run.reason}`);
    return deepFreeze({...stamp, setup: clone(setup), actions: clone(actions), digest: digest(run.state)});
  }

  function play(setup, actions) {
    let {state, events} = start(setup);
    events = [...events];
    for (const [at, action] of actions.entries()) {
      const step = reduce(state, action);
      if (!step.ok) return {ok: false, reason: step.reason, at, state, events};
      state = step.state;
      events.push(...step.events);
    }
    return {ok: true, state, events};
  }

  /* Repete um registro. Recusa se as regras, o catálogo ou o sorteador forem outros, ou se o fim sair diferente. */
  function replay(rec) {
    if (!isPlain(rec) || !isList(rec.actions)) return {ok: false, reason: 'bad-record'};
    for (const key of Object.keys(stamp)) if (rec[key] !== stamp[key]) return {ok: false, reason: `other-${key === 'v' ? 'version' : key}`};
    if (problemsOf(rec.setup).length) return {ok: false, reason: 'bad-record'};
    const run = play(rec.setup, rec.actions);
    if (run.ok && digest(run.state) !== rec.digest) return {...run, ok: false, reason: 'other-ending'};
    return run;
  }

  return Object.freeze({catalog, rules, limits: LIMITS, problemsOf, problemOfState, start, reduce, legalActions, record, replay, digest});
}
