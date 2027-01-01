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

/* Os mínimos da FIELD-D-R1 para uma peça existir: lado em px, e o dobro da área em px². Abaixo disto ela lança ao montar o mundo. */
export const MIN_EDGE = 1 / 64;
export const MIN_AREA2 = MIN_EDGE * MIN_EDGE;
export const shortEdge = (points) => points.some(([x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return Math.hypot(u - x, v - y) < MIN_EDGE; });
/* Relativa ao primeiro vértice, para não perder precisão longe da origem. */
const area2 = (points) => Math.abs(points.reduce((sum, [x, y], i) => { const [[ox, oy], [u, v]] = [points[0], points[(i + 1) % points.length]]; return sum + (x - ox) * (v - oy) - (u - ox) * (y - oy); }, 0));

/* Problema de um polígono que deveria ser convexo, ou null. Nunca aprova o que a FIELD-D recusa; o contrário acontece com três pontos em linha. */
export function polygonProblem(points, width, height) {
  const n = points.length;
  if (shortEdge(points)) return 'tem lado curto demais';
  if (area2(points) <= MIN_AREA2) return 'quase não tem área';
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

/* ---- Corpo redondo ----
   O círculo varrido em linha reta encosta numa peça quando a reta do centro passa a menos de um raio dela. */

/* Folga que o círculo precisa ter além do raio. É a que a FIELD-D-R1 deixa no contato: um vão de exatamente dois raios não é passagem. */
export const SLACK = 1 / 4096;

/* Distância entre um trecho reto no eixo e uma caixa. Um trecho assim também é uma caixa, e a conta fica exata e barata. */
export const axisGap = (x0, y0, x1, y1, box) => Math.hypot(Math.max(box.x0 - x1, x0 - box.x1, 0), Math.max(box.y0 - y1, y0 - box.y1, 0));

function nearestOn(px, py, [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const size = dx * dx + dy * dy;
  const t = size ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / size)) : 0;
  return {x: ax + t * dx, y: ay + t * dy};
}
const pointGap = (px, py, p, q) => { const n = nearestOn(px, py, p, q); return Math.hypot(px - n.x, py - n.y); };
const edgesOf = (points) => (points.length === 2 ? [[points[0], points[1]]] : points.map((p, i) => [p, points[(i + 1) % points.length]]));
const side = ([ax, ay], [bx, by], px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);

/* Distância entre o trecho a–b e uma peça convexa (lista de [x, y]; dois pontos = parede fina). Zero se cruza ou está dentro. */
export function pieceGap(a, b, points) {
  const edges = edgesOf(points);
  if (points.length > 2) {
    const turns = edges.map(([p, q]) => Math.sign(side(p, q, a.x, a.y)));
    if (!turns.includes(1) || !turns.includes(-1)) return 0;
  }
  const [s, e] = [[a.x, a.y], [b.x, b.y]];
  let gap = Infinity;
  for (const [p, q] of edges) {
    if (side(p, q, a.x, a.y) * side(p, q, b.x, b.y) < 0 && side(s, e, ...p) * side(s, e, ...q) < 0) return 0;
    gap = Math.min(gap, pointGap(a.x, a.y, p, q), pointGap(b.x, b.y, p, q), pointGap(...p, s, e), pointGap(...q, s, e));
  }
  return gap;
}

const cornersOf = (o) => (o.x0 === o.x1 || o.y0 === o.y1 ? [[o.x0, o.y0], [o.x1, o.y1]] : [[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1]]);
/* O ponto do contorno do obstáculo mais perto de p, que está fora dele. */
export function nearestPoint(p, o) {
  const list = edgesOf(o.points ?? cornersOf(o)).map(([a, b]) => nearestOn(p.x, p.y, a, b));
  return list.reduce((best, q) => (distance(p, q) < distance(p, best) ? q : best));
}
/* O círculo, indo reto de a até b, encosta no obstáculo? `points` é a forma dele quando não é uma caixa. */
export function circleHits(a, b, radius, o) {
  const gap = !o.points && (a.x === b.x || a.y === b.y) ? axisGap(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), o) : pieceGap(a, b, o.points ?? cornersOf(o));
  return gap < radius + SLACK - TOUCH;
}
