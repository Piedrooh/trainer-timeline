/* Busca de um ator só, guiada para o destino. Serve para quem vai sozinho a um lugar e para dar a volta em alguém.
   As listas de trabalho são uma só para todas as buscas e ficam guardadas; um carimbo separa uma busca da outra. */
import {weightOf} from './grid.js';

/* Largura da faixa da fila: um quinto de um passo. A ordem dentro dela não importa; o caminho pode sair até 2 px pior. */
const BAND = 8;

export function createSearch() {
  let size = 0;
  let cost;
  let from;
  let seen;
  let shut;
  let stamp = 0;
  const bands = [];

  /* entries: [[casa, custo], ...]. Devolve {status: 'found', cells} | {status: 'none' | 'limit'}, e quantas casas abriu. */
  return function search(grid, entries, goal, {limit = Infinity, clear = null} = {}) {
    if (size < grid.size) {
      size = grid.size;
      cost = new Int32Array(size);
      from = new Int32Array(size);
      seen = new Uint32Array(size);
      shut = new Uint32Array(size);
      stamp = 0;
    }
    stamp++;
    const {cols, room} = grid;
    const gx = goal % cols;
    const gy = Math.floor(goal / cols);
    const guess = (c) => {
      const dx = Math.abs((c % cols) - gx);
      const dy = Math.abs(Math.floor(c / cols) - gy);
      return 40 * (dx + dy) - 24 * Math.min(dx, dy);
    };
    let base = Infinity;
    for (const [c, g] of entries) base = Math.min(base, g + guess(c));
    let top = 0;
    const push = (c, g, prev) => {
      if (seen[c] === stamp && cost[c] <= g) return;
      seen[c] = stamp;
      cost[c] = g;
      from[c] = prev;
      const b = Math.max(0, Math.floor((g + guess(c) - base) / BAND));
      (bands[b] ??= []).push(c);
      if (b >= top) top = b + 1;
    };
    for (const [c, g] of entries) push(c, g, -1);
    let opened = 0;
    let status = 'none';
    for (let b = 0; b < top; b++) {
      const list = bands[b];
      if (list === undefined) continue;
      while (list.length) {
        const c = list.pop();
        if (shut[c] === stamp) continue;
        if (opened >= limit) { status = 'limit'; break; }
        shut[c] = stamp;
        opened++;
        if (c === goal) { status = 'found'; break; }
        const g = cost[c];
        for (let v = 0; v < 8; v++) {
          const n = grid.next(c, v);
          if (n < 0 || shut[n] === stamp) continue;
          const to = g + (v > 3 ? 14 : 10) * weightOf(room[n]);
          if (seen[n] === stamp && cost[n] <= to) continue;
          if (clear !== null && !clear(c, n)) continue;
          push(n, to, c);
          /* Uma vizinha pode cair numa faixa já passada por causa da estimativa: volta a ela. */
          const back = Math.max(0, Math.floor((to + guess(n) - base) / BAND));
          if (back < b) { bands[back].pop(); (bands[b] ??= []).push(n); }
        }
      }
      if (status !== 'none') break;
    }
    for (let b = 0; b < top; b++) if (bands[b]) bands[b].length = 0;
    if (status !== 'found') return {status, opened};
    const cells = [];
    for (let c = goal; c >= 0; c = from[c]) cells.push(c);
    return {status, opened, cells: cells.reverse()};
  };
}
