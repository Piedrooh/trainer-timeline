/* Gravação, recompensa única e várias abas. Tudo roda nas duas versões da UI: a R1 comemora sozinha quando se engana,
   então aqui é o host que precisa impedir. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {core, UIS} from './reviewed.js';
import {scene, saved, flush, createLocks, MemoryStorage, A} from './scene.js';

const notices = (s) => s.log.views.filter((v) => v.rewardNotice);
const grants = (s) => s.log.outcomes.flatMap((o) => o.effects).filter((e) => e.type === 'rewardGranted').length;
const sameStorage = (s, ui) => scene({...ui, storage: s.storage, locks: s.locks});
const tellTab = (s) => s.send(s.win, 'storage', {key: core.storageKey(A.scope)});
/* leva uma segunda aba até o mesmo lugar, com a mesma conversa aberta */
async function atReward(s) { s.world.place('observatorio-mare', {x: 9 * 16, y: 8 * 16}); s.frames(); await s.press(); s.lines(); assert(s.$('.iq-opcoes')); }

for (const ui of UIS) {
  test(`${ui.name} · falha de gravação em cada um dos sete fatos não avança nada, e tentar de novo funciona`, async () => {
    const s = scene(ui); let n = 0;
    const fails = async (act, again = act) => {
      s.storage.fail = 'quota'; const text = JSON.stringify(saved(s.storage)), r = await act();
      assert.equal(r.reason, 'write-failed'); assert.deepEqual(r.effects, []); assert.equal(JSON.stringify(saved(s.storage)), text);
      assert.equal(s.party(), false); assert.match(s.view().notice.text, /Tente de novo/); assert.equal(s.view().rewardNotice, null);
      s.storage.fail = null; const ok = await again(); assert.equal(ok.ok, true, ok.reason); assert.equal(ok.event.sequence, ++n);
    };
    const talkAnd = (label) => async () => { await s.press(); return s.answer(label); };
    s.goTo('npc-pescador'); await fails(talkAnd('Eu ajudo'));
    await s.answer('Falamos depois'); await fails(talkAnd('O que você viu?')); s.lines(); s.key('Escape');
    s.through('vila-costa');
    for (const id of ['caixa-praia', 'componente-litoral']) { s.goTo(id); await fails(() => s.press()); s.key('Escape'); }
    s.through('costa-farol'); s.goTo('mecanismo-farol'); await fails(() => s.press()); s.key('Escape');
    s.through('farol-costa'); s.through('costa-vila'); s.through('vila-observatorio'); s.goTo('npc-pesquisador');
    await fails(talkAnd('Contar o que houve')); await s.answer('Depois');
    await fails(talkAnd('Receber'));
    assert.equal(s.party(), true); assert.equal(notices(s).length, 1); assert.equal(saved(s.storage).ledger.length, 1);
    s.close();
  });

  test(`${ui.name} · duas abas apertam Receber ao mesmo tempo: uma recompensa, uma festa`, async () => {
    const a = scene(ui); await a.untilReward(); const b = sameStorage(a, ui); await atReward(b);
    a.lines(); a.pass(700); b.pass(700);
    const click = (s) => [...s.root.querySelectorAll('.iq-opcao')].find((x) => x.textContent === 'Receber').click();
    click(a); click(b); await flush();
    assert.deepEqual([grants(a), grants(b)], [1, 0]); assert.deepEqual([a.party(), b.party()], [true, false]);
    assert.equal(b.last().reason, 'not-eligible'); assert.equal(notices(b).length, 0); assert.equal(b.host.status().quest.rewardClaimed, true);
    assert.equal(saved(a.storage).ledger.length, 1);
    tellTab(b); tellTab(a); a.frames(3); b.frames(3); assert.equal(b.party(), false); assert.equal(notices(a).length, 1);
    a.close(); b.close();
  });

  test(`${ui.name} · a aba falha ao gravar, outra recebe: a que falhou atualiza sem festa`, async () => {
    const a = scene(ui); await a.untilReward(); const b = sameStorage(a, ui); await atReward(b);
    a.storage.fail = 'quota'; assert.equal((await a.answer('Receber')).reason, 'write-failed'); a.storage.fail = null;
    await b.answer('Receber'); assert.equal(b.party(), true);
    tellTab(a); assert.equal(a.host.status().quest.rewardClaimed, true); assert.equal(a.party(), false); assert.equal(notices(a).length, 0);
    await a.press(); assert.equal(a.mode(), 'fala'); a.lines(); assert.equal(a.$('.iq-opcoes'), null, 'não oferece receber de novo');
    a.close(); b.close();
  });

  test(`${ui.name} · aba que só assiste acompanha cada passo, sem festa`, async () => {
    const a = scene(ui), b = sameStorage(a, ui);
    const step = async (p) => { await p; tellTab(b); assert.deepEqual(b.host.status().quest, a.host.status().quest); };
    await step(a.start()); await step(a.piece('componente-litoral')); await step(a.piece('caixa-praia')); await step(a.repair()); await step(a.tell()); await step(a.answer('Receber'));
    assert.equal(a.party(), true); assert.equal(b.party(), false); assert.equal(notices(b).length, 0);
    a.close(); b.close();
  });

  test(`${ui.name} · recarregar depois de cada passo retoma dali, e recarregar depois de receber não festeja`, async () => {
    const first = scene(ui); await first.start(); let s = first;
    const reload = () => { s.close(); s = sameStorage(s, ui); };
    reload(); assert.equal(s.host.status().quest.status, 'active');
    await s.piece('caixa-praia'); reload(); await s.piece('componente-litoral'); reload(); s.through('vila-costa'); await s.repair();
    s.close(); const last = sameStorage(s, ui); last.world.place('observatorio-mare', {x: 9 * 16, y: 8 * 16}); last.frames();
    await last.press(); await last.answer('Contar o que houve'); await last.answer('Receber'); assert.equal(last.party(), true); last.close();
    const again = sameStorage(s, ui); again.frames(10); again.host.sync();
    assert.equal(again.party(), false); assert.equal(notices(again).length, 0); assert.equal(again.host.status().quest.status, 'completed'); assert.equal(saved(s.storage).ledger.length, 1);
    again.close();
  });

  test(`${ui.name} · gravou, mas sem confirmação: progresso certo, nenhuma festa, sem pagar de novo`, async () => {
    const s = scene(ui); await s.untilReward(); s.storage.fail = 'late';
    const r = await s.answer('Receber'); s.storage.fail = null;
    assert.equal(r.reason, 'already-committed'); assert.equal(s.party(), false); assert.equal(notices(s).length, 0);
    assert.equal(s.host.status().quest.rewardClaimed, true); assert.equal(saved(s.storage).ledger.length, 1); assert.equal(s.view().notice.text, 'Isso já estava guardado.');
    s.close();
  });
}

const ui = UIS[1];
test('dois pedidos iguais na mesma hora, e o mesmo pedido repetido depois, geram um fato só', async () => {
  const s = scene(ui); await s.start(); s.through('vila-costa'); s.goTo('caixa-praia');
  const i = {type: 'inspect', targetId: 'caixa-praia'}; for (let n = 0; n < 5; n++) s.ui.onIntent(i); await flush();
  assert.deepEqual(s.log.outcomes.slice(-5).map((o) => o.reason ?? 'ok').sort(), ['busy', 'busy', 'busy', 'busy', 'ok']);
  s.key('Escape'); s.ui.onIntent(i); await flush(); assert.equal(s.last().event, undefined);
  assert.equal(saved(s.storage).progress.filter((p) => p.stepId === 'peca-a').length, 1); assert.equal(saved(s.storage).cursor.lastSequence, 3);
  s.close();
});

test('duas abas aceitam do zero: fica uma execução só, e a outra aba remonta nela', async () => {
  const a = scene(ui), b = sameStorage(a, ui);
  for (const s of [a, b]) { s.goTo('npc-pescador'); await s.press(); }
  await a.answer('Eu ajudo'); const r = await b.answer('Eu ajudo');
  assert.equal(r.reason, 'run-changed'); assert.equal(b.log.mounts, 2); assert.equal(b.host.status().session, a.host.status().session); assert.equal(saved(a.storage).cursor.lastSequence, 1);
  await b.press(); assert.equal((await b.answer('O que você viu?')).ok, true, 'a segunda aba segue a missão');
  a.close(); b.close();
});

test('sem trava disponível: dá para conversar e ver, nada é gravado', async () => {
  for (const locks of [null, {}, {request: () => { throw new Error('bloqueado'); }}]) {
    const s = scene({...ui, locks}); s.goTo('npc-pescador'); await s.press();
    assert.equal((await s.answer('Eu ajudo')).reason, 'lock-unavailable'); assert.equal(s.storage.writes, 0); assert.match(s.view().notice.text, /só para ver/); s.close();
  }
});

test('trava presa por outra aba: desiste no prazo, não grava depois, e volta a funcionar', async () => {
  const s = scene(ui); const free = s.locks.hold(A.scope); await flush(); s.goTo('npc-pescador'); await s.press(); await s.answer('Eu ajudo');
  await new Promise((done) => setTimeout(done, 70)); assert.equal(s.last().reason, 'lock-aborted'); free(); await flush(); assert.equal(s.storage.writes, 0);
  await s.press(); assert.equal((await s.answer('Eu ajudo')).ok, true); s.close();
});

test('save corrompido, de versão futura ou ilegível nunca é sobrescrito', async () => {
  const good = scene(ui); await good.start(); good.close(); const key = core.storageKey(A.scope), future = JSON.stringify({...saved(good.storage), schemaVersion: 9});
  for (const [text, error] of [['{quebrado', 'corrupt-snapshot'], [future, 'future-version']]) {
    const storage = new MemoryStorage(); storage.map.set(key, text); const s = scene({...ui, storage}); s.goTo('npc-pescador');
    assert.equal(s.host.status().error, error); assert.equal(s.$('.iq-acao'), null); s.ui.onIntent({type: 'accept', targetId: 'npc-pescador'}); await flush();
    assert.equal(s.last().reason, 'quest-unavailable'); assert.equal(storage.map.get(key), text); assert.match(s.view().notice.text, /Nada foi apagado/);
    s.frames(20); s.host.sync(); assert.equal(s.log.mounts, 1, 'não fica remontando a cada quadro'); s.close();
  }
  const s = scene({...ui, storage: Object.assign(new MemoryStorage(), {fail: 'read'})}); assert.equal(s.host.status().error, 'storage-unavailable');
  s.storage.fail = null; s.host.sync(); assert.equal(s.host.status().error, null); assert.equal(s.host.status().quest.status, 'available'); s.close();
});

test('save apagado no meio da missão vira outra execução, sem reaproveitar o runId', async () => {
  const s = scene(ui); await s.start(); const before = s.host.status().session; s.storage.map.clear();
  s.through('vila-costa'); s.goTo('caixa-praia'); assert.equal((await s.press()).reason, 'run-changed'); assert.notEqual(s.host.status().session, before);
  assert.equal(s.host.status().quest.status, 'available'); assert.equal(s.storage.map.size, 0); s.close();
});

test('pausada, a missão não anda; retomar e sair do campo não perdem nada', async () => {
  const s = scene(ui); await s.start(); await s.piece('caixa-praia'); s.key('Escape');
  assert.equal((await s.menu('Pausar')).effects[0].type, 'questPaused'); s.key('Escape');
  s.goTo('componente-litoral'); assert.equal(s.$('.iq-acao'), null); s.ui.onIntent({type: 'collect', targetId: 'componente-litoral'}); await flush(); assert.equal(s.last().reason, 'not-eligible');
  const text = JSON.stringify(saved(s.storage)); s.close(); assert.equal(JSON.stringify(saved(s.storage)), text, 'sair não abandona nem pausa');
  const again = sameStorage(s, ui); assert.equal(again.host.status().quest.status, 'paused'); again.goTo('npc-pescador'); await again.press(); again.key('Escape');
  assert.equal((await again.menu('Retomar')).ok, true); again.key('Escape'); assert.equal((await again.piece('componente-litoral')).ok, true);
  again.close();
});

test('largar e recomeçar: execução nova, UI remontada, recompensa ainda uma só', async () => {
  const s = scene({...ui, abilities: ['dive']}); await s.start(); s.key('Escape'); const run = saved(s.storage).run.runId;
  assert.equal((await s.menu('Largar', 'Largar')).effects[0].type, 'questAbandoned');
  s.goTo('npc-pescador'); await s.press(); s.storage.fail = 'quota'; assert.equal((await s.answer('Quero')).reason, 'write-failed'); s.storage.fail = null;
  assert.equal(saved(s.storage).run.runId, run); assert.equal(s.host.status().quest.status, 'abandoned');
  const mounts = s.log.mounts; await s.press(); const r = await s.answer('Quero');
  assert.equal(r.ok, true); assert.equal(r.event.sequence, 1); assert.notEqual(r.event.runId, run); assert.equal(s.log.mounts, mounts + 1); assert.equal(s.mode(), 'fala');
  assert.deepEqual(saved(s.storage).past.runIds, [run]);
  await s.answer('O que você viu?'); s.lines(); s.key('Escape'); await s.piece('componente-dive'); await s.piece('caixa-praia'); await s.repair(); await s.tell(); await s.answer('Receber');
  assert.equal(s.party(), true); assert.equal(notices(s).length, 1); assert.equal(saved(s.storage).ledger.length, 1); s.close();
});

test('partidas aleatórias em duas abas: nunca mais de uma recompensa, e só quem recebeu festeja', async () => {
  for (let seed = 1; seed <= 25; seed++) {
    let x = seed * 7919; const pick = (n) => (x = (x * 48271) % 2147483647) % n;
    const storage = new MemoryStorage(), locks = createLocks(), tabs = [0, 1].map(() => scene({...UIS[seed % 2], storage, locks, abilities: ['dive']}));
    const spots = [['vila-mares', 13, 7], ['costa-piscinas', 17, 7], ['costa-piscinas', 5, 10], ['costa-piscinas', 12, 10], ['farol-interior', 11, 6], ['observatorio-mare', 8, 8]];
    for (let i = 0; i < 260; i++) {
      const s = tabs[pick(2)], dice = pick(10); s.pass(700);
      if (dice < 3) { const [map, cx, cy] = spots[pick(spots.length)]; if (s.mode() === 'livre') s.world.place(map, {x: cx * 16 + 8, y: cy * 16 + 8}); s.frames(); }
      else if (dice === 3) tellTab(s);
      else if (dice === 4) { storage.fail = pick(3) ? null : 'quota'; }
      else if (s.$('.iq-carta')) s.$('.iq-carta').click();
      else if (s.mode() === 'fala') { s.lines(); const o = [...s.root.querySelectorAll('.iq-opcao')]; if (o.length) o[pick(4) ? 0 : o.length - 1].click(); else s.key('Escape'); }
      else if (s.$('.iq-acao')) s.$('.iq-acao').click();
      if (pick(2)) await flush();
    }
    storage.fail = null; await flush(); const snap = saved(storage), total = grants(tabs[0]) + grants(tabs[1]);
    assert.equal(total, snap?.ledger.length ?? 0, 'semente ' + seed); assert(total <= 1);
    assert.equal(tabs.reduce((n, s) => n + s.log.modals.filter((c) => c.mode === 'ganho').length, 0), total, 'festas da semente ' + seed);
    for (const s of tabs) { assert.equal(notices(s).length, grants(s)); assert.deepEqual(s.log.errors, []); s.close(); }
  }
});
