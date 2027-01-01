/* Beiradas que só apareceram quebrando o código de propósito. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LIMITS, createMapOracle, openDecor} from '../index.js';
import {A, KEY, MAPS, MemoryStorage, award, awardSource, catalogWith, ids, mapsWith, put, world} from './helpers.js';

const POST = 'poste-de-luz', VASE = 'vaso-de-barro', BENCH = 'banco-de-madeira', LAMP = 'luminaria-maritima', MAP = 'posto-teste', GARDEN = {mapId: 'jardim-teste'};
const save = (placements, unlocks = []) => { const revision = placements.length + unlocks.length; return JSON.stringify({schemaVersion: 1, ...A, catalogId: 'decor-teste', revision, nextPlacement: placements.length + 1, unlocks, placements, ops: Array.from({length: Math.min(32, revision)}, (_, i) => 'op-velha-' + i)}); };

test('encostar vale nos quatro lados, entre peças e com o mapa', async () => {
  const session = world().open();
  for (const [x, y] of [[40, 80], [32, 80], [48, 80], [40, 72], [40, 88]]) assert.equal((await put(session, POST, x, y)).ok, true, x + ',' + y);
  const {check} = createMapOracle(MAPS), one = (x, y) => check({mapId: MAP, pieces: [{x, y, w: 8, h: 8, layer: 'object'}], placed: [], purpose: 'place'}).reasons;
  for (const [x, y] of [[192, 80], [240, 80], [216, 56], [216, 112], [88, 8], [160, 8], [100, 48]]) assert.deepEqual(one(x, y), [], x + ',' + y);
  for (const [x, y] of [[-4, 80], [252, 80], [24, -4]]) assert.deepEqual(one(x, y), ['outside']);
  assert.ok(one(24, 188).includes('outside'));
});

test('ponto que já estava fechado antes não impede ninguém de decorar', async () => {
  const shared = world({maps: mapsWith((maps) => maps[MAP].keep.push({x: 220, y: 88}, {x: 2, y: 2}, {x: 9000, y: 9000}))});
  assert.equal((await put(shared.open(), POST, 24, 80)).ok, true);
});

test('o fantasma aberto acompanha o que outra aba pôs', async () => {
  const shared = world(), one = shared.open(), two = shared.open();
  for (const y of [16, 24]) await put(one, VASE, 56, y, GARDEN);
  two.refresh();
  const draft = two.place({itemId: VASE, ...GARDEN}).draft; assert.equal(draft.at(56, 40).ok, true);
  await put(one, VASE, 56, 32, GARDEN);
  assert.equal(draft.get().ok, true, 'ainda não releu'); two.refresh();
  assert.deepEqual(draft.get().reasons, ['cuts-path']);
});

test('soltar no mesmo lugar não vira um passo de desfazer', async () => {
  const session = world().open(); await put(session, POST, 24, 80);
  const draft = session.move('p1').draft; assert.equal((await draft.confirm()).unchanged, true);
  assert.equal((await session.undo()).effects[0].type, 'removed'); assert.equal(session.view().canUndo, false);
});

test('peça, lugar e operação que não existem têm resposta própria', async () => {
  const shared = world({awards: awardSource([award(LAMP)])}), session = shared.open(); await put(session, POST, 24, 80);
  assert.equal(session.place({itemId: 'espada', mapId: MAP}).reason, 'unknown-item'); assert.equal(session.place().reason, 'unknown-item');
  assert.equal(session.place({itemId: POST}).reason, 'unknown-map'); assert.equal(session.move('p9').reason, 'unknown-placement');
  const mute = shared.open(A, {newId: () => ''});
  for (const result of [await mute.claim(LAMP), await mute.remove('p1'), mute.move('p1')]) assert.equal(result.reason, 'invalid-op-id');
  const {ok, active, dormant} = session.layout(MAP); assert.deepEqual([ok, active.length, dormant.length, session.view().closed], [true, 1, 0, false]);
  session.close(); assert.deepEqual(session.view(), {closed: true, editable: false, revision: 0, canUndo: false, items: []}); assert.equal(session.layout(MAP).ok, false);
});

test('com uma peça desconhecida no mapa, o resto continua funcionando', async () => {
  const shared = world(); await put(shared.open(), BENCH, 24, 80); await put(shared.open(), POST, 72, 80);
  const less = shared.open(A, {catalog: catalogWith((items, catalog) => { catalog.items = catalog.items.filter(({id}) => id !== BENCH); })});
  assert.equal(less.move('p1').reason, 'unknown-item'); assert.equal((await put(less, VASE, 24, 120)).ok, true);
  assert.equal((await less.remove('p1')).ok, true);
});

test('aba parada por mais de 32 mudanças ainda reconhece a história', async () => {
  const shared = world(), still = shared.open(), busy = shared.open(); await put(busy, POST, 24, 80); assert.equal(still.refresh().ok, true);
  for (let i = 0; i < 20; i++) { await busy.remove('p' + (i + 1)); await put(busy, POST, 24, 80); }
  const late = shared.open(); assert.equal(still.refresh().ok, true);
  for (let i = 20; i < 25; i++) { await busy.remove('p' + (i + 1)); await put(busy, POST, 24, 80); }
  const state = JSON.parse(shared.raw()); state.ops[0] = 'op-trocada'; shared.storage.map.set(KEY, JSON.stringify(state));
  assert.equal(late.refresh().reason, 'diverged-save'); assert.equal(still.refresh().reason, 'diverged-save');
});

test('conta cheia recusa sem perder nada, e save malformado em qualquer campo não abre', async () => {
  const placements = Array.from({length: LIMITS.placements}, (_, i) => ({id: 'p' + (i + 1), itemId: VASE, mapId: 'mapa-' + Math.floor(i / 128), variant: 'flores', rotation: 0, x: 0, y: 0}));
  const shared = world({storage: new MemoryStorage([[KEY, save(placements)]])}), raw = shared.raw(), session = shared.open();
  assert.ok(raw.length < 200000, String(raw.length)); assert.equal((await put(session, POST, 24, 80)).reason, 'layout-full'); assert.equal(shared.raw(), raw);
  await session.remove('p1'); assert.equal((await put(session, POST, 24, 80)).ok, true);

  const unlock = {itemId: LAMP, questId: 'ilha-farol', rewardId: 'premio', runId: 'run', sequence: 1}, piece = {...placements[0]};
  const bad = [
    save([piece], [{...unlock, itemId: 'X'}]), save([piece], [{...unlock, sequence: 0}]), save([piece], [{...unlock, preco: 1}]), save([{...piece, id: 'p0'}]), save([{...piece, id: 1}]), save([{...piece, mapId: ''}]), save([{...piece, y: 65536}]), save([{...piece, x: 0.5}]),
    save([...placements, {...piece, id: 'p1025'}]), save([piece]).replace('"nextPlacement":2', '"nextPlacement":0'), save([piece]).replace('"revision":1', '"revision":0'), save([piece]).replace(/"placements":.*\],"ops/, '"placements":{},"ops'), save([piece], [unlock]).replace(/"unlocks":\[.*\],"pl/, '"unlocks":null,"pl')
  ];
  for (const text of bad) assert.equal(openDecor({...shared, ...A, storage: new MemoryStorage([[KEY, text]])}).reason, 'corrupt-save', text.slice(0, 300));
  assert.equal(openDecor({...shared, ...A, storage: new MemoryStorage([[KEY, save([piece], [unlock])]])}).ok, true);
});

test('linha de prêmio malformada em qualquer campo derruba a leitura inteira', () => {
  for (const over of [{questId: 1}, {itemId: 'X'}, {runId: undefined}, {sequence: 0}, {kind: 7}, {grant: null}]) assert.equal(world({awards: awardSource([award('coral-ornamental'), award(LAMP, over)])}).open().claimable().reason, 'awards-invalid', JSON.stringify(over));
  assert.equal(world({awards: awardSource([null])}).open().claimable().reason, 'awards-invalid');
  assert.equal(world({awards: {read: () => null}}).open().claimable().reason, 'awards-unavailable');
});

test('corpo de uma célula só: a beirada direita não emenda com a esquerda da linha de baixo', () => {
  const map = {id: 'fita-teste', width: 64, height: 32, body: {w: 4, h: 4}, solid: [{x: 32, y: 0, w: 4, h: 12}, {x: 32, y: 16, w: 4, h: 16}], water: [], doors: [], routes: [], npcs: [], keep: [{x: 2, y: 2}, {x: 62, y: 30}]};
  const ask = (x, y) => createMapOracle([map]).check({mapId: map.id, pieces: [{x, y, w: 4, h: 4, layer: 'object'}], placed: [], purpose: 'keep'}).reasons;
  assert.deepEqual([ask(32, 12), ask(60, 0), ask(0, 28), ask(60, 28)], [['cuts-path'], [], [], ['cuts-path']]);
});
