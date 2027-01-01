/* Testes da UI sem navegador (jsdom). Rodar na raiz do repositório:
     NODE_PATH=<pasta>/node_modules node --test prototypes/ilha/ui/tests/quest-ui.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountQuestUI} from '../quest-ui.js';
import {createMockHost} from '../mocks/host.js';
const {JSDOM} = createRequire(import.meta.url)('jsdom');

/* relógio de mão: nada de esperar de verdade */
function cena({calmo = false, host = false, falha = false, modal = null} = {}) {
  const dom = new JSDOM('<!doctype html><button id="fora">fora</button><main id="raiz"></main>', {pretendToBeVisual: true}), w = dom.window, d = w.document;
  let agora = 0, n = 0; const fila = new Map();
  w.setTimeout = (f, ms = 0) => { fila.set(++n, [agora + ms, f]); return n; }; w.clearTimeout = t => fila.delete(t);
  const passa = ms => { const fim = agora + ms; for (;;) { const p = [...fila].filter(x => x[1][0] <= fim).sort((a, b) => a[1][0] - b[1][0])[0]; if (!p) break; fila.delete(p[0]); agora = p[1][0]; p[1][1](); } agora = fim; };
  w.matchMedia = () => ({matches: calmo});
  const ouvintes = {n: 0}, soma = d.addEventListener.bind(d); d.addEventListener = (...a) => { ouvintes.n++; return soma(...a); };
  const raiz = d.getElementById('raiz'), pedidos = [], modais = []; let h = null;
  const ui = mountQuestUI(raiz, {onIntent: i => { pedidos.push(i); if (h) h.intent(i); }, onModalChange: m => { modais.push(m); if (modal) modal(m); }});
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
  return {dom, w, d, raiz, ui, h, pedidos, modais, $, ve, tecla, passa, ate, responde, age, fila, ouvintes, modo: () => raiz.dataset.ilhaUi};
}
const missao = (extra = {}) => ({id: 'ilha-farol', title: 'O farol', status: 'active', rewardClaimable: false, rewardClaimed: false, steps: [{id: 'pista', status: 'done', text: 'Ouvir'}, {id: 'peca-a', status: 'active', text: 'Achar A'}, {id: 'relato', status: 'locked', text: 'Segredo'}], ...extra});
const conversa = (extra = {}) => ({id: 'd1', name: 'Pescador', lines: ['Oi.', 'Ajuda?'], choices: [{label: 'Sim', intent: {type: 'accept', targetId: 'npc-pescador'}}, {label: 'Não'}], ...extra});
/* o jogador aperta "Receber" numa conversa */
const recebe = (c, quest, extra = {}) => { c.ui.render({...extra, quest, dialogue: {id: 'premio', lines: ['Toma.'], choices: [{label: 'Receber', intent: {type: 'claim', targetId: 'npc-pesquisador'}}]}}); c.ate(); c.$('.iq-opcao').click(); };
/* o host confirma: foi esta ação, gravada agora, que concedeu a recompensa */
const concede = (id, session = 's') => ({session, rewardNotice: {id, session}});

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
  c.ui.render(q(false)); assert(!c.ve('.iq-ganho')); recebe(c, q(false).quest); c.ui.render({...q(true), ...concede('p1')}); assert(c.ve('.iq-ganho')); assert.equal(c.$('.iq-ganho strong').textContent, 'Luminária');
  c.tecla('KeyE'); assert(!c.ve('.iq-ganho')); c.ui.render(q(true)); assert(!c.ve('.iq-ganho')); assert.deepEqual(c.pedidos.map(p => p.type), ['claim']);
  const r = cena(); r.ui.render(q(true)); assert(!r.ve('.iq-ganho'));
});

test('recompensa e conversa no mesmo view: primeiro uma, depois a outra', () => {
  const c = cena(), q = x => missao({status: x ? 'completed' : 'rewardPending', rewardClaimable: !x, rewardClaimed: x, reward: {name: 'L'}});
  recebe(c, q(false)); c.ui.render({...concede('p1'), quest: q(true), dialogue: conversa()}); assert.equal(c.modo(), 'ganho'); c.$('.iq-carta').click(); assert.equal(c.modo(), 'fala');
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

/* ---------- R1: revisão do Dot ---------- */
const paga = x => missao({status: x ? 'completed' : 'rewardPending', rewardClaimable: !x, rewardClaimed: x, reward: {name: 'Luminária'}});

test('R1.1 trocar de conta não festeja a recompensa do outro, com ou sem session', () => {
  for (const [a, b] of [[{}, {}], [{session: 'conta-a:run-1'}, {session: 'conta-b:run-9'}]]) {
    const c = cena(); c.ui.render({...a, quest: paga(false)}); c.ui.render({...b, quest: paga(true)}); assert.notEqual(c.modo(), 'ganho');
  }
  /* A pediu, a gravação falhou e a conta mudou: o pedido de A não vale para B */
  const c = cena(); recebe(c, paga(false), {session: 'conta-a:run-1'}); c.ui.render({session: 'conta-a:run-1', quest: paga(false)});
  c.ui.render({session: 'conta-b:run-9', quest: paga(true)}); assert.equal(c.modo(), 'livre');
  c.ui.render({session: 'conta-a:run-1', quest: paga(true)}); assert.equal(c.modo(), 'livre', 'voltar para A já pago também não');
});

test('R1.1 reabrir um save já pago não festeja, nem depois de um view vazio; remontar zera tudo', () => {
  const c = cena(); c.ui.render({}); c.ui.render({session: 's', quest: paga(true)}); c.ui.render(null); c.ui.render({session: 's', quest: paga(true)}); assert.equal(c.modo(), 'livre');
  const r = cena(); recebe(r, paga(false)); r.ui.destroy(); const b = mountQuestUI(r.raiz, {onIntent() {}}); b.render({quest: paga(true)}); assert.equal(r.modo(), 'livre');
});

test('R1.1 a festa certa continua: pedida e confirmada na mesma sessão, mesmo com renders no meio', () => {
  const c = cena(), s = {session: 'conta-a:run-1'}; recebe(c, paga(false), s); c.ui.render({...s, quest: paga(false)}); c.ui.render(null); c.ui.render({...concede('p1', s.session), quest: paga(true)}); assert.equal(c.modo(), 'ganho');
});

test('R1.1 trocar a sessão fecha o que era da anterior', () => {
  const c = cena(); c.ui.render({session: 'a', quest: missao(), dialogue: conversa()}); c.ui.render({session: 'b', quest: missao()}); assert.equal(c.modo(), 'livre');
  assert.deepEqual(c.modais.at(-1), {mode: 'livre', previousMode: 'fala', dialogueId: 'd1', reason: 'session'});
  c.tecla('KeyQ'); assert.equal(c.modo(), 'diario'); c.ui.render({session: 'c', quest: missao()}); assert.equal(c.modo(), 'livre'); assert.deepEqual(c.pedidos, []);
  /* o mesmo id em outra sessão é outra conversa */
  c.ui.render({session: 'c', dialogue: conversa()}); c.tecla('Escape'); c.ui.render({session: 'd', dialogue: conversa()}); assert.equal(c.modo(), 'fala');
});

test('R1.2 o toque engolido pela trava não reabre a fala dispensada', () => {
  const v = {interaction: {type: 'dialogue', targetId: 'npc-pescador'}};
  for (const aperta of [c => c.$('.iq-acao').click(), c => c.tecla('KeyE')]) {
    const c = cena(); c.ui.render(v); aperta(c); assert.equal(c.pedidos.length, 1); c.ui.render({...v, dialogue: conversa()}); c.tecla('Escape');
    c.passa(100); aperta(c); assert.equal(c.pedidos.length, 1, 'engolido'); c.ui.render({...v, dialogue: conversa()}); assert.equal(c.modo(), 'livre');
    c.passa(700); aperta(c); assert.equal(c.pedidos.length, 2); c.ui.render({...v, dialogue: conversa()}); assert.equal(c.modo(), 'fala', 'o toque que saiu vale');
  }
});

test('R1.2 responder não traz a mesma fala de volta se o host ainda não a limpou', () => {
  const c = cena(), v = {dialogue: conversa()}; c.ui.render(v); c.ate(); c.$('.iq-opcao').click(); assert.equal(c.pedidos.length, 1); c.ui.render(v); assert.equal(c.modo(), 'livre');
});

test('R1.3 botões guardados de uma UI destruída não mexem na nova', () => {
  const c = cena(); c.ui.render({quest: missao(), dialogue: conversa()}); c.ate(); const velhos = [...c.raiz.querySelectorAll('.iq-opcao')];
  c.tecla('Escape'); c.tecla('KeyQ'); velhos.push(...c.raiz.querySelectorAll('.iq-pe button')); [...c.raiz.querySelectorAll('.iq-pe button')].find(b => b.textContent === 'Largar').click(); velhos.push(...c.raiz.querySelectorAll('button'));
  const fns = velhos.flatMap(b => [b.onclick, b.onfocus].filter(Boolean)); assert(fns.length >= 6);
  c.ui.destroy(); const pedidos = [], modais = [], n = mountQuestUI(c.raiz, {onIntent: i => pedidos.push(i), onModalChange: m => modais.push(m)}); n.render({quest: missao(), dialogue: conversa({id: 'novo'})});
  const antes = [c.raiz.innerHTML, c.modo(), c.d.activeElement, modais.length, c.modais.length];
  for (const b of velhos) { b.click(); b.dispatchEvent(new c.w.Event('focus')); } for (const f of fns) f({}); c.ui.render({dialogue: conversa({id: 'x'})}); c.ui.destroy();
  assert.deepEqual([c.raiz.innerHTML, c.modo(), c.d.activeElement, modais.length, c.modais.length], antes); assert.deepEqual([pedidos, c.pedidos], [[], []]);
  c.d.body.focus(); n.destroy(); for (const b of velhos) b.click(); for (const f of fns) f({}); assert.equal(c.modo(), undefined, 'sem UI, o elemento continua limpo');
});

test('R1.3 resposta de uma conversa que já saiu não responde a conversa nova', () => {
  const c = cena(); c.ui.render({dialogue: conversa()}); c.ate(); const b = c.$('.iq-opcao'), f = b.onclick;
  c.ui.render({dialogue: conversa({id: 'd2', lines: ['Outra.'], choices: [{label: 'Receber', intent: {type: 'claim', targetId: 'npc-pesquisador'}}]})}); c.passa(3000); b.click(); f({}); assert.equal(c.modo(), 'fala'); assert.deepEqual(c.pedidos, []);
});

test('R1.4 onModalChange conta cada abertura e cada fechamento, com o motivo, uma vez', () => {
  const abre = {mode: 'fala', previousMode: 'livre', dialogueId: 'd1', reason: 'host'}, fecha = reason => ({mode: 'livre', previousMode: 'fala', dialogueId: 'd1', reason});
  const casos = [['last-line', {choices: []}, c => { c.ate(); }], ['escape', {}, c => c.tecla('Escape')], ['answer', {}, c => { c.ate(); c.$('.iq-opcao').click(); }], ['dismiss', {}, c => { c.ate(); [...c.raiz.querySelectorAll('.iq-opcao')].pop().click(); }], ['host', {}, c => c.ui.render({})], ['destroy', {}, c => c.ui.destroy()]];
  for (const [motivo, extra, sai] of casos) {
    const c = cena(), v = {quest: missao(), dialogue: conversa(extra)}; for (let i = 0; i < 5; i++) c.ui.render(v); assert.deepEqual(c.modais, [abre], motivo);
    sai(c); assert.deepEqual(c.modais, [abre, fecha(motivo)], motivo); if (motivo !== 'host') for (let i = 0; i < 5; i++) c.ui.render(v); assert.equal(c.modais.length, 2, motivo);
    assert.deepEqual(c.pedidos.map(p => p.type), motivo === 'answer' ? ['accept'] : [], 'fechar não cria fato: ' + motivo);
  }
});

test('R1.4 trocar de fala fecha uma e abre a outra; caderno e recompensa também avisam', () => {
  const c = cena(); c.ui.render({quest: missao(), dialogue: conversa()}); c.modais.length = 0; c.ui.render({quest: missao(), dialogue: conversa({id: 'd2'})});
  assert.deepEqual(c.modais, [{mode: 'livre', previousMode: 'fala', dialogueId: 'd1', reason: 'replace'}, {mode: 'fala', previousMode: 'livre', dialogueId: 'd2', reason: 'host'}]);
  c.tecla('Escape'); c.modais.length = 0; c.tecla('KeyQ'); c.tecla('Escape'); c.$('.iq-chip').click(); c.ui.render({quest: missao({status: 'completed'})});
  assert.deepEqual(c.modais, [{mode: 'diario', previousMode: 'livre', reason: 'player'}, {mode: 'livre', previousMode: 'diario', reason: 'escape'}, {mode: 'diario', previousMode: 'livre', reason: 'player'}, {mode: 'livre', previousMode: 'diario', reason: 'host'}]);
  const r = cena(); recebe(r, paga(false)); r.modais.length = 0; r.ui.render({...concede('p1'), quest: paga(true), dialogue: conversa({id: 'd9'})}); r.$('.iq-carta').click();
  assert.deepEqual(r.modais, [{mode: 'ganho', previousMode: 'livre', reason: 'reward'}, {mode: 'fala', previousMode: 'ganho', dialogueId: 'd9', reason: 'host'}]);
});

test('R1.4 recompensa por cima de uma fala: se a fala saiu, avisa; se ficou, ela volta depois', () => {
  for (const fica of [false, true]) {
    const c = cena(); recebe(c, paga(false), {session: 's'}); c.ui.render({session: 's', quest: paga(false), dialogue: conversa()}); c.modais.length = 0; c.ui.render({...concede('p1'), quest: paga(true), dialogue: fica ? conversa() : null}); c.$('.iq-carta').click();
    assert.deepEqual(c.modais, fica ? [{mode: 'ganho', previousMode: 'fala', reason: 'reward'}, {mode: 'fala', previousMode: 'ganho', dialogueId: 'd1', reason: 'host'}]
      : [{mode: 'livre', previousMode: 'fala', dialogueId: 'd1', reason: 'host'}, {mode: 'ganho', previousMode: 'livre', reason: 'reward'}, {mode: 'livre', previousMode: 'ganho', reason: 'player'}]);
  }
});

test('R1.4 na resposta, o fechamento chega antes da intenção; render, destroy e erro dentro do callback não quebram', () => {
  const ordem = [], c = cena({modal: m => { ordem.push(m.mode); if (m.mode === 'livre') c.ui.render({quest: missao()}); }}), empurra = c.pedidos.push.bind(c.pedidos); c.pedidos.push = i => { ordem.push(i.type); return empurra(i); };
  c.ui.render({quest: missao(), dialogue: conversa()}); c.ate(); c.$('.iq-opcao').click(); assert.deepEqual(ordem, ['fala', 'livre', 'accept']); assert.equal(c.modo(), 'livre');
  const x = cena({modal: () => x.ui.destroy()}); x.ui.render({quest: missao(), dialogue: conversa()}); assert.equal(x.raiz.innerHTML, ''); assert.equal(x.modo(), undefined); assert.equal(x.fila.size, 0); assert.deepEqual(x.modais.map(m => m.reason), ['host', 'destroy']);
  const e = cena({modal: () => { throw Error('do host'); }}), vistos = []; e.w.reportError = z => vistos.push(z.message); e.ui.render({dialogue: conversa()}); e.ate(); e.$('.iq-opcao').click(); assert.equal(e.pedidos.length, 1); assert.deepEqual(vistos, ['do host', 'do host']);
  const s = cena(); s.ui.destroy(); const m = mountQuestUI(s.raiz, {onIntent() {}}); m.render({dialogue: conversa()}); s.tecla('Escape'); assert.equal(s.modo(), 'livre', 'o callback é opcional'); m.destroy();
  assert.throws(() => mountQuestUI(s.raiz, {onIntent() {}, onModalChange: 3}), /onModalChange/);
});

test('R1.5 as nove intenções continuam saindo com type e targetId, e só isso', () => {
  const nove = ['accept', 'dialogue', 'inspect', 'collect', 'interact', 'pause', 'resume', 'abandon', 'claim'];
  for (const type of nove) { const c = cena(); c.ui.render({dialogue: conversa({lines: ['?'], choices: [{label: 'ok', intent: {type, targetId: 'alvo-1', payload: 1}}]})}); c.ate(); c.$('.iq-opcao').click(); assert.deepEqual(c.pedidos, [{type, targetId: 'alvo-1'}]); }
});

test('R1.4 o host de mentira limpa só a conversa que fechou', () => {
  const h = createMockHost({onView() {}}); h.perto('npc-pescador'); h.intent({type: 'dialogue', targetId: 'npc-pescador'}); const id = h.view().dialogue.id;
  h.fechou('outra'); assert.equal(h.view().dialogue.id, id); h.fechou(id); assert.equal(h.view().dialogue, null); assert.equal(h.view().quest.status, 'available');
});

/* ---------- R2: a festa só vem do aviso do host ---------- */
/* duas abas da mesma conta sobre o mesmo save, como no D01: só quem gravou recebe o efeito; a outra recebe already-committed */
function abas(quantas) {
  const save = {pago: false}, lista = [];
  for (let n = 0; n < quantas; n++) {
    const a = {falhar: false, grants: 0}, s = 'conta-a:run-1'; let c, ve = {session: s, quest: paga(save.pago)};
    a.c = c = cena({modal: () => {}}); a.sincroniza = () => c.ui.render(ve = {session: s, quest: paga(save.pago)});
    const empurra = c.pedidos.push.bind(c.pedidos);
    c.pedidos.push = i => { const r = empurra(i); if (i.type !== 'claim') return r; if (a.falhar) { c.ui.render({session: s, quest: paga(false), notice: {id: 'f' + r, text: 'Não deu para guardar.'}}); return r; }
      const meu = !save.pago; save.pago = true; a.grants += +meu; c.ui.render({session: s, quest: paga(true), ...(meu ? {rewardNotice: {id: 'aba-' + n + '-ev-' + r, session: s}} : {})}); return r; };
    a.recebe = () => { c.passa(700); recebe(c, paga(false), {session: s}); }; c.ui.render(ve); lista.push(a);
  }
  return lista;
}

test('R2.1 duas abas apertam Receber: só a que gravou festeja', () => {
  const [a, b] = abas(2); a.recebe(); b.recebe(); assert.deepEqual([a.grants, b.grants], [1, 0]); assert.deepEqual([a.c.modo(), b.c.modo()], ['ganho', 'livre']); assert.equal(b.c.pedidos.length, 1);
  b.sincroniza(); assert.equal(b.c.modo(), 'livre');
});

test('R2.1 a minha gravação falhou e outra aba pagou: sincronizar não festeja', () => {
  const [a, b] = abas(2); a.falhar = true; a.recebe(); assert.equal(a.c.modo(), 'livre'); b.recebe(); assert.equal(b.c.modo(), 'ganho'); a.sincroniza(); assert.equal(a.c.modo(), 'livre');
  a.falhar = false; a.recebe(); assert.equal(a.c.modo(), 'livre', 'tentar de novo encontra already-committed');
});

test('R2.1 falhou, tentei de novo e gravou: festeja uma vez', () => {
  const [a] = abas(1); a.falhar = true; a.recebe(); a.falhar = false; a.recebe(); assert.equal(a.c.modo(), 'ganho'); a.c.$('.iq-carta').click(); a.sincroniza(); assert.equal(a.c.modo(), 'livre');
  assert.equal(a.c.modais.filter(m => m.mode === 'ganho').length, 1);
});

test('R2.1 recarregar com a recompensa já paga não festeja', () => {
  const [a] = abas(1); a.recebe(); assert.equal(a.c.modo(), 'ganho'); a.c.ui.destroy();
  const r = cena(); r.ui.render({session: 'conta-a:run-1', quest: paga(true)}); assert.equal(r.modo(), 'livre');
});

test('R2.1 sem aviso, ou com aviso torto ou de outra sessão, nada aparece', () => {
  const tortos = [undefined, null, true, 'p1', {}, {id: 'p1'}, {session: 's'}, {id: '', session: 's'}, {id: 7, session: 's'}, {id: 'p1', session: 'outra'}, {id: 'p1', session: null}];
  for (const rewardNotice of tortos) { const c = cena(); recebe(c, paga(false), {session: 's'}); c.ui.render({session: 's', quest: paga(true), rewardNotice}); assert.equal(c.modo(), 'livre', JSON.stringify(rewardNotice)); }
  const c = cena(); c.ui.render({quest: paga(true), rewardNotice: {id: 'p1', session: 's'}}); assert.equal(c.modo(), 'livre', 'view sem session não confirma nada');
});

test('R2.2 o mesmo aviso não repete: nem em renders seguidos, nem indo e voltando de sessão, nem remontando', () => {
  const c = cena(), v = {...concede('p1', 'a'), quest: paga(true)}; c.ui.render(v); c.ui.render(v); c.$('.iq-carta').click(); for (let i = 0; i < 5; i++) c.ui.render(v); assert.equal(c.modo(), 'livre');
  c.ui.render({session: 'b', quest: paga(false)}); c.ui.render(v); assert.equal(c.modo(), 'livre'); assert.equal(c.modais.filter(m => m.mode === 'ganho').length, 1);
  c.ui.destroy(); const n = mountQuestUI(c.raiz, {onIntent() {}}); n.render(v); assert.equal(c.modo(), 'livre');
  n.render({...concede('p2', 'a'), quest: paga(true)}); assert.equal(c.modo(), 'ganho', 'outro aviso é outra concessão'); c.$('.iq-carta').click(); n.render({...concede('p1', 'b'), quest: paga(true)}); assert.equal(c.modo(), 'ganho', 'o id vale por sessão');
});

test('R2.3 trocar de sessão dentro do onModalChange descarta a resposta antiga', () => {
  for (const aperta of [c => c.$('.iq-opcao').click(), c => c.tecla('KeyE'), c => c.tecla('Enter')]) {
    const c = cena({modal: m => { if (m.reason === 'answer') c.ui.render({session: 'b', quest: missao(), dialogue: conversa({id: 'de-b'})}); }});
    c.ui.render({session: 'a', quest: missao(), dialogue: conversa()}); c.ate(); aperta(c); assert.deepEqual(c.pedidos, []); assert.equal(c.modo(), 'fala');
    c.ate(); c.$('.iq-opcao').click(); assert.equal(c.pedidos.length, 1, 'a resposta de B continua valendo');
  }
  /* ida e volta: é a mesma sessão no fim, mas a resposta já era de outra passagem */
  const v = cena({modal: m => { if (m.reason === 'answer') { v.ui.render({session: 'b'}); v.ui.render({session: 'a', quest: missao()}); } }}); v.ui.render({session: 'a', dialogue: conversa()}); v.ate(); v.$('.iq-opcao').click(); assert.deepEqual(v.pedidos, []);
});

test('R2.3 largar a missão não atravessa a troca de sessão', () => {
  const c = cena({modal: m => { if (m.previousMode === 'diario' && m.reason === 'player') c.ui.render({session: 'b', quest: missao()}); }}); c.ui.render({session: 'a', quest: missao()}); c.$('.iq-chip').click();
  const b = () => [...c.raiz.querySelectorAll('.iq-pe button')].find(x => x.textContent === 'Largar'); b().click(); b().click(); assert.deepEqual(c.pedidos, []);
});

test('R2.3 desmontar e montar outra dentro do callback: a resposta antiga não sai por nenhuma das duas', () => {
  const novos = []; let n; const c = cena({modal: m => { if (m.reason === 'answer') { c.ui.destroy(); n = mountQuestUI(c.raiz, {onIntent: i => novos.push(i)}); n.render({session: 'b', quest: missao(), dialogue: conversa({id: 'de-b'})}); } }});
  c.ui.render({session: 'a', quest: missao(), dialogue: conversa()}); c.ate(); c.$('.iq-opcao').click(); assert.deepEqual([c.pedidos, novos], [[], []]); assert.equal(c.modo(), 'fala'); n.destroy();
});

test('R2.3 um callback que só limpa a conversa não atrapalha a resposta', () => {
  const c = cena({modal: m => { if (m.reason === 'answer') c.ui.render({session: 'a', quest: missao()}); }}); c.ui.render({session: 'a', quest: missao(), dialogue: conversa()}); c.ate(); c.$('.iq-opcao').click(); assert.deepEqual(c.pedidos, [{type: 'accept', targetId: 'npc-pescador'}]);
});

test('R2 o host de mentira manda o aviso uma vez, e nunca quando falha', () => {
  const vistos = [], h = createMockHost({falhaAoReceber: true, onView: v => vistos.push(v.rewardNotice)}), faz = (alvo, ...tipos) => { h.perto(alvo); tipos.forEach(type => h.intent({type, targetId: alvo})); };
  faz('npc-pescador', 'dialogue', 'accept', 'dialogue'); faz('caixa-praia', 'inspect'); faz('componente-litoral', 'collect'); faz('mecanismo-farol', 'interact'); faz('npc-pesquisador', 'dialogue', 'claim'); assert(vistos.every(x => !x));
  faz('npc-pesquisador', 'claim', 'claim', 'dialogue'); assert.equal(vistos.filter(Boolean).length, 1); assert.equal(h.view().rewardNotice, null);
});
