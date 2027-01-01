/* Casos que só uma segunda barreira segura. Cada um nasceu de uma quebra proposital que os outros testes não viram. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {content, scenes} from '../content/teste.js';
import {A, B, flush, openFour, scene} from './cena.js';

const click = (s, label) => { s.pass(700); s.options().find((b) => b.textContent === label).click(); };
const gate = {mapId: 'mata-teste', doorId: 'mata-torre', requiresSteps: ['badalo-achado']};

test('alvo que a história esconde não vale, mesmo com a etapa aberta e o mundo mostrando', async () => {
  const s = scene({scenes: {...scenes, 'praca-teste': {lampiao: [{when: [{flagId: 'sino-tocou'}]}]}}}); await s.talk('npc-guarda', 'Eu ajudo');
  const {map} = s.world, real = scene().world; s.world.map = () => ({...map(), objects: real.map().objects}); s.world.place('praca-teste', 13, 6); s.frames();
  assert.equal(s.offer(), null); assert.equal((await s.host.worldFact({type: 'interact', targetId: 'lampiao'})).reason, 'target-not-here');
});
test('quem dá a missão, fora do mapa dele, não dá nada', async () => {
  const s = scene(), {state} = s.world; s.world.state = () => ({...state(), actors: [{id: 'npc-guarda', x: 40, y: 72, level: 0}]}); s.world.place('mata-teste', 3, 4); s.frames(); assert.equal(s.offer(), null);
});
test('resposta escrita fora de hora não aparece', async () => {
  const quests = {...content.quests, 'side-ronda': {talk: {'npc-guarda': [{lines: ['?'], choices: [{label: 'Receber', type: 'claim'}, {label: 'Eu ajudo', type: 'accept'}, {label: 'Usar', type: 'interact'}, {label: 'Sair'}]}]}}};
  const s = scene({content: {...content, quests}}); await s.press('npc-guarda'); assert.deepEqual(s.labels(), ['Eu ajudo', 'Sair']);
});
test('resposta que a UI engoliu não vale depois, e resposta que ninguém ofereceu não vale nunca', async () => {
  const s = scene(), swallow = () => s.ui.onModalChange({mode: 'livre', previousMode: 'fala', dialogueId: s.view().dialogue.id, reason: 'answer'});
  await s.press('npc-guarda'); swallow(); await flush(); s.ui.onIntent({type: 'accept', targetId: 'npc-guarda'}); assert.equal(s.last().reason, 'not-offered'); s.close();
  await s.press('npc-guarda'); swallow(); s.ui.onIntent({type: 'claim', targetId: 'npc-guarda'}); assert.equal(s.last().reason, 'not-offered'); assert.equal(s.storage.writes.length, 0);
});
test('conta trocada antes do quadro seguinte: nem a conversa abre', async () => {
  const s = scene(); s.world.goTo('npc-guarda'); s.frames(); s.who = B; s.pass(700); s.$('.iq-acao').click(); assert.equal(s.last().reason, 'account-changed'); assert.equal(s.mode(), 'livre');
});
test('desmontar solta a espera pela trava na hora', async () => {
  const s = await openFour(scene({lockWaitMs: 60000})), free = s.locks.hold(s.key2(A)); await s.press('npc-guarda'); s.close(); s.world.goTo('lampiao'); const wait = s.host.worldFact({type: 'interact', targetId: 'lampiao'}); s.who = B; s.frames(); assert.equal((await wait).reason, 'lock-aborted'); await free();
});
test('reabrir enquanto uma trava que ignora o cancelamento não vem: a ação da montagem velha morre', async () => {
  const s = scene(); const deaf = {request: (name, _, task) => s.locks.request(name, {}, task)}, t = await openFour(scene({storage: s.storage, locks: deaf})), text = s.storage.map.get(t.key2()), free = s.locks.hold(t.key2());
  t.world.goTo('lampiao'); const wait = t.host.worldFact({type: 'interact', targetId: 'lampiao'}); t.host.reopen(); await free(); assert.equal((await wait).reason, 'session-changed'); assert.equal(s.storage.map.get(t.key2()), text);
});
test('portão com ator trocado ou mapa em trânsito fica fechado', async () => {
  const s = await openFour(scene()); await s.command('select', 'main-sino'); await s.use('tronco-oco'); const {state} = s.world; assert.equal(s.host.canPassQuestGate(gate), true);
  s.world.state = () => ({...state(), actor: {...state().actor, id: 'outro'}}); assert.equal(s.host.canPassQuestGate(gate), false); s.world.state = () => null; assert.equal(s.host.canPassQuestGate(gate), false); assert.deepEqual(s.log.errors, []);
});
test('evento de entrada espera a volta de emergência acabar', () => {
  const s = scene(), enter = () => s.host.zone({zoneId: 'poca', phase: 'enter'}); s.world.place('mata-teste', 2, 4); s.world.returnPermit = ['dive']; assert.equal(enter().reason, 'returning'); s.world.returnPermit = []; assert.equal(enter().fired, true);
});
test('trocar de mapa no meio da conversa a fecha, e a resposta dela não vale', async () => {
  const s = scene(); await s.press('npc-guarda'); s.world.place('mata-teste', 2, 4); s.frames(); assert.equal(s.mode(), 'livre'); assert.equal(s.view().dialogue, null); s.ui.onIntent({type: 'accept', targetId: 'npc-guarda'}); assert.equal(s.last().ok, false);
});
test('abrir conversa larga a rota do toque, e o dedo mantido só vale depois de soltar', async () => {
  const s = scene(); s.world.goTo('npc-guarda'); s.frames(); const {stops} = s.world; await s.press(); assert(s.world.stops > stops); const x = () => s.world.state().actor.x, at = x();
  s.input.stick(-1, 0); s.frames(5); s.close(); s.input.stick(-1, 0); s.frames(5); assert.equal(x(), at); s.input.stickEnd(); s.input.stick(-1, 0); s.frames(5); assert(x() < at);
});
test('conta parada: o diário continua legível, sem comandos, e os objetos de missão saem do mapa', async () => {
  const s = await openFour(scene()); await s.talk('npc-pastora', 'Eu ajudo'); await s.use('lampiao'); assert.deepEqual(s.row('side-ronda').can, {select: true, pause: true, resume: false, abandon: true}); assert.equal(s.host.scene('mata-teste').filter((a) => a.present).length, 3);
  s.storage.map.delete(s.key2()); s.storageEvent(); assert.equal(s.row('side-ronda').status, 'rewardPending'); assert.deepEqual(s.row('side-ronda').can, {select: false, pause: false, resume: false, abandon: false}); assert.equal(s.host.scene('mata-teste').filter((a) => a.present).length, 0);
});
