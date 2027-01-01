/* Canvas 2D de mentira, só com o que o renderer usa, e leitor de PNG. Assim os testes conferem pixel por pixel sem instalar nada.
   Qualquer chamada fora desta lista quebra o teste de propósito. */
import fs from 'node:fs';
import zlib from 'node:zlib';

export class Soft {
  constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); this.calls = 0; }
  getContext() { return this.g || (this.g = new Ctx(this)); }
  at(x, y) { const k = (y * this.width + x) * 4; return [...this.data.slice(k, k + 4)]; }
  key(x, y) { const k = (y * this.width + x) * 4, d = this.data; return d[k] * 65536 + d[k + 1] * 256 + d[k + 2] + (d[k + 3] === 255 ? 0 : -1e9); }
}
const int = (...v) => { for (const n of v) if (!Number.isInteger(n)) throw new Error('coordenada quebrada: ' + n); };

class Ctx {
  constructor(c) { this.c = c; this.fillStyle = '#000000'; this.globalCompositeOperation = 'source-over'; this.imageSmoothingEnabled = true; }
  set globalAlpha(v) { throw new Error('globalAlpha não entra neste renderer'); }
  clearRect(x, y, w, h) { int(x, y, w, h); this.#rect(x, y, w, h, [0, 0, 0, 0]); }
  fillRect(x, y, w, h) { int(x, y, w, h); const s = this.fillStyle; this.#rect(x, y, w, h, [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16)).concat(255)); }
  #rect(x, y, w, h, p) {
    const {data, width, height} = this.c;
    for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) data.set(p, (j * width + i) * 4);
  }
  drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh) {
    int(sx, sy, sw, sh, dx, dy, dw, dh);
    if (this.imageSmoothingEnabled) throw new Error('suavização ligada');
    if (sx < 0 || sy < 0 || sx + sw > im.width || sy + sh > im.height) throw new Error('recorte fora da imagem');
    const kx = dw / sw, ky = dh / sh, {data, width, height} = this.c, s = im.data, op = this.globalCompositeOperation, mul = op === 'multiply', keep = op === 'destination-in';
    if (!mul && !keep && op !== 'source-over') throw new Error('mistura inesperada');
    int(kx, ky); this.c.calls++;
    if (keep && !(kx === 1 && ky === 1 && !dx && !dy && dw >= width && dh >= height)) throw new Error('destination-in só cobrindo o canvas inteiro');
    for (let j = Math.max(0, dy); j < Math.min(height, dy + dh); j++) for (let i = Math.max(0, dx); i < Math.min(width, dx + dw); i++) {
      const a = ((sy + Math.floor((j - dy) / ky)) * im.width + sx + Math.floor((i - dx) / kx)) * 4, b = (j * width + i) * 4;
      if (!s[a + 3]) { if (keep) data.fill(0, b, b + 4); continue; }
      if (keep) continue;
      if (s[a + 3] !== 255) throw new Error('pixel meio transparente');
      if (mul && data[b + 3] !== 255) throw new Error('sombra fora da superfície');
      for (let c = 0; c < 3; c++) data[b + c] = mul ? Math.round((data[b + c] * s[a + c]) / 255) : s[a + c];
      data[b + 3] = 255;
    }
  }
}

export function readPng(file) {
  const b = fs.readFileSync(file); let p = 8, w, h, type, pal, trns; const idat = [];
  while (p < b.length) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); p += 12 + n;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; if (d[8] !== 8 || d[12]) throw new Error('PNG fora do esperado'); }
    if (t === 'PLTE') pal = d; if (t === 'tRNS') trns = d; if (t === 'IDAT') idat.push(d);
  }
  const ch = {2: 3, 3: 1, 6: 4}[type], raw = zlib.inflateSync(Buffer.concat(idat)), row = w * ch, px = new Uint8Array(row * h), o = new Soft(w, h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const v = raw[y * (row + 1) + 1 + x], l = x >= ch ? px[y * row + x - ch] : 0, u = y ? px[(y - 1) * row + x] : 0, c = x >= ch && y ? px[(y - 1) * row + x - ch] : 0;
      let q = 0;
      if (f === 1) q = l; else if (f === 2) q = u; else if (f === 3) q = (l + u) >> 1;
      else if (f === 4) { const e = l + u - c, A = Math.abs(e - l), B = Math.abs(e - u), C = Math.abs(e - c); q = A <= B && A <= C ? l : B <= C ? u : c; }
      px[y * row + x] = v + q;
    }
  }
  for (let k = 0; k < w * h; k++) {
    if (type === 3) { const i = px[k]; o.data.set([pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2], trns && i < trns.length ? trns[i] : 255], k * 4); }
    else o.data.set([px[k * ch], px[k * ch + 1], px[k * ch + 2], ch === 4 ? px[k * ch + 3] : 255], k * 4);
  }
  return o;
}
