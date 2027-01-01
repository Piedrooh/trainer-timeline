import test from 'node:test';
import assert from 'node:assert/strict';
import {CODES, validateWorld} from '../index.js';
import {DEFECTS} from '../fixtures/defeitos.js';
import {check, codesOf, freeze, fresh} from './helpers.js';

test('o mundo de prova passa sem erro e sem alerta', () => {
  const r = check();
  assert.deepEqual(r.findings, []);
  assert.equal(r.ok, true);
});

test('conferir não muda o mundo, e a resposta é sempre a mesma', () => {
  const b = freeze(fresh());
  assert.deepEqual(validateWorld(b), validateWorld(b));
});

for (const d of DEFECTS) test('estrago: ' + d.name, () => {
  const r = check(d.change);
  assert.deepEqual(codesOf(r), [...d.codes].sort(), r.findings.map((f) => f.code + ' ' + f.where + ' ' + f.message).join('\n'));
  assert.equal(r.ok, !r.findings.some((f) => f.severity === 'erro'));
  for (const f of r.findings) {
    assert.ok(f.message && f.fix, f.code);
    assert.equal(f.kind, CODES[f.code].kind);
  }
});

test('todo código tem pelo menos um estrago que o provoca', () => {
  const seen = new Set(DEFECTS.flatMap((d) => d.codes));
  assert.deepEqual(Object.keys(CODES).filter((c) => !seen.has(c)), []);
});

test('o aviso diz onde está o problema', () => {
  const at = (name) => check(DEFECTS.find((d) => d.name === name).change).findings[0];
  assert.deepEqual(at('buraco na rocha: pintada e livre'), {...at('buraco na rocha: pintada e livre'), mapId: 'vale-prova', where: 'terra', at: {cx: 8, cy: 1}});
  assert.equal(at('entidade sem role').where, 'entities[1].role');
  assert.match(at('entidade sem role').message, /placa/);
  assert.match(at('linha curta na colisão').message, /linha 4 tem 3 letras em vez de 30/);
});

test('mapa ilegível não gera suspeita sobre os outros', () => {
  const r = check((b) => { b.maps[1].grids.level[0] = '0'; });
  assert.deepEqual(codesOf(r), ['grid-size']);
});

test('documento que nem é objeto é recusado sem quebrar', () => {
  for (const junk of [null, 7, 'mapa', [], {}]) {
    const r = check((b) => { b.maps[1] = junk; });
    assert.equal(r.ok, false);
    assert.ok(r.findings.length > 0);
    const w = validateWorld({...fresh(), world: junk});
    assert.equal(w.ok, false);
  }
});

test('nenhum campo trocado por lixo derruba o validador', () => {
  /* Troca cada valor do mapa e do mundo, um por vez, por coisas erradas. Pode recusar ou aceitar, mas nunca lançar. */
  const paths = [];
  const walk = (v, path) => {
    if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (Array.isArray(v) && Number(k) > 1) continue; walk(v[k], [...path, k]); }
    if (path.length) paths.push(path);
  };
  const base = fresh();
  walk({world: base.world, art: base.art, maps: [base.maps[1]]}, []);
  let count = 0;
  for (const path of paths.filter((p) => p.length > 1)) for (const junk of [null, -1, 1.5, '', 'x', [], {}]) {
    const b = structuredClone(base);
    if (path[0] === 'maps') path[1] = '1';
    const key = path.at(-1);
    const owner = path.slice(0, -1).reduce((o, k) => o[k], b);
    owner[key] = junk;
    try { validateWorld(b); } catch (e) { assert.fail(path.join('.') + ' = ' + JSON.stringify(junk) + ': ' + e.stack); }
    count++;
  }
  assert.ok(count > 1000, String(count));
});
