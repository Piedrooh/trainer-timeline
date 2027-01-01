/* Duas principais e duas secundárias ao mesmo tempo, apertando a D03-R2 de verdade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {FOUR, flush, openFour, scene, tab} from './cena.js';

test('abre duas principais e duas secundárias, e cada fato vai só para a missão dele', async () => {
  const s = await openFour(scene());
  assert.deepEqual(s.status(...FOUR), ['accepted', 'accepted', 'accepted', 'accepted']);
  assert.equal(s.host.journal().activeQuestId, 'main-ponte', 'a primeira aceita fica selecionada, e as outras não tomam o lugar');
  assert.equal(new Set(FOUR.map((id) => s.row(id).runId)).size, 4);
  const before = s.saved().quests;
  await s.use('lampiao');
  assert.deepEqual(s.status(...FOUR), ['accepted', 'accepted', 'accepted', 'rewardPending']);
  const after = s.saved().quests;
  for (const id of FOUR.slice(0, 3)) assert.deepEqual(after.find((q) => q.questId === id), before.find((q) => q.questId === id));
  assert.deepEqual(s.log.errors, []);
});

test('a campanha inteira, com as quatro intercaladas, abre o capítulo 2 pelas flags', async () => {
  const s = await openFour(scene());
  await s.talk('npc-guia', 'O que houve?');
  for (const target of ['lampiao', 'tronco-oco', 'tronco-oco', 'saco-sementes', 'corda-margem', 'canteiro', 'ponte-caida', 'sino-antigo']) assert.equal((await s.use(target)).ok, true, target);
  assert.deepEqual(s.status(...FOUR), Array(4).fill('rewardPending'));
  assert.equal(s.row('main-festa').status, 'locked');
  await s.talk('npc-guarda', 'Receber'); await s.talk('npc-sineira', 'Receber');
  await s.talk('npc-guia', 'Principal de teste: ponte', 'Receber');
  assert.deepEqual(s.host.journal().flags.sort(), ['ponte-aberta', 'sino-tocou']);
  assert.equal(s.row('main-festa').status, 'available');
  const {effects} = s.last();
  assert(effects.some((e) => e.type === 'chapterUnlocked' && e.chapterId === 'capitulo-teste-dois'));
  await s.talk('npc-guia', 'Secundária de teste: horta', 'Receber');
  await s.talk('npc-guia', 'Eu ajudo'); await s.talk('npc-sineira', 'Contar'); const end = await s.talk('npc-guia', 'Receber');
  assert.equal(end.ok, true); assert.equal(s.row('main-festa').status, 'completed');
  assert.equal(s.saved().ledger.length, 6); assert.equal(s.grants().length, 6);
  assert.equal(s.parties(), 4, 'uma festa por conclusão com prêmio; missão sem prêmio não festeja');
  assert.deepEqual(s.log.errors, []);
});

test('o mesmo alvo serve a duas missões: um aperto, um fato; a selecionada vem primeiro', async () => {
  const s = await openFour(scene()); await s.talk('npc-guia', 'O que houve?');
  await s.command('select', 'main-sino');
  assert.equal((await s.use('tronco-oco')).event.questId, 'main-sino');
  assert.deepEqual(s.status('main-ponte', 'main-sino'), ['active', 'active']);
  assert.equal(s.row('main-ponte').steps[1].status, 'available');
  assert.equal((await s.use('tronco-oco')).event.questId, 'main-ponte');
});

test('NPC com dois assuntos pergunta qual; com um só, vai direto', async () => {
  const s = scene(); await s.press('npc-guia');
  assert.deepEqual(s.labels(), ['Principal de teste: ponte', 'Secundária de teste: horta', 'Nada, não']);
  assert.equal(s.storage.writes.length, 0, 'escolher assunto não é fato');
  await s.answer('Secundária de teste: horta'); assert.deepEqual(s.labels(), ['Eu ajudo', 'Agora não']);
  await s.answer('Eu ajudo'); assert.deepEqual(s.status('main-ponte', 'side-horta'), ['available', 'accepted']);
  s.close(); await s.press('npc-guia'); assert.deepEqual(s.labels(), ['Eu ajudo', 'Agora não']);
});

test('trocar o objetivo só muda o destaque', async () => {
  const s = await openFour(scene()), {activeQuestId: _, revision: __, ...rest} = s.saved();
  for (const id of [...FOUR, null]) {
    assert.equal((await s.command('select', id)).ok, true);
    const {activeQuestId, revision, ...now} = s.saved();
    assert.equal(activeQuestId, id); assert.deepEqual(now, rest);
    assert.equal(s.view().quest?.id ?? null, id, 'a D03 mostra a selecionada');
  }
  assert.equal(s.parties(), 0);
});

test('pausar e largar uma missão não mexe nas outras três', async () => {
  const s = await openFour(scene()), others = (id) => s.saved().quests.filter((q) => q.questId !== id);
  for (const [type, want] of [['pause', 'paused'], ['resume', 'accepted'], ['abandon', 'abandoned']]) {
    const before = others('main-sino');
    assert.equal((await s.command(type, 'main-sino')).ok, true, type);
    assert.equal(s.row('main-sino').status, want); assert.deepEqual(others('main-sino'), before);
    assert.equal(s.host.journal().activeQuestId, 'main-ponte');
  }
  await s.use('lampiao'); assert.equal(s.row('side-ronda').status, 'rewardPending');
});

test('pausada não anda nem recebe; retomada continua na mesma tentativa', async () => {
  const s = await openFour(scene()); await s.use('lampiao'); const {runId} = s.row('side-ronda');
  await s.command('pause', 'side-ronda'); await s.press('npc-guarda'); assert.deepEqual(s.labels(), []); s.close();
  await s.command('pause', 'side-horta'); s.world.goTo('saco-sementes'); s.frames(); assert.equal(s.offer(), null);
  await s.command('resume', 'side-ronda'); assert.equal(s.row('side-ronda').runId, runId);
  assert.equal((await s.talk('npc-guarda', 'Receber')).ok, true);
});

test('pelo botão da D03: pausar mantém a missão na tela para dar como retomar', async () => {
  const s = await openFour(scene()), button = (label) => [...s.$('.iq-pe').querySelectorAll('button')].find((b) => b.textContent === label);
  const tap = async (...labels) => { s.pass(700); if (s.mode() !== 'diario') s.$('.iq-chip').click(); for (const l of labels) button(l).click(); await flush(); return s.last(); };
  assert.equal((await tap('Pausar')).ok, true); assert.equal(s.saved().activeQuestId, null); assert.equal(s.view().quest.status, 'paused');
  assert.equal((await tap('Retomar')).ok, true); assert.equal(s.saved().activeQuestId, 'main-ponte');
  assert.equal((await tap('Largar', 'Largar')).ok, true); assert.deepEqual(s.status(...FOUR), ['abandoned', 'accepted', 'accepted', 'accepted']);
  assert.equal(s.view().quest, null);
});

test('largar e aceitar de novo abre outra tentativa, sem as etapas antigas', async () => {
  const s = await openFour(scene()); await s.use('saco-sementes'); const old = s.row('side-horta').runId;
  await s.command('abandon', 'side-horta'); await s.talk('npc-guia', 'Secundária de teste: horta', 'Eu ajudo');
  assert.notEqual(s.row('side-horta').runId, old); assert.deepEqual(s.row('side-horta').steps.map((x) => x.status), ['available', 'locked']);
});

test('recompensa única sai uma vez; a lembrança repetível sai por execução', async () => {
  const s = scene(), round = async () => { await s.talk('npc-guarda', 'Eu ajudo'); await s.use('lampiao'); await s.press('npc-guarda'); await s.answer('Receber'); };
  await round(); let card = s.log.views.findLast((v) => v.rewardNotice);
  assert.equal(card.quest.reward.name, 'Lampião + Fósforo Guardado'); assert.equal(s.mode(), 'ganho'); s.close();
  await round(); card = s.log.views.findLast((v) => v.rewardNotice);
  assert.equal(card.quest.reward.name, 'Fósforo Guardado'); assert.deepEqual(s.saved().ledger.map((e) => e.rewardId), ['premio-ronda', 'lembranca-ronda', 'lembranca-ronda']);
  assert.equal(s.row('side-ronda').completions, 2);
});

test('receber uma missão que não é a selecionada festeja a certa e mantém a seleção', async () => {
  const s = await openFour(scene()); await s.use('lampiao'); await s.press('npc-guarda'); await s.answer('Receber');
  const party = s.log.views.find((v) => v.rewardNotice); assert.equal(party.quest.id, 'side-ronda'); assert.equal(party.rewardNotice.session, party.session); assert.equal(party.rewardNotice.id, s.last().event.eventId);
  assert.equal(s.mode(), 'ganho'); assert.equal(s.view().quest.id, 'main-ponte'); assert.equal(s.saved().activeQuestId, 'main-ponte');
});

test('recarregar retoma as quatro, sem festa e sem gravar', async () => {
  const s = await openFour(scene()); await s.use('lampiao'); await s.talk('npc-guarda', 'Receber'); s.host.destroy();
  const writes = s.storage.writes.length, t = tab(s); t.frames(5);
  assert.deepEqual(t.status(...FOUR), ['accepted', 'accepted', 'accepted', 'completed']); assert.equal(t.parties(), 0); assert.equal(s.storage.writes.length, writes);
  assert.equal(t.view().quest.id, 'main-ponte');
});
