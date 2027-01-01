import test from 'node:test';
import assert from 'node:assert/strict';
import {createGeometryOracle, createMaskOracle, createShapeOracle, ranchOracle} from '../index.js';
import {engineFor, reserve, residentBody, scenes} from '../tools/base-rancho.mjs';
import {geometryModule, lcg, worstGap} from './helpers.js';

const WIDTHS = [17, 24, 32, 40, 52, 64, 78];

test('máscara: nos 13 mapas, um lugar vale aqui exatamente quando vale no motor atual', () => {
  const rnd = lcg(3);
  let yes = 0;
  assert.equal(scenes.length, 13);
  for (const name of scenes) {
    const E = engineFor(name);
    const o = ranchOracle(reserve.cenas[name]);
    for (const w of WIDTHS) for (const mode of ['walk', 'lava']) {
      const b = residentBody(w);
      const B = o.readBody({...b, mode});
      for (let i = 0; i < 1500; i++) {
        /* Metade dos pontos cai exatamente na divisa das casas, onde o arredondamento engana. */
        const x = i % 2 ? rnd() * o.width : Math.floor(rnd() * o.width / 4) * 4;
        const y = i % 2 ? rnd() * o.height : Math.floor(rnd() * o.height / 4) * 4;
        const here = o.canStand(B, x, y);
        assert.equal(here, !!E.pode({...b, m: {}, lv: mode === 'lava' ? 1 : 0}, x, y), [name, w, mode, x, y].join(' '));
        yes += here;
      }
    }
  }
  assert(yes > 20000);
});

test('máscara: trecho aprovado não tem amostra ruim, e trecho recusado tem casa cheia a menos de 0,02 px', () => {
  const rnd = lcg(9);
  const o = ranchOracle(reserve.cenas.neve);
  const count = {true: 0, false: 0};
  for (let i = 0; i < 6000; i++) {
    const b = o.readBody(residentBody(WIDTHS[i % WIDTHS.length]));
    const a = {x: rnd() * o.width, y: rnd() * o.height};
    if (!o.canStand(b, a.x, a.y)) continue;
    const size = i % 3 ? 20 : 150;
    const c = {x: a.x + (rnd() - 0.5) * 2 * size, y: a.y + (rnd() - 0.5) * 2 * size};
    const free = o.canStepSegment(b, a.x, a.y, c.x, c.y);
    const n = Math.ceil(Math.hypot(c.x - a.x, c.y - a.y) / 0.02);
    let good = true;
    for (let k = 0; k <= n && good; k++) good = o.canStand(b, a.x + (c.x - a.x) * k / n, a.y + (c.y - a.y) * k / n, free ? 0 : 0.02);
    assert.equal(good, free, JSON.stringify([b.key, a, c]));
    count[free]++;
  }
  assert(count.true > 300 && count.false > 300, JSON.stringify(count));
});

test('máscara: a folga nunca promete mais do que existe', () => {
  const rnd = lcg(5);
  const o = ranchOracle(reserve.cenas.jardim);
  let some = 0;
  for (let i = 0; i < 4000; i++) {
    const b = o.readBody(residentBody(WIDTHS[i % WIDTHS.length]));
    const x = rnd() * o.width;
    const y = rnd() * o.height;
    const free = o.clearance(b, x, y);
    if (free <= 0) continue;
    some++;
    for (let k = 0; k < 16; k++) assert(o.canStand(b, x + Math.cos(k * 0.3927) * (free - 1e-6), y + Math.sin(k * 0.3927) * (free - 1e-6)));
  }
  assert(some > 500);
});

test('máscara: pegada cheia não deixa um poste de uma casa passar entre os pontos do pé', () => {
  const walk = new Uint8Array(50 * 50);
  walk[25 * 50 + 25] = 1;
  const o = createMaskOracle({width: 200, height: 200, layers: {walk}});
  /* O poste ocupa x 100 a 104, y 100 a 104. Com r 25 há vão entre os pontos 0 e 17,5 do motor. */
  const feet = o.readBody({r: 25});
  const full = o.readBody({r: 25, footprint: 'full'});
  assert(o.canStepSegment(feet, 92, 60, 92, 150), 'os seis pontos do motor deixam passar: é o limite conhecido deles');
  assert(!o.canStepSegment(full, 92, 60, 92, 150));
  assert(o.canStepSegment(full, 60, 60, 60, 150));
});

test('formas: distância exata contra o fiscal, com parede sem espessura, de 1 px e quinas', () => {
  const rnd = lcg(21);
  const shapes = [{rect: [60, 40, 1, 90]}, {segment: [[120, 30], [170, 150]]}, {rect: [30, 150, 80, 20]}, {segment: [[20, 20], [50, 20]]}];
  const o = createShapeOracle({width: 200, height: 200, shapes});
  const count = {true: 0, false: 0};
  for (let i = 0; i < 2500; i++) {
    const b = o.readBody({r: 0.5 + rnd() * 20});
    const a = {x: b.r + rnd() * (200 - 2 * b.r), y: b.r + rnd() * (200 - 2 * b.r)};
    const c = {x: b.r + rnd() * (200 - 2 * b.r), y: b.r + rnd() * (200 - 2 * b.r)};
    const low = worstGap(shapes, a, c);
    if (Math.abs(low - b.r) < 0.03) continue;
    const free = o.canStepSegment(b, a.x, a.y, c.x, c.y);
    assert.equal(free, low > b.r, JSON.stringify([b.r, a, c, low]));
    count[free]++;
  }
  assert(count.true > 150 && count.false > 150, JSON.stringify(count));
});

test('parede de 1 px ou sem espessura: as pontas do trecho servem e o trecho não', () => {
  for (const wall of [{rect: [100, 0, 1, 200]}, {segment: [[100, 0], [100, 200]]}]) {
    const o = createShapeOracle({width: 200, height: 200, shapes: [wall]});
    const b = o.readBody({r: 6});
    assert(o.canStand(b, 80, 100) && o.canStand(b, 120, 100));
    assert(!o.canStepSegment(b, 80, 100, 120, 100));
    assert(!o.canStepSegment(b, 20, 30, 190, 170));
  }
});

test('montagem ruim é erro com código, corpo ruim é null', () => {
  assert.throws(() => createShapeOracle({width: 10, height: 10, shapes: [{rect: [0, 0, 0, 5]}]}), {code: 'bad-shape'});
  assert.throws(() => createShapeOracle({width: 10, height: 10, shapes: new Array(1)}), {code: 'bad-shape'});
  assert.throws(() => createMaskOracle({width: 10, height: 8, layers: {walk: new Uint8Array(4)}}), {code: 'bad-size'});
  assert.throws(() => createMaskOracle({width: 8, height: 8, layers: {walk: new Uint8Array(3)}}), {code: 'bad-layers'});
  assert.throws(() => ranchOracle({m: {b: ''}}), {code: 'bad-scene'});
  const o = createShapeOracle({width: 100, height: 100});
  for (const b of [null, undefined, 5, {}, {r: 0}, {r: NaN}, {r: '6'}, {r: 1e9}]) assert.equal(o.readBody(b), null);
});

test('FIELD-D-R1 como oráculo opcional: mesmas respostas que as formas, e começo apertado não anda', async (t) => {
  const g = await geometryModule();
  if (g === null) { t.skip('o commit da FIELD-D não está neste clone'); return; }
  const shapes = [{rect: [60, 40, 20, 90]}, {segment: [[120, 30], [170, 150]]}];
  const plain = createShapeOracle({width: 208, height: 208, shapes});
  const made = createGeometryOracle(g, g.createWorld({width: 208, height: 208, shapes: [
    {id: 'bloco', points: [{x: 60, y: 40}, {x: 80, y: 40}, {x: 80, y: 130}, {x: 60, y: 130}]}, {id: 'fina', segment: [{x: 120, y: 30}, {x: 170, y: 150}]}]}));
  const rnd = lcg(31);
  let n = 0;
  for (let i = 0; i < 3000; i++) {
    const r = 2 + Math.floor(rnd() * 14);
    const p = [rnd() * 208, rnd() * 208, rnd() * 208, rnd() * 208];
    const low = worstGap(shapes, {x: p[0], y: p[1]}, {x: p[2], y: p[3]});
    if (Math.abs(low - r) < 0.05) continue;
    assert.equal(made.canStepSegment(made.readBody({r}), ...p), plain.canStepSegment(plain.readBody({r}), ...p), JSON.stringify([r, p]));
    n++;
  }
  assert(n > 2000);
  /* O limite conhecido da D-R1: quem começa dentro de um corredor estreito ainda anda por ele. Aqui isso não vira caminho. */
  const thin = createGeometryOracle(g, g.createWorld({width: 208, height: 64, shapes: [
    {id: 'n', segment: [{x: 40, y: 29}, {x: 160, y: 29}]}, {id: 's', segment: [{x: 40, y: 35}, {x: 160, y: 35}]}]}));
  const b = thin.readBody({r: 7});
  assert(!thin.canStand(b, 100, 32) && !thin.canStepSegment(b, 100, 32, 190, 32));
});
