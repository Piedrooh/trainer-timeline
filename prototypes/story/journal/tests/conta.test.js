/* Troca de conta em cada momento: o quadro some na hora, e nada da conta antiga sai nem volta. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTAS, outraAba} from '../previa/cena.js';
import {abre, respira, story} from './cena.js';

const limpo = (s) => { assert.equal(s.ui.isOpen(), false); assert.equal(s.um('.jq').hidden, true); assert.equal(s.corpo(), ''); assert.deepEqual(s.abas(), []); assert.equal(s.aviso(), ''); };

test('trocar a conta limpa e fecha na mesma chamada', async () => {
  const s = await abre(); await s.toca('Side Quests'); await s.toca('Espinhos na trilha'); await s.toca('Abandonar');
  s.entra('b'); limpo(s); assert.deepEqual(s.aberturas.at(-1), {open: false, reason: 'session'});
  s.ui.open(); assert.equal(s.corpo(), 'Nenhuma missão da história aberta.');
  s.entra('a'); limpo(s); s.ui.open(); assert.equal(s.linhas()[0], 'A ponte caída'); assert.equal(s.pedidos.length, 0);
});

test('conta trocada sem avisar ninguém: o primeiro toque limpa e não manda nada', async () => {
  for (const nome of ['Pausar', 'Abandonar']) {
    const s = await abre(); if (nome === 'Abandonar') { await s.toca('Abandonar'); s.passa(500); }
    s.conta = 'b'; s.world.playAs('jogador-b'); await s.toca(nome);
    limpo(s); assert.equal(s.pedidos.length, 0); assert.equal(s.storage.map.size, 1, 'só o save da conta A');
  }
});

test('um quadro do jogo também basta para limpar, e sair da conta também', async () => {
  const s = await abre(); s.conta = 'b'; s.world.playAs('jogador-b'); s.quadros(1); limpo(s);
  const t = await abre(); t.entra(null); limpo(t); t.ui.open(); assert.equal(t.corpo(), 'Missões indisponíveis agora.');
});

test('pedido no meio da troca: a resposta não aparece na conta nova, nem na volta', async () => {
  for (const volta of [false, true]) {
    const s = await abre(); let solta; const preso = s.locks.request('pokeranch-quests-v2:conta-teste-a', {}, () => new Promise((r) => { solta = r; }));
    s.acha('Pausar').click(); await respira(); s.entra('b'); limpo(s); if (volta) s.entra('a'); s.ui.open(); const tela = s.corpo();
    solta(); await preso; await respira(); s.acompanha();
    assert.equal(s.corpo(), tela); assert.equal(s.aviso(), ''); assert.equal(s.um('.jq').classList.contains('ocupado'), false); assert.equal(s.x.de('ponte').status, 'active', 'o host não gravou');
  }
});

test('as duas contas têm a mesma missão, e cada pedido vai para a sua', async () => {
  const s = await abre(); const antesA = s.storage.getItem('pokeranch-quests-v2:conta-teste-a');
  s.entra('b'); const b = await outraAba({story, storage: s.storage, locks: s.locks, catalog: s.catalog, conta: CONTAS.b}); await b.aceita('ponte'); s.acompanha(); s.ui.open();
  assert.match(s.um('.jq-linha').textContent, /0 de 4 etapas/); await s.toca('Pausar');
  assert.equal(b.de('ponte').status, 'paused'); assert.equal(s.storage.getItem('pokeranch-quests-v2:conta-teste-a'), antesA);
});
