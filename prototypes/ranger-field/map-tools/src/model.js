/* Do documento de mapa para um modelo de consulta: células, obstáculos e andares.
   Espera um mapa que já passou pelo formato e pelas grades (check-map.js). Não altera o documento. */
export const CELL = 16;
export const ALONG = Object.freeze({N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]});
export const OPPOSITE = Object.freeze({N: 'S', S: 'N', E: 'W', W: 'E'});

export const stairRect = (s) => ({x0: s.cell.cx * CELL, y0: s.cell.cy * CELL, x1: (s.cell.cx + s.cell.cw) * CELL, y1: (s.cell.cy + s.cell.ch) * CELL});
export const toBox = (r) => ({x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h});
export const inBox = (b, p) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;
export const planesOf = (map) => map.planeGroups.flatMap((g) => g.planes);

/* Índice por célula, para não olhar o mapa inteiro a cada pergunta. Devolve near(a, b, pad): obstáculos a até `pad` px do retângulo entre a e b. */
export function nearby(obstacles, cols, rows) {
  const bins = Array.from({length: cols * rows}, () => []);
  const span = (lo, hi, n) => [Math.max(0, Math.floor(lo / CELL)), Math.min(n - 1, Math.floor(hi / CELL))];
  for (const o of obstacles) {
    const [c0, c1] = span(o.x0, o.x1, cols);
    const [r0, r1] = span(o.y0, o.y1, rows);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) bins[cy * cols + cx].push(o);
  }
  return (a, b, pad) => {
    const found = new Set();
    const [c0, c1] = span(Math.min(a.x, b.x) - pad, Math.max(a.x, b.x) + pad, cols);
    const [r0, r1] = span(Math.min(a.y, b.y) - pad, Math.max(a.y, b.y) + pad, rows);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) for (const o of bins[cy * cols + cx]) found.add(o);
    return [...found];
  };
}

/* Obstáculo = {x0, y0, x1, y1, type, needs, id}
     type   cell (célula sólida), ledge (beirada sem espessura), water (material com habilidade), body (corpo de entidade)
     needs  habilidade que tira o obstáculo do caminho, ou null */
export function buildModel(map) {
  const cols = map.width / CELL;
  const rows = map.height / CELL;
  const {collision, level: levelRows, material, materialLegend} = map.grids;
  const inside = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols && cy < rows;
  const solid = (cx, cy) => collision[cy][cx] === '#';
  const levelOf = (cx, cy) => Number(levelRows[cy][cx]);
  const materialOf = (cx, cy) => materialLegend[material[cy][cx]];

  const stairs = new Map();
  for (const s of map.stairs) {
    const {cx, cy, cw, ch} = s.cell;
    for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) if (inside(x, y) && !stairs.has(y * cols + x)) stairs.set(y * cols + x, s);
  }
  const stairOf = (cx, cy) => stairs.get(cy * cols + cx) ?? null;

  /* Com que andar a célula encosta na vizinha de um lado. null = aquele lado não se liga a nada (lateral de escada). */
  function edge(cx, cy, side) {
    const s = stairOf(cx, cy);
    if (!s) return levelOf(cx, cy);
    return side === s.up ? s.to : side === OPPOSITE[s.up] ? s.from : null;
  }
  function joined(cx, cy, side) {
    const nx = cx + ALONG[side][0];
    const ny = cy + ALONG[side][1];
    const s = stairOf(cx, cy);
    if (s && s === stairOf(nx, ny)) return true;
    const a = edge(cx, cy, side);
    return a !== null && a === edge(nx, ny, OPPOSITE[side]);
  }

  const obstacles = [];
  const add = (x0, y0, x1, y1, type, needs = null, id = null) => obstacles.push({x0, y0, x1, y1, type, needs, id});
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const x = cx * CELL;
      const y = cy * CELL;
      if (solid(cx, cy)) {
        add(x, y, x + CELL, y + CELL, 'cell');
        continue;
      }
      const needs = map.access[materialOf(cx, cy)];
      if (needs) add(x, y, x + CELL, y + CELL, 'water', needs);
      if (cx + 1 < cols && !solid(cx + 1, cy) && !joined(cx, cy, 'E')) add(x + CELL, y, x + CELL, y + CELL, 'ledge');
      if (cy + 1 < rows && !solid(cx, cy + 1) && !joined(cx, cy, 'S')) add(x, y + CELL, x + CELL, y + CELL, 'ledge');
    }
  }
  for (const e of map.entities) if (e.solid) { const b = toBox(e.solid); add(b.x0, b.y0, b.x1, b.y1, 'body', e.solid.opensWith ?? null, e.id); }

  const near = nearby(obstacles, cols, rows);

  /* Andar sob um ponto. Na escada ele troca na metade, como na FIELD-B. */
  function levelAt(p) {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(p.x / CELL)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor(p.y / CELL)));
    const s = stairOf(cx, cy);
    return s ? stairLevel(s, p) : levelOf(cx, cy);
  }
  function stairLevel(s, p) {
    const b = stairRect(s);
    const done = {N: (b.y1 - p.y) / (b.y1 - b.y0), S: (p.y - b.y0) / (b.y1 - b.y0), E: (p.x - b.x0) / (b.x1 - b.x0), W: (b.x1 - p.x) / (b.x1 - b.x0)}[s.up];
    return done < 0.5 ? s.from : s.to;
  }

  /* Todos os andares debaixo de um retângulo: [{level, x, y}], um por andar, com o primeiro ponto em que aparece. Conta a área
     inteira, e na escada os dois lados da metade, porque o ponto do pé pode parar em qualquer lugar dela. */
  function levelsIn(box) {
    const found = new Map();
    const note = (level, x, y) => { if (!found.has(level)) found.set(level, {level, x, y}); };
    for (let cy = Math.max(0, Math.floor(box.y0 / CELL)); cy < rows && cy * CELL < box.y1; cy++) {
      for (let cx = Math.max(0, Math.floor(box.x0 / CELL)); cx < cols && cx * CELL < box.x1; cx++) {
        const [x0, x1] = [Math.max(box.x0, cx * CELL), Math.min(box.x1, (cx + 1) * CELL)];
        const [y0, y1] = [Math.max(box.y0, cy * CELL), Math.min(box.y1, (cy + 1) * CELL)];
        const s = stairOf(cx, cy);
        if (!s) note(levelOf(cx, cy), x0, y0);
        else for (const [x, y] of [[x0, y0], [x1, y1]]) note(stairLevel(s, {x, y}), x, y);
      }
    }
    return [...found.values()];
  }

  return {map, cols, rows, width: map.width, height: map.height, solid, levelOf, materialOf, stairOf, edge, inside, obstacles, near, levelAt, levelsIn,
    within: (p) => p.x >= 0 && p.y >= 0 && p.x < map.width && p.y < map.height};
}
