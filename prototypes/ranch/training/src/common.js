/* Peças pequenas usadas por todos os módulos. */

/* Os seis atributos, com os nomes e a ordem de dojo/data.json. */
export const STATS = Object.freeze(['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']);

/* As 25 Natures: [atributo que sobe, atributo que desce]. null nas cinco neutras. */
const natures = {
  __proto__: null,
  Hardy: null, Docile: null, Serious: null, Bashful: null, Quirky: null,
  Lonely: ['attack', 'defense'], Brave: ['attack', 'speed'], Adamant: ['attack', 'special-attack'], Naughty: ['attack', 'special-defense'],
  Bold: ['defense', 'attack'], Relaxed: ['defense', 'speed'], Impish: ['defense', 'special-attack'], Lax: ['defense', 'special-defense'],
  Timid: ['speed', 'attack'], Hasty: ['speed', 'defense'], Jolly: ['speed', 'special-attack'], Naive: ['speed', 'special-defense'],
  Modest: ['special-attack', 'attack'], Mild: ['special-attack', 'defense'], Quiet: ['special-attack', 'speed'], Rash: ['special-attack', 'special-defense'],
  Calm: ['special-defense', 'attack'], Gentle: ['special-defense', 'defense'], Sassy: ['special-defense', 'speed'], Careful: ['special-defense', 'special-attack']
};
Object.values(natures).forEach(Object.freeze);
export const NATURES = Object.freeze(natures);

/* As mesmas regras de ID de beta-data.js: uid da conta e id do Pokémon. */
export const isScope = (value) => typeof value === 'string' && value.length > 0 && value.length <= 128 && !value.includes('/') && value !== '.' && value !== '..';
export const isPokemonId = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value) && !/^__.*__$/.test(value) && value !== 'constructor' && value !== 'prototype';
export const isEventId = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value);

export const isInt = (value, min, max) => Number.isSafeInteger(value) && !Object.is(value, -0) && value >= min && value <= max;
export const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const sum = (row) => row.reduce((total, value) => total + value, 0);

/* Objeto simples, só com campos próprios de dados. keys: exatamente estes campos. */
export function isRecord(value, keys) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const own = Reflect.ownKeys(value);
  if (own.some((key) => typeof key !== 'string' || !('value' in Object.getOwnPropertyDescriptor(value, key)))) return false;
  return !keys || (own.length === keys.length && keys.every((key) => Object.hasOwn(value, key)));
}

/* Dentro do save, seis números na ordem de STATS. Fora dele, um objeto com os nomes. */
export const toRow = (table) => STATS.map((stat) => table[stat]);
export const toTable = (row) => Object.fromEntries(STATS.map((stat, i) => [stat, row[i]]));
export const isRow = (value, max) => Array.isArray(value) && value.length === 6 && Array.from(value).every((n) => isInt(n, 0, max));

/* Resumo curto de um texto. Serve para reconhecer, não é segurança. */
export function digest(text) {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x85ebca6b); b ^= b >>> 13;
  }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
}

export const fail = (reason, extra) => ({ok: false, reason, ...extra});
