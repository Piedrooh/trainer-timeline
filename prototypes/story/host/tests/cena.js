/* Uma aba de mentira: página, mundo, host e a D03-R2 de verdade. Contas, save e travas sintéticos.
   A página mínima e o teclado vêm do checkout de estudo da FIELD-C. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createStoryHost} from '../index.js';
import {content, requirements, scenes, zones} from '../content/teste.js';
import {createMockWorld} from '../mocks/world.js';
import {folder, load} from './estudo.js';

folder('d03');
export const story = await load('storyB');
const [{mountQuestUI}, {createFieldInput}, {page}] = await Promise.all([load('d03', 'quest-ui.js'), load('fieldC'), load('fieldC', 'tests/dom.js')]);
export const CATALOG = JSON.parse(readFileSync(new URL('../fixtures/campanha-host.json', import.meta.url), 'utf8'));
export const A = {scope: 'conta-teste-a', actorId: 'jogador-a'}, B = {scope: 'conta-teste-b', actorId: 'jogador-b'};
export const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => setImmediate(done)); };

export class MemoryStorage {
  constructor(entries = []) { this.map = new Map(entries); this.writes = []; this.fail = null; }
  getItem(key) { if (this.fail === 'read') throw new Error('sem acesso'); return this.map.get(key) ?? null; }
  setItem(key, value) {
    if (this.fail === 'quota') throw new Error('cota cheia');
    this.writes.push(key); this.map.set(key, String(value));
    if (this.fail === 'late') throw new Error('erro depois de gravar');
  }
  removeItem(key) { this.writes.push(key); this.map.delete(key); }
}
/* uma trava por nome, em fila, como a Web Locks. hold() prende a trava como outra aba faria. */
export function createLocks() {
  const tail = new Map(), held = new Set(), log = [];
  const request = (name, {signal} = {}, task) => {
    const turn = (tail.get(name) ?? Promise.resolve()).then(async () => {
      if (signal?.aborted) throw signal.reason;
      assert(!held.has(name)); held.add(name); log.push([...held]);
      try { return await task({name}); } finally { held.delete(name); }
    });
    tail.set(name, turn.catch(() => {}));
    return signal ? Promise.race([turn, new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason), {once: true}))]) : turn;
  };
  return {request, log, hold(name) { let free; request(name, {}, () => new Promise((done) => { free = done; })); return async () => { await flush(); free(); await flush(); }; }};
}

export function scene({who = A, catalog = CATALOG, storage = new MemoryStorage(), locks = createLocks(), rooms, worldOver, ...options} = {}) {
  const pg = page(), log = {outcomes: [], views: [], errors: [], modals: []}, abilities = [];
  const world = createMockWorld({actorId: who?.actorId ?? 'ninguem', rooms, abilities: () => abilities}), input = createFieldInput();
  Object.assign(world, worldOver);
  /* espia o que passa entre host e UI, sem mudar nada */
  const spied = (root, callbacks) => {
    const ui = mountQuestUI(root, {onIntent: callbacks.onIntent, onModalChange: (c) => { log.modals.push(c); s.onModal?.(c); callbacks.onModalChange(c); }});
    s.stale = s.ui; s.ui = callbacks;
    return {render: (v) => { log.views.push(v); ui.render(v); }, destroy: ui.destroy};
  };
  const s = {
    ...pg, world, input, log, storage, locks, who, abilities, ui: null, story,
    key2: (w = s.who) => story.storageKey(w.scope), key1: (w = s.who) => story.V1_PREFIX + w.scope,
    last: () => log.outcomes.at(-1), view: () => log.views.at(-1), mode: () => pg.root.dataset.ilhaUi, offer: () => (s.$('.iq-acao') ? s.view().interaction.targetId : null),
    parties: () => log.views.filter((v) => v.rewardNotice).length,
    grants: () => log.outcomes.flatMap((o) => o.effects).filter((e) => e.type === 'rewardGranted'),
    saved: (w = s.who) => JSON.parse(storage.map.get(story.storageKey(w.scope)) ?? 'null'),
    row(id) { const j = s.host.journal(); return [...j.main, ...j.side].find((q) => q.questId === id); },
    status: (...ids) => ids.map((id) => s.row(id).status),
    frames(n = 1) { for (let i = 0; i < n; i++) s.host.tick(1 / 60); },
    $: (sel) => { const e = pg.root.querySelector(sel); return e && !e.closest('[hidden]') ? e : null; },
    /* aperta o botão de ação da D03 no alvo */
    async press(targetId) { if (targetId) { world.goTo(targetId); s.frames(); } pg.pass(700); const b = s.$('.iq-acao'); assert(b, 'sem botão em ' + targetId); b.click(); await flush(); return s.last(); },
    options() { for (let i = 0; s.mode() === 'fala' && !s.$('.iq-opcoes') && i < 20; i++) s.$('.iq-segue').click(); return s.$('.iq-opcoes') ? [...pg.root.querySelectorAll('.iq-opcao')] : []; },
    labels: () => s.options().map((b) => b.textContent),
    async answer(label) { const b = s.options().find((x) => x.textContent === label); assert(b, 'sem a resposta ' + label); pg.pass(700); b.click(); await flush(); return s.last(); },
    close() { s.options(); pg.pass(700); pg.key('Escape'); },
    /* aperta, responde o que foi pedido e sai da conversa */
    async talk(targetId, ...labels) { await s.press(targetId); let r; for (const label of labels) r = await s.answer(label); while (['fala', 'ganho'].includes(s.mode())) s.close(); return r; },
    async use(targetId) { const r = await s.press(targetId); while (['fala', 'ganho'].includes(s.mode())) s.close(); return r; },
    async command(type, questId, over) { const row = s.row(questId) ?? {}; const r = await s.host.command({type, questId, runId: row.runId, session: s.host.status().session, ...over}); await flush(); return r; },
    storageEvent: (key = s.key2()) => pg.send(pg.win, 'storage', {key})
  };
  s.host = createStoryHost({
    story, mountQuestUI: spied, catalog, ...(catalog === CATALOG ? {content, requirements, scenes, zones} : {content: contentFor(catalog)}), root: pg.root, world, input, storage, locks, identity: () => s.who, abilities: () => abilities,
    onOutcome: (o) => log.outcomes.push(o), report: (e) => log.errors.push(e), lockWaitMs: 60, ...options
  });
  world.connect(s.host);
  s.host.bind(pg.win);
  return s;
}
/* falas mínimas para qualquer catálogo: aceitar, contar e receber */
function contentFor(catalog) {
  const quests = Object.fromEntries(catalog.quests.map((q) => {
    const talk = {}, put = (id, when, label, type) => { (talk[id] ??= []).push({when, lines: ['...'], choices: [{label, type}, {label: 'Sair'}]}); };
    put(q.claim.targetId, [{status: ['rewardPending']}], 'Receber', 'claim');
    for (const step of q.steps) if (step.type === 'dialogue') for (const t of step.targets) put(t, [{status: ['accepted', 'active']}, {stepId: step.id, not: true}, ...step.requires.map((stepId) => ({stepId}))], 'Contar', 'dialogue');
    put(q.accept.targetId, [{status: ['available', 'abandoned']}], 'Aceitar', 'accept');
    return [q.id, {talk}];
  }));
  return {...content, quests, idle: {}};
}
/* outra aba do mesmo navegador */
export const tab = (s, over) => scene({storage: s.storage, locks: s.locks, ...over});

const GUIA = {ponte: 'Principal de teste: ponte', horta: 'Secundária de teste: horta'};
/* as quatro missões abertas ao mesmo tempo: duas principais e duas secundárias */
export async function openFour(s) {
  await s.talk('npc-guia', GUIA.ponte, 'Eu ajudo', 'Agora não');
  await s.talk('npc-sineira', 'Eu ajudo');
  await s.talk('npc-guia', GUIA.horta, 'Eu ajudo');
  await s.talk('npc-guarda', 'Eu ajudo');
  return s;
}
export const FOUR = ['main-ponte', 'main-sino', 'side-horta', 'side-ronda'];
