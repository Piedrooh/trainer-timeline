/* Cenários S01, S02, S03, S06, S12, S13 e S14 da revisão F04, reescritos com a campanha sintética daqui. A V2 não tem contador
   de progresso: onde o F04 diz "progresso N", aqui são flags e missões concluídas. Nada do verificador de lá foi usado. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {A, B, FOUR, openFour, scene, tab} from './cena.js';
import {load, json} from './estudo.js';
import {createStoryHost} from '../index.js';

const THORNS = ['espinho-a', 'espinho-b', 'espinho-c'];
const here = (s, mapId) => s.host.scene(mapId).filter((a) => a.present).map((a) => a.id);
const MAPS = ['praca-teste', 'mata-teste', 'torre-teste'];
const all = (s) => MAPS.map((id) => s.host.scene(id));
const finish = {
  async ponte(s) { await s.talk('npc-guia', 'Principal de teste: ponte', 'Eu ajudo', 'O que houve?'); for (const t of ['tronco-oco', 'corda-margem', 'ponte-caida']) await s.use(t); await s.talk('npc-guia', ...(s.row('side-horta').acceptable === false ? [] : ['Principal de teste: ponte']), 'Receber'); },
  async sino(s) { await s.talk('npc-sineira', 'Eu ajudo'); for (const t of ['tronco-oco', 'sino-antigo']) await s.use(t); await s.talk('npc-sineira', 'Receber'); }
};
const hear = async (s, id) => { await s.press(id); const {name, lines} = s.view().dialogue; s.close(); return name + ': ' + lines[0]; };

test('S01 · a fala é a primeira variante que vale, e muda com a história', async () => {
  const s = scene(); await finish.sino(s);
  assert.equal(await hear(s, 'npc-sineira'), 'Sineira: Ouviu o sino?');
  await finish.ponte(s);
  /* com sino e ponte valem três variantes; vence a primeira da lista */
  assert.equal(await hear(s, 'npc-sineira'), 'Sineira: Sino e ponte no mesmo dia.');
  await s.talk('npc-guia', 'Principal de teste: encerramento', 'Eu ajudo'); assert.equal(await hear(s, 'npc-sineira'), 'Sineira: Alguma novidade?', 'assunto de missão vem antes');
  await s.talk('npc-sineira', 'Contar'); await s.talk('npc-guia', 'Principal de teste: encerramento', 'Receber');
  assert.equal(await hear(s, 'npc-sineira'), 'Sineira: Que festa!');
  const writes = s.storage.writes.length; await hear(s, 'npc-sineira'); assert.equal(s.storage.writes.length, writes, 'conversar não grava');
});

test('S02 · o mapa é função do save: repetir, sair e voltar, outra ordem de fatos e outra aba dão o mesmo', async () => {
  const s = scene(), first = all(s);
  assert.deepEqual(first[0].find((a) => a.id === 'npc-sineira').at, {x: 136, y: 40, level: 0});
  assert.deepEqual(all(s), first); assert.equal(s.storage.writes.length, 0);
  await finish.ponte(s); await finish.sino(s);
  const after = all(s); assert.deepEqual(after[0].find((a) => a.id === 'npc-sineira').at, {x: 104, y: 72, level: 0});
  for (const map of MAPS) { s.world.place(map, 1, 2); s.frames(2); } assert.deepEqual(all(s), after);
  const other = scene({who: B}); await finish.sino(other); await finish.ponte(other); assert.deepEqual(all(other), after);
  assert.deepEqual(all(tab(s)), after);
  after[0][0].at.x = 999; assert.equal(s.host.scene('praca-teste')[0].at.x, 104, 'quem recebe a cena não muda a tabela');
});

test('S03 · aceitar na praça faz os objetos aparecerem na mata', async () => {
  const s = scene(); assert.deepEqual(here(s, 'mata-teste'), []);
  s.world.goTo('espinho-a'); s.frames(); assert.equal(s.offer(), null);
  await s.press('npc-pastora'); assert.deepEqual(here(s, 'mata-teste'), [], 'abrir a conversa não muda nada');
  await s.answer('Eu ajudo'); assert.equal(s.world.state().mapId, 'praca-teste'); assert.deepEqual(here(s, 'mata-teste'), THORNS);
  await s.use('espinho-b'); assert.deepEqual(here(s, 'mata-teste'), ['espinho-a', 'espinho-c'], 'moita aberta some');
  assert.deepEqual(here(tab(s), 'mata-teste'), ['espinho-a', 'espinho-c']);
});

test('S03 · objeto que a história esconde não conta, nem se o mundo o mostrar por engano', async () => {
  const s = scene(); await s.talk('npc-pastora', 'Eu ajudo'); await s.use('espinho-a');
  const bare = s.world.map(); s.world.map = () => ({...bare, objects: [...bare.objects, {id: 'espinho-a', x: 56, y: 104, level: 0}]});
  s.world.place('mata-teste', 2, 6); s.frames();
  assert.equal(s.offer(), null); assert.equal((await s.host.worldFact({type: 'interact', targetId: 'espinho-a'})).ok, false);
});

test('S06 · largar devolve a oferta e o mapa só daquela missão; a tentativa nova começa inteira', async () => {
  const s = await openFour(scene()); await s.talk('npc-pastora', 'Eu ajudo'); await s.use('espinho-a'); await s.use('saco-sementes');
  const others = () => s.saved().quests.filter((q) => q.questId !== 'side-espinhos'), before = others(), {runId} = s.row('side-espinhos'), ledger = s.saved().ledger;
  await s.command('abandon', 'side-espinhos');
  assert.deepEqual(here(s, 'mata-teste'), []); assert.deepEqual(others(), before); assert.deepEqual(s.saved().ledger, ledger);
  await s.talk('npc-pastora', 'Eu ajudo');
  assert.deepEqual(here(s, 'mata-teste'), THORNS, 'a moita já aberta na tentativa largada volta'); assert.notEqual(s.row('side-espinhos').runId, runId);
  assert.deepEqual(s.row('side-espinhos').steps.map((x) => x.status), ['available', 'available', 'available']);
  assert.equal(s.row('side-horta').steps[0].status, 'done');
});

test('S12 · portão pede chegar, querer passar e progresso', async () => {
  const s = await openFour(scene()), {world, input, host} = s, asked = []; const gate = host.canPassQuestGate; host.canPassQuestGate = (q) => { asked.push(q.doorId); return gate(q); };
  const push = (n = 40) => { input.keyDown('ArrowRight'); s.frames(n); input.keyUp('ArrowRight'); };
  world.place('mata-teste', 18, 4); s.frames(30); assert.equal(world.state().mapId, 'mata-teste'); assert.deepEqual(asked, [], 'parado na frente, ninguém pergunta');
  push(); assert.equal(world.state().mapId, 'mata-teste'); assert(asked.length > 0); assert.match(s.view().notice.text, /fechada/, 'recusa nunca é muda');
  await s.command('select', 'main-sino'); await s.use('tronco-oco');
  world.place('mata-teste', 18, 4); s.frames(30); assert.equal(world.state().mapId, 'mata-teste', 'progresso sem querer passar não atravessa');
  push(); assert.equal(world.state().mapId, 'torre-teste');
});

test('S12 · o mesmo com a física real da FIELD-B-R2', async () => {
  const {createField} = await load('fieldB'), maps = ['campo-prova', 'casa-prova'].map((n) => json('fieldB', 'fixtures/' + n + '.json'));
  const door = maps[0].doors[0]; door.requiresSteps = ['badalo-achado'];
  const s = scene(), asks = []; await s.talk('npc-sineira', 'Eu ajudo');
  let field; const q = {mapId: 'campo-prova', doorId: door.id, requiresSteps: ['badalo-achado']};
  s.world.map = () => ({id: field?.snapshotView().mapId ?? 'campo-prova', width: 384, height: 256, objects: [], doors: maps[0].doors.map(({id, requiresSteps}) => ({id, x: 0, y: 0, requiresSteps}))});
  s.world.state = () => ({...field.snapshotView()});
  const t = door.trigger, start = {mapId: 'campo-prova', x: t.x + t.w / 2, y: t.y + t.h - 1};   // já dentro do gatilho; a porta pede o norte
  const make = () => createField({maps, start, player: {id: A.actorId}, companion: null, canPassQuestGate: (x) => { asks.push(x); return s.host.canPassQuestGate(x); }});
  const walk = (go) => { const events = []; for (let i = 0; i < 60; i++) events.push(...field.tick(1 / 60, {dx: 0, dy: go ? -1 : 0}).events); return events; };
  field = make(); walk(true); assert.equal(field.snapshotView().mapId, 'campo-prova'); assert.deepEqual(asks[0], q); assert.equal(s.host.canPassQuestGate(q), false);
  const real = [s.world.map, s.world.state]; const plain = scene({storage: s.storage, locks: s.locks}); await plain.use('tronco-oco'); [s.world.map, s.world.state] = real;
  field = make(); asks.length = 0; walk(false); assert.equal(field.snapshotView().mapId, 'campo-prova'); assert.equal(asks.length, 0);
  walk(true); assert.equal(field.snapshotView().mapId, 'casa-prova');
});

test('com a física real da FIELD-B-R2: parede barra, e durante a volta de emergência nada conta', async () => {
  const {createField} = await load('fieldB'), maps = ['campo-prova', 'casa-prova'].map((n) => json('fieldB', 'fixtures/' + n + '.json')), s = scene(); await s.talk('npc-sineira', 'Eu ajudo');
  let field, target; const stand = (x, y, to, extra) => { field = createField({maps, start: {mapId: 'campo-prova', x, y, ...extra}, player: {id: A.actorId}, companion: null}); target = {id: 'tronco-oco', level: 0, ...to}; };
  Object.assign(s.world, {
    map: () => ({id: 'mata-teste', width: 384, height: 256, doors: [], objects: [target]}), state: () => ({...field.snapshotView(), mapId: 'mata-teste', returnPermit: field.status().returnPermit}),
    clearInteractionPath: (q) => field.clearInteractionPath({...q, mapId: 'campo-prova'})
  });
  const look = () => s.host.worldFact({type: 'inspect', targetId: 'tronco-oco'});
  stand(88, 168, {x: 120, y: 168}); assert.equal((await look()).reason, 'path-blocked', 'a parede da coluna 6 fica entre os dois');
  stand(300, 184, {x: 316, y: 184}); assert(field.status().returnPermit.length > 0, 'começou dentro da água, sem a habilidade'); assert.equal((await look()).reason, 'returning');
  s.world.state = () => ({...field.snapshotView(), mapId: 'mata-teste'}); assert.equal((await look()).reason, 'path-blocked', 'mesmo sem o adaptador contar da volta, a consulta da FIELD-B recusa');
  stand(200, 120, {x: 224, y: 120}); assert.equal((await look()).ok, true);
});

test('S13 · evento de entrada dispara uma vez por entrada, não por quadro, e não é fato', async () => {
  const s = scene(), step = (phase) => s.host.zone({zoneId: 'poca', phase}).fired; s.world.place('mata-teste', 2, 4); s.frames();
  assert.deepEqual([step('enter'), step('enter'), step('enter')], [true, false, false]); assert.equal(s.mode(), 'fala'); s.close(); s.frames(3);
  assert.equal(step('enter'), false); assert.equal(step('leave'), false); assert.equal(step('enter'), true); s.close();
  s.world.place('praca-teste', 2, 4); s.frames(); s.world.place('mata-teste', 2, 4); s.frames(); assert.equal(step('enter'), true, 'sair do mapa também é sair da área');
  assert.equal(s.storage.writes.length, 0);
});

test('S13 · entrar no meio de uma conversa espera; evento de uma vez na história sai de uma flag', async () => {
  const s = scene(), quiet = () => s.host.zone({zoneId: 'silencio', phase: 'enter'}); s.world.place('mata-teste', 2, 4); s.frames();
  s.host.zone({zoneId: 'poca', phase: 'enter'}); assert.deepEqual(quiet(), {ok: false, reason: 'busy', zoneId: 'silencio'}); s.close(); assert.equal(quiet().fired, true); s.close();
  await finish.sino(s); s.world.place('mata-teste', 2, 4); s.frames(); assert.equal(quiet().fired, false);
  const t = tab(s); t.world.place('mata-teste', 2, 4); t.frames(); assert.equal(t.host.zone({zoneId: 'silencio', phase: 'enter'}).fired, false, 'nem depois de recarregar');
  assert.equal(s.host.zone({zoneId: 'nao-existe', phase: 'enter'}).reason, 'unknown-zone');
});

test('S14 · recarregar mantém as consequências e não repete recompensa, efeito nem festa', async () => {
  const s = await openFour(scene()); await s.talk('npc-pastora', 'Eu ajudo'); await s.use('espinho-a'); await s.command('select', 'main-sino'); await s.use('tronco-oco'); await s.use('sino-antigo'); await s.talk('npc-sineira', 'Receber');
  const scenes = all(s), journal = s.host.journal(), text = s.storage.map.get(s.key2()), claim = s.last().event; s.host.destroy();
  const t = tab(s); t.frames(5); const {session: _, ...kept} = journal, {session: __, ...now} = t.host.journal(), clean = (j) => JSON.parse(JSON.stringify(j, (k, v) => (k === 'session' ? undefined : v)));
  assert.deepEqual(clean(now), clean(kept)); assert.deepEqual(all(t), scenes); assert.deepEqual(here(t, 'mata-teste'), ['espinho-b', 'espinho-c']);
  assert.equal(t.parties(), 0); assert.equal(t.log.outcomes.length, 0); assert.equal(s.storage.map.get(s.key2()), text, 'abrir não grava');
  await t.press('npc-sineira'); assert.deepEqual(t.labels(), []); assert.equal(t.saved().ledger.filter((e) => e.rewardId === 'premio-sino').length, 1);
  const again = t.story.openStory({storage: t.storage, locks: t.locks, catalog: (await import('./cena.js')).CATALOG, ...A}).session; assert.deepEqual((await again.dispatch(claim)).effects, []);
});

test('tudo sai do save da V2: o host não cria outra chave', async () => {
  const s = await openFour(scene()); await s.talk('npc-pastora', 'Eu ajudo'); await s.use('espinho-a'); s.world.place('mata-teste', 2, 4); s.frames(); s.host.zone({zoneId: 'poca', phase: 'enter'});
  assert.deepEqual([...s.storage.map.keys()], [s.key2()]); assert(s.storage.writes.every((k) => k === s.key2()));
  s.storage.map.delete(s.key2()); assert.deepEqual(here(tab(s), 'mata-teste'), []);
});

test('sem limite de missões ativas no host: as 64 que o catálogo aceita abrem juntas', async () => {
  const quests = Array.from({length: 64}, (_, i) => ({
    id: 'lote-' + i, revision: 1, kind: 'side', chapterId: null, title: 'Lote ' + i, requires: {quests: [], flags: []}, repeatPolicy: 'once', accept: {targetId: 'dono-' + i, mapId: 'sala'},
    steps: [{id: 'pegar', type: 'collect', targets: ['coisa-' + i], mapId: 'sala', requires: [], text: 'Pegar'}], claim: {targetId: 'dono-' + i, mapId: 'sala'}, rewards: [], setsFlags: []
  }));
  const {roomsFor} = await import('../mocks/world.js'), catalog = {schemaVersion: 2, id: 'lote', flags: [], chapters: [], quests}, s = scene({catalog, rooms: roomsFor(catalog)});
  for (let i = 0; i < 64; i++) await s.talk('dono-' + i, 'Aceitar');
  assert(s.host.journal().side.every((q) => q.status === 'accepted')); await s.use('coisa-40'); assert.deepEqual(s.host.journal().side.filter((q) => q.status !== 'accepted').map((q) => q.questId), ['lote-40']);
});

test('campanha mal escrita não abre: cada ID errado é apontado', async () => {
  const {content, scenes} = await import('../content/teste.js'), base = {story: await load('storyB'), catalog: (await import('./cena.js')).CATALOG, content, scenes};
  const fails = (over, text) => assert.throws(() => createStoryHost({...base, ...over}), (e) => e instanceof TypeError && e.message.includes(text));
  fails({requirements: {porta: [{flagId: 'nao-existe'}]}}, 'requirements.porta'); fails({requirements: {porta: []}}, 'requirements.porta'); fails({requirements: {porta: [{questId: 'main-sino', stepId: 'nada'}]}}, 'requirements.porta');
  fails({scenes: {x: {y: [{when: [{questId: 'main-sino', status: ['feita']}]}]}}}, 'scenes.x.y[0]'); fails({zones: {x: {y: {when: [{flag: 'sino-tocou'}]}}}}, 'zones.x.y');
  fails({content: {...content, quests: {fantasma: {}}}}, 'missão desconhecida'); fails({content: {...content, idle: {npc: {}}}}, 'content.idle.npc'); fails({catalog: {}}, 'catalog');
});
