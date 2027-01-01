/* Conferência contra o motor real da D01-R1, num checkout de estudo à parte. Nada de lá é copiado nem alterado.
   Sem a variável, os testes daqui são pulados:
     git worktree add --detach /tmp/d01 f73045ad851c20696aa9008383534a79f467a6a8
     D01_CORE=/tmp/d01/prototypes/ilha/core node --test "prototypes/story/progression/tests/d01.test.js" */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {migrateFromV1} from '../index.js';
import {A, CATALOG, KEY, MemoryStorage, OLD_KEY, envelope, opened, questOf, v1Fixture, world} from './helpers.js';

const core = process.env.D01_CORE, options = {skip: core ? false : 'defina D01_CORE para rodar'};
const d01 = core ? await import(pathToFileURL(join(core, 'index.js'))) : null;
const FAROL = core ? JSON.parse(readFileSync(join(core, 'fixtures/ilha-farol.json'), 'utf8')) : null;
const NAMES = ['disponivel', 'em-andamento', 'pausada', 'pronta-para-receber', 'concluida', 'abandonada', 'segunda-tentativa'];
const openV1 = (storage) => { const {ok, reason, session} = d01.openQuestSession({storage, definition: FAROL, ...A, runId: 'run-a-1'}); assert.equal(ok, true, reason); return session; };
function toV1({eventId, runId, sequence, type, mapId, actorId, targetId, payload}) { return {eventId, runId, sequence, type, mapId, actorId, targetId, payload}; }
const migrate = (w) => migrateFromV1({storage: w.storage, locks: w.locks, catalog: CATALOG, ...A});
let seed = 1;
const random = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };

test('os saves de fixtures/v1 são aceitos pela D01-R1, e ela ainda abre a V1 depois da migração', options, async () => {
  for (const name of NAMES) {
    const w = world(); w.storage.map.set(OLD_KEY, JSON.stringify(v1Fixture(name)));
    const before = openV1(w.storage).snapshot();
    assert.equal((await migrate(w)).ok, true);
    assert.deepEqual(openV1(w.storage).snapshot(), before);
  }
});

test('leitor da V1: aceita e recusa exatamente o que a D01-R1 aceita e recusa (20.000 saves adulterados)', options, async () => {
  const values = [0, 1, 2, 3, 7, 8, -1, 1.5, null, true, false, '', 'x', 'run-a-1', 'run-a-2', 'pista', 'abandoned', 'completed', 'accepted', [], {}];
  const spots = (value, path = []) => (value && typeof value === 'object' ? Object.keys(value).flatMap((key) => [[...path, key], ...spots(value[key], [...path, key])]) : []);
  let accepted = 0;
  for (let n = 0; n < 20000; n++) {
    const save = v1Fixture(NAMES[random(NAMES.length)]);
    for (let times = 1 + random(2); times > 0; times--) {
      const all = spots(save), path = all[random(all.length)], parent = path.slice(0, -1).reduce((value, key) => value[key], save), key = path.at(-1);
      if (random(4) === 0) { if (Array.isArray(parent)) parent.splice(key, 1); else delete parent[key]; } else if (Array.isArray(parent) && random(4) === 0) parent.push(structuredClone(parent[key]));
      else parent[key] = structuredClone(values[random(values.length)]);
    }
    if (save.scope !== A.scope || !save.run || save.run.actorId !== A.actorId) continue;
    const w = world({storage: new MemoryStorage([[OLD_KEY, JSON.stringify(save)]])}), real = d01.validateSnapshot(save), mine = await migrate(w);
    const wanted = {undefined: true, 'corrupt-snapshot': 'v1-corrupt', 'future-version': 'v1-future-version'}[real.reason];
    if (real.ok) { accepted++; assert.ok(!['v1-corrupt', 'v1-future-version'].includes(mine.reason), JSON.stringify(save)); } else assert.equal(mine.reason, wanted, JSON.stringify(save));
  }
  assert.ok(accepted > 1000, 'aceitos: ' + accepted);
});

test('O Farol responde igual na V1 e na V2, fato por fato, com migração no meio (400 partidas)', options, async () => {
  const facts = ['accept', 'pista', 'peca-a', 'peca-b', 'peca-b:componente-dive', 'restaurar', 'relato', 'claim', 'pause', 'resume'];
  for (let n = 0; n < 400; n++) {
    const old = new MemoryStorage(), v1 = openV1(old), cut = random(25);
    let w = world(), v2 = opened(w.open());
    for (let move = 0; move < 40; move++) {
      if (move === cut && v1.snapshot().run.phase !== 'available') {
        w = world({storage: new MemoryStorage([...old.map])});
        assert.deepEqual(await migrate(w), {ok: true, status: 'imported'});
        v2 = opened(w.open());
      }
      const view = questOf(v2, 'ilha-farol'), next = view.acceptable ? 'accept' : view.rewardClaimable ? 'claim' : (view.steps.find((s) => s.status === 'available') || {id: 'resume'}).id;
      const event = {...envelope(v2, A, CATALOG, 'ilha-farol', random(2) ? next : facts[random(facts.length)]), runId: 'run-a-1'};
      if (random(8) === 0) event.mapId = 'vila-mares';
      const one = v1.dispatch(toV1(event)), two = await v2.dispatch(event);
      assert.deepEqual([two.ok, two.reason], [one.ok, one.reason], event.type + ' ' + event.targetId);
      assert.deepEqual(two.effects, one.effects);
      const a = v1.view(), b = questOf(v2, 'ilha-farol');
      assert.deepEqual([b.status, b.rewardClaimable, b.rewardClaimed, b.steps.map((s) => s.status)], [a.status, a.rewardClaimable, a.rewardClaimed, a.steps.map((s) => s.status)]);
    }
    assert.equal(w.storage.getItem(KEY) === null, v1.snapshot().run.phase === 'available');
  }
});
