/* Varredura contínua: um círculo que anda em linha reta contra lados e vértices.
   O instante do contato sai de uma conta direta, não de passos curtos, então distância nenhuma pula uma parede.

   Regra única do arquivo: uma parede só barra se o trecho levaria o centro para mais perto dela do que
   `gap - slack`, onde `gap` é a folga daquela parede. Quem anda encostado e paralelo não é barrado, nem na emenda entre duas peças. */
import {MAX_DELTA, SKIN, SLOP, TINY, isPoint} from './common.js';
import {counts, readBody} from './query.js';
import {isWorld} from './world.js';

/* Sobra na busca de células, para o arredondamento nunca deixar de fora uma peça que termina bem na divisa. */
const PAD = 1 / 64;

/* ---- Distância ---- */

/* Distância do ponto à peça (0 quando está dentro dela) e a normal da parede nesse lugar. */
function nearest(s, x, y) {
  if (s.n > 2) {
    let inside = true;
    for (let i = 0; i < s.n && inside; i++) inside = (x - s.px[i]) * s.nx[i] + (y - s.py[i]) * s.ny[i] <= 0;
    if (inside) return {d: 0, nx: 0, ny: 0};
  }
  let d = Infinity;
  let nx = 0;
  let ny = 0;
  for (let i = 0; i < s.n; i++) {
    const rx = x - s.px[i];
    const ry = y - s.py[i];
    const along = rx * s.ex[i] + ry * s.ey[i];
    const u = Math.min(s.len[i], Math.max(0, along));
    const qx = rx - s.ex[i] * u;
    const qy = ry - s.ey[i] * u;
    const far = Math.hypot(qx, qy);
    if (far >= d) continue;
    d = far;
    /* De frente para o lado, a normal é a dele, sem arredondar; na ponta, aponta do vértice para o centro. */
    const face = along === u && qx * s.nx[i] + qy * s.ny[i] > 0;
    nx = face ? s.nx[i] : qx / far;
    ny = face ? s.ny[i] : qy / far;
  }
  return {d, nx, ny};
}

/* Passa por toda peça que conta e tem alguma célula a até `reach` do ponto. Uma peça pode vir mais de uma vez. */
function around(world, q, x, y, reach, visit) {
  const {cellSize: cell, cols, rows, bins} = world;
  const c1 = Math.min(cols - 1, Math.floor((x + reach) / cell));
  const r1 = Math.min(rows - 1, Math.floor((y + reach) / cell));
  for (let cy = Math.max(0, Math.floor((y - reach) / cell)); cy <= r1; cy++) {
    for (let cx = Math.max(0, Math.floor((x - reach) / cell)); cx <= c1; cx++) {
      const bin = bins[cy * cols + cx];
      if (bin) for (const s of bin) if (counts(q, s)) visit(s);
    }
  }
  if (q.extra) for (const s of q.extra) if (counts(q, s)) visit(s);
}

const borders = (world, x, y) => [{d: x, nx: 1, ny: 0}, {d: world.width - x, nx: -1, ny: 0}, {d: y, nx: 0, ny: 1}, {d: world.height - y, nx: 0, ny: -1}];

/* Distância até a parede mais próxima, ou `max` se não houver nenhuma antes disso. A borda do mundo conta como parede. */
export function clearance(world, q, x, y, max) {
  let best = Math.max(0, Math.min(max, x, y, world.width - x, world.height - y));
  around(world, q, x, y, best, (s) => { best = Math.min(best, nearest(s, x, y).d); });
  return best;
}

/* ---- Folga de cada parede ---- */

/* Folga igual para todas as paredes. */
const even = (want, slack) => ({want, slack, fronts: null});

/* Folga para quem está mais perto que o normal de alguma parede. Cada parede em que ele já está encostado demais
   vale a distância de agora: pode sair e andar ao lado, nunca entrar mais. O resto da mesma parede (peças que não
   passam da frente dela) vale o mesmo, para a emenda não prender. Qualquer outra parede cobra o raio inteiro. */
function tight(world, q, x, y) {
  const want = q.radius + SKIN;
  const fronts = borders(world, x, y).filter((f) => f.d < want);
  around(world, q, x, y, want, (s) => {
    const f = nearest(s, x, y);
    if (f.d < want) fronts.push(f);
  });
  let c = want;
  for (const f of fronts) {
    c = Math.min(c, f.d);
    f.at = (x - f.nx * f.d) * f.nx + (y - f.ny * f.d) * f.ny;
  }
  return {want, slack: TINY, fronts, c};
}

const behind = (s, f) => {
  for (let i = 0; i < s.n; i++) if (s.px[i] * f.nx + s.py[i] * f.ny - f.at > SLOP) return false;
  return true;
};

function gapOf(room, s) {
  let gap = room.want;
  if (room.fronts === null) return gap;
  /* Uma peça convexa nunca passa da própria frente, então a regra vale também para a peça em que ele encosta. */
  for (const f of room.fronts) if (f.d < gap && behind(s, f)) gap = f.d;
  return gap;
}

/* ---- Contato ---- */

/* Guarda o contato mais cedo. No empate vale a parede mais de frente, que é a que decide o deslize num canto
   aberto; depois o id. Assim a ordem em que as peças foram cadastradas não muda o resultado. */
function offer(best, t, nx, ny, x, y, id, feature, vn) {
  if (t > best.t) return;
  if (t === best.t) {
    const order = vn - best.vn || (id < best.id ? -1 : 1);
    if (order > 0) return;
  }
  best.t = t;
  best.vn = vn;
  best.nx = nx;
  best.ny = ny;
  best.px = x;
  best.py = y;
  best.id = id;
  best.feature = feature;
}

function hitShape(best, s, x, y, dx, dy, size, room) {
  const gap = gapOf(room, s);
  const deep = gap - room.slack;
  for (let i = 0; i < s.n; i++) {
    const rx = x - s.px[i];
    const ry = y - s.py[i];

    /* Lado: só o trecho do caminho que passa em frente a ele. */
    const nx = s.nx[i];
    const ny = s.ny[i];
    const vn = dx * nx + dy * ny;
    const s0 = rx * nx + ry * ny;
    if (vn < 0 && s0 > 0) {
      const ex = s.ex[i];
      const ey = s.ey[i];
      const u0 = rx * ex + ry * ey;
      const du = dx * ex + dy * ey;
      let from = 0;
      let to = 1;
      if (du !== 0) {
        const a = -u0 / du;
        const b = (s.len[i] - u0) / du;
        from = Math.max(0, Math.min(a, b));
        to = Math.min(1, Math.max(a, b));
      } else if (u0 < 0 || u0 > s.len[i]) to = -1;
      /* Precisa chegar à frente do lado ainda do lado de fora; quem cruzou a linha dele antes passou por trás. */
      if (from <= to && s0 + vn * from > 0 && s0 + vn * to < deep) {
        const t = Math.max(from, (gap - s0) / vn);
        const u = u0 + du * t;
        offer(best, t, nx, ny, s.px[i] + ex * u, s.py[i] + ey * u, s.id, 'side', vn);
      }
    }

    /* Vértice: reta contra círculo de raio `gap`. */
    const along = -(rx * dx + ry * dy) / size;
    if (along > 0) {
      const near = Math.min(size, along);
      const off = (rx * dy - ry * dx) / size;
      if (Math.hypot(off, along - near) < deep) {
        const back = along - Math.sqrt(Math.max(0, gap * gap - off * off));
        const t = Math.max(0, back) / size;
        const cx = rx + dx * t;
        const cy = ry + dy * t;
        const d = Math.hypot(cx, cy);
        offer(best, t, cx / d, cy / d, s.px[i], s.py[i], s.id, 'corner', (dx * cx + dy * cy) / d);
      }
    }
  }
}

const BORDER = ['world-w', 'world-e', 'world-n', 'world-s'];

function hitEdgeOfWorld(best, world, x, y, dx, dy, room) {
  borders(world, x, y).forEach(({d, nx, ny}, i) => {
    const gap = room.fronts === null ? room.want : Math.min(room.want, d);
    const vn = dx * nx + dy * ny;
    if (vn < 0 && d + vn < gap - room.slack) {
      const t = Math.max(0, (gap - d) / vn);
      offer(best, t, nx, ny, x + dx * t - nx * gap, y + dy * t - ny * gap, BORDER[i], 'side', vn);
    }
  });
}

/* Primeiro contato do centro indo de (x, y) por (dx, dy), ou null. Visita só as células por onde o círculo
   passa, na ordem do caminho, e para assim que o contato achado vem antes da próxima coluna. */
function cast(world, q, x, y, dx, dy, room, probe) {
  const size = Math.hypot(dx, dy);
  const best = {t: Infinity, vn: 0, nx: 0, ny: 0, px: 0, py: 0, id: null, feature: null};
  hitEdgeOfWorld(best, world, x, y, dx, dy, room);
  const test = (s) => {
    if (probe) probe.shapes++;
    if (counts(q, s)) hitShape(best, s, x, y, dx, dy, size, room);
  };
  if (q.extra) for (const s of q.extra) test(s);

  const {cellSize: cell, bins, cols} = world;
  const wide = Math.abs(dx) >= Math.abs(dy);
  /* a = eixo em que o caminho anda mais; b = o outro. */
  const [a0, da, na, b0, db, nb] = wide ? [x, dx, cols, y, dy, world.rows] : [y, dy, world.rows, x, dx, cols];
  const pad = room.want + PAD;
  const step = da < 0 ? -1 : 1;
  const clamp = (v, n) => Math.min(n - 1, Math.max(0, v));
  const end = clamp(Math.floor((a0 + da + step * pad) / cell), na);
  for (let a = clamp(Math.floor((a0 - step * pad) / cell), na); step * (end - a) >= 0; a += step) {
    /* Trecho do caminho em que o círculo toca esta faixa de células. */
    const p = (a * cell - pad - a0) / da;
    const r = ((a + 1) * cell + pad - a0) / da;
    const t0 = Math.max(0, Math.min(p, r));
    const t1 = Math.min(1, Math.max(p, r));
    if (t0 > best.t) break;
    const v0 = b0 + db * t0;
    const v1 = b0 + db * t1;
    const hi = Math.min(nb - 1, Math.floor((Math.max(v0, v1) + pad) / cell));
    for (let b = Math.max(0, Math.floor((Math.min(v0, v1) - pad) / cell)); b <= hi; b++) {
      if (probe) probe.cells++;
      const bin = bins[wide ? b * cols + a : a * cols + b];
      if (bin) for (const s of bin) test(s);
    }
  }
  return best.t <= 1 ? best : null;
}

/* ---- Trecho reto, com saída de aperto ---- */

/* Menor e maior avanço antes de medir de novo, enquanto ele está apertado. */
const RECOVER_MIN = 1 / 16;
const RECOVER_MAX = 1 / 4;
/* Quantas vezes uma chamada mede de novo: garante ao menos 128 px de saída. Depois para e avisa. */
const RECOVER_LIMIT = 2048;

/* Começo de uma chamada: distância até a parede mais próxima, e a conta das medidas dela inteira.
   `room` é a folga normal (raio + SKIN), ou a distância exata de quem foi posto entre o raio e ela, como uma
   posição arredondada: o raio dele já cabe, então não está apertado. Fica null enquanto o raio não couber. */
export function startTrip(world, q, x, y) {
  const want = q.radius + SKIN;
  const distance = clearance(world, q, x, y, want);
  let room = null;
  if (distance >= want - SLOP) room = even(want, SLOP);
  else if (distance >= q.radius - SLOP) room = even(distance, TINY);
  return {distance, room, left: RECOVER_LIMIT};
}

/* Vai de (x, y) por (dx, dy) até o fim ou o primeiro contato.
   Com espaço, é uma varredura só. Apertado, avança em trechos curtos, menores que o que falta para caber (antes disso
   ele não tem como sair do aperto), e mede de novo. Assim o raio inteiro volta no meio do caminho, e um movimento longo encontra as
   mesmas paredes que vários curtos.
   Devolve {x, y, t, hit, cut}: fração andada, contato ou null, e se parou por limite de medidas. */
export function travel(world, q, trip, x, y, dx, dy, probe) {
  const size = Math.hypot(dx, dy);
  let gone = 0;
  for (;;) {
    let room = trip.room;
    let part = size - gone;
    let last = true;
    if (room === null) {
      const now = tight(world, q, x, y);
      if (now.c >= now.want - SLOP) room = trip.room = even(now.want, SLOP);
      else {
        if (trip.left-- === 0) return {x, y, t: gone / size, hit: null, cut: true};
        room = now;
        const step = Math.min(RECOVER_MAX, Math.max(RECOVER_MIN, now.want - now.c));
        last = step >= part;
        if (!last) part = step;
      }
    }
    const k = gone === 0 && last ? 1 : part / size;
    const hit = cast(world, q, x, y, dx * k, dy * k, room, probe);
    const t = hit ? hit.t : 1;
    x += dx * k * t;
    y += dy * k * t;
    if (hit || last) return {x, y, t: hit ? (gone === 0 && last ? t : (gone + part * t) / size) : 1, hit, cut: false};
    gone += part;
  }
}

/* ---- Consultas prontas ---- */

/* Confere mundo, corpo, ponto e, se `moves`, deslocamento. Devolve {q} ou {error}; nunca lança. */
export function readQuery(world, body, from, delta, moves = true) {
  try {
    if (!isWorld(world)) return {error: 'bad-world'};
    if (!isPoint(from)) return {error: 'bad-position'};
    if (moves && !(isPoint(delta) && Math.abs(delta.x) <= MAX_DELTA && Math.abs(delta.y) <= MAX_DELTA)) return {error: 'bad-delta'};
    return readBody(body);
  } catch {
    /* Só chega aqui um objeto que lança ao ser lido. */
    return {error: 'bad-input'};
  }
}

/* Posição que volta numa recusa: a própria, se for um ponto de verdade; senão null. Nunca NaN nem texto. */
export function samePlace(from) {
  try {
    if (isPoint(from)) return {x: from.x, y: from.y};
  } catch { /* objeto que lança ao ser lido */ }
  return {x: null, y: null};
}

export const contactOf = (hit, x, y) => ({id: hit.id, feature: hit.feature, normal: {x: hit.nx, y: hit.ny}, point: {x: hit.px, y: hit.py}, at: {x, y}});

/* Quanto espaço há em volta de um ponto. `overlap` é quanto o círculo entra na parede mais próxima. */
export function clearanceAt(world, body, from, max = 64) {
  const {q, error} = readQuery(world, body, from, null, false);
  if (error || !(Number.isFinite(max) && max > 0 && max <= 1024)) return {status: 'invalid', reason: error ?? 'bad-max', distance: 0, overlap: 0, fits: false};
  const distance = clearance(world, q, from.x, from.y, Math.max(max, q.radius));
  return {status: distance > 0 ? 'ok' : 'inside', reason: null, distance, overlap: Math.max(0, q.radius - distance), fits: distance >= q.radius};
}

/* Um trecho reto, sem deslizar: para no primeiro contato e diz o que sobrou.
   `remaining` é o resto do pedido; `slide` é esse resto só com a parte paralela à parede. */
export function sweepCircle(world, body, from, delta) {
  const {q, error} = readQuery(world, body, from, delta);
  const zero = {x: 0, y: 0};
  if (error) return {status: 'invalid', reason: error, ...samePlace(from), t: 0, contact: null, remaining: zero, slide: zero};
  const {x, y} = from;
  const trip = startTrip(world, q, x, y);
  if (trip.distance <= TINY) return {status: 'inside', reason: null, x, y, t: 0, contact: null, remaining: {x: delta.x, y: delta.y}, slide: zero};
  if (Math.hypot(delta.x, delta.y) <= TINY) return {status: 'free', reason: null, x, y, t: 1, contact: null, remaining: zero, slide: zero};
  const leg = travel(world, q, trip, x, y, delta.x, delta.y);
  const at = {x: leg.x, y: leg.y};
  if (!leg.hit && !leg.cut) return {status: 'free', reason: null, ...at, t: 1, contact: null, remaining: zero, slide: zero};
  const remaining = {x: delta.x * (1 - leg.t), y: delta.y * (1 - leg.t)};
  if (leg.cut) return {status: 'limit', reason: null, ...at, t: leg.t, contact: null, remaining, slide: remaining};
  const {nx, ny} = leg.hit;
  const vn = remaining.x * nx + remaining.y * ny;
  return {status: 'hit', reason: null, ...at, t: leg.t, contact: contactOf(leg.hit, leg.x, leg.y), remaining, slide: {x: remaining.x - nx * vn, y: remaining.y - ny * vn}};
}
