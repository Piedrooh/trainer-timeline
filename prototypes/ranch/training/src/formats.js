/* Limites por formato. Cada número vem com a fonte; os links estão no README, em "Fontes". */
import {isInt, isRecord} from './common.js';

/* As duas formas de treinar que existem nos jogos. Cada uma tem a sua distribuição guardada, e uma nunca vira a outra sozinha. */
export const SYSTEMS = Object.freeze({
  ev: Object.freeze({perStat: 252, total: 510}),   /* EVs da série principal, da sexta geração em diante */
  sp: Object.freeze({perStat: 32, total: 66})      /* Stat Points do Pokémon Champions */
});
export const MAX_IV = 31;

const FIELDS = ['id', 'name', 'level', 'formula', 'ivs', 'hyper', 'points', 'fixedHpAsBase', 'source'];

/* Monta um formato novo ou lança TypeError. Um formato pode apertar o limite do sistema, nunca passar dele. */
export function defineFormat(def) {
  const bad = (why) => { throw new TypeError('invalid-format: ' + why); };
  if (!isRecord(def, FIELDS)) bad('fields');
  const {id, name, level, formula, ivs, hyper, points, fixedHpAsBase, source} = def;
  if (typeof id !== 'string' || id.length > 64 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) bad('id');
  if (typeof name !== 'string' || !name.trim()) bad('name');
  if (!isInt(level, 1, 100)) bad('level');
  if (formula !== 'series' && formula !== 'champions') bad('formula');
  if (ivs !== 'own' && ivs !== 'max') bad('ivs');
  if (typeof hyper !== 'boolean' || (hyper && ivs !== 'own')) bad('hyper');
  if (fixedHpAsBase !== null && !isInt(fixedHpAsBase, 1, 255)) bad('fixedHpAsBase');
  if (typeof source !== 'string' || !source.trim()) bad('source');
  if (points !== null) {
    if (!isRecord(points, ['system', 'perStat', 'total']) || !Object.hasOwn(SYSTEMS, points.system)) bad('points');
    const cap = SYSTEMS[points.system];
    if (!isInt(points.perStat, 0, cap.perStat) || !isInt(points.total, 0, cap.total)) bad('limits');
    if (points.system !== (formula === 'series' ? 'ev' : 'sp')) bad('system');
  }
  /* a conta do Champions só é conhecida no nível 50 e com todo IV em 31 */
  if (formula === 'champions' && (level !== 50 || ivs !== 'max')) bad('champions');
  return Object.freeze({...def, points: points && Object.freeze({...points})});
}

const list = [
  /* O Dojo publicado: nível 50, IV 31, sem treino. Existe para mostrar que nada aqui muda a luta de hoje. */
  {id: 'dojo-atual', name: 'Dojo publicado', level: 50, formula: 'series', ivs: 'max', hyper: false, points: null,
    fixedHpAsBase: 45, source: 'dojo/treino-regras.js (baseStats) em bf9b922'},
  /* Scarlet e Violet, com o nível ajustado para 50. IV 31 para todos é escolha do mantenedor (01/01/2027), não regra dos jogos:
     o formato só calcula com 31, e o IV original desconhecido continua desconhecido no registro */
  {id: 'serie-nv50', name: 'Série principal, nível 50', level: 50, formula: 'series', ivs: 'max', hyper: false, points: {system: 'ev', perStat: 252, total: 510},
    fixedHpAsBase: null, source: 'README, fontes F1 a F5 e O3'},
  {id: 'champions-nv50', name: 'Pokémon Champions, nível 50', level: 50, formula: 'champions', ivs: 'max', hyper: false, points: {system: 'sp', perStat: 32, total: 66},
    fixedHpAsBase: null, source: 'README, fontes F2, F3, F5 e F6'}
];
export const FORMATS = Object.freeze(Object.fromEntries(list.map((def) => [def.id, defineFormat(def)])));
export const isFormat = (value) => isRecord(value, FIELDS) && Object.isFrozen(value) && (() => { try { defineFormat(value); return true; } catch { return false; } })();
