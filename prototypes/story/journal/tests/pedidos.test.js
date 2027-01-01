/* O que sai: só pedidos inteiros, um por toque, da linha que está valendo. O host decide, e a tela espera por ele. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {abre, diario, linha, respira, solto} from './cena.js';

test('acompanhar, pausar e retomar mandam {type, questId, runId, session} e só mudam com a resposta do host', async () => {
  const s = await abre(); await s.toca('Side Quests'); await s.toca('Espinhos na trilha');
  for (const [nome, type, depois] of [['Acompanhar', 'select', ['Pausar', 'Abandonar']], ['Pausar', 'pause', ['Retomar', 'Abandonar']], ['Retomar', 'resume', ['Pausar', 'Abandonar']]]) {
    const {runId, session} = s.missao('espinhos'); await s.toca(nome);
    assert.deepEqual(s.pedidos.at(-1), {type, questId: 'espinhos', runId, session}); assert.equal(s.respostas.at(-1).ok, true);
    assert.deepEqual(s.botoes(), depois, nome);
  }
  assert.equal(s.pedidos.length, 3); assert.equal(s.missao('espinhos').selected, true, 'retomar sem nada escolhido volta a acompanhar: regra da STORY-C');
});

test('acompanhar outra só troca o destaque: nenhuma etapa muda', async () => {
  const s = await abre(), etapas = () => JSON.stringify(s.x.session.view().quests.map((q) => [q.id, q.status, q.steps, q.completions]));
  const antes = etapas(); await s.toca('O sino que ficou mudo'); await s.toca('Acompanhar'); s.x.session.refresh();
  assert.equal(etapas(), antes); assert.equal(s.missao('sino').selected, true); assert.equal(s.missao('ponte').selected, false); assert.equal(s.todos('.jq-estrela').length, 1); assert.match(s.um('.aberta').textContent, /^O sino.*acompanhando$/);
});

test('abandonar pede confirmação, e um toque dobrado não confirma', async () => {
  const s = await abre(); await s.toca('Abandonar');
  assert.deepEqual(s.botoes(), ['Abandonar', 'Ficar']); assert.match(s.corpo(), /As etapas feitas se perdem/); assert.equal(s.foco(), 'Ficar', 'o foco nasce no lado seguro');
  await s.toca('Abandonar'); assert.equal(s.pedidos.length, 0, 'cedo demais para ser de propósito');
  await s.toca('Ficar'); assert.deepEqual(s.botoes(), ['Pausar', 'Abandonar']); assert.equal(s.pedidos.length, 0);
  await s.toca('Abandonar'); s.passa(500); const {runId} = s.missao('ponte'); await s.toca('Abandonar');
  assert.equal(s.pedidos.length, 1); assert.equal(s.pedidos[0].type, 'abandon'); assert.equal(s.pedidos[0].runId, runId);
  assert.deepEqual(s.linhas(), ['O sino que ficou mudo']); assert.equal(s.missao('ponte').status, 'abandoned'); assert.equal(s.missao('sino').status, 'accepted');
});

test('quem só falta receber não recebe a oferta de abandonar', async () => {
  const s = await abre(); await s.toca('Side Quests'); assert.equal(s.missao('horta').can.abandon, true); assert.deepEqual(s.botoes(), ['Acompanhar', 'Pausar']);
});

test('dois toques viram um pedido, e a tela não se adianta ao host', async () => {
  const s = await abre(); let solta; const preso = s.locks.request('pokeranch-quests-v2:conta-teste-a', {}, () => new Promise((r) => { solta = r; }));
  const pausar = s.acha('Pausar'); pausar.click(); pausar.click(); s.acha('Pausar').click(); await respira();
  assert.equal(s.pedidos.length, 1); assert.deepEqual(s.botoes(), ['Pausar', 'Abandonar'], 'ainda em andamento'); assert.equal(s.um('.jq').classList.contains('ocupado'), true);
  s.acha('Abandonar').click(); assert.deepEqual(s.botoes(), ['Pausar', 'Abandonar'], 'ocupado também segura a confirmação');
  solta(); await preso; await respira(); assert.deepEqual(s.botoes(), ['Retomar', 'Abandonar']); assert.equal(s.um('.jq').classList.contains('ocupado'), false);
});

test('tentativa trocada por outra aba: a linha velha não manda nada', async () => {
  const s = await abre(), pausar = s.acha('Pausar');
  await s.x.larga('ponte'); await s.x.aceita('ponte'); s.host.sync();        // a tela ainda mostra a tentativa antiga
  pausar.click(); await respira();
  assert.equal(s.pedidos.length, 0); assert.equal(s.aviso(), 'A lista mudou. Confira e tente de novo.'); assert.match(s.um('.jq-linha').textContent, /0 de 4 etapas/);
});

test('confirmação aberta cai quando a tentativa muda', async () => {
  const s = await abre(); await s.toca('Abandonar'); s.passa(500); const sim = s.acha('Abandonar');
  await s.x.larga('ponte'); await s.x.aceita('ponte'); s.acompanha();
  assert(!s.botoes().includes('Ficar')); sim.click(); await respira(); assert.equal(s.pedidos.length, 0); assert.equal(s.missao('ponte').status, 'accepted');
});

test('host que recusa: nada muda na lista e um aviso curto aparece', async () => {
  const s = await abre(); s.storage.setItem = () => { throw new Error('cota'); };
  await s.toca('Pausar'); assert.equal(s.respostas.at(-1).ok, false); assert.deepEqual(s.botoes(), ['Pausar', 'Abandonar']); assert.equal(s.aviso(), 'Não deu para salvar. Tente de novo.');
  s.passa(5000); assert.equal(s.aviso(), '');
  for (const command of [() => { throw new Error('caiu'); }, async () => { throw new Error('caiu'); }]) { const t = solto(diario([linha('a')]), {command}); await t.toca('Pausar'); assert.equal(t.aviso(), 'Não deu para salvar. Tente de novo.'); assert.equal(t.erros.length, 1); await t.toca('Pausar'); assert.equal(t.pedidos.length, 2, 'dá para tentar de novo'); }
});

test('botão que o host não oferece mais não sai, mesmo guardado', async () => {
  const s = solto(diario([linha('a')])), b = s.acha('Pausar');
  s.journal = diario([linha('a', {can: {select: false, pause: false, resume: false, abandon: false}})], [], {revision: 2}); b.click(); await respira();
  assert.equal(s.pedidos.length, 0);
});

test('botões guardados não fazem nada depois de redesenhar, fechar ou desmontar', async () => {
  const s = await abre(), velhos = [...s.todos('.jq-bt,.jq-linha,.jq-aba')];
  await s.toca('O sino que ficou mudo'); for (const b of velhos) b.click(); await respira(); assert.equal(s.pedidos.length, 0);
  const agora = [...s.todos('.jq-bt')]; s.ui.close(); for (const b of agora) b.click(); s.ui.open(); for (const b of agora) b.click(); await respira(); assert.equal(s.pedidos.length, 0);
  const fim = [...s.todos('.jq-bt')]; s.ui.destroy(); for (const b of fim) b.click(); await respira(); assert.equal(s.pedidos.length, 0);
});

test('olhar tudo não grava nem pede nada', async () => {
  const s = await abre(), antes = JSON.stringify([...s.storage.map]);
  for (const aba of ['História', 'Side Quests', 'História']) { await s.toca(aba); for (const n of s.linhas()) await s.toca(n); }
  s.quadros(30); s.ui.close(); s.ui.open(); s.ui.destroy();
  assert.equal(JSON.stringify([...s.storage.map]), antes); assert.equal(s.pedidos.length, 0);
});

test('64 missões: cada uma acompanha e pausa a si mesma', async () => {
  const s = await abre({cenario: 'cheio'}); let n = 0;
  for (const aba of ['História', 'Side Quests']) {
    await s.toca(aba);
    for (const nome of s.linhas()) {
      s.acha(nome).click(); const pede = s.botoes()[0]; if (!['Acompanhar', 'Retomar'].includes(pede)) continue;
      await s.toca(pede); n++; assert.equal(s.respostas.at(-1).ok, true, nome); const q = s.missao(s.pedidos.at(-1).questId); assert.equal(q.title, nome);
    }
  }
  assert(n > 30, 'só ' + n); assert.equal(s.pedidos.length, n);
});

test('o que outra aba fez aparece com o painel aberto, sem perder o foco', async () => {
  const s = await abre(); s.acha('Pausar').focus(); await s.x.anda('ponte'); s.acompanha();
  assert.deepEqual(s.alvo(), ['Consertar a ponte', 'Campo']); assert.equal(s.foco(), 'Pausar');
  await s.x.anda('ponte'); s.acompanha(); assert.deepEqual(s.alvo(), ['Recompensa esperando', 'Campo']);
  await s.x.anda('ponte'); s.acompanha(); assert.deepEqual(s.grupos(), ['Em andamento', 'Concluídas']); assert.equal(s.missao('trancada').status, 'available');
  assert.doesNotMatch(s.corpo(), /NÃO PODE/);
});

/* Achado da revisão do Dot na R1: a outra aba termina as etapas com a confirmação de abandonar aberta. */
async function confirmandoAPonte() {
  const s = await abre(); await s.toca('Abandonar'); s.passa(1000);
  const sim = s.todos('.jq-bt').find((b) => b.className.includes('perigo'));
  assert.ok(sim, 'a confirmação está aberta');
  await s.x.anda('ponte', 2); assert.equal(s.x.de('ponte').rewardClaimable, true);
  return {s, sim, cru: () => JSON.stringify([...s.storage.map])};
}
test('terminar as etapas em outra aba fecha a confirmação de abandonar', async () => {
  const {s, sim, cru} = await confirmandoAPonte(), antes = cru();
  s.acompanha();
  assert.equal(s.todos('.jq-bt').some((b) => b.className.includes('perigo')), false); assert.equal(s.botoes().includes('Abandonar'), false);
  sim.click(); await respira();
  assert.equal(cru(), antes); assert.equal(s.x.de('ponte').rewardClaimable, true);
});
test('confirmar com a tela atrasada não abandona quem só falta receber', async () => {
  const {s, sim, cru} = await confirmandoAPonte(), antes = cru();
  s.host.sync();                                        // o host já sabe, o painel ainda não
  sim.click(); await respira();
  assert.equal(cru(), antes, 'nada foi gravado'); assert.equal(s.x.de('ponte').rewardClaimable, true);
  assert.equal(s.todos('.jq-bt').some((b) => b.className.includes('perigo')), false); assert.match(s.aviso(), /A lista mudou/);
});
