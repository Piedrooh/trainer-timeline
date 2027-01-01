/* Portões de missão: o host responde na hora, pelo save e pela conta de agora. Na dúvida, fecha a entrada restrita.
   Porta sem requisito fica livre em qualquer situação. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {core, UIS} from './reviewed.js';
import {scene, saved, A, B} from './scene.js';

const ui = UIS[1], STEPS = ['peca-a', 'peca-b'], KEY = core.storageKey(A.scope);
const FAROL = {mapId: 'costa-piscinas', doorId: 'costa-farol', requiresSteps: STEPS}, VILA = {mapId: 'costa-piscinas', doorId: 'costa-vila', requiresSteps: []};
const ask = (s, over) => s.host.canPassQuestGate({...FAROL, ...over});
/* as duas respostas do host precisam concordar, e a saída nunca fecha */
const gate = (s) => { assert.equal(s.host.canPass('costa-farol'), ask(s)); assert.equal(s.host.canPassQuestGate(VILA), true, 'a saída fechou'); assert.equal(s.host.canPass('costa-vila'), true); return ask(s); };
async function withPieces(options = {}) { const s = scene({...ui, ...options}); await s.start(); await s.piece('caixa-praia'); await s.piece('componente-litoral'); s.key('Escape'); assert.equal(gate(s), true); return s; }

test('trocar de conta fecha o portão antes de qualquer sync ou tick', async () => {
  const s = await withPieces(); s.who = B; assert.equal(gate(s), false); s.who = null; assert.equal(gate(s), false);
  s.who = {...A, actorId: B.actorId}; assert.equal(gate(s), false); s.who = A; assert.equal(gate(s), true);
  assert.equal(s.log.mounts, 1, 'perguntar não remonta nada'); s.close(); assert.equal(s.host.canPass('costa-farol'), false); assert.equal(s.host.canPass('costa-vila'), true);
});

test('outro ator no mapa, mundo pela metade ou mapa trocado fecham', async () => {
  const s = await withPieces(), {state, map} = s.world, tell = (over) => { s.world.state = () => ({...state(), ...over}); };
  tell({actor: {...state().actor, id: B.actorId}}); assert.equal(gate(s), false); tell({mapId: 'vila-mares'}); assert.equal(gate(s), false); tell({actor: null}); assert.equal(gate(s), false);
  s.world.state = () => null; assert.equal(gate(s), false); s.world.state = () => { throw new Error('mundo quebrado'); }; assert.equal(gate(s), false); assert(s.log.errors.length > 0); s.world.state = state;
  s.world.map = () => null; assert.equal(ask(s), false); s.world.map = map; assert.equal(gate(s), true); s.close();
});

test('largar, recomeçar ou apagar o save em outra aba fecha antes do evento de storage', async () => {
  const s = await withPieces(), other = scene({...ui, storage: s.storage, locks: s.locks});
  await other.menu('Largar', 'Largar'); assert.equal(saved(s.storage).run.phase, 'abandoned');
  assert.equal(s.host.status().quest.status, 'active', 'esta aba ainda não soube'); assert.equal(gate(s), false); s.through('costa-farol'); assert.equal(s.world.state().mapId, 'costa-piscinas');
  other.goTo('npc-pescador'); await other.press(); await other.answer('Quero'); assert.equal(gate(s), false); other.close();
  s.storage.map.clear(); assert.equal(gate(s), false); s.close();
});

test('progresso feito em outra aba já abre, sem esperar o evento; execução trocada não', async () => {
  const a = scene(ui); await a.start(); await a.piece('caixa-praia'); a.key('Escape'); assert.equal(gate(a), false);
  const b = scene({...ui, storage: a.storage, locks: a.locks}); await b.piece('componente-litoral'); b.key('Escape'); assert.equal(a.host.status().quest.steps[2].status, 'available'); assert.equal(gate(a), true);
  await b.menu('Largar', 'Largar'); b.key('Escape'); b.through('costa-vila'); b.goTo('npc-pescador'); await b.press(); await b.answer('Quero'); await b.answer('O que você viu?'); b.lines(); b.key('Escape'); await b.piece('caixa-praia'); await b.piece('componente-litoral'); b.key('Escape');
  assert.equal(gate(b), true); assert.equal(gate(a), false, 'a montagem é da execução antiga'); a.host.sync(); assert.equal(gate(a), true); a.close(); b.close();
});

test('save corrompido, de versão futura, de outro ator ou ilegível fecha, e não é tocado', async () => {
  const s = await withPieces(), good = s.storage.getItem(KEY), snap = JSON.parse(good);
  for (const text of ['{quebrado', JSON.stringify({...snap, schemaVersion: 9}), JSON.stringify({...snap, run: {...snap.run, actorId: B.actorId}}), JSON.stringify({...snap, scope: B.scope})]) { s.storage.map.set(KEY, text); assert.equal(gate(s), false, text.slice(0, 20)); assert.equal(s.storage.map.get(KEY), text); }
  s.storage.map.set(KEY, good); s.storage.fail = 'read'; assert.equal(gate(s), false); s.storage.fail = null; assert.equal(gate(s), true); s.close();
});

test('quem pergunta não decide o requisito: vale o que está no mapa', async () => {
  const s = scene(ui); await s.start(); await s.piece('caixa-praia'); s.key('Escape');
  for (const requiresSteps of [[], ['peca-a'], undefined, null, 'peca-a', ['peca-a', 'peca-a']]) assert.equal(ask(s, {requiresSteps}), false, JSON.stringify(requiresSteps));
  await s.piece('componente-litoral'); s.key('Escape'); assert.equal(ask(s), true); assert.equal(ask(s, {requiresSteps: ['peca-b', 'peca-a']}), true, 'a ordem não importa');
  for (const over of [{requiresSteps: []}, {requiresSteps: ['peca-a']}, {requiresSteps: [...STEPS, 'relato']}, {mapId: 'vila-mares'}, {mapId: undefined}, {doorId: 'porta-inventada'}]) assert.equal(ask(s, over), false, JSON.stringify(over));
  assert.equal(s.host.canPassQuestGate(), false); assert.equal(s.host.canPassQuestGate({...VILA, requiresSteps: ['relato']}), true, 'nem para fechar a saída'); s.close();
});

test('metadado torto no mapa fecha; requiresAbility é da física e não fecha aqui', async () => {
  const s = await withPieces(), {map} = s.world, door = (extra, more = []) => { const m = map(), {requiresSteps, ...plain} = m.doors.find((d) => d.id === 'costa-farol'); s.world.map = () => ({...m, doors: [...m.doors.filter((d) => d.id !== plain.id), {...plain, ...extra}, ...more]}); const r = s.host.canPass(plain.id), asked = ask(s, {requiresSteps: extra.requiresSteps ?? STEPS}); s.world.map = map; assert.equal(asked, r); return r; };
  assert.equal(door({requiresSteps: STEPS}), true); assert.equal(door({}), true); assert.equal(door({requiresSteps: []}), true); assert.equal(door({requires: []}), true);
  for (const requiresSteps of ['peca-a', null, {}, ['peca-a', 'etapa-que-nao-existe'], ['peca-a', 'peca-a'], [7]]) assert.equal(door({requiresSteps}), false, JSON.stringify(requiresSteps));
  for (const old of [{requires: 'dive'}, {requires: 'dive', requiresSteps: STEPS}, {requires: STEPS}]) assert.equal(door(old), false, 'o campo antigo misturava os dois tipos'); assert.equal(door({}, [{id: 'costa-farol', requiresSteps: STEPS}]), false, 'duas portas com o mesmo id');
  assert.equal(door({requiresAbility: 'dive'}), true); assert.equal(door({requiresAbility: 'dive', requiresSteps: ['relato']}), false); assert.deepEqual(s.log.errors, []); s.close();
});

test('pausada o portão segue aberto; concluída também; o aviso só aparece no portão fechado', async () => {
  const s = await withPieces(); await s.menu('Pausar'); s.key('Escape'); assert.equal(gate(s), true); await s.menu('Retomar'); s.key('Escape');
  s.host.doorClosed('costa-farol'); assert.notEqual(s.view().notice?.text, 'A porta do farol está emperrada.');
  await s.repair(); s.key('Escape'); await s.tell(); await s.answer('Receber'); s.$('.iq-carta').click(); s.through('observatorio-vila'); s.through('vila-costa'); assert.equal(gate(s), true); s.close();
});

test('perguntar não grava, não pede a trava e não redesenha', async () => {
  const s = await withPieces(), before = [s.storage.writes, s.locks.log.length, s.log.views.length]; for (let i = 0; i < 50; i++) gate(s); assert.deepEqual([s.storage.writes, s.locks.log.length, s.log.views.length], before); s.close();
});
