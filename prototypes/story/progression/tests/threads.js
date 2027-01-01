/* Não é um teste por si: threads.test.js roda este arquivo num processo com localStorage em disco.
   4 threads em paralelo de verdade jogam a campanha inteira na MESMA conta, cada uma escolhendo missões na própria ordem.
   A trava é um mutex de Atomics com a cara da Web Locks API; não prova o navigator.locks de nenhum navegador. */
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {CATALOG, envelope, opened} from './helpers.js';
import {migrateFromV1, openStory, storageKey} from '../index.js';
import {v1Fixture} from './helpers.js';

const TABS = 4, ROUNDS = Number(process.env.ROUNDS || 40);
const who = (base, round) => ({scope: 'conta-' + base + '-' + round, actorId: 'jogador-corrida'});

/* Um mutex só para todas as travas; a mesma thread pode entrar de novo, como na migração, que pede duas. */
function mutexLocks(cells, me) {
  return {
    async request(name, options, callback) {
      const again = Atomics.load(cells, 0) === me;
      if (!again) { while (Atomics.compareExchange(cells, 0, 0, me) !== 0) { const now = Atomics.load(cells, 0); if (now !== 0) Atomics.wait(cells, 0, now); } if (Atomics.add(cells, 1, 1) !== 0) Atomics.add(cells, 2, 1); }
      try { return await callback({name, mode: options.mode}); } finally {
        if (!again) { Atomics.sub(cells, 1, 1); Atomics.store(cells, 0, 0); Atomics.notify(cells, 0, 1); }
      }
    }
  };
}
/* controle: deixa todo mundo entrar, para mostrar que a corrida é mesmo uma corrida */
const openGate = {request: async (name, options, callback) => callback({name, mode: options.mode})};
/* O localStorage do Node é um arquivo SQLite: a leitura pode falhar enquanto outra thread grava. O do navegador não faz isso. */
const storage = {
  getItem(key) { for (let n = 0; ; n++) try { return localStorage.getItem(key); } catch (error) { if (n > 1000) throw error; } },
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key)
};

/* Joga até tudo estar concluído. eventId e runId são determinísticos: as abas criam os mesmos. */
async function race(locks, me, shift) {
  const effects = [], open = () => opened(openStory({storage, locks, catalog: CATALOG, ...me}));
  const migrated = await migrateFromV1({storage, locks, catalog: CATALOG, ...me});
  let session = open(), refusals = 0;
  const order = CATALOG.quests.map((_, i) => CATALOG.quests[(i + shift) % CATALOG.quests.length].id);
  for (let turn = 0; turn < 2000; turn++) {
    const todo = order.filter((id) => { const q = session.view().quests.find((item) => item.id === id); return !q.completions && q.status !== 'locked'; });
    if (!todo.length) return {effects, refusals, status: migrated.status || migrated.reason};
    const view = session.view().quests.find((item) => item.id === todo[turn % todo.length]), step = view.steps.find((item) => item.status === 'available');
    const result = await session.dispatch(envelope(session, me, CATALOG, view.id, view.acceptable ? 'accept' : view.rewardClaimable ? 'claim' : step.id));
    if (!result.ok) { refusals++; if (['diverged-snapshot', 'save-rolled-back', 'write-conflict'].includes(result.reason)) session = open(); }
    effects.push(...result.effects.map((e) => [e.type, e.questId, e.stepId || e.rewardId || e.flagId || e.chapterId || e.unlockedQuestId || ''].join(' ')));
  }
  throw new Error('não terminou');
}

if (isMainThread) {
  const run = async (base, locked) => {
    const cells = new Int32Array(new SharedArrayBuffer(16));
    for (let i = 0; i < ROUNDS; i++) { const me = who(base, i), old = v1Fixture('em-andamento'); old.scope = me.scope; old.run.actorId = me.actorId; storage.setItem('pokeranch-quests-v1:' + me.scope, JSON.stringify(old)); }
    const tabs = await Promise.all(Array.from({length: TABS}, (_, n) => new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), {workerData: {cells, base, locked, n}});
      worker.once('message', resolve); worker.once('error', reject);
    })));
    return {tabs, overlaps: cells[2]};
  };
  const out = {rounds: ROUNDS, locked: await run('trava', true), free: await run('livre', false)};
  out.saves = Array.from({length: ROUNDS}, (_, i) => JSON.parse(storage.getItem(storageKey(who('trava', i).scope))));
  console.log(JSON.stringify(out));
} else {
  const {cells, base, locked, n} = workerData, results = [];
  for (let i = 0; i < ROUNDS; i++) {
    /* largada: ninguém corre antes de a última thread chegar */
    if (Atomics.add(cells, 3, 1) + 1 === TABS * (i + 1)) Atomics.notify(cells, 3);
    for (let now; (now = Atomics.load(cells, 3)) < TABS * (i + 1);) Atomics.wait(cells, 3, now);
    try { results.push(await race(locked ? mutexLocks(cells, n + 1) : openGate, who(base, i), n)); }
    catch (error) { if (locked) throw error; results.push({effects: [], refusals: 0, status: String(error.message)}); }
  }
  parentPort.postMessage(results);
}
