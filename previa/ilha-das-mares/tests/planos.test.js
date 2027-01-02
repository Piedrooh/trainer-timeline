/* Só roda com a arte privada: ARTE=<pasta com atlas-*.png e grama.png> CANVAS=<módulo @napi-rs/canvas> node --test planos.test.js */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {alcance, mapa, modulos, novo, planos, sorteio} from './apoio.js';
import {criaTela} from '../src/motor.js';

const A = process.env.ARTE, C = process.env.CANVAS, op = {skip: A && C ? false : 'sem a arte privada'};
const cv = op.skip ? null : (await import(C)).default, imagens = {};
if (cv) for (const n of ['ilha', 'estacao', 'toca']) imagens[n] = await cv.loadImage(join(A, 'atlas-' + n + '.png'));
if (cv) imagens.grama = await cv.loadImage(join(A, 'grama.png'));
const px = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
const cena = (o, w = 256, h = 192) => { const campo = novo(o), canvas = cv.createCanvas(w, h); return {campo, canvas, tela: criaTela({modulos, campo, canvas, imagens, createCanvas: cv.createCanvas})}; };

test('o atlas é o do manifesto', op, () => { for (const [n, p] of Object.entries(planos)) assert.equal(createHash('sha256').update(readFileSync(join(A, p.imagem))).digest('hex'), p.sha256, n); });

test('sem ninguém em cena, a soma dos planos é a imagem do chão, pixel por pixel', op, () => {
  for (const id of ['ilha', 'estacao', 'toca']) {
    const m = mapa(id), c = cv.createCanvas(m.width, m.height), g = c.getContext('2d'), b = cv.createCanvas(m.width, m.height), h = b.getContext('2d'), p = planos[id];
    for (const q of [g, h]) q.drawImage(imagens[id], 0, 16, m.width, m.height, 0, 0, m.width, m.height);
    for (const o of [...p.planos].sort((x, y) => x.pe - y.pe)) { const s = p.atlas.sprites[o.id]; g.drawImage(imagens[id], s.x, s.y, s.w, s.h, o.x, o.pe - s.anchor[1], s.w, s.h); }
    assert.ok(Buffer.from(px(c)).equals(Buffer.from(px(b))), id);
  }
});

test('nenhum recorte de terreno acompanha o personagem: o que muda na tela cabe no desenho dos dois, nas folhas e na sombra', op, () => {
  for (const [id, x, y, n] of [['ilha', 856, 1664, 70], ['estacao', 272, 232, 14], ['toca', 185, 300, 16]]) {
    const todos = alcance(id, x, y), r = sorteio(id.length * 31);
    for (let i = 0; i < n; i++) {
      const {campo, canvas, tela} = cena({inicio: {mapId: id, ...todos[Math.floor(r() * todos.length)]}}), d = [Math.floor(r() * 3) - 1, Math.floor(r() * 3) - 1];
      for (let t = 0; t < 25; t++) campo.anda(1 / 60, ...d); if (campo.vista().mapId !== id) continue;
      const q = tela.desenha(1 / 60, {zoom: 1, corte: true}), cheio = Uint8Array.from(px(canvas)), v = q.view;
      tela.desenha(0, {zoom: 1, skip: (it) => it.kind === 'actor' || it.kind === 'shade'}); const vazio = px(canvas);
      const gente = q.list.filter((it) => it.kind === 'actor' || it.kind === 'shade').flatMap((it) => it.blits);
      for (let k = 0; k < vazio.length; k += 4) if (cheio[k] !== vazio[k] || cheio[k + 1] !== vazio[k + 1] || cheio[k + 2] !== vazio[k + 2]) {
        const X = v.x + (k / 4) % canvas.width, Y = v.y + Math.floor(k / 4 / canvas.width);
        assert.ok(gente.some((b) => X >= b.dx && X < b.dx + b.w && Y >= b.dy && Y < b.dy + b.h), id + ' ' + X + ',' + Y);
      }
    }
  }
});

/* quantos pixels do treinador aparecem, do total da folha dele naquele quadro */
function visto(mapId, x, y, norte = false) {
  const {canvas, tela} = cena({inicio: {mapId, x, y}, norteAberto: norte, companheiro: false}), q = tela.desenha(0, {zoom: 1, corte: true}), a = Uint8Array.from(px(canvas));
  tela.desenha(0, {zoom: 1, skip: (it) => it.kind === 'object'}); const b = Uint8Array.from(px(canvas)); tela.desenha(0, {zoom: 1, skip: (it) => it.kind === 'object' || it.kind === 'actor'}); const c = px(canvas);
  const v = q.view, pe = q.vista.actor; let corpo = 0, fica = 0, baixo = 0, baixoFica = 0;
  for (let k = 0; k < c.length; k += 4) { const dif = (p, r) => p[k] !== r[k] || p[k + 1] !== r[k + 1] || p[k + 2] !== r[k + 2]; if (!dif(b, c)) continue; const Y = v.y + Math.floor(k / 4 / canvas.width); corpo++; if (Y > pe.y - 10) baixo++; if (!dif(a, b)) { fica++; if (Y > pe.y - 10) baixoFica++; } }
  return {parte: fica / corpo, pes: baixoFica / baixo};
}

test('atrás some, na frente aparece: casas, silo, palmeiras, mesa, balcão e paredes da frente', op, () => {
  for (const [nome, id, x, y, min, max] of [
    ['atrás da sede', 'ilha', 374, 712, 0, .35], ['na frente da sede', 'ilha', 372, 846, 1, 1], ['atrás da casa oeste', 'ilha', 155, 674, .2, .7], ['atrás do silo', 'ilha', 1510, 729, .1, .8],
    ['atrás da palmeira da praia', 'ilha', 228, 1470, 0, .4], ['na frente da palmeira da praia', 'ilha', 228, 1534, 1, 1],
    ['na frente da mesa de mapa', 'estacao', 272, 206, 1, 1], ['atrás do balcão', 'estacao', 430, 141, .3, .9], ['na frente do balcão', 'estacao', 420, 174, 1, 1]]) {
    const q = visto(id, x, y); assert.ok(q.parte >= min && q.parte <= max, nome + ': ' + q.parte.toFixed(2));
  }
  const mesa = visto('estacao', 272, 164); assert.ok(mesa.parte < .95 && mesa.pes < .5, 'atrás da mesa: ' + JSON.stringify(mesa));
  const parede = visto('toca', 88, 406); assert.ok(parede.pes < 1, 'parede da frente da toca: ' + JSON.stringify(parede));
});

test('a grama alta cobre a perna e deixa a cabeça', op, () => {
  const m = mapa('ilha'), g = []; m.grids.material.forEach((l, y) => [...l].forEach((c, x) => c === 'g' && m.grids.material[y - 1][x] === 'g' && m.grids.material[y][x + 1] === 'g' && m.grids.collision[y][x] === '.' && g.push([x, y])));
  assert.ok(g.length > 8);
  for (const [x, y] of g) { const {tela} = cena({inicio: {mapId: 'ilha', x: x * 16 + 12, y: y * 16 + 12}, companheiro: false}), q = tela.desenha(.016, {zoom: 1, corte: true}), a = q.list.find((i) => i.kind === 'actor'); assert.ok(a.blits.length > 1, x + ',' + y); }
});

test('a areia guarda a pegada por uns segundos, e capim, pedra e água não', op, () => {
  const anda = (x, y, dx, dy, n) => { const {campo, tela} = cena({inicio: {mapId: 'ilha', x, y}}); let q; for (let t = 0; t < n; t++) { campo.anda(1 / 60, dx, dy); q = tela.desenha(1 / 60, {zoom: 1}); } return {campo, tela, pegadas: () => tela.desenha(1 / 60, {zoom: 1}).list.filter((i) => i.kind === 'step'), q}; };
  const a = anda(120, 1600, 1, 0, 90), m = a.pegadas(); assert.ok(m.length >= 6, 'pegadas: ' + m.length);
  const pe = a.campo.vista().actor; assert.ok(m.some((i) => pe.x - i.x > 60), 'a pegada fica onde o pé pisou');
  for (let t = 0; t < 360; t++) a.tela.desenha(1 / 60, {zoom: 1}); assert.equal(a.pegadas().length, 0, 'some sozinha');
  assert.equal(anda(568, 1230, 1, 0, 60).pegadas().length, 0, 'no capim'); assert.equal(anda(150, 1694, 1, 0, 40).pegadas().length, 0, 'na água');
});

test('água rasa: metade da perna some e a ondinha fica em volta, metade atrás e metade na frente', op, () => {
  for (const [x, y] of [[236, 1697], [1500, 1700], [60, 1676]]) {
    const {tela} = cena({inicio: {mapId: 'ilha', x, y}, companheiro: false}), a = tela.desenha(.016, {zoom: 1, corte: true}).list.find((i) => i.kind === 'actor');
    assert.equal(a.cut, 5, x + ',' + y); assert.equal(a.blits.length, 3); assert.equal(a.blits[1], a.body);
  }
  const {tela} = cena({inicio: {mapId: 'ilha', x: 236, y: 1620}, companheiro: false}); assert.equal(tela.desenha(.016, {zoom: 1, corte: true}).list.find((i) => i.kind === 'actor').cut, 0);
});

test('chão que aparece entre as folhas não cobre ninguém: debaixo da palmeira só folha e tronco tampam', op, () => {
  const visto = (x, y) => {
    const {canvas, tela} = cena({inicio: {mapId: 'ilha', x, y}, companheiro: false}); tela.desenha(.016, {zoom: 1, corte: true}); const a = Uint8Array.from(px(canvas));
    tela.desenha(0, {zoom: 1, skip: (i) => i.kind === 'actor' || i.kind === 'shade'}); const b = px(canvas); let n = 0;
    for (let k = 0; k < b.length; k += 4) n += a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]; return n;
  };
  const livre = visto(400, 1600);
  for (const [x, y, parte] of [[250, 1490, .75], [240, 1480, .75], [648, 1540, .9], [1150, 1545, .9], [1545, 1490, .7]]) { const v = visto(x, y) / livre; assert.ok(v >= parte, x + ',' + y + ': ' + v.toFixed(2)); }
});
