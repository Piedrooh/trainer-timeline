/* Grade de planejamento de um corpo num mapa, preenchida só onde alguém passa.
   Cada casa de 4 px guarda um ponto em que o corpo cabe e quais vizinhas ele alcança em linha reta, com o trecho varrido.
   Um corredor fora do compasso da grade não some: se o centro da casa não serve, vale outro ponto dela. */
import {CELL, PLAN} from './common.js';
import {charge} from './work.js';

export const DX = [1, -1, 0, 0, 1, 1, -1, -1];
export const DY = [0, 0, 1, -1, 1, -1, 1, -1];
const BACK = [1, 0, 3, 2, 7, 6, 5, 4];
export const MAX_ROOM = 24;
/* Andar colado na parede custa mais, para o caminho preferir o meio quando há espaço. */
const WEIGHT = [10, 7, 5, 4];
export const weightOf = (room) => WEIGHT[room >= 14 ? 3 : room >= 8 ? 2 : room >= 3 ? 1 : 0];

/* Pontos da casa, de meio em meio pixel, do centro para fora. */
const SPOTS = [];
for (let y = 0; y < CELL * 2; y++) for (let x = 0; x < CELL * 2; x++) SPOTS.push([x / 2, y / 2]);
SPOTS.sort((a, b) => Math.hypot(a[0] - CELL / 2, a[1] - CELL / 2) - Math.hypot(b[0] - CELL / 2, b[1] - CELL / 2) || a[1] - b[1] || a[0] - b[0]);

/* Sobra que o ponto de uma casa procura ter, para o trecho até a vizinha também caber. */
const SPARE = 0.25;

/* Ordem em que se procura uma casa em volta de um ponto. */
const AROUND = [];
for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) AROUND.push([x, y]);
AROUND.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || a[1] - b[1] || a[0] - b[0]);

export class Grid {
  constructor(oracle, body) {
    this.oracle = oracle;
    this.body = body;
    this.cols = Math.ceil(oracle.width / CELL);
    this.rows = Math.ceil(oracle.height / CELL);
    this.size = this.cols * this.rows;
    /* 0 = ainda não visto, 1 = o corpo não cabe, n + 2 = ponto SPOTS[n]. */
    this.spot = new Uint8Array(this.size);
    this.room = new Uint8Array(this.size);
    this.known = new Uint8Array(this.size);
    this.open = new Uint8Array(this.size);
    /* Vizinhas a que só se chega fazendo um cotovelo. */
    this.bent = new Uint8Array(this.size);
    /* Pedaço do mapa a que a casa pertence; 0 = ainda não se sabe. */
    this.part = null;
    this.parts = 0;
    /* Pedaço que ainda está sendo marcado: um de cada vez, então dois números diferentes são sempre dois pedaços. */
    this.wave = [];
    this.bytes = this.size * 5;
  }

  fits(c) {
    const s = this.spot[c];
    return s === 0 ? this.look(c) : s > 1;
  }
  x(c) { return (c % this.cols) * CELL + SPOTS[this.spot[c] - 2][0]; }
  y(c) { return Math.floor(c / this.cols) * CELL + SPOTS[this.spot[c] - 2][1]; }

  look(c) {
    const {oracle, body} = this;
    const x = (c % this.cols) * CELL;
    const y = Math.floor(c / this.cols) * CELL;
    this.spot[c] = 1;
    if (oracle.hopeless(body, x + CELL / 2, y + CELL / 2)) return false;
    /* Vale o ponto com alguma sobra mais perto do centro; sem sobra em nenhum, o primeiro em que o corpo cabe. */
    let best = -1;
    for (let i = 0; i < SPOTS.length; i++) {
      const px = x + SPOTS[i][0];
      const py = y + SPOTS[i][1];
      if (best < 0 ? !oracle.canStand(body, px, py, PLAN) : !oracle.canStand(body, px, py, SPARE)) continue;
      const easy = best >= 0 || oracle.canStand(body, px, py, SPARE);
      if (easy || best < 0) best = i;
      if (easy) break;
    }
    if (best < 0) return false;
    this.spot[c] = best + 2;
    this.room[c] = Math.min(MAX_ROOM, Math.floor(oracle.clearance(body, x + SPOTS[best][0], y + SPOTS[best][1], MAX_ROOM)));
    return true;
  }

  /* Vizinha na direção v, ou -1 se não dá para ir reto até ela. */
  next(c, v) {
    const cx = c % this.cols;
    const nx = cx + DX[v];
    const n = c + DY[v] * this.cols + DX[v];
    if (nx < 0 || nx >= this.cols || n < 0 || n >= this.size) return -1;
    const bit = 1 << v;
    if (!(this.known[c] & bit)) {
      const back = 1 << BACK[v];
      this.known[c] |= bit;
      this.known[n] |= back;
      if (this.fits(c) && this.fits(n)) {
        const straight = this.reach(c, n);
        /* Em lugar muito justo os pontos de duas casas lado a lado podem não se ver em linha reta: tenta virar uma vez no meio. */
        if (!straight && v < 4 && this.elbow(this.body, this.x(c), this.y(c), this.x(n), this.y(n))) { this.bent[c] |= bit; this.bent[n] |= back; }
        if (straight || this.bent[c] & bit) { this.open[c] |= bit; this.open[n] |= back; }
      }
    }
    return this.open[c] & bit ? n : -1;
  }
  reach(c, n) {
    const ax = this.x(c);
    const ay = this.y(c);
    const bx = this.x(n);
    const by = this.y(n);
    /* Com folga maior que o trecho, não há o que conferir. */
    if (Math.max(this.room[c], this.room[n]) >= Math.hypot(bx - ax, by - ay) + PLAN) return true;
    return this.oracle.canStepSegment(this.body, ax, ay, bx, by, PLAN);
  }
  /* Ponto de virada entre dois lugares, ou null. Sempre tentado na mesma ordem, para ida e volta concordarem. */
  elbow(body, ax, ay, bx, by) {
    const turns = ax < bx || (ax === bx && ay < by) ? [[ax, by], [bx, ay]] : [[bx, ay], [ax, by]];
    for (const [x, y] of turns) {
      if (this.oracle.canStepSegment(body, ax, ay, x, y, PLAN) && this.oracle.canStepSegment(body, x, y, bx, by, PLAN)) return {x, y};
    }
    return null;
  }
  /* Os pontos de uma fila de casas vizinhas, com os cotovelos. */
  points(cells) {
    const out = [];
    cells.forEach((c, i) => {
      if (i) {
        const p = cells[i - 1];
        for (let v = 0; v < 4; v++) {
          if (!(this.bent[p] & (1 << v)) || this.next(p, v) !== c) continue;
          const turn = this.elbow(this.body, this.x(p), this.y(p), this.x(c), this.y(c));
          out.push({...turn, room: 0});
        }
      }
      out.push({x: this.x(c), y: this.y(c), room: this.room[c]});
    });
    return out;
  }

  cellAt(x, y) {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    return cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows ? -1 : cy * this.cols + cx;
  }

  /* Casas em volta de um ponto qualquer às quais `body` chega em linha reta a partir dele, da mais perto para a mais longe. */
  attach(x, y, body, limit) {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    const found = [];
    for (const [dx, dy] of AROUND) {
      if (cx + dx < 0 || cy + dy < 0 || cx + dx >= this.cols || cy + dy >= this.rows) continue;
      const c = (cy + dy) * this.cols + cx + dx;
      if (!this.fits(c)) continue;
      if (this.oracle.canStepSegment(body, x, y, this.x(c), this.y(c))) { found.push(c); if (found.length === limit) break; }
    }
    return found;
  }

  /* Número do pedaço do mapa desta casa. Marca todas as que se ligam a ela. Com `work`, marca só até onde se pode gastar e
     devolve 0 se ainda não chegou a esta; a próxima pergunta continua de onde parou. */
  partOf(c, work = null) {
    if (!this.fits(c)) return 0;
    if (this.part === null) { this.part = new Uint16Array(this.size); this.bytes += this.size * 2; }
    while (!this.part[c]) {
      if (this.wave.length === 0) { this.part[c] = ++this.parts; this.wave.push(c); }
      if (!this.flood(work)) break;
    }
    return this.part[c];
  }
  flood(work) {
    const {part, parts, wave} = this;
    while (wave.length) {
      if (work !== null) { if (work.left <= 0) return false; charge(work, 1); }
      const k = wave.pop();
      for (let v = 0; v < 8; v++) {
        const n = this.next(k, v);
        if (n >= 0 && !part[n]) { part[n] = parts; wave.push(n); }
      }
    }
    return true;
  }

  /* Esquece o que foi visto perto de uma área que mudou. O resto da grade continua valendo. */
  forget({x0, y0, x1, y1}) {
    const pad = Math.max(this.body.r, this.body.h ?? 0) + MAX_ROOM + CELL * 2;
    const c0 = Math.max(0, Math.floor((x0 - pad) / CELL));
    const r0 = Math.max(0, Math.floor((y0 - pad) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((x1 + pad) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((y1 + pad) / CELL));
    for (let r = r0; r <= r1; r++) {
      for (const list of [this.spot, this.known, this.open, this.bent]) list.fill(0, r * this.cols + c0, r * this.cols + c1 + 1);
    }
    /* A volta das casas da borda também foi esquecida: as vizinhas de fora precisam perguntar de novo. */
    for (let r = Math.max(0, r0 - 1); r <= Math.min(this.rows - 1, r1 + 1); r++) {
      for (let c = Math.max(0, c0 - 1); c <= Math.min(this.cols - 1, c1 + 1); c++) {
        if (r >= r0 && r <= r1 && c >= c0 && c <= c1) continue;
        this.known[r * this.cols + c] = 0;
        this.open[r * this.cols + c] = 0;
        this.bent[r * this.cols + c] = 0;
      }
    }
    this.wave.length = 0;
    if (this.part) { this.part.fill(0); this.parts = 0; }
  }
}
