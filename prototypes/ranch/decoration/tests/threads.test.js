import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

/* O que saiu errado numa rodada: peça perdida, ID repetido, comemoração em dobro, save estragado. */
function faults({tabs, save}) {
  const placed = tabs.flatMap((tab) => tab.placed), list = [];
  if (tabs.some((tab) => tab.broken)) list.push('sessão parou');
  if (new Set(placed).size !== placed.length) list.push('ID repetido');
  if (tabs.reduce((sum, tab) => sum + tab.unlocked, 0) !== 1) list.push('desbloqueio em dobro');
  try {
    const state = JSON.parse(save);
    if (state.placements.length !== placed.length) list.push('peça perdida');
    if (state.placements.filter((piece) => piece.itemId === 'luminaria-maritima').length !== 1) list.push('luminária em dobro ou perdida');
    if (new Set(state.placements.map((piece) => piece.x)).size !== state.placements.length) list.push('vaga em dobro');
    if (state.revision !== placed.length + 1) list.push('gravação perdida');
  } catch { list.push('save estragado'); }
  return list;
}

test('4 threads decorando a mesma conta: com trava nada se perde nem dobra; sem trava, o controle quebra', () => {
  const {locked, free} = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('./threads.js', import.meta.url))], {encoding: 'utf8', maxBuffer: 1 << 26, timeout: 120000}));
  assert.deepEqual(locked.flatMap(faults), []);
  assert.equal(locked.reduce((sum, round) => sum + round.overlaps, 0), 0);
  const refusals = locked.flatMap((round) => round.tabs).reduce((sum, tab) => sum + Object.values(tab.refused).reduce((a, b) => a + b, 0), 0);
  const broken = free.filter((round) => faults(round).length).length;
  assert.ok(refusals > 0 && broken > 0, 'a corrida precisa ser uma corrida');
  console.log('threads: ' + locked.length + ' rodadas com trava, 0 com defeito, ' + refusals + ' disputas recusadas; controle sem trava: ' + broken + ' de ' + free.length + ' com defeito');
});
