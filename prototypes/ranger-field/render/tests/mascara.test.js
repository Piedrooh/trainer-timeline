import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, atlas, bodyPixels, draw, image, list, map, scene, visible} from './apoio.js';
import {materialAt} from '../index.js';

const S = atlas.sprites.exploradora, ANCHOR = S.anchor[1], LEG = S.leg;
const shadeColor = () => { const s = atlas.sprites['sombra-pe']; return image.at(s.x + s.anchor[0], s.y + s.anchor[1]).slice(0, 3); };
const isLeg = (p) => p.row >= ANCHOR - LEG, isHead = (p) => p.row < 15;

test('grama alta: em qualquer ponto do campo a bota some, a maior parte da perna some e a cabeça aparece inteira', () => {
  let n = 0, min = 1;
  for (let y = 170; y <= 262; y += 3) for (let x = 40; x <= 152; x += 7) {
    if (![[0, 0], [-7, 0], [7, 0], [0, 6]].every(([i, j]) => materialAt(map, 0, x + i, y - 1 + j) === 'tallGrass')) continue;
    const v = visible(scene([actor('t', x, y)]), 't', {w: 170, h: 280});
    const legs = v.all.filter(isLeg), cover = 1 - v.seen.filter(isLeg).length / legs.length;
    min = Math.min(min, cover); n++;
    assert.equal(v.seen.filter((p) => p.row >= ANCHOR - LEG / 2).length, 0, `bota à mostra em ${x},${y}`);
    assert.ok(cover >= .55, `perna ${Math.round(cover * 100)}% coberta em ${x},${y}`);
    assert.equal(v.seen.filter(isHead).length, v.all.filter(isHead).length, `cabeça coberta em ${x},${y}`);
  }
  assert.ok(n > 150, n + ' pontos'); console.log(`    grama alta: ${n} pontos, perna coberta no mínimo ${Math.round(min * 100)}%`);
});

test('grama curta e terra não cobrem nada', () => {
  for (const [x, y] of [[250, 130], [200, 150], [170, 40]]) { const v = visible(scene([actor('t', x, y)]), 't'); assert.equal(v.seen.length, v.all.length); }
});

test('a faixa de grama ao sul do pé cobre, a do norte fica atrás', () => {
  const l = list(scene([actor('t', 90, 210)])), k = l.findIndex((q) => q.id === 't');
  l.forEach((q, i) => { if (q.kind === 'strip') assert.equal(i > k, q.depth > 210, q.id); });
});

test('água rasa: metade da perna some, o corpo desce junto e nada aparece abaixo da linha d\'água', () => {
  const v = list(scene([actor('t', 330, 230)])).find((q) => q.id === 't');
  assert.equal(v.cut, LEG / 2); assert.equal(v.body.h, ANCHOR - LEG / 2); assert.equal(v.body.dy + v.body.h, 230);
  assert.equal(v.blits.length, 3);                                   /* anel de trás, corpo, anel da frente */
  const c = draw(scene([actor('t', 330, 230)]), {skip: (q) => q.kind === 'ground'}).canvas, dry = draw(scene([actor('t', 330, 230)]), {skip: (q) => q.kind === 'ground' || q.id === 't'}).canvas;
  const ring = atlas.sprites.anel; let below = 0;
  for (let y = 230; y < 260; y++) for (let x = 310; x < 350; x++) if (c.key(x, y) !== dry.key(x, y)) { below++; assert.ok(y < 230 + ring.frame[1]); }
  assert.ok(below > 0 && below < 60, 'só o anel fica abaixo: ' + below);
});

test('entrada na água é aos poucos e a sombra sai', () => {
  const cuts = []; for (let y = 184; y <= 215; y++) cuts.push(list(scene([actor('t', 352, y)])).find((q) => q.id === 't').cut);
  assert.equal(cuts[0], 0); assert.equal(cuts.at(-1), LEG / 2);
  cuts.forEach((c, i) => { if (i) assert.ok(c >= cuts[i - 1] && c - cuts[i - 1] <= 2, cuts.join(',')); });
  const shades = (y) => list(scene([actor('t', 352, y)])).find((q) => q.id === 'sombra:0').blits.length;
  assert.equal(shades(184) - shades(230), 1);
});

test('água funda cobre até o peito e o pulo tira o corpo da água', () => {
  const f = (o) => list(scene([actor('t', 396, 252, o)])).find((q) => q.id === 't');
  assert.equal(f({}).cut, S.body); assert.equal(f({zOffset: 5}).cut, S.body - 5);
  const up = f({zOffset: 20}); assert.equal(up.cut, 0); assert.equal(up.blits.length, 1);
});

test('copa: atrás quem manda é a copa, na frente aparece o corpo todo', () => {
  const o = map.objects.find((q) => q.id === 'arvore-grande'), copa = atlas.sprites['arvore-copa'];
  const solid = (x, y) => { const i = x - o.x + copa.anchor[0], j = y - o.y + copa.anchor[1]; return i >= 0 && j >= 0 && i < copa.w && j < copa.h && image.at(copa.x + i, copa.y + j)[3] > 0; };
  let hid = 0;
  for (const [x, y] of [[176, 240], [224, 236], [200, 200], [182, 190]]) {
    const v = visible(scene([actor('t', x, y)]), 't');
    for (const p of v.seen) assert.ok(!solid(p.x, p.y)); hid += v.all.length - v.seen.length;
  }
  assert.ok(hid > 400);
  for (const [x, y] of [[176, 250], [200, 250], [224, 256]]) { const v = visible(scene([actor('t', x, y)]), 't'); assert.equal(v.seen.length, v.all.length); }
});

test('casa e muro mantêm o volume: atrás só sobra o que passa da altura deles', () => {
  const v = visible(scene([actor('t', 60, 46)]), 't'); assert.ok(v.seen.length > 0 && v.seen.every((p) => p.y < 32));
  const m = visible(scene([actor('t', 184, 116)]), 't'); assert.ok(m.seen.every((p) => p.y < 105)); assert.ok(m.seen.filter(isHead).length === m.all.filter(isHead).length);
});

test('vão da porta: dentro dele o ator aparece, e o batente e a parede de cima cobrem', () => {
  const st = {objects: {casa: {state: 'open'}}}, v = visible(scene([actor('t', 88, 90)], st), 't');
  assert.ok(v.seen.length > 100); for (const p of v.seen) assert.ok(p.x >= 79 && p.x < 97 && p.y >= 72 && p.y < 96, p.x + ',' + p.y);
  assert.equal(visible(scene([actor('t', 88, 90)]), 't').seen.length, 0);   /* porta fechada */
});

test('foreground fica por cima do ator', () => {
  const s = scene([actor('t', 100, 308)]), v = visible(s, 't'), top = draw(s, {skip: (q) => q.kind !== 'foreground'}).canvas, none = draw(s, {skip: () => true}).canvas;
  for (const p of v.seen) assert.equal(top.key(p.x, p.y), none.key(p.x, p.y)); assert.ok(v.all.length - v.seen.length > 100); assert.ok(v.seen.some(isHead));
});

test('sombra: onde duas se cruzam não escurece em dobro, e a do nível 1 não escorre do platô', () => {
  const only = (s) => draw(s, {skip: (q) => !['ground', 'shade'].includes(q.kind)}).canvas;
  const a = only(scene([actor('t', 210, 250)])), b = only(scene([actor('t', 460, 40)]));
  for (let y = 248; y < 252; y++) for (let x = 204; x < 216; x++) assert.equal(a.key(x, y), b.key(x, y));   /* já era sombra da árvore */
  const flat = draw(scene([actor('t', 210, 250)]), {skip: (q) => q.kind !== 'ground'}).canvas, lit = flat.at(210, 250), dark = a.at(210, 250), m = shadeColor();
  assert.deepEqual(dark.slice(0, 3), m.map((k, i) => Math.round(lit[i] * k / 255)));       /* chão visto pela sombra, não cor chapada */
  const hi = list(scene([actor('t', 289, 111, {level: 1})])).find((q) => q.id === 'sombra:1');
  for (const q of hi.blits) assert.ok(q.dx >= 288 && q.dy + q.h <= 112);
});

test('sem transparência improvisada: toda cor do quadro existe no atlas ou é uma delas na sombra', () => {
  const ok = new Set(), sh = shadeColor();
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) { const p = image.at(x, y); assert.ok(p[3] === 0 || p[3] === 255); if (p[3]) { ok.add(p[0] * 65536 + p[1] * 256 + p[2]); ok.add(sh.reduce((s, m, k) => s * 256 + Math.round(p[k] * m / 255), 0)); } }
  const c = draw(scene([actor('t', 90, 200), actor('a', 330, 230), actor('b', 352, 120, {level: 1}), actor('c', 200, 210), actor('d', 396, 252)])).canvas;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) assert.ok(ok.has(c.key(x, y)), `cor estranha em ${x},${y}`);
});

test('âncora: nas 8 direções e em todo quadro a sola mais baixa encosta na linha do pé', () => {
  for (const name of ['exploradora', 'jardineiro', 'bolota']) for (let d = 0; d < 8; d++) for (let f = 0; f < 4; f++) {
    const it = list(scene([actor('t', 250, 130, {sprite: name, direction: d, animation: {name: 'walk', phase: f / 4}})])).find((q) => q.id === 't'), px = bodyPixels(it);
    assert.equal(Math.max(...px.map((p) => p.y)), 129, `${name} ${d} ${f}`);
    const xs = px.filter((p) => p.row < 15).map((p) => p.x), mid = (Math.min(...xs) + Math.max(...xs) + 1) / 2; assert.ok(Math.abs(mid - 250) <= 1, `${name} ${d} ${f}: cabeça em ${mid}`);
  }
});

test('o passo segue a distância andada e animação desconhecida cai em parado', () => {
  const sx = (a, time) => list(scene([actor('t', 250, 130, {animation: a})]), time).find((q) => q.id === 't').body.sx;
  assert.equal(new Set([0, .25, .5, .75].map((p) => sx({name: 'walk', phase: p}, 0))).size, 4);
  assert.equal(sx({name: 'walk', phase: .25}, 0), sx({name: 'walk', phase: .25}, 9999)); assert.equal(sx('danca', 500), sx('idle', 0));
});

test('guardar pedaços não muda um pixel, mesmo com a memória no mínimo', () => {
  const s = scene([actor('t', 90, 200)]), a = draw(s), b = draw(s, {chunks: 1});
  assert.ok(Buffer.from(a.canvas.data).equals(Buffer.from(b.canvas.data))); assert.ok(b.r.chunks <= 1);
});
