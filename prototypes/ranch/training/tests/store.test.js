import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORY_LIMIT, SAVE_VERSION, openTraining, storageKey} from '../index.js';
import {A, B, MAX, MemoryLocks, MemoryStorage, cards, change, confirmed, open, six} from './helpers.js';

const ID = cards.faisca.id, KEY = storageKey(A);
const tryOpen = (raw, scope = A) => { const storage = new MemoryStorage(); storage.data.set(storageKey(scope), raw); return {storage, result: openTraining({storage, locks: new MemoryLocks(), scope})}; };
async function saved() {
  const {session, storage, go} = open();
  await go({type: 'ivs', target: 'ivs', values: MAX});
  await go({type: 'set', values: six(252, 4)});
  await confirmed(session, {type: 'reset', values: null});
  await go({target: 'sp', values: {speed: 32}});
  return {session, storage, go, save: JSON.parse(storage.getItem(KEY))};
}

test('abrir não grava, e o treino volta igual ao reabrir', async () => {
  const empty = open();
  assert.equal(empty.storage.writes, 0);
  assert.deepEqual(empty.session.trained(), []);
  const {session, storage} = await saved();
  assert.deepEqual(open(A, storage).session.training(ID), session.training(ID));
});

test('conta A e conta B: chaves separadas, e evento de uma não entra na outra', async () => {
  const a = open(A), b = open(B, a.storage, a.locks);
  await a.go({values: {attack: 100}});
  await b.go({values: {speed: 8}});
  assert.deepEqual(a.session.training(ID).ev, six(0, 100));
  assert.deepEqual(b.session.training(ID).ev, six(0, 0, 0, 0, 0, 8));
  const before = [...a.storage.data];
  assert.equal((await b.session.dispatch(change({scope: A, rev: 1}))).reason, 'scope-mismatch');
  assert.equal(b.session.preview(change({scope: A, rev: 1})).reason, 'scope-mismatch');
  assert.deepEqual([...a.storage.data], before);
  assert.deepEqual([...a.storage.data.keys()], [storageKey(A), storageKey(B)]);
  /* save da A copiado para a chave da B */
  assert.equal(tryOpen(a.storage.getItem(KEY), B).result.reason, 'scope-mismatch');
});

test('save de versão futura, hipotético: não abre e não é tocado, mesmo com a sessão já aberta', async () => {
  const {session, storage, save, go} = await saved();
  const future = JSON.stringify({...save, version: SAVE_VERSION + 1, novidade: {algo: 1}});
  assert.deepEqual(tryOpen(future).result, {ok: false, reason: 'future-version', version: SAVE_VERSION + 1});
  storage.data.set(KEY, future);
  const writes = storage.writes;
  assert.equal((await go({values: {attack: 4}})).reason, 'future-version');
  assert.equal(session.refresh().reason, 'future-version');
  assert.equal(storage.getItem(KEY), future);
  assert.equal(storage.writes, writes);
});

test('save corrompido: não abre e não é sobrescrito', async () => {
  const {save} = await saved();
  const edit = (fn) => { const s = structuredClone(save); fn(s.pokemon[ID], s); return JSON.stringify(s); };
  const cases = {
    texto: '{', vazio: '', nulo: 'null', lista: '[]', semVersao: '{}', versaoZero: edit((r, s) => { s.version = 0; }), versaoTexto: edit((r, s) => { s.version = '1'; }), campoExtra: edit((r, s) => { s.x = 1; }),
    idPerigoso: JSON.stringify(save).replace(ID, '__proto__'), semCampo: edit((r) => { delete r.hyper; }), campoNoRegistro: edit((r) => { r.bonus = 5; }),
    evAlto: edit((r) => { r.ev = [253, 0, 0, 0, 0, 0]; }), evTotal: edit((r) => { r.ev = [252, 252, 252, 0, 0, 0]; }), evTrocado: edit((r) => { r.ev = [4, 0, 0, 0, 0, 0]; }), spTrocado: edit((r) => { r.sp[5] = 31; }),
    ivAlto: edit((r) => { r.ivs[0] = 32; }), ivSumiu: edit((r) => { r.ivs = null; }), hyperSolto: edit((r) => { r.hyper[0] = 1; }), hyperDois: edit((r) => { r.hyper[0] = 2; }), linhaCurta: edit((r) => { r.ev.pop(); }),
    revisao: edit((r) => { r.rev = 9; }), revisaoZero: edit((r) => { r.rev = 0; r.history = []; }), historicoSumiu: edit((r) => { r.history.shift(); }), historicoTrocado: edit((r) => { r.history[2].before[0] = 248; }),
    eventoRepetido: edit((r) => { r.history[1].eventId = r.history[0].eventId; }), tipoErrado: edit((r) => { r.history[1].type = 'hyper'; }), eventoRuim: edit((r) => { r.history[1].eventId = 'a b'; }), campoNoHistorico: edit((r) => { r.history[1].x = 1; }), resultadoNulo: edit((r) => { r.history[0].after = null; })
  };
  for (const [name, raw] of Object.entries(cases)) {
    const {storage, result} = tryOpen(raw);
    assert.deepEqual(result, {ok: false, reason: 'corrupt-save'}, name);
    assert.equal(storage.getItem(KEY), raw);
    assert.equal(storage.writes, 0);
  }
  assert.equal(tryOpen(JSON.stringify(save)).result.ok, true);
});

test('histórico cheio: continua conferindo, e um valor que não bate é recusado', async () => {
  const {storage, go} = open();
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) await go({values: {attack: 4}});
  const save = JSON.parse(storage.getItem(KEY));
  assert.equal(tryOpen(JSON.stringify(save)).result.ok, true);
  save.pokemon[ID].ev[1] -= 4;
  assert.equal(tryOpen(JSON.stringify(save)).result.reason, 'corrupt-save');
});

test('duas abas ao mesmo tempo: uma entra, a outra recebe stale-revision, e nada se perde', async () => {
  const one = open(), two = open(A, one.storage, one.locks);
  const results = await Promise.all([one, two].map(({session}) => session.dispatch(change({values: {attack: 200}}))));
  assert.deepEqual(results.map((r) => r.reason ?? 'ok'), ['ok', 'stale-revision']);
  assert.deepEqual(two.session.training(ID).ev, six(0, 200));
  /* Pokémon diferentes não disputam */
  const other = await Promise.all([one.go({pokemonId: 'p1'}), two.go({pokemonId: 'p2'})]);
  assert.ok(other.every((r) => r.ok));
  assert.deepEqual(open(A, one.storage).session.trained().sort(), [ID, 'p1', 'p2'].sort());
});

test('confirmação pedida numa aba não vale se a outra mudou o treino', async () => {
  const one = open(), two = open(A, one.storage, one.locks);
  await one.go({values: {attack: 100}});
  const event = change({rev: 1, type: 'reset', values: null});
  const {confirm} = one.session.preview(event);
  two.session.refresh();
  await two.go({values: {speed: 100}});
  assert.equal((await one.session.dispatch({...event, confirm})).reason, 'stale-revision');
  assert.deepEqual(one.session.training(ID).ev, six(0, 100, 0, 0, 0, 100));
});

test('sem trava não grava', async () => {
  const storage = new MemoryStorage();
  for (const locks of [undefined, null, {}, {request: (n, o, task) => task(null)}, {request: () => Promise.reject(new Error('x'))}, {request: () => { throw new Error('x'); }}]) {
    const {session} = openTraining({storage, locks, scope: A});
    assert.equal((await session.dispatch(change())).reason, 'lock-unavailable');
  }
  assert.equal(storage.writes, 0);
});

test('armazenamento que falha: diz o motivo, e o que estava salvo continua', async () => {
  const {storage, session, go} = await saved();
  const raw = storage.getItem(KEY), setItem = storage.setItem;
  const now = session.training(ID);
  storage.setItem = () => { throw new Error('cheio'); };
  assert.equal((await go({values: {attack: 4}})).reason, 'write-failed');
  storage.setItem = () => {};
  assert.equal((await go({values: {attack: 4}})).reason, 'write-failed');
  assert.equal(storage.getItem(KEY), raw);
  assert.deepEqual(session.training(ID), now);
  /* gravou, mas avisou erro: vale a releitura */
  storage.setItem = (key, text) => { storage.data.set(key, text); throw new Error('tarde'); };
  assert.equal((await go({values: {attack: 4}})).ok, true);
  storage.setItem = (key) => { storage.data.set(key, 'outra coisa'); };
  assert.equal((await go({values: {attack: 4}})).reason, 'write-conflict');
  storage.setItem = setItem;
  const blocked = {getItem: () => { throw new Error('bloqueado'); }, setItem: () => {}};
  assert.equal(openTraining({storage: blocked, locks: new MemoryLocks(), scope: A}).reason, 'storage-unavailable');
});

test('gravou e a confirmação se perdeu: repetir o mesmo evento não dobra o treino', async () => {
  const {storage, session} = open();
  const event = change({values: {attack: 100}}), getItem = storage.getItem;
  let reads = 0;
  storage.getItem = function (key) { if (++reads === 2) throw new Error('caiu'); return getItem.call(this, key); };
  assert.equal((await session.dispatch(event)).reason, 'write-unconfirmed');
  storage.getItem = getItem;
  assert.equal((await session.dispatch(event)).reason, 'already-applied');
  assert.deepEqual(session.training(ID).ev, six(0, 100));
});

test('montagem inválida volta com motivo', () => {
  const storage = new MemoryStorage();
  assert.equal(openTraining().reason, 'invalid-scope');
  for (const scope of ['', 'a/b', '.', '..', 5, 'x'.repeat(129)]) assert.equal(openTraining({storage, scope}).reason, 'invalid-scope');
  assert.equal(openTraining({scope: A}).reason, 'storage-unavailable');
});

test('evento estranho numa sessão volta com motivo', async () => {
  const {session, storage} = open();
  for (const event of [null, undefined, 5, {}, () => {}, {scope: A}, {...change(), values: {attack: () => 4}}]) {
    assert.equal((await session.dispatch(event)).reason, 'invalid-event');
    assert.equal(session.preview(event).ok, false);
  }
  assert.equal(storage.writes, 0);
});

test('tamanho: mil Pokémon com o histórico cheio cabem, e passar do teto recusa sem perder nada', async () => {
  const {storage, go, session} = open();
  const uuid = (i) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
  await go({type: 'ivs', target: 'ivs', values: MAX});
  await go({type: 'hyper', target: 'hyper', values: ['hp']});
  /* vai e volta entre duas distribuições grandes, o pior caso do histórico */
  for (let i = 0; i < HISTORY_LIMIT; i++) await confirmed(session, {eventId: uuid(i), type: 'set', values: i % 2 ? six(100, 100, 100, 100, 110) : six(110, 100, 100, 100, 100)});
  const save = JSON.parse(storage.getItem(KEY)), record = save.pokemon[ID];
  const fill = (n) => { save.pokemon = Object.fromEntries(Array.from({length: n}, (_, i) => [String(i).padStart(32, 'f'), record])); return JSON.stringify(save); };
  const raw = fill(1000), each = Math.round(raw.length / 1000);
  assert.ok(raw.length < 2000000, each + ' letras por Pokémon');
  assert.equal(tryOpen(raw).result.ok, true);
  let n = Math.floor(2000000 / each); while (fill(n).length > 2000000) n--;
  const big = fill(n); storage.data.set(KEY, big);
  session.refresh();
  assert.equal((await go({pokemonId: 'mais-um', values: {attack: 4}})).ok || storage.getItem(KEY) === big, true);
  storage.data.set(KEY, big); session.refresh();
  let reason, tries = 0;
  while (!reason && tries++ < 20) reason = (await go({pokemonId: 'extra-' + tries, values: {attack: 4}})).reason;
  assert.equal(reason, 'save-too-large');
  assert.equal(open(A, storage).session.trained().length, n + tries - 1);
  console.log(`# ${each} letras por Pokémon no pior caso; ${n} cabem em 2 milhões`);
});
