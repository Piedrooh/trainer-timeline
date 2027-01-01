/* Duas abas, troca de conta, falha de gravação e trava. Uma recompensa, uma festa, e só para quem gravou. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {A, B, FOUR, MemoryStorage, flush, openFour, scene, tab} from './cena.js';

const paid = (...tabs) => tabs.map((s) => s.grants().length);
async function readyToClaim() { const s = await openFour(scene()); await s.use('lampiao'); return s; }
const click = (s, label) => { s.pass(700); s.options().find((b) => b.textContent === label).click(); };

test('duas abas recebem ao mesmo tempo: uma paga e festeja, a outra só acompanha', async () => {
  const a = await readyToClaim(), b = tab(a); for (const s of [a, b]) { await s.press('npc-guarda'); s.options(); }
  click(a, 'Receber'); click(b, 'Receber'); await flush();
  assert.deepEqual(paid(a, b), [2, 0]); assert.deepEqual([a.parties(), b.parties()], [1, 0]); assert.deepEqual([a.mode(), b.mode()], ['ganho', 'livre']);
  assert.equal(b.last().reason, 'not-eligible'); assert.equal(b.row('side-ronda').status, 'completed'); assert.equal(a.saved().ledger.length, 2);
  b.storageEvent(); b.frames(3); assert.equal(b.parties(), 0);
});

test('duas missões recebidas ao mesmo tempo em duas abas: as duas pagam, uma vez cada', async () => {
  const a = await readyToClaim(); await a.command('select', 'main-sino'); await a.use('tronco-oco'); await a.use('sino-antigo'); const b = tab(a);
  await a.press('npc-guarda'); await b.press('npc-sineira'); click(a, 'Receber'); click(b, 'Receber'); await flush();
  assert.deepEqual(paid(a, b), [2, 1]); assert.deepEqual([a.parties(), b.parties()], [1, 1]); assert.deepEqual(a.saved().ledger.map((e) => e.rewardId).sort(), ['lembranca-ronda', 'premio-ronda', 'premio-sino']); assert.deepEqual(a.saved().flags.map((f) => f.flagId), ['sino-tocou']);
});

test('aba atrasada anda em outra missão sem apagar nada', async () => {
  const a = await openFour(scene()), b = tab(a); await a.use('lampiao'); await a.command('pause', 'main-sino');
  assert.equal((await b.use('saco-sementes')).ok, true); b.storageEvent(); a.storageEvent();
  for (const s of [a, b]) assert.deepEqual(s.status(...FOUR), ['accepted', 'paused', 'active', 'rewardPending']);
});

test('linha velha do diário não alcança outra tentativa nem outra conta', async () => {
  const a = await openFour(scene()), b = tab(a), old = a.row('side-horta'), {session} = a.host.status();
  await b.command('abandon', 'side-horta'); await b.talk('npc-guia', 'Secundária de teste: horta', 'Eu ajudo'); const text = a.storage.map.get(a.key2());
  for (const type of ['abandon', 'pause', 'select']) assert.equal((await a.host.command({...old, type})).reason, 'run-changed', type);
  a.who = B; a.world.playAs(B.actorId); assert.equal((await a.host.command({...old, type: 'abandon'})).reason, 'account-changed');
  assert.equal((await a.host.command({...old, type: 'abandon', session})).reason, 'session-changed'); assert.equal(a.storage.map.get(a.key2(A)), text); assert.equal(a.storage.map.has(a.key2(B)), false);
  assert.equal((await a.host.command({type: 'select', questId: 'nada', session: a.host.status().session})).reason, 'unknown-quest'); assert.equal((await a.host.command()).reason, 'session-changed');
});

test('trocar de conta desmonta a UI; cada conta vê só o seu, e voltar não festeja', async () => {
  const s = await readyToClaim(); await s.talk('npc-guarda', 'Receber'); const before = s.storage.map.get(s.key2(A)), parties = s.parties();
  s.who = B; s.world.playAs(B.actorId); s.frames(2); assert.deepEqual(s.status(...FOUR), Array(4).fill('available')); assert.equal(s.view().quest, null);
  await s.talk('npc-guarda', 'Eu ajudo'); assert.equal(s.saved(A).quests.length, 4); assert.equal(s.saved(B).quests.length, 1);
  s.stale.onIntent({type: 'pause', targetId: 'main-ponte'}); assert.equal(s.last().reason, 'session-changed');
  s.who = null; s.frames(); assert.equal(s.host.status().session, null); assert.deepEqual(s.host.journal().main, []); assert.equal((await s.host.worldFact({type: 'interact', targetId: 'lampiao'})).ok, false); assert.equal(s.host.canPass('praca-mata'), true);
  s.who = A; s.world.playAs(A.actorId); s.frames(2); assert.equal(s.row('side-ronda').status, 'completed'); assert.equal(s.parties(), parties); assert.equal(s.storage.map.get(s.key2(A)), before);
});

test('conta trocada com a trava esperando: nada é gravado em nenhuma das duas', async () => {
  for (const swap of ['antes do próximo quadro', 'com a conta nova já montada']) {
    const s = await readyToClaim(), text = s.storage.map.get(s.key2(A)), free = s.locks.hold(s.key2(A)); await s.press('npc-guarda'); click(s, 'Receber');
    assert.equal(s.host.status().busy, true); s.who = B; s.world.playAs(B.actorId); if (swap.startsWith('com')) s.frames(); await free();
    assert.equal(s.last().ok, false, swap); assert.match(s.last().reason, /account-changed|lock-aborted|session-changed/); assert.equal(s.last().dropped, true); assert.equal(s.parties(), 0); assert.equal(s.storage.map.get(s.key2(A)), text); assert.equal(s.storage.map.has(s.key2(B)), false);
  }
});

test('conta trocada logo depois de gravar: a recompensa fica guardada e ninguém festeja', async () => {
  const s = await readyToClaim(); await s.press('npc-guarda'); const {setItem} = s.storage;
  s.storage.setItem = function (...args) { setItem.apply(this, args); s.who = B; s.world.playAs(B.actorId); }; click(s, 'Receber'); await flush(); s.storage.setItem = setItem;
  assert.equal(s.last().ok, true); assert.equal(s.last().dropped, true); assert.equal(s.parties(), 0); assert.equal(s.saved(A).ledger.length, 2); assert.equal(s.storage.map.has(s.key2(B)), false);
});

test('a conta muda dentro do aviso de fechamento da conversa: a resposta morre', async () => {
  const s = await readyToClaim(), text = s.storage.map.get(s.key2(A)); await s.press('npc-guarda'); s.onModal = (c) => { if (c.reason === 'answer') { s.onModal = null; s.who = B; s.world.playAs(B.actorId); s.host.sync(); } };
  click(s, 'Receber'); await flush(); assert.equal(s.storage.map.get(s.key2(A)), text); assert.equal(s.storage.map.has(s.key2(B)), false); assert.equal(s.parties(), 0);
});

test('falha ao gravar em cada tipo de fato: nada anda, sem festa, e tentar de novo funciona', async () => {
  const s = scene(), fail = async (act) => {
    const text = s.storage.map.get(s.key2()); s.storage.fail = 'quota'; const bad = await act(); assert.equal(bad.reason, 'write-failed'); assert.deepEqual(bad.effects, []); assert.equal(s.storage.map.get(s.key2()), text); assert.match(s.view().notice.text, /Tente de novo/); assert.equal(s.parties(), 0);
    s.storage.fail = null; s.close(); const good = await act(); assert.equal(good.ok, true, good.reason); s.close(); return good;
  };
  const say = (id, label) => async () => { await s.press(id); return s.answer(label); };
  await fail(say('npc-guarda', 'Eu ajudo')); await s.command('select', null); await fail(() => s.command('select', 'side-ronda'));
  await fail(() => s.command('pause', 'side-ronda')); await fail(() => s.command('resume', 'side-ronda')); await fail(() => s.press('lampiao')); await fail(say('npc-guarda', 'Receber'));
  assert.equal(s.parties(), 1); assert.equal(s.saved().ledger.length, 2);
});

test('erro depois de ter gravado: a recompensa está guardada, e não há festa', async () => {
  const s = await readyToClaim(); await s.press('npc-guarda'); s.storage.fail = 'late'; const r = await s.answer('Receber'); s.storage.fail = null;
  assert.equal(r.reason, 'already-committed'); assert.equal(s.parties(), 0); assert.equal(s.saved().ledger.length, 2); assert.equal(s.row('side-ronda').status, 'completed');
});

test('a aba que falhou vê a outra receber, sem festa', async () => {
  const a = await readyToClaim(), b = tab(a); await a.press('npc-guarda'); a.storage.fail = 'quota'; await a.answer('Receber'); a.storage.fail = null; await b.talk('npc-guarda', 'Receber'); a.storageEvent();
  assert.deepEqual([a.parties(), b.parties()], [0, 1]); assert.equal(a.row('side-ronda').status, 'completed');
});

test('sem trava, ou com ela presa, nada é gravado e a missão fica só para consulta', async () => {
  const s = await readyToClaim(); for (const locks of [null, {}, {request: (n, o, f) => f(null)}]) { const t = tab(s, {locks}); await t.press('npc-guarda'); assert.equal((await t.answer('Receber')).reason, 'lock-unavailable'); assert.match(t.view().notice.text, /só para ver/); assert.equal(t.row('side-ronda').status, 'rewardPending'); }
  const free = s.locks.hold(s.key1()); await s.press('npc-guarda'); s.pass(700); s.options()[0].click(); await new Promise((done) => setTimeout(done, 90)); await flush();
  assert.equal(s.last().reason, 'lock-aborted'); assert.equal(s.host.status().busy, false); await free(); assert.equal(s.saved().ledger.length, 0); assert.equal((await s.talk('npc-guarda', 'Receber')).ok, true);
});

test('toda gravação segura as duas travas, V1 antes de V2', async () => {
  const s = await openFour(scene()); await s.command('select', 'side-horta'); const pairs = s.locks.log.filter((held) => held.includes(s.key2())); assert(pairs.length >= 5); for (const held of pairs) assert.deepEqual(held, [s.key1(), s.key2()]);
});

test('uma ação por vez: a segunda responde busy e não entra na fila', async () => {
  const s = await openFour(scene()), free = s.locks.hold(s.key2()); s.world.goTo('lampiao'); const first = s.host.worldFact({type: 'interact', targetId: 'lampiao'});
  assert.equal((await s.host.worldFact({type: 'interact', targetId: 'lampiao'})).reason, 'busy'); assert.equal((await s.command('pause', 'main-sino')).reason, 'busy'); await free(); assert.equal((await first).ok, true); assert.equal(s.row('main-sino').status, 'accepted');
});

test('save corrompido, futuro, de outro ator ou ilegível: nada aparece, nada é sobrescrito', async () => {
  const s = await openFour(scene()), good = s.saved();
  for (const text of ['{', JSON.stringify({...good, schemaVersion: 3}), JSON.stringify({...good, actorId: 'outro'}), JSON.stringify({...good, campaignId: 'outra'})]) {
    const t = scene({storage: new MemoryStorage([[s.key2(), text]])}); assert(t.host.status().blocked); assert.equal(t.view().quest, null); t.world.goTo('npc-guarda'); t.frames(); assert.equal(t.offer(), null);
    assert.equal((await t.host.worldFact({type: 'interact', targetId: 'lampiao'})).ok, false); assert.equal(t.storage.map.get(s.key2()), text); assert.match(t.view().notice.text, /Nada foi apagado/); assert.equal(t.host.scene('mata-teste').every((a) => !a.present), true);
  }
});

test('save que some ou volta no tempo para a aba; só reopen() aceita o que está lá', async () => {
  const s = await openFour(scene()), early = s.storage.map.get(s.key2()); await s.use('lampiao'); const late = s.storage.map.get(s.key2());
  for (const [put, reason] of [[() => s.storage.map.delete(s.key2()), 'save-missing'], [() => s.storage.map.set(s.key2(), early), 'save-rolled-back']]) {
    put(); s.storageEvent(); assert.equal(s.host.status().blocked, reason); assert.equal((await s.host.worldFact({type: 'interact', targetId: 'lampiao'})).reason, reason); s.storage.map.set(s.key2(), late); s.storageEvent(); assert.equal(s.host.status().blocked, null);
  }
  s.storage.map.set(s.key2(), early); s.storageEvent(); s.host.reopen(); assert.equal(s.host.status().blocked, null); assert.equal(s.row('side-ronda').status, 'accepted');
});

test('leitura que falha por um instante não apaga a tela, e a ação é recusada', async () => {
  const s = await openFour(scene()); s.world.goTo('lampiao'); s.frames(); s.storage.fail = 'read'; s.storageEvent(); assert.equal(s.view().quest.id, 'main-ponte'); assert.equal((await s.press()).reason, 'storage-unavailable'); s.storage.fail = null; assert.equal((await s.press()).ok, true);
});

test('tecla mantida atravessa a conversa sem andar; sair do campo não pausa nem larga', async () => {
  const s = await openFour(scene()); s.world.goTo('npc-guarda'); s.frames(); s.key('ArrowLeft'); const x = () => s.world.state().actor.x; await s.press(); assert.equal(s.mode(), 'fala'); const at = x(); s.frames(10); assert.equal(x(), at); s.close(); s.frames(10); assert.equal(x(), at); s.key('ArrowLeft', 'keyup'); s.key('ArrowLeft'); s.frames(5); assert(x() < at);
  const text = s.storage.map.get(s.key2()); s.host.destroy(); s.host.destroy(); assert.equal(s.storage.map.get(s.key2()), text); s.host.tick(1); s.host.sync(); assert.equal(s.host.status().session, null);
});

test('120 partidas ao acaso em três abas, com falhas, trocas de missão e recargas: cada prêmio uma vez, cada festa com o seu', async () => {
  let seed = 7; const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  let claims = 0;
  for (let game = 0; game < 120; game++) {
    const first = scene(), tabs = [first, tab(first), tab(first)], dead = [];
    for (let turn = 0; turn < 45; turn++) {
      const i = rnd(3), s = tabs[i], act = rnd(12); s.storage.fail = rnd(9) === 0 ? 'quota' : null; if (rnd(2)) s.storageEvent();
      const ids = s.host.journal(), rows = [...ids.main, ...ids.side], row = rows[rnd(rows.length)];
      if (act < 5) { const targets = ['npc-guia', 'npc-sineira', 'npc-guarda', 'npc-pastora', 'lampiao', 'tronco-oco', 'saco-sementes', 'corda-margem', 'canteiro', 'ponte-caida', 'sino-antigo', 'espinho-a', 'espinho-b', 'espinho-c']; s.world.goTo(targets[rnd(targets.length)]); s.frames(); if (s.offer()) await s.press(); for (let n = 0; n < 3 && s.labels().length; n++) await s.answer(s.labels()[0]); while (['fala', 'ganho'].includes(s.mode())) s.close(); } else if (act < 10) { for (const t of ['lampiao', 'tronco-oco', 'canteiro', 'espinho-' + 'abc'[rnd(3)]]) { s.world.goTo(t); await s.host.worldFact({type: t === 'tronco-oco' ? 'inspect' : 'interact', targetId: t}); } } else if (act === 10) await s.host.command({...row, type: ['select', 'pause', 'resume', 'abandon'][rnd(4)]}); else { dead.push(s); s.host.destroy(); tabs[i] = tab(first); }
    }
    first.storage.fail = null; const every = [...tabs, ...dead], ledger = first.saved()?.ledger ?? [], granted = every.flatMap((s) => s.grants().map((g) => g.rewardId + '/' + g.runId)); claims += ledger.length;
    assert.deepEqual(granted.sort(), ledger.map((e) => e.rewardId + '/' + e.runId).sort(), 'jogo ' + game); assert.equal(new Set(ledger.filter((e) => e.grant === 'once').map((e) => e.rewardId)).size, ledger.filter((e) => e.grant === 'once').length);
    for (const s of every) { const wins = s.log.outcomes.filter((o) => o.effects.some((e) => e.type === 'rewardGranted')).length; assert.equal(s.parties(), wins); assert.deepEqual(s.log.errors, []); }
  }
  assert(claims > 60, 'poucas recompensas no sorteio: ' + claims);
});
