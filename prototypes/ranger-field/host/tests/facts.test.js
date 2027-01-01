/* Intenção não é fato: o que o host recusa, e o que ele deixa virar fato. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {core, UIS} from './reviewed.js';
import {scene, saved, flush, B} from './scene.js';

const R2 = UIS[1];
const FORGED = (type, targetId) => ({type, targetId});
const untouched = (s, writes = 0) => { assert.equal(s.storage.writes, writes); assert.equal(s.party(), false); };

for (const ui of UIS) test(`${ui.name} · conversar antes de aceitar, sair de qualquer jeito e voltar não mexe na missão`, async () => {
  const s = scene(ui); s.goTo('npc-pescador');
  const leave = [() => s.key('Escape'), () => s.answer('Agora não')];
  for (const out of [...leave, ...leave]) {
    const r = await s.press();
    assert.equal(r.ok, true); assert.equal(r.event, undefined); assert.equal(s.mode(), 'fala');
    await out(); assert.equal(s.mode(), 'livre'); s.frames(3); assert.equal(s.mode(), 'livre', 'a conversa não volta sozinha');
  }
  untouched(s); assert.equal(saved(s.storage), null); assert.equal(s.locks.log.length, 0); assert.equal(s.host.status().quest.status, 'available');
  s.close();
});

test('aceitar só pela resposta; a pista só quando se pergunta', async () => {
  const s = scene(R2); s.goTo('npc-pescador');
  s.ui.onIntent(FORGED('accept', 'npc-pescador')); assert.equal(s.last().reason, 'needs-conversation'); untouched(s);
  await s.press(); assert.equal((await s.answer('Eu ajudo')).effects[0].type, 'questAccepted');
  assert.equal(s.mode(), 'fala'); await s.answer('Falamos depois');
  assert.deepEqual(saved(s.storage).progress, []);
  await s.press(); assert.deepEqual(saved(s.storage).progress, [], 'abrir a conversa de novo não conta a pista');
  await s.answer('O que você viu?'); assert.equal(saved(s.storage).progress[0].stepId, 'pista');
  s.close();
});

test('intenção forjada, torta ou fora de hora é recusada sem gravar', async () => {
  const s = scene(R2); await s.start(); const before = s.storage.writes;
  const cases = [
    [FORGED('claim', 'npc-pesquisador'), 'needs-conversation'], [FORGED('accept', 'npc-pescador'), 'needs-conversation'],
    [FORGED('grant', 'npc-pescador'), 'invalid-intent'], [FORGED('collect', 7), 'invalid-intent'], [null, 'invalid-intent'],
    [FORGED('inspect', 'caixa-praia'), 'target-not-here'], [FORGED('collect', 'caixa-praia'), 'wrong-target'],
    [FORGED('inspect', 'companheiro'), 'wrong-target'], [FORGED('pause', 'outra-missao'), 'wrong-target']
  ];
  for (const [intent, reason] of cases) { s.ui.onIntent(intent); await flush(); assert.equal(s.last().reason, reason, JSON.stringify(intent)); }
  assert.equal(s.storage.writes, before); assert.equal(s.party(), false);
  s.close();
});

test('campos a mais na intenção não entram no fato', async () => {
  const s = scene(R2); await s.start(); s.through('vila-costa'); s.goTo('caixa-praia');
  s.ui.onIntent({type: 'inspect', targetId: 'caixa-praia', eventId: 'meu-id', sequence: 99, mapId: 'farol-interior', actorId: B.actorId}); await flush();
  const {event} = s.last(); assert.equal(event.sequence, 3); assert.equal(event.mapId, 'costa-piscinas'); assert.equal(event.actorId, 'jogador-a'); assert.notEqual(event.eventId, 'meu-id');
  s.close();
});

test('distância, nível, mapa, ator e mundo pela metade', async () => {
  const s = scene(R2); await s.start(); const before = s.storage.writes, box = {x: 17 * 16 + 8, y: 6 * 16 + 8};
  const ask = async () => { s.ui.onIntent(FORGED('inspect', 'caixa-praia')); await flush(); return s.last().reason; };
  const clean = {state: s.world.state, map: s.world.map};
  s.world.place('costa-piscinas', {x: box.x + 35, y: box.y}); assert.equal(await ask(), 'out-of-range');
  s.world.place('costa-piscinas', {...box, level: 1}); assert.equal(await ask(), 'wrong-level');
  s.world.place('costa-piscinas', box);
  s.world.state = () => ({...clean.state(), mapId: 'vila-mares'}); assert.equal(await ask(), 'world-not-ready');
  s.world.state = () => ({...clean.state(), actor: {...clean.state().actor, x: NaN}}); assert.equal(await ask(), 'world-not-ready');
  s.world.state = () => ({...clean.state(), actor: {...clean.state().actor, id: B.actorId}}); assert.equal(await ask(), 'wrong-actor');
  s.ui.onIntent(FORGED('pause', 'ilha-farol')); await flush(); assert.equal(s.last().reason, 'wrong-actor');
  s.world.state = clean.state;
  /* o mesmo alvo colocado por engano em outro mapa */
  s.world.place('vila-mares', {x: 200, y: 200}); s.world.map = () => ({...clean.map(), objects: [{id: 'caixa-praia', x: 200, y: 200, level: 0}]});
  assert.equal(await ask(), 'wrong-map');
  s.world.map = clean.map;
  assert.equal(s.storage.writes, before);
  s.world.place('costa-piscinas', {x: box.x + 34, y: box.y}); assert.equal(await ask(), undefined); assert.equal(s.storage.writes, before + 1);
  s.close();
});

test('quem se afasta antes de responder, ou enquanto a trava espera, não gera fato', async () => {
  const s = scene(R2); s.goTo('npc-pescador'); await s.press();
  s.world.npc('npc-pescador').x += 60;                       // o NPC anda durante a conversa
  assert.equal((await s.answer('Eu ajudo')).reason, 'out-of-range'); assert.equal(s.view().notice.text, 'Chegue mais perto.'); untouched(s);
  s.world.npc('npc-pescador').x -= 60; s.frames();
  const free = s.locks.hold('conta-teste-a'); await flush();
  await s.press(); await s.answer('Eu ajudo'); assert.equal(s.host.status().busy, true);
  s.ui.onIntent(FORGED('dialogue', 'npc-pescador')); assert.equal(s.last().reason, 'busy');
  s.world.place('vila-mares', {x: 40, y: 230}); free(); await flush();
  assert.equal(s.last().reason, 'out-of-range'); untouched(s); assert.equal(s.host.status().busy, false);
  s.close();
});

test('mergulho pede a habilidade; a outra peça dispensa; depois de uma, a outra some', async () => {
  const s = scene(R2); await s.start();
  assert.equal((await s.piece('componente-dive')).reason, 'ability-missing'); assert.equal(s.view().interaction.label, 'Mergulhar');
  s.abilities.push('dive'); assert.equal((await s.press()).effects[0].stepId, 'peca-b'); s.lines(); s.key('Escape');
  s.goTo('componente-litoral'); assert.equal(s.$('.iq-acao'), null);
  s.ui.onIntent(FORGED('collect', 'componente-litoral')); await flush(); assert.equal(s.last().reason, 'not-eligible');
  assert.equal(saved(s.storage).progress.length, 2);
  s.close();
});

test('olhar um objeto fora da hora mostra texto e não conta etapa', async () => {
  const s = scene(R2); s.through('vila-costa'); s.goTo('caixa-praia');
  const r = await s.press(); assert(r.opened); assert.equal(r.event, undefined); assert.equal(s.mode(), 'fala'); untouched(s);
  s.key('Escape'); s.goTo('componente-litoral'); assert.equal(s.$('.iq-acao'), null, 'a peça só aparece depois da pista');
  s.close();
});

test('portão: fecha com uma peça, abre com as duas, e a saída é livre até depois de largar a missão', async () => {
  const s = scene(R2); await s.start(); await s.piece('caixa-praia');
  s.through('costa-farol'); assert.equal(s.world.state().mapId, 'costa-piscinas'); assert.equal(s.view().notice.text, 'A porta do farol está emperrada.');
  await s.piece('componente-litoral'); s.through('costa-farol'); assert.equal(s.world.state().mapId, 'farol-interior');
  await s.menu('Largar', 'Largar'); assert.equal(s.last().effects[0].type, 'questAbandoned');
  s.through('farol-costa'); assert.equal(s.world.state().mapId, 'costa-piscinas'); assert.equal(s.host.canPass('costa-farol'), false);
  assert.equal(s.host.canPass('porta-que-nao-existe'), false);
  s.close();
});

test('resposta engolida pela trava de toque da UI não vale no próximo "Falar"', async () => {
  const s = scene(R2); s.goTo('npc-pescador'); await s.press(); await s.answer('Eu ajudo'); await s.answer('Falamos depois');
  s.pass(700); s.$('.iq-acao').click(); s.lines();            // mesmo alvo e mesmo tipo em menos de 600 ms
  const n = s.log.intents.length; s.root.querySelectorAll('.iq-opcao')[0].click(); assert.equal(s.log.intents.length, n); await flush();
  const r = await s.press(); assert(r.opened); assert.deepEqual(saved(s.storage).progress, []);
  s.close();
});

test('a definição precisa ser válida para o motor', () => {
  assert.throws(() => scene({...R2, definition: {id: 'x'}}), /createFieldHost/);
  assert.equal(typeof core.withAccountLock, 'function');
});

/* Uma caixa do outro lado de uma árvore: 32 px entre os pés, no mesmo nível, com a célula sólida no meio. */
const behindTree = (s) => { const {map} = s.world; s.world.map = () => { const m = map(); return m.id !== 'costa-piscinas' ? m : {...m, objects: m.objects.map((o) => o.id === 'caixa-praia' ? {...o, x: 5 * 16 + 8, y: 3 * 16 + 8} : o)}; }; };
const cellAt = (x, y) => ({x: x * 16 + 8, y: y * 16 + 8});

for (const ui of UIS) test(`${ui.name} · alvo atrás de parede a 32 px não aparece, não vale à força, e vale depois de dar a volta`, async () => {
  const s = scene(ui); await s.start(); s.key('Escape'); behindTree(s); const before = s.storage.writes;
  s.world.place('costa-piscinas', cellAt(3, 3)); s.frames(); assert.equal(s.$('.iq-acao'), null);
  s.ui.onIntent(FORGED('inspect', 'caixa-praia')); await flush(); assert.equal(s.last().reason, 'path-blocked'); assert.equal(s.view().notice.text, 'Não dá para alcançar daqui.'); assert.equal(s.storage.writes, before);
  s.goTo('caixa-praia'); assert.equal((await s.press()).effects[0].stepId, 'peca-a'); s.close();
});

test('parede também vale para conversa, e para quem fecha o caminho com o pedido esperando a trava', async () => {
  const s = scene(R2), {clearInteractionPath} = s.world, wall = (on) => { s.world.clearInteractionPath = on ? () => false : clearInteractionPath; };
  s.goTo('npc-pescador'); wall(true); s.frames(); assert.equal(s.$('.iq-acao'), null); s.ui.onIntent(FORGED('dialogue', 'npc-pescador')); assert.equal(s.last().reason, 'path-blocked'); assert.equal(s.mode(), 'livre');
  wall(false); s.frames(); await s.press(); wall(true); assert.equal((await s.answer('Eu ajudo')).reason, 'path-blocked'); wall(false); s.frames();
  const free = s.locks.hold('conta-teste-a'); await flush(); await s.press(); await s.answer('Eu ajudo'); wall(true); free(); await flush(); assert.equal(s.last().reason, 'path-blocked'); untouched(s); s.close();
});

test('mundo que não sabe dizer se há parede não libera nada', async () => {
  for (const answer of [undefined, null, 1, 'sim', {}, async () => true, () => Promise.resolve(true), () => 1, () => undefined, () => { throw new Error('física fora'); }]) {
    const s = scene(R2); s.world.clearInteractionPath = answer; s.goTo('npc-pescador'); assert.equal(s.$('.iq-acao'), null);
    s.ui.onIntent(FORGED('dialogue', 'npc-pescador')); await flush(); assert.equal(s.last().reason, 'path-unverified'); untouched(s); s.close();
  }
});

test('a física recebe os pés, o nível, o mapa e o alvo', async () => {
  const s = scene(R2), asked = [], {clearInteractionPath} = s.world; s.world.clearInteractionPath = (q) => { asked.push(q); return clearInteractionPath(q); };
  s.goTo('npc-pescador'); const {actor} = s.world.state(), npc = s.world.npc('npc-pescador');
  assert.deepEqual(asked.at(-1), {mapId: 'vila-mares', from: {x: actor.x, y: actor.y, level: 0}, to: {x: npc.x, y: npc.y, level: 0}, targetId: 'npc-pescador'}); s.close();
});

test('permissão de retorno ou habilidade dita pelo mundo não vale para pegar item', async () => {
  const s = scene(R2); await s.start(); const {state} = s.world; s.world.state = () => ({...state(), abilities: ['dive'], returnPermit: {ability: 'dive'}, actor: {...state().actor, abilities: ['dive'], returnPermit: 'dive'}});
  assert.equal((await s.piece('componente-dive')).reason, 'ability-missing'); s.abilities.push('dive'); assert.equal((await s.press()).ok, true); s.close();
  for (const abilities of [() => null, () => 'dive', () => ({includes: () => true})]) { const t = scene({...R2, abilities}); await t.start(); assert.equal((await t.piece('componente-dive')).reason, 'ability-missing'); t.close(); }
});
