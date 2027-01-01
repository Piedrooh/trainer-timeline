/* Não é um teste por si: threads.test.js roda este arquivo. 4 threads em paralelo de verdade decoram a MESMA conta.
   Storage em memória compartilhada e trava de Atomics com a cara da Web Locks API; não prova o navigator.locks de nenhum navegador. */
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {createMapOracle, openDecor} from '../index.js';
import {A, CATALOG, MAPS, award, awardSource} from './helpers.js';

const TABS = 4, ROUNDS = Number(process.env.ROUNDS || 40), SIZE = 65536, STEPS = 12;

/* Um texto só. Cada leitura e cada escrita é inteira, como no localStorage; entre uma e outra, sem trava, qualquer um entra. */
function sharedStorage(buffer) {
  const head = new Int32Array(buffer, 0, 2), bytes = new Uint8Array(buffer, 8);
  const whole = (task) => { while (Atomics.compareExchange(head, 1, 0, 1) !== 0) Atomics.wait(head, 1, 1, 1); try { return task(); } finally { Atomics.store(head, 1, 0); Atomics.notify(head, 1, 1); } };
  return {
    getItem: () => whole(() => (head[0] ? Buffer.from(bytes.slice(0, head[0] - 1)).toString('utf8') : null)),
    setItem: (key, text) => whole(() => { const data = Buffer.from(String(text)); if (data.length > SIZE - 16) throw new Error('cheio'); bytes.set(data); head[0] = data.length + 1; }),
    removeItem: () => whole(() => { head[0] = 0; })
  };
}
const mutex = (cells) => ({
  async request(name, options, callback) {
    while (Atomics.compareExchange(cells, 0, 0, 1) !== 0) Atomics.wait(cells, 0, 1);
    if (Atomics.add(cells, 1, 1) !== 0) Atomics.add(cells, 2, 1);
    try { return await callback({name, mode: options.mode}); } finally { Atomics.sub(cells, 1, 1); Atomics.store(cells, 0, 0); Atomics.notify(cells, 0, 1); }
  }
});
const openGate = {request: async (name, options, callback) => callback({name, mode: options.mode})};

async function race(storage, locks, n, round) {
  let count = 0;
  const open = () => openDecor({storage, locks, catalog: CATALOG, ...A, oracle: createMapOracle(MAPS), awards: awardSource([award('luminaria-maritima')]), canEdit: () => true, newId: () => 'op-' + n + '-' + round + '-' + (++count)});
  const out = {placed: [], unlocked: 0, refused: {}, broken: 0}, first = open();
  if (!first.ok) return {...out, broken: 1};
  const {session} = first, note = (result) => { if (!result.ok) out.refused[result.reason] = (out.refused[result.reason] || 0) + 1; return result; };
  out.unlocked += note(await session.claim('luminaria-maritima')).effects?.length || 0;
  for (let step = 0; step < STEPS; step++) {
    /* todas querem as mesmas vagas, cada uma começando de um ponto */
    const at = (step + n * 3) % STEPS, {ok, draft, reason} = session.place({itemId: step === 0 ? 'luminaria-maritima' : 'poste-de-luz', mapId: 'posto-teste'});
    if (!ok) { note({ok, reason}); continue; }
    draft.at(8 + at * 8, 120);
    const result = note(await draft.confirm()); draft.cancel();
    if (result.ok && !result.repeated) out.placed.push(result.placementId);
    if (session.refresh().ok !== true) { out.broken = 1; break; }
  }
  return out;
}

if (isMainThread) {
  const run = async (locked) => {
    const gate = new Int32Array(new SharedArrayBuffer(4)), rounds = Array.from({length: ROUNDS}, () => ({save: new SharedArrayBuffer(SIZE), cells: new Int32Array(new SharedArrayBuffer(12))}));
    const tabs = await Promise.all(Array.from({length: TABS}, (_, n) => new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), {workerData: {gate, rounds, locked, n}});
      worker.once('message', resolve); worker.once('error', reject);
    })));
    return rounds.map(({save, cells}, i) => ({tabs: tabs.map((tab) => tab[i]), overlaps: cells[2], save: sharedStorage(save).getItem()}));
  };
  console.log(JSON.stringify({locked: await run(true), free: await run(false)}));
} else {
  const {gate, rounds, locked, n} = workerData, results = [];
  for (const [i, {save, cells}] of rounds.entries()) {
    if (Atomics.add(gate, 0, 1) + 1 === TABS * (i + 1)) Atomics.notify(gate, 0);
    for (let now; (now = Atomics.load(gate, 0)) < TABS * (i + 1);) Atomics.wait(gate, 0, now);
    results.push(await race(sharedStorage(save), locked ? mutex(cells) : openGate, n, i));
  }
  parentPort.postMessage(results);
}
