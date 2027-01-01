/* Caminho por A* em 8 direções, método comum e conhecido. Não reproduz nem afirma o algoritmo do Ranger.
   Cada ligação só vale se o retângulo inteiro entre as duas células estiver livre, então não corta quina. */
import {CELL} from './common.js';
import {hullFree} from './collision.js';

export const AROUND = [[0, 0], [0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, -1], [-1, 1]];

export const centre = (map, i) => ({x: (i % map.cols) * CELL + CELL / 2, y: Math.floor(i / map.cols) * CELL + CELL / 2});

/* A célula do ponto e as oito em volta, sempre na mesma ordem. */
export function cellsAround(map, p) {
  const cx = Math.floor(p.x / CELL);
  const cy = Math.floor(p.y / CELL);
  return AROUND.map(([x, y]) => [cx + x, cy + y]).filter(([x, y]) => x >= 0 && y >= 0 && x < map.cols && y < map.rows).map(([x, y]) => y * map.cols + x);
}

/* Fila de prioridade. O empate se resolve pela ordem de chegada, para o resultado ser sempre o mesmo. */
export function heap() {
  const a = [];
  const less = (p, q) => p.f < q.f || (p.f === q.f && p.order < q.order);
  return {
    get size() { return a.length; },
    push(n) {
      let i = a.push(n) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (!less(a[i], a[up])) break;
        [a[i], a[up]] = [a[up], a[i]];
        i = up;
      }
    },
    pop() {
      const top = a[0];
      const last = a.pop();
      if (a.length) {
        a[0] = last;
        for (let i = 0; ;) {
          const l = 2 * i + 1;
          let m = i;
          if (l < a.length && less(a[l], a[m])) m = l;
          if (l + 1 < a.length && less(a[l + 1], a[m])) m = l + 1;
          if (m === i) break;
          [a[i], a[m]] = [a[m], a[i]];
          i = m;
        }
      }
      return top;
    }
  };
}

/* Devolve {points, complete}. points vazio = não há para onde ir; complete:false = chega só perto.
   Passar por cima de uma porta no caminho não entra nela: entrar é só empurrar na direção dela. */
export function findPath(space, f, from, to, {speedAt = () => 1} = {}) {
  const {map} = space;
  const free = (ax, ay, bx, by) => hullFree(space, f, ax, ay, bx, by);
  const goal = {x: to.x, y: to.y};
  const goalOk = free(goal.x, goal.y, goal.x, goal.y);
  if (goalOk && free(from.x, from.y, goal.x, goal.y)) return {points: [goal], complete: true};

  const {cols, rows} = map;
  const at = (i) => centre(map, i);
  const ends = new Set(goalOk ? cellsAround(map, goal).filter((i) => free(at(i).x, at(i).y, goal.x, goal.y)) : []);

  const speed = new Float64Array(cols * rows);
  let fastest = 0;
  for (let i = 0; i < speed.length; i++) {
    speed[i] = speedAt(at(i).x, at(i).y);
    fastest = Math.max(fastest, speed[i]);
  }
  const guess = (i) => {
    const p = at(i);
    return Math.hypot(goal.x - p.x, goal.y - p.y) / fastest;
  };
  const g = new Float64Array(cols * rows).fill(Infinity);
  const came = new Int32Array(cols * rows).fill(-1);
  const done = new Uint8Array(cols * rows);
  const open = heap();
  let order = 0;
  const offer = (i, cost, parent) => {
    if (cost >= g[i]) return;
    g[i] = cost;
    came[i] = parent;
    open.push({i, f: cost + guess(i), order: order++});
  };
  for (const i of cellsAround(map, from)) {
    const p = at(i);
    if (free(from.x, from.y, p.x, p.y)) offer(i, Math.hypot(p.x - from.x, p.y - from.y) / speed[i], -1);
  }

  let end = -1;
  let closest = -1;
  let closestGap = Math.hypot(goal.x - from.x, goal.y - from.y) - 1;
  while (open.size) {
    const {i} = open.pop();
    if (done[i]) continue;
    done[i] = 1;
    if (ends.has(i)) {
      end = i;
      break;
    }
    const p = at(i);
    const gap = Math.hypot(goal.x - p.x, goal.y - p.y);
    if (gap < closestGap) {
      closestGap = gap;
      closest = i;
    }
    const cx = i % cols;
    const cy = (i - cx) / cols;
    for (let k = 1; k < AROUND.length; k++) {
      const nx = cx + AROUND[k][0];
      const ny = cy + AROUND[k][1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const j = ny * cols + nx;
      if (done[j]) continue;
      const q = at(j);
      if (!free(p.x, p.y, q.x, q.y)) continue;
      offer(j, g[i] + (k > 4 ? Math.SQRT2 : 1) * CELL * 2 / (speed[i] + speed[j]), i);
    }
  }

  const complete = end >= 0;
  const last = complete ? end : closest;
  if (last < 0) return {points: [], complete: false};
  const points = [];
  for (let i = last; i >= 0; i = came[i]) points.push(at(i));
  points.reverse();
  if (complete) points.push(goal);
  return {points: points.filter((p, n) => n === points.length - 1 || p.x !== points[n + 1].x || p.y !== points[n + 1].y), complete};
}

