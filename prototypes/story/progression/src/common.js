/* Peças pequenas usadas por todos os módulos. */
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/* A mesma regra de ID do sprint da Ilha: ASCII minúsculo com hífens, até 64 caracteres. */
export const isId = (value) => typeof value === 'string' && value.length <= 64 && ID.test(value);
export const isInt = (value, min) => Number.isSafeInteger(value) && value >= min;
export const isUnique = (list) => new Set(list).size === list.length;
export const isIdList = (value, max) => Array.isArray(value) && value.length <= max && value.every(isId) && isUnique(value);
export const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const copy = (value) => JSON.parse(JSON.stringify(value));

/* Objeto simples com estes campos: nem a mais, nem a menos. */
export function isRecord(value, keys) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  if (!keys) return true;
  const own = Reflect.ownKeys(value);
  return own.length === keys.length && keys.every((key) => own.includes(key));
}

/* Erro de montagem. Evento recusado nunca lança: volta com ok:false. */
export class StoryError extends Error {
  constructor(code, details = []) {
    super([code, ...details].join('\n  '));
    this.name = 'StoryError';
    this.code = code;
    this.details = details;
  }
}
