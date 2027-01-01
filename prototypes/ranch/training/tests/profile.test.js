import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync, readFileSync} from 'node:fs';
import {FORMATS, NATURES, STATS, blankRecord, defineFormat, exportProfile} from '../index.js';
import {A, B, ESTRITA, MAX, cards, confirmed, especies, freeze, open, six} from './helpers.js';

const DOJO = FORMATS['dojo-atual'], SERIE = FORMATS['serie-nv50'], CHAMPIONS = FORMATS['champions-nv50'];
const ID = cards.faisca.id;
const training = (over = {}) => ({scope: A, pokemonId: ID, rev: 1, ivs: {...MAX}, hyper: [], ev: six(), sp: six(), ...over});
const out = (format, over = {}) => exportProfile({format, scope: A, card: cards.faisca, species: especies.brasinha, training: null, ...over});
const stats = (format, over) => { const r = out(format, over); assert.equal(r.ok, true, JSON.stringify(r)); return Object.values(r.profile.stats); };
const plain = (base, nature, t, format = SERIE) => stats(format, {card: {...cards.faisca, nature}, species: {...especies.brasinha, base}, training: t});

test('conta da série: o Garchomp nível 78 do exemplo público (F3)', () => {
  const nv78 = defineFormat({...ESTRITA, id: 'teste-nv78', level: 78, source: 'F3'});
  const t = training({ivs: six(24, 12, 30, 16, 23, 5), ev: six(74, 190, 91, 48, 84, 23)});
  assert.deepEqual(plain([108, 130, 95, 80, 85, 102], 'Adamant', t, nv78), [289, 278, 193, 135, 171, 171]);
});

test('conta da série no nível 50: Minun e Garchomp da tabela de DOJO-BALANCE-V3.md', () => {
  assert.deepEqual(plain([60, 40, 50, 75, 85, 95], 'Hardy', training()), [135, 60, 70, 95, 105, 115]);
  assert.deepEqual(plain([108, 130, 95, 80, 85, 102], 'Hardy', training()), [183, 150, 115, 100, 105, 122]);
});

test('EV conta de 4 em 4, e no nível 50 com IV 31 o primeiro ponto vem com 4 e os outros com 8', () => {
  const hp = (ev) => plain([100, 100, 100, 100, 100, 100], 'Hardy', training({ev: six(ev)}))[0];
  assert.deepEqual([0, 3, 4, 11, 12, 20, 251, 252].map(hp), [175, 175, 176, 176, 177, 178, 206, 207]);
});

test('Champions: cada ponto vale 1 antes da Nature, e dá o mesmo que a conta da série com EV 8n-4', () => {
  let compared = 0;
  for (let base = 1; base <= 255; base++) for (let sp = 0; sp <= 32; sp++) {
    for (const nature of ['Hardy', 'Adamant', 'Modest']) {
      const row = [base, base, base, base, base, base], ev = sp && 8 * sp - 4;
      const a = plain(row, nature, training({sp: six(sp, sp)}), CHAMPIONS);
      assert.deepEqual(a.slice(0, 2), plain(row, nature, training({ev: six(ev, ev)})).slice(0, 2));
      compared += 2;
    }
  }
  assert.equal(compared, 50490);
  assert.equal(plain([100, 100, 100, 100, 100, 100], 'Hardy', training({sp: six(32)}), CHAMPIONS)[0], 207);
});

test('Nature: sobe um atributo em 10%, desce outro em 10%, nunca a vida; as neutras não mexem', () => {
  for (const nature of Object.keys(NATURES)) {
    const row = plain([100, 100, 100, 100, 100, 100], nature, training());
    STATS.forEach((stat, i) => {
      const [up, down] = NATURES[nature] ?? [];
      assert.equal(row[i], stat === 'hp' ? 175 : stat === up ? 132 : stat === down ? 108 : 120);
    });
  }
  assert.equal(Object.keys(NATURES).length, 25);
  assert.equal(new Set(Object.values(NATURES).filter(Boolean).map(String)).size, 20);
});

/* O Dojo de verdade, só para leitura. Fica na mesma árvore, três pastas acima. */
const dojoUrl = new URL('../../../../dojo/treino-regras.js', import.meta.url);
test('formato do Dojo: igual ao baseStats publicado nas 1.090 fichas e 25 Natures, com ou sem treino', {skip: !existsSync(dojoUrl) && 'sem a pasta dojo'}, () => {
  const {baseStats, NAT} = createRequire(import.meta.url)('../../../../dojo/treino-regras.js');
  const data = JSON.parse(readFileSync(new URL('../../../../dojo/data.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.fromEntries(Object.entries(NATURES).map(([k, v]) => [k, v ? v.join(' ') : ''])), {...NAT});
  const trained = training({ivs: six(), ev: six(252, 252, 6), sp: six(32, 32, 2), hyper: ['hp']});
  let compared = 0;
  for (const [key, sheet] of Object.entries(data.species)) {
    const card = {...cards.faisca, species: key}, species = {species: key, form: '', base: sheet.base, fixedHp: sheet.id === 292 ? 1 : null};
    for (const nature of Object.keys(NATURES)) for (const t of [null, trained]) {
      assert.deepEqual(out(DOJO, {card: {...card, nature}, species, training: t}).profile.stats, baseStats(sheet, nature), key + ' ' + nature);
      compared++;
    }
  }
  assert.equal(compared, 54500);
});

test('vida fixa da espécie: 1 nos formatos dos jogos, e a regra própria do Dojo no do Dojo', () => {
  const same = {card: {...cards.vazio}, species: especies.casquinha};
  assert.equal(stats(CHAMPIONS, same)[0], 1);
  assert.equal(stats(SERIE, {...same, training: training({pokemonId: 'casca-1', ev: six(252)})})[0], 1);
  assert.equal(stats(DOJO, same)[0], 120);
});

test('evoluir ou mudar de forma: o treino fica igual, e a conta usa a espécie nova', async () => {
  const {session, go, storage} = open();
  await go({type: 'ivs', target: 'ivs', values: six(31, 10, 20, 31, 25, 31)});
  await go({type: 'hyper', target: 'hyper', values: ['attack']});
  await go({type: 'set', values: six(4, 0, 0, 252, 0, 252)});
  const before = session.training(ID), raw = [...storage.data];
  const small = out(SERIE, {training: before}).profile;
  for (const key of ['brasaurion', 'brasaurion-gelo']) {
    const card = freeze({...cards.faisca, species: especies[key].species, form: especies[key].form});
    assert.equal(out(SERIE, {card, training: before}).reason, 'species-mismatch');   /* atributos da fase anterior */
    const big = out(SERIE, {card, species: especies[key], training: before}).profile;
    assert.deepEqual([big.ivs, big.points], [small.ivs, small.points]);
    assert.deepEqual([big.pokemon.id, big.pokemon.nickname, big.pokemon.nature], [ID, 'Faísca', 'Timid']);
    assert.notDeepEqual(big.stats, small.stats);
  }
  assert.deepEqual(session.training(ID), before);
  assert.deepEqual([...storage.data], raw);
  assert.ok(!/Faísca|Brasinha|Timid/.test(raw[0][1]), 'nada do card entra no save do treino');
});

test('IV treinado vale 31 no formato com IV próprio; o original continua no registro', () => {
  const t = training({ivs: six(0, 0, 0, 0, 0, 0), hyper: ['speed']});
  const {profile} = out(ESTRITA, {training: t});
  assert.deepEqual(profile.ivs, six(0, 0, 0, 0, 0, 31));
  assert.deepEqual(t.ivs, six());
});

test('treino é opcional: quem nunca treinou exporta nos três formatos, e fica igual a quem tem zero pontos', () => {
  for (const format of [DOJO, SERIE, CHAMPIONS]) {
    assert.deepEqual(out(format), out(format, {training: training()}));
  }
});

test('no formato com IV próprio, sem IV registrado não sai perfil, e o módulo não inventa um', () => {
  assert.deepEqual(out(ESTRITA), {ok: false, reason: 'format-limit', problems: [{code: 'iv-missing', stats: [...STATS]}]});
  assert.deepEqual(out(ESTRITA, {training: training({ivs: null, hyper: ['hp', 'attack', 'defense', 'special-attack']})}).problems, [{code: 'iv-missing', stats: ['special-defense', 'speed']}]);
  assert.equal(out(ESTRITA, {training: training({ivs: null, hyper: [...STATS]})}).ok, true);
});

test('série com IV 31 para todos: o que está registrado não pesa, e o IV desconhecido continua desconhecido', async () => {
  const none = out(SERIE);
  assert.equal(none.ok, true);
  assert.deepEqual(none.profile.ivs, MAX);
  for (const t of [training({ivs: null}), training({ivs: six()}), training({ivs: six(3, 7, 0, 31, 12, 1), hyper: ['speed']})]) assert.deepEqual(out(SERIE, {training: t}), none);
  /* só os EVs fazem diferença */
  assert.notDeepEqual(out(SERIE, {training: training({ivs: null, ev: six(252)})}).profile.stats, none.profile.stats);
  const {session, go} = open();
  await go({values: {speed: 252}});
  assert.equal(out(SERIE, {training: session.training(ID)}).profile.ivs.speed, 31);
  assert.equal(session.training(ID).ivs, null);
});

test('treino que passa do formato recusa o perfil inteiro, sem cortar', () => {
  const tight = defineFormat({...CHAMPIONS, id: 'teste-sem-pontos', points: {system: 'sp', perStat: 0, total: 0}, source: 'inventado para o teste'});
  const r = out(tight, {training: training({sp: six(1)})});
  assert.equal(r.reason, 'format-limit');
  assert.deepEqual(r.problems.map((p) => p.code), ['stat-limit', 'total-limit']);
  assert.equal(out(tight, {training: training()}).ok, true);
});

test('conta A e conta B com o mesmo ID de Pokémon: o treino de uma não serve na outra', async () => {
  const a = open(A), b = open(B, a.storage, a.locks);
  await a.go({target: 'sp', values: {speed: 32}});
  const t = a.session.training(ID);
  assert.equal(b.session.training(ID), null);
  assert.equal(out(CHAMPIONS, {scope: B, training: t}).reason, 'scope-mismatch');
  assert.equal(out(CHAMPIONS, {card: {...cards.faisca, id: 'outro'}, training: t}).reason, 'pokemon-mismatch');
  assert.equal(stats(CHAMPIONS, {scope: B, training: b.session.training(ID)})[5], 99);
  assert.equal(stats(CHAMPIONS, {training: t})[5], 134);
});

test('sem vantagem inventada: amizade, shiny, prêmio ou nível a mais no card não mudam o perfil', () => {
  const loaded = {...cards.faisca, amizade: 100, level: 100, ivs: MAX, medalhas: 9, shiny: false, habitat: 'lago', bonus: {speed: 999}};
  for (const format of [DOJO, CHAMPIONS]) assert.deepEqual(out(format, {card: loaded}), out(format));
});

test('o perfil é JSON solto, com schema e sem a conta', () => {
  const {profile} = out(CHAMPIONS, {training: training({sp: six(0, 0, 2, 32, 0, 32)})});
  assert.deepEqual(JSON.parse(JSON.stringify(profile)), profile);
  assert.ok(!JSON.stringify(profile).includes(A));
  assert.deepEqual(profile, {
    schema: 'pokeranch-battle-profile', version: 1,
    format: {id: 'champions-nv50', level: 50, formula: 'champions'},
    pokemon: {id: 'a1b2c3d4', species: 'Brasinha', form: '', nickname: 'Faísca', nature: 'Timid'},
    base: six(40, 50, 35, 60, 45, 70), ivs: MAX, points: {system: 'sp', values: six(0, 0, 2, 32, 0, 32)},
    stats: six(115, 63, 57, 112, 65, 134)
  });
  profile.stats.hp = 999; profile.base.hp = 999;
  assert.equal(out(CHAMPIONS).profile.stats.hp, 115);
  assert.equal(out(CHAMPIONS).profile.pokemon.nature, 'Timid');
  assert.equal(out(CHAMPIONS, {card: cards.vazio, species: especies.casquinha}).profile.pokemon.nature, null);
});

test('entrada inválida volta com motivo, sem lançar', () => {
  const nature = (value) => ({card: {...cards.faisca, nature: value}}), species = (over) => ({species: {...especies.brasinha, ...over}});
  const cases = [
    ['invalid-format', {format: {...CHAMPIONS}}], ['invalid-format', {format: null}], ['invalid-format', {format: 'champions-nv50'}], ['invalid-format', {format: Object.freeze({...CHAMPIONS, level: 99})}],
    ['invalid-scope', {scope: ''}], ['invalid-scope', {scope: undefined}],
    ['invalid-card', {card: null}], ['invalid-card', {card: {...cards.faisca, id: '__proto__'}}], ['invalid-card', {card: {...cards.faisca, species: ''}}], ['invalid-card', {card: {...cards.faisca, nickname: 5}}], ['invalid-card', {card: {...cards.faisca, form: undefined}}],
    ['invalid-nature', nature('Turbo')], ['invalid-nature', nature('toString')], ['invalid-nature', nature('__proto__')], ['invalid-nature', nature(null)], ['invalid-nature', nature('timid')],
    ['invalid-species', species({base: [1, 2, 3]})], ['invalid-species', species({base: [0, 1, 1, 1, 1, 1]})], ['invalid-species', species({base: [256, 1, 1, 1, 1, 1]})], ['invalid-species', species({base: ['40', 1, 1, 1, 1, 1]})],
    ['invalid-species', species({fixedHp: undefined})], ['invalid-species', species({fixedHp: 0})], ['invalid-species', {species: null}],
    ['invalid-training', {training: {}}], ['invalid-training', {training: blankRecord()}], ['invalid-training', {training: training({sp: six(33)})}], ['invalid-training', {training: training({sp: six(32, 32, 32)})}],
    ['invalid-training', {training: training({ev: six(-4)})}], ['invalid-training', {training: training({ivs: six(32)})}], ['invalid-training', {training: training({hyper: ['sorte']})}], ['invalid-training', {training: training({hyper: ['hp', 'hp']})}], ['invalid-training', {training: 5}]
  ];
  for (const [reason, over] of cases) assert.equal(out(CHAMPIONS, over).reason, reason, JSON.stringify(over));
  assert.equal(exportProfile().reason, 'invalid-format');
});

test('exportar mil moradores não cria treino, não grava e não mexe na lista', async () => {
  const {session, storage, go} = open();
  await go({target: 'sp', values: {speed: 4}});
  const raw = [...storage.data], writes = storage.writes;
  const ranch = freeze(Array.from({length: 1000}, (_, i) => ({...cards.faisca, id: i ? 'morador-' + i : ID})));
  const profiles = ranch.map((card) => out(CHAMPIONS, {card, training: session.training(card.id)}));
  assert.ok(profiles.every((p) => p.ok));
  assert.deepEqual([profiles[0].profile.stats.speed, profiles[1].profile.stats.speed], [103, 99]);
  assert.deepEqual(session.trained(), [ID]);
  assert.deepEqual([...storage.data], raw);
  assert.equal(storage.writes, writes);
});
