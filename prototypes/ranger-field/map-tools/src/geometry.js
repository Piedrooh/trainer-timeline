/* Contas de retângulo. Encostar nunca conta como entrar. */
const TOUCH = 1e-7;

/* A base do pé, varrida em linha reta de a até b, entra na caixa? Vale para caixa sem espessura.
   A caixa cresce do tamanho da base, e a base vira um ponto. */
export function sweepHits(a, b, foot, box) {
  return segmentHits(a, b, {x0: box.x0 - foot.right, x1: box.x1 + foot.left, y0: box.y0 - foot.down, y1: box.y1 + foot.up});
}

export function segmentHits(a, b, box) {
  let from = 0;
  let to = 1;
  for (const [start, delta, lo, hi] of [[a.x, b.x - a.x, box.x0 + TOUCH, box.x1 - TOUCH], [a.y, b.y - a.y, box.y0 + TOUCH, box.y1 - TOUCH]]) {
    if (Math.abs(delta) < 1e-12) {
      if (start <= lo || start >= hi) return false;
      continue;
    }
    const p = (lo - start) / delta;
    const q = (hi - start) / delta;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  return from < to;
}

/* Meia largura da linha de interação: a mesma folga que a FIELD-B-R2 documenta (2 px), sem passar da base. */
export const lineHalf = (foot) => Math.min(2, foot.left, foot.right, foot.up, foot.down);
export const lineHits = (a, b, half, box) => segmentHits(a, b, {x0: box.x0 - half, x1: box.x1 + half, y0: box.y0 - half, y1: box.y1 + half});

export const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* Problema de um polígono que deveria ser convexo, ou null. */
export function polygonProblem(points, width, height) {
  const n = points.length;
  if (points.some(([x, y]) => x < 0 || y < 0 || x > width || y > height)) return 'sai do mapa';
  let sign = 0;
  let turn = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % n];
    const [cx, cy] = points[(i + 2) % n];
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (cross === 0) return 'tem três pontos em linha ou repetidos';
    if (sign && Math.sign(cross) !== sign) return 'não é convexo';
    sign = Math.sign(cross);
    turn += Math.atan2(cross, (bx - ax) * (cx - bx) + (by - ay) * (cy - by));
  }
  /* Uma estrela vira sempre para o mesmo lado, mas dá mais de uma volta. */
  return Math.abs(Math.abs(turn) - 2 * Math.PI) < 1e-6 ? null : 'cruza a si mesmo';
}

/* O interior do polígono convexo entra na caixa? (eixos separadores) */
export function polygonHitsBox(points, box) {
  const corners = [[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]];
  const axes = [[1, 0], [0, 1], ...points.map(([x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return [y - v, u - x]; })];
  return axes.every(([ax, ay]) => {
    const span = (list) => { const v = list.map(([x, y]) => x * ax + y * ay); return [Math.min(...v), Math.max(...v)]; };
    const [a0, a1] = span(points);
    const [b0, b1] = span(corners);
    return a0 < b1 - TOUCH && b0 < a1 - TOUCH;
  });
}
