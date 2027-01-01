/* Contas de borda que os testes maiores não pegavam quando o código era estragado de propósito. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {ProfileError, checkDoor, checkSpot, circleJudge, companionFootprint, createCatalog, createTelemetry, planBodyChange, rulerScale, speciesKey} from '../index.js';
import {catalog, gameRuler, json, needs, pinned, siteData, slice} from './helpers.js';

const D = pinned('geometry');
const c = catalog();

test('quem vai na proa da lancha é quem o rancho deixa', () => {
  const cabe = new Function(slice('  function cabe(W){var k=W.m.k||1;', '  function assento()') + ';return cabe;')();
  const bow = (lw, ch, k) => c.resolve({dex: 1, live: {lw, ch, k}}).companion;
  for (const key of c.keys()) {
    const {body, companion} = c.resolve(key);
    assert.deepEqual(companion, {follows: true, boat: cabe({m: body}) ? 'bow' : 'shore'}, key);
  }
  assert.deepEqual([bow(32.5, 42.5, 1).boat, bow(32.6, 42.5, 1).boat, bow(32.5, 42.6, 1).boat, bow(20, 20, 2).boat], ['bow', 'shore', 'shore', 'shore']);
});

test('a régua é a do rancho também nas dobras e nos limites', () => {
  for (const ch of [1, 15, 20, 31, 46, 90]) for (let dm = 0; dm <= 210; dm++) assert.equal(rulerScale(dm / 10, ch), gameRuler(dm / 10, ch));
});

test('guarda o que existe, por forma, cor e habitat, sem misturar; o inventado não fica', () => {
  assert.equal(c.resolve(25), c.resolve('0025'));
  assert.equal(c.resolve(514), c.resolve(514));
  assert.equal(c.resolve('128/0003'), c.resolve('128/0003'));
  assert.notEqual(c.resolve(9999), c.resolve(9999));
  for (const habitat of ['lago', 'campo', undefined]) {
    for (const shiny of [true, false]) {
      for (const dex of [129, 502, 7, 395]) {
        const p = c.resolve({dex, habitat, shiny});
        assert.deepEqual([p.key, p.locomotion.home], [String(dex), habitat === 'lago' ? 'water' : 'land']);
        assert.deepEqual([p.body.lw, p.body.ch], dex === 502 && shiny ? [15, 22] : [c.resolve(dex).body.lw, c.resolve(dex).body.ch]);
      }
    }
  }
  const live = c.resolve({dex: 25, live: {lw: 50, ch: 50, k: 1}});
  assert.deepEqual([live.body.lw, c.resolve(25).body.lw === 50], [50, false]);
  assert.deepEqual(c.library, {name: 'PMDCollab/SpriteCollab', sha: siteData().bodies.sha});
});

test('shiny com medida própria: a escala sai da altura dela, e só com folha shiny no cadastro', () => {
  const e = json('especies.json').find((s) => s[0] === 502);
  assert.equal(c.resolve({dex: 502, shiny: true}).body.k, gameRuler(e[3] / 10, 22));
  const other = json('especies.json').find((s) => s[0] === 774);
  assert.equal(c.resolve({dex: 774, shiny: true}).body.k, gameRuler(other[3] / 10, 21));
  const d = siteData();
  d.species = d.species.map((s) => (s[0] === 502 ? [...s.slice(0, 5), 3] : s));
  assert.deepEqual([createCatalog(d).resolve({dex: 502, shiny: true}).body.lw, c.resolve(502).body.lw], [14, 14]);
  assert.equal(c.resolve({dex: 802, fm: '0001', shiny: true}).body.lw, 15, 'forma fora do cadastro');
});

test('forma desconhecida de espécie sem folha: os dois motivos, e a altura da espécie', () => {
  const p = c.resolve('514/0001');
  assert.deepEqual([[...p.reasons], p.body.k, p.registered], [['unknown-form', 'species-without-sheet'], c.resolve(514).body.k, false]);
  assert.deepEqual([...c.resolve('9999/0001').reasons], ['unknown-species']);
});

test('morador inteiro: voo com folha própria ou de andar; folha ruim perde só o pé', () => {
  const live = {lw: 20, ch: 30, k: 1.5, w: [40, 48, 1, [1], [3, 4, 3, 4, 3, 4, 3, 4], 0]};
  const fly = (o) => c.resolve({dex: 25, live: {...live, ...o}}).locomotion.fly;
  assert.deepEqual([fly({}), fly({v: 1}), fly({v: 1, f: [1]})], [null, 'walk-sheet', 'own-sheet']);
  const p = c.resolve({dex: 25, live});
  assert.deepEqual([p.body.width, p.body.height, {...p.source}], [30, 45, {body: 'live', scale: 'live', sheetKey: '25'}]);
  const bad = c.resolve({dex: 25, live: {...live, w: 3}});
  assert.deepEqual([bad.body.lw, bad.anchor.frame], [20, c.resolve(25).anchor.frame]);
  assert.deepEqual([...c.resolve({dex: 25, live: {...live, w: null}}).reasons], []);
  assert.deepEqual([...c.resolve({dex: 25, live: null}).reasons], []);
  const nobody = c.resolve({live});
  assert.deepEqual([nobody.status, nobody.key, nobody.locomotion.walk, nobody.body.lw, [...nobody.reasons]], ['real', null, 'sheet', 20, ['bad-key']]);
  for (const o of [{lw: 1e200, ch: 1, k: 1e200}, {lw: 1, ch: 1e200, k: 1e200}]) assert.deepEqual([...c.resolve({dex: 25, live: o}).reasons], ['bad-live-body']);
});

test('a versão do corpo é um texto fixo, e cada parte dela conta', () => {
  assert.equal(c.resolve(129).bodyVersion, 'v1|129|26x19@1.56|sheet.waterline.-.-.land|f5_5_4_2');
  assert.equal(c.resolve({dex: 129, collision: {use: 'circle', radius: 7.5}}).bodyVersion, 'v1|129|26x19@1.56|sheet.waterline.-.-.land|c7.5');
  assert.equal(c.resolve(null).bodyVersion, 'v1|-|22x22@1|static.-.-.-.land|f5_5_4_2');
});

test('só colisão diferente: muda a versão e o aviso de troca é verdadeiro', () => {
  const [a, b] = [c.resolve(25), c.resolve({dex: 25, collision: {use: 'circle', radius: 7}})];
  const no = planBodyChange(a, b, () => false);
  assert.deepEqual([no.changed, no.pending], [true, b.collision]);
  const back = planBodyChange(b, a, () => true);
  assert.deepEqual([back.changed, back.collision], [true, a.collision]);
});

test('companheiro com a base igual à do treinador não conta como maior', () => {
  const {collision} = c.resolve(25);
  assert.deepEqual(companionFootprint(collision, {...collision.footprint}), {footprint: collision.footprint, reason: null});
});

test('número da Pokédex: os limites', () => {
  assert.deepEqual([speciesKey(1), speciesKey(99999), speciesKey(100000), speciesKey('99999'), speciesKey('100000'), speciesKey(0)], ['1', '99999', null, '99999', null, null]);
});

test('o erro de montagem diz o código e onde foi', () => {
  const message = (options, data = siteData()) => {
    try { createCatalog(data, options); } catch (e) { assert.ok(e instanceof ProfileError); return e.message; }
    return null;
  };
  assert.equal(message({overrides: {6: {collision: {use: 'circle'}}}}), 'bad-collision: 6: bad-radius');
  assert.equal(message({overrides: {x: {}}}), 'bad-override: x');
  assert.equal(new ProfileError('sozinho').message, 'sozinho');
  for (const e of [null, ['1', 'A', ['fire'], 5], [1, 'A', 'fire', 5], [1, 'A', ['fire'], 0]]) {
    const d = siteData();
    d.species = [e];
    assert.match(message({}, d), /^bad-species/);
  }
  assert.doesNotThrow(() => catalog({overrides: {'128/0003': {}}}), 'forma que só a biblioteca tem também aceita escolha');
});

test('porta: o gatilho vale até a borda, nas quatro direções, e a volta tem 64 px', () => {
  const {collision} = c.resolve({dex: 1, collision: {use: 'circle', radius: 5}});
  const judge = {kind: 'circle', level: () => true, fits: () => true, walk(_, from, dx, dy, seen) {
    for (let i = 1; i <= 64; i++) if (seen({x: from.x + dx * i / 64, y: from.y + dy * i / 64})) return;
  }};
  const at = (enter, rect, arrival = {x: 100, y: 100}) => checkDoor(collision, {...rect, enter, arrival}, judge).ok;
  const dot = (x, y) => ({x0: x, y0: y, x1: x, y1: y});
  assert.deepEqual([at('N', dot(100, 36)), at('S', dot(100, 164)), at('E', dot(164, 100)), at('W', dot(36, 100))], [true, true, true, true]);
  assert.deepEqual([at('N', dot(100, 35)), at('S', dot(100, 36)), at('E', dot(165, 100)), at('N', dot(101, 50))], [false, false, false, false]);
  const still = {...judge, walk() {}};
  assert.deepEqual(checkDoor(collision, {...dot(100, 36), enter: 'N', arrival: {x: 100, y: 100}}, still), {ok: false, reason: 'no-way-back'});
  assert.deepEqual(checkDoor(collision, {...dot(1, 1), enter: 'cima', arrival: {x: 1, y: 1}}, judge), {ok: false, reason: 'bad-door'});
  assert.deepEqual(checkDoor(collision, {...dot(1, 1), enter: 'N', arrival: {x: 1, y: 1}}, {...judge, walk() { throw new Error('x'); }}), {ok: false, reason: 'judge-failed'});
  assert.deepEqual(checkDoor(collision, {...dot(1, 1), enter: 'N', arrival: {x: 1, y: 1}}, {...judge, fits: () => false}), {ok: false, reason: 'arrival-no-room'});
  assert.deepEqual(checkDoor(collision, {...dot(1, 1), enter: 'N'}, judge), {ok: false, reason: 'bad-point'});
});

test('ponto seguro: o primeiro dos empatados, o primeiro da lista se o ponto for inválido, e lista ruim não quebra', () => {
  const {collision} = c.resolve({dex: 1, collision: {use: 'circle', radius: 5}});
  const judge = {kind: 'circle', level: () => true, fits: (_, p) => p.x !== 0, walk() {}};
  const [a, b] = [{x: 10, y: 0}, {x: -10, y: 0}];
  assert.equal(checkSpot(collision, {x: 0, y: 0}, judge, [a, b]).safe, a);
  assert.equal(checkSpot(collision, {x: 0, y: 0}, judge, [{x: 90, y: 0}, b]).safe, b);
  assert.equal(checkSpot(collision, {x: NaN, y: 0}, judge, [{x: 90, y: 0}, b]).safe.x, 90);
  for (const list of [null, 7, {}]) assert.equal(checkSpot(collision, {x: 0, y: 0}, judge, list).safe, null);
});

test('círculo: andar, família de parede, peça liberada e peça móvel chegam à FIELD-D', needs(D), async () => {
  const G = await D.load('index.js');
  const box = (id, x, more) => ({id, points: [{x, y: 0}, {x: x + 20, y: 0}, {x: x + 20, y: 20}, {x, y: 20}], ...more});
  const world = G.createWorld({width: 160, height: 160, shapes: [box('alto', 20, {level: 1}), box('agua', 80, {groups: 2})]});
  const {collision} = c.resolve({dex: 1, collision: {use: 'circle', radius: 5}});
  const ok = (p, options) => checkSpot(collision, p, circleJudge(G, world, options)).ok;
  assert.deepEqual([ok({x: 30, y: 10}), ok({x: 30, y: 10, level: null}), ok({x: 30, y: 10, level: 0}), ok({x: 30, y: 10, level: 1})], [false, false, true, false]);
  assert.deepEqual([ok({x: 90, y: 10}), ok({x: 90, y: 10}, {mask: 1}), ok({x: 90, y: 10}, {skip: new Set(['agua'])})], [false, true, true]);
  assert.deepEqual([ok({x: 90, y: 90}), ok({x: 90, y: 90}, {extra: [G.compileShape({id: 'npc', points: [{x: 80, y: 80}, {x: 100, y: 80}, {x: 100, y: 100}, {x: 80, y: 100}]})]})], [true, false]);
});

test('círculo: a volta até a porta também é de 64 px com a FIELD-D de verdade', needs(D), async () => {
  const G = await D.load('index.js');
  const judge = circleJudge(G, G.createWorld({width: 160, height: 160}));
  const {collision} = c.resolve({dex: 1, collision: {use: 'circle', radius: 5}});
  const at = (y) => checkDoor(collision, {x0: 70, y0: y - 1, x1: 90, y1: y, enter: 'N', arrival: {x: 80, y: 100}}, judge).ok;
  assert.deepEqual([at(36.01), at(35.5)], [true, false]);
});

test('o relatório sai em ordem alfabética, igual para qualquer ordem de perguntas', () => {
  const run = (keys) => { const telemetry = createTelemetry(); const k = catalog({telemetry}); keys.forEach((v) => k.resolve(v)); return JSON.stringify(telemetry.report()); };
  const keys = [9999, 514, 683, null, '128/0003', '6/9999', 516];
  assert.equal(run(keys), run([...keys].reverse()));
  assert.deepEqual(Object.keys(JSON.parse(run(keys)).reasons), ['bad-key', 'species-without-sheet', 'species-without-walk', 'unknown-form', 'unknown-species', 'unlisted-form']);
});
