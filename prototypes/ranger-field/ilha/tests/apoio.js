import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {montaModulos} from '../ferramentas/modulos.mjs';
import {pecas} from '../src/malha.js';
import {criaCampo, RAIO} from '../src/motor.js';

export const aqui = fileURLToPath(new URL('..', import.meta.url));
export const dado = (n) => JSON.parse(readFileSync(join(aqui, 'dados', n + '.json'), 'utf8'));
export const pasta = await montaModulos(), modulos = await pasta.carrega();
export const mundo = {world: dado('mundo'), art: dado('arte'), maps: ['ilha', 'estacao', 'toca'].map(dado)};
export const planos = Object.fromEntries(['ilha', 'estacao', 'toca'].map((n) => [n, dado('planos-' + n)]));
export const {areas} = dado('areas');
export const novo = (op = {}) => criaCampo({modulos, mundo, planos, ...op});
export const mapa = (id) => mundo.maps.find((m) => m.id === id);
/* oito direções na ordem da FIELD-B */
export const DIR = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
export function sorteio(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Distância do ponto à parede mais perto, com conta própria, sem usar a FIELD-D nem a FIELD-G. Negativa = dentro. */
export function regua(id, op) {
  const m = mapa(id), caixa = new Map();
  for (const p of pecas(m, op)) {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    for (let cy = Math.floor((Math.min(...ys) - 12) / 16); cy <= Math.floor((Math.max(...ys) + 12) / 16); cy++) for (let cx = Math.floor((Math.min(...xs) - 12) / 16); cx <= Math.floor((Math.max(...xs) + 12) / 16); cx++) {
      const k = cx + ',' + cy; if (!caixa.has(k)) caixa.set(k, []); caixa.get(k).push(p);
    }
  }
  return (x, y) => {
    let d = Math.min(x, y, m.width - x, m.height - y, 99);
    for (const p of caixa.get(Math.floor(x / 16) + ',' + Math.floor(y / 16)) ?? []) {
      let dentro = true, sinal = 0;
      for (let i = 0; i < p.length; i++) {
        const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
        if (c && sinal && Math.sign(c) !== sinal) dentro = false; if (c) sinal = Math.sign(c);
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
      }
      if (dentro) return -1;
    }
    return d;
  };
}
export const naRampa = (m, x, y, folga = 0) => m.stairs.find((s) => x >= s.cell.cx * 16 - folga && x <= (s.cell.cx + s.cell.cw) * 16 + folga && y >= s.cell.cy * 16 - folga && y <= (s.cell.cy + s.cell.ch) * 16 + folga);
export {RAIO};

/** Pontos alcançáveis a pé, de 4 em 4 px, com a régua daqui. */
export function alcance(id, x0, y0, op) {
  const m = mapa(id), d = regua(id, op), W = m.width >> 2, H = m.height >> 2, v = new Uint8Array(W * H), fila = [(y0 >> 2) * W + (x0 >> 2)];
  const livre = (k) => d((k % W) * 4, Math.floor(k / W) * 4) >= RAIO - .01;
  v[fila[0]] = 1;
  for (let i = 0; i < fila.length; i++) for (const n of [fila[i] + 1, fila[i] - 1, fila[i] + W, fila[i] - W]) if (n >= 0 && n < v.length && !v[n]) { v[n] = 2; if (livre(n)) { v[n] = 1; fila.push(n); } }
  return fila.map((k) => ({x: (k % W) * 4, y: Math.floor(k / W) * 4}));
}
