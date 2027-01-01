/* Conversa e recompensa abertas: movimento parado, teclas e joystick esquecidos, e só a conversa certa é limpa. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {UIS} from './reviewed.js';
import {scene, saved, flush} from './scene.js';
import {createFieldInput} from '../index.js';

const where = (s) => { const {x, y} = s.world.state().actor; return x + ',' + y; };
const moves = (s, n = 10) => { const a = where(s); s.frames(n); return where(s) !== a; };

for (const ui of UIS) {
  test(`${ui.name} · tecla presa ao abrir a conversa não anda nem durante nem depois, até soltar`, async () => {
    const s = scene(ui); s.goTo('npc-pescador'); s.key('ArrowDown'); assert(moves(s, 2)); await s.press(); assert.equal(s.mode(), 'fala');
    assert(!moves(s)); for (let i = 0; i < 5; i++) s.key('ArrowDown', 'keydown', {repeat: true}); assert(!moves(s));
    s.key('ArrowLeft'); s.key('Escape'); assert.equal(s.mode(), 'livre');
    assert(!moves(s)); for (const k of ['ArrowDown', 'ArrowLeft']) s.key(k, 'keydown', {repeat: true}); assert(!moves(s), 'a repetição não conta');
    s.key('ArrowDown', 'keyup'); s.key('ArrowDown'); assert(moves(s)); s.key('ArrowDown', 'keyup'); assert(!moves(s)); s.close();
  });

  test(`${ui.name} · dedo preso no joystick atravessa a conversa sem andar, até soltar`, async () => {
    const s = scene(ui); s.goTo('npc-pescador'); s.input.stick(0, 1); assert(moves(s, 2)); await s.press();
    s.input.stick(0, 1); assert(!moves(s)); await s.answer('Agora não'); s.input.stick(0.3, 1); assert(!moves(s));
    s.input.stickEnd(); s.input.stick(0, 1); assert(moves(s)); s.input.stickEnd();
    s.goTo('npc-pescador'); await s.press(); s.input.stick(0, 1); await s.answer('Agora não'); s.input.stick(0, 1); assert(!moves(s), 'dedo que pousou durante a conversa'); s.close();
  });

  test(`${ui.name} · recompensa também segura o treinador, e fechar a carta não solta a tecla velha`, async () => {
    const s = scene(ui); await s.untilReward(); await s.answer('Receber'); assert(s.party()); const stops = s.world.count().stopped;
    s.input.keyDown('ArrowDown'); assert(!moves(s)); s.$('.iq-carta').click(); assert.equal(s.mode(), 'livre'); assert(!moves(s)); assert(s.world.count().stopped > stops, 'o mundo também larga a rota');
    s.key('ArrowDown'); assert(moves(s)); s.close();
  });

  test(`${ui.name} · trocar de mapa com a conversa aberta fecha a conversa e não gera fato`, async () => {
    const s = scene(ui); s.goTo('npc-pescador'); await s.press(); s.world.place('costa-piscinas', {x: 60, y: 120}); s.frames();
    assert.equal(s.mode(), 'livre'); assert.equal(s.storage.writes, 0); assert.equal(s.log.modals.at(-1).reason, 'host'); s.close();
  });
}

const ui = UIS[1];
test('fechamento de uma conversa antiga não apaga a atual; o da atual apaga', async () => {
  const s = scene(ui); s.goTo('npc-pescador'); await s.press(); const id = s.view().dialogue.id;
  s.ui.onModalChange({mode: 'livre', previousMode: 'fala', dialogueId: 'fala-velha', reason: 'host'}); s.host.sync(); assert.equal(s.view().dialogue.id, id);
  s.ui.onModalChange({mode: 'livre', previousMode: 'fala', dialogueId: id, reason: 'escape'}); s.host.sync(); assert.equal(s.view().dialogue, null); s.close();
});

test('cada conversa tem um id novo, e só a conversa aberta aceita a resposta dela', async () => {
  const s = scene(ui); s.goTo('npc-pescador'); await s.press(); const first = s.view().dialogue;
  s.ui.onIntent({type: 'accept', targetId: 'npc-pescador'}); assert.equal(s.last().reason, 'modal-open', 'com a conversa aberta, sem ela ter fechado por resposta');
  s.key('Escape'); await s.press(); assert.notEqual(s.view().dialogue.id, first.id);
  const {id} = s.view().dialogue; s.ui.onModalChange({mode: 'livre', previousMode: 'fala', dialogueId: id, reason: 'answer'});
  s.ui.onIntent({type: 'claim', targetId: 'npc-pesquisador'}); assert.equal(s.last().reason, 'not-offered'); assert.equal(s.storage.writes, 0); s.close();
});

test('o caderno de objetivos não prende o treinador', async () => {
  const s = scene(ui); await s.start(); s.key('Escape'); s.key('ArrowDown'); assert(moves(s, 2)); s.key('KeyQ'); assert.equal(s.mode(), 'diario'); assert(moves(s, 2)); s.close();
});

test('perder o foco da janela ou esconder a página solta tudo', () => {
  const s = scene(ui); s.key('ArrowDown'); assert(moves(s, 2)); s.send(s.win, 'blur'); assert(!moves(s));
  s.key('ArrowDown', 'keyup'); s.key('ArrowDown'); assert(moves(s, 2)); s.doc.hidden = true; s.send(s.doc, 'visibilitychange'); assert(!moves(s)); s.close();
});

test('sair do campo com a conversa aberta desmonta tudo e não mexe no save', async () => {
  const s = scene(ui); await s.start(); await s.press(); const text = JSON.stringify(saved(s.storage)), {ui: old} = s; s.close();
  assert.equal(s.root.children.length, 0); assert.equal(s.mode(), undefined); assert.equal(s.timers.size, 0);
  old.onIntent({type: 'pause', targetId: 'ilha-farol'}); await flush(); assert.equal(s.last().reason, 'session-changed'); const at = where(s); s.key('ArrowDown'); s.host.tick(1); assert.equal(where(s), at);
  s.host.sync(); assert.equal(s.root.children.length, 0); assert.equal(JSON.stringify(saved(s.storage)), text);
});

test('vetor do movimento: normalizado, com zona morta e teclas opostas se anulando', () => {
  const i = createFieldInput(), size = () => { const v = i.vector(); return Math.hypot(v.dx, v.dy); };
  assert.deepEqual(i.vector(), {dx: 0, dy: 0}); i.keyDown('KeyD'); i.keyDown('ArrowDown'); assert(Math.abs(size() - 1) < 1e-9); i.keyDown('KeyA'); assert.deepEqual(i.vector(), {dx: 0, dy: 1});
  i.clear(); i.stick(0.1, 0.1); assert.equal(size(), 0); i.stick(3, 4); assert(Math.abs(size() - 1) < 1e-9); i.clear(); i.stick(3, 4); assert.equal(size(), 0, 'dedo preso depois do clear'); i.stickEnd(); i.lock(true); i.stick(0, 1); i.keyDown('KeyS'); i.lock(false); i.stick(0, 1); assert.equal(size(), 0); i.stickEnd(); i.stick(0, 1); assert.equal(size(), 1); i.stick(NaN, 0); assert.equal(size(), 0); assert.equal(i.keyDown('KeyE'), false);
});
