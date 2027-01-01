/* Varredura contínua: um círculo que anda em linha reta contra lados e vértices.
   O instante do contato sai de uma conta direta, não de passos curtos, então distância nenhuma pula uma parede.

   Regra única do arquivo: uma parede só barra se o trecho levaria o centro para mais perto dela do que
   `gap - slack`. Quem anda encostado e paralelo não é barrado, nem na emenda entre duas peças. */
import {MAX_DELTA, SKIN, SLOP, TINY, isPoint} from './common.js';
import {counts, readBody} from './query.js';
import {isWorld} from './world.js';

/* Sobra na busca de células, para o arredondamento nunca deixar de fora uma peça que termina bem na divisa. */
const PAD = 1 / 64;

/* ---- Distância ---- */

/* Distância do ponto à peça; 0 quando o ponto está dentro dela. */
function distanceTo(s, x, y) {
  if (s.n > 2) {
    let inside = true;
    for (let i = 0; i < s.n && inside; i++) inside = (x - s.px[i]) * s.nx[i] + (y - s.py[i]) * s.ny[i] <= 0;
    if (inside) return 0;
  }
  let best = Infinity;
  for (let i = 0; i < s.n; i++) {
    const rx = x - s.px[i];
    const ry = y - s.py[i];
    const u = Math.min(s.len[i], Math.max(0, rx * s.ex[i] + ry * s.ey[i]));
    best = Math.min(best, Math.hypot(rx - s.ex[i] * u, ry - s.ey[i] * u));
  }
  return best;
}

/* Distância até a parede mais próxima, ou `max` se não houver nenhuma antes disso. A borda do mundo conta como parede. */
export function clearance(world, q, x, y, max) {
  let best = Math.max(0, Math.min(max, x, y, world.width - x, world.height - y));
  const look = (s) => {
    if (counts(q, s)) best = Math.min(best, distanceTo(s, x, y));
  };
  const {cellSize: cell, cols, rows, bins} = world;
  const reach = best;
  const c1 = Math.min(cols - 1, Math.floor((x + reach) / cell));
  const r1 = Math.min(rows - 1, Math.floor((y + reach) / cell));
  for (let cy = Math.max(0, Math.floor((y - reach) / cell)); cy <= r1; cy++) {
    for (let cx = Math.max(0, Math.floor((x - reach) / cell)); cx <= c1; cx++) {
      const bin = bins[cy * cols + cx];
      if (bin) for (const s of bin) look(s);
    }
  }
  if (q.extra) for (const s of q.extra) look(s);
  return best;
}

/* Quanto o corpo pode chegar perto das paredes neste movimento.
   Normal: raio + SKIN. Se ele já começa mais perto que isso, vale a distância que tem agora: pode sair e
   andar ao lado, nunca entrar mais. Nada o empurra, então também não há salto. */
export function startGap(world, q, x, y) {
  const want = q.radius + SKIN;
  const c = clearance(world, q, x, y, want);
  if (c >= want - SLOP) return {gap: want, slack: SLOP, distance: c};
  return {gap: c, slack: TINY, distance: c};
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

function hitShape(best, s, x, y, dx, dy, size, gap, slack) {
  const deep = gap - slack;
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

function hitEdgeOfWorld(best, world, x, y, dx, dy, gap, slack) {
  const side = (s0, vn, nx, ny, id) => {
    if (vn < 0 && s0 + vn < gap - slack) offer(best, Math.max(0, (gap - s0) / vn), nx, ny, null, null, id, 'side', vn);
  };
  side(x, dx, 1, 0, 'world-w');
  side(world.width - x, -dx, -1, 0, 'world-e');
  side(y, dy, 0, 1, 'world-n');
  side(world.height - y, -dy, 0, -1, 'world-s');
  if (best.px === null) {
    best.px = x + dx * best.t - best.nx * gap;
    best.py = y + dy * best.t - best.ny * gap;
  }
}

/* Primeiro contato do centro indo de (x, y) por (dx, dy), ou null. Visita só as células por onde o círculo
   passa, na ordem do caminho, e para assim que o contato achado vem antes da próxima coluna. */
export function cast(world, q, x, y, dx, dy, gap, slack, probe) {
  const size = Math.hypot(dx, dy);
  const best = {t: Infinity, vn: 0, nx: 0, ny: 0, px: 0, py: 0, id: null, feature: null};
  hitEdgeOfWorld(best, world, x, y, dx, dy, gap, slack);
  const test = (s) => {
    if (probe) probe.shapes++;
    if (counts(q, s)) hitShape(best, s, x, y, dx, dy, size, gap, slack);
  };
  if (q.extra) for (const s of q.extra) test(s);

  const {cellSize: cell, bins, cols} = world;
  const wide = Math.abs(dx) >= Math.abs(dy);
  /* a = eixo em que o caminho anda mais; b = o outro. */
  const [a0, da, na, b0, db, nb] = wide ? [x, dx, cols, y, dy, world.rows] : [y, dy, world.rows, x, dx, cols];
  const pad = gap + PAD;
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

/* ---- Consultas prontas ---- */

/* Confere mundo, corpo, ponto e, se `moves`, deslocamento. Devolve {q} ou {error}; nunca lança. */
export function readQuery(world, body, from, delta, moves = true) {
  if (!isWorld(world)) return {error: 'bad-world'};
  if (!isPoint(from)) return {error: 'bad-position'};
  if (moves && !(isPoint(delta) && Math.abs(delta.x) <= MAX_DELTA && Math.abs(delta.y) <= MAX_DELTA)) return {error: 'bad-delta'};
  return readBody(body);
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
  if (error) return {status: 'invalid', reason: error, x: from?.x ?? null, y: from?.y ?? null, t: 0, contact: null, remaining: zero, slide: zero};
  const {x, y} = from;
  const {gap, slack, distance} = startGap(world, q, x, y);
  if (distance <= TINY) return {status: 'inside', reason: null, x, y, t: 0, contact: null, remaining: {x: delta.x, y: delta.y}, slide: zero};
  const hit = Math.hypot(delta.x, delta.y) <= TINY ? null : cast(world, q, x, y, delta.x, delta.y, gap, slack);
  if (!hit) return {status: 'free', reason: null, x: x + delta.x, y: y + delta.y, t: 1, contact: null, remaining: zero, slide: zero};
  const at = {x: x + delta.x * hit.t, y: y + delta.y * hit.t};
  const remaining = {x: delta.x * (1 - hit.t), y: delta.y * (1 - hit.t)};
  const vn = remaining.x * hit.nx + remaining.y * hit.ny;
  return {status: 'hit', reason: null, ...at, t: hit.t, contact: contactOf(hit, at.x, at.y), remaining,
    slide: {x: remaining.x - hit.nx * vn, y: remaining.y - hit.ny * vn}};
}
