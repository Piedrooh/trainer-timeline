/* Canvas 2D de mentira: só as chamadas que o desenho usa. Chamada desconhecida, suavização, coordenada quebrada ou pixel meio
   transparente derrubam o teste. */
const whole = (list) => { for (const n of list) if (!Number.isInteger(n)) throw new Error('coordenada quebrada: ' + n); };

export class Soft {
  constructor(w, h) { whole([w, h]); this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); this.draws = 0; }
  getContext() { return this.g || (this.g = new Ctx(this)); }
  at(x, y) { const k = (y * this.width + x) * 4; return [...this.data.slice(k, k + 4)]; }
  rgb(x, y) { const k = (y * this.width + x) * 4, d = this.data; return d[k + 3] ? d[k] * 65536 + d[k + 1] * 256 + d[k + 2] : -1; }
}
export const rgb = ([r, g, b]) => r * 65536 + g * 256 + b;

class Ctx {
  constructor(c) { this.c = c; this.fillStyle = '#000000'; this.globalCompositeOperation = 'source-over'; this.imageSmoothingEnabled = true; }
  set globalAlpha(v) { throw new Error('globalAlpha não entra aqui'); }
  clearRect(x, y, w, h) { this.#fill(x, y, w, h, [0, 0, 0, 0]); }
  fillRect(x, y, w, h) {
    if (this.globalCompositeOperation !== 'source-over' || !/^#[0-9a-f]{6}$/.test(this.fillStyle)) throw new Error('fillRect fora do previsto');
    this.#fill(x, y, w, h, [1, 3, 5].map((k) => parseInt(this.fillStyle.slice(k, k + 2), 16)).concat(255));
  }
  #fill(x, y, w, h, p) { whole([x, y, w, h]); const {data, width, height} = this.c; for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) data.set(p, (j * width + i) * 4); }
  drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh) {
    whole([sx, sy, sw, sh, dx, dy, dw, dh]);
    if (this.imageSmoothingEnabled) throw new Error('suavização ligada');
    if (sx < 0 || sy < 0 || sx + sw > im.width || sy + sh > im.height) throw new Error('recorte fora da imagem');
    const kx = dw / sw, ky = dh / sh, {data, width, height} = this.c, s = im.data, op = this.globalCompositeOperation;
    whole([kx, ky]); if (!['source-over', 'multiply', 'destination-in'].includes(op)) throw new Error('mistura inesperada: ' + op);
    if (op === 'destination-in' && (dx || dy || dw < width || dh < height)) throw new Error('destination-in tem de cobrir o canvas todo');
    this.c.draws++;
    for (let j = Math.max(0, dy); j < Math.min(height, dy + dh); j++) for (let i = Math.max(0, dx); i < Math.min(width, dx + dw); i++) {
      const a = ((sy + Math.floor((j - dy) / ky)) * im.width + sx + Math.floor((i - dx) / kx)) * 4, b = (j * width + i) * 4, alpha = s[a + 3];
      if (alpha !== 0 && alpha !== 255) throw new Error('pixel meio transparente');
      if (op === 'destination-in') { if (!alpha) data.fill(0, b, b + 4); continue; }
      if (!alpha) continue;
      if (op === 'multiply' && data[b + 3] !== 255) throw new Error('multiplicação sobre o vazio');
      for (let c = 0; c < 3; c++) data[b + c] = op === 'multiply' ? Math.round(data[b + c] * s[a + c] / 255) : s[a + c];
      data[b + 3] = 255;
    }
  }
}
