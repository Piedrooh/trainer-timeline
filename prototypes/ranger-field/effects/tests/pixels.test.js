/* Pixel por pixel, com o desenho da FIELD-A-R1 de verdade e o encaixe proposto. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {profiles} from './apoio.js';
import {COR} from './atlas-sintetico.js';
import {openField} from './campo.js';
import {rgb} from './tela.js';

const F = await openField(), {who, draw, around, bodyOf, map, atlas, A} = F;
const same = (a, b, msg) => assert.ok(Buffer.compare(Buffer.from(a.canvas.data.buffer), Buffer.from(b.canvas.data.buffer)) === 0, msg);
const S = atlas.sprites.exploradora, LEG = S.leg, FOOT = S.anchor[1], front = rgb(COR.frente), back = rgb(COR.atras), leaves = new Set([front, back]);
const count = (c, colors) => { let n = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (colors.has(c.rgb(x, y))) n++; return n; };
const GRASS = []; for (let y = 200; y <= 240; y += 4) for (let x = 54; x <= 138; x += 9) GRASS.push([x, y]);

test('moita: bota some, cabeça e tronco ficam inteiros, em todo o campo e nas 8 direções', () => {
  let n = 0, min = 1;
  GRASS.forEach(([x, y], k) => {
    const q = who('t', x, y, {direction: k % 8, animation: k % 2 ? {name: 'walk', phase: (k % 4) / 4} : 'idle'}); assert.equal(q.material, 'tallGrass');
    const o = around(q), {canvas, info} = draw([q], o), body = bodyOf(info.list.find((i) => i.id === 't')), seen = (p) => canvas.rgb(p.x - o.camera.x, p.y - o.camera.y) === rgb(p.color);
    const boots = body.filter((p) => p.row >= FOOT - LEG / 2), legs = body.filter((p) => p.row >= FOOT - LEG), up = body.filter((p) => p.row < FOOT - profiles.pessoa.coverMax);
    assert.equal(boots.filter(seen).length, 0, `bota à mostra em ${x},${y}`); assert.equal(up.filter(seen).length, up.length, `tronco coberto em ${x},${y}`);
    min = Math.min(min, 1 - legs.filter(seen).length / legs.length); n++;
  });
  assert.ok(n >= 110 && min > .6, n + ', ' + min); console.log(`    moita: ${n} pontos, perna coberta no mínimo ${Math.round(min * 100)}%`);
});

test('8 direções paradas no mesmo ponto: a moita é a mesma, só o corpo muda', () => {
  const o = around({x: 90, y: 220}), box = (d) => { const {info} = draw([who('t', 90, 220, {direction: d})], o), it = info.list.find((i) => i.id === 't'); return it.blits.filter((b) => b.image).map(({sx, sy, w, h, dx, dy}) => [sx, sy, w, h, dx, dy]); };
  for (let d = 1; d < 8; d++) assert.deepEqual(box(d), box(0)); assert.equal(box(0).length, 6);
});

test('ao sair ou pular, a tela fica idêntica à da FIELD-A sozinha, sem nenhum pixel de resto', () => {
  const kit = F.open(); let on = 0, off = 0;
  for (let k = 0; k <= 40; k++) {                                       /* parado de um quadro para o outro: só o material e o pulo mudam */
    const jump = k > 10 && k < 20 ? Math.sin(Math.PI * (k - 10) / 10) * 14 : 0, q = who('t', 90, 220, {jump, material: k > 30 ? 'shortGrass' : 'tallGrass'}), o = {...around(q), time: k * 16};
    const fx = draw([q], {...o, kit}), plain = draw([q], {...o, effects: false});
    if (jump || k > 30) { same(fx, plain, 'quadro ' + k); off++; } else { assert.ok(count(fx.canvas, leaves) > 60); on++; }
  }
  assert.deepEqual([on, off], [22, 19]);
});

test('sprite inteiro fora da grama: o mapa todo sai igual, com a mesma fila, em 60 cenas', () => {
  let n = 0;
  for (let k = 0; k < 60; k++) {
    const many = [[150, 150], [352, 120 + k % 20, {level: k % 20 < 10 ? 0 : 1}], [300, 70, {level: 1}], [330, 232], [396, 252], [176, 244], [60, 46], [380, 40], [88, 112, {jump: k % 12}], [184, 116]].map(([x, y, o], i) => who('p' + i, x + (k * 7) % 5, y, {direction: (k + i) % 8, ...o}));
    const fx = draw(many, {time: k * 50}), plain = draw(many, {time: k * 50, effects: false}); same(fx, plain, 'cena ' + k);
    assert.deepEqual(fx.info.list.map((i) => i.id), plain.info.list.map((i) => i.id)); assert.equal(fx.info.draws, plain.info.draws); n++;
  }
  assert.equal(n, 60);
});

test('sombra sobre o ator: cada pixel do corpo fica na cor exata e nada em volta muda, sombra do chão inclusive', () => {
  for (let d = 0; d < 8; d++) {
    const q = who('t', 200, 160, {direction: d}), o = around(q), lit = draw([q], o), dark = draw([{...q, shaded: true}], o), it = lit.info.list.find((i) => i.id === 't');
    const body = new Map(bodyOf(it).map((p) => [(p.x - o.camera.x) + ',' + (p.y - o.camera.y), p.color])); assert.ok(body.size > 200);
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const c = body.get(x + ',' + y); assert.equal(dark.canvas.rgb(x, y), c ? rgb(c.map((v) => Math.round(v * 207 / 255))) : lit.canvas.rgb(x, y), `direção ${d}, ${x},${y}`); }
  }
});

test('a sombra do chão não sai do lugar com moita, zona escura ou pulo', () => {
  const shade = (o) => draw([who('t', 90, 220, o)], {...around({x: 90, y: 220})}).info.list.find((i) => i.id === 'sombra:chao').blits.map((b) => [b.dx + b.w / 2, b.dy + b.h / 2].map(Math.floor));
  const a = shade({}); assert.deepEqual(shade({shaded: true}), a); const j = shade({jump: 20}); assert.ok(Math.abs(j[0][0] - a[0][0]) <= 1 && Math.abs(j[0][1] - a[0][1]) <= 1);
});

test('poeira e folhas: mudam só dentro do próprio quadro, ficam onde caíram e somem', () => {
  const kit = F.open(), path = (k) => who('t', 180 + k * 1.1, 154, {direction: 2, animation: {name: 'walk', phase: 0}}); let drawn = 0, where = new Map();
  for (let k = 0; k < 70; k++) {
    const q = path(Math.min(k, 40)), o = {w: 120, h: 60, camera: {x: 160, y: 110, zoom: 1}, time: k * 16}, fx = draw([q], {...o, kit}), plain = draw([q], {...o, effects: false}), steps = fx.info.list.filter((i) => i.kind === 'step');
    for (const s of steps) { const at = [s.x, s.y].join(); if (where.has(s.id)) assert.equal(where.get(s.id), at); where.set(s.id, at); }
    const inside = (x, y) => steps.some(({blits: [b]}) => x >= b.dx - 160 && x < b.dx - 160 + b.w && y >= b.dy - 110 && y < b.dy - 110 + b.h);
    for (let y = 0; y < 60; y++) for (let x = 0; x < 120; x++) if (fx.canvas.rgb(x, y) !== plain.canvas.rgb(x, y)) { drawn++; assert.ok(inside(x, y)); }
    if (k > 62) assert.equal(steps.length, 0);
  }
  assert.ok(drawn > 100 && where.size >= 3, drawn + ', ' + where.size);
});

test('efeito de passo entra na ordem do pé: atrás de quem está ao sul, na frente de quem está ao norte', () => {
  const kit = F.open(), at = (time, x) => draw([who('t', x, 154, {direction: 2}), who('sul', 190, 158, {material: 'stone'}), who('norte', 196, 148, {material: 'stone'})], {w: 90, h: 70, camera: {x: 150, y: 110, zoom: 1}, kit, time});
  at(0, 180); const ids = at(200, 200).info.list.map((i) => i.id).filter((i) => !/^(chao|terra|agua|sombra|mata|arv|muro|pedra)/.test(i)), k = ids.findIndex((i) => i.startsWith('t~'));
  assert.ok(k > ids.indexOf('norte') && k < ids.indexOf('sul'), ids.join());
});

test('dois atores: a moita de trás fica atrás do corpo da frente, e a da frente cobre o de trás', () => {
  const o = around({x: 90, y: 220}), north = who('a', 90, 216, {profile: 'grande'}), south = who('b', 90, 222);
  const {canvas, info} = draw([north, south], o), b = info.list.find((i) => i.id === 'b'), up = bodyOf(b).filter((p) => p.row < FOOT - 9);
  for (const p of up) assert.equal(canvas.rgb(p.x - o.camera.x, p.y - o.camera.y), rgb(p.color));
  const a = info.list.find((i) => i.id === 'a'), ba = b.blits.filter((q) => q.image).slice(-3); let hid = 0;
  for (const p of bodyOf(a)) for (const q of ba) if (p.x >= q.dx && p.x < q.dx + q.w && p.y >= q.dy + 2 && p.y < q.dy + q.h) { hid++; assert.ok(leaves.has(canvas.rgb(p.x - o.camera.x, p.y - o.camera.y)) || canvas.rgb(p.x - o.camera.x, p.y - o.camera.y) !== rgb(p.color)); }
  assert.ok(hid > 0);
});

test('árvore: copa e tronco cobrem a moita de quem está atrás, pixel por pixel', () => {
  const tree = map.objects.find((q) => q.id === 'arvore-grande'), parts = ['arvore-copa', 'arvore-tronco'].map((n) => atlas.sprites[n]); let solid = 0;
  const opaque = (mx, my) => parts.some((c) => { const i = mx - tree.x + c.anchor[0], j = my - tree.y + c.anchor[1]; return i >= 0 && j >= 0 && i < c.w && j < c.h && F.image.at(c.x + i, c.y + j)[3]; });
  for (const y of [190, 204, 220, 236, 244]) {
    const q = who('t', 200, y, {material: 'tallGrass', profile: 'grande'}), o = around(q), fx = draw([q], o), none = draw([q], {...o, skip: (i) => i.id.startsWith('arvore-grande')});
    for (let v = 0; v < o.h; v++) for (let u = 0; u < o.w; u++) if (leaves.has(none.canvas.rgb(u, v))) {
      const hid = opaque(u + o.camera.x, v + o.camera.y); if (hid) solid++; assert.equal(leaves.has(fx.canvas.rgb(u, v)), !hid, `${y}: ${u},${v}`);
    }
  }
  assert.ok(solid > 500, solid + ' pixels');
});

test('platô: moita larga de quem está embaixo, por trás ou pelo lado, não aparece por cima do tampo', () => {
  let hid = 0;
  for (const profile of ['pessoa', 'grande']) for (const [x, y] of [[350, 46], [300, 47], [380, 44], [284, 60], [284, 90], [284, 130], [436, 60], [436, 110], [350, 70]]) {
    const q = who('t', x, y, {level: 0, elevation: 0, material: 'tallGrass', profile}), o = around(q), fx = draw([q], o), top = draw([q], {...o, skip: (i) => i.id === 't'}), bare = draw([q], {...o, skip: (i) => i.kind === 'surface'});
    const only = draw([q], {...o, skip: (i) => i.kind !== 'surface'});
    for (let v = 0; v < o.h; v++) for (let u = 0; u < o.w; u++) if (leaves.has(bare.canvas.rgb(u, v)) && only.canvas.rgb(u, v) !== 0x1d4f38) { hid++; assert.equal(fx.canvas.rgb(u, v), top.canvas.rgb(u, v), `${profile} ${x},${y}: ${u},${v}`); }
  }
  assert.ok(hid > 300, hid + ' pixels');
  const up = who('t', 320, 70, {level: 1, material: 'tallGrass'}), {canvas} = draw([up], around(up)); assert.ok(count(canvas, leaves) > 60, 'em cima do platô a moita aparece');
});

test('água: a linha d\'água continua da FIELD-A; a moita não entra junto e as duas contas dão o mesmo corte', () => {
  for (const [x, y] of [[330, 230], [396, 252]]) {
    const q = who('t', x, y), o = around(q), {info} = draw([q], o), it = info.list.find((i) => i.id === 't'), v = F.open().fx.update(F.input([q], 0)).actors.get('t');
    assert.equal(it.cut, v.cover.cut); assert.equal(it.blits.filter((b) => b.image).length, 0);
    same(draw([{...q, material: 'tallGrass'}], o), draw([q], {...o, effects: false}), 'mapa que discorda: vale a água');
  }
});

test('escala inteira: de 1 a 5 vezes, com câmera quebrada, cada pixel do mapa vira um bloco igual', () => {
  const actors = [who('t', 90.4, 220.6, {shaded: true}), who('g', 110.5, 226.2, {profile: 'grande'})]; let blocks = 0;
  for (let zoom = 1; zoom <= 5; zoom++) for (const [cx, cy] of [[60, 190], [60.4, 190.7], [61.99, 189.01]]) {
    const ref = draw(actors, {w: 70, h: 60, camera: {x: 58, y: 186, zoom: 1}}).canvas, {canvas, info} = draw(actors, {w: 50 * zoom, h: 44 * zoom, camera: {x: cx, y: cy, zoom}}), {view: v, sub} = info;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) { const mx = v.x + Math.floor((x + sub.x) / zoom) - 58, my = v.y + Math.floor((y + sub.y) / zoom) - 186; if (canvas.rgb(x, y) !== ref.rgb(mx, my)) assert.fail(`zoom ${zoom}, ${x},${y}`); blocks++; }
  }
  assert.ok(blocks > 300000);
});

test('andando com fração, moita e corpo se movem juntos: a distância entre os dois nunca muda', () => {
  const kit = F.open(), gaps = new Set();
  for (let k = 0; k < 120; k++) { const q = who('t', 60 + k * .53, 205 + k * .21, {direction: 1}); const it = draw([q], {...around(q, 30), kit, time: k * 16}).info.list.find((i) => i.id === 't'), b = it.blits.find((p) => p.image); gaps.add([b.dx - it.body.dx, b.dy - it.body.dy].join()); }
  assert.equal(gaps.size, 1);
});

test('a borda da tela não faz a moita aparecer de repente', () => {
  const q = who('t', 90, 220, {profile: 'grande'}), full = draw([q]).canvas;
  for (const x of [108, 110, 112]) { const {canvas} = draw([q], {w: 40, h: 40, camera: {x, y: 200, zoom: 1}}); for (let v = 0; v < 40; v++) for (let u = 0; u < 40; u++) assert.equal(canvas.rgb(u, v), full.rgb(x + u, 200 + v)); }
});
