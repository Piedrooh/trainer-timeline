/* Com o motor real da STORY-B-R1, só para leitura. STORY_V2 aponta para prototypes/story/progression no SHA 4ed9506. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {storyAwards} from '../index.js';
import {A, B, KEY, json, put, world} from './helpers.js';

const path = process.env.STORY_V2, skip = path ? false : 'sem STORY_V2: o README diz como apontar para a STORY-B';
const CAMPAIGN = json('../fixtures/campanha-teste.json'), LAMP = 'luminaria-maritima', STORY_KEY = 'pokeranch-quests-v2:conta-teste-a';
const load = () => import(pathToFileURL(resolve(path, 'index.js')).href);

async function setup() {
  const {openStory} = await load(), shared = world(), quests = (who = A) => { const result = openStory({storage: shared.storage, locks: shared.locks, catalog: CAMPAIGN, ...who}); assert.equal(result.ok, true, result.reason); return result.session; };
  let n = 0;
  async function send(story, questId, facts, who = A) {
    for (const type of facts) {
      const view = story.view().quests.find((quest) => quest.id === questId), step = type === 'inspect';
      const result = await story.dispatch({eventId: 'ev-' + (++n), ...who, questId, runId: type === 'accept' ? 'run-' + n : view.runId, sequence: view.nextSequence, type, mapId: 'vila-teste', targetId: step ? 'alvo-teste' : 'npc-teste', payload: {}});
      assert.equal(result.ok, true, type + ' ' + result.reason);
    }
  }
  return {shared, quests, send, decor: (story, who = A) => shared.open(who, {awards: storyAwards(story)})};
}

test('V2 real: só a missão recebida abre a peça', {skip}, async () => {
  const {shared, quests, send, decor} = await setup(), story = quests(), ranch = decor(story);
  assert.equal((await ranch.claim(LAMP)).reason, 'no-award');
  await send(story, 'ilha-farol', ['accept']); assert.equal((await ranch.claim(LAMP)).reason, 'no-award', 'aceitar não basta');
  await send(story, 'ilha-farol', ['inspect']); assert.equal((await ranch.claim(LAMP)).reason, 'no-award', 'objetivos prontos, prêmio não recebido');
  await send(story, 'ilha-farol', ['claim']);
  const before = shared.storage.getItem(STORY_KEY), writes = shared.storage.writes.filter((key) => key === STORY_KEY).length;
  assert.deepEqual(ranch.claimable().items, [LAMP]);
  assert.equal((await ranch.claim(LAMP)).effects.length, 1); assert.equal((await ranch.claim(LAMP)).repeated, true);
  assert.equal((await put(ranch, LAMP, 24, 80)).ok, true);
  assert.equal(shared.storage.getItem(STORY_KEY), before); assert.equal(shared.storage.writes.filter((key) => key === STORY_KEY).length, writes, 'o save das missões não foi escrito');
});

test('V2 real: as quatro peças, recarga e fechar o jogo entre o prêmio e o desbloqueio', {skip}, async () => {
  const {quests, send, decor} = await setup(), all = ['accept', 'inspect', 'claim'];
  for (const {id} of CAMPAIGN.quests) await send(quests(), id, all);
  const later = decor(quests());
  assert.equal(later.claimable().items.length, 4, 'nada se perdeu por reabrir antes de desbloquear');
  for (const id of later.claimable().items) assert.equal((await later.claim(id)).effects.length, 1);
  assert.equal(decor(quests()).snapshot().unlocks.length, 4);
});

test('V2 real: conta B e save de missões estragado não abrem nada; o que já abriu fica', {skip}, async () => {
  const {shared, quests, send, decor} = await setup(), story = quests();
  await send(story, 'ilha-farol', ['accept', 'inspect', 'claim']); await send(story, 'teste-piscinas', ['accept', 'inspect', 'claim']);
  assert.equal((await decor(quests(B), B).claim(LAMP)).reason, 'no-award');
  assert.equal((await decor(story, B).claim(LAMP)).reason, 'awards-other-account');
  const ranch = decor(story); await ranch.claim(LAMP);
  const raw = shared.storage.getItem(KEY); shared.storage.map.set(STORY_KEY, '{');
  assert.deepEqual([(await ranch.claim('coral-ornamental')).reason, ranch.claimable().detail], ['awards-unavailable', 'corrupt-snapshot']);
  assert.equal(shared.storage.getItem(KEY), raw); assert.equal((await put(ranch, LAMP, 24, 80)).ok, true);
});
