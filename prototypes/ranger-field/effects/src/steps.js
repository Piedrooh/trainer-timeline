/* Passos. O pé toca o chão em pontos fixos do ciclo, e o ciclo anda com a distância, nunca com o relógio. */
const DIR = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].map(([x, y]) => { const d = Math.hypot(x, y); return [x / d, y / d]; });

/** Toques do pé entre `from` e `from + advance` (em ciclos): [{foot, at}], com `at` de 0 a 1 no trecho. */
export function footfalls(marks, from, advance) {
  const out = [];
  if (!(advance > 0)) return out;
  marks.forEach((f, foot) => {
    for (let k = Math.floor(from - f) + 1; k + f <= from + advance; k++) out.push({foot, at: (k + f - from) / advance});
  });
  return out.sort((a, b) => a.at - b.at || a.foot - b.foot);
}

/** Onde o pé pisa: ao lado da linha de andar, um de cada lado. Na vertical vale metade, porque o chão é visto de cima e inclinado. */
export function footPoint(x, y, direction, foot, spread) {
  const [dx, dy] = DIR[direction], side = foot % 2 ? 1 : -1;
  return {x: Math.round(x + side * spread * dy), y: Math.round(y - side * spread * dx * .5)};
}
