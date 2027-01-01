/* Companheiro: anda pela trilha que o treinador de fato percorreu, com a mesma colisão. Nunca é transportado
   sozinho. Se a trilha fecha, procura outro caminho; se não há nenhum, espera e tenta de novo. */
import {directionOf} from './common.js';
import {hullFree, stepToward} from './collision.js';

const TRAIL_MAX = 900;
const RETRY = 30;
const STUCK = 10;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createFollower({x, y, direction, footprint, gap, speed}) {
  return {x, y, direction, footprint, gap, speed, trail: [], moving: false, waiting: false, together: true, stuck: 0, retryAt: 0, evac: null};
}

export function restartFollower(c, at, direction) {
  Object.assign(c, {x: at.x, y: at.y, direction, trail: [], moving: false, waiting: false, together: true, stuck: 0, retryAt: 0, evac: null});
}

/* env = {space, now, speedFactor(x,y), findPath(from,to)} */
export function stepFollower(c, player, env) {
  const {space, now} = env;
  const last = c.trail.at(-1) ?? c;
  if (last.x !== player.x || last.y !== player.y) {
    /* O treinador voltou e passou por ele: esquece a volta que não precisa mais dar. */
    if (dist(c, player) < 3 && hullFree(space, c.footprint, c.x, c.y, player.x, player.y)) c.trail.length = 0;
    c.trail.push({x: player.x, y: player.y});
  }
  c.moving = false;

  if ((c.stuck >= STUCK || c.trail.length > TRAIL_MAX) && now >= c.retryAt) {
    const found = env.findPath(c, player);
    c.retryAt = now + RETRY;
    if (found.complete) {
      c.trail = found.points;
      c.stuck = 0;
      c.waiting = false;
    } else c.waiting = true;
  }
  if (c.waiting) {
    /* Sem rota não há por que guardar a trilha: ela é refeita a partir daqui quando abrir caminho. */
    c.trail = [{x: player.x, y: player.y}];
    return;
  }

  let length = 0;
  let prev = c;
  for (const p of c.trail) {
    length += dist(prev, p);
    prev = p;
  }
  /* Voltando de onde ficou preso, ele não descansa no meio da água: vai até o chão. */
  const gap = c.evac ? 0 : c.gap;
  if (length <= gap) return;
  const hurry = length > c.gap * 1.75 ? 1.25 : 1;
  let budget = Math.min(length - gap, c.speed * hurry * env.speedFactor(c.x, c.y));
  const from = {x: c.x, y: c.y};
  let blocked = false;
  while (budget > 1e-6 && c.trail.length) {
    const r = stepToward(space, c.footprint, c, c.trail[0], budget);
    c.x = r.x;
    c.y = r.y;
    budget = r.left;
    if (r.arrived) c.trail.shift();
    else {
      blocked = r.blocked;
      break;
    }
  }
  c.moving = c.x !== from.x || c.y !== from.y;
  if (c.moving) c.together = false;
  c.stuck = blocked ? c.stuck + 1 : 0;

  /* Olha um pouco adiante na trilha para o rosto não tremer a cada pixel. */
  let ahead = c.trail[0];
  for (const p of c.trail) {
    ahead = p;
    if (dist(c, p) >= 6) break;
  }
  if (c.moving && ahead) {
    const d = directionOf(ahead.x - c.x, ahead.y - c.y);
    if (d >= 0) c.direction = d;
  }
}
