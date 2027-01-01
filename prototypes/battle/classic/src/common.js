/* Peças pequenas usadas por todos os módulos. */
export const STATS = Object.freeze(['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']);
/* Os que têm estágio de -6 a +6 durante a luta. */
export const BATTLE_STATS = Object.freeze([...STATS.slice(1), 'accuracy', 'evasion']);

export class CatalogError extends Error {
  constructor(problems) {
    super(`Catálogo recusado: ${problems.slice(0, 5).map((p) => `${p.path}: ${p.code}`).join('; ')}${problems.length > 5 ? ` e mais ${problems.length - 5}` : ''}`);
    this.name = 'CatalogError';
    this.problems = problems;
  }
}

export class SetupError extends Error {
  constructor(problems) {
    super(`Batalha recusada: ${problems.slice(0, 5).map((p) => `${p.path}: ${p.code}`).join('; ')}${problems.length > 5 ? ` e mais ${problems.length - 5}` : ''}`);
    this.name = 'SetupError';
    this.problems = problems;
  }
}

export const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
export const isText = (v) => typeof v === 'string' && v.length > 0;
export const isPlain = (v) => {
  if (v === null || typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};
/* Lista de verdade: no tamanho pedido e sem buraco. forEach, map e some pulam buracos, então `new Array(2)` passaria calado por eles. */
export function isList(v, min = 0, max = Infinity) {
  if (!Array.isArray(v) || v.length < min || v.length > max) return false;
  for (let i = 0; i < v.length; i++) if (!Object.hasOwn(v, i)) return false;
  return true;
}
/* As chaves certas, sem faltar nem sobrar. */
export const hasOnly = (v, keys) => isPlain(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));
export const isStats = (v) => hasOnly(v, STATS) && STATS.every((k) => isInt(v[k], 1, 9999));
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const clone = (v) => JSON.parse(JSON.stringify(v));

export function deepFreeze(v) {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const key of Object.keys(v)) deepFreeze(v[key]);
  }
  return v;
}

/* JSON com as chaves em ordem: dois objetos iguais dão o mesmo texto. */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map((x) => canonical(x === undefined ? null : x)).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

/* Impressão digital para notar que o catálogo ou o resultado mudou: FNV-1a de 32 bits com duas sementes.
   Serve para achar engano, não para barrar quem queira falsificar. */
export function fingerprint(v) {
  const text = canonical(v);
  let a = 0x811c9dc5;
  let b = 0x01234567;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x01000193);
  }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
}
