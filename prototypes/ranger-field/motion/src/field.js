/* Sessão de campo: junta mapa, treinador, companheiro, caminho, habilidades e portas.
   Não desenha, não salva, não usa relógio nem sorteio: os mesmos ticks dão sempre o mesmo resultado. */
import {CARDINAL, CELL, DIRECTIONS, FieldError, MAX_STEPS_PER_TICK, STEP, directionOf} from './common.js';
import {compileMap} from './map.js';
import {DEFAULT_FOOTPRINT, hullFree, moveBody, overlapsSolid, readFootprint, stepToward} from './collision.js';
import {findPath} from './path.js';
import {checkWorld, inRect} from './world.js';
import {createFollower, restartFollower, stepFollower} from './companion.js';

/* Valores de ajuste do protótipo. Não foram medidos nos jogos Ranger. */
export const DEFAULT_TERRAIN = Object.freeze({shortGrass: 1, tallGrass: 0.85, shallowWater: 0.7, deepWater: 0.8, stone: 1, stairs: 0.8, ground: 1});
export const DEFAULT_SPEED = 80;

const DEADZONE = 0.25;
const DOOR_COOLDOWN = 15;
const DOOR_PUSH = 64;
const REPLAN_EVERY = 6;
const REPLAN_WAIT = 20;
const REPLAN_TRIES = 6;
const REPLAN_MAX = 40;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isId = (v) => typeof v === 'string' && v.length <= 64 && ID.test(v);

function readSpeed(v, where) {
  if (!Number.isFinite(v) || v <= 0 || v > 4000) throw new FieldError('bad-speed', where);
  return v;
}

function readAbilities(list) {
  return Array.isArray(list) && list.every(isId) ? new Set(list) : null;
}

export function createField({maps: sources, start, player = {}, companion = {}, abilities = [], terrain = {}}) {
  const maps = new Map();
  for (const s of sources) {
    const m = compileMap(s);
    if (maps.has(m.id)) throw new FieldError('duplicate-map', m.id);
    maps.set(m.id, m);
  }
  const f = readFootprint(player.footprint ?? DEFAULT_FOOTPRINT);
  checkWorld(maps, f);
  const factor = {...DEFAULT_TERRAIN, ...terrain};
  for (const [k, v] of Object.entries(factor)) if (!(k in DEFAULT_TERRAIN) || !(v > 0 && v <= 2)) throw new FieldError('bad-terrain', k);

  let held = readAbilities(abilities);
  if (!held) throw new FieldError('bad-abilities');
  let permits = new Set();
  let map = maps.get(start?.mapId);
  if (!map) throw new FieldError('bad-start', 'mapa ' + start?.mapId);
  const hero = {id: player.id ?? 'trainer', x: start.x, y: start.y, direction: start.direction ?? 0, animation: 'idle'};
  const heroSpeed = readSpeed(player.speed ?? DEFAULT_SPEED, 'player') * STEP;
  if (!isId(hero.id)) throw new FieldError('bad-id', 'player');
  if (!DIRECTIONS[hero.direction]) throw new FieldError('bad-start', 'direção');
  /* Quem volta de um save pode estar em cima de água funda; dentro de parede, nunca. */
  const everything = () => new Set(map.required);
  if (!Number.isFinite(hero.x) || !Number.isFinite(hero.y)
    || overlapsSolid({map, pass: everything(), blockers: []}, f, hero.x, hero.y)) throw new FieldError('bad-start', 'posição dentro de obstáculo');

  const blockersByMap = new Map([...maps.keys()].map((id) => [id, new Map()]));
  const events = [];
  let steps = 0;
  let acc = 0;
  let route = null;
  let doorsFrom = 0;
  let refused = null;
  let arrivedBy = null;
  let doorCount = 0;
  let place = null;
  let told = '';

  let pal = null;
  if (companion) {
    const cf = readFootprint(companion.footprint ?? f);
    /* Com a base maior que a do treinador, a trilha dele poderia não caber. */
    if (['left', 'right', 'up', 'down'].some((k) => cf[k] > f[k])) throw new FieldError('bad-footprint', 'companheiro maior que o treinador');
    const gap = companion.gap ?? 20;
    if (!Number.isFinite(gap) || gap < 4 || gap > 96) throw new FieldError('bad-gap');
    pal = createFollower({x: hero.x, y: hero.y, direction: hero.direction, footprint: cf, gap,
      speed: readSpeed(companion.speed ?? player.speed ?? DEFAULT_SPEED, 'companion') * STEP});
    pal.id = companion.id ?? 'companion';
    if (!isId(pal.id) || pal.id === hero.id) throw new FieldError('bad-id', 'companion');
  }

  const emit = (type, data) => events.push({type, step: steps, ...data});
  const blockers = () => [...blockersByMap.get(map.id).values()];
  const heroPass = () => new Set([...held, ...permits]);
  const palPass = () => new Set([...held, ...permits, ...pal.permits]);
  const heroSpace = () => ({map, pass: heroPass(), blockers: blockers()});
  const materialOf = (p) => map.materialAt(p.x, p.y);
  const speedAt = (x, y) => factor[map.materialAt(x, y)];
  /* Muda quando o pé troca de célula ou quando a base termina de sair de uma área com habilidade. */
  const placeOf = (p, g) => (overlapsSolid({map, pass: held, blockers: []}, g, p.x, p.y) ? 'x' : '') + Math.floor(p.x / CELL) + ',' + Math.floor(p.y / CELL);

  /* ---- Saída sempre possível ---- */

  /* Com estas habilidades dá para sair daqui a pé por alguma porta? */
  function canLeave(pass) {
    const space = {map, pass, blockers: []};
    if (overlapsSolid(space, f, hero.x, hero.y)) return false;
    if (!map.doors.length) return true;
    return map.doors.some((d) => (!d.requires || pass.has(d.requires)) && findPath(space, f, hero, d.arrival).complete);
  }

  /* Perder a habilidade nunca prende: o que falta para sair fica liberado até existir saída sem ele. */
  function refreshPermits(before = new Set()) {
    if (canLeave(held)) permits = new Set();
    else if (!permits.size || !canLeave(heroPass())) {
      const missing = map.required.filter((a) => !held.has(a)).sort((a, b) => before.has(b) - before.has(a));
      const options = [...missing.map((a) => [a]), missing];
      /* Sem saída nem com tudo aberto (defeito do mapa), só libera se a base já está dentro de uma dessas áreas. */
      const inside = overlapsSolid({map, pass: held, blockers: []}, f, hero.x, hero.y);
      permits = new Set(options.find((o) => canLeave(new Set([...held, ...o]))) ?? (inside ? missing : []));
    }
    const has = [...permits].sort();
    if (has.join() !== told) emit('return-permit', {abilities: has});
    told = has.join();
  }

  function refreshPalPermits(before) {
    const reach = (pass) => {
      const space = {map, pass, blockers: []};
      return !overlapsSolid(space, pal.footprint, pal.x, pal.y) && findPath(space, pal.footprint, pal, hero).complete;
    };
    const base = heroPass();
    if (reach(base)) pal.permits = new Set();
    else if (before) pal.permits = new Set([...before].filter((a) => !base.has(a)));
  }

  function afterPassChange(before, palBefore) {
    refreshPermits(before);
    if (pal) refreshPalPermits(palBefore);
  }

  /* ---- Caminho por toque ---- */

  const plan = (goal) => findPath(heroSpace(), f, hero, goal, {speedAt});

  function endRoute(reason) {
    if (!route) return;
    emit('path-ended', {reason});
    route = null;
  }

  function moveTo(target) {
    let door = null;
    let goal = target;
    if (target && target.doorId !== undefined) {
      door = map.doors.find((d) => d.id === target.doorId);
      if (!door) return {ok: false, reason: 'unknown-door'};
    } else if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return {ok: false, reason: 'bad-target'};
    else door = map.doors.find((d) => inRect(d, target)) ?? null;
    if (door) goal = door.arrival;
    const found = plan(goal);
    endRoute('replaced');
    if (!found.points.length) return {ok: false, reason: 'unreachable'};
    route = {goal: {x: goal.x, y: goal.y}, door, points: found.points, complete: found.complete, push: 0, tries: 0, replans: 0, replanAt: 0};
    return {ok: true, complete: found.complete, points: found.points.map((p) => ({...p}))};
  }

  /* Refaz a rota a partir de onde o pé está. Nunca muda a posição. */
  function replan() {
    if (steps < route.replanAt) return false;
    const found = plan(route.goal);
    route.replans++;
    if (found.points.length && (found.complete || !route.complete)) {
      Object.assign(route, {points: found.points, tries: 0, replanAt: steps + REPLAN_EVERY});
      emit('path-replanned', {complete: found.complete});
      if (route.replans > REPLAN_MAX) endRoute('blocked');
      return !!route;
    }
    route.tries++;
    route.replanAt = steps + REPLAN_WAIT;
    if (route.tries > REPLAN_TRIES) endRoute('blocked');
    return false;
  }

  /* ---- Portas ---- */

  function doorStep(intent) {
    const inside = map.doors.find((d) => inRect(d, hero));
    if (!inside) {
      refused = null;
      return false;
    }
    const e = CARDINAL[inside.enter];
    if (intent < 0 || DIRECTIONS[intent].x * e.x + DIRECTIONS[intent].y * e.y < 0.5) return false;
    /* Logo depois de chegar nenhuma porta abre. A de chegada só serve de novo depois de soltar ou mudar a direção. */
    if (steps < doorsFrom || arrivedBy?.id === inside.id) return false;
    if (inside.requires && !heroPass().has(inside.requires)) {
      if (refused !== inside.id) emit('door-refused', {doorId: inside.id, requires: inside.requires});
      refused = inside.id;
      return false;
    }
    const from = map.id;
    map = maps.get(inside.to.mapId);
    const out = map.doors.find((d) => d.id === inside.to.doorId);
    Object.assign(hero, {x: out.arrival.x, y: out.arrival.y, animation: 'idle',
      /* Sai de costas para a porta: quem entra por uma porta ao sul olha para o norte. */
      direction: (DIRECTIONS.indexOf(CARDINAL[out.enter]) + 4) % 8});
    endRoute('map-changed');
    doorsFrom = steps + DOOR_COOLDOWN;
    refused = null;
    arrivedBy = {id: out.id, intent};
    if (pal) restartFollower(pal, hero, hero.direction);
    emit('map-changed', {sequence: ++doorCount, from, to: map.id, doorId: inside.id, arrivalDoorId: out.id});
    permits = new Set();
    refreshPermits();
    place = placeOf(hero, f);
    return true;
  }

  /* ---- Um passo fixo ---- */

  function stepHero(intent) {
    const space = heroSpace();
    const before = {x: hero.x, y: hero.y};
    const budget = heroSpeed * speedAt(hero.x, hero.y);
    let changed = false;
    if (intent < 0 && route) {
      if (!route.points.length && route.door) {
        intent = DIRECTIONS.indexOf(CARDINAL[route.door.enter]);
        route.push += budget;
        if (route.push > DOOR_PUSH) {
          endRoute('blocked');
          intent = -1;
        }
      } else {
        const next = route.points[0];
        const open = hullFree(space, f, hero.x, hero.y, next.x, next.y) || replan();
        if (open && route) {
          let left = budget;
          while (left > 1e-6 && route.points.length) {
            const r = stepToward(space, f, hero, route.points[0], left);
            hero.x = r.x;
            hero.y = r.y;
            left = r.left;
            if (!r.arrived) break;
            route.points.shift();
          }
          const d = directionOf(hero.x - before.x, hero.y - before.y);
          if (d >= 0) hero.direction = d;
          if (!route.points.length && !route.door) endRoute(route.complete ? 'arrived' : 'partial');
          else if (!route.points.length && !route.complete) endRoute('partial');
        }
      }
    }
    if (intent >= 0) {
      hero.direction = intent;
      const d = DIRECTIONS[intent];
      const p = moveBody(space, f, hero, d.x * budget, d.y * budget, (q) => {
        hero.x = q.x;
        hero.y = q.y;
        changed = doorStep(intent);
        return changed;
      });
      if (!changed) Object.assign(hero, p);
    } else doorStep(-1);
    if (changed) return true;
    const walked = Math.hypot(hero.x - before.x, hero.y - before.y);
    if (materialOf(hero) === 'deepWater') hero.animation = 'swim';
    else if (walked > budget * 0.1) hero.animation = 'walk';
    else hero.animation = intent >= 0 ? 'push' : 'idle';
    return false;
  }

  function step(intent) {
    steps++;
    if (arrivedBy && intent !== arrivedBy.intent) arrivedBy = null;
    const old = {level: map.ground(hero.x, hero.y).level, material: materialOf(hero)};
    if (stepHero(intent)) return true;
    const now = {level: map.ground(hero.x, hero.y).level, material: materialOf(hero)};
    if (now.level !== old.level) emit('level-changed', {from: old.level, to: now.level, stairId: map.ground(hero.x, hero.y).stairId});
    if (now.material !== old.material) emit('material-changed', {from: old.material, to: now.material});
    const here = permits.size ? placeOf(hero, f) : null;
    if (permits.size && here !== place) {
      const palBefore = pal && palPass();
      refreshPermits();
      if (pal) refreshPalPermits(palBefore);
    }
    place = here;
    if (pal) {
      const palPlace = pal.permits.size && placeOf(pal, pal.footprint);
      const space = {map, pass: palPass(), blockers: blockers()};
      stepFollower(pal, hero, {space, now: steps, speedFactor: speedAt,
        findPath: (a, b) => findPath(space, pal.footprint, a, b, {speedAt})});
      if (pal.permits.size && placeOf(pal, pal.footprint) !== palPlace) refreshPalPermits(null);
    }
    return false;
  }

  function tick(dt, input) {
    let count = 0;
    let droppedTime = 0;
    const valid = Number.isFinite(dt) && dt >= 0;
    if (valid) {
      acc += dt;
      count = Math.floor(acc / STEP + 1e-6);
      acc = Math.max(0, acc - count * STEP);
      if (count > MAX_STEPS_PER_TICK) {
        droppedTime = (count - MAX_STEPS_PER_TICK) * STEP;
        count = MAX_STEPS_PER_TICK;
      }
    }
    const intent = directionOf(input?.dx ?? 0, input?.dy ?? 0, DEADZONE);
    /* Teclado e direcional têm prioridade sobre o caminho do toque. */
    if (intent >= 0) endRoute('cancelled');
    let done = 0;
    while (done < count) {
      done++;
      if (step(intent)) {
        /* Trocou de mapa: o resto deste tick não empurra ninguém para dentro do mapa novo. */
        droppedTime += (count - done) * STEP + acc;
        acc = 0;
        break;
      }
    }
    return {steps: done, droppedTime, ignored: !valid, events: events.splice(0)};
  }

  /* ---- Chamadas do host ---- */

  /* Só o host chama, depois de confirmar na conta. O núcleo não tem como provar que a habilidade é legítima. */
  function setAbilities(list) {
    const next = readAbilities(list);
    if (!next) return {ok: false, reason: 'bad-abilities'};
    const before = heroPass();
    const palBefore = pal && palPass();
    held = next;
    afterPassChange(before, palBefore);
    return {ok: true, returnPermit: [...permits].sort()};
  }

  /* Obstáculo móvel (NPC, pedra). Não empurra ninguém nem fecha porta: nesses casos é recusado. */
  function setBlocker(id, rect, mapId = map.id) {
    const list = blockersByMap.get(mapId);
    if (!list || !isId(id)) return {ok: false, reason: 'bad-blocker'};
    if (rect === null) return {ok: list.delete(id)};
    if (!rect || ![rect.x, rect.y, rect.w, rect.h].every(Number.isFinite) || rect.w <= 0 || rect.h <= 0) return {ok: false, reason: 'bad-blocker'};
    const b = {x0: rect.x, y0: rect.y, x1: rect.x + rect.w, y1: rect.y + rect.h, requires: null};
    const hits = (g, ax, ay, bx, by) => Math.max(ax, bx) + g.right > b.x0 && Math.min(ax, bx) - g.left < b.x1
      && Math.max(ay, by) + g.down > b.y0 && Math.min(ay, by) - g.up < b.y1;
    if (mapId === map.id && (hits(f, hero.x, hero.y, hero.x, hero.y) || (pal && hits(pal.footprint, pal.x, pal.y, pal.x, pal.y)))) return {ok: false, reason: 'covers-actor'};
    for (const d of maps.get(mapId).doors) {
      const e = CARDINAL[d.enter];
      const lane = moveBody({map: maps.get(mapId), pass: new Set(), blockers: []}, f, d.arrival, e.x * DOOR_PUSH, e.y * DOOR_PUSH, (p) => inRect(d, p));
      if (hits(f, d.arrival.x, d.arrival.y, lane.x, lane.y)) return {ok: false, reason: 'covers-door'};
    }
    list.set(id, b);
    return {ok: true};
  }

  /* Junta o companheiro ao treinador. Só por pedido do host; o núcleo nunca faz isso sozinho. */
  function regroupCompanion() {
    if (!pal) return {ok: false, reason: 'no-companion'};
    restartFollower(pal, hero, hero.direction);
    emit('companion-regrouped', {});
    return {ok: true};
  }

  const view = (a, extra) => {
    const g = map.ground(a.x, a.y);
    return {id: a.id, x: a.x, y: a.y, level: g.level, zOffset: g.z, direction: a.direction, animation: a.animation, material: materialOf(a), ...extra};
  };

  function snapshotView() {
    const actors = [];
    if (pal) {
      pal.animation = materialOf(pal) === 'deepWater' ? 'swim' : pal.moving ? 'walk' : 'idle';
      actors.push(view(pal, {together: pal.together, waiting: pal.waiting}));
    }
    return {mapId: map.id, width: map.width, height: map.height, actor: view(hero), actors,
      camera: {x: hero.x, y: hero.y, zoom: 1}, material: materialOf(hero)};
  }

  const status = () => ({steps, abilities: [...held].sort(), returnPermit: [...permits].sort(), companionPermit: pal ? [...pal.permits].sort() : [],
    doorReady: steps >= doorsFrom, route: route ? {complete: route.complete, points: route.points.map((p) => ({...p}))} : null});

  refreshPermits();
  place = placeOf(hero, f);
  return Object.freeze({tick, moveTo, cancelMove: () => endRoute('cancelled'), setAbilities, setBlocker, regroupCompanion, snapshotView, status});
}
