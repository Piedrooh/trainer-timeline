import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, atlas, draw, image, map, scene, Soft} from './apoio.js';
import {chooseZoom, createCamera, createFieldRenderer, followCamera, quantizeCamera, viewSize} from '../index.js';

const SCREENS = [[1280, 720], [1920, 1080], [2560, 1440], [390, 560], [1170, 1680], [1080, 1900], [2532, 1170], [360, 420], [1366, 768], [1600, 900], [1920, 400], [3440, 1440]];

test('zoom inteiro em toda tela, sem mostrar além do mapa', () => {
  for (const [w, h] of SCREENS) {
    const z = chooseZoom(w, h, map), v = viewSize(w, h, z);
    assert.ok(Number.isInteger(z) && z >= 1); assert.ok(v.w <= map.width && v.h <= map.height, `${w}x${h}: ${v.w}x${v.h}`); assert.ok(Math.min(v.w, v.h) >= 90);
  }
});

test('origem e sobra: volta exata à posição, em px da tela', () => {
  for (const z of [1, 2, 3, 5, 6]) for (let k = -40; k < 400; k++) {
    const x = k * .37, q = quantizeCamera({x, y: -x}, z);
    assert.ok(q.subX >= 0 && q.subX < z && q.subY >= 0 && q.subY < z); assert.equal(q.ix * z + q.subX, Math.round(x * z) + 0); assert.ok(Math.abs(q.ix + q.subX / z - x) <= .5 / z + 1e-9);
  }
});

test('pixel-perfect: com a câmera em fração, cada px do mapa continua um quadrado inteiro na mesma malha', () => {
  for (const [z, cx, cy] of [[3, 40.34, 150.67], [4, 120.5, 100.25], [2, 10.49, 60.51]]) {
    const W = 120, H = 90, s = scene([actor('t', cx + 20, cy + 15)], {camera: {x: cx, y: cy, zoom: z}}), {canvas: c, info} = draw(s, {w: W, h: H});
    const ref = draw(scene([actor('t', cx + 20, cy + 15)])).canvas;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) assert.equal(c.key(x, y), ref.key(info.view.x + Math.floor((x + info.sub.x) / z), info.view.y + Math.floor((y + info.sub.y) / z)), `zoom ${z} em ${x},${y}`);
  }
});

function walk({vx, vy, x = 200, y = 160, secs = 2, fps = 60, zoom = 3, view = {w: 220, h: 130}}) {
  let cam = createCamera({zoom}), dir = (Math.round(Math.atan2(vx, vy) / (Math.PI / 4)) + 8) % 8; const log = [];
  cam = followCamera(cam, {x, y, direction: dir, moving: false}, 0, view, map);
  for (let k = 0; k < secs * fps; k++) {
    x += vx / fps; y += vy / fps; cam = followCamera(cam, {x, y, direction: dir, moving: true}, 1 / fps, view, map);
    const q = quantizeCamera(cam, zoom); log.push({sx: (Math.round(x) - q.ix) * zoom - q.subX, sy: (Math.round(y) - q.iy) * zoom - q.subY, cam});
  }
  return log;
}

test('andando reto, o ator desliza para um lado só e depois fica cravado na tela', () => {
  for (const [vx, vy] of [[40, 0], [-33, 0], [0, 17], [23, -11], [-28, 14], [61.3, 0]]) {
    const l = walk({vx, vy, x: vx > 0 ? 140 : 340, y: 160, zoom: 3, secs: 2});
    const go = (k) => { const s = l.map((q, i) => (i ? q[k] - l[i - 1][k] : 0)).filter(Boolean); assert.ok(s.every((v) => v > 0) || s.every((v) => v < 0), `${vx},${vy}: vai e volta em ${k}: ${s}`); return s; };
    for (const v of [...go('sx'), ...go('sy')]) assert.ok(Math.abs(v) <= 3, 'salto de ' + v);
    const end = l.slice(-20); assert.ok(end.every((q) => q.sx === end[0].sx && q.sy === end[0].sy), 'tremeu no fim');
  }
});

test('parando, a câmera assenta e não fica tremendo', () => {
  const view = {w: 220, h: 130}; let cam = walk({vx: 50, vy: 0, x: 140}).at(-1).cam, same = 0;
  for (let k = 0; k < 240; k++) { const n = followCamera(cam, {x: 240, y: 160, direction: 2, moving: false}, 1 / 60, view, map); same = n.x === cam.x && n.y === cam.y ? same + 1 : 0; cam = n; }
  assert.ok(same > 60); assert.equal(cam.ox, 0);
});

test('nas beiradas do mapa a vista para; mapa menor que a tela fica no meio', () => {
  const view = {w: 200, h: 120};
  for (const [x, y] of [[0, 0], [480, 320], [-50, 999], [240, 160]]) for (const direction of [0, 2, 4, 6]) {
    const c = followCamera(createCamera(), {x, y, direction}, 1 / 60, view, map); assert.ok(c.x >= 0 && c.y >= 0 && c.x + view.w <= map.width && c.y + view.h <= map.height);
  }
  const c = followCamera(createCamera(), {x: 10, y: 10}, 0, {w: 600, h: 400}, map); assert.deepEqual([c.x, c.y], [-60, -40]);
});

test('o tempo da câmera não depende dos quadros por segundo', () => {
  const a = walk({vx: 40, vy: 0, fps: 30, secs: 1}).at(-1).cam, b = walk({vx: 40, vy: 0, fps: 120, secs: 1}).at(-1).cam; assert.ok(Math.abs(a.ox - b.ox) < .05);
});

test('a câmera não muda o ator nem a câmera que recebeu', () => {
  const t = Object.freeze({x: 100, y: 100, direction: 2}), c = Object.freeze(createCamera()); assert.notEqual(followCamera(c, t, .016, {w: 200, h: 100}, map), c);
});

test('trocar de tamanho e destruir', () => {
  const canvas = new Soft(300, 200), made = []; const r = createFieldRenderer({canvas, map, atlas, image, createCanvas: (a, b) => { const c = new Soft(a, b); made.push(c); return c; }});
  const s = scene([actor('t', 100, 150)], {camera: {x: 20, y: 90, zoom: 2}});
  r.render(s); const n = made.length; r.render(s); assert.equal(made.length, n, 'quadro parado não cria canvas'); canvas.width = 200; canvas.data = new Uint8ClampedArray(200 * 200 * 4); r.render(s); assert.equal(made.length, n + 2);
  r.destroy(); assert.equal(r.render(s), null); assert.equal(r.chunks, 0);
});
