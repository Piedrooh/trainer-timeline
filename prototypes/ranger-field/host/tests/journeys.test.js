/* Os quatro percursos, andando pela grade e apertando a UI de verdade, com o motor de verdade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {UIS} from './reviewed.js';
import {engine} from './dom.js';
import {scene, saved} from './scene.js';

const ROUTES = [
  ['peça A e depois B pelo litoral', ['caixa-praia', 'componente-litoral'], 'stick'],
  ['B pelo litoral e depois peça A', ['componente-litoral', 'caixa-praia'], 'keys'],
  ['peça A e depois B mergulhando', ['caixa-praia', 'componente-dive'], 'keys'],
  ['B mergulhando e depois peça A', ['componente-dive', 'caixa-praia'], 'stick']
];
for (const ui of UIS) for (const [name, pieces, by] of ROUTES) {
  test(`${ui.name} (${engine}) · ${name}, com ${by === 'keys' ? 'teclado' : 'joystick'}`, async () => {
    const s = scene({...ui, abilities: ['dive']});
    await s.start(by);
    assert.equal(s.host.canPass('costa-farol'), false);
    for (const id of pieces) { const r = await s.piece(id, by); assert.equal(r.ok, true, r.reason); assert.equal(r.event.targetId, id); }
    assert.equal(s.host.canPass('costa-farol'), true);
    assert.equal((await s.repair(by)).effects[0].stepId, 'restaurar');
    assert.deepEqual((await s.tell(by)).effects.map((e) => e.type), ['stepCompleted', 'objectivesComplete']);
    assert.equal(s.party(), false);
    const r = await s.answer('Receber');
    assert.deepEqual(r.effects.map((e) => e.type), ['rewardGranted', 'questCompleted']);
    assert.equal(s.party(), true);
    assert.equal(s.log.views.filter((v) => v.rewardNotice).length, 1);

    const snap = saved(s.storage);
    assert.equal(snap.run.phase, 'completed'); assert.equal(snap.ledger.length, 1);
    assert.deepEqual(snap.progress.map((p) => p.targetId), ['npc-pescador', ...pieces, 'mecanismo-farol', 'npc-pesquisador']);
    assert.equal(snap.cursor.lastSequence, 7); assert.equal(s.storage.writes, 7);
    assert.equal(s.locks.log.length, 7, 'cada fato passou pela trava da conta');
    assert.equal(s.log.mounts, 1); assert.deepEqual(s.log.errors, []);
    s.$('.iq-carta').click(); s.frames(5); assert.equal(s.mode(), 'livre');
    s.close();
  });
}

test('os fatos levam exatamente o envelope do contrato, com ids únicos e sequência contínua', async () => {
  const s = scene(UIS[0]); await s.untilReward(); await s.answer('Receber');
  const events = s.log.outcomes.filter((o) => o.event).map((o) => o.event);
  assert.deepEqual(events.map((e) => e.sequence), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(new Set(events.map((e) => e.eventId)).size, 7);
  for (const e of events) assert.deepEqual(Object.keys(e), ['eventId', 'runId', 'sequence', 'type', 'mapId', 'actorId', 'targetId', 'payload']);
  assert.deepEqual(events.map((e) => e.mapId), ['vila-mares', 'vila-mares', 'costa-piscinas', 'costa-piscinas', 'farol-interior', 'observatorio-mare', 'observatorio-mare']);
  s.close();
});
