/* Campo de distância reverso: o custo de cada casa até um destino, calculado a partir do destino.
   Um campo serve para todos os que vão ao mesmo lugar. Ele cresce só até alcançar quem perguntou e para; o próximo
   continua de onde parou. Quando não sobra casa para abrir, quem ficou de fora não tem caminho. */
import {weightOf} from './grid.js';

const DONE = 16;
const SOURCE = 9;
/* Todo passo custa ao menos uma faixa. Por isso a ordem dentro da faixa não importa e não é preciso fila ordenada. */
const BAND = 40;
/* Casas a mais que cada pergunta abre, para o campo terminar aos poucos em vez de num engasgo. */
const SPARE = 512;

export class Field {
  /* sources: [[casa, custo inicial], ...] */
  constructor(grid, sources) {
    this.grid = grid;
    this.cost = new Int32Array(grid.size);
    /* 0 = não visto; 1 a 8 = direção de descida + 1; 9 = destino; + 16 quando o custo é final. */
    this.via = new Uint8Array(grid.size);
    this.bands = [];
    this.band = 0;
    this.finished = false;
    this.settled = 0;
    this.bytes = grid.size * 5;
    for (const [c, cost] of sources) {
      if (this.via[c] && this.cost[c] <= cost) continue;
      this.via[c] = SOURCE;
      this.cost[c] = cost;
      this.push(c, cost);
    }
  }
  push(c, cost) {
    const b = Math.floor(cost / BAND);
    (this.bands[b] ??= []).push(c);
  }
  has(c) { return this.via[c] >= DONE; }

  /* Cresce até esta casa ter custo final. 'found', 'none' (não há caminho) ou 'budget'. */
  settle(want, budget) {
    const {via} = this;
    if (this.finished) return via[want] >= DONE ? 'found' : 'none';
    const ready = via[want] >= DONE;
    const got = this.grow(want, ready ? Math.min(budget, SPARE) : budget);
    return via[want] >= DONE ? 'found' : got;
  }

  grow(want, budget) {
    const {grid, cost, via} = this;
    let found = false;
    while (this.band < this.bands.length) {
      const list = this.bands[this.band];
      while (list !== undefined && list.length) {
        if (budget-- <= 0) return 'budget';
        const c = list.pop();
        if (via[c] >= DONE) continue;
        via[c] |= DONE;
        this.settled++;
        if (want === c) found = true;
        const g = cost[c];
        for (let v = 0; v < 8; v++) {
          const n = grid.next(c, v);
          if (n < 0 || via[n] >= DONE) continue;
          const to = g + (v > 3 ? 14 : 10) * weightOf(grid.room[n]);
          if (via[n] && cost[n] <= to) continue;
          cost[n] = to;
          via[n] = (v ^ (v < 4 ? 1 : 3)) + 1;
          this.push(n, to);
        }
      }
      this.bands[this.band] = undefined;
      this.band++;
      /* Fecha a faixa inteira antes de responder: o resultado não depende de quem perguntou primeiro. */
      if (found) return 'found';
    }
    this.finished = true;
    this.bands.length = 0;
    /* Pronto: para descer até o destino bastam as direções. Os custos, quatro quintos da memória, vão embora. */
    this.cost = null;
    this.bytes = grid.size;
    return 'none';
  }

  /* Próxima casa descendo para o destino, ou -1 no destino. */
  down(c) {
    const d = this.via[c] & 15;
    return d === SOURCE ? -1 : this.grid.next(c, d - 1);
  }
  /* Casas de `c` até o destino, `c` incluída. */
  chain(c, limit = Infinity) {
    const out = [c];
    for (let k = this.down(c); k >= 0 && out.length < limit; k = this.down(k)) out.push(k);
    return out;
  }
}
