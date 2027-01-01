/* Fila de espera por prazo. Cada registro guarda a própria posição (hi), então sair do meio custa pouco
   e nunca sobra registro morto aqui dentro. */

/* Prazo primeiro. No empate: faixa, depois o número do nome, depois o nome. Nunca a ordem de chegada. */
function before(a, b) {
  if (a.deadline !== b.deadline) return a.deadline < b.deadline;
  if (a.band !== b.band) return a.band < b.band;
  if (a.hash !== b.hash) return a.hash < b.hash;
  return a.id < b.id;
}

export class Heap {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  peek() {
    return this.items[0];
  }

  push(r) {
    this.items.push(r);
    this.up(this.items.length - 1, r);
  }

  remove(r) {
    const i = r.hi;
    const last = this.items.pop();
    r.hi = -1;
    if (last === r) return;
    this.fix(i, last);
  }

  /* Coloca r na casa i e acerta para o lado que precisar. */
  fix(i, r) {
    if (i > 0 && before(r, this.items[(i - 1) >> 1])) this.up(i, r);
    else this.down(i, r);
  }

  up(i, r) {
    const a = this.items;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (!before(r, a[j])) break;
      a[i] = a[j];
      a[i].hi = i;
      i = j;
    }
    a[i] = r;
    r.hi = i;
  }

  down(i, r) {
    const a = this.items;
    const n = a.length;
    for (;;) {
      let j = 2 * i + 1;
      if (j >= n) break;
      if (j + 1 < n && before(a[j + 1], a[j])) j++;
      if (!before(a[j], r)) break;
      a[i] = a[j];
      a[i].hi = i;
      i = j;
    }
    a[i] = r;
    r.hi = i;
  }
}
