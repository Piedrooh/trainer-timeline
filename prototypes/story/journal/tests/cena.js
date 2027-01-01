/* Uma aba de mentira com as peças de verdade: STORY-B, STORY-C-R1, D03-R2 e o teclado da FIELD-C, lidos do git pelo SHA.
   A página vem da FIELD-C: usa o jsdom se ele estiver em NODE_PATH; sem ele, uma árvore mínima. Nenhuma das duas mede layout. */
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mountJournalUI} from '../index.js';
import {pecasPara} from '../previa/montar.mjs';
import {criaCena} from '../previa/cena.js';
import {MAPAS} from '../previa/mapas.js';

const base = mkdtempSync(join(tmpdir(), 'pokeranch-story-d-'));
process.on('exit', () => rmSync(base, {recursive: true, force: true}));
pecasPara(base);
const traz = (f) => import(pathToFileURL(join(base, 'prototypes', f)));
const [story, host, mundo, d03, campo, dom] = await Promise.all(['story/progression/index.js', 'story/host/index.js', 'story/host/mocks/world.js', 'ilha/ui/quest-ui.js', 'ranger-field/host/src/input.js', 'ranger-field/host/tests/dom.js'].map(traz));
const pecas = {story, ...host, ...mundo, ...d03, ...campo};
export const CATALOGO = JSON.parse(readFileSync(new URL('../fixtures/campanha-exemplo.json', import.meta.url), 'utf8'));
export const motor = dom.engine;
export {story};
export const respira = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };

function tela(pg) {
  const todos = (sel) => [...pg.root.querySelectorAll(sel)];
  const t = {
    todos, um: (sel) => todos(sel)[0] ?? null, corpo: () => t.um('.jq-corpo').textContent,
    abas: () => todos('.jq-aba').map((b) => b.textContent), grupos: () => todos('.jq-grupo').map((e) => e.textContent),
    linhas: () => todos('.jq-linha').map((b) => b.querySelector('strong').textContent),
    botoes: () => todos('.jq-bt').map((b) => b.textContent), passos: () => todos('.jq-passos').flatMap((ol) => ol.children.length ? [...ol.children] : []),
    alvo: () => todos('.jq-alvo').map((e) => [...e.children].map((c) => c.textContent))[0] ?? null,
    aviso: () => t.um('.jq-aviso').textContent, foco: () => pg.doc.activeElement?.textContent ?? '',
    acha(nome) { const b = todos('.jq-bt,.jq-linha,.jq-aba,.jq-x').find((x) => (x.querySelector('strong') ?? x.querySelector('span') ?? x).textContent === nome || x.textContent === nome); if (!b) throw new Error('sem o botão ' + nome); return b; },
    async toca(nome) { t.acha(nome).click(); await respira(); }
  };
  return t;
}
/* relógio de mão: `s.hora` anda com s.passa(ms) */
export async function abre(opcoes = {}) {
  const pg = dom.page(), {largo = true, ...resto} = opcoes; let hora = 1000;
  pg.win.matchMedia = (q) => ({matches: q.includes('min-width') ? largo : true});
  const s = await criaCena({pecas, root: pg.root, catalog: CATALOGO, mapas: MAPAS, now: () => hora, ...resto});
  s.input.bind(pg.win);
  Object.assign(s, pg, tela(pg), {passa(ms) { hora += ms; pg.pass(ms); }, missao: (id) => { const j = s.host.journal(); return [...j.main, ...j.side].find((q) => q.questId === id); }, quadros(n = 1) { for (let i = 0; i < n; i++) { s.host.tick(1 / 60); s.ui.sync(); } }});
  s.ui.open();
  return s;
}
/* só o painel, com um journal() escrito à mão */
export function solto(journal, {command = async () => ({ok: true}), ...mais} = {}) {
  const pg = dom.page(), pedidos = [], erros = [], s = {journal};
  const ui = mountJournalUI(pg.root, {journal: () => (typeof s.journal === 'function' ? s.journal() : s.journal), command: (c) => { pedidos.push(c); return command(c); }, report: (e) => erros.push(e), ...mais});
  ui.open();
  return Object.assign(s, pg, tela(pg), {ui, pedidos, erros});
}
export const linha = (questId, over = {}) => ({questId, runId: 'run-' + questId, session: 's1', chapterId: null, title: 'Missão ' + questId, status: 'active', steps: [{id: 'a', status: 'available', text: 'Fazer'}], selected: false, outdated: false, rewardClaimable: false, completions: 0, can: {select: true, pause: true, resume: false, abandon: true}, ...over});
export const diario = (main = [], side = [], over = {}) => ({session: 's1', blocked: null, revision: 1, activeQuestId: null, flags: [], chapters: [], main, side, ...over});
