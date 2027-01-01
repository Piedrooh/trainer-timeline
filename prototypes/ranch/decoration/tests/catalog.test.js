import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDecor, validateCatalog} from '../index.js';
import {A, CATALOG, catalogWith, world} from './helpers.js';

const errors = (change) => validateCatalog(catalogWith(change)).errors;

test('catálogo sintético: 8 peças, básicas e de prêmio, nas quatro abas', () => {
  assert.deepEqual(validateCatalog(CATALOG), {ok: true, errors: []});
  assert.equal(CATALOG.items.length, 8);
  assert.deepEqual([...new Set(CATALOG.items.map((item) => item.category))].sort(), ['furniture', 'keepsakes', 'lights', 'plants']);
  assert.equal(CATALOG.items.filter((item) => !item.unlockedBy.length).length, 4);
});

test('não há onde escrever preço, moeda, manutenção, bônus, IV ou EV', () => {
  for (const field of ['price', 'currency', 'upkeep', 'rarity', 'dropRate', 'bonus', 'iv', 'ev']) assert.match(errors((items) => { items['poste-de-luz'][field] = 1; })[0], /campos diferentes/);
});

test('peça malformada é recusada', () => {
  const cases = {
    id: 'Poste', name: ' ', category: 'armas', layer: 'teto', base: {w: 6, h: 8}, rotations: [90], variants: [], copies: 0, unlockedBy: [{questId: 'x'}]
  };
  for (const [field, value] of Object.entries(cases)) assert.equal(errors((items) => { items['poste-de-luz'][field] = value; }).length, 1, field);
  assert.match(errors((items) => { items['poste-de-luz'].rotations = [0, 45]; })[0], /rotations/);
  assert.match(errors((items) => { items['poste-de-luz'].base = {w: 0, h: 8}; })[0], /base/);
});

test('ID repetido e prêmio que abre duas peças são recusados', () => {
  assert.match(errors((items, catalog) => { catalog.items.push(structuredClone(items['poste-de-luz'])); })[0], /repetido/);
  assert.match(errors((items) => { items['coral-ornamental'].unlockedBy = items['luminaria-maritima'].unlockedBy; })[0], /duas peças/);
});

test('catálogo inválido não abre sessão; ilegível não derruba', () => {
  const shared = world();
  for (const catalog of [null, {}, {...CATALOG, schemaVersion: 2}, {...CATALOG, items: []}, {...CATALOG, grid: 6}, {get items() { throw new Error('x'); }}]) {
    const result = openDecor({...shared, ...A, catalog});
    assert.equal(result.ok, false); assert.equal(result.reason, 'invalid-catalog');
  }
});

test('mudar o catálogo do host depois de abrir não muda as regras da sessão', async () => {
  const catalog = structuredClone(CATALOG), session = world({catalog}).open();
  catalog.items.find((item) => item.id === 'luminaria-maritima').unlockedBy = [];
  assert.equal(session.place({itemId: 'luminaria-maritima', mapId: 'posto-teste'}).reason, 'locked');
});
