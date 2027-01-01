/* Busca de um ator só, guiada para o destino. Serve para quem vai sozinho a um lugar e para dar a volta em alguém.
   As listas de trabalho são uma só para todas as buscas e ficam guardadas; um carimbo separa uma busca da outra.
   Uma busca pode parar no meio e continuar depois, enquanto nenhuma outra começar no lugar dela. */
import {weightOf} from './grid.js';
import {MIN_BITE, createWork, openCell, spentAll} from './work.js';

/* Largura da faixa da fila: um quinto de um passo. A ordem dentro dela não importa; o caminho pode sair até 2 px pior. */
const BAND = 8;

export function createSearch(work = createWork()) {
  let size = 0;
  let cost;
  let from;
  let seen;
  let shut;
  let stamp = 0;
  const bands = [];
  let top = 0;
  let job = null;

  function push(c, g, prev) {
    if (seen[c] === stamp && cost[c] <= g) return;
    seen[c] = stamp;
    cost[c] = g;
    from[c] = prev;
    const b = Math.max(job.b, Math.floor((g + guess(c) - job.base) / BAND));
    (bands[b] ??= []).push(c);
    if (b >= top) top = b + 1;
  }
  function guess(c) {
    const dx = Math.abs((c % job.grid.cols) - job.gx);
    const dy = Math.abs(Math.floor(c / job.grid.cols) - job.gy);
    return 40 * (dx + dy) - 24 * Math.min(dx, dy);
  }
  function close() {
    for (let b = 0; b < top; b++) if (bands[b]) bands[b].length = 0;
    top = 0;
    job = null;
  }

  /* entries: [[casa, custo], ...]. Devolve a senha da busca, para `run`. */
  function start(grid, entries, goal, {limit = Infinity, clear = null} = {}) {
    if (job) close();
    if (size < grid.size) {
      size = grid.size;
      cost = new Int32Array(size);
      from = new Int32Array(size);
      seen = new Uint32Array(size);
      shut = new Uint32Array(size);
      stamp = 0;
    }
    stamp++;
    const mine = job = {grid, goal, gx: goal % grid.cols, gy: Math.floor(goal / grid.cols), limit, clear, base: Infinity, b: 0, opened: 0};
    for (const [c, g] of entries) job.base = Math.min(job.base, g + guess(c));
    for (const [c, g] of entries) push(c, g, -1);
    return mine;
  }

  /* 'found' com `cells`, 'none', 'limit', 'pause' (acabou o que se podia gastar) ou 'lost' (outra busca começou no lugar).
     `whole` ignora a pausa. `opened` são as casas abertas nesta chamada. */
  function run(ticket, whole = false) {
    if (job !== ticket) return {status: 'lost', opened: 0};
    const {grid, goal, clear, limit} = job;
    const {room} = grid;
    let bite = 0;
    for (; job.b < top; job.b++) {
      const list = bands[job.b];
      if (list === undefined) continue;
      while (list.length) {
        if (!whole && bite >= MIN_BITE && spentAll(work)) return {status: 'pause', opened: bite};
        const c = list.pop();
        if (shut[c] === stamp) continue;
        if (job.opened >= limit) { close(); return {status: 'limit', opened: bite}; }
        shut[c] = stamp;
        job.opened++;
        bite++;
        openCell(work);
        if (c === goal) {
          const cells = [];
          for (let k = goal; k >= 0; k = from[k]) cells.push(k);
          close();
          return {status: 'found', opened: bite, cells: cells.reverse()};
        }
        const g = cost[c];
        for (let v = 0; v < 8; v++) {
          const n = grid.next(c, v);
          if (n < 0 || shut[n] === stamp) continue;
          const to = g + (v > 3 ? 14 : 10) * weightOf(room[n]);
          if (seen[n] === stamp && cost[n] <= to) continue;
          if (clear !== null && !clear(c, n)) continue;
          /* Uma vizinha pode cair numa faixa já passada por causa da estimativa: entra na de agora. */
          push(n, to, c);
        }
      }
    }
    close();
    return {status: 'none', opened: bite};
  }

  /* De uma vez só, do começo ao fim. */
  const search = (grid, entries, goal, options) => run(start(grid, entries, goal, options), true);
  return Object.assign(search, {start, run, drop() { if (job) close(); }});
}
