/* O círculo com a mesma interface das quatro perguntas que a FIELD-B faz à colisão dela:
   andar, estar em cima de algo, caminho livre entre dois pontos e andar até um alvo.
   `space` é o objeto da FIELD-B: {map, pass, open?, blockers}. Aqui ele só é lido. */
import {need} from './common.js';

/* Mesmo trecho de 1 px da FIELD-B: porta, célula e terreno são conferidos a cada um. */
const SUBSTEP = 1;
/* Chegar a menos disto do alvo é chegar. Igual à FIELD-B. */
const NEAR = 1e-6;
/* Voltas de deslize numa chamada. Só protege contra laço sem fim. */
const MAX_LEGS = 64;
/* Arredondamento aceito nessa folga. É o mesmo que a FIELD-D usa para dizer "encostado". */
const EASE = 1 / 1048576;

const close = (a, b) => Math.abs(b.x - a.x) < NEAR && Math.abs(b.y - a.y) < NEAR;

/* Próximo trecho de a até b como a FIELD-B anda: diagonal até alinhar, depois reto. */
function leg(a, b, most) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ax = Math.abs(dx) < NEAR ? 0 : Math.abs(dx);
  const ay = Math.abs(dy) < NEAR ? 0 : Math.abs(dy);
  if (ax && ay) {
    const s = Math.min(ax, ay, most * Math.SQRT1_2);
    return {x: Math.sign(dx) * s, y: Math.sign(dy) * s};
  }
  return {x: Math.sign(dx) * Math.min(ax, most), y: Math.sign(dy) * Math.min(ay, most)};
}

/* Os pontos em que o caminho de a até b vira, terminando em b. É o que hullFree varre e o que a recuperação anda:
   uma lista só, para ninguém conferir um percurso e andar outro. */
export function corners(a, b) {
  const list = [];
  let p = a;
  while (!close(p, b)) {
    const d = leg(p, b, Infinity);
    p = {x: p.x + d.x, y: p.y + d.y};
    list.push(p);
  }
  return list;
}

export function createCollider(geometry, worlds, radius) {
  const bodies = new WeakMap();

  /* A FIELD-B cria um `space` por passo e pergunta muitas vezes com ele: o corpo é montado uma vez só. */
  function bodyOf(space) {
    let body = bodies.get(space);
    if (!body) {
      const {maskOf, idsOf} = worlds.of(space.map);
      const open = [...(space.open ?? [])].flatMap((b) => idsOf.get(b) ?? []);
      body = {radius, mask: maskOf(space.pass), skip: open.length ? new Set(open) : null,
        extra: space.blockers.length ? space.blockers.map((b) => worlds.shapeOf(space.map, b)) : null};
      bodies.set(space, body);
    }
    return body;
  }
  const worldOf = (space) => worlds.of(space.map).world;

  const fitsAt = (space, x, y) => geometry.clearanceAt(worldOf(space), bodyOf(space), {x, y}, radius).fits;

  /* Cabe com a folga que a FIELD-D deixa no contato. Quem está justo, entre o raio e essa folga, cabe parado, mas uma
     varredura que recomeça dali perto cobra a folga. Onde um percurso planejado vira ou para, ela precisa estar inteira.
     A conta é pela distância: um corpo inflado passaria do raio máximo que a FIELD-D aceita. */
  const roomy = (space, x, y) => geometry.clearanceAt(worldOf(space), bodyOf(space), {x, y}, radius + 1).distance >= radius + geometry.SKIN - EASE;

  function moveBody(space, from, dx, dy, onSubstep) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / SUBSTEP));
    const world = worldOf(space);
    const body = bodyOf(space);
    let p = {x: from.x, y: from.y};
    for (let i = 0; i < n; i++) {
      const r = geometry.moveCircle(world, body, p, {x: dx / n, y: dy / n});
      if (r.status !== 'invalid') p = {x: r.x, y: r.y};
      if (onSubstep && onSubstep(p)) break;
    }
    return p;
  }

  /* Varre o caminho que stepToward faria: diagonal e depois reto. */
  function hullFree(space, ax, ay, bx, by) {
    if (!fitsAt(space, ax, ay)) return false;
    const world = worldOf(space);
    const body = bodyOf(space);
    let p = {x: ax, y: ay};
    return corners(p, {x: bx, y: by}).every((q) => {
      const free = geometry.sweepCircle(world, body, p, {x: q.x - p.x, y: q.y - p.y}).status === 'free' && roomy(space, q.x, q.y);
      p = q;
      return free;
    });
  }

  function stepToward(space, from, target, budget) {
    const world = worldOf(space);
    const body = bodyOf(space);
    let p = {x: from.x, y: from.y};
    let left = budget;
    for (let i = 0; i < MAX_LEGS && left > NEAR; i++) {
      if (close(p, target)) return {...p, left, arrived: true, blocked: false};
      const r = geometry.moveCircle(world, body, p, leg(p, target, left));
      const went = r.status === 'invalid' ? 0 : Math.hypot(r.moved.x, r.moved.y);
      if (went < NEAR) return {...p, left, arrived: false, blocked: true};
      left = Math.max(0, left - went);
      p = {x: r.x, y: r.y};
    }
    return {...p, left: 0, arrived: close(p, target), blocked: false};
  }

  const collider = {moveBody, hullFree, stepToward, roomy, overlapsSolid: (space, x, y) => !fitsAt(space, x, y)};
  /* A caixa em volta do círculo serve às contas da FIELD-B que só querem saber "perto de quê" (obstáculo em cima de
     alguém, água que o corpo toca). Ela nunca decide parede. */
  const around = {left: radius, right: radius, up: radius, down: radius};
  /* Fora da listagem: é o que deixa a FIELD-B sem o encaixe escrever a recusa dela, sem cair numa volta sem fim. */
  Object.defineProperty(around, 'collider', {value: collider});
  Object.defineProperty(collider, 'footprint', {value: Object.freeze(around)});
  return Object.freeze(collider);
}

export function readRadius(geometry, radius) {
  need(Number.isFinite(radius) && radius > 0 && radius <= geometry.MAX_RADIUS, 'bad-radius', String(radius));
  return radius;
}
