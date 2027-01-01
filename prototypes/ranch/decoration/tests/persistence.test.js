import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDecor} from '../index.js';
import {A, B, KEY, MAPS, MemoryStorage, award, awardSource, catalogWith, hold, ids, mapsWith, put, world} from './helpers.js';

const POST = 'poste-de-luz', VASE = 'vaso-de-barro', LAMP = 'luminaria-maritima', MAP = 'posto-teste';
const edited = (shared, change) => { const state = JSON.parse(shared.raw()); change(state); return JSON.stringify(state); };
async function filled() {
  const shared = world({awards: awardSource([award(LAMP)])}), session = shared.open();
  await session.claim(LAMP); await put(session, LAMP, 24, 80); await put(session, POST, 72, 80);
  return {shared, session};
}

test('recarregar traz tudo igual; rascunho aberto e desfazer não sobrevivem', async () => {
  const {shared, session} = await filled();
  session.place({itemId: VASE, mapId: MAP}).draft.at(24, 120);
  const again = shared.open();
  assert.deepEqual(again.snapshot(), session.snapshot());
  assert.deepEqual(again.layout(MAP), session.layout(MAP));
  assert.equal(again.view().canUndo, false);
});

test('duas abas na mesma vaga: a primeira fica, a segunda é avisada', async () => {
  const shared = world(), tabs = [shared.open(), shared.open()];
  const drafts = tabs.map((tab) => tab.place({itemId: POST, mapId: MAP}).draft);
  for (const draft of drafts) assert.equal(draft.at(24, 80).ok, true);
  const results = await Promise.all(drafts.map((draft) => draft.confirm()));
  assert.deepEqual(results.map((result) => result.reason), [undefined, 'occupied']);
  assert.deepEqual(drafts[1].get().reasons, ['occupied'], 'o fantasma já mostra a novidade');
});

test('duas abas com a última cópia: só uma põe', async () => {
  const shared = world({awards: awardSource([award(LAMP)])}), one = shared.open(), two = shared.open();
  await one.claim(LAMP); two.refresh();
  const results = await Promise.all([put(one, LAMP, 24, 80), put(two, LAMP, 72, 80)]);
  assert.deepEqual(results.map((result) => result.reason), [undefined, 'no-copies-left']);
});

test('duas abas em lugares diferentes: nada se perde e os IDs são únicos', async () => {
  const shared = world(), tabs = [shared.open(), shared.open(), shared.open()];
  const results = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => i < 3 ? put(tabs[i], POST, 8 + i * 24, 80) : null));
  await Promise.all([0, 1, 2].map((i) => put(tabs[i], VASE, 8 + i * 24, 120)));
  assert.ok(results.slice(0, 3).every((result) => result.ok));
  const {placements, revision, nextPlacement} = shared.open().snapshot();
  assert.deepEqual([ids(placements), revision, nextPlacement], [['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], 6, 7]);
});

test('a peça que outra aba moveu ou tirou não é movida nem tirada às cegas', async () => {
  const {shared, session: one} = await filled(), two = shared.open(), draft = two.move('p2').draft;
  draft.at(72, 120);
  const mine = one.move('p2').draft; mine.at(48, 120); await mine.confirm();
  assert.equal((await draft.confirm()).reason, 'changed-elsewhere'); draft.cancel();
  const late = shared.open(), stale = shared.open();
  await late.remove('p2');
  assert.equal((await stale.remove('p2')).reason, 'changed-elsewhere');
  assert.equal((await stale.remove('p2')).reason, 'unknown-placement', 'depois de reler, já sabe');
});

test('falha de escrita: save anterior intacto e a mesma confirmação funciona depois', async () => {
  const {shared, session} = await filled(), raw = shared.raw(), {storage} = shared, good = storage.setItem;
  const draft = session.place({itemId: VASE, mapId: MAP}).draft; draft.at(24, 120);
  storage.setItem = () => { throw new DOMException('cheio', 'QuotaExceededError'); };
  assert.equal((await draft.confirm()).reason, 'write-failed'); assert.equal(shared.raw(), raw);
  storage.setItem = () => {};
  assert.equal((await draft.confirm()).reason, 'write-failed'); assert.equal(shared.raw(), raw);
  storage.setItem = (key, text) => { storage.map.set(key, text === raw ? text : text.slice(0, 40)); };
  assert.equal((await draft.confirm()).reason, 'write-failed'); assert.equal(shared.raw(), raw, 'pedaço desfeito');
  storage.setItem = good;
  assert.equal((await draft.confirm()).ok, true);
});

test('texto de outro no lugar do nosso não é desfeito', async () => {
  const shared = world(), {storage} = shared;
  storage.setItem = (key) => storage.map.set(key, 'outra coisa');
  assert.equal((await put(shared.open(), POST, 24, 80)).reason, 'write-conflict');
  assert.equal(shared.raw(), 'outra coisa');
});

test('gravou, mas a resposta se perdeu: confirmar de novo não põe uma segunda', async () => {
  const shared = world(), session = shared.open(), {storage} = shared, get = storage.getItem, set = storage.setItem;
  const draft = session.place({itemId: POST, mapId: MAP}).draft; draft.at(24, 80);
  storage.setItem = function (...args) { set.apply(this, args); this.getItem = () => { throw new Error('x'); }; };
  assert.equal((await draft.confirm()).reason, 'write-unconfirmed');
  storage.setItem = set; storage.getItem = get;
  assert.equal(draft.at(72, 80).x, 24, 'sem saber se gravou, o fantasma não anda');
  const again = await draft.confirm();
  assert.deepEqual([again.ok, again.repeated, again.effects, again.placementId], [true, true, [], 'p1']);
  assert.equal(session.snapshot().placements.length, 1);
  assert.equal((await session.undo()).ok, true); assert.equal(session.snapshot().placements.length, 0);
});

test('setItem que grava e reclama conta como gravado', async () => {
  const shared = world(), {storage} = shared, set = storage.setItem;
  storage.setItem = function (...args) { set.apply(this, args); throw new Error('x'); };
  assert.equal((await put(shared.open(), POST, 24, 80)).ok, true);
});

test('sem trava, sem gravação; desistir da espera também', async () => {
  for (const locks of [undefined, {}, {request: async (name, options, callback) => callback(null)}, {request: async () => { throw new Error('x'); }}]) {
    const shared = world({locks: locks || null});
    assert.equal((await put(shared.open(), POST, 24, 80)).reason, 'lock-unavailable'); assert.equal(shared.raw(), null);
  }
  const shared = world(), release = hold(shared.locks), stop = new AbortController(), draft = shared.open().place({itemId: POST, mapId: MAP}).draft;
  draft.at(24, 80); const pending = draft.confirm({signal: stop.signal}); stop.abort(); release();
  assert.equal((await pending).reason, 'lock-aborted'); assert.equal(draft.get().ok, true);
});

test('save estragado, de outra versão, conta ou catálogo não abre e nunca é sobrescrito', async () => {
  const {shared} = await filled();
  const cases = [
    ['{', 'corrupt-save'], ['null', 'corrupt-save'], ['[]', 'corrupt-save'], ['x'.repeat(500001), 'corrupt-save'],
    [edited(shared, (s) => { s.schemaVersion = 2; s.novo = 1; }), 'future-version'], [edited(shared, (s) => { s.schemaVersion = 0; }), 'corrupt-save'],
    [edited(shared, (s) => { s.scope = B.scope; }), 'scope-mismatch'], [edited(shared, (s) => { s.actorId = B.actorId; }), 'actor-mismatch'], [edited(shared, (s) => { s.catalogId = 'outro'; }), 'catalog-mismatch'],
    [edited(shared, (s) => { s.moedas = 10; }), 'corrupt-save'], [edited(shared, (s) => { s.placements[1].id = 'p1'; }), 'corrupt-save'], [edited(shared, (s) => { s.placements.reverse(); }), 'corrupt-save'],
    [edited(shared, (s) => { s.placements[1].id = 'p3'; }), 'corrupt-save'], [edited(shared, (s) => { s.placements[0].x = -8; }), 'corrupt-save'], [edited(shared, (s) => { s.placements[0].rotation = 45; }), 'corrupt-save'],
    [edited(shared, (s) => { s.unlocks.push(s.unlocks[0]); s.revision = 9; }), 'corrupt-save'], [edited(shared, (s) => { s.unlocks.push({...s.unlocks[0], itemId: 'coral-ornamental'}); s.revision = 4; s.ops.push('op-x'); }), 'corrupt-save'],
    [edited(shared, (s) => { s.ops.pop(); }), 'corrupt-save'], [edited(shared, (s) => { s.ops[1] = s.ops[0]; }), 'corrupt-save'], [edited(shared, (s) => { s.nextPlacement = 4; }), 'corrupt-save']
  ];
  for (const [raw, reason] of cases) {
    const storage = new MemoryStorage([[KEY, raw]]);
    assert.equal(openDecor({...shared, storage, ...A}).reason, reason, raw.slice(0, 400));
    assert.equal(storage.getItem(KEY), raw); assert.deepEqual(storage.writes, []);
  }
  assert.equal(openDecor({...shared, ...A, storage: {getItem() { throw new Error('x'); }}}).reason, 'storage-unavailable');
  assert.equal(openDecor({...shared, scope: 'Conta', actorId: 'a'}).reason, 'invalid-scope'); assert.equal(openDecor({...shared, scope: 'conta', actorId: ''}).reason, 'invalid-id');
});

test('save que sumiu, voltou no tempo ou foi trocado com a sessão aberta: ela para', async () => {
  const {shared, session} = await filled(), raw = shared.raw(), other = world();
  for (const [itemId, x] of [[POST, 8], [POST, 32], [POST, 56], [POST, 80]]) await put(other.open(), itemId, x, 80);
  const swaps = [
    [null, 'save-missing'], [edited(shared, (s) => { s.placements.pop(); s.nextPlacement = 2; s.revision = 2; s.ops.pop(); }), 'save-rolled-back'],
    [edited(shared, (s) => { s.placements[0].x = 8; }), 'diverged-save'], [other.raw(), 'diverged-save'],
    [edited(shared, (s) => { s.revision = 4; s.ops = ['op-w', 'op-x', 'op-y', 'op-z']; }), 'diverged-save'],
    [edited(shared, (s) => { s.revision = 4; s.ops.push('op-z'); s.unlocks = []; }), 'diverged-save'],
    [edited(shared, (s) => { s.revision = 4; s.ops.push('op-z'); s.nextPlacement = 2; s.placements.pop(); }), 'diverged-save'],
    ['{', 'corrupt-save']
  ];
  for (const [text, reason] of swaps) {
    if (text === null) shared.storage.map.delete(KEY); else shared.storage.map.set(KEY, text);
    assert.equal(session.refresh().reason, reason); assert.equal((await session.remove('p2')).reason, reason);
    assert.equal(shared.raw(), text);
  }
  shared.storage.map.set(KEY, raw); assert.equal(session.refresh().ok, true);
});

test('troca de conta: nada da anterior aparece nem grava depois', async () => {
  const {shared, session} = await filled(), raw = shared.raw(), release = hold(shared.locks);
  const draft = session.place({itemId: VASE, mapId: MAP}).draft; draft.at(24, 120);
  const pending = draft.confirm(); session.close(); release();
  assert.equal((await pending).reason, 'closed');
  assert.deepEqual([session.layout(MAP).active, session.view().items, session.snapshot(), session.claimable().items], [[], [], null, []]);
  for (const reason of [session.place({itemId: POST, mapId: MAP}).reason, session.move('p1').reason, session.refresh().reason, (await session.remove('p1')).reason, (await session.undo()).reason, (await session.claim(LAMP)).reason]) assert.equal(reason, 'closed');
  assert.equal(shared.raw(), raw);
  assert.equal(shared.open(B, {awards: awardSource([], B)}).snapshot(), null);
  assert.deepEqual(ids(shared.open().layout(MAP).active), ['p1', 'p2'], 'de volta à conta A, tudo no lugar');
});

/* ---------- sem licença e retorno ---------- */

test('sem licença de edição só se olha; quando ela volta, tudo volta', async () => {
  const {shared} = await filled(), raw = shared.raw();
  for (const canEdit of [undefined, () => false, () => 'sim', async () => true, () => { throw new Error('x'); }]) {
    const visitor = shared.open(A, {canEdit, awards: awardSource([award('coral-ornamental')])});
    assert.equal(visitor.view().editable, false); assert.equal(visitor.layout(MAP).active.length, 2);
    for (const reason of [visitor.place({itemId: POST, mapId: MAP}).reason, visitor.move('p1').reason, (await visitor.remove('p1')).reason, (await visitor.undo()).reason, (await visitor.claim('coral-ornamental')).reason]) assert.equal(reason, 'read-only');
  }
  let allowed = true;
  const session = shared.open(A, {canEdit: () => allowed}), draft = session.place({itemId: VASE, mapId: MAP}).draft; draft.at(24, 120);
  const release = hold(shared.locks), pending = draft.confirm(); allowed = false; release();
  assert.equal((await pending).reason, 'read-only', 'perdida no meio da espera');
  assert.deepEqual(draft.get().reasons, ['read-only']); assert.equal(shared.raw(), raw);
  allowed = true;
  assert.equal(draft.get().ok, true); assert.equal((await draft.confirm()).ok, true);
});

test('peça posta que ficou sem desbloqueio some da tela, não do save, e volta com ele', async () => {
  const shared = world(); await put(shared.open(), POST, 24, 80); await put(shared.open(), VASE, 72, 80);
  const raw = shared.raw(), source = {questId: 'teste-poste', rewardId: 'premio-poste'}, catalog = catalogWith((items) => { items[POST].unlockedBy = [source]; });
  const session = shared.open(A, {catalog, awards: awardSource([award('coral-ornamental', {...source, itemId: POST})])});
  assert.deepEqual([ids(session.layout(MAP).active), session.layout(MAP).dormant.map(({id, reason}) => [id, reason])], [['p2'], [['p1', 'locked']]]);
  assert.equal(shared.raw(), raw);
  assert.equal(session.move('p1').reason, 'locked');
  assert.equal((await put(session, VASE, 24, 80)).reason, 'occupied', 'o lugar continua dela');
  await session.claim(POST);
  assert.deepEqual(ids(session.layout(MAP).active), ['p1', 'p2']);
});

test('peça que saiu do catálogo, mapa que mudou ou sumiu: guarda e devolve', async () => {
  const shared = world(), first = shared.open(); await put(first, POST, 24, 80); await put(first, VASE, 72, 80); await put(first, 'banco-de-madeira', 24, 120, {rotation: 90, variant: 'escuro'});
  const raw = shared.raw(), look = (over) => { const {active, dormant} = shared.open(A, over).layout(MAP); return [ids(active), dormant.map(({id, reason}) => id + ' ' + reason)]; };
  assert.deepEqual(look({catalog: catalogWith((items, catalog) => { catalog.items = catalog.items.filter((item) => item.id !== POST); })}), [['p2', 'p3'], ['p1 unknown-item']]);
  assert.deepEqual(look({catalog: catalogWith((items) => { items['banco-de-madeira'].variants = ['claro']; })}), [['p1', 'p2'], ['p3 item-changed']]);
  assert.deepEqual(look({catalog: catalogWith((items) => { items['banco-de-madeira'].rotations = [0]; })}), [['p1', 'p2'], ['p3 item-changed']]);
  assert.deepEqual(look({catalog: catalogWith((items, catalog) => { catalog.grid = 16; })}), [[], ['p1 off-grid', 'p2 off-grid', 'p3 off-grid']]);
  const moved = world({maps: mapsWith((maps) => { maps[MAP].doors.push({x: 24, y: 80, w: 16, h: 8}); })}).oracle, gone = world({maps: MAPS.slice(1)}).oracle;
  assert.deepEqual(look({oracle: moved}), [['p2', 'p3'], ['p1 door']], 'porta nova nunca fica tapada');
  assert.deepEqual(look({oracle: gone}), [[], ['p1 unknown-map', 'p2 unknown-map', 'p3 unknown-map']]);
  assert.deepEqual(look({catalog: catalogWith((items) => { items[VASE].base = {w: 16, h: 8}; items[POST].base = {w: 56, h: 8}; })}), [['p1', 'p3'], ['p2 occupied']], 'bases que cresceram: fica a mais antiga');
  assert.deepEqual(look({}), [['p1', 'p2', 'p3'], []]); assert.equal(shared.raw(), raw);
  const away = shared.open(A, {oracle: gone}); assert.equal((await away.remove('p1')).ok, true, 'guardada também sai');
});

test('cópias reduzidas no catálogo: a mais antiga fica', async () => {
  const shared = world(), session = shared.open(); await put(session, POST, 24, 80); await put(session, POST, 72, 80);
  const less = shared.open(A, {catalog: catalogWith((items) => { items[POST].copies = 1; })});
  assert.deepEqual([ids(less.layout(MAP).active), less.layout(MAP).dormant[0].reason, less.view().items.find(({id}) => id === POST).left], [['p1'], 'over-copies', 0]);
});

test('mapa que mudou com muitas peças: só as tapadas dormem, com poucas perguntas', async () => {
  const shared = world(), session = shared.open(); let count = 0;
  for (let y = 64; y < 176; y += 16) for (let x = 0; x < 96; x += 16) if ((await put(session, VASE, x, y)).ok) count++;
  const maps = mapsWith((all) => { all[MAP].doors.push({x: 32, y: 96, w: 8, h: 8}, {x: 80, y: 160, w: 8, h: 8}); }), real = world({maps}).oracle; let asked = 0;
  const {active, dormant} = shared.open(A, {oracle: {check(question) { asked++; return real.check(question); }}}).layout(MAP);
  assert.deepEqual(dormant.map(({x, y, reason}) => [x, y, reason]), [[32, 96, 'door'], [80, 160, 'door']]);
  assert.deepEqual([count, active.length], [42, 40]); assert.ok(asked <= 2 * 2 * Math.ceil(Math.log2(count)) + 1, String(asked));
});
