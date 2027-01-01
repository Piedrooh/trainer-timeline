/* Troca de conta: nada de uma conta aparece, grava ou festeja na outra. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {core, UIS} from './reviewed.js';
import {scene, saved, flush, createLocks, A, B} from './scene.js';

const change = (s, who) => { s.who = who; if (who) s.world.playAs(who.actorId); s.frames(); };
const notices = (s) => s.log.views.filter((v) => v.rewardNotice).length;

for (const ui of UIS) {
  test(`${ui.name} · trocar com a conversa aberta: UI remontada, conversa e teclas esquecidas, cada conta com o seu save`, async () => {
    const s = scene(ui); await s.start(); s.key('Escape'); await s.press(); s.input.keyDown('ArrowDown'); const old = s.ui, text = JSON.stringify(saved(s.storage));
    change(s, B); assert.equal(s.log.mounts, 2); assert.equal(s.mode(), 'livre'); assert.equal(s.view().dialogue, null); assert.equal(s.host.status().quest.status, 'available'); assert.match(s.host.status().session, /^conta-teste-b:/);
    assert.deepEqual(s.input.vector(), {dx: 0, dy: 0});
    old.onIntent({type: 'pause', targetId: 'ilha-farol'}); old.onModalChange({mode: 'fala', previousMode: 'livre', dialogueId: 'x', reason: 'host'}); await flush();
    assert.equal(s.last().reason, 'session-changed'); assert.equal(JSON.stringify(saved(s.storage)), text); assert.equal(saved(s.storage, B), null);
    await s.start(); assert.equal(saved(s.storage, B).run.actorId, B.actorId); assert.equal(JSON.stringify(saved(s.storage)), text);
    change(s, A); assert.equal(s.host.status().quest.steps[0].status, 'done'); s.close();
  });

  test(`${ui.name} · contas pagas e não pagas, indo e voltando: nenhuma festa além da própria`, async () => {
    const s = scene(ui); await s.untilReward(); await s.answer('Receber'); assert(s.party()); s.$('.iq-carta').click();
    for (const who of [B, A, B, A]) { change(s, who); assert.equal(s.party(), false); } assert.equal(notices(s), 1);
    change(s, B); await s.untilReward(); s.storage.fail = 'quota'; await s.answer('Receber'); s.storage.fail = null; change(s, A); assert.equal(s.party(), false); change(s, B); assert.equal(s.party(), false); assert.equal(notices(s), 1); s.close();
  });

  test(`${ui.name} · a conta muda dentro do aviso de fechamento: a resposta antiga não vale para a nova`, async () => {
    const s = scene(ui); await s.untilReward(); const before = s.storage.writes;
    s.onModal = (c) => { if (c.reason === 'answer') { s.onModal = null; change(s, B); } };
    await s.answer('Receber'); assert.equal(s.storage.writes, before); assert.equal(s.party(), false); assert.equal(saved(s.storage, B), null); assert.equal(saved(s.storage).ledger.length, 0); s.close();
    /* o mesmo, mas o jogo ainda não avisou o host: só a identidade mudou */
    const t = scene(ui); await t.untilReward(); t.onModal = (c) => { if (c.reason === 'answer') t.who = B; };
    await t.answer('Receber'); assert.equal(t.last().reason, 'account-changed'); assert.match(t.host.status().session, /^conta-teste-b:/); assert.equal(t.party(), false); assert.equal(saved(t.storage).ledger.length, 0); t.close();
  });

  test(`${ui.name} · a conta muda com a trava esperando: o pedido morre sem gravar`, async () => {
    const s = scene(ui); await s.untilReward(); const before = s.storage.writes, free = s.locks.hold(A.scope); await flush(); await s.answer('Receber'); assert(s.host.status().busy);
    change(s, B); free(); await flush(); assert.equal(s.storage.writes, before); assert.equal(s.party(), false); assert.equal(s.log.outcomes.at(-1).dropped, true); assert.equal(s.host.status().busy, false);
    change(s, A); assert.equal(s.host.status().quest.rewardClaimable, true); s.close();
  });

  test(`${ui.name} · a conta muda logo depois de gravar: a recompensa é de A, a festa não aparece em B`, async () => {
    const locks = createLocks(), plain = locks.request; let after = null;
    locks.request = (n, o, task) => plain(n, o, (lock) => { const r = task(lock); after?.(); return r; });
    const s = scene({...ui, locks}); await s.untilReward(); after = () => { after = null; s.who = B; };
    const r = await s.answer('Receber'); assert.equal(r.ok, true); assert.equal(r.dropped, true);
    assert.equal(saved(s.storage).ledger.length, 1); assert.equal(s.party(), false); assert.equal(notices(s), 0); assert.match(s.host.status().session, /^conta-teste-b:/);
    change(s, A); assert.equal(s.party(), false); assert.equal(s.host.status().quest.rewardClaimed, true); s.close();
  });
}

test('sem conta não há UI nem missão, e entrar depois monta', async () => {
  const s = scene({...UIS[1], who: null}); assert.equal(s.log.mounts, 0); s.frames(3); assert.equal(s.host.canPass('costa-farol'), false); assert.equal(s.host.canPass('costa-vila'), false, 'porta de outro mapa'); assert.equal(s.host.canPass('vila-costa'), true);
  change(s, A); assert.equal(s.log.mounts, 1); await s.start(); change(s, null); assert.equal(s.root.children.length, 0); assert.equal(s.host.status().session, null); s.frames(3); s.close();
});

test('enquanto o mundo ainda é do jogador antigo, nada é oferecido nem aceito', async () => {
  const s = scene(UIS[1]); s.goTo('npc-pescador'); s.who = B; s.frames(); assert.equal(s.$('.iq-acao'), null);
  s.ui.onIntent({type: 'dialogue', targetId: 'npc-pescador'}); assert.equal(s.last().reason, 'wrong-actor'); s.close();
});

test('mesma conta com outro ator não abre o save do dono', async () => {
  const s = scene(UIS[1]); await s.start(); const text = s.storage.getItem(core.storageKey(A.scope));
  change(s, {...A, actorId: B.actorId}); assert.equal(s.host.status().error, 'actor-mismatch'); s.ui.onIntent({type: 'pause', targetId: 'ilha-farol'}); await flush();
  assert.equal(s.storage.getItem(core.storageKey(A.scope)), text); s.close();
});

test('o jogo trocou de conta sem avisar: nem conversa se abre, nem pedido em espera grava', async () => {
  const s = scene(UIS[1]); s.goTo('npc-pescador'); s.who = B; s.ui.onIntent({type: 'dialogue', targetId: 'npc-pescador'});
  assert.equal(s.last().reason, 'account-changed'); assert.equal(s.mode(), 'livre'); assert.match(s.host.status().session, /^conta-teste-b:/); s.close();
  const t = scene(UIS[1]); t.goTo('npc-pescador'); await t.press(); const free = t.locks.hold(A.scope); await flush(); await t.answer('Eu ajudo');
  t.who = B; free(); await flush(); assert.equal(t.last().reason, 'account-changed'); assert.equal(t.storage.writes, 0); t.close();
});

test('trocar de conta larga a fila da trava na hora; e, se a trava ignorar o cancelamento, mesmo assim nada grava', async () => {
  for (const deaf of [false, true]) {
    const locks = createLocks(), plain = locks.request; if (deaf) locks.request = (n, {mode}, task) => plain(n, {mode}, task);
    const s = scene({...UIS[1], locks}); s.goTo('npc-pescador'); await s.press(); const free = locks.hold(A.scope); await flush(); await s.answer('Eu ajudo'); change(s, B); await flush();
    if (!deaf) assert.equal(s.last().reason, 'lock-aborted', 'não espera a outra aba soltar');
    free(); await flush(); assert.equal(s.storage.writes, 0); assert.equal(s.last().reason, deaf ? 'session-changed' : 'lock-aborted'); s.close();
  }
});
