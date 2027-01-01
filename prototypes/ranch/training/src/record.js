/* O treino de um Pokémon: IV original, IV treinado, EVs, Stat Points e as últimas mudanças.
   Espécie, forma, Nature e apelido não entram aqui: são do Trainer Card. Por isso evoluir não mexe no treino.
   Funções puras: recebem um registro, devolvem outro, e nunca alteram o que receberam. */
import {STATS, digest, fail, isEventId, isInt, isPokemonId, isRecord, isRow, isScope, sameJson, sum, toRow, toTable} from './common.js';
import {MAX_IV, SYSTEMS} from './formats.js';

/* Quantas mudanças ficam no histórico de cada Pokémon. A mais antiga sai; o treino em si nunca sai. */
export const HISTORY_LIMIT = 10;
const TARGETS = ['ivs', 'hyper', 'ev', 'sp'];
const TYPES = {ivs: ['ivs'], hyper: ['hyper'], add: ['ev', 'sp'], set: ['ev', 'sp'], reset: ['hyper', 'ev', 'sp']};
const ZERO = [0, 0, 0, 0, 0, 0];
const blankOf = (target) => (target === 'ivs' ? null : [...ZERO]);

export const blankRecord = () => ({rev: 0, ivs: null, hyper: [...ZERO], ev: [...ZERO], sp: [...ZERO], history: []});
const copy = (record) => JSON.parse(JSON.stringify(record));

function validValue(target, value) {
  if (target === 'ivs') return value === null || isRow(value, MAX_IV);
  if (target === 'hyper') return isRow(value, 1);
  return isRow(value, SYSTEMS[target].perStat) && sum(value) <= SYSTEMS[target].total;
}

/* Um registro lido do save. Além dos limites, o histórico tem de levar aos valores guardados. */
export function isValidRecord(record) {
  if (!isRecord(record, ['rev', 'ivs', 'hyper', 'ev', 'sp', 'history'])) return false;
  const {rev, history} = record;
  if (!isInt(rev, 1, Number.MAX_SAFE_INTEGER) || !TARGETS.every((target) => validValue(target, record[target]))) return false;
  if (!Array.isArray(history) || history.length !== Math.min(rev, HISTORY_LIMIT)) return false;
  const first = {}, last = {}, ids = new Set();
  for (let i = 0; i < history.length; i++) {
    const entry = history[i];
    if (!isRecord(entry, ['rev', 'eventId', 'type', 'target', 'before', 'after'])) return false;
    const {type, target, before, after} = entry;
    if (entry.rev !== rev - history.length + 1 + i || !isEventId(entry.eventId) || ids.has(entry.eventId)) return false;
    if (typeof type !== 'string' || !Object.hasOwn(TYPES, type) || !TYPES[type].includes(target)) return false;
    if (!validValue(target, before) || !validValue(target, after) || after === null || sameJson(before, after)) return false;
    if (target in last && !sameJson(last[target], before)) return false;
    /* zerar só dá zeros; somar e treinar o IV nunca tiram */
    if (type === 'reset' && sum(after) !== 0) return false;
    if ((type === 'add' || type === 'hyper') && after.some((n, k) => n < before[k])) return false;
    if (!(target in first)) first[target] = before;
    last[target] = after;
    ids.add(entry.eventId);
  }
  if (!TARGETS.every((target) => !(target in last) || sameJson(record[target], last[target]))) return false;
  /* o que já existia antes da primeira linha visível precisa caber nas mudanças que saíram do histórico */
  const hidden = rev - history.length;
  const earlier = TARGETS.filter((target) => !sameJson(target in first ? first[target] : record[target], blankOf(target))).length;
  return earlier <= hidden && !(hidden === 1 && earlier === 0);
}

/* O valor novo que o evento pede, ou a recusa. */
function nextValue(record, {type, target, values}) {
  const before = record[target];
  if (type === 'reset') return values === null ? {after: [...ZERO]} : fail('invalid-values');
  if (type === 'hyper') {
    if (!Array.isArray(values) || !values.length || values.length > 6 || !Array.from(values).every((stat) => STATS.includes(stat)) || new Set(values).size !== values.length) return fail('invalid-values');
    return {after: STATS.map((stat, i) => (values.includes(stat) ? 1 : before[i]))};
  }
  if (type === 'ivs') {
    if (!isRecord(values, STATS)) return fail('invalid-values');
    const row = toRow(values);
    return isRow(row, MAX_IV) ? {after: row} : fail('invalid-values', {limit: MAX_IV});
  }
  const cap = SYSTEMS[target];
  let row;
  if (type === 'set') {
    if (!isRecord(values, STATS) || !isRow(toRow(values), Number.MAX_SAFE_INTEGER)) return fail('invalid-values');
    row = toRow(values);
  } else {
    if (!isRecord(values)) return fail('invalid-values');
    const stats = Object.keys(values);
    if (!stats.length || !stats.every((stat) => STATS.includes(stat) && isInt(values[stat], 1, Number.MAX_SAFE_INTEGER))) return fail('invalid-values');
    row = before.map((n, i) => n + (Object.hasOwn(values, STATS[i]) ? values[STATS[i]] : 0));
  }
  /* passou do limite: recusa inteira, nunca corta em silêncio */
  const over = row.findIndex((n) => n > cap.perStat);
  if (over >= 0) return fail('stat-limit', {stat: STATS[over], limit: cap.perStat});
  if (sum(row) > cap.total) return fail('total-limit', {limit: cap.total});
  return {after: row};
}

const EVENT = ['eventId', 'scope', 'pokemonId', 'rev', 'type', 'target', 'values', 'confirm'];
/* O evento repetido dá, sobre o valor de antes, o mesmo resultado que já está no histórico? */
const sameChange = (entry, event) => entry.type === event.type && entry.target === event.target && sameJson(nextValue({[entry.target]: entry.before}, event).after, entry.after);
const show = (target, value) => (value === null ? null : target === 'hyper' ? STATS.filter((_, i) => value[i]) : toTable(value));

/* Confere o evento e calcula a mudança, sem aplicar. */
function plan(record, event) {
  if (!isRecord(event, EVENT)) return fail('invalid-event');
  const {eventId, scope, pokemonId, rev, type, target, confirm} = event;
  if (!isEventId(eventId) || !isScope(scope) || !isPokemonId(pokemonId) || !isInt(rev, 0, Number.MAX_SAFE_INTEGER)) return fail('invalid-event');
  if (typeof type !== 'string' || !Object.hasOwn(TYPES, type) || !TYPES[type].includes(target)) return fail('invalid-event');
  if (confirm !== null && typeof confirm !== 'string') return fail('invalid-event');
  const seen = record.history.find((entry) => entry.eventId === eventId);
  if (seen) return fail(sameChange(seen, event) ? 'already-applied' : 'event-id-reused');
  const next = nextValue(record, event);
  if (next.reason === 'invalid-values') return next;
  if (rev !== record.rev) return fail('stale-revision', {rev: record.rev});
  if (next.ok === false) return next;
  const before = record[target], after = next.after;
  if (sameJson(before, after)) return fail('no-change');
  /* perde algo que já estava guardado: precisa de um sim de quem joga */
  const lowers = before === null ? [] : STATS.filter((_, i) => after[i] < before[i]);
  const needsConfirm = target === 'ivs' ? before !== null : lowers.length > 0;
  const token = digest(JSON.stringify([scope, pokemonId, rev, type, target, before, after]));
  return {ok: true, target, before, after, lowers, needsConfirm, token};
}

/* O que mudaria, para a tela mostrar antes de perguntar. confirm vem quando a mudança apaga algo. */
export function previewChange(record, event) {
  const change = plan(record, event);
  if (!change.ok) return change;
  const {target, before, after, lowers, needsConfirm, token} = change;
  return {ok: true, target, before: show(target, before), after: show(target, after), lowers, needsConfirm, confirm: needsConfirm ? token : null};
}

/* {ok:true, record} com o registro novo, ou {ok:false, reason}. */
export function applyChange(record, event) {
  const change = plan(record, event);
  if (!change.ok) return change;
  const {target, before, after, needsConfirm, token, lowers} = change;
  if (needsConfirm && event.confirm === null) return fail('confirmation-required', {lowers});
  if (event.confirm !== null && event.confirm !== token) return fail('confirmation-mismatch');
  if (record.rev >= Number.MAX_SAFE_INTEGER) return fail('revision-limit');
  const next = copy(record);
  next.rev += 1;
  next[target] = [...after];
  next.history.push({rev: next.rev, eventId: event.eventId, type: event.type, target, before: before && [...before], after: [...after]});
  next.history = next.history.slice(-HISTORY_LIMIT);
  return {ok: true, record: next};
}

/* O registro como o resto do jogo lê: com nomes, sem nada do formato interno. */
export function describe(scope, pokemonId, record) {
  const left = (system) => SYSTEMS[system].total - sum(record[system]);
  return {
    scope, pokemonId, rev: record.rev,
    ivs: show('ivs', record.ivs), hyper: show('hyper', record.hyper),
    ev: show('ev', record.ev), sp: show('sp', record.sp),
    left: {ev: left('ev'), sp: left('sp')},
    history: record.history.map(({rev, eventId, type, target, before, after}) => ({rev, eventId, type, target, before: show(target, before), after: show(target, after)}))
  };
}
