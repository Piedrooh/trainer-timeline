/* Confere e prepara o catálogo entregue de fora. Nada aqui conhece espécie, golpe ou tipo por conta própria:
   o que não estiver no catálogo não existe, e o que estiver malfeito é recusado inteiro. */
import {BATTLE_STATS, CatalogError, clone, deepFreeze, fingerprint, isInt, isList, isPlain, isText} from './common.js';

/* Efeitos que o núcleo sabe executar. Um efeito fora desta lista recusa o catálogo, em vez de ser ignorado. */
export const STATUSES = Object.freeze(['paralysis', 'burn', 'poison']);
export const POWER_RULES = Object.freeze({
  'low-hp': 'mais forte com menos HP (Flail)',
  'foe-weight': 'pelo peso do alvo (Grass Knot)',
  'return-physical': 'devolve em dobro o dano físico do turno (Counter)',
  'return-special': 'devolve em dobro o dano especial do turno (Mirror Coat)',
  'double-after-same': 'dobra o poder se o outro já usou este golpe no turno (Round)'
});
/* Regra que parte do poder escrito no golpe; as outras tiram o poder de outro lugar. */
const KEEPS_POWER = ['double-after-same'];
const MULTIPLIERS = [0, 0.5, 1, 2];

const keysOf = (v) => (isPlain(v) ? Object.keys(v) : []);

function checkEffect(effect, move, path, bad) {
  if (!isPlain(effect)) return bad(path, 'bad-effect');
  const allowed = {stage: ['who', 'stats', 'chance'], status: ['status', 'chance'], confuse: ['chance', 'when'],
    flinch: ['chance'], protect: [], nothing: []};
  if (!isText(effect.do) || !Object.hasOwn(allowed, effect.do)) return bad(path, 'unknown-effect');
  for (const key of Object.keys(effect)) if (key !== 'do' && !allowed[effect.do].includes(key)) bad(`${path}.${key}`, 'unknown-field');
  if (effect.chance !== undefined && !isInt(effect.chance, 1, 100)) bad(`${path}.chance`, 'bad-chance');
  /* Efeito de golpe que causa dano é sempre secundário: a chance precisa estar escrita, mesmo que seja 100. */
  if (move.category !== 'status' && effect.chance === undefined) bad(`${path}.chance`, 'missing-chance');
  const onFoe = effect.do === 'status' || effect.do === 'confuse' || effect.do === 'flinch' || effect.who === 'foe';
  if (onFoe && move.target !== 'foe') bad(path, 'effect-needs-foe');
  switch (effect.do) {
    case 'stage': {
      if (effect.who !== 'self' && effect.who !== 'foe') bad(`${path}.who`, 'bad-who');
      const stats = keysOf(effect.stats);
      if (!stats.length) bad(`${path}.stats`, 'missing-stats');
      for (const stat of stats) {
        if (!BATTLE_STATS.includes(stat)) bad(`${path}.stats.${stat}`, 'unknown-stat');
        else if (!isInt(effect.stats[stat], -6, 6) || effect.stats[stat] === 0) bad(`${path}.stats.${stat}`, 'bad-stage');
      }
      break;
    }
    case 'status':
      if (!STATUSES.includes(effect.status)) bad(`${path}.status`, 'unsupported-status');
      break;
    case 'confuse':
      if (effect.when !== undefined && effect.when !== 'foe-raised-stage') bad(`${path}.when`, 'unknown-condition');
      break;
    case 'flinch':
      if (move.category === 'status') bad(path, 'flinch-needs-damage');
      break;
    case 'protect':
    case 'nothing':
      if (move.category !== 'status' || move.target !== 'self') bad(path, 'effect-needs-self-status');
      if (move.effects.length !== 1) bad(path, 'effect-must-be-alone');
      break;
    default:
  }
}

const MOVE_FIELDS = ['name', 'type', 'category', 'power', 'powerRule', 'accuracy', 'priority', 'pp', 'target', 'typeImmunity', 'effects', 'unsupported'];

function checkMove(id, move, types, bad) {
  const path = `moves.${id}`;
  if (!isPlain(move)) return bad(path, 'bad-move');
  for (const key of Object.keys(move)) if (!MOVE_FIELDS.includes(key)) bad(`${path}.${key}`, 'unknown-field');
  if (!isText(move.name)) bad(`${path}.name`, 'missing-name');
  /* Golpe que o núcleo ainda não sabe: fica listado, com o motivo, e nenhum time entra com ele. */
  if (move.unsupported !== undefined) {
    if (!isText(move.unsupported)) bad(`${path}.unsupported`, 'missing-reason');
    return undefined;
  }
  if (!types.includes(move.type)) bad(`${path}.type`, 'unknown-type');
  if (!['physical', 'special', 'status'].includes(move.category)) bad(`${path}.category`, 'bad-category');
  if (move.target !== 'foe' && move.target !== 'self') bad(`${path}.target`, 'bad-target');
  if (move.accuracy !== null && !isInt(move.accuracy, 1, 100)) bad(`${path}.accuracy`, 'bad-accuracy');
  if (!isInt(move.priority, -7, 5)) bad(`${path}.priority`, 'bad-priority');
  if (!isInt(move.pp, 5, 40) || move.pp % 5) bad(`${path}.pp`, 'bad-pp');
  if (move.typeImmunity !== undefined && typeof move.typeImmunity !== 'boolean') bad(`${path}.typeImmunity`, 'bad-type-immunity');
  if (!isList(move.effects)) return bad(`${path}.effects`, 'bad-effects');
  if (move.category === 'status') {
    if (move.power !== null || move.powerRule !== undefined) bad(`${path}.power`, 'status-with-power');
    if (!move.effects.length) bad(`${path}.effects`, 'status-without-effect');
    if (move.target === 'self' && move.accuracy !== null) bad(`${path}.accuracy`, 'self-with-accuracy');
  } else {
    if (move.target !== 'foe') bad(`${path}.target`, 'damage-needs-foe');
    if (move.typeImmunity !== undefined) bad(`${path}.typeImmunity`, 'only-for-status');
    if (move.powerRule !== undefined) {
      if (!isText(move.powerRule) || !Object.hasOwn(POWER_RULES, move.powerRule)) bad(`${path}.powerRule`, 'unknown-power-rule');
      if (!KEEPS_POWER.includes(move.powerRule) && move.power !== null) bad(`${path}.power`, 'power-and-rule');
    }
    if ((move.powerRule === undefined || KEEPS_POWER.includes(move.powerRule)) && !isInt(move.power, 1, 250)) bad(`${path}.power`, 'bad-power');
  }
  move.effects.forEach((effect, i) => checkEffect(effect, move, `${path}.effects.${i}`, bad));
  return undefined;
}

function checkSpecies(id, species, types, moves, bad) {
  const path = `species.${id}`;
  if (!isPlain(species)) return bad(path, 'bad-species');
  for (const key of Object.keys(species)) if (!['name', 'types', 'weight', 'learnset', 'source', 'unsupported'].includes(key)) bad(`${path}.${key}`, 'unknown-field');
  if (!isText(species.name)) bad(`${path}.name`, 'missing-name');
  /* Espécie que depende de algo que o núcleo não faz: continua no catálogo, com o motivo, e não entra em time. */
  if (species.unsupported !== undefined && !isText(species.unsupported)) bad(`${path}.unsupported`, 'missing-reason');
  const own = species.types;
  if (!isList(own, 1, 2) || new Set(own).size !== own.length || own.some((t) => !types.includes(t))) bad(`${path}.types`, 'bad-types');
  if (!(Number.isFinite(species.weight) && species.weight > 0)) bad(`${path}.weight`, 'bad-weight');
  if (!isList(species.learnset, 1) || new Set(species.learnset).size !== species.learnset.length) return bad(`${path}.learnset`, 'bad-learnset');
  for (const [i, move] of species.learnset.entries()) {
    if (!isText(move)) bad(`${path}.learnset.${i}`, 'bad-move-id');
    else if (!Object.hasOwn(moves, move)) bad(`${path}.learnset`, `unknown-move:${move}`);
  }
  return undefined;
}

/* Recebe o catálogo cru e devolve uma cópia congelada, com a impressão digital. Lança CatalogError com todos os problemas. */
export function compileCatalog(raw) {
  const problems = [];
  const bad = (path, code) => { problems.push({path, code}); };
  if (!isPlain(raw)) throw new CatalogError([{path: '', code: 'bad-catalog'}]);
  for (const key of Object.keys(raw)) if (!['source', 'typechart', 'moves', 'species'].includes(key)) bad(key, 'unknown-field');
  if (!isText(raw.source)) bad('source', 'missing-source');
  for (const key of ['typechart', 'moves', 'species']) if (!keysOf(raw[key]).length) bad(key, 'missing');
  if (problems.length) throw new CatalogError(problems);

  const types = Object.keys(raw.typechart);
  for (const type of types) {
    if (!isPlain(raw.typechart[type])) { bad(`typechart.${type}`, 'bad-row'); continue; }
    for (const [against, value] of Object.entries(raw.typechart[type])) {
      if (!types.includes(against)) bad(`typechart.${type}.${against}`, 'unknown-type');
      if (!MULTIPLIERS.includes(value)) bad(`typechart.${type}.${against}`, 'bad-multiplier');
    }
  }
  for (const [id, move] of Object.entries(raw.moves)) checkMove(id, move, types, bad);
  for (const [id, species] of Object.entries(raw.species)) checkSpecies(id, species, types, raw.moves, bad);
  if (problems.length) throw new CatalogError(problems);

  const data = clone(raw);
  return deepFreeze({...data, fingerprint: fingerprint(data)});
}

/* Produto da tabela de tipos contra um ou dois tipos. Par que não está na tabela vale 1. */
export function effectiveness(catalog, type, types) {
  const row = catalog.typechart[type];
  return types.reduce((total, t) => total * (Object.hasOwn(row, t) ? row[t] : 1), 1);
}
