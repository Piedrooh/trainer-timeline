/* Paralelismo real: 4 threads disputando o mesmo localStorage em disco. Ver threads.js.
   Prova a lógica com uma trava correta; não prova o navigator.locks de nenhum navegador. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

test('4 threads em paralelo, com trava: cada evento gera efeito uma vez só', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'ilha-quest-'));
  let out;
  try {
    const {stdout} = await promisify(execFile)(process.execPath, ['--no-warnings', '--experimental-webstorage', '--localstorage-file=' + join(dir, 'ls.db'), fileURLToPath(new URL('./threads.js', import.meta.url))], {timeout: 60000, maxBuffer: 1 << 26});
    out = JSON.parse(stdout);
  } finally { await rm(dir, {recursive: true, force: true}); }
  const count = (list, type) => list.filter((e) => e === type).length;
  assert.ok(out.rounds > 0);
  assert.equal(out.claim.overlaps + out.mission.overlaps, 0);
  assert.deepEqual(out.paid, Array(out.rounds).fill(1));
  let twice = 0;
  for (let round = 0; round < out.rounds; round++) {
    const claims = out.claim.tabs.map((tab) => tab[round]);
    assert.equal(count(claims.flatMap((c) => c.effects), 'rewardGranted'), 1);
    assert.deepEqual(claims.map((c) => c.reason || 'ok').sort(), ['already-committed', 'already-committed', 'already-committed', 'ok']);
    assert.ok(claims.every((c) => c.claimed));
    const effects = out.mission.tabs.flatMap((tab) => tab[round]);
    for (const [type, times] of [['questAccepted', 1], ['stepCompleted', 5], ['objectivesComplete', 1], ['rewardGranted', 1], ['questCompleted', 1]]) assert.equal(count(effects, type), times, type);
    if (count(out.control.tabs.flatMap((tab) => tab[round].effects), 'rewardGranted') > 1) twice++;
  }
  /* o controle depende da sorte das threads, por isso só informa */
  t.diagnostic(`com trava: 0 pagamentos repetidos em ${out.rounds} rodadas; sem trava (controle): ${twice}`);
});
