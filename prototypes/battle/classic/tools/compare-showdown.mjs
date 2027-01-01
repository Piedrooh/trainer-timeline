/* Joga a mesma luta aqui e no simulador do Pokémon Showdown, com os mesmos sorteios, e compara tudo a cada passo.
   Ferramenta de conferência: não faz parte do núcleo nem dos testes, e nenhum código do Showdown está neste repositório.
   Uso, na raiz do repositório e com um checkout do Showdown à parte:
     bun --no-install prototypes/battle/classic/tools/compare-showdown.mjs <checkout> [lutas] [champions|mainline9] [semente] [arquivo]
   Com [arquivo], guarda as lutas que trouxeram algum caso novo, com o que o Showdown mostrou em cada passo. É a origem de fixtures/showdown-*.json.
   O Showdown importa o pacote ts-chacha20; aqui o sorteio é trocado, então um módulo vazio com esse nome basta. */
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createBattleEngine, mulberry32} from '../index.js';
import {catalogFromDojo, memberFromDojo} from '../adapters/dojo-data.js';

const [checkout, battlesArg = '1000', ruleId = 'champions', seedArg = '1', saveTo] = process.argv.slice(2);
if (!checkout) throw new Error('Diga onde está o checkout do Showdown');
const {Battle, Dex} = await import(pathToFileURL(resolve(checkout, 'sim/index.ts')).href);
const dex = Dex.mod(ruleId === 'champions' ? 'champions' : 'gen9');
const formatid = ruleId === 'champions' ? 'gen9championscustomgame' : 'gen9customgame';
const data = JSON.parse(readFileSync(new URL('../../../../dojo/data.json', import.meta.url)));

const SHORT = {hp: 'hp', attack: 'atk', defense: 'def', 'special-attack': 'spa', 'special-defense': 'spd', speed: 'spe', accuracy: 'accuracy', evasion: 'evasion'};
const STATUS = {paralysis: 'par', burn: 'brn', poison: 'psn'};
const NATURES = ['Lonely', 'Brave', 'Adamant', 'Bold', 'Relaxed', 'Timid', 'Hasty', 'Jolly', 'Modest', 'Quiet', 'Calm', 'Sassy', 'Hardy', 'Rash', 'Careful', 'Impish'];
/* No Showdown o tipo do Hidden Power vem dos IVs; com 31 em tudo é Dark, o mesmo que a fonte do Dojo traz. */
const moveName = (id) => (id === 'hidden-power' ? 'hiddenpowerdark' : id.replaceAll('-', ''));

/* ---- Sorteio deste roteiro, com extremos mais comuns para os casos raros aparecerem ---- */
let rng = mulberry32.start(Number(seedArg));
const pick = (n) => { const r = mulberry32.roll(rng, n); rng = r.state; return r.value; };
const spicy = (n) => { const k = pick(10); return k === 0 ? 0 : k === 1 ? n - 1 : pick(n); };

/* ---- O sorteador do Showdown é trocado por um que anota o que foi sorteado e para quê ---- */
let drawn;
const note = (label, n, value) => { (drawn[label] ??= []).push({n, value}); return value; };
function labelOf(n) {
  const stack = new Error().stack;
  if (/hitStepAccuracy/.test(stack)) return 'accuracy';
  if (/getConfusionDamage/.test(stack)) return 'confusion-damage';
  if (/randomizer/.test(stack)) return 'damage';
  if (/secondaries/.test(stack)) return 'effect';
  if (/onStallMove/.test(stack)) return 'protect';
  if (/getDamage/.test(stack)) return 'critical';
  if (n === 8 || n === 4) return 'paralysis';
  if (n === 100) return 'confusion-hit';
  return `outro-${n}`;
}
const spyPrng = {
  random(from, to) {
    if (from === 2 && to === 6) return 2 + note('confusion-turns', 4, spicy(4));
    const n = to === undefined ? from : to - from;
    return (to === undefined ? 0 : from) + note(labelOf(n), n, spicy(n));
  },
  randomChance(a, b) { return note(labelOf(b), b, spicy(b)) < a; },
  sample(items) { return items[this.random(items.length)]; },
  shuffle(items, start = 0, end = items.length) {
    for (let i = start; i < end - 1; i++) { const j = i + pick(end - i); [items[i], items[j]] = [items[j], items[i]]; }
    const part = items.slice(start, end);
    for (const kind of ['move', 'switch']) {
      const acts = part.filter((x) => x.choice === kind);
      /* Ele reordena a fila antes da primeira ação; só a última ordem vale. */
      if (acts.length === 2) drawn['speed-tie'] = [{n: 2, value: acts[0].pokemon.side.n}];
    }
    for (const id of ['psn', 'brn']) {
      const held = part.filter((x) => x.effect?.id === id && x.callback && x.effectHolder.hp);
      if (held.length === 2) note('speed-tie', 2, held[0].effectHolder.side.n);
    }
  },
  getSeed: () => 'roteiro', clone() { return this; }
};

/* ---- O núcleo consome os mesmos valores, pelo nome do sorteio ---- */
const scripted = {id: 'roteiro', start: () => 0, roll(state, n, label) {
  const d = drawn[label]?.shift();
  if (!d || d.n !== n) throw new Error(`sorteio ${label} de ${n} não aconteceu no Showdown (${JSON.stringify(d)})`);
  return {value: d.value, state};
}};

const catalog = catalogFromDojo(data);
const engine = createBattleEngine({catalog, rules: ruleId, random: scripted});
const usable = (id) => !catalog.moves[id].unsupported;

/* ---- Espécies: só as de número inteiro (sem forma), casadas pelo número da Pokédex ---- */
const byNum = new Map(dex.species.all().filter((s) => !s.forme && s.num > 0).map((s) => [s.num, s]));
const pool = [];
const differ = {base: [], types: [], weight: []};
for (const [key, s] of Object.entries(data.species)) {
  if (!/^\d+$/.test(key)) continue;
  const them = byNum.get(Number(key));
  if (!them) throw new Error(`sem par no Showdown: ${key}`);
  const b = them.baseStats;
  const same = {
    base: [b.hp, b.atk, b.def, b.spa, b.spd, b.spe].join() === s.base.join(),
    types: them.types.map((t) => t.toLowerCase()).join() === s.types.join(),
    weight: them.weighthg === s.weight
  };
  for (const k of Object.keys(same)) if (!same[k]) differ[k].push(`${key} ${s.name}`);
  if (same.base && same.types && same.weight && s.learnset.some((m) => usable(m.id))) pool.push({key, name: them.name});
}

/* ---- Dados dos golpes, fora o PP, que é regra ---- */
const moveDiffs = [];
for (const [id, m] of Object.entries(catalog.moves)) {
  if (m.unsupported) continue;
  const t = dex.moves.get(moveName(id));
  const got = [t.type.toLowerCase(), t.category.toLowerCase(), t.basePower, t.accuracy === true ? null : t.accuracy, t.priority].join();
  const ours = [m.type, m.category, m.power ?? 0, m.accuracy, m.priority].join();
  if (got !== ours || (ruleId === 'mainline9' && t.pp !== m.pp) || (m.target === 'foe' && !t.flags.protect)) moveDiffs.push(`${id}: aqui ${ours}, pp ${m.pp}; lá ${got}, pp ${t.pp}`);
}

const kept = [];
const covered = new Set();
const seen = {};
const count = (k) => { seen[k] = (seen[k] ?? 0) + 1; };
let steps = 0;
let turns = 0;

/* Uma vez ou outra, um time só com golpes raros, para Counter, Protect e confusão aparecerem bastante. */
const RARE = ['counter', 'mirror-coat', 'protect', 'alluring-voice', 'water-pulse', 'thunder-wave', 'flail', 'nuzzle', 'dragon-dance', 'swords-dance', 'nasty-plot', 'cosmic-power', 'mud-slap', 'charm', 'splash'];
function member(id) {
  for (;;) {
    const s = pool[pick(pool.length)];
    const own = data.species[s.key].learnset.map((m) => m.id).filter(usable);
    const moves = [];
    const rare = own.filter((m) => RARE.includes(m));
    if (rare.length && pick(2)) moves.push(rare[pick(rare.length)]);
    while (moves.length < Math.min(1 + pick(4), own.length)) { const m = own[pick(own.length)]; if (!moves.includes(m)) moves.push(m); }
    const nature = NATURES[pick(NATURES.length)];
    return {mine: memberFromDojo(data, {id, species: s.key, nature, moves}),
      theirs: {name: id, species: s.name, ability: 'noability', item: '', nature, level: 50, moves: moves.map(moveName),
        evs: {hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0}, ivs: {hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31}}};
  }
}

function snapshot(mine, theirs) {
  const a = [];
  const b = [];
  for (const s of [0, 1]) {
    const side = mine.sides[s];
    const other = theirs.sides[s];
    const active = other.active[0];
    a.push(['em campo', side.team[side.active].id]);
    b.push(['em campo', active.name]);
    for (const m of side.team) {
      const t = other.pokemon.find((p) => p.name === m.id);
      a.push([m.id, m.hp, m.hp ? m.status && STATUS[m.status] : null, ...m.moves.map((x) => x.pp)]);
      b.push([m.id, t.hp, t.hp ? t.status || null : null, ...t.baseMoveSlots.map((x) => x.pp)]);
    }
    if (side.team[side.active].hp) {
      a.push(['estágios', ...Object.keys(SHORT).slice(1).map((k) => side.field.stages[k]), side.field.confusion]);
      b.push(['estágios', ...Object.values(SHORT).slice(1).map((k) => active.boosts[k]), active.volatiles.confusion?.time ?? 0]);
    }
  }
  a.push(['fim', mine.phase === 'over', mine.result?.winner ?? null]);
  b.push(['fim', theirs.ended, theirs.winner || null]);
  return [JSON.stringify(a), JSON.stringify(b)];
}

function fight(number) {
  drawn = {};
  /* Um quarto das lutas é espelho: a mesma espécie dos dois lados, para a velocidade empatar. */
  const mirror = pick(4) === 0;
  const size = 1 + pick(3);
  const left = Array.from({length: size}, (_, i) => member(`a${i}`));
  const right = mirror ? left.map((m, i) => ({mine: {...m.mine, id: `b${i}`}, theirs: {...m.theirs, name: `b${i}`}})) : Array.from({length: 1 + pick(3)}, (_, i) => member(`b${i}`));
  const teams = [left, right];
  const them = new Battle({formatid, p1: {name: 'A', team: left.map((m) => m.theirs)}, p2: {name: 'B', team: right.map((m) => m.theirs)}, prng: spyPrng, strictChoices: true});
  if (them.requestState === 'teampreview') them.makeChoices('default', 'default');
  let {state} = engine.start({seed: number, sides: teams.map((t, s) => ({id: 'AB'[s], team: t.map((m) => m.mine)}))});
  for (const s of [0, 1]) for (const [i, m] of state.sides[s].team.entries()) {
    const t = them.sides[s].pokemon.find((p) => p.name === m.id);
    const stats = [t.maxhp, t.storedStats.atk, t.storedStats.def, t.storedStats.spa, t.storedStats.spd, t.storedStats.spe].join();
    if (stats !== Object.values(m.stats).join()) throw new Error(`atributos de ${teams[s][i].theirs.species}: aqui ${Object.values(m.stats)}, lá ${stats}`);
    if (ruleId === 'champions') { if (t.baseMoveSlots.some((x, j) => x.maxpp !== m.moves[j].maxPp)) throw new Error(`PP de ${m.id}: aqui ${m.moves.map((x) => x.maxPp)}, lá ${t.baseMoveSlots.map((x) => x.maxpp)}`); }
    /* Na regra principal o Showdown já dá os PP Up; aqui é o PP base. */
    else for (const [j, slot] of t.baseMoveSlots.entries()) slot.pp = slot.maxpp = m.moves[j].maxPp;
  }
  /* Em parte das lutas o PP começa quase no fim, para o Struggle aparecer. */
  if (pick(3) === 0) {
    const low = JSON.parse(JSON.stringify(state));
    for (const s of [0, 1]) for (const m of low.sides[s].team) for (const [j, x] of m.moves.entries()) {
      x.pp = pick(3);
      them.sides[s].pokemon.find((p) => p.name === m.id).baseMoveSlots[j].pp = x.pp;
    }
    state = low;
    them.makeRequest('move');
  }

  const log = [];
  const saved = {sides: teams.map((t) => t.map((m) => m.mine)), pp: state.sides.map((side) => side.team.map((m) => m.moves.map((x) => x.pp))), steps: []};
  const news = new Set();
  for (let n = 0; state.phase !== 'over' && n < 400; n++) {
    steps++;
    const replacing = state.phase === 'replace';
    const actions = ['A', 'B'].map((id) => { const l = engine.legalActions(state, id); if (!l.length) return null;
      const moves = l.filter((x) => x.type === 'move'); return moves.length && pick(8) ? moves[pick(moves.length)] : l[pick(l.length)]; });
    const words = actions.map((x, s) => {
      if (!x) return '';
      if (x.type === 'move') return x.move === 'struggle' ? 'move 1' : `move ${state.sides[s].team[state.sides[s].active].moves.findIndex((m) => m.id === x.move) + 1}`;
      return `switch ${them.sides[s].pokemon.findIndex((p) => p.name === x.to) + 1}`;
    });
    log.push(words);
    drawn = {};
    const before = them.log.length;
    if (replacing) { for (const s of [0, 1]) if (words[s] && !them.choose(['p1', 'p2'][s], words[s])) throw new Error(`o Showdown recusou ${words[s]}: ${them.sides[s].choice.error}`); } else {
      for (const s of [0, 1]) if (!them.choose(['p1', 'p2'][s], words[s])) throw new Error(`o Showdown recusou ${words[s]}: ${them.sides[s].choice.error}`);
      turns++;
    }
    if (replacing) drawn = {};
    let events = [];
    const used = [];
    for (const x of actions) if (x) {
      const r = engine.reduce(state, x);
      if (!r.ok) throw new Error(`recusado aqui: ${r.reason}`);
      state = r.state;
      events = events.concat(r.events);
      used.push(...r.draws);
      if (state.phase === 'over') break;
    }
    for (const e of events) count(e.type === 'failed' || e.type === 'cannot-move' ? `${e.type}:${e.reason}` : e.type === 'damage' ? `dano:${e.cause}${e.critical ? '+crítico' : ''}` : e.type === 'move' ? `golpe:${e.move}` : e.type);
    const [a, b] = snapshot(state, them);
    /* O Showdown sorteia o efeito secundário até em quem já caiu; aqui não. Qualquer outra sobra é erro. */
    saved.steps.push({do: actions.map((x) => x && (x.move ?? `>${x.to}`)), draws: used.map((d) => [d.label, d.n, d.value]), showdown: JSON.parse(b)});
    /* Casos novos: tipo de evento por golpe e, em cada sorteio, os valores perto do limite. */
    let move = '';
    for (const e of events) { if (e.type === 'move') move = e.move; news.add([move, e.type, e.reason ?? e.cause ?? e.status ?? '', e.critical ?? '', e.effectiveness ?? '', e.stat ?? ''].join()); }
    for (const d of used) news.add(`${d.label},${d.n},${d.n > 30 ? d.value > 28 && d.value < 36 ? d.value : Math.floor(d.value / 10) : d.value}`);
    const left = Object.entries(drawn).flatMap(([k, v]) => v.map(() => k));
    const fell = events.some((e) => e.type === 'faint');
    if (a !== b || left.some((k) => k !== 'effect' || !fell)) {
      console.log(`LUTA ${number}, passo ${n}\naqui ${a}\nlá   ${b}\nsobrou ${left}\n${JSON.stringify(events, null, 0)}\n${them.log.slice(before).join('\n')}\n${JSON.stringify(teams.map((t) => t.map((m) => m.theirs)))}`);
      process.exit(1);
    }
  }
  if (state.phase === 'over') count('luta-terminada');
  const fresh = [...news].filter((k) => !covered.has(k));
  if (saveTo && state.phase === 'over' && saved.steps.length <= 16 && fresh.length >= Math.max(3, 14 - Math.floor(number / 120))) { for (const k of fresh) covered.add(k); kept.push(saved); }
}

console.log(JSON.stringify({regra: ruleId, especiesComparadas: pool.length, especiesDiferentes: differ, golpesDiferentes: moveDiffs}, null, 1));
for (let i = 1; i <= Number(battlesArg); i++) {
  try { fight(i); } catch (error) { console.log(`LUTA ${i}`); throw error; }
}
console.log(JSON.stringify({lutas: Number(battlesArg), turnos: turns, passos: steps, divergencias: 0, visto: Object.fromEntries(Object.entries(seen).sort())}, null, 1));
if (saveTo) {
  writeFileSync(saveTo, `{"rules":"${ruleId}","battles":[\n${kept.map((b) => JSON.stringify(b)).join(',\n')}\n]}\n`);
  console.log(`${kept.length} lutas guardadas, ${covered.size} casos`);
}
