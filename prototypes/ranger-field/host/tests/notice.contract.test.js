/* Contrato do rewardNotice {id, session}, separado da D03: uma UI mínima que só sabe ler o aviso. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNoticeUI} from '../mocks/ui-aviso.js';
import {core} from './reviewed.js';
import {scene, saved, flush} from './scene.js';

async function play(s, n, until = 'Receber') {
  const spots = {vila: ['vila-mares', 13, 7], caixa: ['costa-piscinas', 17, 7], litoral: ['costa-piscinas', 5, 10], farol: ['farol-interior', 11, 6], obs: ['observatorio-mare', 8, 8]};
  const go = (k) => { const [map, x, y] = spots[k]; s.world.place(map, {x: x * 16 + 8, y: y * 16 + 8}); s.frames(); };
  const act = async (fn) => { fn(); await flush(); };
  go('vila'); await act(() => n.ui.press()); await act(() => n.ui.answer('Eu ajudo')); await act(() => n.ui.answer('O que você viu?'));
  for (const k of ['caixa', 'litoral', 'farol']) { n.ui.skip(); go(k); await act(() => n.ui.press()); }
  n.ui.skip(); go('obs'); await act(() => n.ui.press()); await act(() => n.ui.answer('Contar o que houve')); if (until === 'Receber') await act(() => n.ui.answer('Receber'));
}

test('o aviso sai uma vez, no render que nasce do rewardGranted, com o id do fato e a sessão da montagem', async () => {
  const n = createNoticeUI(), s = scene(n); await play(s, n);
  const withNotice = n.log.views.filter((v) => v.rewardNotice); assert.equal(withNotice.length, 1);
  const [v] = withNotice, {event} = s.last(); assert.deepEqual(v.rewardNotice, {id: event.eventId, session: v.session}); assert.equal(v.quest.rewardClaimed, true); assert(v.quest.reward.name);
  assert(saved(s.storage).cursor.eventIds.includes(v.rewardNotice.id), 'o id está no save: é estável'); assert.equal(v.session, 'conta-teste-a:' + event.runId);
  s.host.sync(); s.world.place('vila-mares', {x: 200, y: 110}); s.frames(5); assert.equal(n.log.parties.length, 1); assert.equal(n.log.views.at(-1).rewardNotice, null); s.close();
});

test('falha, already-committed, sincronização e recarga não mandam aviso', async () => {
  const n = createNoticeUI(), s = scene(n); await play(s, n, 'antes');
  s.storage.fail = 'quota'; n.ui.answer('Receber'); await flush(); assert.equal(s.last().reason, 'write-failed');
  s.storage.fail = 'late'; n.ui.press(); await flush(); n.ui.answer('Receber'); await flush(); assert.equal(s.last().reason, 'already-committed'); s.storage.fail = null;
  s.host.sync(); s.close(); const again = createNoticeUI(), t = scene({...again, storage: s.storage}); t.host.sync(); t.frames(5);
  assert.equal(n.log.parties.length + again.log.parties.length, 0); assert([...n.log.views, ...again.log.views].every((v) => v.rewardNotice === null)); t.close();
});

test('pedir claim não basta: sem rewardGranted na resposta, não há aviso', async () => {
  const mute = {...core, openQuestSession: (o) => { const r = core.openQuestSession(o); return r.ok ? {ok: true, session: {...r.session, dispatch: (e) => { const d = r.session.dispatch(e); return e.type === 'claim' ? {...d, effects: []} : d; }}} : r; }};
  const n = createNoticeUI(), s = scene({...n, core: mute}); await play(s, n); assert.equal(s.host.status().quest.rewardClaimed, true); assert(n.log.views.every((v) => v.rewardNotice === null)); s.close();
});
