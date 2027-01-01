/* Não é um teste por si: threads.test.js roda este arquivo num processo com localStorage em disco.
   4 threads em paralelo de verdade, cada uma com a própria ligação ao mesmo localStorage do Node.
   A trava é um mutex de Atomics com a cara da Web Locks API. Não usa o navigator.locks do Node: na versão 24.24
   ele deixou duas threads entrarem juntas algumas vezes, então não serviria de prova. */
import {readFileSync} from 'node:fs';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {claimRace, missionRace, prepareClaim} from './corrida.js';

const TABS = 4, ROUNDS = Number(process.env.ROUNDS || 150);
const definition = JSON.parse(readFileSync(new URL('../fixtures/ilha-farol.json', import.meta.url), 'utf8'));

function mutexLocks(cells) {
  return {
    async request(name, options, callback) {
      while (Atomics.compareExchange(cells, 0, 0, 1) !== 0) Atomics.wait(cells, 0, 1);
      if (Atomics.add(cells, 1, 1) !== 0) Atomics.add(cells, 2, 1);
      try { return await callback({name, mode: options.mode}); } finally {
        Atomics.sub(cells, 1, 1);
        Atomics.store(cells, 0, 0);
        Atomics.notify(cells, 0, 1);
      }
    }
  };
}
/* O localStorage do Node é um arquivo SQLite: a leitura pode falhar enquanto outra thread grava. O do navegador não faz isso. */
const storage = {
  getItem(key) { for (let n = 0; ; n++) try { return localStorage.getItem(key); } catch (error) { if (n > 1000) throw error; } },
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key)
};
/* de propósito: deixa todo mundo entrar. É o controle que mostra se a corrida é mesmo uma corrida. */
const openGate = {request: async (name, options, callback) => callback({name, mode: options.mode})};

if (isMainThread) {
  const run = async (kind, locked) => {
    const cells = new Int32Array(new SharedArrayBuffer(16)), base = kind + (locked ? '-trava-' : '-livre-');
    if (kind === 'claim') for (let i = 0; i < ROUNDS; i++) prepareClaim(storage, definition, base + i);
    const tabs = await Promise.all(Array.from({length: TABS}, () => new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), {workerData: {cells, kind, locked, base}});
      worker.once('message', resolve); worker.once('error', reject);
    })));
    return {tabs, overlaps: cells[2]};
  };
  const out = {rounds: ROUNDS, tabCount: TABS, claim: await run('claim', true), mission: await run('mission', true), control: await run('claim', false)};
  out.paid = Array.from({length: ROUNDS}, (_, i) => JSON.parse(storage.getItem('pokeranch-quests-v1:conta-corrida-claim-trava-' + i)).ledger.length);
  console.log(JSON.stringify(out));
} else {
  const {cells, kind, locked, base} = workerData, race = kind === 'claim' ? claimRace : missionRace, results = [];
  for (let i = 0; i < ROUNDS; i++) {
    /* largada: ninguém corre antes de a última thread chegar */
    const start = () => {
      if (Atomics.add(cells, 3, 1) + 1 === TABS * (i + 1)) Atomics.notify(cells, 3);
      for (let now; (now = Atomics.load(cells, 3)) < TABS * (i + 1);) Atomics.wait(cells, 3, now);
    };
    try { results.push(await race({storage, locks: locked ? mutexLocks(cells) : openGate, definition, round: base + i, start})); }
    catch (error) { if (locked) throw error; results.push({ok: false, reason: String(error.message), effects: []}); }
  }
  parentPort.postMessage(results);
}
