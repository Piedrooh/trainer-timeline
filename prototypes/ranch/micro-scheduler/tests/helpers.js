/* Habitat sintético, sorteio próprio e um andante simples para os testes. Nada daqui vem do rancho publicado. */
import {createMicroScheduler} from '../index.js';

export const SCOPE = 'conta-teste';

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function scene(options = {}, {scope = SCOPE, sceneSerial = 1, width = 1536, height = 560} = {}) {
  const sched = createMicroScheduler(options);
  sched.enter({scope, sceneSerial, width, height});
  return sched;
}

/* De quem uma chamada fala. */
export const ref = (actorId, at) => ({scope: SCOPE, sceneSerial: 1, ...at, actorId});

export function actor(actorId, x, y, more = {}) {
  return {scope: SCOPE, sceneSerial: 1, actorId, intentVersion: 0, bodyVersion: 0, movementMode: 'walk',
    position: {x, y}, radius: 9, target: {x: x + 200, y}, speed: 24, ...more};
}

/* População espalhada, sempre igual para a mesma semente. */
export function crowd(n, seed = 7, {width = 1536, height = 560, ...more} = {}) {
  const rnd = random(seed);
  return Array.from({length: n}, (_, i) => actor('m' + i, 20 + rnd() * (width - 40), 30 + rnd() * (height - 40), {
    radius: 5 + rnd() * 14, target: {x: 20 + rnd() * (width - 40), y: 30 + rnd() * (height - 40)}, ...more
  }));
}

export function frameInput(more = {}) {
  return {scope: SCOPE, sceneSerial: 1, dt: 1 / 60, view: {x: 0, y: 0, w: 320, h: 400}, ...more};
}

/* Atende a fila inteira do quadro. step(grant) devolve o resultado do passo; sem ele, ninguém sai do lugar. */
export function drain(sched, input, step) {
  const head = sched.beginFrame(input);
  const grants = [];
  for (let g = sched.next(); g; g = sched.next()) {
    grants.push(g);
    sched.commit(g, step ? step(g) : {x: g.position.x, y: g.position.y});
  }
  return {head, grants, tail: sched.endFrame()};
}

/* Anda reto até o destino, um micropasso por vez. */
export function walk(speed = 24) {
  return (g) => {
    let {x, y} = g.position;
    for (let i = 0; i < g.steps; i++) {
      const dx = g.target.x - x;
      const dy = g.target.y - y;
      const d = Math.hypot(dx, dy);
      const a = speed * g.stepDt;
      if (d <= a) return {x: g.target.x, y: g.target.y, status: 'arrived'};
      x += dx / d * a;
      y += dy / d * a;
    }
    return {x, y};
  };
}

export function deepFreeze(v) {
  if (v !== null && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(deepFreeze);
  }
  return v;
}
