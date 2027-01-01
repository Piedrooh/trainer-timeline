import {test} from 'node:test';
import assert from 'node:assert/strict';
import {A, B, award, awardSource, catalogWith, put, world} from './helpers.js';

const LAMP = 'luminaria-maritima';
const item = (session, id) => session.view().items.find((entry) => entry.id === id);

test('básicas já nascem liberadas; de prêmio, trancadas', () => {
  const view = world().open().view();
  assert.deepEqual(view.items.filter((entry) => entry.unlocked).map((entry) => entry.id), ['banco-de-madeira', 'vaso-de-barro', 'cerca-baixa', 'poste-de-luz']);
  assert.ok(view.items.every((entry) => entry.basic === entry.unlocked));
});

test('prêmio verdadeiro abre a peça uma vez, com a origem guardada', async () => {
  const shared = world({awards: awardSource([award(LAMP)])}), session = shared.open();
  assert.deepEqual(session.claimable(), {ok: true, items: [LAMP]});
  assert.equal(shared.raw(), null, 'consultar não grava');
  const result = await session.claim(LAMP);
  assert.deepEqual(result.effects, [{type: 'unlocked', itemId: LAMP, questId: 'ilha-farol', rewardId: 'recompensa-farol-v1'}]);
  assert.deepEqual(session.snapshot().unlocks, [{itemId: LAMP, questId: 'ilha-farol', rewardId: 'recompensa-farol-v1', runId: 'run-ilha-farol', sequence: 3}]);
  assert.deepEqual(session.claimable().items, []);
  assert.equal(item(session, LAMP).left, 1);
});

test('desbloqueio duplicado: repetir, recarregar ou receber linha dobrada não grava nem comemora de novo', async () => {
  const shared = world({awards: awardSource([award(LAMP), award(LAMP), award(LAMP, {runId: 'run-outro', sequence: 9})])}), session = shared.open();
  await session.claim(LAMP);
  const raw = shared.raw(), writes = shared.storage.writes.length;
  for (const again of [session, shared.open()]) assert.deepEqual(await again.claim(LAMP), {ok: true, repeated: true, effects: []});
  assert.equal(shared.raw(), raw); assert.equal(shared.storage.writes.length, writes);
});

test('duas abas recebem ao mesmo tempo: um desbloqueio e uma comemoração', async () => {
  const shared = world({awards: awardSource([award(LAMP)])}), tabs = [shared.open(), shared.open(), shared.open()];
  const results = await Promise.all(tabs.flatMap((tab) => [tab.claim(LAMP), tab.claim(LAMP)]));
  assert.ok(results.every((result) => result.ok));
  assert.equal(results.flatMap((result) => result.effects).length, 1);
  assert.equal(shared.open().snapshot().revision, 1);
});

test('sem prêmio, com prêmio de outra origem ou de outro tipo, continua trancada', async () => {
  const wrong = [[], [award(LAMP, {questId: 'outra-missao'})], [award(LAMP, {rewardId: 'outro-premio'})], [award(LAMP, {kind: 'souvenir'})], [award(LAMP, {grant: 'perRun'})], [award(LAMP, {itemId: 'coral-ornamental'})]];
  for (const entries of wrong) {
    const shared = world({awards: awardSource(entries)}), session = shared.open();
    assert.deepEqual(session.claimable().items, []);
    assert.equal((await session.claim(LAMP)).reason, 'no-award');
    assert.equal(shared.raw(), null);
  }
});

test('fonte de prêmios ausente, quebrada, malformada ou de outra conta não abre nada', async () => {
  const cases = [
    [undefined, 'awards-unavailable'], [{read() { throw new Error('x'); }}, 'awards-unavailable'], [{read: async () => ({ok: true, entries: []})}, 'awards-unavailable'],
    [{read: () => ({ok: false, reason: 'v1-changed'})}, 'awards-unavailable'], [{read: () => ({ok: true, ...A, entries: [award(LAMP), {itemId: LAMP}]})}, 'awards-invalid'],
    [awardSource([award(LAMP)], B), 'awards-other-account'], [awardSource([award(LAMP)], {...A, actorId: 'outro'}), 'awards-other-account']
  ];
  for (const [awards, reason] of cases) {
    const shared = world({awards}), session = shared.open();
    assert.equal(session.claimable().reason, reason); assert.deepEqual(session.claimable().items, []);
    assert.equal((await session.claim(LAMP)).reason, reason); assert.equal(shared.raw(), null);
  }
  assert.equal(world({awards: cases[3][0]}).open().claimable().detail, 'v1-changed');
});

test('o que já foi aberto continua aberto quando a fonte some', async () => {
  const shared = world({awards: awardSource([award(LAMP)])});
  await shared.open().claim(LAMP);
  const later = shared.open(A, {awards: undefined});
  assert.equal(item(later, LAMP).unlocked, true);
  assert.equal((await put(later, LAMP, 24, 80)).ok, true);
});

test('básica não se recebe, e peça desconhecida não existe', async () => {
  const session = world().open();
  assert.equal((await session.claim('poste-de-luz')).reason, 'not-a-reward');
  assert.equal((await session.claim('espada')).reason, 'unknown-item');
});

test('dois caminhos para a mesma peça: o segundo prêmio não dá uma segunda cópia', async () => {
  const catalog = catalogWith((items) => items['coral-ornamental'].unlockedBy.push({questId: 'teste-dive', rewardId: 'premio-coral'}));
  const shared = world({catalog, awards: awardSource([award('coral-ornamental', {questId: 'teste-dive'})])}), session = shared.open();
  assert.equal((await session.claim('coral-ornamental')).effects.length, 1);
  shared.awards.entries.push(award('coral-ornamental'));
  assert.deepEqual(session.claimable().items, []);
  assert.equal((await session.claim('coral-ornamental')).repeated, true);
  assert.equal(item(session, 'coral-ornamental').left, 1);
});

test('conta A não abre nada para a conta B', async () => {
  const shared = world({awards: awardSource([award(LAMP)])});
  await shared.open().claim(LAMP);
  await put(shared.open(), LAMP, 24, 80);
  const other = shared.open(B, {awards: awardSource([], B)});
  assert.equal(item(other, LAMP).unlocked, false);
  assert.deepEqual(other.layout('posto-teste').active, []);
  await put(other, 'poste-de-luz', 24, 80);
  assert.equal(shared.open().snapshot().placements[0].itemId, LAMP);
});

test('fluxo inteiro não toca em nenhuma outra chave', async () => {
  const shared = world({awards: awardSource([award(LAMP)])}), session = shared.open();
  for (const key of ['pokeranch-diario-v2', 'pokeranch-quests-v2:conta-teste-a']) shared.storage.map.set(key, 'intacto');
  await session.claim(LAMP); await put(session, LAMP, 24, 80); await session.undo();
  assert.deepEqual([...new Set(shared.storage.writes)], ['pokeranch-decor-proto-v1:conta-teste-a']);
});
