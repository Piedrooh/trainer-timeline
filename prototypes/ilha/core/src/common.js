/* Peças pequenas que todos os módulos usam. */
export const ID_MAX = 64;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/* Regra do contrato para todos os IDs: ASCII minúsculo com hífens. */
export function isId(value) {
  return typeof value === 'string' && value.length <= ID_MAX && ID.test(value);
}

export function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/* Nem campo a mais nem campo a menos. */
export function hasExactKeys(value, keys) {
  if (!isPlainObject(value)) return false;
  const own = Reflect.ownKeys(value);
  return own.length === keys.length && keys.every((key) => own.includes(key));
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/* Erro de montagem (definição, conta ou snapshot impossível). Eventos recusados nunca lançam: voltam com ok:false. */
export class QuestCoreError extends Error {
  constructor(code, detail) {
    super(detail ? code + ': ' + detail : code);
    this.name = 'QuestCoreError';
    this.code = code;
  }
}
