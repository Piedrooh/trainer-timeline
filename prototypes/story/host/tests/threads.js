/* Uma "aba" em paralelo de verdade: save em arquivo e trava em memória compartilhada. Usado por threads.test.js. */
import {parentPort, workerData} from 'node:worker_threads';
import {existsSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fenceLegacyCore, runCutover} from '../index.js';
import {roomsFor} from '../mocks/world.js';
import {A, scene, story} from './cena.js';
import {json, load} from './estudo.js';

const core = await load('d01'), FAROL = json('d01', 'fixtures/ilha-farol.json'), CAMPAIGN = json('storyB', 'fixtures/campanha-teste.json'), cells = new Int32Array(workerData.shared), {kind, locked} = workerData;
const NAMES = [core.storageKey(A.scope), story.storageKey(A.scope)];
function locks() {
  return {async request(name, options, task) {
    const i = NAMES.indexOf(name); if (!locked) return task({name});
    while (Atomics.compareExchange(cells, i, 0, 1) !== 0) Atomics.wait(cells, i, 1, 50);
    try { return await task({name}); } finally { Atomics.store(cells, i, 0); Atomics.notify(cells, i); }
  }};
}
/* troca o arquivo inteiro de uma vez: o localStorage nunca mostra um texto pela metade */
let drafts = 0;
const swap = (file, text) => { const draft = file + '.' + workerData.id + '.' + (++drafts); writeFileSync(draft, text); renameSync(draft, file); };
const disk = (dir) => { const file = (key) => join(dir, encodeURIComponent(key)); return {map: new Map(), getItem: (key) => (existsSync(file(key)) ? readFileSync(file(key), 'utf8') : null), setItem: (key, value) => swap(file(key), value), removeItem: (key) => rmSync(file(key), {force: true})}; };
/* todos largam juntos */
function meet(round, tabs) { Atomics.add(cells, 2, 1); Atomics.notify(cells, 2); while (Atomics.load(cells, 2) < (round + 1) * tabs) Atomics.wait(cells, 2, Atomics.load(cells, 2), 50); }

const play = {
  async v1(storage, ready) {
    const engine = fenceLegacyCore(core, {story, storage}), {session} = core.openQuestSession({storage, definition: FAROL, ...A, runId: 'x'}), {run, cursor} = session.snapshot(); ready(); let granted = 0;
    for (let i = 0; i < 6; i++) { const r = await engine.withAccountLock({locks: locks(), scope: A.scope}, () => session.dispatch({eventId: 'v1-' + workerData.id + '-' + i, runId: run.runId, sequence: cursor.lastSequence + 1, type: 'claim', mapId: FAROL.claim.mapId, actorId: A.actorId, targetId: FAROL.claim.targetId, payload: {}})); granted += r.effects.filter((e) => e.type === 'rewardGranted').length; }
    return {granted, parties: 0};
  },
  async v2(storage, ready) {
    const mine = locks(); ready(); await runCutover({story, storage, locks: mine, catalog: CAMPAIGN, ...A, legacyExcluded: true});
    const s = scene({catalog: CAMPAIGN, rooms: roomsFor(CAMPAIGN), storage, locks: mine, lockWaitMs: 5000}); s.world.goTo('npc-pesquisador'); s.frames();
    if (s.offer()) { await s.press(); if (s.labels().includes('Receber')) await s.answer('Receber'); for (let i = 0; i < 200 && s.host.status().busy; i++) await new Promise((done) => setTimeout(done, 1)); }
    const out = {granted: s.grants().length, parties: s.parties(), blocked: s.host.status().blocked, errors: s.log.errors.length}; s.host.destroy(); return out;
  }
};
parentPort.on('message', async ({dir, round, tabs}) => { try { parentPort.postMessage(await play[kind](disk(dir), () => meet(round, tabs))); } catch (error) { parentPort.postMessage({error: String(error.stack)}); } });
parentPort.postMessage('pronto');
