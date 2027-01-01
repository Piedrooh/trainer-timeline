/* Aonde o pé chega. Inunda uma malha fina com a base inteira do pé, separada por habilidade.
   É uma conta própria, de propósito: a FIELD-B anda de outro jeito, e os dois resultados são comparados em tests/compat.test.js. */
import {axisGap, circleHits, distance, lineHalf, lineHits, nearestPoint, pieceGap, SLACK, sweepHits} from './geometry.js';
import {ALONG, CELL, inBox, nearby, toBox} from './model.js';
import {refinedObstacles} from './refine.js';

/* Distância que a FIELD-B-R2 usa para conferir se da chegada se entra de novo na porta. */
export const PUSH = 64;

/* Menor distância que ainda é parede, no corpo redondo. Um fio abaixo da folga, para o ponto encostado contar como livre. */
const EDGE = 1e-7;

/* As linhas da malha num eixo. O treinador usa uma malha regular. Um corpo pedido pelo mapa ganha também as linhas em que ele
   encosta em cada obstáculo e as que passam pelas chegadas e pontos seguros: assim nenhum vão em que ele cabe justo fica sem ponto. */
function linesOf(size, step, extra) {
  const list = Array.from({length: Math.floor(size / step) + 1}, (_, i) => i * step);
  if (!extra) return list;
  return [...new Set([...list, ...extra.filter((v) => v >= 0 && v <= size)])].sort((a, b) => a - b);
}
/* Primeira linha em v ou depois dela. */
function firstFrom(lines, v) {
  let [lo, hi] = [0, lines.length];
  while (lo < hi) { const mid = (lo + hi) >> 1; if (lines[mid] < v) lo = mid + 1; else hi = mid; }
  return lo;
}

const footOf = (world, body) => (body?.kind === 'circle' ? {left: body.radius, right: body.radius, up: body.radius, down: body.radius} : body?.footprint ?? world.player.footprint);
/* Passo menor que a base: assim nenhum obstáculo, nem a beirada sem espessura, cabe entre dois pontos da malha. */
function stepOf(foot, round) {
  const size = Math.min(foot.left + foot.right, foot.up + foot.down);
  return [4, 2, 1, 0.5, 0.25, 0.125, 0.0625].find((s) => s < size && (!round || s < 4)) ?? 0.0625;
}

/* Quantos pontos a malha teria, no máximo, contados só pelo documento, antes de reservar qualquer memória. */
export function meshSize(map, world, body = null) {
  const step = stepOf(footOf(world, body), body?.kind === 'circle');
  const vertices = (map.refine ?? []).reduce((n, r) => n + (r.pieces ?? []).reduce((m, p) => m + (p.points ?? p.segment).length, 0), 0);
  const loose = body ? 2 * (map.entities.filter((e) => e.solid).length + vertices) + map.doors.length + map.safePoints.length + 2 : 0;
  /* Peça pronta numa célula tem vértice no meio dela. */
  const lines = (size) => Math.floor(size / step) + 1 + (body ? 2 * (size / CELL + 1) * (map.refine?.some((r) => r.shape) ? 2 : 1) + loose : 0);
  return lines(map.width) * lines(map.height);
}
/* Quantos pontos a conferência aceita de uma vez, somando os mapas. O círculo gasta 12 bytes por ponto só na malha, fora as inundações. */
export const MAX_POINTS = 32e6;
export const pointsText = (n) => { const [unit, word] = n < 1e6 ? [1e3, 'mil'] : [1e6, 'milhões de']; return (n / unit).toFixed(n < 10 * unit ? 1 : 0).replace('.', ',') + ' ' + word + ' pontos'; };

/* body = {kind: 'footprint', footprint} ou {kind: 'circle', radius}. Sem ele, a base do treinador. */
export function createReach(model, world, body = null) {
  const radius = body?.kind === 'circle' ? body.radius : null;
  /* O que o corpo ocupa para cada lado do ponto do pé. No círculo serve às contas de "perto de quê"; quem decide parede é a distância. */
  const foot = footOf(world, body);
  const wide = radius ? radius + SLACK : 0;
  const reach = world.interactionReach;
  const STEP = stepOf(foot, radius !== null);
  const obstacles = radius ? refinedObstacles(model) : model.obstacles;
  const near = radius ? nearby(obstacles, model.cols, model.rows) : model.near;
  const pad = Math.max(CELL, wide);
  const spots = body ? [...model.map.doors.map((d) => d.arrival), ...model.map.safePoints] : [];
  const touching = (lo, hi, before, after) => obstacles.flatMap((o) => [o[lo] - before, o[hi] + after]);
  const xs = linesOf(model.width, STEP, body && [...spots.map((p) => p.x), ...touching('x0', 'x1', wide || foot.right, wide || foot.left), wide || foot.left, model.width - (wide || foot.right)]);
  const ys = linesOf(model.height, STEP, body && [...spots.map((p) => p.y), ...touching('y0', 'y1', wide || foot.down, wide || foot.up), wide || foot.up, model.height - (wide || foot.down)]);
  const nx = xs.length;
  const ny = ys.length;
  const bit = new Map(world.abilities.map((a, i) => [a, 1 << i]));
  const ALWAYS = 1 << 30;
  const bitsOf = (abilities) => [...abilities].reduce((n, a) => n | (bit.get(a) ?? 0), 0);

  /* O que cada ponto da malha pede: bits de habilidade, ou ALWAYS quando nunca dá. */
  const asks = new Int32Array(nx * ny);
  const inMap = (p) => p.x >= (wide || foot.left) && p.y >= (wide || foot.up) && p.x <= model.width - (wide || foot.right) && p.y <= model.height - (wide || foot.down);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!inMap({x: xs[i], y: ys[j]})) asks[j * nx + i] = ALWAYS;
  /* O que pede o trecho entre um ponto e o seguinte, para a direita e para baixo. Só o círculo precisa: dois pontos livres podem ter
     uma quina no meio. Na base retangular, dois pontos livres vizinhos nunca têm nada entre eles. */
  const right = radius ? new Int32Array(nx * ny) : null;
  const down = radius ? new Int32Array(nx * ny) : null;
  for (const o of obstacles) {
    const mark = o.needs === null ? ALWAYS : bit.get(o.needs) ?? ALWAYS;
    if (radius) {
      const [i0, i1] = [firstFrom(xs, o.x0 - wide), firstFrom(xs, o.x1 + wide)];
      const [j0, j1] = [firstFrom(ys, o.y0 - wide), firstFrom(ys, o.y1 + wide)];
      const hits = o.points ? (x, y, u, v) => pieceGap({x, y}, {x: u, y: v}, o.points) < wide - EDGE : (x, y, u, v) => axisGap(x, y, u, v, o) < wide - EDGE;
      for (let j = Math.max(0, j0 - 1); j <= Math.min(ny - 1, j1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(nx - 1, i1); i++) {
        const n = j * nx + i;
        if (hits(xs[i], ys[j], xs[i], ys[j])) asks[n] |= mark;
        if (i + 1 < nx && hits(xs[i], ys[j], xs[i + 1], ys[j])) right[n] |= mark;
        if (j + 1 < ny && hits(xs[i], ys[j], xs[i], ys[j + 1])) down[n] |= mark;
      }
      continue;
    }
    for (let j = firstFrom(ys, o.y0 - foot.down); j < ny && ys[j] < o.y1 + foot.up; j++) {
      if (ys[j] <= o.y0 - foot.down) continue;
      for (let i = firstFrom(xs, o.x0 - foot.right); i < nx && xs[i] < o.x1 + foot.left; i++) if (xs[i] > o.x0 - foot.right) asks[j * nx + i] |= mark;
    }
  }
  const at = (n) => ({x: xs[n % nx], y: ys[Math.floor(n / nx)]});
  const open = (n, bits) => (asks[n] & ~bits) === 0;

  /* O que pede ir do ponto n ao vizinho m. */
  const between = (n, m) => asks[m] | (radius ? (m === n + 1 ? right[n] : m === n - 1 ? right[m] : m > n ? down[n] : down[m]) : 0);
  const passes = (o, bits) => o.needs !== null && ((bit.get(o.needs) ?? ALWAYS) & ~bits) === 0;
  const bodyHits = radius ? (a, b, o) => circleHits(a, b, radius, o) : (a, b, o) => sweepHits(a, b, foot, o);
  /* O corpo anda reto de a até b sem entrar em nada? */
  const slides = (a, b, bits) => inMap(a) && inMap(b) && !near(a, b, pad).some((o) => !passes(o, bits) && bodyHits(a, b, o));

  function around(p, far) {
    const list = [];
    const i0 = firstFrom(xs, p.x - far);
    for (let j = firstFrom(ys, p.y - far); j < ny && ys[j] <= p.y + far; j++) for (let i = i0; i < nx && xs[i] <= p.x + far; i++) list.push(j * nx + i);
    return list;
  }

  /* Junta a `seen` tudo que se alcança a partir de um ponto qualquer. */
  function flood(seen, from, bits) {
    const stack = around(from, STEP).filter((n) => !seen[n] && open(n, bits) && slides(from, at(n), bits));
    stack.forEach((n) => { seen[n] = 1; });
    let grew = stack.length > 0;
    while (stack.length) {
      const n = stack.pop();
      const i = n % nx;
      for (const m of [i > 0 ? n - 1 : -1, i < nx - 1 ? n + 1 : -1, n - nx, n + nx]) {
        if (m < 0 || m >= seen.length || seen[m] || (between(n, m) & ~bits) !== 0) continue;
        seen[m] = 1;
        stack.push(m);
      }
      grew = true;
    }
    return grew;
  }

  /* O trecho de p (já inundado sem habilidade) é o maior chão do mapa, ou uma margem que só a água separa dele? */
  function nearMain(seen, p) {
    const left = new Uint8Array(seen.length);
    let main = null;
    let most = 0;
    for (let n = 0; n < seen.length; n++) {
      if (left[n] || !open(n, 0)) continue;
      const part = new Uint8Array(seen.length);
      flood(part, at(n), 0);
      let count = 0;
      part.forEach((v, m) => { if (v) { left[m] = 1; count++; } });
      if (count > most) { most = count; main = n; }
      /* Um ponto solto, sem vizinho livre, não pode prender o laço. */
      left[n] = 1;
    }
    if (main === null || seen[main]) return main !== null;
    /* Ilha: tudo que cerca o trecho é material que pede habilidade. */
    let shore = true;
    for (let n = 0; n < seen.length && shore; n++) if (seen[n]) for (const m of [n - 1, n + 1, n - nx, n + nx]) if (m >= 0 && m < seen.length && !seen[m] && (between(n, m) & ALWAYS)) shore = false;
    if (shore) return false;
    const swum = new Uint8Array(seen.length);
    flood(swum, p, bitsOf(world.abilities));
    return swum[main] === 1;
  }

  /* Dá para pôr o pé no gatilho? */
  function touchesDoor(seen, door, bits) {
    const box = toBox(door.trigger);
    const mid = {x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2};
    return around(mid, Math.max(door.trigger.w, door.trigger.h) / 2 + STEP).some((n) => {
      if (!seen[n]) return false;
      const p = at(n);
      const q = {x: Math.min(box.x1, Math.max(box.x0, p.x)), y: Math.min(box.y1, Math.max(box.y0, p.y))};
      return distance(p, q) <= STEP * 2 && slides(p, q, bits);
    });
  }

  /* O círculo empurrado numa direção só: reto até encostar, e numa quina ou encosta ele escorrega, como na FIELD-D. A base retangular para.
     O gatilho é olhado a cada 1 px empurrado, que é quando a FIELD-B olha: raspar o canto dele entre dois olhares não abre a porta. */
  function rolls(from, ex, ey, arrived, bits) {
    const free = (a, b, but) => inMap(b) && !near(a, b, pad).some((o) => o !== but && !passes(o, bits) && bodyHits(a, b, o));
    if (!slides(from, from, bits)) return false;
    let p = from;
    for (let px = 0; px < PUSH; px++) {
      if (arrived(p)) return true;
      const before = p;
      /* Escorregar é uma curva: trechos curtos, sempre devolvidos à distância certa de quem barrou. */
      for (let k = 0; k < 8; k++) p = nudge(p, ex / 8, ey / 8);
      if (distance(before, p) < 1e-4) return false;
    }
    return arrived(p);

    function nudge(a, dx, dy) {
      const part = (t) => ({x: a.x + dx * t, y: a.y + dy * t});
      if (free(a, part(1))) return part(1);
      let [lo, hi] = [0, 1];
      for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (free(a, part(mid))) lo = mid; else hi = mid; }
      const c = part(lo);
      const wall = near(c, part(hi), pad).find((o) => !passes(o, bits) && bodyHits(c, part(hi), o));
      if (!wall) return c;
      const n = nearestPoint(c, wall);
      const away = {x: (c.x - n.x) / distance(c, n), y: (c.y - n.y) / distance(c, n)};
      const into = dx * away.x + dy * away.y;
      const s = {x: c.x + (dx - into * away.x) * (1 - lo), y: c.y + (dy - into * away.y) * (1 - lo)};
      const m = nearestPoint(s, wall);
      const off = Math.max(1, (wide + EDGE) / distance(s, m));
      const next = {x: m.x + (s.x - m.x) * off, y: m.y + (s.y - m.y) * off};
      return free(c, next, wall) ? next : c;
    }
  }

  /* Andando reto da chegada na direção da porta, o pé entra no gatilho antes de bater em algo? */
  function pushes(door, bits) {
    const [ex, ey] = ALONG[door.enter];
    const box = toBox(door.trigger);
    const from = door.arrival;
    /* Quem escorregou para o lado precisa entrar no gatilho de verdade: um fio de arredondamento não conta. */
    const inset = (p) => ((ex ? Math.abs(p.y - from.y) : Math.abs(p.x - from.x)) > 1e-6 ? 1 / 16 : 0);
    if (radius) return rolls(from, ex, ey, (p) => { const k = inset(p); return inBox({x0: box.x0 + (ey && k), x1: box.x1 - (ey && k), y0: box.y0 + (ex && k), y1: box.y1 - (ex && k)}, p); }, bits);
    /* Quanto falta, nessa direção, para o ponto do pé tocar o gatilho. */
    const d = ex > 0 ? box.x0 - from.x : ex < 0 ? from.x - box.x1 : ey > 0 ? box.y0 - from.y : from.y - box.y1;
    const p = {x: from.x + ex * Math.max(0, d), y: from.y + ey * Math.max(0, d)};
    return d <= PUSH && inBox(box, p) && slides(from, p, bits);
  }

  /* Soleira de porta que pede algo: fechada, ela barra a interação. Etapa de missão conta sempre como fechada. */
  const thresholds = model.map.doors.filter((d) => d.requiresAbility || d.requiresSteps).map((d) => {
    const b = toBox(d.trigger);
    return {needs: d.requiresSteps ? null : d.requiresAbility, ...{N: {...b, y1: b.y0}, S: {...b, y0: b.y1}, E: {...b, x0: b.x1}, W: {...b, x1: b.x0}}[d.enter]};
  });
  const half = lineHalf(foot);
  const physical = (e) => !e.interactions.includes('dialogue');

  /* De um pé em p, o alvo se alcança? 'yes', 'no' ou 'across' (a linha está livre, mas há água funda no meio). */
  function touch(p, e, bits) {
    if (distance(p, e) > reach || model.levelAt(p) !== e.level) return 'no';
    const close = model.near(p, e, CELL);
    for (const o of close) {
      if (o.type === 'water') continue;
      if (o.type === 'body' && (passes(o, bits) || (o.id === e.id && inBox(o, e)))) continue;
      if (lineHits(p, e, half, o)) return 'no';
    }
    if (thresholds.some((t) => !passes(t, bits) && lineHits(p, e, half, t))) return 'no';
    if (physical(e) && close.some((o) => o.type === 'water' && !passes(o, bits) && bodyHits(p, e, o))) return 'across';
    return 'yes';
  }
  const touches = (seen, e, bits) => around(e, reach).some((n) => seen[n] && touch(at(n), e, bits) === 'yes');
  /* Existe algum lugar já alcançado em que só a água funda separa o pé do alvo? */
  const acrossAt = (seen, e, bits) => around(e, reach).find((n) => seen[n] && touch(at(n), e, bits) === 'across');

  return {points: nx * ny, bitsOf, all: bitsOf(world.abilities), blank: () => new Uint8Array(nx * ny), at, flood, nearMain, touchesDoor, pushes, touch, touches, acrossAt,
    fits: (p, bits) => slides(p, p, bits),
    reached: (seen, p, bits) => around(p, STEP).some((n) => seen[n] && slides(p, at(n), bits)),
    /* Células livres que ninguém alcança: nenhum ponto da malha dentro delas foi visitado. */
    unreachedCells(seen, bits) {
      const list = [];
      for (let cy = 0; cy < model.rows; cy++) for (let cx = 0; cx < model.cols; cx++) {
        if (model.solid(cx, cy)) continue;
        const inside = around({x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2}, CELL / 2 - 0.01);
        const free = inside.filter((n) => open(n, bits));
        if (free.length && !free.some((n) => seen[n])) list.push({cx, cy});
      }
      return list;
    }};
}
