/* Canvas 2D. Junta os planos a cada quadro em px do mapa e amplia uma vez só, por um número inteiro. */
import {buildDrawList} from './drawlist.js';
import {quantizeCamera} from './camera.js';
import {checkCamera, checkMap, need} from './validate.js';

const CHUNK = 8;                                              /* tiles por lado de cada pedaço guardado */

/**
 * @param canvas        tela de saída; o tamanho dela (em px da tela) é de quem chama
 * @param image         assets/atlas.png já carregado
 * @param sprites       {idDoAtor: folha}, se o estado vier sem `sprite`
 * @param createCanvas  (w, h) => canvas; no navegador o padrão basta, nos testes vem um de mentira
 */
export function createFieldRenderer({canvas, map, atlas, image, background = '#1d4f38', maxChunks = 160, sprites = null,
  createCanvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h})}) {
  checkMap(map, atlas);
  const iw = image && (image.naturalWidth || image.width), ih = image && (image.naturalHeight || image.height);
  need(iw >= atlas.tileColumns * atlas.tileSize && ih >= Math.ceil(atlas.tiles / atlas.tileColumns) * atlas.tileSize && Object.values(atlas.sprites).every((q) => q.x + q.w <= iw && q.y + q.h <= ih), 'bad-atlas', 'a imagem não cobre o atlas');
  const out = canvas.getContext('2d'), T = atlas.tileSize, cols = map.width / T, rows = map.height / T, side = CHUNK * T;
  let back = null, shade = null, high = new Map(), chunks = new Map(), dead = false;

  const ctx = (c) => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; };
  function size(w, h) {
    if (back && back.w === w && back.h === h) return;
    const a = createCanvas(w, h), b = createCanvas(w, h);
    back = {w, h, c: a, g: ctx(a)}; shade = {c: b, g: ctx(b)}; high = new Map();
  }

  /** Um plano só, nunca dois juntos: guardar pedaços poupa trabalho e não achata a cena. */
  function chunk(layer, frame, cx, cy) {
    const key = layer.id + '|' + frame + '|' + cx + '|' + cy;
    let c = chunks.get(key);
    if (c !== undefined) { chunks.delete(key); chunks.set(key, c); return c; }
    const grid = layer.frames ? layer.frames[frame] : layer.grid;
    c = null;
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      const q = cx * CHUNK + i, r = cy * CHUNK + j, t = q < cols && r < rows ? grid[r * cols + q] : 0;
      if (!t) continue;
      if (!c) { c = createCanvas(side, side); c.g2 = ctx(c); }
      c.g2.drawImage(image, (t % atlas.tileColumns) * T, Math.floor(t / atlas.tileColumns) * T, T, T, i * T, j * T, T, T);
    }
    chunks.set(key, c);
    if (chunks.size > maxChunks) chunks.delete(chunks.keys().next().value);
    return c;
  }

  function plane(g, it, v) {
    let n = 0;
    const x1 = Math.min(map.width, v.x + v.w), y1 = Math.min(map.height, v.y + v.h);
    for (let cy = Math.max(0, Math.floor(v.y / side)); cy * side < y1; cy++) for (let cx = Math.max(0, Math.floor(v.x / side)); cx * side < x1; cx++) {
      const c = chunk(it.layer, it.frame, cx, cy);
      if (c) { g.drawImage(c, 0, 0, side, side, cx * side - v.x, cy * side - v.y, side, side); n++; }
    }
    return n;
  }
  /** Superfície alta do quadro: os tiles dela e as sombras que caem nela, recortadas pela própria forma. Fica num canvas só dela. */
  function surface(it, v) {
    let s = high.get(it.layer.id), n = 0;
    if (!s) { const c = createCanvas(v.w, v.h); high.set(it.layer.id, s = {c, g: ctx(c)}); }
    s.g.clearRect(0, 0, v.w, v.h); n += plane(s.g, it, v);
    if (n && it.shades.length) {
      shade.g.clearRect(0, 0, v.w, v.h); for (const b of it.shades) { blit(shade.g, b, v); n++; }
      shade.g.globalCompositeOperation = 'destination-in'; shade.g.drawImage(s.c, 0, 0, v.w, v.h, 0, 0, v.w, v.h); shade.g.globalCompositeOperation = 'source-over';
      s.g.globalCompositeOperation = 'multiply'; s.g.drawImage(shade.c, 0, 0, v.w, v.h, 0, 0, v.w, v.h); s.g.globalCompositeOperation = 'source-over'; n += 2;
    }
    return {c: s.c, n};
  }
  const blit = (g, b, v) => g.drawImage(b.image || image, b.sx, b.sy, b.w, b.h, b.dx - v.x, b.dy - v.y, b.w, b.h);

  return {
    /** Desenha um quadro. `skip(item)` esconde peças, só para inspeção. */
    render(state, {time = 0, skip = null, extra = null} = {}) {
      if (dead) return null;
      /* tudo é conferido e ordenado antes do primeiro pixel: se algo estiver errado, o quadro anterior continua na tela */
      const {zoom} = checkCamera(state && state.camera), q = quantizeCamera(state.camera, zoom);
      const w = Math.ceil(canvas.width / zoom) + 1, h = Math.ceil(canvas.height / zoom) + 1, v = {x: q.ix, y: q.iy, w, h};
      const list = buildDrawList({map, atlas, state, view: v, time, sprites, extra}), ready = new Map();
      size(w, h);
      const g = back.g;
      let draws = 0;
      g.fillStyle = background; g.fillRect(0, 0, w, h);
      for (const it of list) {
        if (skip && skip(it)) continue;
        if (it.kind === 'surface') {
          let c = ready.get(it.layer.id);
          if (!c) { const made = surface(it, v); draws += made.n; ready.set(it.layer.id, c = made.c); }
          const y0 = Math.max(0, it.rows[0] - v.y), y1 = Math.min(h, it.rows[1] - v.y);
          if (y1 > y0) { g.drawImage(c, 0, y0, w, y1 - y0, 0, y0, w, y1 - y0); draws++; }
        } else if (it.layer) draws += plane(g, it, v);
        else if (it.kind === 'shade') {
          /* primeiro a união de todas as sombras do chão, depois uma multiplicação só: onde duas se cruzam não escurece em dobro */
          shade.g.clearRect(0, 0, w, h);
          for (const b of it.blits) { blit(shade.g, b, v); draws++; }
          g.globalCompositeOperation = 'multiply'; g.drawImage(shade.c, 0, 0, w, h, 0, 0, w, h); g.globalCompositeOperation = 'source-over'; draws++;
        } else for (const b of it.blits) { blit(g, b, v); draws++; }
      }
      out.imageSmoothingEnabled = false;
      out.drawImage(back.c, 0, 0, w, h, -q.subX, -q.subY, w * zoom, h * zoom);
      return {view: v, zoom, sub: {x: q.subX, y: q.subY}, draws: draws + 1, list};
    },
    destroy() { dead = true; chunks = new Map(); back = shade = null; high = new Map(); },
    get chunks() { return chunks.size; },
  };
}
