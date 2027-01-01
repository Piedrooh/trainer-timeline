/* Atributos finais por formato. Só usa espécie, IV, treino e Nature: amizade, conta, raridade e prêmio não entram na conta. */
import {NATURES, STATS, fail, isInt, isPokemonId, isRecord, isRow, isScope, sum, toRow, toTable} from './common.js';
import {MAX_IV, SYSTEMS, isFormat} from './formats.js';

export const PROFILE_SCHEMA = 'pokeranch-battle-profile';
export const PROFILE_VERSION = 1;
const ZERO = [0, 0, 0, 0, 0, 0];

/* Inteiros do começo ao fim: n * 110 / 100 não escorrega como n * 1.1. */
function withNature(value, stat, nature) {
  const effect = NATURES[nature];
  return !effect ? value : stat === effect[0] ? Math.floor(value * 110 / 100) : stat === effect[1] ? Math.floor(value * 90 / 100) : value;
}

/* base, ivs e points são seis números na ordem de STATS. fixedHp é a vida fixa da espécie (Shedinja), ou null. */
function finalStats(format, {base, fixedHp}, ivs, points, nature) {
  return STATS.map((stat, i) => {
    let b = base[i];
    if (stat === 'hp' && fixedHp !== null) {
      if (format.fixedHpAsBase === null) return fixedHp;
      b = format.fixedHpAsBase;
    }
    if (format.formula === 'champions') return stat === 'hp' ? b + points[i] + 75 : withNature(b + points[i] + 20, stat, nature);
    const core = Math.floor((2 * b + ivs[i] + Math.floor(points[i] / 4)) * format.level / 100);
    return stat === 'hp' ? core + format.level + 10 : withNature(core + 5, stat, nature);
  });
}

/* O treino como session.training() devolve. */
function readTraining(training) {
  if (!isRecord(training) || !isScope(training.scope) || !isPokemonId(training.pokemonId) || !isInt(training.rev, 0, Number.MAX_SAFE_INTEGER)) return null;
  const table = (value, max) => isRecord(value, STATS) && isRow(toRow(value), max) ? toRow(value) : null;
  const ivs = training.ivs === null ? null : table(training.ivs, MAX_IV);
  const {hyper} = training;
  if (training.ivs !== null && !ivs) return null;
  if (!Array.isArray(hyper) || !Array.from(hyper).every((stat) => STATS.includes(stat)) || new Set(hyper).size !== hyper.length) return null;
  const points = {};
  for (const system of Object.keys(SYSTEMS)) {
    points[system] = table(training[system], SYSTEMS[system].perStat);
    if (!points[system] || sum(points[system]) > SYSTEMS[system].total) return null;
  }
  return {ivs, hyper, points};
}

/* O treino cabe neste formato? problems vazio quando cabe. Nunca corta para caber. */
function limitsOf(format, read) {
  const problems = [];
  if (format.ivs === 'own') {
    const missing = STATS.filter((stat) => !(read && read.ivs) && !(format.hyper && read && read.hyper.includes(stat)));
    if (missing.length) problems.push({code: 'iv-missing', stats: missing});
  }
  if (format.points && read) {
    const row = read.points[format.points.system], {perStat, total} = format.points;
    row.forEach((value, i) => { if (value > perStat) problems.push({code: 'stat-limit', stat: STATS[i], value, limit: perStat}); });
    if (sum(row) > total) problems.push({code: 'total-limit', value: sum(row), limit: total});
  }
  return problems;
}

/* {ok, problems} para a tela avisar antes da luta. training pode ser null: quem nunca treinou. */
export function checkFormat(format, training) {
  if (!isFormat(format)) return fail('invalid-format');
  const read = training === null ? null : readTraining(training);
  if (training !== null && !read) return fail('invalid-training');
  const problems = limitsOf(format, read);
  return {ok: !problems.length, problems};
}

const isText = (value, max) => typeof value === 'string' && value.length <= max;

/* Perfil pronto para a batalha: cópia solta, em JSON, sem a conta e sem o histórico.
   card vem do Trainer Card e species do catálogo de espécies; os dois são só lidos. */
export function exportProfile({format, scope, card, species, training = null} = {}) {
  if (!isFormat(format)) return fail('invalid-format');
  if (!isScope(scope)) return fail('invalid-scope');
  if (!isRecord(card) || !isPokemonId(card.id) || !isText(card.species, 100) || !card.species || !isText(card.form, 32) || !isText(card.nickname, 100)) return fail('invalid-card');
  if (!isText(card.nature, 32) || (card.nature !== '' && !(card.nature in NATURES))) return fail('invalid-nature');
  if (!isRecord(species) || !isRow(species.base, 255) || !species.base.every((n) => n >= 1) || !(species.fixedHp === null || isInt(species.fixedHp, 1, 999))) return fail('invalid-species');
  /* evoluiu ou mudou de forma e o host trouxe os atributos da anterior */
  if (species.species !== card.species || species.form !== card.form) return fail('species-mismatch');
  let read = null;
  if (training !== null) {
    read = readTraining(training);
    if (!read) return fail('invalid-training');
    if (training.scope !== scope) return fail('scope-mismatch');
    if (training.pokemonId !== card.id) return fail('pokemon-mismatch');
  }
  const problems = limitsOf(format, read);
  if (problems.length) return fail('format-limit', {problems});

  const hyper = format.hyper && read ? read.hyper : [];
  const ivs = STATS.map((stat, i) => (format.ivs === 'max' || hyper.includes(stat) ? MAX_IV : read.ivs[i]));
  const points = format.points && read ? read.points[format.points.system] : ZERO;
  return {ok: true, profile: {
    schema: PROFILE_SCHEMA, version: PROFILE_VERSION,
    format: {id: format.id, level: format.level, formula: format.formula},
    pokemon: {id: card.id, species: card.species, form: card.form, nickname: card.nickname, nature: card.nature || null},
    base: toTable(species.base),
    ivs: toTable(ivs),
    points: {system: format.points ? format.points.system : null, values: toTable(points)},
    stats: toTable(finalStats(format, species, ivs, points, card.nature))
  }};
}
