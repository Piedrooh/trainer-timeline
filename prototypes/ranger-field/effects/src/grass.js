/* Grama alta, como medida quadro a quadro no Almia: o corpo deixa de ser desenhado abaixo de uma linha, o mapa aparece ali, parado, e um
   tufo pequeno de folhas esconde a linha do corte. Aqui só há contas. Nenhum pixel do terreno é lido, copiado ou redesenhado. */
import {need} from './check.js';

/** Onde há grama alta no mapa, pela célula da física. */
export function createGrassField({map, rules}) {
  const T = map.cellSize, cols = map.width / T, grids = (map.materials && map.materials.levels) || {};
  const isTall = (level, c, r) => {
    const row = c >= 0 && c < cols && grids[level] && grids[level][r], rule = row && rules[map.materials.legend[row[c]]];
    return !!rule && rule.cover === 'grass';
  };
  return Object.freeze({
    isTall,
    /** Até onde a cobertura vai para cada lado do pé, em px: o que o corpo pede (`half`), sem sair das células vizinhas com grama. Dentro de
        `least` ela vale sempre, como no jogo, que esconde o corpo inteiro assim que o pé entra. */
    extent(level, x, y, half, least) {
      const r = Math.floor(y / T), c = Math.floor(x / T); let a = c, b = c;
      while (x - a * T < half && isTall(level, a - 1, r)) a--;
      while ((b + 1) * T - x < half && isTall(level, b + 1, r)) b++;
      return [Math.max(least, Math.min(half, x - a * T)), Math.max(least, Math.min(half, (b + 1) * T - x))];
    },
  });
}

/** Um corpo até 8 px mais largo que o tufo não pede outro: é escolha daqui, a referência só mostra um corpo de 16 px com um tufo de 16. */
export const OVERHANG = 8;

/** O menor tufo que dá conta de um corpo de `width` px. Se nenhum der, os maiores lado a lado. Só peças inteiras: nada é esticado nem cortado. */
export function tuftRow(tuft, width) {
  const sizes = [...tuft.pieces].sort((a, b) => a.w - b.w), out = []; let left = Math.max(1, width - OVERHANG);
  while (left > 0) { const p = sizes.find((q) => q.w >= left) || sizes[sizes.length - 1]; out.push(p); left -= p.w; }
  return {pieces: out, w: out.reduce((n, p) => n + p.w, 0)};
}

/**
 * Corta uma peça do corpo e devolve o que sobra, mais as folhas. Coordenadas em px do mapa. A conta toda usa o pé, nunca a grama ao redor.
 * @param b      {sx, sy, w, h, dx, dy, ...} do corpo   @param x, y  pé   @param reach  px acima do pé em que as pontas das folhas chegam
 * @param width  largura do corpo perto do corte        @param frame  quadro do tufo   @param extent(half, least)  a de cima, já no lugar do pé
 */
export function coverBody(b, {x, y, reach, width, tuft, frame, extent}) {
  const [tl, tr] = extent(width / 2, Math.min(...tuft.pieces.map((p) => p.w)) / 2), row = tuftRow(tuft, tl + tr), x0 = x + Math.floor((tr - tl - row.w) / 2);
  const cut = cutOf(reach, tuft), within = (v, n) => Math.max(0, Math.min(n, v)), line = within(y - cut - b.dy, b.h), sole = within(y - cut - Math.round(reach / 7) - b.dy, b.h);
  const [cl, cr] = extent(Math.max(x - b.dx, b.dx + b.w - x), ALWAYS), l = within(x - cl - b.dx, b.w), r = Math.max(l, within(x + cr - b.dx, b.w));
  const body = [], part = (px, py, w, h) => { if (w > 0 && h > 0) body.push({...b, sx: b.sx + px, sy: b.sy + py, w, h, dx: b.dx + px, dy: b.dy + py}); };
  const a = Math.max(l, within(x0 - b.dx, b.w)), z = Math.min(r, within(x0 + row.w - b.dx, b.w));
  part(0, 0, b.w, sole); part(a, sole, z - a, line - sole);                       /* fora do tufo o corte sobe uns 3 px, e o calcanhar erguido da corrida não fica solto */
  part(0, sole, l, b.h - sole); part(r, sole, b.w - r, b.h - sole);               /* corpo bem largo, por cima de chão limpo: inteiro */
  let dx = x0; const leaves = row.pieces.map((p) => { const q = {sx: p.x + frame * p.w, sy: p.y, w: p.w, h: tuft.h, dx, dy: y - reach}; dx += p.w; return q; });
  return {body, leaves};
}

/** Até aqui, em px para cada lado do pé, o corpo é sempre apagado: um corpo de até 32 px some inteiro na beirada, sem pé solto no chão limpo. */
export const ALWAYS = 16;

/** px do corpo apagados, contados do pé. A proporção é a medida: 13 px apagados para folhas que chegam a 21. */
export const cutOf = (reach, tuft) => Math.max(1, Math.round(reach * tuft.cut / tuft.rise));

/**
 * Altura do ombro, em px acima do pé, medida no desenho. É o ponto mais estreito entre a cabeça e o corpo; sem um pescoço claro, metade
 * da altura. Nunca passa de 55% da área do desenho. Serve para qualquer espécie, e quem tem medida própria passa `shoulder` no perfil.
 * @param rows  larguras ocupadas, linha por linha, do topo do desenho até a linha do pé
 */
export function measureShoulder(rows) {
  const a = rows.findIndex((n) => n > 0), h = a < 0 ? 0 : rows.length - a; need(h > 0, 'bad-sheet', 'desenho vazio');
  const half = Math.max(1, Math.round(h / 2)); let best = half, thin = Infinity;
  for (let up = Math.ceil(h * .4); up <= Math.floor(h * .66); up++) { const n = rows[rows.length - up]; if (n < thin) { thin = n; best = up; } }
  const at = (p) => Math.max(...rows.slice(Math.max(a, rows.length - Math.round(h * p[1])), rows.length - Math.round(h * p[0])));
  const neck = thin <= .8 * Math.min(at([.66, 1]), at([.1, .4]));
  let out = Math.max(1, Math.min(h - 1, neck ? best : half)); const sum = (l) => l.reduce((n, v) => n + v, 0), all = sum(rows);
  while (out > 1 && sum(rows.slice(0, rows.length - out)) < .45 * all) out--;       /* crista, orelha ou arma alta: sobra à vista quase metade do desenho */
  return out;
}
