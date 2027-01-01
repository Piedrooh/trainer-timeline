/* Quatro threads ao mesmo tempo na mesma conta: duas abas V1 que conhecem a marca e duas abas que cortam e jogam a V2. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Worker} from 'node:worker_threads';
import {json} from './estudo.js';

const FIRST = JSON.stringify(json('storyB', 'fixtures/v1/pronta-para-receber.json')), KINDS = ['v1', 'v1', 'v2', 'v2'];
async function race(t, locked, rounds) {
  const base = mkdtempSync(join(tmpdir(), 'pokeranch-story-c-threads-')), shared = new SharedArrayBuffer(16), workers = KINDS.map((kind, id) => new Worker(new URL('threads.js', import.meta.url), {workerData: {kind, id, locked, shared}}));
  t.after(async () => { await Promise.all(workers.map((w) => w.terminate())); rmSync(base, {recursive: true, force: true}); });
  const next = (w) => new Promise((done, no) => { w.once('error', no); w.once('message', (answer) => { w.off('error', no); done(answer); }); }); await Promise.all(workers.map(next));
  const seen = [];
  for (let round = 0; round < rounds; round++) {
    const dir = join(base, String(round)); mkdirSync(dir); writeFileSync(join(dir, encodeURIComponent('pokeranch-quests-v1:conta-teste-a')), FIRST);
    const answers = workers.map(next); workers.forEach((w) => w.postMessage({dir, round, tabs: 4})); const all = await Promise.all(answers); for (const a of all) assert.equal(a.error, undefined, a.error);
    const read = (key) => { try { return JSON.parse(readFileSync(join(dir, encodeURIComponent(key)), 'utf8')); } catch { return null; } };
    seen.push({all, granted: all.reduce((n, a) => n + a.granted, 0), first: all[0].granted + all[1].granted, v2: read('pokeranch-quests-v2:conta-teste-a')});
  }
  return seen;
}
test('com trava: 80 disputas entre V1 e V2, um prêmio em cada', async (t) => {
  const seen = await race(t, true, 80);
  for (const {all, granted, v2} of seen) { assert.equal(granted, 1); assert.equal(v2.ledger.length, 1); for (const a of all.slice(2)) { assert.equal(a.blocked, null); assert.equal(a.errors, 0); assert.equal(a.parties, a.granted); } }
  const byV1 = seen.filter((s) => s.first).length; t.diagnostic('pagas pela V1: ' + byV1 + '; pela V2: ' + (80 - byV1));
});
test('controle sem trava: a mesma disputa repete prêmio ou se contradiz', async (t) => {
  const seen = await race(t, false, 40), bad = seen.filter(({all, granted}) => granted !== 1 || all.slice(2).some((a) => a.blocked)).length; t.diagnostic('rodadas com problema: ' + bad + ' de 40'); assert(bad > 0);
});
