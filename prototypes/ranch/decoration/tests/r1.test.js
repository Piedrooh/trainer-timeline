/* As duas falhas da revisão do Dot na R0 (5912ca8) e o que elas puxam: resposta perdida, janela de opId vencida e mapa acima do teto. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LIMITS, openDecor} from '../index.js';
import {A, KEY, MemoryStorage, catalogWith, ids, put, world} from './helpers.js';

const POST = 'poste-de-luz', VASE = 'vaso-de-barro', MAP = 'posto-teste';

/* A próxima gravação acontece, mas a releitura falha: ninguém fica sabendo se deu certo. Com landed: false, ela nem acontece. */
function loseAnswer(shared, {landed = true} = {}) {
  const {storage} = shared, {setItem, getItem} = storage;
  storage.setItem = function (...args) { if (landed) setItem.apply(this, args); this.getItem = () => { throw new Error('x'); }; };
  return () => { storage.setItem = setItem; storage.getItem = getItem; };
}
async function unsure(shared, session, x = 24) {
  const {draft} = session.place({itemId: POST, mapId: MAP}); draft.at(x, 80);
  const restore = loseAnswer(shared); assert.equal((await draft.confirm()).reason, 'write-unconfirmed'); restore();
  return draft;
}
/* times mudanças de outra aba na mesma peça, recarregando a cada uma. */
async function shuffle(shared, id, times) {
  for (let i = 0; i < times; i++) { const {draft} = shared.open().move(id); draft.at(i % 2 ? 40 : 32, 80); assert.equal((await draft.confirm()).ok, true); }
}

test('caso do Dot: resposta perdida, 33 mudanças de outra aba, confirmar de novo não cria a segunda', async () => {
  const shared = world(), session = shared.open(), draft = await unsure(shared, session);
  await shuffle(shared, 'p1', 33);
  const raw = shared.raw(), again = await draft.confirm();
  assert.deepEqual([again.ok, again.reason], [false, 'retry-expired']);
  assert.equal((await draft.confirm()).reason, 'retry-expired', 'insistir não muda a resposta');
  assert.equal(shared.raw(), raw, 'a escolha da outra aba fica');
  assert.equal(draft.cancel(), true); assert.equal(session.view().canUndo, false);
  for (const tab of [session, shared.open()]) assert.deepEqual(tab.layout(MAP).active.map(({id, x}) => [id, x]), [['p1', 32]]);
  assert.equal((await put(session, VASE, 72, 80)).placementId, 'p2', 'a sessão segue usável');
});

test('na beirada da janela: até 31 mudanças depois ainda se sabe; com 32, recusa', async () => {
  for (const [times, reason] of [[0, undefined], [1, undefined], [31, undefined], [32, 'retry-expired'], [60, 'retry-expired']]) {
    const shared = world(), session = shared.open(), draft = await unsure(shared, session);
    await shuffle(shared, 'p1', times);
    const raw = shared.raw(), again = await draft.confirm();
    assert.equal(again.reason, reason, String(times)); assert.equal(shared.raw(), raw);
    if (!reason) assert.deepEqual([again.repeated, again.effects, again.placementId], [true, [], 'p1']);
    if (!reason && times) { assert.equal((await session.undo()).reason, 'changed-elsewhere', 'desfazer não apaga o que a outra aba fez'); assert.equal(shared.raw(), raw); }
  }
});

test('outra aba retirou a peça: confirmar de novo não a traz de volta', async () => {
  for (const extra of [0, 40]) {
    const shared = world(), draft = await unsure(shared, shared.open()), other = shared.open();
    await other.remove('p1'); for (let i = 0; i < extra; i++) { const {placementId} = await put(other, VASE, 72, 80); await other.remove(placementId); i++; }
    const raw = shared.raw(), again = await draft.confirm();
    assert.deepEqual([again.ok, again.reason], extra ? [false, 'retry-expired'] : [true, undefined]); assert.equal(shared.raw(), raw);
  }
});

test('se a gravação não aconteceu, confirmar de novo grava uma vez, mesmo com outra aba na frente', async () => {
  for (const ahead of [0, 1, 5]) {
    const shared = world(), {draft} = shared.open().place({itemId: POST, mapId: MAP}); draft.at(24, 80);
    const restore = loseAnswer(shared, {landed: false}); assert.equal((await draft.confirm()).reason, 'write-unconfirmed'); restore();
    for (let i = 0; i < ahead; i++) await put(shared.open(), VASE, 8 + i * 16, 120);
    const again = await draft.confirm();
    assert.deepEqual([again.ok, again.repeated, again.placementId, again.effects.length], [true, undefined, 'p' + (ahead + 1), 1]);
    assert.equal(shared.open().snapshot().placements.length, ahead + 1);
  }
});

test('se não aconteceu e a vaga foi tomada, o fantasma volta a andar', async () => {
  const shared = world(), {draft} = shared.open().place({itemId: POST, mapId: MAP}); draft.at(24, 80);
  const restore = loseAnswer(shared, {landed: false}); await draft.confirm(); restore();
  assert.deepEqual([draft.get().phase, draft.at(72, 80).x], ['unsure', 24]);
  await put(shared.open(), VASE, 24, 80);
  assert.equal((await draft.confirm()).reason, 'occupied');
  assert.deepEqual([draft.get().phase, draft.at(72, 80).ok], ['open', true]);
  assert.equal((await draft.confirm()).placementId, 'p2');
});

test('mover com resposta perdida: a volta feita por outra aba não é desfeita', async () => {
  const shared = world(), session = shared.open(); await put(session, POST, 24, 80);
  const {draft} = session.move('p1'); draft.at(72, 80);
  const restore = loseAnswer(shared); assert.equal((await draft.confirm()).reason, 'write-unconfirmed'); restore();
  await shuffle(shared, 'p1', 33); const back = shared.open().move('p1').draft; back.at(24, 80); await back.confirm();
  const raw = shared.raw(); assert.equal((await draft.confirm()).reason, 'retry-expired'); assert.equal(shared.raw(), raw);
});

test('desfazer com resposta perdida: repete uma vez só, e vencido sai da lista sem trazer a peça de volta', async () => {
  for (const times of [0, 33]) {
    const shared = world(), session = shared.open(); await put(session, POST, 24, 80); await session.remove('p1');
    const restore = loseAnswer(shared); assert.equal((await session.undo()).reason, 'write-unconfirmed'); restore();
    await shuffle(shared, 'p1', times); if (times) await shared.open().remove('p1');
    const raw = shared.raw(), again = await session.undo();
    assert.deepEqual([again.ok, again.reason], times ? [false, 'retry-expired'] : [true, undefined]); assert.equal(shared.raw(), raw);
    /* sobrou só o passo de quando a peça foi posta */
    assert.equal((await session.undo()).reason, times ? 'changed-elsewhere' : undefined); assert.equal(session.view().canUndo, false);
  }
});

test('retirar com resposta perdida: repetir confirma e ainda dá para desfazer', async () => {
  const shared = world(), session = shared.open(); await put(session, POST, 24, 80);
  const restore = loseAnswer(shared); assert.equal((await session.remove('p1')).reason, 'write-unconfirmed'); restore();
  const raw = shared.raw(); assert.deepEqual(await session.remove('p1'), {ok: true, repeated: true, effects: []}); assert.equal(shared.raw(), raw);
  assert.equal((await session.undo()).effects[0].type, 'placed'); assert.equal((await session.remove('p1')).effects.length, 1, 'retirar de novo é outra operação');
});

test('opId repetido pelo host é recusado, não confundido com uma repetição', async () => {
  const shared = world({newId: () => 'op-fixa'}), session = shared.open();
  assert.equal((await put(session, POST, 24, 80)).ok, true); const raw = shared.raw();
  assert.equal((await put(session, POST, 72, 80)).reason, 'op-id-reused'); assert.equal((await session.remove('p1')).reason, 'op-id-reused');
  assert.equal(shared.raw(), raw);
});

test('caso do Dot: save com 129 peças no mesmo mapa não abre e não é sobrescrito; com 128, abre', async () => {
  const text = (n, maps = 1) => JSON.stringify({schemaVersion: 1, ...A, catalogId: 'decor-teste', revision: n, nextPlacement: n + 1, unlocks: [], placements: Array.from({length: n}, (_, i) => ({id: 'p' + (i + 1), itemId: VASE, mapId: 'mapa-' + (i % maps), variant: 'flores', rotation: 0, x: 8 * i, y: 0})), ops: Array.from({length: 32}, (_, i) => 'op-' + i + '-velha')});
  const open = (raw) => { const storage = new MemoryStorage([[KEY, raw]]), result = openDecor({...world(), storage, ...A}); return {storage, result}; };
  assert.equal(LIMITS.placementsPerMap, 128);
  const {storage, result} = open(text(129)); assert.equal(result.reason, 'corrupt-save'); assert.equal(storage.getItem(KEY), text(129)); assert.deepEqual(storage.writes, []);
  assert.equal(open(text(128)).result.ok, true); assert.equal(open(text(256, 2)).result.ok, true); assert.equal(open(text(257, 2)).result.reason, 'corrupt-save');
  const shared = world({storage: new MemoryStorage([[KEY, text(128)]])}), session = shared.open(); shared.storage.map.set(KEY, text(129));
  assert.equal(session.refresh().reason, 'corrupt-save', 'trocado com a sessão aberta também'); assert.equal((await session.remove('p1')).reason, 'corrupt-save'); assert.equal(shared.raw(), text(129));
});

test('tudo o que está guardado aparece numa lista só, com mapa e motivo', async () => {
  const shared = world(), first = shared.open(); await put(first, POST, 24, 80); await put(first, VASE, 72, 80); await put(first, VASE, 24, 48, {mapId: 'jardim-teste'});
  assert.deepEqual(first.dormant(), {ok: true, items: []});
  const less = shared.open(A, {catalog: catalogWith((items, catalog) => { catalog.items = catalog.items.filter(({id}) => id !== POST); }), oracle: world({maps: world().maps.slice(0, 1)}).oracle});
  assert.deepEqual(less.dormant().items.map(({id, mapId, reason}) => [id, mapId, reason]), [['p1', MAP, 'unknown-item'], ['p3', 'jardim-teste', 'unknown-map']]);
  assert.deepEqual(ids(less.layout(MAP).active), ['p2']); less.close(); assert.deepEqual(less.dormant(), {ok: false, reason: 'closed', items: []});
});
