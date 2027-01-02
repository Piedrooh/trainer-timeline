/* Catálogo e imagem de efeitos só para os testes: cores chapadas, feitas por conta. Não é arte e não serve de prévia.
   Cada peça tem uma cor própria, para o teste saber de onde veio cada pixel da tela. */
import {Soft} from './tela.js';

export const COR = {atras: [10, 90, 40], frente: [20, 200, 60], poeira: [200, 160, 90], folhas: [140, 220, 20], respingo: [150, 220, 250], tufo: [60, 255, 120]};

export const catalog = {
  schemaVersion: 1, width: 128, height: 96,
  covers: {moita: {frames: 2, pace: 6, sizes: [
    {x: 0, y: 0, cap: 6, mid: 4, h: 7, base: 2},          /* 5 px acima do pé */
    {x: 0, y: 14, cap: 6, mid: 4, h: 12, base: 3}]}},     /* 9 px acima do pé */
  steps: {
    poeira: {x: 0, y: 40, w: 8, h: 6, frames: 4, frameMs: 70, anchor: [4, 5]},
    folhas: {x: 0, y: 48, w: 10, h: 8, frames: 4, frameMs: 80, anchor: [5, 7]},
    respingo: {x: 0, y: 58, w: 12, h: 8, frames: 3, frameMs: 90, anchor: [6, 6]}},
};

/** O mesmo, com um tufo de grama alta em três larguras, nas medidas do Almia. */
export const grassCatalog = {...catalog, width: 144, height: 144,
  tufts: {alto: {frames: 3, frameMs: 100, h: 16, rise: 21, cut: 13, pieces: [{x: 0, y: 96, w: 16}, {x: 0, y: 112, w: 32}, {x: 0, y: 128, w: 48}]}}};

export function effectsImage(c = catalog) {
  const im = new Soft(c.width, c.height), put = (x, y, c) => im.data.set([...c, 255], (y * im.width + x) * 4);
  for (const s of c.covers.moita.sizes) for (let f = 0; f < 2; f++) for (let j = 0; j < s.h; j++) for (let i = 0; i < 2 * s.cap + s.mid; i++) {
    const x = s.x + f * (2 * s.cap + s.mid) + i, tip = j < 2 && (i + f) % 2;                      /* pontas vazadas em cima, cheio embaixo */
    if (!tip) { put(x, s.y + j, COR.atras); put(x, s.y + s.h + j, COR.frente); }
  }
  /* tufo: pontas vazadas nas 8 linhas de cima, cheio na linha do corte, falho embaixo; cada quadro é diferente */
  for (const p of c.tufts ? c.tufts.alto.pieces : []) for (let f = 0; f < 3; f++) for (let j = 0; j < 16; j++) for (let i = 0; i < p.w; i++) if (j < 8 ? (i + f) % 4 === 0 && j > f : j < 11 || (i + j + f) % 3 === 0) put(p.x + f * p.w + i, p.y + j, COR.tufo);
  for (const [n, s] of Object.entries(c.steps)) for (let f = 0; f < s.frames; f++) for (let j = f; j < s.h; j++) for (let i = 0; i < s.w; i++) if ((i + j) % 2 === 0) put(s.x + f * s.w + i, s.y + j, COR[n]);
  return im;
}
