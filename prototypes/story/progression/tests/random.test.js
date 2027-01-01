/* Partidas aleatórias com semente: 3 abas da mesma conta, eventos certos, errados e repetidos, falhas de
   gravação e recargas. O placar é contado aqui fora, só pelos efeitos, e comparado com o save. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {A, CATALOG, KEY, envelope, opened, world} from './helpers.js';

function randomizer(seed) {
  const next = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {chance: (p) => next() < p, pick: (list) => list[Math.floor(next() * list.length)]};
}
const facts = (quest) => [...quest.steps.flatMap((s) => s.targets.map((t) => s.id + ':' + t)), 'accept', 'claim', 'claim', 'accept', 'pause', 'resume', 'resume', 'abandon'];
/* o fato que faria a missão andar agora, para a partida não ficar só em recusas */
function useful(quest, view) {
  const step = view.steps.find((s) => s.status === 'available');
  return view.acceptable ? 'accept' : view.status === 'paused' ? 'resume' : view.rewardClaimable ? 'claim' : step ? step.id : 'accept';
}

async function playRandom(seed, moves) {
  const {chance, pick} = randomizer(seed), w = world(), set = w.storage.setItem, effects = [], sent = [], done = new Set(), flags = new Set();
  let tabs = [0, 1, 2].map(() => opened(w.open())), accepted = 0;
  for (let n = 0; n < moves; n++) {
    if (chance(0.03)) tabs = tabs.map((tab) => (chance(0.5) ? opened(w.open()) : tab));
    const tab = pick(tabs), quest = pick(CATALOG.quests), before = w.storage.getItem(KEY);
    if (chance(0.05)) { await tab.selectQuest(pick([quest.id, null])); continue; }
    let event = sent.length && chance(0.1) ? pick(sent) : envelope(tab, A, CATALOG, quest.id, chance(0.6) ? useful(quest, tab.view().quests.find((q) => q.id === quest.id)) : pick(facts(quest)));
    if (chance(0.05)) event = {...event, [pick(['mapId', 'targetId', 'runId', 'eventId'])]: pick(['praca-teste', 'npc-guia', 'outro-id'])};
    if (chance(0.05)) w.storage.setItem = pick([() => { throw new Error('cota'); }, () => {}, function (key, value) { w.storage.setItem = set; this.map.set(key, value.slice(0, 77)); }]);
    const result = await tab.dispatch(event);
    w.storage.setItem = set;
    if (!result.ok) { assert.deepEqual(result.effects, []); assert.equal(w.storage.getItem(KEY), before, result.reason); continue; }
    accepted++; sent.push(event); effects.push(...result.effects);
    const rule = CATALOG.quests.find((q) => q.id === event.questId), chapter = CATALOG.chapters.find((c) => c.id === rule.chapterId);
    if (event.type === 'accept') for (const {requires} of [rule, ...(chapter ? [chapter] : [])]) {
      assert.ok(requires.quests.every((id) => done.has(id)) && requires.flags.every((id) => flags.has(id)), 'aceita trancada: ' + rule.id);
    }
    for (const effect of result.effects) { if (effect.type === 'questCompleted') done.add(effect.questId); if (effect.type === 'flagSet') flags.add(effect.flagId); }
    opened(w.open());
  }
  const session = opened(w.open()), save = session.snapshot(), view = session.view(), of = (type) => effects.filter((e) => e.type === type);
  assert.deepEqual(save.ledger.map((e) => [e.questId, e.rewardId, e.runId]), of('rewardGranted').map((e) => [e.questId, e.rewardId, e.runId]));
  assert.deepEqual(view.flags, of('flagSet').map((e) => e.flagId));
  assert.equal(new Set(view.flags).size, view.flags.length);
  const unique = of('rewardGranted').filter((e) => e.rewardId !== 'lembranca-ronda').map((e) => e.questId + e.rewardId);
  assert.equal(new Set(unique).size, unique.length);
  for (const quest of view.quests) {
    assert.equal(quest.completions, of('questCompleted').filter((e) => e.questId === quest.id).length);
    if (quest.id !== 'lateral-ronda') assert.ok(quest.completions <= 1);
  }
  return {accepted, done: done.size, raw: w.storage.getItem(KEY)};
}

test('300 partidas aleatórias: cada recompensa e cada flag uma vez, nada trancado é aceito, recusa não grava', async (t) => {
  let accepted = 0, finished = 0;
  for (let seed = 1; seed <= 300; seed++) { const out = await playRandom(seed, 220); accepted += out.accepted; if (out.done === CATALOG.quests.length) finished++; }
  t.diagnostic(accepted + ' eventos aceitos; ' + finished + ' partidas concluíram todas as missões');
  assert.ok(finished > 50);
});
test('a mesma semente dá o mesmo save', async () => {
  for (const seed of [7, 8, 9]) assert.equal((await playRandom(seed, 200)).raw, (await playRandom(seed, 200)).raw);
});
