import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, atlas, bodyPixels, draw, image, list, map, scene, visible} from './apoio.js';
import {elevationAt, groundDepth, surfaceRowDepth} from '../index.js';

/* O bloco do platô no mapa: tampo de y 48 a 112, paredão até 144, x de 288 a 432, escada de 336 a 368 entre y 96 e 144. */
const P = {x0: 288, x1: 432, top: 48, rim: 112, foot: 144}, SPRITES = ['exploradora', 'jardineiro', 'bolota'];
const only = (roles) => draw(scene([actor('t', 20, 300)]), {skip: (q) => !roles.includes(q.id.split(':')[0])}).canvas;
const BG = 0x1d4f38, mask = (id) => { const c = only([id]); return (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && c.key(x, y) !== BG; };
const top = mask('plato-tampo'), face = mask('plato-face'), stair = mask('escada'), high = (x, y) => top(x, y) || face(x, y) || stair(x, y);
const pos = (l, id) => l.findIndex((q) => q.id === id);

test('tampo, face e escada são planos separados e nenhum pixel está em dois', () => {
  const n = [0, 0, 0];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) { const a = [top(x, y), face(x, y), stair(x, y)]; a.forEach((v, k) => { n[k] += v; }); assert.ok(a.filter(Boolean).length <= 1, x + ',' + y); }
  assert.ok(n.every((v) => v > 500), n.join(' '));
  for (let x = P.x0 + 8; x < P.x1 - 8; x++) for (let y = P.top + 4; y < P.foot; y++) assert.ok(high(x, y), 'buraco no platô em ' + x + ',' + y);
});

test('norte: descendo no nível 0, nenhum pixel do corpo aparece por cima do platô, em linha nenhuma', () => {
  for (const sprite of SPRITES) for (const x of [296, 320, 352, 400, 424]) for (let y = 40; y < P.foot; y += 1) {
    if (sprite !== 'exploradora' && y % 4) continue;
    if (x === 352 && y > 96) break;                             /* dali para baixo é a escada, que é passagem */
    const s = scene([actor('t', x, y, {sprite})]), v = visible(s, 't');
    for (const p of v.seen) assert.ok(!high(p.x, p.y), `${sprite} nível 0 em ${x},${y}: pixel ${p.x},${p.y} sobre o platô`);
  }
});

test('a contraprova do Dot: x 350, y 80, nível 0, tem 0 pixels visíveis (eram 304)', () => {
  const see = (y) => visible(scene([actor('t', 350, y)]), 't').seen.length;
  assert.ok(see(47) > 200); assert.equal(see(80), 0); assert.equal(see(96), 0); assert.ok(see(68) <= see(60) && see(60) <= see(54));
});

test('laterais: ao lado do bloco, só some o que encosta nele; e a parte de fora fica inteira', () => {
  for (const [x, side] of [[282, 'oeste'], [438, 'leste']]) for (let y = 50; y < P.foot; y += 2) {
    const v = visible(scene([actor('t', x, y)]), 't'), out = v.all.filter((p) => !high(p.x, p.y));
    for (const p of v.seen) assert.ok(!high(p.x, p.y), side + ' y ' + y);
    assert.equal(v.seen.length, out.length, side + ' y ' + y); assert.ok(out.length > v.all.length * .6);
  }
});

test('sul: na frente do paredão o corpo aparece inteiro', () => {
  for (const x of [292, 320, 352, 420]) for (const y of [144, 145, 150, 160]) { const v = visible(scene([actor('t', x, y)]), 't'); assert.equal(v.seen.length, v.all.length, x + ',' + y); }
});

test('em cima, no nível 1, o corpo aparece inteiro em todo o tampo, mesmo com alguém escondido atrás', () => {
  for (const other of [[], [actor('z', 312, 70), actor('w', 380, 90)]]) for (let y = 52; y <= 110; y += 3) for (const x of [296, 330, 352, 380, 424]) {
    if (x === 352 && y > 96) continue;                          /* ali é a escada */
    const s = scene([actor('t', x, y, {level: 1}), ...other]), v = visible(s, 't');
    const tree = map.objects.find((o) => o.id === 'arvorezinha-plato'), rock = map.objects.find((o) => o.id === 'pedra-b');
    if ([tree, rock].some((o) => Math.abs(o.x - x) < 34 && o.y > y)) continue;
    assert.equal(v.seen.length, v.all.length, x + ',' + y);
  }
});

test('mesmo x e y: quem decide é a altura real, não a imagem', () => {
  const low = visible(scene([actor('t', 330, 70)]), 't'), up = visible(scene([actor('t', 330, 70, {level: 1})]), 't');
  assert.ok(low.seen.every((p) => p.y < P.top + 2)); assert.equal(up.seen.length, up.all.length);
});

test('dois no nível 0 em linhas diferentes: o tampo é cortado uma vez para cada um, sem trocar um pixel do chão', () => {
  const s = scene([actor('a', 312, 84), actor('b', 400, 92), actor('c', 330, 100, {level: 1})]), l = list(s), cuts = l.filter((q) => q.layer && q.layer.id === 'plato-tampo');
  assert.ok(cuts.length >= 3); assert.deepEqual(cuts.map((q) => q.rows[0]).slice(1), cuts.map((q) => q.rows[1]).slice(0, -1));
  for (const id of ['a', 'b']) assert.equal(visible(s, id).seen.length, 0);
  assert.equal(visible(s, 'c').seen.length, visible(s, 'c').all.length);
  const hidden = draw(s, {skip: (q) => q.id === 'c'}).canvas, none = draw(scene([actor('x', 20, 300)]), {skip: (q) => q.kind === 'actor'}).canvas;
  for (let y = 52; y < 108; y++) for (let x = 292; x < 428; x++) if (Math.abs(x - 330) > 10 || Math.abs(y - 99) > 5) assert.equal(hidden.key(x, y), none.key(x, y), x + ',' + y);
});

test('escada: subindo ou descendo o corpo nunca é cortado e a ordem não salta com a troca de nível', () => {
  let last = null;
  for (let y = 150; y >= 90; y--) for (const level of y > 144 ? [0] : y > 96 ? [0, 1] : [1]) {
    const v = visible(scene([actor('t', 352, y, {level, direction: 4})]), 't'); assert.equal(v.seen.length, v.all.length, 'y ' + y + ' nível ' + level);
    const d = groundDepth(map, level, 352, y); if (last !== null) assert.ok(last - d >= 0 && last - d <= 1, 'salto em y ' + y + ': ' + last + ' → ' + d); last = d;
  }
  for (let y = 97; y <= 144; y++) assert.equal(groundDepth(map, 0, 352, y), groundDepth(map, 1, 352, y));
});

/* quantos pixels do chão escurecem por causa do ator, tirando o corpo dele */
const clean = {...map, shades: []};                           /* sem a sombra fixa do paredão, que já cobre o pé da escada */
function shadeArea(x, y, level, m = map) {
  const s = scene([actor('t', x, y, {level})]), a = draw(s, {m, skip: (q) => q.id === 't'}).canvas, b = draw(scene([actor('t', 20, 300)]), {m, skip: (q) => q.kind === 'actor'}).canvas, out = [];
  for (let j = y - 12; j < y + 12; j++) for (let i = x - 14; i < x + 14; i++) if (a.key(i, j) !== b.key(i, j)) out.push([i, j]);
  return out;
}

test('sombra na rampa: existe do pé ao alto, igual nos dois níveis e sempre com a área inteira', () => {
  const n = [];
  for (let y = 156; y >= 84; y--) {
    const both = (y > 144 ? [0] : y > 96 ? [0, 1] : [1]).map((l) => shadeArea(352, y, l, clean)); if (both[1]) assert.deepEqual(both[0], both[1], 'y ' + y);
    n.push(both[0].length);
  }
  const s = atlas.sprites['sombra-pe']; let full = 0; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) full += image.at(s.x + i, s.y + j)[3] > 0;
  assert.ok(n.every((v) => v === full), 'área por linha: ' + n.join(','));
});

test('a sombra de quem está em cima não escorre para o paredão nem para o chão lá embaixo', () => {
  for (const [x, y] of [[300, 111], [291, 80], [429, 80], [410, 111]]) for (const [i, j] of shadeArea(x, y, 1)) assert.ok(top(i, j), `${x},${y}: ${i},${j}`);
  for (const [i, j] of shadeArea(300, 146, 0)) assert.ok(!high(i, j));
  assert.equal(shadeArea(330, 90, 0).length, 0);                /* escondido atrás: a sombra também some */
});

test('fatia do tampo: a profundidade cresce com a linha e nunca passa da frente do bloco', () => {
  for (const l of map.layers.filter((q) => q.role === 'surface')) { let last = -1; for (let y = P.top; y < 150; y++) { const d = surfaceRowDepth(map, l, y); assert.ok(d >= last && d < P.foot); last = d; } }
  assert.equal(elevationAt(map, 1, 300, 80), 32); assert.equal(elevationAt(map, 0, 300, 80), 0);
});
