/* Colisão da base dos pés (uma caixa em volta do ponto x,y) contra caixas paradas.
   Cada eixo é varrido de ponta a ponta, então nenhuma velocidade pula uma parede, nem as sem espessura.
   No contato a coordenada vira exatamente a da face: não há folga, empurrão nem correção depois. */
import {FieldError, SUBSTEP} from './common.js';

/* Medidas a partir do ponto do pé, em pixels. */
export const DEFAULT_FOOTPRINT = Object.freeze({left: 5, right: 5, up: 4, down: 2});

export function readFootprint(f = DEFAULT_FOOTPRINT) {
  const sides = [f.left, f.right, f.up, f.down];
  /* Múltiplos de 1/16 mantêm a conta do contato exata. */
  if (!sides.every((n) => Number.isFinite(n) && n > 0 && n < 8 && Number.isInteger(n * 16))) throw new FieldError('bad-footprint', JSON.stringify(f));
  return Object.freeze({left: f.left, right: f.right, up: f.up, down: f.down});
}

/* space = {map, pass: Set de habilidades, blockers: [caixas móveis], open?: Set de caixas liberadas uma a uma} */
function eachSolid(space, x0, y0, x1, y1, visit) {
  const check = (b) => {
    if (b.requires !== null && (space.pass.has(b.requires) || space.open?.has(b))) return true;
    return visit(b);
  };
  if (!space.map.near(x0, y0, x1, y1, check)) return false;
  for (const b of space.blockers) if (visit(b) === false) return false;
  return true;
}

function sweepX(space, f, x, y, dx) {
  if (dx === 0) return x;
  let to = x + dx;
  to = Math.max(f.left, Math.min(space.map.width - f.right, to));
  if ((to - x) * dx <= 0) return x;
  eachSolid(space, Math.min(x, to) - f.left, y - f.up, Math.max(x, to) + f.right, y + f.down, (b) => {
    if (y <= b.y0 - f.down || y >= b.y1 + f.up) return;
    if (dx > 0) {
      const face = b.x0 - f.right;
      if (face >= x && face < to) to = face;
    } else {
      const face = b.x1 + f.left;
      if (face <= x && face > to) to = face;
    }
  });
  return to;
}

function sweepY(space, f, x, y, dy) {
  if (dy === 0) return y;
  let to = y + dy;
  to = Math.max(f.up, Math.min(space.map.height - f.down, to));
  if ((to - y) * dy <= 0) return y;
  eachSolid(space, x - f.left, Math.min(y, to) - f.up, x + f.right, Math.max(y, to) + f.down, (b) => {
    if (x <= b.x0 - f.right || x >= b.x1 + f.left) return;
    if (dy > 0) {
      const face = b.y0 - f.down;
      if (face >= y && face < to) to = face;
    } else {
      const face = b.y1 + f.up;
      if (face <= y && face > to) to = face;
    }
  });
  return to;
}

/* Um trecho de até 1 px. O eixo maior vai primeiro; o que sobra desliza na parede. */
function slide(space, f, p, dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) {
    const x = sweepX(space, f, p.x, p.y, dx);
    return {x, y: sweepY(space, f, x, p.y, dy)};
  }
  const y = sweepY(space, f, p.x, p.y, dy);
  return {x: sweepX(space, f, p.x, y, dx), y};
}

/* Move qualquer distância em trechos curtos. onSubstep pode devolver true para parar ali. */
export function moveBody(space, f, from, dx, dy, onSubstep) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / SUBSTEP));
  let p = {x: from.x, y: from.y};
  for (let i = 0; i < n; i++) {
    p = slide(space, f, p, dx / n, dy / n);
    if (onSubstep && onSubstep(p)) break;
  }
  return p;
}

/* Alguma caixa dentro da base parada em (x,y)? Encostar não conta. */
export function overlapsSolid(space, f, x, y) {
  if (x < f.left || y < f.up || x > space.map.width - f.right || y > space.map.height - f.down) return true;
  return !hullFree(space, f, x, y, x, y);
}

/* O retângulo inteiro entre dois pontos está livre? Vale para qualquer caminho dentro dele, diagonal inclusive. */
export function hullFree(space, f, ax, ay, bx, by) {
  const x0 = Math.min(ax, bx);
  const x1 = Math.max(ax, bx);
  const y0 = Math.min(ay, by);
  const y1 = Math.max(ay, by);
  if (x0 < f.left || y0 < f.up || x1 > space.map.width - f.right || y1 > space.map.height - f.down) return false;
  return eachSolid(space, x0 - f.left, y0 - f.up, x1 + f.right, y1 + f.down,
    (b) => x1 <= b.x0 - f.right || x0 >= b.x1 + f.left || y1 <= b.y0 - f.down || y0 >= b.y1 + f.up);
}

/* Anda até o alvo em 8 direções (diagonal até alinhar, depois reto) gastando no máximo `budget` pixels. */
export function stepToward(space, f, from, target, budget) {
  const near = 1e-6;
  let p = {x: from.x, y: from.y};
  let left = budget;
  while (left > near) {
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const ax = Math.abs(dx) < near ? 0 : Math.abs(dx);
    const ay = Math.abs(dy) < near ? 0 : Math.abs(dy);
    if (ax === 0 && ay === 0) return {...p, left, arrived: true, blocked: false};
    const s = Math.min(SUBSTEP, left) * (ax && ay ? Math.SQRT1_2 : 1);
    const mx = Math.sign(dx) * Math.min(s, ax);
    const my = Math.sign(dy) * Math.min(s, ay);
    const next = slide(space, f, p, mx, my);
    if (next.x === p.x && next.y === p.y) return {...p, left, arrived: false, blocked: true};
    left -= Math.hypot(next.x - p.x, next.y - p.y);
    p = next;
  }
  const arrived = Math.abs(target.x - p.x) < near && Math.abs(target.y - p.y) < near;
  return {...p, left: 0, arrived, blocked: false};
}

/* Caixas que pedem habilidade e tocam a base em algum ponto do retângulo entre a e b. */
export function gatesIn(map, f, a, b) {
  const found = [];
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  map.near(x0 - f.left, y0 - f.up, x1 + f.right, y1 + f.down, (g) => {
    if (g.requires !== null && x1 > g.x0 - f.right && x0 < g.x1 + f.left && y1 > g.y0 - f.down && y0 < g.y1 + f.up) found.push(g);
  });
  return found;
}
