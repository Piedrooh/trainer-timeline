/* Confere um JSON contra os arquivos de schema/. Lê só as palavras do JSON Schema que os nossos schemas usam;
   uma palavra desconhecida é erro na hora, para nenhuma regra do schema ficar sem efeito. */
const KNOWN = new Set(['$schema', 'title', 'description', '$defs', '$ref', 'type', 'const', 'enum', 'pattern', 'maxLength', 'minimum', 'maximum',
  'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'required', 'properties', 'additionalProperties', 'propertyNames', 'items', 'minItems', 'maxItems',
  'uniqueItems', 'allOf', 'if', 'then', 'else']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const TYPES = {object: isObject, array: Array.isArray, string: (v) => typeof v === 'string', boolean: (v) => typeof v === 'boolean',
  number: Number.isFinite, integer: Number.isSafeInteger};
const TYPE_NAMES = {object: 'um objeto', array: 'uma lista', string: 'um texto', boolean: 'true ou false', number: 'um número', integer: 'um número inteiro'};
const show = (v) => { const s = JSON.stringify(v) ?? String(v); return s.length > 60 ? s.slice(0, 57) + '...' : s; };

/* Devolve [{path: [...], rule, message}]. path vazio = o documento inteiro. */
export function schemaErrors(root, value) {
  const out = [];
  walk(root, root, value, [], out);
  return out;
}

function walk(root, schema, value, path, out) {
  const fail = (rule, message, at = path) => { out.push({path: at, rule, message}); };
  if (schema === true) return;
  if (schema === false) return fail('not-here', 'este campo não vale aqui');
  for (const word of Object.keys(schema)) if (!KNOWN.has(word)) throw new Error('schema: palavra não suportada: ' + word);
  if (schema.$ref) {
    const target = schema.$ref.startsWith('#/$defs/') && root.$defs[schema.$ref.slice(8)];
    if (!target) throw new Error('schema: $ref desconhecido: ' + schema.$ref);
    walk(root, target, value, path, out);
  }
  if (schema.type && !TYPES[schema.type](value)) return fail('type', 'precisa ser ' + TYPE_NAMES[schema.type] + ', veio ' + show(value));
  if (Object.hasOwn(schema, 'const') && value !== schema.const) fail('const', 'precisa ser ' + show(schema.const) + ', veio ' + show(value));
  if (schema.enum && !schema.enum.includes(value)) fail('enum', show(value) + ' não é um destes: ' + schema.enum.join(', '));

  if (typeof value === 'string') {
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) fail('pattern', show(value) + ' não segue o formato ' + schema.pattern);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) fail('maxLength', 'passa de ' + schema.maxLength + ' letras');
  } else if (typeof value === 'number') {
    if (value < schema.minimum || value <= schema.exclusiveMinimum) fail('minimum', value + ' é pequeno demais');
    if (value > schema.maximum || value >= schema.exclusiveMaximum) fail('maximum', value + ' é grande demais');
    if (schema.multipleOf && !Number.isInteger(value / schema.multipleOf)) fail('multipleOf', value + ' não é múltiplo de ' + schema.multipleOf);
  } else if (Array.isArray(value)) {
    if (value.length < schema.minItems) fail('minItems', 'precisa de pelo menos ' + schema.minItems + ' item(ns)');
    if (value.length > schema.maxItems) fail('maxItems', 'passa de ' + schema.maxItems + ' itens');
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) fail('uniqueItems', 'tem item repetido');
    if (schema.items !== undefined) value.forEach((v, i) => walk(root, schema.items, v, [...path, i], out));
  } else if (isObject(value)) {
    const props = schema.properties ?? {};
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) fail('required', 'falta ' + key, [...path, key]);
    for (const [key, v] of Object.entries(value)) {
      if (schema.propertyNames) walk(root, schema.propertyNames, key, [...path, key], out);
      if (Object.hasOwn(props, key)) walk(root, props[key], v, [...path, key], out);
      else if (schema.additionalProperties === false) fail('unknown', 'campo desconhecido', [...path, key]);
      else if (isObject(schema.additionalProperties)) walk(root, schema.additionalProperties, v, [...path, key], out);
    }
  }
  for (const part of schema.allOf ?? []) walk(root, part, value, path, out);
  if (schema.if !== undefined) {
    const probe = [];
    walk(root, schema.if, value, path, probe);
    const next = probe.length ? schema.else : schema.then;
    if (next !== undefined) walk(root, next, value, path, out);
  }
}
