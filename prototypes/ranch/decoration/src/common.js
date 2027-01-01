/* Peças pequenas usadas por todos os módulos. */
/* A mesma regra de ID dos outros sprints: ASCII minúsculo com hífens, até 64 caracteres. */
export const isId = (value) => typeof value === 'string' && value.length <= 64 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
export const isInt = (value, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max;
export const isUnique = (list) => new Set(list).size === list.length;
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const copy = (value) => JSON.parse(JSON.stringify(value));
export const fail = (reason, more) => ({ok: false, reason, ...more});

/* Objeto simples com estes campos: nem a mais, nem a menos. */
export function isRecord(value, keys) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const own = Reflect.ownKeys(value);
  return own.length === keys.length && keys.every((key) => own.includes(key));
}
/* Mesma informação, campos sempre na mesma ordem: dois estados iguais viram o mesmo texto. */
export const pick = (keys) => (value) => Object.fromEntries(keys.map((key) => [key, value[key]]));
