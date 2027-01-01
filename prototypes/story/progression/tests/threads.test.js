/* Paralelismo real: 4 threads na mesma conta, com localStorage em disco. Ver threads.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {CATALOG} from './helpers.js';

test('4 threads jogam a campanha inteira na mesma conta: cada efeito uma vez, uma migração só', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'story-quest-'));
  let out;
  try {
    const {stdout} = await promisify(execFile)(process.execPath, ['--no-warnings', '--experimental-webstorage', '--localstorage-file=' + join(dir, 'ls.db'), fileURLToPath(new URL('./threads.js', import.meta.url))], {timeout: 120000, maxBuffer: 1 << 28});
    out = JSON.parse(stdout);
  } finally { await rm(dir, {recursive: true, force: true}); }
  assert.equal(out.locked.overlaps, 0);
  const rewards = CATALOG.quests.reduce((sum, quest) => sum + quest.rewards.length, 0);
  let refusals = 0, repeated = 0;
  for (let round = 0; round < out.rounds; round++) {
    const tabs = out.locked.tabs.map((tab) => tab[round]), effects = tabs.flatMap((tab) => tab.effects);
    assert.equal(new Set(effects).size, effects.length, 'efeito repetido');
    assert.equal(effects.filter((e) => e.startsWith('questCompleted')).length, CATALOG.quests.length);
    assert.equal(effects.filter((e) => e.startsWith('rewardGranted')).length, rewards);
    assert.deepEqual(tabs.map((tab) => tab.status).sort(), ['already-imported', 'already-imported', 'already-imported', 'imported']);
    assert.equal(out.saves[round].ledger.length, rewards);
    refusals += tabs.reduce((sum, tab) => sum + tab.refusals, 0);
    const free = out.free.tabs.flatMap((tab) => tab[round].effects);
    if (new Set(free).size !== free.length) repeated++;
  }
  assert.ok(refusals > 0, 'as threads precisam ter disputado alguma coisa');
  t.diagnostic(`com trava: 0 efeitos repetidos em ${out.rounds} campanhas, ${refusals} pedidos recusados na disputa; sem trava (controle): ${repeated} campanhas com efeito repetido`);
});
