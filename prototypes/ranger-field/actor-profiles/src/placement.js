/* Confere se um corpo cabe num ponto ou numa porta, usando a colisão de verdade da FIELD-B ou da FIELD-D.
   Os módulos delas entram por parâmetro: nada é importado nem copiado. Nunca move ninguém. */

const WAYS = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]};
const REACH = 64;
const validPoint = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const inside = (r, p) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;
const levelCheck = (levelAt) => (p) => p.level === undefined || p.level === null || !levelAt || levelAt(p.x, p.y) === p.level;

/* motion = {overlapsSolid, moveBody} de src/collision.js da FIELD-B-R2; map = compileMap(...) dela.
   abilities: só as que o host já confirmou. */
export function footprintJudge(motion, map, {abilities = [], blockers = []} = {}) {
  const space = {map, pass: new Set(abilities), blockers};
  return Object.freeze({
    kind: 'footprint',
    level: levelCheck((x, y) => map.ground(x, y).level),
    fits: (c, p) => !motion.overlapsSolid(space, c.footprint, p.x, p.y),
    walk(c, from, dx, dy, seen) { motion.moveBody(space, c.footprint, from, dx, dy, seen); }
  });
}

/* geometry = índice da FIELD-D-R1; world = createWorld(...) dela. O andar vem do host, porque ela não decide altura. */
export function circleJudge(geometry, world, {levelAt = null, mask, skip, extra} = {}) {
  const bodyOf = (c, p) => {
    const body = {radius: c.radius};
    if (p.level !== undefined && p.level !== null) body.level = p.level;
    if (mask !== undefined) body.mask = mask;
    if (skip) body.skip = skip;
    if (extra) body.extra = extra;
    return body;
  };
  return Object.freeze({
    kind: 'circle',
    level: levelCheck(levelAt),
    fits: (c, p) => geometry.clearanceAt(world, bodyOf(c, p), {x: p.x, y: p.y}).fits === true,
    walk(c, from, dx, dy, seen) {
      let p = {x: from.x, y: from.y};
      const n = Math.ceil(Math.hypot(dx, dy));
      for (let i = 0; i < n; i++) {
        const r = geometry.moveCircle(world, bodyOf(c, from), p, {x: dx / n, y: dy / n});
        p = {x: r.x, y: r.y};
        if (seen(p)) return;
      }
    }
  });
}

/* Entrega o juiz certo para a colisão do perfil. */
export const judgeFor = (collision, judges) => judges.find((j) => j.kind === collision.kind) ?? null;

function ask(collision, p, judge) {
  if (!judge || judge.kind !== collision.kind) return 'no-judge';
  if (!validPoint(p)) return 'bad-point';
  try {
    if (!judge.level(p)) return 'wrong-level';
    return judge.fits(collision, p) ? null : 'no-room';
  } catch {
    return 'judge-failed';
  }
}

/* O corpo cabe aqui? Se não, `hold` pede ao host para segurar porta, conversa e progresso, e `safe` traz o ponto seguro
   mais perto em que ele cabe (ou null). Quem decide usar o ponto é o host, e só ao criar o morador: aqui ninguém é levado. */
export function checkSpot(collision, point, judge, safePoints = []) {
  const reason = ask(collision, point, judge);
  if (!reason) return Object.freeze({ok: true, hold: false, reason: null, safe: null});
  let safe = null;
  let best = Infinity;
  if (reason !== 'no-judge' && Array.isArray(safePoints)) {
    for (const s of safePoints) {
      if (ask(collision, s, judge)) continue;
      const d = reason === 'bad-point' ? 0 : Math.hypot(s.x - point.x, s.y - point.y);
      if (d < best) [best, safe] = [d, s];
    }
  }
  return Object.freeze({ok: false, hold: true, reason, safe});
}

/* A chegada da porta comporta este corpo, e dali dá para voltar andando até o gatilho?
   door = {x0, y0, x1, y1, enter, arrival}, como a FIELD-B compila. */
export function checkDoor(collision, door, judge) {
  const reason = ask(collision, door.arrival, judge);
  if (reason) return Object.freeze({ok: false, reason: reason === 'no-room' ? 'arrival-no-room' : reason});
  const way = WAYS[door.enter];
  if (!way) return Object.freeze({ok: false, reason: 'bad-door'});
  let back = false;
  try {
    judge.walk(collision, door.arrival, way[0] * REACH, way[1] * REACH, (p) => (back = inside(door, p)));
  } catch {
    return Object.freeze({ok: false, reason: 'judge-failed'});
  }
  return Object.freeze(back ? {ok: true, reason: null} : {ok: false, reason: 'no-way-back'});
}
