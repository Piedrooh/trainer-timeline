/* Recorte escurecido de uma folha, guardado. Multiplica a cor e mantém a forma exata; a folha original nunca é tocada.
   Conta com sprite de pixel opaco ou vazio, como a FIELD-A exige. */
import {need} from './check.js';

export function createTints({createCanvas, max = 512}) {
  need(typeof createCanvas === 'function' && Number.isInteger(max) && max > 0, 'bad-tints', 'createCanvas e max');
  const kept = new Map(), ids = new WeakMap(); let next = 0;
  return {
    /** Troca {sx, sy, w, h, dx, dy} por uma peça pronta, com a própria imagem. */
    apply(image, b, tint) {
      if (!ids.has(image)) ids.set(image, ++next);
      const key = [ids.get(image), b.sx, b.sy, b.w, b.h, tint].join('|');
      let c = kept.get(key);
      if (c) kept.delete(key);
      else {
        c = createCanvas(b.w, b.h); const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.fillStyle = '#' + tint.map((v) => v.toString(16).padStart(2, '0')).join(''); g.fillRect(0, 0, b.w, b.h);
        for (const op of ['multiply', 'destination-in']) { g.globalCompositeOperation = op; g.drawImage(image, b.sx, b.sy, b.w, b.h, 0, 0, b.w, b.h); }
        g.globalCompositeOperation = 'source-over';
      }
      kept.set(key, c);
      if (kept.size > max) kept.delete(kept.keys().next().value);
      return {image: c, sx: 0, sy: 0, w: b.w, h: b.h, dx: b.dx, dy: b.dy};
    },
    get size() { return kept.size; },
  };
}
