/* Testes da UI sem navegador (jsdom). Rodar na raiz do repositório:
     NODE_PATH=<pasta>/node_modules node --test prototypes/ilha/ui/tests/quest-ui.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountQuestUI} from '../quest-ui.js';
import {createMockHost} from '../mocks/host.js';
const {JSDOM} = createRequire(import.meta.url)('jsdom');

/* relógio de mão: nada de esperar de verdade */
function cena({calmo = false, host = false, falha = false} = {}) {
  const dom = new JSDOM('<!doctype html><button id="fora">fora</button><main id="raiz"></main>', {pretendToBeVisual: true}), w = dom.window, d = w.document;
  let agora = 0, n = 0; const fila = new Map();
  w.setTimeout = (f, ms = 0) => { fila.set(++n, [agora + ms, f]); return n; }; w.clearTimeout = t => fila.delete(t);
  const passa = ms => { const fim = agora + ms; for (;;) { const p = [...fila].filter(x => x[1][0] <= fim).sort((a, b) => a[1][0] - b[1][0])[0]; if (!p) break; fila.delete(p[0]); agora = p[1][0]; p[1][1](); } agora = fim; };
  w.matchMedia = () => ({matches: calmo});
  const ouvintes = {n: 0}, soma = d.addEventListener.bind(d); d.addEventListener = (...a) => { ouvintes.n++; return soma(...a); };
  const raiz = d.getElementById('raiz'), pedidos = []; let h = null;
  const ui = mountQuestUI(raiz, {onIntent: i => { pedidos.push(i); if (h) h.intent(i); }});
  if (host) { h = createMockHost({onView: v => ui.render(v), falhaAoReceber: falha}); ui.render(h.view()); }
  const $ = s => raiz.querySelector(s), ve = s => { const e = $(s); return !!e && !e.closest('[hidden]'); };
  const tecla = (code, extra = {}) => {                                       // como o navegador: Enter/Espaço num botão em foco também clicam
    const a = d.activeElement, e = new w.KeyboardEvent('keydown', {code, key: code, bubbles: true, cancelable: true, ...extra}); let subiu = false;
    const olha = () => { subiu = true; }; w.addEventListener('keydown', olha); a.dispatchEvent(e); w.removeEventListener('keydown', olha);
    if ((code === 'Enter' || code === 'Space') && !e.defaultPrevented && a.tagName === 'BUTTON') a.click();
    return {subiu, preso: e.defaultPrevented};
  };
  const ate = () => { for (let i = 0; i < 40 && raiz.dataset.ilhaUi === 'fala' && $('.iq-opcoes').hidden; i++) { passa(3000); if ($('.iq-opcoes').hidden) $('.iq-segue').click(); } };
  const responde = t => { ate(); const b = [...raiz.querySelectorAll('.iq-opcao')].find(x => x.textContent === t); assert(b, 'resposta ' + t); b.click(); passa(700); };
  const age = alvo => { h.perto(alvo); passa(700); $('.iq-acao').click(); };
  return {dom, w, d, raiz, ui, h, pedidos, $, ve, tecla, passa, ate, responde, age, fila, ouvintes, modo: () => raiz.dataset.ilhaUi};
}
const missao = (extra = {}) => ({id: 'ilha-farol', title: 'O farol', status: 'active', rewardClaimable: false, rewardClaimed: false, steps: [{id: 'pista', status: 'done', text: 'Ouvir'}, {id: 'peca-a', status: 'active', text: 'Achar A'}, {id: 'relato', status: 'locked', text: 'Segredo'}], ...extra});
const conversa = (extra = {}) => ({id: 'd1', name: 'Pescador', lines: ['Oi.', 'Ajuda?'], choices: [{label: 'Sim', intent: {type: 'accept', targetId: 'npc-pescador'}}, {label: 'Não'}], ...extra});

test('render não pede nada, não muda o view e, repetido, não mexe na tela', () => {
  const c = cena(), v = {quest: missao(), interaction: {type: 'inspect', targetId: 'caixa-praia'}, dialogue: conversa(), notice: {id: 'a', text: 'Oi'}}, antes = JSON.stringify(v);
  const gela = o => { Object.values(o).forEach(x => x && typeof x === 'object' && gela(x)); return Object.freeze(o); }; gela(v);
  c.ui.render(v); c.passa(5000); const html = c.raiz.innerHTML, foco = c.d.activeElement;
  for (let i = 0; i < 20; i++) c.ui.render(JSON.parse(antes));
  assert.equal(c.raiz.innerHTML, html); assert.equal(c.d.activeElement, foco); assert.equal(JSON.stringify(v), antes); assert.deepEqual(c.pedidos, []);
});

test('a intenção leva só type e targetId', () => {
  const c = cena(); c.ui.render({interaction: {type: 'collect', targetId: 'componente-dive', eventId: 'x', sequence: 9, label: 'Mergulhar'}});
  assert.equal(c.$('.iq-acao-nome').textContent, 'Mergulhar'); c.$('.iq-acao').click();
  assert.deepEqual(c.pedidos, [{type: 'collect', targetId: 'componente-dive'}]);
});

test('intenções fora do contrato não aparecem nem saem', () => {
  const c = cena();
  for (const i of [{type: 'grant', targetId: 'x'}, {type: 'claim', targetId: 'npc-pesquisador'}, {type: 'inspect', targetId: 'Caixa Praia'}, {type: 'inspect'}]) { c.ui.render({interaction: i}); assert(!c.ve('.iq-acao')); c.tecla('KeyE'); }
  c.ui.render({dialogue: conversa({choices: [{label: 'Mal', intent: {type: 'grant', targetId: 'x'}}, {label: 'Bem'}]})}); c.ate();
  assert.deepEqual([...c.raiz.querySelectorAll('.iq-opcao')].map(b => b.textContent), ['Bem']); assert.deepEqual(c.pedidos, []);
});

test('dois toques seguidos no botão viram um pedido só; depois ele volta a valer', () => {
  const c = cena(); c.ui.render({interaction: {type: 'inspect', targetId: 'caixa-praia'}});
  c.$('.iq-acao').click(); c.$('.iq-acao').click(); assert.equal(c.pedidos.length, 1);
  c.passa(700); c.$('.iq-acao').click(); assert.equal(c.pedidos.length, 2);
});

test('ignorar: "Agora não", Esc e fechar não mandam nada, e o mesmo view não reabre a conversa', () => {
  for (const sai of [c => { c.ate(); [...c.raiz.querySelectorAll('.iq-opcao')].pop().click(); }, c => c.tecla('Escape')]) {
    const c = cena(), v = {interaction: {type: 'dialogue', targetId: 'npc-pescador'}, dialogue: conversa()};
    c.ui.render(v); assert.equal(c.modo(), 'fala'); sai(c); assert.equal(c.modo(), 'livre'); assert.deepEqual(c.pedidos, []);
    c.ui.render(v); assert.equal(c.modo(), 'livre');
    c.passa(700); c.$('.iq-acao').click(); c.ui.render(v); assert.equal(c.modo(), 'fala', 'falar de novo reabre, mesmo com o id repetido');
  }
});

test('conversa só com teclado: E completa, avança, as setas escolhem e o host não recebe as teclas', () => {
  const c = cena(); c.ui.render({dialogue: conversa()});
  assert.notEqual(c.$('.iq-resto').textContent, ''); c.tecla('KeyE'); assert.equal(c.$('.iq-dita').textContent, 'Oi.');
  c.tecla('KeyE'); assert.equal(c.$('.iq-leitor[role=status]').textContent, 'Pescador: Ajuda?'); c.tecla('KeyE');
  assert(c.ve('.iq-opcoes')); assert.equal(c.d.activeElement.textContent, 'Sim');
  for (const [k, t] of [['ArrowDown', 'Não'], ['KeyS', 'Sim'], ['ArrowUp', 'Não'], ['KeyW', 'Sim']]) { const r = c.tecla(k); assert.equal(c.d.activeElement.textContent, t); assert(r.preso && !r.subiu); }
  assert(!c.tecla('ArrowLeft').subiu); c.tecla('KeyE');
  assert.deepEqual(c.pedidos, [{type: 'accept', targetId: 'npc-pescador'}]);
});

test('Enter e Espaço clicam uma vez só no que está em foco', () => {
  for (const k of ['Enter', 'Space']) {
    const c = cena(); c.ui.render({dialogue: conversa()}); c.passa(3000); c.tecla(k); assert.equal(c.$('.iq-leitor[role=status]').textContent, 'Pescador: Ajuda?');
    c.passa(3000); c.tecla('ArrowDown'); c.tecla(k); assert.equal(c.modo(), 'livre'); assert.deepEqual(c.pedidos, []);
  }
});

test('segurar a tecla não pula a conversa nem aceita a missão', () => {
  const c = cena(); c.ui.render({interaction: {type: 'dialogue', targetId: 'npc-pescador'}, dialogue: conversa()});
  for (const k of ['KeyE', 'Enter', 'Space']) for (let i = 0; i < 30; i++) { c.passa(200); c.tecla(k, {repeat: true}); }
  assert.equal(c.modo(), 'fala'); assert(c.$('.iq-opcoes').hidden); assert.deepEqual(c.pedidos, []);
});

test('teclas de atalho do navegador e campos de texto ficam em paz', () => {
  const c = cena(); c.ui.render({quest: missao(), interaction: {type: 'inspect', targetId: 'caixa-praia'}});
  c.tecla('KeyE', {ctrlKey: true}); c.tecla('KeyQ', {metaKey: true});
  const t = c.d.createElement('input'); c.d.body.appendChild(t); t.focus(); c.tecla('KeyE'); c.tecla('KeyQ');
  assert.deepEqual(c.pedidos, []); assert.equal(c.modo(), 'livre');
  const fora = c.d.getElementById('fora'); let cliques = 0; fora.onclick = () => cliques++; fora.focus(); c.tecla('Enter'); assert.equal(cliques, 1); assert.deepEqual(c.pedidos, []);
});

test('o foco entra na conversa e volta para onde estava', () => {
  const c = cena(), f = c.d.getElementById('fora'); f.focus(); c.ui.render({dialogue: conversa()});
  assert(c.raiz.contains(c.d.activeElement)); c.tecla('Escape'); assert.equal(c.d.activeElement, f);
});

test('objetivos: escondidos antes de aceitar, legíveis depois, sem entregar o que vem', () => {
  const c = cena(); c.ui.render({quest: missao({status: 'available'})}); assert(!c.ve('.iq-missao')); c.tecla('KeyQ'); assert.equal(c.modo(), 'livre');
  c.ui.render({quest: missao()}); assert.equal(c.$('.iq-chip').getAttribute('aria-label'), 'Objetivos: Achar A');
  c.tecla('KeyQ'); assert(c.ve('.iq-diario')); assert.equal(c.$('.iq-chip').getAttribute('aria-expanded'), 'true');
  assert.deepEqual([...c.raiz.querySelectorAll('.iq-passos li')].map(l => [l.className, l.textContent]), [['feito', 'Ouvir (feito)'], ['agora', 'Achar A'], ['depois', '']]);
  assert(!c.raiz.innerHTML.includes('Segredo')); c.tecla('Escape'); assert(!c.ve('.iq-diario')); assert.deepEqual(c.pedidos, []);
});

test('o aviso de objetivo recolhe sozinho e só reaparece quando muda', () => {
  const c = cena(); c.ui.render({quest: missao()}); const chip = c.$('.iq-chip'); assert(chip.classList.contains('cheia')); c.passa(5100); assert(!chip.classList.contains('cheia'));
  c.ui.render({quest: missao()}); assert(!chip.classList.contains('cheia')); c.ui.render({quest: missao({steps: [{id: 'x', status: 'active', text: 'Outro'}]})}); assert(chip.classList.contains('cheia'));
});

test('pausar, retomar e largar; largar pede certeza', () => {
  const c = cena(); c.ui.render({quest: missao()}); c.$('.iq-chip').click(); const b = t => [...c.raiz.querySelectorAll('.iq-pe button')].find(x => x.textContent === t);
  b('Largar').click(); assert.deepEqual(c.pedidos, []); b('Ficar').click(); assert.deepEqual(c.pedidos, []);
  b('Pausar').click(); c.ui.render({quest: missao({status: 'paused'})}); assert(c.$('.iq-missao').classList.contains('pausada')); b('Retomar').click(); b('Largar').click(); b('Largar').click();
  assert.deepEqual(c.pedidos.map(p => p.type + ' ' + p.targetId), ['pause ilha-farol', 'resume ilha-farol', 'abandon ilha-farol']);
});

test('recompensa: só na virada confirmada pelo host, uma vez, e não ao reabrir já recebida', () => {
  const premio = {name: 'Luminária', kind: 'Decoração'}, c = cena(), q = x => ({quest: missao({status: x ? 'completed' : 'rewardPending', rewardClaimable: !x, rewardClaimed: x, reward: premio})});
  c.ui.render(q(false)); assert(!c.ve('.iq-ganho')); c.ui.render(q(true)); assert(c.ve('.iq-ganho')); assert.equal(c.$('.iq-ganho strong').textContent, 'Luminária');
  c.tecla('KeyE'); assert(!c.ve('.iq-ganho')); c.ui.render(q(true)); assert(!c.ve('.iq-ganho')); assert.deepEqual(c.pedidos, []);
  const r = cena(); r.ui.render(q(true)); assert(!r.ve('.iq-ganho'));
});

test('recompensa e conversa no mesmo view: primeiro uma, depois a outra', () => {
  const c = cena(), q = x => missao({status: 'completed', rewardClaimed: x, reward: {name: 'L'}});
  c.ui.render({quest: q(false)}); c.ui.render({quest: q(true), dialogue: conversa()}); assert.equal(c.modo(), 'ganho'); c.$('.iq-carta').click(); assert.equal(c.modo(), 'fala');
});

test('texto do host nunca vira HTML', () => {
  const c = cena({calmo: true}), x = '<img src=x onerror=1>'; c.ui.render({quest: missao({title: x, steps: [{id: 'a', status: 'active', text: x}]}), interaction: {type: 'inspect', targetId: 'a', label: x}, dialogue: conversa({name: x, lines: [x], choices: [{label: x}]}), notice: {id: 1, text: x}});
  assert.equal(c.raiz.querySelectorAll('img').length, 0); assert.equal(c.$('.iq-dita').textContent, x);
});

test('view vazio, nulo ou torto não quebra', () => {
  const c = cena(); for (const v of [undefined, null, {}, {quest: {}}, {quest: {id: 'a', status: 'active'}}, {dialogue: {id: 'x'}}, {dialogue: {id: 'y', lines: [null, 3]}}, {interaction: 'oi'}, {notice: {}}]) { c.ui.render(v); c.passa(100); }
  assert.deepEqual(c.pedidos, []);
});

test('movimento reduzido: a fala aparece inteira', () => { const c = cena({calmo: true}); c.ui.render({dialogue: conversa()}); assert.equal(c.$('.iq-dita').textContent, 'Oi.'); });

test('destroy tira tudo: elementos, relógios e ouvintes; montar de novo funciona', () => {
  const c = cena(); c.ui.render({quest: missao(), interaction: {type: 'inspect', targetId: 'caixa-praia'}, dialogue: conversa(), notice: {id: 'a', text: 'Oi'}});
  assert.throws(() => mountQuestUI(c.raiz, {onIntent() {}}), /já existe/);
  c.ui.destroy(); c.ui.destroy(); assert.equal(c.raiz.innerHTML, ''); assert.equal(c.modo(), undefined); assert.equal(c.fila.size, 0);
  const r = c.tecla('KeyE'); assert(r.subiu && !r.preso); c.ui.render({dialogue: conversa()}); assert.equal(c.raiz.innerHTML, ''); assert.deepEqual(c.pedidos, []);
  for (let i = 0; i < 10; i++) { const u = mountQuestUI(c.raiz, {onIntent: p => c.pedidos.push(p)}); u.render({interaction: {type: 'inspect', targetId: 'caixa-praia'}}); if (i < 9) u.destroy(); }
  c.tecla('KeyE'); assert.equal(c.pedidos.length, 1, 'só a última montagem ouve');
});

test('a UI não toca em armazenamento, rede ou estado global', async () => {
  const fs = await import('node:fs'), f = fs.readFileSync(new URL('../quest-ui.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const p of ['localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'XMLHttpRequest', 'firebase', 'import ', 'window.', 'eval(']) assert(!f.includes(p), p);
});

test('a missão inteira com o host de mentira, com as peças nas duas ordens', () => {
  for (const ordem of [['caixa-praia', 'componente-litoral'], ['componente-litoral', 'caixa-praia']]) {
    const c = cena({host: true}); c.age('npc-pescador'); c.responde('Agora não'); assert.equal(c.h.view().quest.status, 'available');
    c.age('npc-pescador'); c.responde('Eu ajudo'); c.responde('O que você viu?'); c.ate();
    for (const a of ordem) { c.age(a); c.ate(); } c.age('mecanismo-farol'); c.ate(); c.age('npc-pesquisador'); c.responde('Receber');
    assert(c.ve('.iq-ganho')); c.$('.iq-carta').click(); assert(!c.ve('.iq-missao'));
    assert.deepEqual(c.pedidos.map(p => p.type), ['dialogue', 'dialogue', 'accept', 'dialogue', ...ordem.map(a => a === 'caixa-praia' ? 'inspect' : 'collect'), 'interact', 'dialogue', 'claim']);
  }
});

test('falha ao guardar: aviso, nenhuma festa, e dá para tentar de novo', () => {
  const c = cena({host: true, falha: true}); c.age('npc-pescador'); c.responde('Eu ajudo'); c.responde('O que você viu?'); c.ate();
  for (const a of ['caixa-praia', 'componente-litoral', 'mecanismo-farol']) { c.age(a); c.ate(); } c.age('npc-pesquisador'); c.responde('Receber');
  assert(!c.ve('.iq-ganho')); assert.match(c.$('.iq-aviso').textContent, /Não deu para guardar/); assert.equal(c.$('.iq-chip').getAttribute('aria-label'), 'Objetivos: Recompensa esperando');
  c.age('npc-pesquisador'); c.responde('Receber'); assert(c.ve('.iq-ganho'));
});
