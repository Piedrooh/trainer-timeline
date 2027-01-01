/* Oráculo de estudo, sobre mapas sintéticos descritos por retângulos. O jogo pode trocar por outro com a mesma pergunta:
   check({mapId, pieces, placed, purpose}) -> {ok: true, reasons: []}. Ele só responde: não guarda peça e não muda mapa.
   purpose 'place' olha também quem está parado ali agora; 'keep' (reabrir o mapa) não, senão a peça sumiria quando alguém passasse. */
import {CELL} from './catalog.js';

const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function createMapOracle(maps, {actors = () => []} = {}) {
  const grids = new Map(maps.map((map) => [map.id, compile(map)]));
  return {
    check({mapId, pieces, placed, purpose}) {
      const grid = grids.get(mapId);
      if (!grid) return {ok: true, reasons: ['unknown-map']};
      const {map} = grid, reasons = new Set(), here = purpose === 'place' ? actors().filter((actor) => actor.mapId === mapId) : [];
      const any = (list, piece) => list.some((rect) => hits(rect, piece));
      for (const piece of pieces) {
        const solid = piece.layer === 'object';
        if (piece.x < 0 || piece.y < 0 || piece.x + piece.w > map.width || piece.y + piece.h > map.height) reasons.add('outside');
        if (any(map.solid, piece)) reasons.add('blocked');
        if (any(map.water, piece)) reasons.add('water');
        if (any(map.doors, piece)) reasons.add('door');
        if (solid && any(map.routes, piece)) reasons.add('route');
        if (solid && any(map.npcs, piece)) reasons.add('npc');
        if (solid && any(here, piece)) reasons.add('actor');
      }
      /* só vale a pena caminhar pelo mapa se o resto passou */
      if (!reasons.size && pieces.some(({layer}) => layer === 'object') && cuts(grid, pieces, placed, here)) reasons.add('cuts-path');
      return {ok: true, reasons: [...reasons]};
    }
  };
}

function compile(map) {
  const cols = Math.ceil(map.width / CELL), rows = Math.ceil(map.height / CELL), base = new Uint8Array(cols * rows);
  const grid = {map, cols, rows, base};
  for (const rect of [...map.solid, ...map.water]) paint(grid, base, rect);
  return grid;
}
function paint({cols, rows}, cells, {x, y, w, h}) {
  const left = Math.max(0, Math.floor(x / CELL)), right = Math.min(cols, Math.ceil((x + w) / CELL));
  for (let row = Math.max(0, Math.floor(y / CELL)); row < Math.min(rows, Math.ceil((y + h) / CELL)); row++) cells.fill(1, row * cols + left, row * cols + right);
}

/* Peças que cabem uma a uma podem, juntas, fechar uma porta ou prender alguém. Tudo o que se alcançava antes precisa continuar se alcançando. */
function cuts(grid, pieces, placed, here) {
  const {map} = grid, solid = (list) => list.filter(({layer}) => layer === 'object');
  const points = [...map.keep, ...here.map((actor) => ({x: actor.x + actor.w / 2, y: actor.y + actor.h / 2}))];
  const before = regions(grid, solid(placed), points), after = regions(grid, [...solid(placed), ...solid(pieces)], points), moved = new Map();
  return before.some((region, i) => {
    if (!region) return false;
    if (!moved.has(region)) moved.set(region, after[i]);
    return !after[i] || moved.get(region) !== after[i];
  });
}

/* Para cada ponto, o número da região onde um corpo do tamanho de map.body anda; 0 quando o corpo não cabe ali. */
function regions(grid, rects, points) {
  const {map, cols, rows} = grid, cells = grid.base.slice(), bw = Math.ceil(map.body.w / CELL), bh = Math.ceil(map.body.h / CELL);
  for (const rect of rects) paint(grid, cells, rect);
  /* soma acumulada: diz em quatro contas se o corpo inteiro cabe */
  const wide = cols + 1, sum = new Uint32Array(wide * (rows + 1));
  for (let r = 0; r < rows; r++) for (let c = 0, line = 0; c < cols; c++) { line += cells[r * cols + c]; sum[(r + 1) * wide + c + 1] = sum[r * wide + c + 1] + line; }
  /* free tem uma moldura fechada em volta, então a busca não precisa conferir a beirada */
  const across = cols + 2, free = new Uint8Array(across * (rows + 2)), label = new Uint16Array(free.length), queue = new Int32Array(free.length);
  for (let r = 0; r + bh <= rows; r++) for (let c = 0; c + bw <= cols; c++) {
    const top = r * wide + c, low = top + bh * wide;
    if (sum[low + bw] - sum[top + bw] - sum[low] + sum[top] === 0) free[(r + 1) * across + c + 1] = 1;
  }
  let count = 0;
  const visit = (from) => {
    label[from] = ++count; queue[0] = from;
    for (let head = 0, tail = 1; head < tail; head++) for (let way = 0, at = queue[head]; way < 4; way++) {
      const next = at + (way === 0 ? 1 : way === 1 ? -1 : way === 2 ? across : -across);
      if (free[next] && !label[next]) { label[next] = count; queue[tail++] = next; }
    }
  };
  return points.map(({x, y}) => {
    const c = Math.floor((x - map.body.w / 2) / CELL), r = Math.floor((y - map.body.h / 2) / CELL), at = (r + 1) * across + c + 1;
    if (c < 0 || r < 0 || c >= cols || r >= rows || !free[at]) return 0;
    if (!label[at]) visit(at);
    return label[at];
  });
}
