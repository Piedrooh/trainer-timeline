/* Aonde o pé chega. Inunda uma malha fina com a base inteira do pé, separada por habilidade.
   É uma conta própria, de propósito: a FIELD-B anda de outro jeito, e os dois resultados são comparados em tests/compat.test.js. */
import {distance, lineHalf, lineHits, sweepHits} from './geometry.js';
import {ALONG, CELL, inBox, toBox} from './model.js';

/* Distância que a FIELD-B-R2 usa para conferir se da chegada se entra de novo na porta. */
export const PUSH = 64;

export function createReach(model, world) {
  const foot = world.player.footprint;
  const reach = world.interactionReach;
  /* Passo menor que a base: assim nenhum obstáculo, nem a beirada sem espessura, cabe entre dois pontos da malha. */
  const size = Math.min(foot.left + foot.right, foot.up + foot.down);
  const STEP = [4, 2, 1, 0.5, 0.25, 0.125, 0.0625].find((s) => s < size);
  const nx = Math.floor(model.width / STEP) + 1;
  const ny = Math.floor(model.height / STEP) + 1;
  const bit = new Map(world.abilities.map((a, i) => [a, 1 << i]));
  const ALWAYS = 1 << 30;
  const bitsOf = (abilities) => [...abilities].reduce((n, a) => n | (bit.get(a) ?? 0), 0);

  /* O que cada ponto da malha pede: bits de habilidade, ou ALWAYS quando nunca dá. */
  const asks = new Int32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * STEP;
    const y = j * STEP;
    if (x < foot.left || y < foot.up || x > model.width - foot.right || y > model.height - foot.down) asks[j * nx + i] = ALWAYS;
  }
  for (const o of model.obstacles) {
    const mark = o.needs === null ? ALWAYS : bit.get(o.needs) ?? ALWAYS;
    const i0 = Math.max(0, Math.floor((o.x0 - foot.right) / STEP) + 1);
    const i1 = Math.min(nx - 1, Math.ceil((o.x1 + foot.left) / STEP) - 1);
    const j0 = Math.max(0, Math.floor((o.y0 - foot.down) / STEP) + 1);
    const j1 = Math.min(ny - 1, Math.ceil((o.y1 + foot.up) / STEP) - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) asks[j * nx + i] |= mark;
  }
  const at = (n) => ({x: (n % nx) * STEP, y: Math.floor(n / nx) * STEP});
  const open = (n, bits) => (asks[n] & ~bits) === 0;

  const inMap = (p) => p.x >= foot.left && p.y >= foot.up && p.x <= model.width - foot.right && p.y <= model.height - foot.down;
  const passes = (o, bits) => o.needs !== null && ((bit.get(o.needs) ?? ALWAYS) & ~bits) === 0;
  /* A base anda reto de a até b sem entrar em nada? */
  const slides = (a, b, bits) => inMap(a) && inMap(b) && !model.near(a, b, CELL).some((o) => !passes(o, bits) && sweepHits(a, b, foot, o));

  function around(p, radius) {
    const list = [];
    for (let j = Math.max(0, Math.ceil((p.y - radius) / STEP)); j <= Math.min(ny - 1, Math.floor((p.y + radius) / STEP)); j++) {
      for (let i = Math.max(0, Math.ceil((p.x - radius) / STEP)); i <= Math.min(nx - 1, Math.floor((p.x + radius) / STEP)); i++) list.push(j * nx + i);
    }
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
        if (m < 0 || m >= seen.length || seen[m] || !open(m, bits)) continue;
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
    for (let n = 0; n < seen.length && shore; n++) if (seen[n]) for (const m of [n - 1, n + 1, n - nx, n + nx]) if (!seen[m] && (asks[m] & ALWAYS)) shore = false;
    if (shore) return false;
    const wide = new Uint8Array(seen.length);
    flood(wide, p, bitsOf(world.abilities));
    return wide[main] === 1;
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

  /* Andando reto da chegada na direção da porta, o pé entra no gatilho antes de bater em algo? */
  function pushes(door, bits) {
    const [ex, ey] = ALONG[door.enter];
    const box = toBox(door.trigger);
    for (let d = 0; d <= PUSH; d += 0.5) {
      const p = {x: door.arrival.x + ex * d, y: door.arrival.y + ey * d};
      if (!slides(door.arrival, p, bits)) return false;
      if (inBox(box, p)) return true;
    }
    return false;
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
    if (physical(e) && close.some((o) => o.type === 'water' && !passes(o, bits) && sweepHits(p, e, foot, o))) return 'across';
    return 'yes';
  }
  const touches = (seen, e, bits) => around(e, reach).some((n) => seen[n] && touch(at(n), e, bits) === 'yes');
  /* Existe algum lugar já alcançado em que só a água funda separa o pé do alvo? */
  const acrossAt = (seen, e, bits) => around(e, reach).find((n) => seen[n] && touch(at(n), e, bits) === 'across');

  return {bitsOf, all: bitsOf(world.abilities), blank: () => new Uint8Array(nx * ny), at, flood, nearMain, touchesDoor, pushes, touch, touches, acrossAt,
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
