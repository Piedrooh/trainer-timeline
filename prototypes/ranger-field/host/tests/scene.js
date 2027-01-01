/* Uma aba de mentira: página, mundo, host e um jogador que anda de verdade pela grade e só aperta o que está na tela. */
import assert from 'node:assert/strict';
import {createFieldHost, createFieldInput} from '../index.js';
import {content} from '../content/ilha-farol.js';
import {createMockWorld, center} from '../mocks/world.js';
import {core, definition} from './reviewed.js';
import {page} from './dom.js';

export const A = {scope: 'conta-teste-a', actorId: 'jogador-a'};
export const B = {scope: 'conta-teste-b', actorId: 'jogador-b'};
export const flush = () => new Promise((done) => setImmediate(done));

export class MemoryStorage {
  constructor() { this.map = new Map(); this.writes = 0; this.fail = null; }
  getItem(key) { if (this.fail === 'read') throw new Error('sem acesso'); return this.map.get(key) ?? null; }
  setItem(key, value) {
    if (this.fail === 'quota') throw new Error('cota cheia');
    this.writes++; this.map.set(key, String(value));
    if (this.fail === 'late') throw new Error('erro depois de gravar');
  }
  removeItem(key) { this.map.delete(key); }
}
/* uma trava por nome, em fila, como a Web Locks. hold() prende a trava como outra aba faria. */
export function createLocks() {
  const tail = new Map(), log = [];
  const request = (name, options, task) => {
    log.push(name);
    const turn = (tail.get(name) ?? Promise.resolve()).then(() => {
      if (options.signal?.aborted) throw options.signal.reason;
      return task({name, mode: options.mode});
    });
    tail.set(name, turn.catch(() => {}));
    if (!options.signal) return turn;
    return Promise.race([turn, new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason), {once: true}))]);
  };
  return {request, log, hold(scope) { let free; request(core.lockName(scope), {mode: 'exclusive'}, () => new Promise((done) => { free = done; })); return () => free(); }};
}
export const saved = (storage, who = A) => { const r = core.load(storage, who.scope); assert(r.ok, r.reason); return r.snapshot; };

export function scene({mountQuestUI, who = A, storage = new MemoryStorage(), locks = createLocks(), abilities = [], ...options} = {}) {
  const pg = page(), world = createMockWorld({actorId: who?.actorId ?? 'ninguem'}), input = createFieldInput();
  const log = {outcomes: [], modals: [], views: [], intents: [], mounts: 0, errors: []};
  /* espia o que passa entre host e UI, sem mudar nada */
  const spied = (root, callbacks) => {
    log.mounts++;
    const ui = mountQuestUI(root, {
      onIntent: (i) => { log.intents.push(i); callbacks.onIntent(i); },
      onModalChange: (c) => { log.modals.push(c); callbacks.onModalChange(c); s.onModal?.(c); }
    });
    s.stale = s.ui; s.ui = callbacks;
    return {render: (v) => { log.views.push(v); ui.render(v); }, destroy: ui.destroy};
  };
  const s = {
    ...pg, world, input, log, storage, locks, who, abilities, ui: null,
    last: () => log.outcomes.at(-1),
    view: () => log.views.at(-1),
    mode: () => pg.root.dataset.ilhaUi,
    party: () => pg.root.dataset.ilhaUi === 'ganho',
    frames(n = 1) { for (let i = 0; i < n; i++) s.host.tick(1 / 60); },
    $: (sel) => { const e = pg.root.querySelector(sel); return e && !e.closest('[hidden]') ? e : null; },

    /* ---------- andar ---------- */
    route(goal) {
      const {map} = world, {actor} = world.state(), cell = (p) => [Math.floor(p.x / 16), Math.floor(p.y / 16)];
      const doors = new Set(map().doors.map((d) => cell(d).join())), target = goal.door ? center(...cell(goal)) : goal;
      const start = cell(actor), seen = new Map([[start.join(), {cell: start, level: actor.level, from: null}]]), queue = [seen.get(start.join())];
      let best = null;
      for (const here of queue) {
        const p = center(...here.cell), d = Math.hypot(p.x - target.x, p.y - target.y);
        if (here.level === (goal.level ?? 0) && (!best || d < best.d)) best = {d, here};
        if (doors.has(here.cell.join()) && here.from) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = [here.cell[0] + dx, here.cell[1] + dy], id = next.join();
          if (seen.has(id) || (doors.has(id) && !(goal.door && id === cell(goal).join()))) continue;
          const level = world.step({...p, level: here.level}, center(...next));
          if (level === null) continue;
          seen.set(id, {cell: next, level, from: here}); queue.push(seen.get(id));
        }
      }
      const path = []; for (let n = best.here; n.from; n = n.from) path.unshift(n.cell);
      return path;
    },
    walk(goal, by = 'stick') {
      const from = world.state().mapId, near = (a, b) => Math.abs(a.x - b.x) < 1.5 && Math.abs(a.y - b.y) < 1.5;
      for (const c of s.route(goal)) {
        const to = center(...c);
        for (let i = 0; ; i++) {
          const {actor, mapId} = world.state();
          if (mapId !== from || near(actor, to)) break;
          assert(i < 60, 'travou em ' + mapId + ' ' + c);
          const dx = to.x - actor.x, dy = to.y - actor.y;
          if (by === 'keys') { const code = Math.abs(dx) >= 1.5 ? dx > 0 ? 'ArrowRight' : 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp'; pg.key(code); s.frames(); pg.key(code, 'keyup'); }
          else { const d = Math.hypot(dx, dy); input.stick(dx / d, dy / d); s.frames(); }
        }
        if (world.state().mapId !== from) break;
      }
      input.stickEnd();
    },
    goTo(targetId, by) { const {actors} = world.state(); s.walk([...actors, ...world.map().objects].find((o) => o.id === targetId), by); },
    through(doorId, by) { s.walk({...world.map().doors.find((d) => d.id === doorId), door: true}, by); },

    /* ---------- apertar ---------- */
    async press() { pg.pass(700); const b = s.$('.iq-acao'); assert(b, 'sem botão de ação'); b.click(); await flush(); return s.last(); },
    lines() { for (let i = 0; s.mode() === 'fala' && !s.$('.iq-opcoes'); i++) { assert(i < 20); s.$('.iq-segue').click(); } },
    async answer(label) {
      s.lines(); pg.pass(700);
      const b = [...pg.root.querySelectorAll('.iq-opcao')].find((x) => x.textContent === label);
      assert(b, 'sem a resposta ' + label); b.click(); await flush(); return s.last();
    },
    async menu(...labels) {
      pg.pass(700); if (s.mode() !== 'diario') s.$('.iq-chip').click();
      for (const label of labels) [...s.$('.iq-pe').querySelectorAll('button')].find((x) => x.textContent === label).click();
      await flush(); return s.last();
    },
    /* ---------- a missão, do jeito que se joga ---------- */
    async start(by) { s.goTo('npc-pescador', by); await s.press(); await s.answer('Eu ajudo'); await s.answer('O que você viu?'); s.lines(); },
    async piece(id, by) { if (world.state().mapId === 'vila-mares') s.through('vila-costa', by); s.goTo(id, by); await s.press(); s.lines(); return s.last(); },
    async repair(by) { s.through('costa-farol', by); s.goTo('mecanismo-farol', by); await s.press(); s.lines(); return s.last(); },
    async tell(by) {
      s.through('farol-costa', by); s.through('costa-vila', by); s.through('vila-observatorio', by);
      s.goTo('npc-pesquisador', by); await s.press(); return s.answer('Contar o que houve');
    },
    async untilReward(first = 'caixa-praia', second = 'componente-litoral') { await s.start(); await s.piece(first); await s.piece(second); await s.repair(); await s.tell(); },
    close() { s.host.destroy(); }
  };
  s.host = createFieldHost({
    core, definition, content, root: pg.root, world, input, storage, locks, mountQuestUI: spied, identity: () => s.who, abilities: typeof abilities === 'function' ? abilities : () => abilities,
    onOutcome: (o) => log.outcomes.push(o), report: (e) => log.errors.push(e), lockWaitMs: 40, ...options
  });
  world.connect(s.host);
  s.host.bind(pg.win);
  return s;
}
