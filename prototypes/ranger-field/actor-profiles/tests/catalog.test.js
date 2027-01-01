import assert from 'node:assert/strict';
import test from 'node:test';
import {ProfileError, createCatalog, createTelemetry, ranchRadius} from '../index.js';
import {catalog, gameGroundFlyers, gameRuler, json, siteData} from './helpers.js';

const SPECIES = json('especies.json');
const SINGLES = json('avulsas.json');
const keyOf = (e) => e[0] + (e[6] ? '/' + e[6] : '');
const deepFrozen = (o) => o === null || typeof o !== 'object' || (Object.isFrozen(o) && Object.values(o).every(deepFrozen));

test('as 1.083 espécies e formas do cadastro resolvem: 1.042 com folha própria e 41 na reserva', () => {
  const telemetry = createTelemetry();
  const c = catalog({telemetry});
  assert.equal(c.keys().length, SPECIES.length);
  for (const key of c.keys()) {
    const p = c.resolve(key);
    assert.equal(p.key, key);
    assert.ok(p.registered && p.name, key);
    for (const n of [p.body.lw, p.body.ch, p.body.k, p.body.width, p.body.height, p.ranch.radius, p.ranch.reach]) assert.ok(Number.isFinite(n) && n > 0, key);
    assert.ok(deepFrozen(p), key);
    assert.equal(p.reasons.length === 0, p.status === 'real', key);
  }
  const r = telemetry.report();
  assert.equal(r.total, 1083);
  assert.deepEqual(r.status, {real: 1042, partial: 0, fallback: 41});
  assert.deepEqual(Object.fromEntries(Object.entries(r.reasons).map(([k, v]) => [k, v.count])),
    {'form-without-sheet': 1, 'species-without-sheet': 32, 'species-without-walk': 8});
  assert.deepEqual(r.reasons['form-without-sheet'].keys, ['618/0001']);
});

test('quem tem folha no cadastro do site é exatamente quem não cai na reserva', () => {
  const c = catalog();
  for (const e of SPECIES) assert.equal(c.resolve(keyOf(e)).status === 'real', (e[5] & 1) === 1 || keyOf(e) in SINGLES, keyOf(e));
});

test('o tamanho é o do rancho: mesma régua, mesmas exceções, folha avulsa com a escala dela', () => {
  const c = catalog();
  for (const e of SPECIES) {
    const key = keyOf(e);
    const {body, ranch, source} = c.resolve(key);
    const want = key in SINGLES ? SINGLES[key].k : key === '26' ? 1.1 : key === '149' ? 1.5 : gameRuler(e[3] / 10, body.ch);
    assert.equal(body.k, want, key);
    assert.equal(ranch.radius, Math.max(4, body.lw * body.k * .32), key);
    assert.equal(ranch.reach, Math.max(22, body.lw * body.k * .95), key);
    if (key in SINGLES) assert.deepEqual([source.body, body.lw, body.ch], ['single', SINGLES[key].lw, SINGLES[key].ch]);
  }
});

test('a lista de Voadores que só andam é a do site', () => {
  const c = catalog();
  for (const e of SPECIES.filter((s) => s[2].includes('flying'))) {
    const p = c.resolve(keyOf(e));
    if (p.status !== 'real') assert.equal(p.locomotion.fly, null, 'a reserva não ganha voo');
    else assert.equal(p.locomotion.fly === null, e[0] in gameGroundFlyers || keyOf(e) === '145/0001', keyOf(e));
  }
  for (const e of SPECIES.filter((s) => !s[2].includes('flying'))) assert.equal(c.resolve(keyOf(e)).locomotion.fly, null, keyOf(e));
});

test('nado vem do tipo Água ou de folha própria, e lava só de folha própria', () => {
  const c = catalog();
  for (const e of SPECIES) {
    const l = c.resolve(keyOf(e)).locomotion;
    assert.equal(l.swim !== null, e[2].includes('water'), keyOf(e));
    assert.equal(l.lava !== null, keyOf(e) === '324', keyOf(e));
  }
});

test('formas que só a biblioteca tem saem como parciais, com a escala que o rancho daria', () => {
  const c = catalog();
  const keys = c.unlisted();
  assert.equal(keys.length, 686);
  for (const key of keys) {
    const p = c.resolve(key);
    assert.deepEqual([p.status, p.registered, p.reasons[0], p.source.body], ['partial', false, 'unlisted-form', 'library'], key);
    assert.equal(p.body.k, p.key.startsWith('149/') ? 1.5 : 1.1, key);
  }
});

test('shiny usa a medida da folha shiny só quando ela existe e é diferente', () => {
  const c = catalog();
  const {shiny} = siteData().bodies;
  for (const e of SPECIES) {
    const key = keyOf(e);
    const [a, b] = [c.resolve(key), c.resolve({dex: e[0], fm: e[6] ?? '', shiny: true})];
    if (shiny[key] && e[5] & 4) assert.deepEqual([b.body.lw, b.body.ch], shiny[key], key);
    else assert.deepEqual(b.body, a.body, key);
  }
});

test('o perfil não carrega velocidade, Nature, apelido nem ID', () => {
  const p = catalog().resolve({dex: 6, id: 'x-abc', nature: 'Jolly', apelido: 'Teste', speed: 9});
  assert.doesNotMatch(JSON.stringify(p), /speed|veloc|nature|jolly|teste|x-abc/i);
});

test('mesma pergunta, mesma resposta, sem depender da ordem nem do que foi perguntado antes', () => {
  const a = catalog();
  const b = catalog();
  const keys = a.keys();
  const first = keys.map((k) => JSON.stringify(a.resolve(k)));
  const back = [...keys].reverse().map((k) => JSON.stringify(b.resolve(k))).reverse();
  assert.deepEqual(back, first);
  assert.deepEqual(keys.map((k) => JSON.stringify(a.resolve(k))), first);
});

test('dados impossíveis são recusados na montagem', () => {
  const bad = (change, code) => {
    const d = siteData();
    const options = change(d) ?? {};
    assert.throws(() => createCatalog(d, options), (e) => e instanceof ProfileError && e.code === code, code);
  };
  bad((d) => { delete d.bodies; }, 'bad-data');
  bad((d) => { d.species = null; }, 'bad-data');
  bad((d) => { d.species.push(d.species[0]); }, 'duplicate-species');
  bad((d) => { d.species[0][3] = 0; }, 'bad-species');
  bad((d) => { d.bodies.bodies['1'][0] = 0; }, 'bad-body');
  bad((d) => { d.singles['520'].k = NaN; }, 'bad-sheet');
  bad(() => ({overrides: {99999: {collision: {use: 'legacy'}}}}), 'bad-override');
  bad(() => ({overrides: {6: {collision: {use: 'circle', radius: 65}}}}), 'bad-collision');
  bad(() => ({collision: {use: 'quadrado'}}), 'bad-collision');
  assert.throws(() => createCatalog(), {code: 'bad-data'});
});

test('a meia largura nunca desce do mínimo do rancho', () => {
  assert.equal(ranchRadius(1, 1), 4);
  assert.equal(ranchRadius(100, 1), 32);
});
