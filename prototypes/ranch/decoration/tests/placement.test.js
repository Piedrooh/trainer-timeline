import {test} from 'node:test';
import assert from 'node:assert/strict';
import {award, awardSource, catalogWith, hold, ids, put, world} from './helpers.js';

const POST = 'poste-de-luz', BENCH = 'banco-de-madeira', VASE = 'vaso-de-barro', MOSAIC = 'mosaico-das-ruinas', MAP = 'posto-teste';
const ghost = (session, itemId = POST, mapId = MAP, more) => session.place({itemId, mapId, ...more}).draft;
const why = (draft, x, y) => draft.at(x, y).reasons;

test('fantasma: encaixa no grid, diz se cabe e não grava', () => {
  const shared = world(), draft = ghost(shared.open());
  assert.deepEqual(draft.get().reasons, ['no-position']);
  const {x, y, ok, reasons} = draft.at(27, 83);
  assert.deepEqual({x, y, ok, reasons}, {x: 24, y: 80, ok: true, reasons: []});
  assert.equal(shared.raw(), null);
});

test('posição impossível não move a peça; fora pela esquerda fica na beirada', () => {
  const draft = ghost(world().open());
  draft.at(24, 80);
  for (const [x, y] of [[NaN, 8], [8, Infinity], ['24', 8], [1e9, 8], [undefined, undefined]]) assert.deepEqual([draft.at(x, y).x, draft.at(x, y).y], [24, 80]);
  const {x, y} = draft.at(-50, -3);
  assert.deepEqual([x, y, Object.is(y, 0)], [0, 0, true]);
});

test('casa, porta, rota, água, personagem e beirada do mapa', () => {
  const draft = ghost(world().open());
  assert.deepEqual(why(draft, 100, 16), ['blocked']);
  assert.deepEqual(why(draft, 120, 48), ['door']);
  assert.deepEqual(why(draft, 120, 184), ['door']);
  assert.deepEqual(why(draft, 128, 120), ['route']);
  assert.deepEqual(why(draft, 208, 80), ['water']);
  assert.deepEqual(why(draft, 168, 72), ['npc']);
  assert.deepEqual(why(draft, 256, 80), ['outside']);
  assert.deepEqual(why(draft, 104, 120), [], 'encostado na rota cabe');
  assert.deepEqual(why(draft, 88, 16), [], 'encostado na casa cabe');
});

test('motivos somados: a tela recebe todos', () => assert.deepEqual(why(ghost(world().open(), BENCH, MAP, {rotation: 90}), 120, 24), ['blocked', 'door']));

test('peça de chão fica na rota e embaixo de objeto, mas não em porta, casa ou sobre outra de chão', async () => {
  const catalog = catalogWith((items) => { items[MOSAIC].unlockedBy = []; items[MOSAIC].copies = 2; }), session = world({catalog}).open(), draft = ghost(session, MOSAIC);
  assert.deepEqual(why(draft, 112, 100), []);
  assert.deepEqual(why(draft, 112, 40), ['blocked', 'door']);
  draft.at(24, 80); assert.equal((await draft.confirm()).ok, true);
  assert.equal((await put(session, VASE, 32, 88)).ok, true);
  assert.equal((await put(session, MOSAIC, 40, 88)).reason, 'occupied');
});

test('duas peças não ocupam o mesmo chão; encostadas cabem', async () => {
  const session = world().open();
  await put(session, BENCH, 24, 80);
  assert.equal((await put(session, POST, 48, 80)).reason, 'occupied');
  assert.equal((await put(session, POST, 56, 80)).ok, true);
  assert.deepEqual(ids(session.layout(MAP).active), ['p1', 'p2']);
});

test('cada efeito leva a peça inteira, também ao retirar', async () => {
  const session = world().open(), piece = {id: 'p1', itemId: POST, mapId: MAP, variant: 'padrao', rotation: 0, x: 24, y: 80};
  assert.deepEqual((await put(session, POST, 24, 80)).effects, [{type: 'placed', placement: piece}]);
  assert.deepEqual((await session.remove('p1')).effects, [{type: 'removed', placement: piece}]);
  assert.deepEqual((await session.undo()).effects, [{type: 'placed', placement: piece}]);
});

test('quem está parado ali agora barra a peça, e depois não a derruba', async () => {
  const shared = world(), session = shared.open();
  shared.actors.push({mapId: MAP, x: 20, y: 76, w: 16, h: 16}, {mapId: 'jardim-teste', x: 72, y: 32, w: 16, h: 8});
  assert.equal((await put(session, POST, 24, 80)).reason, 'actor');
  assert.equal((await put(session, POST, 72, 80)).ok, true, 'quem está em outro mapa não conta');
  Object.assign(shared.actors[0], {x: 68, y: 76});
  assert.deepEqual(ids(shared.open().layout(MAP).active), ['p1']);
});

test('quem apareceu entre o fantasma e o confirmar ainda barra', async () => {
  const shared = world(), draft = ghost(shared.open());
  assert.equal(draft.at(24, 80).ok, true);
  shared.actors.push({mapId: MAP, x: 20, y: 76, w: 16, h: 16});
  assert.equal((await draft.confirm()).reason, 'actor');
  assert.equal(shared.raw(), null);
  assert.equal(draft.at(72, 80).ok, true, 'o rascunho segue aberto');
  assert.equal((await draft.confirm()).ok, true);
});

test('peças que cabem uma a uma não podem, juntas, fechar a passagem', async () => {
  const session = world().open(), garden = {mapId: 'jardim-teste'};
  for (const y of [16, 24, 32]) assert.equal((await put(session, VASE, 56, y, garden)).ok, true);
  assert.equal((await put(session, VASE, 56, 40, garden)).reason, 'cuts-path');
  assert.equal((await session.remove('p2')).ok, true);
  assert.equal((await put(session, VASE, 56, 40, garden)).ok, true, 'com outra brecha aberta, cabe');
});

test('ninguém fica preso num canto', async () => {
  const shared = world(), session = shared.open();
  shared.actors.push({mapId: MAP, x: 232, y: 4, w: 16, h: 8});
  assert.equal((await put(session, BENCH, 224, 24)).ok, true);
  assert.equal((await put(session, BENCH, 216, 0, {rotation: 90})).reason, 'cuts-path');
  shared.actors.pop();
  assert.equal((await put(session, BENCH, 216, 0, {rotation: 90})).ok, true, 'canto vazio pode fechar');
});

test('girar só onde a peça permite, trocando a base', () => {
  const session = world().open(), bench = ghost(session, BENCH);
  bench.at(80, 80);
  assert.deepEqual(why(bench, 88, 80), ['route']);
  assert.deepEqual([bench.rotate().rotation, bench.get().ok], [90, true]);
  assert.deepEqual([bench.rotate().rotation, bench.rotate().rotation, bench.rotate().rotation], [180, 270, 0]);
  bench.cancel();
  const post = ghost(session, POST); post.at(24, 80);
  assert.equal(post.rotate().rotation, 0); post.cancel();
  assert.equal(session.place({itemId: POST, mapId: MAP, rotation: 90}).reason, 'item-changed');
  assert.equal(session.place({itemId: POST, mapId: MAP, variant: 'dourado'}).reason, 'item-changed');
});

test('variante escolhida fica salva; desconhecida é ignorada', async () => {
  const session = world().open(), draft = ghost(session, VASE);
  draft.setVariant('ouro'); assert.equal(draft.setVariant('flores').variant, 'flores');
  draft.at(24, 80); await draft.confirm();
  assert.equal(session.snapshot().placements[0].variant, 'flores');
});

test('cancelar não deixa rastro e libera a mão', async () => {
  const shared = world(), session = shared.open();
  await put(session, POST, 24, 80);
  const raw = shared.raw(), writes = shared.storage.writes.length, fresh = ghost(session); fresh.at(72, 80);
  assert.equal(session.place({itemId: VASE, mapId: MAP}).reason, 'draft-open');
  assert.equal(session.move('p1').reason, 'draft-open');
  assert.equal((await session.remove('p1')).reason, 'draft-open');
  assert.equal(fresh.cancel(), true); assert.equal(fresh.cancel(), false);
  assert.deepEqual(fresh.at(8, 8).reasons, ['draft-closed']);
  assert.equal((await fresh.confirm()).reason, 'draft-closed');
  const moving = session.move('p1').draft; moving.at(72, 80); moving.cancel();
  assert.equal(shared.raw(), raw); assert.equal(shared.storage.writes.length, writes);
  assert.deepEqual(session.layout(MAP).active[0].box, {x: 24, y: 80, w: 8, h: 8});
});

test('cancelar enquanto espera a trava impede a gravação', async () => {
  const shared = world(), session = shared.open(), release = hold(shared.locks), draft = ghost(session);
  draft.at(24, 80);
  const pending = draft.confirm();
  assert.equal((await draft.confirm()).reason, 'draft-busy');
  assert.equal(draft.at(72, 80).x, 24, 'não anda enquanto grava');
  draft.cancel(); release();
  assert.equal((await pending).reason, 'cancelled');
  assert.equal(shared.raw(), null);
});

test('mover: fica no lugar até confirmar, mantém o ID, aceita o próprio espaço', async () => {
  const shared = world(), session = shared.open();
  await put(session, BENCH, 24, 80);
  const draft = session.move('p1').draft;
  assert.equal(draft.at(32, 80).ok, true);
  assert.equal(session.layout(MAP).active[0].x, 24);
  const result = await draft.confirm();
  assert.deepEqual([result.placementId, result.effects[0].type], ['p1', 'moved']);
  assert.deepEqual(ids(session.layout(MAP).active), ['p1']);
  const revision = session.snapshot().revision, same = session.move('p1').draft;
  assert.equal((await same.confirm()).unchanged, true);
  assert.equal(session.snapshot().revision, revision, 'soltar no mesmo lugar não grava');
});

test('mover para outro mapa', async () => {
  const session = world().open();
  await put(session, POST, 24, 80);
  const draft = session.move('p1', {mapId: 'jardim-teste'}).draft;
  assert.deepEqual(draft.get().reasons, ['no-position']);
  draft.at(24, 48); await draft.confirm();
  assert.deepEqual([session.layout(MAP).active.length, ids(session.layout('jardim-teste').active)], [0, ['p1']]);
  assert.equal(session.move('p1', {mapId: 'X'}).reason, 'unknown-map');
  const far = session.move('p1', {mapId: 'mapa-que-nao-existe'}).draft;
  assert.deepEqual(far.at(24, 48).reasons, ['unknown-map']);
});

test('retirar devolve ao acervo, sem custo e sem reusar o ID', async () => {
  const shared = world({awards: awardSource([award('luminaria-maritima')])}), session = shared.open();
  await session.claim('luminaria-maritima');
  const left = () => session.view().items[0].left;
  await put(session, 'luminaria-maritima', 24, 80);
  assert.equal(left(), 0);
  assert.equal(session.place({itemId: 'luminaria-maritima', mapId: MAP}).reason, 'no-copies-left');
  await session.remove('p1');
  assert.equal(left(), 1);
  assert.equal((await put(session, 'luminaria-maritima', 24, 80)).placementId, 'p2');
  assert.equal((await session.remove('p1')).reason, 'unknown-placement');
});

test('desfazer: pôr, mover e retirar, um passo por vez', async () => {
  const session = world().open();
  await put(session, POST, 24, 80);
  const draft = session.move('p1').draft; draft.at(72, 80); await draft.confirm();
  await session.remove('p1');
  const at = () => session.layout(MAP).active.map(({id, x}) => [id, x]);
  assert.deepEqual(at(), []);
  assert.equal((await session.undo()).effects[0].type, 'placed'); assert.deepEqual(at(), [['p1', 72]]);
  await session.undo(); assert.deepEqual(at(), [['p1', 24]]);
  await session.undo(); assert.deepEqual(at(), []);
  assert.equal((await session.undo()).reason, 'nothing-to-undo');
  assert.equal(session.view().canUndo, false);
});

test('desfazer não passa por cima de outra aba nem do mapa', async () => {
  const shared = world(), one = shared.open(), two = shared.open();
  await put(one, POST, 24, 80);
  two.refresh();
  const draft = two.move('p1').draft; draft.at(72, 80); await draft.confirm();
  assert.equal((await one.undo()).reason, 'changed-elsewhere');
  assert.equal(one.view().canUndo, false);
  await one.remove('p1');
  two.refresh(); await put(two, VASE, 72, 80);
  const raw = shared.raw();
  assert.equal((await one.undo()).reason, 'occupied');
  assert.equal(shared.raw(), raw); assert.equal(one.view().canUndo, true);
  await two.remove('p2');
  assert.equal((await one.undo()).ok, true, 'lugar livre de novo: o passo ainda vale');
});

test('oráculo ausente, quebrado ou com resposta estranha: nada é posto, nada aparece, nada se perde', async () => {
  const shared = world(); await put(shared.open(), POST, 24, 80);
  const raw = shared.raw();
  for (const oracle of [undefined, {}, {check() { throw new Error('x'); }}, {check: () => true}, {check: () => ({ok: true})}, {check: () => ({ok: false, reasons: []})}, {check: () => ({ok: true, reasons: [1]})}, {check: async () => ({ok: true, reasons: []})}]) {
    const session = shared.open(undefined, {oracle});
    assert.equal((await put(session, POST, 72, 80)).reason, 'oracle-unavailable');
    assert.deepEqual(session.layout(MAP).active, []);
    assert.deepEqual(session.layout(MAP).dormant.map(({id, reason}) => [id, reason]), [['p1', 'oracle-unavailable']]);
  }
  assert.equal(shared.raw(), raw);
  assert.equal((await shared.open(undefined, {oracle: undefined}).remove('p1')).ok, true, 'retirar não depende do mapa');
});

test('oráculo que mexe na pergunta não mexe no save', async () => {
  const shared = world(), check = ({pieces, placed}) => { for (const piece of [...pieces, ...placed]) piece.x = 999; return {ok: true, reasons: []}; };
  const session = shared.open(undefined, {oracle: {check}});
  await put(session, POST, 24, 80); await put(session, POST, 72, 80);
  assert.deepEqual(session.layout(MAP).active.map(({x, box}) => [x, box.x]), [[24, 24], [72, 72]]);
});

test('limite técnico por mapa recusa sem gravar', async () => {
  const open = [{id: 'campo-teste', width: 1024, height: 512, body: {w: 16, h: 8}, solid: [], water: [], doors: [], routes: [], npcs: [], keep: []}];
  const shared = world({maps: open}), session = shared.open();
  for (let i = 0; i < 128; i++) assert.equal((await put(session, VASE, (i % 32) * 32, 32 * Math.floor(i / 32), {mapId: 'campo-teste'})).ok, true);
  const raw = shared.raw();
  assert.equal((await put(session, VASE, 0, 400, {mapId: 'campo-teste'})).reason, 'map-full');
  assert.equal(shared.raw(), raw); assert.ok(raw.length < 20000, String(raw.length));
});

test('sem gerador de opId não há mudança', async () => {
  for (const newId of [undefined, () => 'ID ruim', () => { throw new Error('x'); }]) {
    const session = world({newId}).open();
    assert.equal(session.place({itemId: POST, mapId: MAP}).reason, 'invalid-op-id');
  }
});
