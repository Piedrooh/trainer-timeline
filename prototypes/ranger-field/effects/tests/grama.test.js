/* Grama alta (R2), com o desenho da FIELD-A-R1 de verdade. A prova central: com a câmera fixa, cada pixel da tela é o do terreno, no lugar dele,
   o do próprio ator, no lugar dele, ou o do tufo pequeno no ponto medido. Não há quarta opção, então nenhum pedaço do mapa anda junto. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {coverBody, createFieldEffects, createGrassField, createRenderBridge, cutOf, measureShoulder, rulesFromWorld, tuftRow} from '../index.js';
import {freeze, profiles as base} from './apoio.js';
import {grassRules, openField} from './campo.js';

const F = await openField({grass: true}), R1 = await openField(), {map, atlas, A, catalog} = F, T = map.cellSize, tuft = catalog.tufts.alto;
const profiles = freeze({...base, pessoa: {...base.pessoa, width: 16, shoulder: 21}, alto: {...base.pessoa, width: 16, shoulder: 60}, largo: {...base.grande, width: 90, shoulder: 21}}), open = () => F.open({profiles});
const FOOT = atlas.sprites.exploradora.anchor[1], shadow = new Set(['sombra:chao']), DIR = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
const bytes = (c) => Buffer.from(c.data.buffer), same = (a, b, m) => assert.ok(Buffer.compare(bytes(a.canvas), bytes(b.canvas)) === 0, m);
const inside = (x, y) => map.materials.levels[0][Math.floor(y / T)][Math.floor(x / T)] === 't', covered = (x, y, cut = 13) => inside(x, y) && inside(x, Math.round(y) - cut), rgb = (c) => c[0] * 65536 + c[1] * 256 + c[2];

/** Compara a tela com o terreno sem ninguém. `leaf` diz onde o tufo pode estar, só pelo pé. */
function audit(G, q, o, kit, {w = 16, reach = 21, leaf = true} = {}) {
  const fx = G.draw([q], {...o, kit, skip: (i) => shadow.has(i.id) || i.kind === 'step'}), bare = G.draw([q], {...o, effects: false, skip: (i) => i.id === q.id || shadow.has(i.id)});
  const whole = G.draw([q], {...o, effects: false}).info.list.find((i) => i.id === q.id), body = new Map(G.bodyOf(whole).map((p) => [(p.x - o.camera.x) + ',' + (p.y - o.camera.y), p]));
  const X = Math.round(q.x) - (w >> 1) - o.camera.x, Y = Math.round(q.y) - reach - o.camera.y; let seen = 0, hid = 0, leaves = 0, foreign = 0; const gone = [];
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const now = fx.canvas.rgb(x, y), p = body.get(x + ',' + y), spot = leaf && x >= X && x < X + w && y >= Y && y < Y + 16;
    if (spot && now === rgb([60, 255, 120])) { leaves++; if (p) gone.push(p); }
    else if (p && now === rgb(p.color)) seen++;
    else if (now === bare.canvas.rgb(x, y)) { if (p) { hid++; gone.push(p); } }
    else foreign++;
  }
  return {seen, hid, leaves, foreign, gone, body, item: fx.info.list.find((i) => i.id === q.id)};
}

test('terreno fixo: andando nas 8 direções, todo pixel é do mapa, do ator ou do tufo, cada um no lugar dele; a moita da R1 falha nisso', () => {
  let shots = 0, hid = 0, old = 0, leaves = 0;
  for (let d = 0; d < 8; d++) {
    const kit = open(), [u, v] = DIR[d];
    for (let k = 0; k < 44; k++) {
      const q = F.who('t', 88 + u * (k - 22) * 1.37, 220 + v * (k - 22) * 1.37, {direction: d, animation: k % 9 ? {name: 'walk', phase: (k % 8) / 8} : 'idle'}), o = {w: 120, h: 110, camera: {x: 30, y: 160, zoom: 1}, time: k * 16};
      const r = audit(F, q, o, kit); assert.equal(r.foreign, 0, `direção ${d}, quadro ${k}`); hid += r.hid; leaves += r.leaves; shots++;
      assert.equal(r.leaves > 0, covered(q.x, q.y)); if (k % 11 === 0) old += audit(R1, {...q}, o, null, {leaf: false}).foreign;
    }
  }
  assert.ok(hid > 20000 && leaves > 10000 && old > 2000, [hid, leaves, old].join()); console.log(`    ${shots} quadros de câmera fixa: 0 pixel estranho; na R1, ${old} em 32 quadros`);
});

test('as medidas do Almia: 13 px apagados, pontas a 21 px do pé, tufo de 16 centrado', () => {
  const body = {sx: 32, sy: 0, w: 16, h: 33, dx: 92, dy: 167}, q = coverBody(body, {x: 100, y: 200, reach: 21, width: 16, tuft, frame: 1, extent: (half) => [half, half]});
  assert.equal(cutOf(21, tuft), 13); assert.deepEqual(q.leaves, [{sx: 16, sy: 96, w: 16, h: 16, dx: 92, dy: 179}]);
  const rows = new Set(); for (const b of q.body) { assert.equal(b.dx - b.sx, 60); assert.equal(b.dy - b.sy, 167); for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const k = (b.sx + i) + ',' + (b.sy + j); assert.ok(!rows.has(k)); rows.add(k); } }
  assert.equal(rows.size, 16 * 20);
});

test('em todo o campo: no pé com grama nada sobra abaixo do corte, e a cabeça nunca é tocada', () => {
  let n = 0;
  for (let y = 177; y <= 271; y += 5) for (let x = 33; x <= 143; x += 7) {
    if (!covered(x, y)) continue;
    const q = F.who('t', x, y, {direction: n % 8, animation: n % 2 ? {name: 'walk', phase: (n % 6) / 6} : 'idle'}), r = audit(F, q, F.around(q), open()), up = (p) => FOOT - p.row, gone = new Set(r.gone); assert.equal(r.foreign, 0);
    for (const p of r.body.values()) if (up(p) <= 13) assert.ok(gone.has(p), `à mostra em ${x},${y}: ${p.x},${p.y}`); else if (up(p) > 21) assert.ok(!gone.has(p), 'sumiu acima das folhas');
    n++;
  }
  assert.ok(n > 100, n); console.log(`    ${n} pontos`);
});

test('entrada e saída: muda de uma vez quando o pé troca de célula; pelo norte, quando a linha do corte entra na grama', () => {
  const on = (x, y) => audit(F, F.who('t', x, y), F.around({x, y}), open()).leaves > 0; let n = 0;
  for (const y of [180, 200, 230, 264]) for (let x = 20; x < 160; x++) { assert.equal(on(x, y), covered(x, y), x + ',' + y); if (inside(x, y) !== inside(x + 1, y)) n++; }
  for (let y = 165; y < 285; y++) assert.equal(on(88, y), covered(88, y)); assert.ok(n >= 6, n); assert.ok(!on(88, 176) && !on(88, 188) && on(88, 189) && on(88, 271) && !on(88, 272));
});

test('parado: o corpo e o terreno não mexem; só o tufo troca de quadro, no relógio, contado da entrada', () => {
  const kit = open(), q = F.who('t', 88, 218), o = F.around(q), at = (time) => F.draw([q], {...o, kit, time, skip: null}), f = [0, 100, 200].map((t) => at(1000 + t));
  const diff = (a, b) => { let n = 0; for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) if (a.canvas.rgb(x, y) !== b.canvas.rgb(x, y)) { n++; assert.ok(Math.abs(x + .5 - 48) < 8 && y >= 56 - 21 && y < 56 - 5, x + ',' + y); } return n; };
  for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) assert.ok(diff(f[a], f[b]) > 5);
  same(at(1299), f[2]); same(at(1300), f[0]); same(at(1499), f[1]); same(at(61000), f[0]);
  const out = F.who('t', 200, 160); F.draw([out], {...o, kit, time: 61030}); same(at(61050), f[0]); same(at(61149), f[0]); same(at(61150), f[1]);
});

test('pulo e voo: no ar não há corte nem tufo', () => {
  for (const o of [{jump: 1}, {jump: 9}, {grounded: false}, {profile: 'voador'}]) { const q = F.who('t', 88, 218, o), v = F.around(q); same(F.draw([q], {...v, kit: open()}), F.draw([q], {...v, effects: false}), JSON.stringify(o)); }
});

test('tamanho de cada um: o ombro manda, a altura da grama é o teto e a proporção do corte é a mesma', () => {
  const top = (profile, reach) => { const q = F.who('t', 88, 218, {profile}), r = audit(F, q, F.around(q), open(), {reach, w: profile === 'grande' ? 48 : 16}); assert.equal(r.foreign, 0); return r.leaves; };
  assert.ok(top('pequeno', 8) && top('pessoa', 21) && top('grande', 21) && top('alto', 21)); assert.deepEqual([1, 5, 8, 14, 21].map((r) => cutOf(r, tuft)), [1, 3, 5, 9, 13]);
  const w = (n) => tuftRow(tuft, n).pieces.map((p) => p.w); assert.deepEqual([w(1), w(24), w(25), w(40), w(41), w(56), w(57), w(120)], [[16], [16], [32], [32], [48], [48], [48, 16], [48, 48, 16]]);
});

test('corpo bem largo na beirada: some inteiro até 16 px do pé, e além disso só onde há grama', () => {
  const field = createGrassField({map, rules: grassRules}); let c = 0; while (!inside(c, 200)) c++;
  assert.deepEqual(field.extent(0, c + 2, 200, 60, 16), [16, 60]); assert.deepEqual(field.extent(0, c + 2, 200, 12, 16), [16, 16]); assert.deepEqual(field.extent(0, c + 30, 200, 60, 16), [30, 60]);
  const body = {sx: 0, sy: 0, w: 120, h: 60, dx: c + 2 - 60, dy: 142}, q = coverBody(body, {x: c + 2, y: 200, reach: 21, width: 90, tuft, frame: 0, extent: (h, l) => field.extent(0, c + 2, 200, h, l)}), at = (x, y) => q.body.some((b) => x >= b.dx && x < b.dx + b.w && y >= b.dy && y < b.dy + b.h);
  assert.ok(at(c - 15, 199)); assert.ok(!at(c - 14, 199)); assert.ok(!at(c + 61, 199)); assert.ok(at(c - 15, 150) && at(c + 61, 150));
  for (const b of q.leaves) assert.ok(b.dx >= c + 2 - 16 && b.dx + b.w <= c + 2 + 45 + 16);
});

test('corte com o pé fora do centro do desenho: cada pixel que sobra continua no lugar dele, dos dois lados', () => {
  const field = createGrassField({map, rules: grassRules}); let e = 88; while (inside(e, 200)) e++;                       /* primeira coluna sem grama, à direita */
  assert.deepEqual(field.extent(0, e - 2, 200, 60, 16), [60, 16]); assert.deepEqual(field.extent(0, e - 30, 200, 60, 16), [60, 30]); assert.deepEqual(field.extent(0, e - 2, 200, 60, 1), [60, 2]);
  assert.equal(field.isTall(0, -1, 12), false); assert.equal(field.isTall(0, map.width / T, 12), false); assert.equal(field.isTall(9, 5, 12), false);
  for (const [dx, w, sides] of [[40, 90, [20, 40]], [80, 70, [33, 17]], [95, 30, [16, 16]]]) {
    const body = {sx: 7, sy: 5, w, h: 50, dx, dy: 155}, x = 100, q = coverBody(body, {x, y: 200, reach: 21, width: 16, tuft, frame: 0, extent: (h, l) => (l === 16 ? sides.map((n) => Math.min(h, n)) : [h, h])}), seen = new Set();
    for (const b of q.body) { assert.deepEqual([b.dx - b.sx, b.dy - b.sy], [dx - 7, 150]); for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const k = (b.dx + i) + ',' + (b.dy + j); assert.ok(!seen.has(k), 'dobrado ' + k); seen.add(k); } }
    for (let j = 155; j < 205; j++) for (let i = dx; i < dx + w; i++) { const up = 200 - j, out = i < x - sides[0] || i >= x + sides[1], mid = i >= x - 8 && i < x + 8; assert.equal(seen.has(i + ',' + j), out || up > 16 || (mid && up > 13), i + ',' + up); }
    assert.ok(q.body.every((b) => b.w > 0 && b.h > 0));
  }
  const odd = coverBody({sx: 0, sy: 0, w: 60, h: 50, dx: 70, dy: 155}, {x: 100, y: 200, reach: 21, width: 40, tuft, frame: 0, extent: (h, l) => (l === 8 ? [8, 20] : [h, h])}); assert.deepEqual(odd.leaves.map((b) => [b.dx, b.w]), [[90, 32]]);
  assert.deepEqual(tuftRow({...tuft, pieces: [...tuft.pieces].reverse()}, 25).pieces.map((p) => p.w), [32]);
});

test('calcanhar erguido: fora do tufo o corte sobe 3 px', () => {
  const q = coverBody({sx: 0, sy: 0, w: 32, h: 40, dx: 84, dy: 164}, {x: 100, y: 200, reach: 21, width: 16, tuft, frame: 0, extent: (h, l) => [Math.max(h, l), Math.max(h, l)]}), at = (x, up) => q.body.some((b) => x >= b.dx && x < b.dx + b.w && 200 - up >= b.dy && 200 - up < b.dy + b.h);
  assert.deepEqual([13, 14, 16, 17].map((u) => [at(86, u), at(100, u), at(114, u)]), [[false, false, false], [false, true, false], [false, true, false], [true, true, true]]);
});

test('fora da grama a peça é a mesma da FIELD-A, sem cópia, e sem nenhum rascunho na memória', () => {
  const kit = open(), q = F.who('t', 200, 160), v = kit.fx.update(F.input([q], 0)), e = kit.bridge.frame(v), it = {id: 't', foot: {x: 200, y: 160}, level: 0, z: 0, body: {}, blits: []};
  assert.equal(e.actors ? e.actors([it])[0] : it, it);
  let made = 0; const b = createRenderBridge({effects: kit.fx, map, image: F.image, effectsImage: F.fxImage, createCanvas: () => { made++; return null; }});
  const g = F.who('t', 88, 218), w = kit.fx.update(F.input([g], 16)); A.buildDrawList({map, atlas, state: F.state([g]), view: {x: 0, y: 0, w: 480, h: 320}, time: 16, extra: b.frame(w)}); assert.equal(made, 0);
});

test('a sombra do pé some na grama alta e volta do lado de fora', () => {
  const has = (q) => F.draw([q], {...F.around(q), kit: open()}).info.list.find((i) => i.id === 'sombra:chao'), n = (i) => (i ? (i.blits || []).length : 0), out = has(F.who('t', 200, 160));
  const diff = (q) => { const o = F.around(q), a = F.draw([q], {...o, kit: open(), skip: (i) => i.id === 't'}).canvas, b = F.draw([q], {...o, kit: open(), skip: (i) => i.id === 't' || shadow.has(i.id)}).canvas; let k = 0; for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) if (a.rgb(x, y) !== b.rgb(x, y)) k++; return k; };
  assert.ok(out && diff(F.who('t', 200, 160)) > 40); assert.equal(n(has(F.who('t', 88, 218))) && diff(F.who('t', 88, 218)), 0);
});

test('dois na grama: quem está atrás aparece pelo lado e por cima do corte de quem está na frente, sem buraco', () => {
  const o = {w: 90, h: 80, camera: {x: 45, y: 165, zoom: 1}}, skip = (i) => shadow.has(i.id), a = F.who('a', 84, 208), b = F.who('b', 90, 222), go = (l) => F.draw(l, {...o, skip, kit: open()}).canvas;
  const both = go([a, b]), one = go([a]), two = go([b]), bare = F.draw([a], {...o, effects: false, skip: (i) => skip(i) || i.id === 'a'}).canvas; let n = 0;
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const f = two.rgb(x, y) !== bare.rgb(x, y); assert.equal(both.rgb(x, y), f ? two.rgb(x, y) : one.rgb(x, y)); if (!f && one.rgb(x, y) !== bare.rgb(x, y)) n++; }
  assert.ok(n > 40);
});

test('zona de sombra, zoom inteiro e câmera quebrada: o mesmo corte, e cada pixel vira um bloco', () => {
  const list = [F.who('t', 88.4, 218.6, {shaded: true}), F.who('u', 104.5, 224.2)], ref = F.draw(list, {w: 70, h: 60, camera: {x: 58, y: 186, zoom: 1}, kit: open()}).canvas;
  for (let zoom = 1; zoom <= 4; zoom++) for (const [cx, cy] of [[60, 190], [60.4, 190.7]]) {
    const {canvas, info} = F.draw(list, {w: 50 * zoom, h: 44 * zoom, camera: {x: cx, y: cy, zoom}, kit: open()}), {view: v, sub} = info;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) assert.equal(canvas.rgb(x, y), ref.rgb(v.x + Math.floor((x + sub.x) / zoom) - 58, v.y + Math.floor((y + sub.y) / zoom) - 186));
  }
});

test('as folhas de sprite e de efeito nunca são alteradas', () => {
  const copy = () => [F.image, F.fxImage].map((i) => Buffer.from(i.data.buffer.slice(0))), before = copy(); for (let k = 0; k < 20; k++) F.draw([F.who('t', 70 + k, 210 + k, {shaded: k % 2 > 0})], {kit: open()});
  copy().forEach((b, i) => assert.ok(Buffer.compare(b, before[i]) === 0));
});

test('500 na grama: ninguém some e cada um vira no máximo 7 recortes simples', () => {
  const kit = open(), names = ['pessoa', 'pequeno', 'largo'], crowd = Array.from({length: 500}, (_, n) => F.who('p' + n, 34 + (n * 7.3) % 108, 178 + (n * 3.1) % 92, {direction: n % 8, profile: names[n % 3]}));
  const list = A.buildDrawList({map, atlas, state: F.state(crowd), view: {x: 0, y: 0, w: 480, h: 320}, time: 0, extra: kit.bridge.frame(kit.fx.update(F.input(crowd, 0)))}).filter((i) => i.kind === 'actor');
  assert.equal(list.length, 500); for (const i of list) assert.ok(i.blits.length >= 1 && i.blits.length <= 7, i.blits.length);
});

test('configuração ruim para na montagem, com código', () => {
  const code = (f) => { try { f(); } catch (e) { return e.code; } return null; }, fx = (o) => createFieldEffects({catalog, rules: grassRules, profiles, ...o}), rule = (r) => code(() => fx({rules: {a: r}})), cat = (t) => code(() => fx({catalog: {...catalog, tufts: {alto: {...tuft, ...t}}}}));
  for (const r of [{cover: 'grass'}, {cover: 'grass', height: 21}, {cover: 'grass', tuft: 'alto'}, {cover: 'none', height: 3}, {cover: 'none', tuft: 'alto'}, {cover: 'grass', tuft: 'alto', height: 0}, {cover: 'grass', tuft: 'alto', height: 256}]) assert.equal(rule(r), 'bad-rules', JSON.stringify(r));
  assert.equal(rule({cover: 'grass', tuft: 'outro', height: 21}), 'unknown-effect'); assert.equal(rule({cover: 'grass', tuft: 'alto', height: 255}), null);
  for (const t of [{frames: 0}, {frameMs: 0}, {cut: 21}, {cut: 0}, {cut: 5}, {pieces: []}, {pieces: [{x: 0, y: 0, w: 0}]}]) assert.equal(cat(t), 'bad-tuft', JSON.stringify(t)); assert.equal(cat({frames: 4}), 'bad-catalog');
  for (const p of [{shoulder: 0}, {width: 0}, {width: 513}]) assert.equal(code(() => fx({profiles: {a: {...base.pessoa, ...p}}})), 'bad-profile');
  const painted = {...map, layers: [...map.layers, {id: 'x', role: 'strips', level: 0, rows: map.materials.levels[0].map((r) => r.replace(/[^t]/g, '.'))}]}; assert.equal(code(() => createRenderBridge({effects: fx(), map: painted, image: F.image, effectsImage: F.fxImage, createCanvas: () => null})), 'double-cover');
  assert.deepEqual(rulesFromWorld({terrain: {tallGrass: {cover: 'foot-effect', coverEffect: 'moita', stepEffect: 'folhas', speed: 60}}}, {grass: {tallGrass: {tuft: 'alto', height: 21}}}), {tallGrass: {cover: 'grass', tuft: 'alto', height: 21, stepEffect: 'folhas'}});
});

test('ombro medido no desenho: acha o pescoço, e sem ele usa metade da altura', () => {
  assert.equal(measureShoulder([0, 0, 10, 12, 12, 10, 4, 8, 9, 9, 8, 6]), 6);                      /* cabeça, pescoço fino, corpo */
  assert.equal(measureShoulder([1, 1, 1, 1, 1, 1, 12, 12, 12, 12]), 2);                               /* orelha comprida */
  assert.equal(measureShoulder([6, 10, 12, 12, 12, 10]), 3); assert.equal(measureShoulder([5]), 1); assert.throws(() => measureShoulder([0, 0]), {code: 'bad-sheet'});
});
