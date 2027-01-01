/* Catálogo de decorações. Campo desconhecido é erro: não há onde escrever preço, moeda, manutenção ou bônus. */
import {fail, isId, isInt, isRecord, isUnique} from './common.js';

export const CATEGORIES = ['lights', 'plants', 'furniture', 'keepsakes'];
/* floor: se pisa em cima. object: tem corpo e ocupa o chão. */
export const LAYERS = ['floor', 'object'];
/* Menor célula da máscara de colisão do rancho. */
export const CELL = 4;
const MAX_ITEMS = 256, MAX_SIDE = 256;
const ITEM = ['id', 'name', 'category', 'layer', 'base', 'rotations', 'variants', 'copies', 'unlockedBy'];
const isSide = (n) => isInt(n, CELL, MAX_SIDE) && n % CELL === 0;
const isList = (value, test, max) => Array.isArray(value) && value.length <= max && value.every(test) && isUnique(value);

function itemErrors(item) {
  if (!isRecord(item, ITEM)) return ['campos diferentes de ' + ITEM.join(', ')];
  const errors = [], need = (ok, text) => { if (!ok) errors.push(text); };
  need(isId(item.id), 'id inválido');
  need(typeof item.name === 'string' && item.name.trim() && item.name.length <= 80, 'name vazio ou longo demais');
  need(CATEGORIES.includes(item.category), 'category desconhecida');
  need(LAYERS.includes(item.layer), 'layer desconhecida');
  need(isRecord(item.base, ['w', 'h']) && isSide(item.base.w) && isSide(item.base.h), 'base fora da medida');
  need(isList(item.rotations, (r) => [0, 90, 180, 270].includes(r), 4) && item.rotations.includes(0), 'rotations precisa ter o 0');
  need(isList(item.variants, isId, 16) && item.variants.length > 0, 'variants precisa de ao menos uma');
  need(item.copies === null || isInt(item.copies, 1, 99), 'copies: número ou null (livre)');
  need(Array.isArray(item.unlockedBy) && item.unlockedBy.length <= 8 && item.unlockedBy.every((from) => isRecord(from, ['questId', 'rewardId']) && isId(from.questId) && isId(from.rewardId)), 'unlockedBy inválido');
  return errors;
}

/* {ok:true, rules} ou {ok:false, reason, errors}. */
export function compileCatalog(catalog) {
  const bad = (errors) => fail('invalid-catalog', {errors});
  try {
    if (!isRecord(catalog, ['schemaVersion', 'id', 'grid', 'items']) || catalog.schemaVersion !== 1) return bad(['catálogo: formato desconhecido']);
    if (!isId(catalog.id) || !isInt(catalog.grid, CELL, 64) || catalog.grid % CELL) return bad(['catálogo: id ou grid inválido']);
    if (!Array.isArray(catalog.items) || !catalog.items.length || catalog.items.length > MAX_ITEMS) return bad(['catálogo: items vazio ou grande demais']);
    const errors = catalog.items.flatMap((item, i) => itemErrors(item).map((text) => 'item ' + (item && isId(item.id) ? item.id : i) + ': ' + text));
    if (errors.length) return bad(errors);
    if (!isUnique(catalog.items.map((item) => item.id))) return bad(['catálogo: id de item repetido']);
    /* um prêmio abre uma peça só: senão uma conquista valeria por duas */
    if (!isUnique(catalog.items.flatMap((item) => item.unlockedBy.map((from) => from.questId + '/' + from.rewardId)))) return bad(['catálogo: o mesmo prêmio abre duas peças']);
    const items = structuredClone(catalog.items);
    return {ok: true, rules: {id: catalog.id, grid: catalog.grid, items: new Map(items.map((item) => [item.id, item]))}};
  } catch {
    return bad(['catálogo ilegível']);
  }
}
export function validateCatalog(catalog) {
  const {ok, errors = []} = compileCatalog(catalog);
  return {ok, errors};
}
/* Peça básica: liberada desde o começo, sem prêmio nenhum. */
export const isBasic = (item) => item.unlockedBy.length === 0;
