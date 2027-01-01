/* Muitas partidas aleatórias, com recargas, falhas de escrita e duas abas. Semente fixa: falhou, repete igual. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {load, openQuestSession, restartQuestSession, validateSnapshot} from '../index.js';
import {A, FACT, FAROL, FULL, MemoryStorage, envelope} from './helpers.js';

function seeded(seed) {   /* mulberry32 */
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('2.000 partidas aleatórias nunca pagam duas vezes nem perdem progresso salvo', () => {
  let finished = 0, accepted = 0, abandoned = 0, conflicts = 0, writeFailures = 0, repeated = 0;
  for (let game = 1; game <= 2000; game++) {
    const random = seeded(game), pick = (list) => list[Math.floor(random() * list.length)];
    const storage = new MemoryStorage(), set = storage.setItem;
    storage.setItem = function (key, value) { if (random() < 0.05) throw new Error('cota'); set.call(this, key, value); };
    let paid = 0, run = 1, id = 0;
    const open = () => openQuestSession({storage, definition: FAROL, ...A}).session;
    const tabs = [open(), open()];
    for (let i = 0; i < 60; i++) {
      const tab = random() < 0.85 ? 0 : 1;
      if (random() < 0.15) tabs[tab] = open();
      const next = FULL[Math.min(FULL.length - 1, tabs[tab].snapshot().progress.length + (tabs[tab].view().status === 'available' ? 0 : 1))];
      const fact = random() < 0.6 ? next : pick(Object.keys(FACT).filter((f) => f !== 'abandon' || random() < 0.2));
      const event = envelope(tabs[tab], fact, game % 2 ? {eventId: 'jogo-' + game + '-' + ++id} : {});   /* metade dos jogos com ID determinístico */
      if (random() < 0.05) event.mapId = 'ruinas-guardiao';
      if (random() < 0.05) event.sequence += pick([-1, 1, 3]);
      const before = load(storage, A.scope).snapshot, result = tabs[tab].dispatch(event), after = load(storage, A.scope).snapshot;
      if (result.ok) {
        accepted++;
        assert.deepEqual(after, tabs[tab].snapshot());
        paid += result.effects.filter((e) => e.type === 'rewardGranted').length;
      } else {
        assert.deepEqual(after, before);
        assert.deepEqual(result.effects, []);
        if (result.reason === 'write-failed') writeFailures++;
        if (result.reason === 'already-committed') { repeated++; assert.deepEqual(tabs[tab].snapshot(), after); }
        if (/stale-snapshot|diverged|conflict|regression/.test(result.reason)) conflicts++;
      }
      if (after) { assert.equal(validateSnapshot(after).ok, true); assert.equal(after.ledger.length, paid); }
      if (after && after.run.phase === 'abandoned' && random() < 0.5) {
        const again = restartQuestSession({storage, definition: FAROL, ...A, runId: 'run-a-' + ++run});
        assert.equal(again.ok, true, again.reason);
        tabs[tab] = again.session; abandoned++;
      }
    }
    assert.ok(paid <= 1);
    finished += paid;
  }
  /* o sorteio precisa ter mesmo passado por tudo */
  for (const [name, count] of Object.entries({finished, accepted, abandoned, conflicts, writeFailures, repeated})) assert.ok(count > 100, name + ': ' + count);
});

test('o motor não conhece tela, rede, relógio, sorteio nem storage real', () => {
  const dir = new URL('../src/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /\b(window|document|navigator|localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|firebase|Date|Math\.random|setTimeout|eval|Function)\b/, file);
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\//, file);
  }
});
