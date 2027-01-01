/* Com as FIELD-A, B e C de verdade, lidas do git pelo SHA. Sem os commits no clone e sem rede, estes testes são pulados e dizem isso. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomWorld} from '../fixtures/sorteio.js';
import {DEFECTS} from '../fixtures/defeitos.js';
import {crossCheck, differences, escapes, sameGround} from '../src/compat.js';
import {openStudy} from '../src/study.js';
import {validateWorld} from '../index.js';
import {TARGETS} from '../src/export.js';
import {fresh} from './helpers.js';

let study = null;
let why = false;
try { study = await openStudy(); } catch (e) { why = 'FIELD-A, B e C fora de alcance: ' + e.message.split('\n')[0]; }
const opt = {skip: why};

test('o mesmo mundo passa pelas três e as respostas batem', opt, () => {
  const checks = crossCheck(fresh(), study);
  assert.equal(checks.length, 8);
  for (const c of checks) assert.ok(c.ok, c.title + ': ' + c.detail);
});

test('a comparação acusa quando a saída está errada', opt, () => {
  /* Sem isto, um "sim" do relatório não provaria nada. Cada caso muda o que um dos módulos responde. */
  const failed = (change) => crossCheck(fresh(), change).filter((c) => !c.ok).map((c) => c.id);
  const field = (wrap) => ({...study, b: {...study.b, createField: (o) => { const f = study.b.createField(o); return {...f, ...wrap(f)}; }}});
  assert.deepEqual(failed(field((f) => ({clearInteractionPath: () => true}))), ['alvos']);
  assert.ok(failed(field((f) => ({moveTo: (t) => { const r = f.moveTo(t); return t.x > 400 ? {...r, complete: false} : r; }}))).includes('mesmo-chao'));
  assert.deepEqual(failed({...study, b: {...study.b, createField: (o) => study.b.createField({...o, canPassQuestGate: () => true})}}), ['portas']);
  assert.deepEqual(failed({...study, a: {...study.a, buildDrawList: (o) => study.a.buildDrawList(o).reverse()}}), ['ordem']);
  assert.deepEqual(failed({...study, c: {...study.c, stepsOf: () => []}}), ['portoes']);
  assert.deepEqual(failed({...study, a: {...study.a, checkMap: () => { throw new Error('não'); }}}), ['a-aceita']);
});

test('as diferenças listadas aparecem mesmo ao rodar', opt, () => {
  const channel = fresh();
  DEFECTS.find((d) => d.name.startsWith('canal estreito')).change(channel);
  const rows = differences(fresh(), study, channel);
  assert.deepEqual(rows.filter((r) => r.seen === false).map((r) => r.topic), []);
  assert.ok(rows.filter((r) => r.seen === true).length >= 11);
});

test('a maioria dos estragos passaria calada pelas FIELD-A e B', opt, () => {
  const list = escapes(DEFECTS, fresh, study);
  const silent = list.filter((m) => !m.a && !m.b);
  assert.ok(silent.some((m) => m.codes.includes('wall-walkable')));
  assert.ok(silent.length > list.length / 2);
  /* E o contrário: tudo que elas recusam, o validador também recusa. */
  for (const m of list.filter((q) => q.a || q.b)) {
    const b = fresh();
    DEFECTS.find((d) => d.name === m.name).change(b);
    assert.equal(validateWorld(b).ok, false, m.name);
  }
});

test('40 mundos sorteados: mesma recusa e, célula por célula, o mesmo chão da FIELD-B', opt, () => {
  let same = 0;
  let refused = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const world = randomWorld(seed * 7, fresh());
    world.maps[0].entities = [];
    const mine = validateWorld(world).findings.some((f) => /^(stair-|safe-point-)/.test(f.code) && f.code !== 'stair-material');
    let result = null;
    try { result = sameGround(world, study.b); } catch (e) { assert.ok(mine, 'semente ' + seed + ': só a FIELD-B recusou: ' + e.message); refused++; continue; }
    assert.equal(mine, false, 'semente ' + seed + ': só o validador recusou');
    assert.deepEqual(result.wrong, [], 'semente ' + seed);
    same += result.count;
  }
  assert.ok(same > 10000 && refused < 10, same + ' células, ' + refused + ' recusas');
});

test('com corpos fora da malha, o validador nunca acha menos chão que o toque da FIELD-B', opt, () => {
  for (let seed = 1; seed <= 40; seed++) {
    const world = randomWorld(seed * 7, fresh());
    let result = null;
    try { result = sameGround(world, study.b); } catch { continue; }
    assert.deepEqual(result.wrong.filter((w) => !w.includes('validador true')), [], 'semente ' + seed);
  }
});

test('RELATORIO.md cita as versões estudadas', () => {
  const text = readFileSync(new URL('../RELATORIO.md', import.meta.url), 'utf8');
  for (const t of Object.values(TARGETS)) assert.ok(text.includes(t.sha), t.name);
});
