/* O que aparece: abas, grupos, objetivo, etapas, região, vazio, indisponível e nada do que está trancado. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {abre, diario, linha, solto} from './cena.js';

test('abre na missão acompanhada, com objetivo, região, etapas e capítulo', async () => {
  const s = await abre();
  assert.deepEqual(s.abas(), ['História2, 2 em andamento', 'Side Quests2, 2 em andamento']);
  assert.deepEqual(s.linhas(), ['A ponte caída', 'O sino que ficou mudo']);
  assert.deepEqual(s.alvo(), ['Achar a corda no deque', 'Lago']);
  assert.equal(s.um('.jq-selo').textContent, 'Acompanhando'); assert.equal(s.um('.jq-cap').textContent, 'Capítulo 1');
  assert.deepEqual(s.passos().map((li) => li.className), ['feito', 'feito', 'agora jq-alvo', 'depois']);
  assert.deepEqual(s.passos().map((li) => li.querySelector('small')?.textContent ?? null), ['Campo', 'Floresta', 'Lago', null]);
  assert.match(s.um('.jq-linha').textContent, /2 de 4 etapas/);
});

test('principais e secundárias ao mesmo tempo, em andamento, pausadas e concluídas', async () => {
  const s = await abre(); await s.toca('Side Quests');
  assert.deepEqual(s.grupos(), ['Em andamento', 'Pausadas', 'Concluídas']);
  assert.deepEqual(s.linhas(), ['A horta com sede', 'Espinhos na trilha', 'A pedra que brilha no gelo', 'Ronda da noite', 'A boia perdida']);
  assert.deepEqual(s.alvo(), ['Recompensa esperando', 'Jardim']);
  assert.match(s.corpo(), /Ronda da noitePosto2 vezes/);
});

test('nada do que está trancado vira texto na tela, nem no leitor de tela', async () => {
  const s = await abre(), fundo = (e) => [e, ...[...e.children].flatMap(fundo)];
  const ver = () => { for (const e of fundo(s.um('.jq'))) for (const t of [e.textContent, e.getAttribute?.('aria-label') ?? e.attributes?.['aria-label'] ?? '']) assert.doesNotMatch(String(t), /NÃO PODE|Consertar a ponte|Tocar o sino|última moita|Comparar na Usina/); };
  for (const aba of ['História', 'Side Quests']) { await s.toca(aba); for (const nome of s.linhas()) { await s.toca(nome); ver(); } }
  assert(s.host.journal().main.some((q) => q.title.includes('NÃO PODE')), 'o host manda o título trancado; esconder é trabalho daqui');
  assert.equal(s.passos().length > 0, true);
});

test('missão ainda não aceita ou abandonada não entra na lista', () => {
  const s = solto(diario([linha('a', {status: 'available'}), linha('b', {status: 'locked'}), linha('c', {status: 'abandoned'}), linha('d')]));
  assert.deepEqual(s.linhas(), ['Missão d']);
});

test('com a acompanhada nas secundárias, abre direto nela', async () => {
  const s = await abre(); s.ui.close(); await s.x.escolhe('espinhos'); s.host.sync(); s.ui.open();
  assert.deepEqual(s.alvo(), ['Abrir a segunda moita', 'Pântano']); assert.equal(s.linhas()[0], 'A horta com sede');
});

test('vazio e indisponível dizem isso, sem botão', async () => {
  const s = await abre({cenario: 'vazio'});
  assert.equal(s.corpo(), 'Nenhuma missão da história aberta.'); await s.toca('Side Quests'); assert.equal(s.corpo(), 'Nenhuma side quest aberta.'); assert.deepEqual(s.botoes(), []);
  const fora = await abre({cenario: 'fora'});
  assert.equal(fora.corpo(), 'Missões indisponíveis agora.'); assert.deepEqual(fora.botoes(), []);
});

test('cada aba tem a sua luz, e sem missão fica só a janela vazia', () => {
  const tem = (s, c) => s.um('.jq').classList.contains(c), s = solto(diario([], [linha('a')]), {trainer: 'eu.png'});
  s.acha('História').click(); assert.deepEqual(['side', 'sem-lista'].map((c) => tem(s, c)), [false, true]);
  assert.equal(s.todos('.jq-cena').length, 1); assert.equal(s.todos('.jq-eu').length, 1); assert.equal(s.todos('.jq-cartao,.jq-anel,.jq-onde,.jq-bt').length, 0);
  s.acha('Side Quests').click(); assert.deepEqual(['side', 'sem-lista'].map((c) => tem(s, c)), [true, false]); assert.equal(s.todos('.jq-cartao').length, 1);
  assert.equal(tem(solto(null), 'sem-lista'), true);
});

test('a janela mostra o lugar da missão escolhida e quantas etapas já foram', async () => {
  const s = await abre(), ve = () => [s.um('.jq-onde').textContent, s.um('.jq-chao').style.backgroundImage.includes('lago') && s.um('.jq-chao').style.backgroundPosition, s.um('.jq-anel').textContent];
  assert.deepEqual(ve(), ['Lago', '-1022px 32px', '2/4Etapas']); await s.toca('O sino que ficou mudo'); assert.deepEqual(ve(), ['Montanha', false, '0/2Etapas']);
  assert.equal(s.todos('.jq-det').length, 1); assert.equal(s.todos('.aberta').length, 1);
});

test('journal torto, vazio ou que falha vira lista indisponível', () => {
  for (const j of [null, undefined, {}, {session: 's1'}, {session: 7, main: [], side: []}, () => { throw new Error('caiu'); }]) assert.equal(solto(j).corpo(), 'Missões indisponíveis agora.');
  const s = solto(() => { throw new Error('caiu'); }); assert.equal(s.erros.length, 1);
  const torto = solto(diario([null, linha('a', {steps: null, title: null, can: null}), linha(5), {session: 's1'}]));
  assert.equal(torto.linhas().length, 1); assert.deepEqual(torto.botoes(), []);
});

test('linha de outra sessão é descartada', () => {
  const s = solto(diario([linha('a'), linha('velha', {session: 's0'})], [linha('velha-2', {session: 's0'})]));
  assert.deepEqual(s.linhas(), ['Missão a']); assert.deepEqual(s.abas(), ['História1, 1 em andamento', 'Side Quests']);
});

test('conta parada mostra a lista sem oferecer nada', () => {
  const nada = {select: false, pause: false, resume: false, abandon: false};
  const s = solto(diario([linha('a', {can: nada})], [], {blocked: 'v1-changed'}));
  assert.deepEqual(s.linhas(), ['Missão a']); assert.deepEqual(s.botoes(), []);
});

test('missão de revisão antiga avisa e só deixa abandonar', () => {
  const s = solto(diario([linha('a', {outdated: true, can: {select: false, pause: false, resume: false, abandon: true}})]));
  assert.equal(s.um('.jq-nota').textContent, 'Esta missão mudou. Abandone e aceite de novo.'); assert.deepEqual(s.botoes(), ['Abandonar']);
});

test('capítulo só aparece se já abriu', () => {
  const de = (status) => solto(diario([linha('a', {chapterId: 'c'})], [], {chapters: [{id: 'c', title: 'Capítulo C', status}]})).todos('.jq-cap').length;
  assert.deepEqual(['available', 'completed', 'locked'].map(de), [1, 1, 0]);
});

test('título e etapa entram como texto, nunca como HTML', () => {
  const mau = '<img src=x onerror=alert(1)>', s = solto(diario([linha('a', {title: mau, steps: [{id: 'a', status: 'available', text: mau}]})]));
  assert.equal(s.todos('img').length, 0); assert.equal(s.linhas()[0], mau); assert.equal(s.alvo()[0], mau);
});

test('sem tabela de regiões, a lista continua inteira', () => {
  const s = solto(diario([linha('a')])); assert.deepEqual(s.alvo(), ['Fazer']); assert.equal(s.todos('.jq-onde').length, 0);
});

test('64 missões: todas na lista, com a acompanhada aberta', async () => {
  const s = await abre({cenario: 'cheio'}), j = s.host.journal();
  assert.equal(j.main.length + j.side.length, 64);
  const vistas = s.linhas().length; await s.toca('História'); assert.equal(vistas + s.linhas().length, 64);
  s.ui.close(); s.ui.open(); assert.equal(s.um('.aberta').querySelector('strong').textContent, 'Missão de teste 20');
});

test('ponto do mapa torto ou antigo não derruba o painel: a janela fica no meio do mapa', () => {
  const ve = (at) => {
    const s = solto(diario([linha('a')]), {places: {maps: {lago: {name: 'Lago', scene: 'lago.webp', at}}, quests: {a: {claim: 'lago', steps: {a: 'lago'}}}}});
    assert.equal(s.ui.isOpen(), true); assert.equal(s.um('.jq-onde').textContent, 'Lago'); assert.equal(s.todos('.jq-linha').length, 1); assert.deepEqual(s.botoes(), ['Acompanhar', 'Pausar', 'Abandonar']); assert.equal(s.erros.length, 0);
    return s.um('.jq-chao').style.backgroundPosition || '';
  };
  assert.equal(ve([200, 100]), '-50px 50px');
  for (const at of ['50% 50%', undefined, null, 7, {}, [], [1], [1, 2, 3], [NaN, 2], [1, Infinity], ['1', '2']]) assert.equal(ve(at), '');
});

test('com linhas na aba, sempre há uma missão no cartão', () => {
  const nome = (s) => s.um('.jq-nome')?.textContent ?? null, feita = {status: 'completed', completions: 1, steps: [{id: 'a', status: 'done', text: 'Fazer'}], can: {}};
  const so = solto(diario([linha('a', feita), linha('b', feita)]));
  assert.equal(nome(so), 'Missão a'); assert.deepEqual(so.todos('.jq-alvo').map((e) => e.textContent), ['Concluída']); assert.deepEqual(so.botoes(), []);
  assert.equal(nome(solto(diario([linha('a', feita), linha('b', {status: 'paused'})]))), 'Missão b');
  assert.equal(nome(solto(diario([linha('a', feita), linha('b', {status: 'paused'}), linha('c')]))), 'Missão c');
});

test('a primeira missão que chega de outra aba já aparece no cartão, sem pedido nenhum', () => {
  const nome = () => s.um('.jq-nome')?.textContent ?? null, s = solto(diario());
  assert.equal(nome(), null);
  s.journal = diario([linha('a')], [], {revision: 2}); assert.equal(s.ui.sync(), true); assert.equal(nome(), 'Missão a');
  s.journal = diario([linha('b')], [], {revision: 3}); s.ui.sync(); assert.equal(nome(), 'Missão b');
  s.journal = diario([], [], {revision: 4}); s.ui.sync(); assert.equal(nome(), null); assert.equal(s.corpo(), 'Nenhuma missão da história aberta.');
  s.journal = diario([linha('c')], [], {revision: 5}); s.ui.sync(); assert.equal(nome(), 'Missão c');
  s.journal = diario([linha('d', {session: 's2'})], [], {session: 's2', revision: 1}); assert.equal(s.ui.sync(), false); assert.equal(s.ui.isOpen(), false); assert.equal(s.todos('.jq-cartao').length, 0);
  s.ui.open(); assert.equal(nome(), 'Missão d'); assert.deepEqual(s.pedidos, []);
});
