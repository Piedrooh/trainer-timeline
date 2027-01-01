/* Linha livre entre dois pés, para falar e pegar. É a geometria do mapa e nada mais: alcance, missão e
   habilidade do alvo são do host. A conta é exata: não há amostra que possa pular uma parede fina. */

/* Meia largura da linha, em pixels. Sem ela, daria para alcançar alguém pela fresta entre dois blocos de quina. */
const REACH_HALF = 2;
/* Encostar numa face não é atravessar, nem por erro de arredondamento. */
const TOUCH = 1e-7;

export const lineHalf = (f) => Math.min(REACH_HALF, f.left, f.right, f.up, f.down);

/* O segmento, com a folga, entra na caixa? Vale para caixa sem espessura. */
export function crossesBox(a, b, half, box) {
  let enter = 0;
  let leave = 1;
  for (const [p, d, lo, hi] of [[a.x, b.x - a.x, box.x0 - half + TOUCH, box.x1 + half - TOUCH], [a.y, b.y - a.y, box.y0 - half + TOUCH, box.y1 + half - TOUCH]]) {
    if (d === 0) {
      if (p <= lo || p >= hi) return false;
      continue;
    }
    const t0 = (lo - p) / d;
    const t1 = (hi - p) / d;
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
  }
  return enter < leave;
}

/* A soleira: o lado da porta por onde se passa. Quem está na frente dela não está do outro lado. */
export function threshold(door) {
  const {x0, y0, x1, y1, enter} = door;
  return {N: {x0, y0, x1, y1: y0}, S: {x0, y0: y1, x1, y1}, E: {x0: x1, y0, x1, y1}, W: {x0, y0, x1: x0, y1}}[enter];
}

/* O corpo do próprio alvo não conta, desde que o pé dele esteja no corpo. De outro jeito, seria só um
   obstáculo com o nome certo. */
const ownBody = (box, id, targetId, to) => id !== null && id === targetId && to.x >= box.x0 && to.x <= box.x1 && to.y >= box.y0 && to.y <= box.y1;

/* barred(box) diz se a caixa do mapa barra agora. bodies = obstáculos móveis, como [id, caixa]. */
export function lineClear({map, half, bodies, doorClosed, barred}, from, to, targetId) {
  const free = (box, id) => ownBody(box, id, targetId, to) || !crossesBox(from, to, half, box);
  const x0 = Math.min(from.x, to.x) - half;
  const x1 = Math.max(from.x, to.x) + half;
  const y0 = Math.min(from.y, to.y) - half;
  const y1 = Math.max(from.y, to.y) + half;
  return map.near(x0, y0, x1, y1, (box) => !barred(box) || free(box, box.id))
    && bodies.every(([id, box]) => free(box, id))
    && map.doors.every((d) => !crossesBox(from, to, half, threshold(d)) || !doorClosed(d));
}
