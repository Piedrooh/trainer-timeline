import test from 'node:test';
import assert from 'node:assert/strict';
import {FORMATS, STATS, SYSTEMS, applyChange, blankRecord, checkFormat, defineFormat} from '../index.js';
import {MAX, change, open, six} from './helpers.js';

const apply = (record, over) => applyChange(record, change({rev: record.rev, ...over}));
const reason = (over, record = blankRecord()) => apply(record, over).reason;

test('EV: 252 passa, 253 não, em cada atributo', () => {
  for (const stat of STATS) {
    const ok = apply(blankRecord(), {values: {[stat]: 252}});
    assert.equal(ok.ok, true);
    assert.deepEqual(apply(ok.record, {values: {[stat]: 1}}), {ok: false, reason: 'stat-limit', stat, limit: 252});
    assert.equal(reason({values: {[stat]: 253}}), 'stat-limit');
  }
});

test('EV: 510 no total passa, 511 não, e a recusa não corta nem grava um pedaço', () => {
  const full = apply(blankRecord(), {type: 'set', values: six(252, 252, 6)});
  assert.equal(full.ok, true);
  assert.deepEqual(apply(full.record, {values: {speed: 1}}), {ok: false, reason: 'total-limit', limit: 510});
  assert.equal(reason({type: 'set', values: six(252, 252, 7)}), 'total-limit');
  assert.deepEqual(full.record.ev, [252, 252, 6, 0, 0, 0]);
});

test('Stat Points: 32 por atributo e 66 no total', () => {
  const full = apply(blankRecord(), {type: 'set', target: 'sp', values: six(32, 32, 2)});
  assert.equal(full.ok, true);
  assert.deepEqual(apply(full.record, {target: 'sp', values: {speed: 1}}), {ok: false, reason: 'total-limit', limit: 66});
  assert.deepEqual(apply(blankRecord(), {target: 'sp', values: {hp: 33}}), {ok: false, reason: 'stat-limit', stat: 'hp', limit: 32});
});

test('EV e Stat Points são separados: encher um não mexe no outro', async () => {
  const {session, go} = open();
  await go({type: 'set', values: six(252, 252, 6)});
  await go({type: 'set', target: 'sp', values: six(0, 0, 2, 32, 0, 32)});
  const t = session.training('a1b2c3d4');
  assert.deepEqual(t.ev, six(252, 252, 6));
  assert.deepEqual(t.sp, six(0, 0, 2, 32, 0, 32));
  assert.deepEqual(t.left, {ev: 0, sp: 0});
});

test('IV: de 0 a 31, os seis de uma vez', () => {
  for (const bad of [six(32), six(-1), six(1.5), six('31'), six(NaN), {hp: 31}, {...MAX, sorte: 1}, null, [31, 31, 31, 31, 31, 31]]) {
    assert.equal(reason({type: 'ivs', target: 'ivs', values: bad}), 'invalid-values');
  }
  assert.equal(apply(blankRecord(), {type: 'ivs', target: 'ivs', values: six()}).ok, true);
  assert.equal(apply(blankRecord(), {type: 'ivs', target: 'ivs', values: MAX}).ok, true);
});

test('números que estouram, quebrados, negativos ou de outro tipo são recusados', () => {
  for (const bad of [0, -0, -4, 0.5, NaN, Infinity, -Infinity, '4', null, true, [4], {valueOf: () => 4}, 2 ** 53, Number.MAX_VALUE, 4n]) {
    assert.equal(reason({values: {attack: bad}}), 'invalid-values', String(bad));
  }
  /* inteiro seguro, mas enorme: cai no limite, sem dar a volta */
  assert.equal(reason({values: {attack: Number.MAX_SAFE_INTEGER}}), 'stat-limit');
  assert.equal(reason({type: 'set', values: six(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)}), 'stat-limit');
  const some = apply(blankRecord(), {values: {attack: 4}}).record;
  assert.equal(reason({values: {attack: Number.MAX_SAFE_INTEGER}}, some), 'stat-limit');
});

test('atributo desconhecido, campo herdado e chave perigosa não entram', () => {
  for (const values of [{}, {sorte: 4}, {__proto__: {attack: 4}}, JSON.parse('{"__proto__": 4}'), {constructor: 4}, Object.create({attack: 4}), [4], null, 'attack',
    Object.defineProperty({}, 'attack', {get: () => 4, enumerable: true}), {attack: 4, [Symbol('x')]: 1}]) {
    assert.equal(reason({values}), 'invalid-values');
  }
  assert.equal({}.attack, undefined);
});

test('evento malformado é recusado sem lançar', () => {
  const good = change();
  const cases = [null, undefined, 1, 'x', [], {}, {...good, extra: 1}, {...good, eventId: ''}, {...good, eventId: 'a b'}, {...good, scope: 'a/b'}, {...good, scope: ''}, {...good, pokemonId: '__proto__'},
    {...good, pokemonId: 'constructor'}, {...good, pokemonId: 7}, {...good, rev: -1}, {...good, rev: 0.5}, {...good, type: 'toString'}, {...good, type: ['add']}, {...good, target: 'ivs'}, {...good, type: 'reset', target: 'ivs'},
    {...good, confirm: 1}, {...good, confirm: undefined}];
  for (const event of cases) assert.equal(applyChange(blankRecord(), event).reason, 'invalid-event');
  assert.equal(reason({type: 'reset', values: six()}), 'invalid-values');
  for (const values of [[], ['sorte'], ['hp', 'hp'], 'hp', {hp: 1}, null, [, 'hp']]) assert.equal(reason({type: 'hyper', target: 'hyper', values}), 'invalid-values');
});

test('formato mais apertado avisa o que passa, e o treino guardado fica inteiro', async () => {
  const tight = defineFormat({...FORMATS['serie-nv50'], id: 'teste-apertado', ivs: 'max', hyper: false, points: {system: 'ev', perStat: 100, total: 200}, source: 'inventado para o teste'});
  const {session, go} = open();
  await go({type: 'set', values: six(252, 4)});
  const before = session.training('a1b2c3d4');
  assert.deepEqual(checkFormat(tight, before), {ok: false, problems: [
    {code: 'stat-limit', stat: 'hp', value: 252, limit: 100}, {code: 'total-limit', value: 256, limit: 200}]});
  assert.deepEqual(session.training('a1b2c3d4'), before);
});

test('formato: nenhum passa do limite do sistema, e todo limite tem fonte', () => {
  for (const format of Object.values(FORMATS)) {
    assert.ok(Object.isFrozen(format) && format.source);
    if (format.points) assert.ok(format.points.perStat <= SYSTEMS[format.points.system].perStat && format.points.total <= SYSTEMS[format.points.system].total);
  }
  const base = {...FORMATS['serie-nv50']}, champions = {...FORMATS['champions-nv50']};
  for (const over of [{source: ''}, {level: 0}, {level: 101}, {level: 50.5}, {id: 'A'}, {name: ' '}, {ivs: 'max'}, {ivs: 'tanto-faz'}, {formula: 'outra'}, {hyper: 1}, {fixedHpAsBase: 0}, {bonus: 1}, {points: 5},
    {points: {system: 'ev', perStat: 253, total: 510}}, {points: {system: 'ev', perStat: 252, total: 511}}, {points: {system: 'sp', perStat: 32, total: 66}}, {points: {system: 'toString', perStat: 1, total: 1}}]) {
    assert.throws(() => defineFormat({...base, ...over}), /invalid-format/, JSON.stringify(over));
  }
  for (const over of [{level: 100}, {ivs: 'own'}, {points: {system: 'ev', perStat: 1, total: 1}}]) assert.throws(() => defineFormat({...champions, ...over}), /invalid-format/);
  assert.throws(() => defineFormat(null), /invalid-format/);
});
