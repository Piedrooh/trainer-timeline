/* Fiscal dos testes: contas próprias, que não usam nada de src/ para dizer se um caminho bate em parede. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createNavigator, createShapeOracle} from '../index.js';

export const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
export const f06 = JSON.parse(readFileSync(join(HERE, 'fixtures/f06-adaptado.json'), 'utf8'));
export const lcg = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* Distância de um ponto a uma forma, por definição. */
export function shapeGap(shape, x, y) {
  if (shape.rect) {
    const [a, b, w, h] = shape.rect;
    return Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(b - y, 0, y - b - h));
  }
  const [[ax, ay], [bx, by]] = shape.segment;
  const n = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / n));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
}
/* Anda pelo trecho de 0,05 em 0,05 px e devolve a menor folga vista. Parede sem espessura também é pega: entre duas amostras cabem 0,05 px. */
export function worstGap(shapes, a, b) {
  const n = Math.max(1, Math.ceil(dist(a, b) / 0.05));
  let low = Infinity;
  for (let i = 0; i <= n; i++) for (const s of shapes) low = Math.min(low, shapeGap(s, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n));
  return low;
}

export function world(width, height, shapes, options) {
  const oracle = createShapeOracle({width, height, shapes});
  const nav = createNavigator(options);
  nav.setScene({scope: 'conta', sceneSerial: 1, mapId: 'mapa', oracle});
  return {oracle, nav, shapes, width, height};
}
export const request = (more) => ({scope: 'conta', sceneSerial: 1, actorId: 'a', intentVersion: 1, bodyVersion: 1, movementMode: 'walk', dt: 1 / 30, speed: 60, body: {r: 6}, ...more});

/* Anda até parar, conferindo cada passo: nunca maior que a velocidade permite, nunca encostando mais que o raio. */
export function walk(w, more, {ticks = 4000, until = (r) => r.status !== 'moving'} = {}) {
  const q = request(more);
  let pos = q.position;
  const seen = [];
  const log = [];
  for (let t = 0; t < ticks; t++) {
    const r = w.nav.navigate({...q, ...(typeof more.live === 'function' ? more.live(t, pos) : {}), position: pos});
    log.push(r.status);
    if (r.step) {
      const size = dist(pos, r.step);
      assert(size <= q.speed * Math.min(q.dt, 0.1) + 1e-6, 'passo grande demais: ' + size);
      if (size > 0) assert(worstGap(w.shapes, pos, r.step) >= q.body.r - 1e-6, 'encostou na parede');
      pos = r.step;
      seen.push(pos);
    }
    if (until(r)) return {result: r, pos, ticks: t + 1, seen, log};
  }
  return {result: null, pos, ticks, seen, log};
}

/* Módulo da FIELD-D-R1, lido do próprio repositório pelo SHA. Sem o objeto no clone, devolve null e o teste avisa que foi pulado. */
export async function geometryModule() {
  const sha = 'bd495a21366ce64e801298065b560247c5d8a986';
  try {
    const dir = mkdtempSync(join(tmpdir(), 'field-d-'));
    const tar = execFileSync('git', ['-C', join(HERE, '../../..'), 'archive', '--format=tar', sha + ':prototypes/ranger-field/geometry'], {maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore']});
    execFileSync('tar', ['-xf', '-', '-C', dir], {input: tar});
    return await import(pathToFileURL(join(dir, 'index.js')).href);
  } catch { return null; }
}
