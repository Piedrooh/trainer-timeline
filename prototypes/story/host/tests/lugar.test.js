/* Alvo, caminho, nível, habilidade, retorno e portão: qualquer dúvida é não, e nada é gravado. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {openFour, scene, tab} from './cena.js';
import {center} from '../mocks/world.js';

const ready = async (over) => { const s = await openFour(scene(over)); await s.talk('npc-guia', 'O que houve?'); return s; };
/* tenta pelo mundo e diz o motivo; nada pode mudar no save */
async function denied(s, type, targetId) { const text = s.storage.map.get(s.key2()), r = await s.host.worldFact({type, targetId}); assert.equal(r.ok, false); assert.deepEqual(r.effects, []); assert.equal(s.storage.map.get(s.key2()), text); return r.reason; }

test('distância, nível e parede', async () => {
  const s = await ready(), {world} = s;
  world.place('mata-teste', 1, 5); assert.equal(await denied(s, 'inspect', 'tronco-oco'), 'out-of-range');
  world.place('mata-teste', 12, 2, 0); assert.equal(await denied(s, 'collect', 'saco-sementes'), 'wrong-level'); s.frames(); assert.equal(s.offer(), null);
  world.place('mata-teste', 6, 2); assert.equal(await denied(s, 'collect', 'corda-margem'), 'path-blocked');
  world.place('praca-teste', 3, 3); assert.equal(await denied(s, 'collect', 'saco-sementes'), 'not-eligible');
  world.place('mata-teste', 12, 2, 1); assert.equal((await s.host.worldFact({type: 'collect', targetId: 'saco-sementes'})).ok, true);
});

test('o mundo que mente ou não responde não libera: erro, promessa, texto, pergunta ausente', async () => {
  for (const clear of [() => { throw new Error('x'); }, async () => true, () => 1, () => 'true', undefined, () => null]) {
    const s = await ready(); s.world.clearInteractionPath = clear; s.world.goTo('tronco-oco'); s.frames();
    assert.equal(s.offer(), null); assert.equal(await denied(s, 'inspect', 'tronco-oco'), 'path-unverified');
  }
});

test('a pergunta de caminho diz a ação: conversar atravessa água, pegar do outro lado não', async () => {
  const s = await ready(), asked = [], {clearInteractionPath} = s.world; s.world.clearInteractionPath = (q) => { asked.push(q); return clearInteractionPath(q); };
  s.world.place('mata-teste', 9, 6); s.frames(); assert.equal(await denied(s, 'collect', 'corda-funda'), 'path-blocked');
  assert.deepEqual(asked.at(-1), {mapId: 'mata-teste', from: center(9, 6), to: center(11, 6), targetId: 'corda-funda', action: 'collect'});
  s.abilities.push('dive'); s.frames(); assert.equal(s.view().interaction.label, 'Mergulhar'); assert.equal((await s.use('corda-funda')).ok, true);
});

test('habilidade pedida pelo alvo vale mesmo com o caminho livre, e a falta dela avisa', async () => {
  const s = await ready(); s.world.clearInteractionPath = () => true; s.world.place('mata-teste', 9, 6); s.frames();
  const r = await s.press(); assert.equal(r.reason, 'ability-missing'); assert.match(s.view().notice.text, /fundo/);
});

test('retorno de emergência: nada se alcança e nenhum portão com requisito abre', async () => {
  const s = await ready(); await s.command('select', 'main-sino'); await s.use('tronco-oco'); const q = {mapId: 'mata-teste', doorId: 'mata-torre', requiresSteps: ['badalo-achado']};
  s.world.goTo('tronco-oco'); s.frames(); assert.equal(s.offer(), 'tronco-oco'); assert.equal(s.host.canPassQuestGate(q), true);
  for (const permit of [['dive'], 'dive', null, {}]) {
    const {state} = s.world; s.world.state = () => ({...state(), returnPermit: permit}); s.frames();
    assert.equal(s.offer(), null); assert.equal(await denied(s, 'inspect', 'tronco-oco'), 'returning'); assert.equal(s.host.canPassQuestGate(q), false);
    assert.equal(s.host.canPass('mata-praca'), true, 'saída livre continua livre'); s.world.state = state;
  }
  assert.equal((await s.use('tronco-oco')).ok, true);
});

test('ator trocado, mapa em trânsito, fora da borda e alvo repetido', async () => {
  const s = await ready(), {state, map} = s.world, at = center(3, 3);
  s.world.goTo('tronco-oco');
  const cases = {
    'wrong-actor': () => { s.world.state = () => ({...state(), actor: {...state().actor, id: 'outro'}}); }, 'world-not-ready': () => { s.world.state = () => ({...state(), mapId: 'torre-teste'}); },
    'target-not-here': () => { s.world.map = () => { const m = map(); return {...m, objects: [...m.objects, {id: 'tronco-oco', ...at}]}; }; }
  };
  for (const [reason, set] of Object.entries(cases)) { set(); assert.equal(await denied(s, 'inspect', 'tronco-oco'), reason); Object.assign(s.world, {state, map}); }
  s.world.state = () => ({...state(), actor: {...state().actor, x: map().width}}); assert.equal(await denied(s, 'inspect', 'tronco-oco'), 'world-not-ready', 'x igual à largura já é fora');
  s.world.state = () => null; assert.equal(await denied(s, 'inspect', 'tronco-oco'), 'world-not-ready');
});

test('o treinador sai de perto enquanto a trava não vem: nada é gravado', async () => {
  for (const [move, reason] of [[(w) => w.place('mata-teste', 1, 7), 'out-of-range'], [(w) => w.place('praca-teste', 3, 3), 'target-not-here'], [(w) => { w.returnPermit = ['dive']; }, 'returning']]) {
    const s = await ready(), text = s.storage.map.get(s.key2()), free = s.locks.hold(s.key2()); s.world.goTo('tronco-oco');
    const wait = s.host.worldFact({type: 'inspect', targetId: 'tronco-oco'}); move(s.world); await free(); assert.equal((await wait).reason, reason); assert.equal(s.storage.map.get(s.key2()), text);
  }
});

test('intenção forjada: tipo, alvo, conversa e controle fora de hora', async () => {
  const s = await ready(), text = s.storage.map.get(s.key2()), send = (i) => { s.ui.onIntent(i); return s.last().reason; };
  s.world.goTo('npc-guarda'); s.frames();
  for (const [i, reason] of [[null, 'not-offered'], [{}, 'not-offered'], [{type: 'accept', targetId: 'npc-guarda'}, 'not-offered'], [{type: 'claim', targetId: 'npc-guarda'}, 'not-offered'], [{type: 'interact', targetId: 'lampiao'}, 'not-offered'], [{type: 'pause', targetId: 'side-ronda'}, 'wrong-target'], [{type: 'dialogue', targetId: 'side-horta'}, 'not-offered']]) assert.equal(send(i), reason);
  for (const type of ['accept', 'claim', 'dialogue', 'pause', 'toString', undefined]) assert.equal((await s.host.worldFact({type, targetId: 'npc-guarda'})).reason, 'invalid-intent');
  await s.press('npc-guarda'); assert.equal(send({type: 'claim', targetId: 'npc-guarda'}), 'modal-open'); assert.equal((await s.host.worldFact({type: 'interact', targetId: 'lampiao'})).reason, 'modal-open'); assert.equal((await s.command('pause', 'side-ronda')).reason, 'modal-open');
  assert.equal(s.storage.map.get(s.key2()), text);
});

test('portão: etapa da missão certa, flag e conclusão; nome solto, metadado torto e pedido diferente ficam fechados', async () => {
  const s = await ready(), {host, world} = s, ask = (over) => host.canPassQuestGate({mapId: 'mata-teste', doorId: 'mata-torre', requiresSteps: ['badalo-achado'], ...over}); world.place('mata-teste', 18, 4);
  await s.use('tronco-oco'); world.place('mata-teste', 18, 4); assert.equal(s.row('main-ponte').steps[1].status, 'done'); assert.equal(ask(), false, 'a etapa "olhar" é da outra missão');
  await s.use('tronco-oco'); world.place('mata-teste', 18, 4); assert.equal(s.row('main-sino').steps[0].status, 'done'); assert.equal(ask(), true);
  for (const over of [{requiresSteps: []}, {requiresSteps: undefined}, {requiresSteps: ['outro']}, {requiresSteps: ['badalo-achado', 'badalo-achado']}, {mapId: 'praca-teste'}, {doorId: 'nada'}]) assert.equal(ask(over), false);
  assert.equal(host.canPassQuestGate(), false); assert.equal(host.canPassQuestGate(null), false);
  const {map} = world, with_ = (door) => { world.map = () => ({...map(), doors: [].concat(door)}); return host.canPass('p'); };
  for (const door of [{id: 'p', requiresSteps: ['sem-requisito']}, {id: 'p', requiresSteps: 'x'}, {id: 'p', requires: ['x']}, [{id: 'p'}, {id: 'p'}], {id: 'p', requiresSteps: ['toString']}]) assert.equal(with_(door), false);
  assert.equal(with_({id: 'p'}), true); world.map = map;
  await s.command('pause', 'main-sino'); assert.equal(ask(), true, 'pausar não desfaz etapa'); await s.command('abandon', 'main-sino'); assert.equal(ask(), false);
  assert.equal(host.canPass('mata-alem'), false);
});

test('portão lê o save na hora: largada em outra aba, conta trocada e save ruim fecham antes de qualquer aviso', async () => {
  const s = await ready(); await s.command('select', 'main-sino'); await s.use('tronco-oco'); s.world.place('mata-teste', 18, 4); assert.equal(s.host.canPass('mata-torre'), true);
  const {who} = s; s.who = {scope: 'conta-teste-b', actorId: 'jogador-b'}; assert.equal(s.host.canPass('mata-torre'), false); s.who = who; assert.equal(s.host.canPass('mata-torre'), true);
  const text = s.storage.map.get(s.key2()); s.storage.map.set(s.key2(), '{'); assert.equal(s.host.canPass('mata-torre'), false); s.storage.fail = 'read'; assert.equal(s.host.canPass('mata-torre'), false); s.storage.fail = null; s.storage.map.set(s.key2(), text); assert.equal(s.host.canPass('mata-torre'), true);
  await tab(s).command('abandon', 'main-sino'); assert.equal(s.host.canPass('mata-torre'), false); assert.equal(s.host.canPass('mata-praca'), true);
  assert.equal(s.log.errors.length, 0);
});

test('nomes herdados do JavaScript não acham requisito, cena nem área', async () => {
  const s = await ready(); s.world.place('mata-teste', 2, 4);
  for (const name of ['toString', 'constructor', '__proto__']) { assert.deepEqual(s.host.scene(name), []); assert.equal(s.host.zone({zoneId: name, phase: 'enter'}).reason, 'unknown-zone'); assert.equal(await denied(s, 'inspect', name), 'not-eligible'); }
});
