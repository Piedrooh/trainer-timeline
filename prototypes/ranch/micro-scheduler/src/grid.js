/* Índice espacial: uma grade do tamanho do habitat. Cada corpo aparece em todas as células que o contorno dele toca,
   então um corpo grande é achado de longe sem alargar a busca dos pequenos.
   Andar dentro das mesmas células só troca x e y. Mudar de célula mexe só nas células que mudaram de mão.
   Ponto fora do habitat vai para a célula da borda; a conta exata de distância continua valendo. */

export class Grid {
  constructor(width, height, cell) {
    this.cell = cell;
    this.cols = Math.max(1, Math.ceil(width / cell));
    this.rows = Math.max(1, Math.ceil(height / cell));
    this.cells = new Array(this.cols * this.rows).fill(null);
    this.maxR = 0;
    this.stamp = 0;
    this.scanned = 0;
    this.found = 0;
  }

  col(x) {
    const c = Math.floor(x / this.cell);
    return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c;
  }

  row(y) {
    const c = Math.floor(y / this.cell);
    return c < 0 ? 0 : c >= this.rows ? this.rows - 1 : c;
  }

  add(r) {
    r.gx0 = this.col(r.x - r.r);
    r.gx1 = this.col(r.x + r.r);
    r.gy0 = this.row(r.y - r.r);
    r.gy1 = this.row(r.y + r.r);
    if (r.r > this.maxR) this.maxR = r.r;
    for (let j = r.gy0; j <= r.gy1; j++) for (let i = r.gx0; i <= r.gx1; i++) this.put(j * this.cols + i, r);
  }

  remove(r) {
    for (let j = r.gy0; j <= r.gy1; j++) for (let i = r.gx0; i <= r.gx1; i++) this.take(j * this.cols + i, r);
  }

  put(k, r) {
    const list = this.cells[k];
    if (list) list.push(r);
    else this.cells[k] = [r];
  }

  take(k, r) {
    const list = this.cells[k];
    const last = list.pop();
    if (last !== r) list[list.indexOf(r)] = last;
  }

  move(r, x, y) {
    r.x = x;
    r.y = y;
    const gx0 = this.col(x - r.r);
    const gx1 = this.col(x + r.r);
    const gy0 = this.row(y - r.r);
    const gy1 = this.row(y + r.r);
    if (gx0 === r.gx0 && gx1 === r.gx1 && gy0 === r.gy0 && gy1 === r.gy1) return;
    for (let j = r.gy0; j <= r.gy1; j++) {
      for (let i = r.gx0; i <= r.gx1; i++) {
        if (i < gx0 || i > gx1 || j < gy0 || j > gy1) this.take(j * this.cols + i, r);
      }
    }
    for (let j = gy0; j <= gy1; j++) {
      for (let i = gx0; i <= gx1; i++) {
        if (i < r.gx0 || i > r.gx1 || j < r.gy0 || j > r.gy1) this.put(j * this.cols + i, r);
      }
    }
    r.gx0 = gx0;
    r.gx1 = gx1;
    r.gy0 = gy0;
    r.gy1 = gy1;
  }

  /* Todos os corpos cujo centro fica a menos de (raio + raio do outro) * space + slop do trecho a→b.
     Devolve registros, sem ordem definida; quem chama ordena. */
  corridor(ax, ay, bx, by, radius, space, slop, self, out) {
    const pad = radius * space + slop + this.maxR * (space - 1);
    const i0 = this.col(Math.min(ax, bx) - pad);
    const i1 = this.col(Math.max(ax, bx) + pad);
    const j0 = this.row(Math.min(ay, by) - pad);
    const j1 = this.row(Math.max(ay, by) + pad);
    const stamp = ++this.stamp;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const base = radius * space + slop;
    let scanned = 0;
    for (let j = j0; j <= j1; j++) {
      const row = j * this.cols;
      for (let i = i0; i <= i1; i++) {
        const list = this.cells[row + i];
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const o = list[k];
          if (o.seen === stamp) continue;
          o.seen = stamp;
          scanned++;
          let ex = o.x - ax;
          let ey = o.y - ay;
          if (len2 > 0) {
            let t = (ex * dx + ey * dy) / len2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            ex -= dx * t;
            ey -= dy * t;
          }
          const lim = base + o.r * space;
          if (ex * ex + ey * ey < lim * lim && o !== self) out.push(o);
        }
      }
    }
    this.scanned += scanned;
    this.found += out.length;
    return out;
  }
}
