/* Peças pequenas usadas por todos os módulos. */
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/* A mesma regra de ID do sprint da Ilha: ASCII minúsculo com hífens, até 64 caracteres. */
export const isId = (value) => typeof value === 'string' && value.length <= 64 && ID.test(value);
export const isInt = (value, min) => Number.isSafeInteger(value) && value >= min;
export const isUnique = (list) => new Set(list).size === list.length;
export const isIdList = (value, max) => Array.isArray(value) && value.length <= max && value.every(isId) && isUnique(value);
export const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const copy = (value) => JSON.parse(JSON.stringify(value));

/* Dois números de 32 bits tirados de um texto. Serve para comparar e reconhecer, não é segurança. */
export function digest(text) {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x85ebca6b); b ^= b >>> 13;
  }
  return [a >>> 0, b >>> 0];
}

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
