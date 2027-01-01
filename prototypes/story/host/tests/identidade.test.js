/* STORY-C-R1. Duas regras: nada da conta anterior sai do host antes de remontar, e um fato só vale no lugar, na etapa e na
   montagem em que nasceu, mesmo que outro alvo com o mesmo ID apareça enquanto a trava não vem. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {ROOMS} from '../mocks/world.js';
import {A, B, CATALOG, flush, scene, tab} from './cena.js';

const MAPS = Object.keys(ROOMS);
const PEOPLE = {'outra conta': B, 'ninguém': null, 'mesma conta, outro ator': {...A, actorId: B.actorId}, 'mesmo ator, outra conta': {...B, actorId: A.actorId}};
const present = (s, mapId) => s.host.scene(mapId).filter((a) => a.present).map((a) => a.id);
/* A com missão aceita, etapa feita, flag ligada e evento de entrada já visto */
async function played() {
  const s = scene(); await s.talk('npc-sineira', 'Eu ajudo'); await s.use('tronco-oco'); await s.use('sino-antigo'); await s.talk('npc-sineira', 'Receber'); await s.talk('npc-pastora', 'Eu ajudo'); await s.use('espinho-a');
  s.world.place('mata-teste', 2, 4); s.frames(); return s;
}
/* tudo o que o host responde sem ser avisado de nada */
const answers = (s) => ({journal: s.host.journal(), status: s.host.status(), scenes: MAPS.map((id) => s.host.scene(id)), zone: s.host.zone({zoneId: 'silencio', phase: 'enter'}), leave: s.host.zone({zoneId: 'poca', phase: 'leave'}), gate: s.host.canPass('mata-torre')});

test('conta ou ator trocado antes do tick: cena, diário, estado, área e portão não mostram nada da anterior', async () => {
  const blank = scene({who: B}), none = MAPS.map((id) => blank.host.scene(id).map((a) => ({...a})));
  for (const [name, who] of Object.entries(PEOPLE)) {
    const s = await played(), views = s.log.views.length, text = [...s.storage.map], secrets = [s.host.status().session, ...s.saved(A).quests.flatMap((q) => q.runs.map((r) => r.runId)), 'espinhos', 'sino-tocou'];
    assert.deepEqual(present(s, 'mata-teste'), ['espinho-b', 'espinho-c']);
    s.who = who; const seen = answers(s), all = JSON.stringify([seen.journal, seen.status, seen.zone, seen.leave]);
    for (const secret of secrets) assert(!all.includes(secret), name + ' mostrou ' + secret);
    assert.deepEqual([seen.journal.main, seen.journal.side, seen.journal.flags, seen.journal.chapters, seen.journal.session, seen.journal.activeQuestId], [[], [], [], [], null, null]);
    assert.deepEqual([seen.status.session, seen.status.questId], [null, null]);
    assert(seen.scenes[1].every((a) => !a.present), 'nenhum objeto de missão na mata'); assert.deepEqual(seen.scenes[0].find((a) => a.id === 'npc-sineira').at, none[0].find((a) => a.id === 'npc-sineira').at, 'a sineira volta para o lugar sem história');
    assert.deepEqual([seen.zone.ok, seen.zone.reason, seen.leave.ok, seen.gate], [false, 'account-changed', false, false]);
    assert.equal(s.log.views.length, views, 'perguntar não redesenha nem remonta'); assert.deepEqual([...s.storage.map], text);
  }
});

test('depois do tick a conta nova vê só o dela, e quem volta antes do tick continua onde estava', async () => {
  const s = await played(), before = s.host.journal(); s.who = B; assert.deepEqual(s.host.journal().side, []); s.who = A; assert.deepEqual(s.host.journal(), before); assert.deepEqual(present(s, 'mata-teste'), ['espinho-b', 'espinho-c']);
  s.who = B; s.world.playAs(B.actorId); s.frames(); assert.match(s.host.journal().session, /^conta-teste-b:/); assert(s.host.journal().side.every((q) => q.status === 'available' && q.runId === null)); assert.deepEqual(present(s, 'mata-teste'), []);
  assert.equal(s.host.zone({zoneId: 'silencio', phase: 'enter'}).fired, true, 'o evento que A já não veria vale para B');
});

test('entrar na conta antes do tick também responde vazio, sem montar nada', async () => {
  const s = await played(); s.who = null; s.frames(); const views = s.log.views.length; s.who = A; assert.deepEqual(s.host.journal().side, []); assert.deepEqual(present(s, 'mata-teste'), []); assert.equal(s.host.zone({zoneId: 'poca', phase: 'enter'}).ok, false); assert.equal(s.log.views.length, views);
  s.frames(); assert.deepEqual(present(s, 'mata-teste'), ['espinho-b', 'espinho-c']);
});

test('a física encosta numa porta antes do tick: a tela da conta anterior não é redesenhada', async () => {
  const s = await played(), views = s.log.views.length; s.who = B; s.host.doorClosed('mata-alem'); assert.equal(s.log.views.length, views);
});

test('gravou e a conta trocou antes da resposta: o resultado não leva o fato nem os efeitos da anterior', async () => {
  const s = scene(); await s.press('npc-guarda'); const {setItem} = s.storage; s.storage.setItem = function (...a) { setItem.apply(this, a); s.who = B; s.world.playAs(B.actorId); };
  await s.answer('Eu ajudo'); s.storage.setItem = setItem; const r = s.last(); assert.equal(r.dropped, true); assert.equal(r.ok, true); assert.deepEqual(r.effects, []); assert.equal(r.event, undefined); assert.equal(s.saved(A).quests.length, 1); assert.equal(s.saved(B), null);
});

/* ---------- o mesmo ID em dois mapas ---------- */
/* o tronco da mata também existe na torre, e a mesma missão tem uma etapa em cada um; a guarda conta uma coisa em cada mapa */
const TWICE = structuredClone(CATALOG);
TWICE.quests.find((q) => q.id === 'main-sino').steps.push({id: 'olhar-outro', type: 'inspect', targets: ['tronco-oco'], mapId: 'torre-teste', requires: [], text: 'Outra pista'});
TWICE.quests.find((q) => q.id === 'side-ronda').steps.push({id: 'aviso-mata', type: 'dialogue', targets: ['npc-guarda'], mapId: 'mata-teste', requires: [], text: 'Avisar na mata'}, {id: 'aviso-torre', type: 'dialogue', targets: ['npc-guarda'], mapId: 'torre-teste', requires: [], text: 'Avisar na torre'});
const rooms = {
  ...ROOMS, 'mata-teste': {...ROOMS['mata-teste'], npcs: {'npc-guarda': [3, 6]}},
  'torre-teste': {...ROOMS['torre-teste'], objects: {...ROOMS['torre-teste'].objects, 'tronco-oco': [3, 1]}, npcs: {'npc-guarda': [5, 3]}}
};
const twice = (over) => scene({catalog: TWICE, rooms, ...over});
const step = (s, quest, id) => s.row(quest).steps.find((x) => x.id === id).status;
/* segura a trava, age, mexe no mundo, solta; nada pode ter sido gravado */
async function during(s, act, move, lock = s.key2()) {
  const text = s.storage.map.get(s.key2()), free = s.locks.hold(lock), wait = act(); assert.equal(s.host.status().busy, true); move(); await free(); await wait; await flush();
  const r = s.last(); assert.equal(r.ok, false); assert.deepEqual(r.effects, []); assert.equal(s.storage.map.get(s.key2()), text); return r.reason;
}
const look = (s) => s.host.worldFact({type: 'inspect', targetId: 'tronco-oco'});

test('trocou de mapa com a trava ocupada: o tronco de lá não paga pelo daqui', async () => {
  for (const lock of ['key2', 'key1']) {
    const s = twice(); await s.talk('npc-sineira', 'Aceitar'); s.world.place('mata-teste', 3, 3);
    assert.equal(await during(s, () => look(s), () => s.world.place('torre-teste', 3, 2), s[lock]()), 'map-changed'); assert.deepEqual([step(s, 'main-sino', 'olhar'), step(s, 'main-sino', 'olhar-outro')], ['available', 'available']);
    const ok = await look(s); assert.equal(ok.ok, true); assert.equal(ok.event.mapId, 'torre-teste'); assert.deepEqual([step(s, 'main-sino', 'olhar'), step(s, 'main-sino', 'olhar-outro')], ['available', 'done'], 'repetir lá vale para a etapa de lá');
  }
});

test('o mesmo pelo botão da D03 e por uma resposta de conversa', async () => {
  const s = twice(); await s.talk('npc-sineira', 'Aceitar'); s.world.place('mata-teste', 3, 3); s.frames(); s.pass(700);
  assert.equal(await during(s, async () => s.$('.iq-acao').click(), () => s.world.place('torre-teste', 3, 2)), 'map-changed');
  await s.talk('npc-guarda', 'Aceitar'); s.world.place('mata-teste', 3, 5); s.frames(); await s.press(); const reply = s.options().find((b) => b.textContent === 'Contar'); s.pass(700);
  assert.equal(await during(s, async () => reply.click(), () => s.world.place('torre-teste', 5, 2)), 'map-changed'); assert.deepEqual([step(s, 'side-ronda', 'aviso-mata'), step(s, 'side-ronda', 'aviso-torre')], ['available', 'available']);
});

test('trocou de mapa sem nenhum quadro no meio: botão e resposta desenhados no mapa anterior não valem no novo', async () => {
  const s = twice(); await s.talk('npc-sineira', 'Aceitar'); await s.talk('npc-guarda', 'Aceitar'); const text = s.storage.map.get(s.key2());
  s.world.place('mata-teste', 3, 3); s.frames(); s.world.place('torre-teste', 3, 2); await s.press(); assert.equal(s.last().reason, 'map-changed');
  s.world.place('mata-teste', 3, 5); s.frames(); s.world.place('torre-teste', 5, 2); await s.press(); assert.equal(s.last().reason, 'map-changed'); assert.equal(s.mode(), 'livre', 'nem a conversa abre');
  s.world.place('mata-teste', 3, 5); s.frames(); await s.press(); s.options(); s.world.place('torre-teste', 5, 2); await s.answer('Contar'); assert.equal(s.last().reason, 'map-changed'); assert.equal(s.storage.map.get(s.key2()), text);
});

test('pausar, retomar e largar também guardam o mapa de onde saíram', async () => {
  const s = twice(); await s.talk('npc-sineira', 'Aceitar'); for (const type of ['pause', 'abandon']) { s.world.place('mata-teste', 3, 3); assert.equal(await during(s, () => s.command(type, 'main-sino'), () => s.world.place('torre-teste', 3, 2)), 'map-changed'); }
  assert.equal(s.row('main-sino').status, 'accepted'); assert.equal((await s.command('pause', 'main-sino')).ok, true);
});

test('foi e voltou enquanto a trava não vinha: o lugar é o mesmo, e o fato vale', async () => {
  const s = twice(); await s.talk('npc-sineira', 'Aceitar'); s.world.place('mata-teste', 3, 3); const free = s.locks.hold(s.key2()), wait = look(s); s.world.place('torre-teste', 3, 2); s.frames(); s.world.place('mata-teste', 3, 3); await free();
  const r = await wait; assert.equal(r.ok, true); assert.equal(r.event.mapId, 'mata-teste'); assert.deepEqual(r.effects.map((e) => e.stepId), ['olhar']);
});

test('outra aba muda a etapa, a tentativa ou a missão do alvo durante a espera: o fato não passa para a seguinte', async () => {
  /* duas etapas iguais no mesmo alvo e no mesmo mapa: o motor contaria a segunda se o host não lembrasse da primeira */
  const catalog = structuredClone(TWICE); catalog.quests.find((q) => q.id === 'main-sino').steps.push({id: 'olhar-de-novo', type: 'inspect', targets: ['tronco-oco'], mapId: 'mata-teste', requires: ['olhar'], text: 'Olhar de novo'});
  const late = async (change) => {
    const s = twice({catalog}); await s.talk('npc-sineira', 'Aceitar'); const other = tab(s, {catalog, rooms}), saved = s.storage.map.get(s.key2()); other.world.place('mata-teste', 3, 3); await change(other); const after = s.storage.map.get(s.key2()); s.storage.map.set(s.key2(), saved); s.host.reopen();
    s.world.place('mata-teste', 3, 3); const free = s.locks.hold(s.key2()), wait = look(s); s.storage.map.set(s.key2(), after); await free(); const r = await wait; assert.equal(s.storage.map.get(s.key2()), after); return [r.ok, r.reason];
  };
  assert.deepEqual(await late((t) => look(t)), [false, 'step-changed']);
  assert.deepEqual(await late(async (t) => { await t.command('abandon', 'main-sino'); await t.talk('npc-sineira', 'Aceitar'); }), [false, 'run-changed']);
  assert.deepEqual(await late((t) => t.command('pause', 'main-sino')), [false, 'not-eligible']);
});

test('duas missões no mesmo tronco: a troca durante a espera não passa o fato de uma para a outra', async () => {
  const late = async (change) => {
    const s = twice(); await s.talk('npc-sineira', 'Aceitar'); await s.talk('npc-guia', 'Principal de teste: ponte', 'Aceitar'); await s.talk('npc-guia', 'Principal de teste: ponte', 'Contar');
    assert.equal(s.host.journal().activeQuestId, 'main-sino'); const other = tab(s, {catalog: TWICE, rooms}); s.world.place('mata-teste', 3, 3);
    const text = s.storage.map.get(s.key2()); await change(other); const after = s.storage.map.get(s.key2()); s.storage.map.set(s.key2(), text); s.host.reopen();
    const free = s.locks.hold(s.key2()), wait = look(s); s.storage.map.set(s.key2(), after); await free(); return [await wait, s];
  };
  const [chosen, s] = await late((t) => t.command('select', 'main-ponte')); assert.equal(chosen.ok, true); assert.deepEqual(chosen.effects.map((e) => [e.questId, e.stepId]), [['main-sino', 'olhar']]); assert.equal(step(s, 'main-ponte', 'olhar'), 'available');
  const [paused, p] = await late((t) => t.command('pause', 'main-sino')); assert.equal(paused.reason, 'not-eligible'); assert.equal(step(p, 'main-ponte', 'olhar'), 'available');
});
