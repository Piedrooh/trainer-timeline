/* Teclado, foco, abrir e fechar, e a convivência com a D03 e com o andar. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mountJournalUI} from '../index.js';
import {abre, diario, linha, respira, solto} from './cena.js';

test('setas percorrem a lista, os lados trocam a aba, Enter age e Esc fecha', async () => {
  const s = await abre(); assert.match(s.foco(), /^A ponte caída/);
  s.key('ArrowDown'); assert.match(s.foco(), /^O sino/); assert.equal(s.alvo()[1], 'Montanha'); s.key('KeyS'); assert.match(s.foco(), /^O sino/, 'para no fim'); s.key('KeyW'); assert.match(s.foco(), /^A ponte/);
  s.key('ArrowRight'); assert.match(s.foco(), /^Side Quests/); s.key('ArrowDown'); assert.match(s.foco(), /^A horta/); s.key('ArrowDown'); assert.match(s.foco(), /^Espinhos/);
  s.acha('Acompanhar').focus(); s.key('Enter'); await respira(); assert.equal(s.missao('espinhos').selected, true); assert.match(s.foco(), /^Espinhos/, 'o botão sumiu: o foco fica na missão');
  s.key('Escape'); assert.equal(s.ui.isOpen(), false);
});

test('Esc na confirmação volta um passo; segurar Enter não repete o pedido nem confirma', async () => {
  const s = await abre(); s.acha('Abandonar').focus(); s.key('Enter'); assert.equal(s.foco(), 'Ficar'); s.key('Escape'); assert.deepEqual(s.botoes(), ['Pausar', 'Abandonar']); assert.equal(s.foco(), 'Abandonar'); assert.equal(s.ui.isOpen(), true);
  s.key('Enter'); s.acha('Abandonar').focus(); s.passa(900); s.key('Enter', 'keydown', {repeat: true}); await respira(); assert.equal(s.pedidos.length, 0);
});

test('Tab dá a volta dentro do painel', async () => {
  const s = await abre(), fim = () => [...s.um('.jq-painel').querySelectorAll('button')].at(-1); fim().focus(); assert.equal(s.key('Tab').defaultPrevented, true); assert.match(s.foco(), /^História/);
  assert.equal(s.key('Tab', 'keydown', {shiftKey: true}).defaultPrevented, true); assert(s.doc.activeElement === fim());
});

test('aberto, nenhuma tecla chega à D03 nem ao andar; fechado, tudo volta', async () => {
  const s = await abre(), modo = () => s.root.dataset.ilhaUi, parado = JSON.stringify(s.world.state().actor);
  for (const k of ['KeyQ', 'KeyE', 'KeyD', 'ArrowRight', 'KeyA']) { s.key(k); s.quadros(5); assert.equal(modo(), 'livre', k); }
  assert.equal(JSON.stringify(s.world.state().actor), parado);
  s.ui.close(); s.key('KeyD', 'keyup'); s.key('ArrowRight', 'keyup'); s.key('KeyQ'); assert.equal(modo(), 'diario', 'o caderno da D03 abre de novo'); s.key('KeyQ');
  s.key('KeyD'); s.quadros(5); assert.notEqual(JSON.stringify(s.world.state().actor), parado);
});

test('atalho do navegador e tecla de fora do jogo passam direto', async () => {
  const s = await abre(); assert.equal(s.key('KeyA', 'keydown', {ctrlKey: true}).defaultPrevented, false);
  const fora = s.doc.createElement('button'); s.doc.body.appendChild(fora); fora.focus(); assert.equal(s.key('ArrowDown').defaultPrevented, false);
});

test('a D03 continua sendo o único cartão do objetivo fora do painel', async () => {
  const s = await abre(), d03 = s.um('.iq'), antes = s.todos('.iq').length; assert.equal(antes, 1);
  await s.toca('O sino que ficou mudo'); await s.toca('Acompanhar'); assert.match(d03.textContent, /Procurar o badalo/, 'a D03 segue a escolha feita aqui');
  s.ui.close(); assert(s.um('.iq') === d03); assert.equal(s.um('.jq').hidden, true, 'fechado, o painel não deixa nada na tela'); assert.equal(s.todos('.jq-alvo').length, 0);
});

test('abrir e fechar avisam uma vez, e o foco volta para quem abriu', async () => {
  const s = await abre(); s.ui.close(); const b = s.doc.createElement('button'); s.doc.body.appendChild(b); b.focus(); s.aberturas.length = 0;
  s.ui.open(); s.ui.open(); s.um('.jq-veu').click(); s.ui.close(); assert.deepEqual(s.aberturas, [{open: true, reason: 'player'}, {open: false, reason: 'player'}]); assert(s.doc.activeElement === b);
  s.ui.toggle(); await s.toca('×'); assert.equal(s.ui.isOpen(), false);
});

test('no celular, tocar na missão aberta fecha só ela', async () => {
  const s = await abre({largo: false}); await s.toca('A ponte caída'); assert.equal(s.todos('.aberta').length, 0); assert.deepEqual(s.botoes(), []); await s.toca('O sino que ficou mudo'); assert.equal(s.todos('.aberta').length, 1);
  const pc = await abre(); await pc.toca('A ponte caída'); assert.equal(pc.todos('.aberta').length, 1, 'no computador o lado direito nunca fica vazio');
});

test('monta uma vez por elemento, desmonta limpo e monta de novo', () => {
  const s = solto(diario([linha('a')])), de = {journal: () => s.journal, command() {}}; assert.throws(() => mountJournalUI(s.root, de), /já existe/); for (const ruim of [[null, de], [s.doc.createElement('div'), {}]]) assert.throws(() => mountJournalUI(...ruim), TypeError);
  s.ui.destroy(); s.ui.destroy(); s.ui.open(); s.ui.sync(); assert.equal(s.todos('.jq').length, 0); assert.equal(s.root.dataset.storyJournal, undefined); assert.equal(s.key('ArrowDown').defaultPrevented, false);
  const outro = mountJournalUI(s.root, de); outro.open(); assert.deepEqual(s.linhas(), ['Missão a']);
});

test('erro em quem ouve o abrir e fechar não trava o painel', () => {
  const s = solto(diario([linha('a')]), {onOpenChange: () => { throw new Error('ouvinte'); }}); assert.equal(s.ui.isOpen(), true); s.ui.close(); assert.equal(s.ui.isOpen(), false); assert.equal(s.erros.length, 2);
});
