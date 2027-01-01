/* STORY-B-R1, ponto 4, com o motor real da D01-R1 num checkout de estudo. Como rodar: ver d01.test.js.
   As duas versões dividem o mesmo storage e as mesmas travas, como duas abas do mesmo navegador. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {migrateFromV1} from '../index.js';
import {A, CATALOG, KEY, MemoryStorage, OLD_KEY, opened, play, questOf, sender, v1Fixture, world} from './helpers.js';

const core = process.env.D01_CORE, options = {skip: core ? false : 'defina D01_CORE para rodar'};
const d01 = core ? await import(pathToFileURL(join(core, 'index.js'))) : null;
const FAROL = core ? JSON.parse(readFileSync(join(core, 'fixtures/ilha-farol.json'), 'utf8')) : null;
const grants = (...results) => results.flatMap((r) => r.effects).filter((e) => e.type === 'rewardGranted').length;
const migrate = (w) => migrateFromV1({storage: w.storage, locks: w.locks, catalog: CATALOG, ...A});
const openV1 = (w) => { const {ok, reason, session} = d01.openQuestSession({storage: w.storage, definition: FAROL, ...A, runId: 'run-a-1'}); assert.equal(ok, true, reason); return session; };
const claimV1 = (session) => { const {run, cursor} = session.snapshot(); return {eventId: 'v1-claim', runId: run.runId, sequence: cursor.lastSequence + 1, type: 'claim', mapId: FAROL.claim.mapId, actorId: run.actorId, targetId: FAROL.claim.targetId, payload: {}}; };
/* O host V1 de hoje: trava da conta e dispatch. */
const payV1 = (w, session) => d01.withAccountLock({locks: w.locks, scope: A.scope}, () => session.dispatch(claimV1(session)));
/* V1 com a recompensa esperando e já importada; as duas sessões abertas. */
async function both() {
  const w = world({storage: new MemoryStorage([[OLD_KEY, JSON.stringify(v1Fixture('pronta-para-receber'))]])}), v1 = openV1(w);
  assert.equal((await migrate(w)).status, 'imported');
  return {...w, v1, v2: opened(w.open())};
}

test('V1 → V2: a V1 paga, a V2 recusa e suspende; um prêmio só', options, async () => {
  const w = await both(), raw = w.storage.getItem(KEY), first = await payV1(w, w.v1), second = await sender(w.v2)('ilha-farol', 'claim');
  assert.equal(first.ok, true);
  assert.deepEqual(second, {ok: false, reason: 'v1-changed', effects: []});
  assert.equal(grants(first, second), 1);
  assert.equal(w.storage.getItem(KEY), raw);
  assert.equal(w.v2.view().suspended, 'v1-changed');
});
test('as duas pedem ao mesmo tempo: quando a V1 pega a trava antes, sai um prêmio só', options, async () => {
  const w = await both(), results = await Promise.all([payV1(w, w.v1), sender(w.v2)('ilha-farol', 'claim')]);
  assert.equal(grants(...results), 1);
  assert.equal(results[1].reason, 'v1-changed');
});
test('LIMITE, V2 → V1 sem corte no host: a V1 não conhece a V2 e ainda paga; a V2 só consegue suspender depois', options, async () => {
  const w = await both(), first = await sender(w.v2)('ilha-farol', 'claim'), second = await payV1(w, w.v1);
  assert.equal(grants(first, second), 2, 'se isto mudar, a D01 passou a ter um corte: atualizar o README');
  assert.equal((await sender(w.v2)('principal-um', 'accept')).reason, 'v1-changed');
  assert.equal((await migrate(w)).reason, 'v1-changed');
});
test('uma aba V1 velha recria a chave arquivada: a V2 percebe antes de gravar', options, async () => {
  const w = await both();
  w.storage.map.delete(OLD_KEY);
  assert.equal((await sender(w.v2)('principal-um', 'accept')).ok, true);
  assert.equal((await payV1(w, w.v1)).ok, true);
  assert.deepEqual(await sender(w.v2)('ilha-farol', 'claim'), {ok: false, reason: 'v1-changed', effects: []});
});

/* ---------- o corte que o README pede ao host, simulado aqui ---------- */
const MARK = 'host-de-teste-versao:' + A.scope;
const gatedV1 = (w, session) => d01.withAccountLock({locks: w.locks, scope: A.scope}, () => (w.storage.getItem(MARK) === 'v2' ? {ok: false, reason: 'host-v1-desligado', effects: []} : session.dispatch(claimV1(session))));
/* fecha a V1 sob a trava dela, depois migra, e só abre a V2 se a migração deu certo */
async function cutover(w) {
  await w.locks.request(OLD_KEY, {mode: 'exclusive'}, () => w.storage.setItem(MARK, 'v2'));
  const {ok, reason} = await migrate(w);
  return ok ? opened(w.open()) : reason;
}
test('com o corte no host, V1 → V2, V2 → V1 e disputa pagam uma vez só', options, async () => {
  for (const order of ['v1 antes', 'v1 depois', 'juntas']) {
    const w = world({storage: new MemoryStorage([[OLD_KEY, JSON.stringify(v1Fixture('pronta-para-receber'))]])}), old = openV1(w), results = [];
    if (order === 'v1 antes') results.push(await gatedV1(w, old));
    const racing = order === 'juntas' ? gatedV1(w, old) : null, v2 = await cutover(w);
    if (racing) results.push(await racing);
    if (!questOf(v2, 'ilha-farol').rewardClaimed) results.push(await sender(v2)('ilha-farol', 'claim'));
    results.push(await gatedV1(w, old), await gatedV1(w, openV1(w)));
    assert.equal(grants(...results), 1, order);
    assert.equal(questOf(v2, 'ilha-farol').rewardClaimed, true, order);
    assert.deepEqual(results.slice(-2).map((r) => r.reason), ['host-v1-desligado', 'host-v1-desligado']);
    await play(sender(v2), 'principal-um');
    assert.equal(v2.view().suspended, null);
  }
});
test('a D01-R1 ainda abre a V1 importada, igual, depois de a V2 andar', options, async () => {
  const w = await both(), before = w.v1.snapshot();
  await play(sender(w.v2), 'principal-um'); await play(sender(w.v2), 'ilha-farol', ['claim']);
  assert.deepEqual(openV1(w).snapshot(), before);
});
