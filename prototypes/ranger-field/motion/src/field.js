/* Sessão de campo: junta mapa, treinador, companheiro, caminho, habilidades e portas.
   Não desenha, não salva, não usa relógio nem sorteio: os mesmos ticks dão sempre o mesmo resultado. */
import {CARDINAL, CELL, DIRECTIONS, FieldError, MAX_STEPS_PER_TICK, STEP, directionOf} from './common.js';
import {compileMap} from './map.js';
import {DEFAULT_FOOTPRINT, hullFree, moveBody, overlapsSolid, readFootprint, stepToward} from './collision.js';
import {cellsAround, centre, findPath} from './path.js';
import {checkWorld, inRect} from './world.js';
import {lineClear, lineHalf} from './interaction.js';
import {createAtlas} from './evacuation.js';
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
/* De quanto em quanto tempo volta a perguntar ao host por um portão fechado que estão empurrando. */
const GATE_RETRY = 30;
/* Maior coordenada aceita de fora. */
const FAR = 1e6;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isId = (v) => typeof v === 'string' && v.length <= 64 && ID.test(v);

function readSpeed(v, where) {
  if (!Number.isFinite(v) || v <= 0 || v > 4000) throw new FieldError('bad-speed', where);
  return v;
}

function readAbilities(list) {
  return Array.isArray(list) && list.every(isId) ? new Set(list) : null;
}

export function createField({maps: sources, start, player = {}, companion = {}, abilities = [], terrain = {}, canPassQuestGate = null}) {
  const maps = new Map();
  for (const s of sources) {
    const m = compileMap(s);
    if (maps.has(m.id)) throw new FieldError('duplicate-map', m.id);
    maps.set(m.id, m);
  }
  const f = readFootprint(player.footprint ?? DEFAULT_FOOTPRINT);
  checkWorld(maps, f);
  const factor = {...DEFAULT_TERRAIN, ...terrain};
  for (const [k, v] of Object.entries(factor)) if (!Object.hasOwn(DEFAULT_TERRAIN, k) || !(v > 0 && v <= 2)) throw new FieldError('bad-terrain', k);

  let held = readAbilities(abilities);
  if (!held) throw new FieldError('bad-abilities');
  let map = maps.get(start?.mapId);
  if (!map) throw new FieldError('bad-start', 'mapa ' + start?.mapId);
  const hero = {id: player.id ?? 'trainer', x: start.x, y: start.y, direction: start.direction === undefined ? 0 : start.direction, animation: 'idle'};
  const heroSpeed = readSpeed(player.speed ?? DEFAULT_SPEED, 'player') * STEP;
  if (!isId(hero.id)) throw new FieldError('bad-id', 'player');
  if (!Number.isInteger(hero.direction) || hero.direction < 0 || hero.direction > 7) throw new FieldError('bad-start', 'direção');
  /* Quem volta de um save pode estar em cima de água funda; dentro de parede, nunca. */
  if (!Number.isFinite(hero.x) || !Number.isFinite(hero.y)
    || overlapsSolid({map, pass: new Set(map.required), blockers: []}, f, hero.x, hero.y)) throw new FieldError('bad-start', 'posição dentro de obstáculo');

  if (canPassQuestGate !== null && typeof canPassQuestGate !== 'function') throw new FieldError('bad-gate-callback');
  if (start.restored !== undefined && typeof start.restored !== 'boolean') throw new FieldError('bad-start', 'restored');
  const returnDoor = start.returnDoorId ?? null;
  if (returnDoor !== null && !map.doors.some((d) => d.id === returnDoor)) throw new FieldError('bad-start', 'returnDoorId');

  const blockersByMap = new Map([...maps.keys()].map((id) => [id, new Map()]));
  const events = [];
  let steps = 0;
  let acc = 0;
  let route = null;
  let doorsFrom = 0;
  let refused = null;
  let busy = false;
  let arrivedBy = null;
  let doorCount = 0;
  let place = null;
  let told = '';

  /* Tudo que o host já confirmou nesta sessão. Só isto pode virar corredor de volta. */
  const everHeld = new Set(held);
  /* Habilidades emprestadas a quem abriu o save já preso. Acabam quando o treinador chega a chão normal;
     o companheiro fica com as dele até alcançar o treinador. */
  let lentAtStart = new Set();
  let palLent = new Set();
  let evac = null;
  /* Chão normal de onde a sessão começou. null = não se sabe, e valem os safePoints ou o maior chão do mapa. */
  let home = null;
  /* Por onde o treinador entrou em cada mapa, do primeiro ao atual. `free` = a volta por ali está garantida. */
  const trail = [{mapId: map.id, doorId: returnDoor, free: returnDoor !== null}];
  /* Último ponto seco em cada região do mapa atual, da mais antiga para a mais recente. */
  const visited = new Map();
  const atlas = createAtlas(maps, f);
  const palAtlas = companion ? createAtlas(maps, readFootprint(companion.footprint ?? f)) : null;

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
  const minus = (a, b) => new Set([...a].filter((v) => !b.has(v)));
  const heroSpace = () => ({map, pass: held, open: evac?.boxes, blockers: evac ? [...blockers(), ...evac.walls] : blockers()});
  const palSpace = () => ({map, pass: held, open: new Set([...(evac?.boxes ?? []), ...(pal.evac?.boxes ?? [])]), blockers: blockers()});
  const materialOf = (p) => map.materialAt(p.x, p.y);
  const speedAt = (x, y) => factor[map.materialAt(x, y)];
  const inGate = (a, g, pass = held) => overlapsSolid({map, pass, blockers: []}, g, a.x, a.y);
  /* Muda quando o pé troca de célula ou quando a base termina de sair de uma área com habilidade. */
  const placeOf = (a, g) => (inGate(a, g) ? 'x' : '') + Math.floor(a.x / CELL) + ',' + Math.floor(a.y / CELL);
  const cellAt = (x, y) => Math.min(map.rows - 1, Math.floor(y / CELL)) * map.cols + Math.min(map.cols - 1, Math.floor(x / CELL));
  const isReturn = (mapId, doorId) => trail.some((t) => t.mapId === mapId && t.doorId === doorId && t.free);

  /* ---- Retorno seguro ---- */

  /* Portão de missão não conta como saída: o host pode fechá-lo a qualquer momento. */
  const doorOpen = (mapId, d) => isReturn(mapId, d.id) || ((!d.requiresAbility || held.has(d.requiresAbility)) && !d.requiresSteps.length);

  function levels(lent) {
    const declared = [...maps.values()].flatMap((m) => m.safePoints.map((p) => ({mapId: m.id, ...p})));
    const mains = home ? [home] : declared.length ? declared : [atlas.largest()].filter(Boolean);
    return atlas.levels({held, lent, mains, doorOpen});
  }

  /* lent = habilidades que podem ser usadas só para montar o corredor.
     state: 'safe' volta andando; 'walk' a volta começa por uma porta aberta daqui; 'lost' não há volta conhecida. */
  function findEvacuation(lent) {
    if (!lent.size) return {state: 'safe', evac: null};
    const now = atlas.regions(map.id, held);
    const wide = atlas.regions(map.id, new Set([...held, ...lent]));
    const here = inGate(hero, f) ? -1 : now.at(hero);
    const level = levels(lent);
    const mine = here < 0 ? Infinity : level(map.id, here);
    if (mine === 0) return {state: 'safe', evac: null};
    const comp = wide.at(hero);
    const near = now.cells.map((_, i) => i).filter((i) => i !== here && wide.label[now.cells[i][0]] === comp);
    const least = Math.min(...near.map((i) => level(map.id, i)));
    let targets = new Set(near.filter((i) => level(map.id, i) === least && least < mine));
    /* Dentro da água, sem chão normal ao alcance: ao menos o chão mais perto. Em chão firme, nada se abre. */
    if (here < 0 && !targets.size) targets = new Set(near);
    const allowed = new Set([...targets, here]);
    const pass = new Set([...held, ...lent]);
    const routes = [atlas.route(map, hero, pass, held, allowed, (i) => targets.has(now.label[i]))];
    /* Também o caminho de volta para a margem de onde veio. */
    const from = [...visited.values()].reverse().find((p) => targets.has(now.at(p)));
    if (from) {
      const end = cellAt(from.x, from.y);
      routes.push(atlas.route(map, hero, pass, held, allowed, (i) => i === end));
    }
    const found = atlas.corridor(map, hero, routes.filter(Boolean), held, lent, allowed);
    return {state: mine === Infinity ? 'lost' : 'walk', evac: found.boxes.size ? {...found, targets, allowed} : null};
  }

  function refreshPal() {
    if (!pal) return;
    const lent = minus(new Set([...everHeld, ...palLent]), held);
    if (!lent.size) {
      pal.evac = null;
      return;
    }
    const reaches = (open) => {
      const space = {map, pass: held, open, blockers: []};
      return !overlapsSolid(space, pal.footprint, pal.x, pal.y) && findPath(space, pal.footprint, pal, hero).complete;
    };
    if (reaches()) {
      pal.evac = null;
      if (!lentAtStart.size) palLent = new Set();
    }
    else if (!pal.evac || !reaches(pal.evac.boxes)) {
      const wide = {map, pass: new Set([...held, ...lent]), blockers: []};
      const end = cellsAround(map, hero).find((i) => hullFree(wide, pal.footprint, centre(map, i).x, centre(map, i).y, hero.x, hero.y));
      const all = new Set(palAtlas.regions(map.id, held).cells.keys());
      const list = palAtlas.route(map, pal, wide.pass, held, all, (i) => i === end);
      pal.evac = list && palAtlas.corridor(map, pal, [list], held, lent, all);
    }
  }

  /* O que o host vê: habilidades cobertas pela volta. Nunca são habilidades do jogador. */
  function returnPermit() {
    const last = trail.at(-1);
    const door = last.free ? map.doors.find((d) => d.id === last.doorId) : null;
    const list = new Set(evac?.abilities);
    if (door?.requiresAbility && !held.has(door.requiresAbility)) list.add(door.requiresAbility);
    return [...list].sort();
  }

  function tellPermit() {
    const list = returnPermit();
    if (list.join() !== told) emit('return-permit', {abilities: list});
    told = list.join();
  }

  const point = () => ({mapId: map.id, x: hero.x, y: hero.y});

  function settle(found) {
    evac = found.evac;
    if (evac || inGate(hero, f)) return;
    if (found.state !== 'walk') lentAtStart = new Set();
    /* Em terra e sem volta conhecida para lugar nenhum: este passa a ser o chão de referência. */
    if (found.state === 'lost') home = point();
  }

  function refreshEvacuation() {
    settle(findEvacuation(minus(new Set([...everHeld, ...lentAtStart]), held)));
    refreshPal();
    tellPermit();
  }

  /* Ao abrir a sessão não há história. Chão firme é chão normal, menos numa ilha ou quando o host diz que restaurou um save preso. */
  function startEvacuation() {
    const wet = inGate(hero, f);
    const region = atlas.regions(map.id, new Set()).at(hero);
    const islet = region >= 0 && atlas.isIslet(map.id, region);
    if (wet || islet || start.restored) {
      lentAtStart = minus(new Set([...maps.values()].flatMap((m) => m.required)), held);
      palLent = lentAtStart;
      settle(findEvacuation(lentAtStart));
    } else home = point();
    tellPermit();
  }

  function remember() {
    if (inGate(hero, f, new Set())) return;
    const region = atlas.regions(map.id, new Set()).at(hero);
    if (region < 0) return;
    visited.delete(region);
    visited.set(region, {x: hero.x, y: hero.y});
  }

  /* ---- Caminho por toque ---- */

  const plan = (goal) => findPath(heroSpace(), f, hero, goal, {speedAt});

  function endRoute(reason) {
    if (!route) return;
    emit('path-ended', {reason});
    route = null;
  }

  function moveTo(target) {
    if (busy) return {ok: false, reason: 'busy'};
    let door = null;
    let goal = target;
    if (target && target.doorId !== undefined) {
      door = map.doors.find((d) => d.id === target.doorId);
      if (!door) return {ok: false, reason: 'unknown-door'};
    } else if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return {ok: false, reason: 'bad-target'};
    else door = map.doors.find((d) => inRect(d, target)) ?? null;
    if (door) goal = door.arrival;
    /* Fora do mapa vale o ponto mais perto na borda. Nela a base não cabe, então a chegada nunca é completa. */
    const near = {x: Math.min(map.width, Math.max(0, goal.x)), y: Math.min(map.height, Math.max(0, goal.y))};
    const found = plan(near);
    /* Destino recusado não mexe na rota que já existia. */
    if (!found.points.length) return {ok: false, reason: 'unreachable'};
    endRoute('replaced');
    route = {goal: near, door, points: found.points, complete: found.complete, push: 0, tries: 0, replans: 0, replanAt: 0};
    return {ok: true, complete: route.complete, points: found.points.map((p) => ({...p}))};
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

  /* Pergunta ao host, na hora, se as etapas da missão liberam o portão. Sem resposta clara, fica fechado. */
  function stepsOpen(mapId, d) {
    if (!d.requiresSteps.length) return true;
    if (!canPassQuestGate || busy) return false;
    busy = true;
    try {
      const answer = canPassQuestGate({mapId, doorId: d.id, requiresSteps: [...d.requiresSteps]});
      /* Promessa nunca abre. Se ela falhar depois, a falha morre aqui em vez de virar erro solto na página. */
      if (typeof answer?.then === 'function') Promise.resolve(answer).catch(() => {});
      return answer === true;
    } catch {
      return false;
    } finally {
      busy = false;
    }
  }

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
    const returning = isReturn(map.id, inside.id);
    if (!returning) {
      if (refused?.id === inside.id && steps < refused.until) return false;
      /* Na volta, uma ilha que só está no caminho não vira destino: a porta dela fica fechada. */
      const detour = evac && !evac.allowed.has(atlas.regions(map.id, held).at(inside.arrival));
      const reason = detour ? 'returning' : inside.requiresAbility && !held.has(inside.requiresAbility) ? 'ability' : stepsOpen(map.id, inside) ? null : 'steps';
      if (reason) {
        if (refused?.id !== inside.id) emit('door-refused', {doorId: inside.id, reason, requiresAbility: inside.requiresAbility, requiresSteps: [...inside.requiresSteps]});
        refused = {id: inside.id, until: steps + GATE_RETRY};
        return false;
      }
    }
    const from = map.id;
    map = maps.get(inside.to.mapId);
    const out = map.doors.find((d) => d.id === inside.to.doorId);
    /* Voltar a um mapa por onde já passou desfaz a trilha até ele. Num mapa novo, a volta fica garantida
       se a entrada tinha requisito (e foi cumprido) ou se a própria saída estava aberta agora. */
    const known = trail.findIndex((t) => t.mapId === map.id);
    if (known >= 0) trail.length = known + 1;
    /* Save restaurado que volta para onde a trilha ainda não conhecia: ela recomeça aqui, sem garantir nada. */
    else if (returning) trail.splice(0, trail.length, {mapId: map.id, doorId: null, free: false});
    else {
      const gated = inside.requiresAbility !== null || inside.requiresSteps.length > 0;
      trail.push({mapId: map.id, doorId: out.id, free: gated || ((!out.requiresAbility || held.has(out.requiresAbility)) && stepsOpen(map.id, out))});
    }
    Object.assign(hero, {x: out.arrival.x, y: out.arrival.y, animation: 'idle',
      /* Sai de costas para a porta: quem entra por uma porta ao sul olha para o norte. */
      direction: (DIRECTIONS.indexOf(CARDINAL[out.enter]) + 4) % 8});
    endRoute('map-changed');
    doorsFrom = steps + DOOR_COOLDOWN;
    refused = null;
    arrivedBy = {id: out.id, intent};
    if (pal) restartFollower(pal, hero, hero.direction);
    emit('map-changed', {sequence: ++doorCount, from, to: map.id, doorId: inside.id, arrivalDoorId: out.id});
    visited.clear();
    remember();
    refreshEvacuation();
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
    const here = placeOf(hero, f);
    if (here !== place) {
      remember();
      if (evac && !inGate(hero, f) && evac.targets.has(atlas.regions(map.id, held).at(hero))) refreshEvacuation();
    }
    place = here;
    if (pal) {
      const palPlace = pal.evac && placeOf(pal, pal.footprint);
      const space = palSpace();
      stepFollower(pal, hero, {space, now: steps, speedFactor: speedAt,
        findPath: (a, b) => findPath(space, pal.footprint, a, b, {speedAt})});
      if (pal.evac && placeOf(pal, pal.footprint) !== palPlace) refreshPal();
    }
    return false;
  }

  function tick(dt, input) {
    /* Tempo inválido: nada acontece, nem a rota muda. Os eventos pendentes saem no próximo tick bom. */
    if (busy || !Number.isFinite(dt) || dt < 0) return {steps: 0, droppedTime: 0, ignored: true, events: []};
    const total = acc + dt;
    let count = Math.floor(total / STEP + 1e-6);
    let droppedTime = 0;
    if (count > MAX_STEPS_PER_TICK) {
      count = MAX_STEPS_PER_TICK;
      droppedTime = total - count * STEP;
      acc = 0;
    } else acc = Math.max(0, total - count * STEP);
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
    return {steps: done, droppedTime, ignored: false, events: events.splice(0)};
  }

  /* ---- Chamadas do host ---- */

  /* Só o host chama, depois de confirmar na conta. O núcleo não tem como provar que a habilidade é legítima. */
  function setAbilities(list) {
    if (busy) return {ok: false, reason: 'busy'};
    const next = readAbilities(list);
    if (!next) return {ok: false, reason: 'bad-abilities'};
    const same = next.size === held.size && [...next].every((a) => held.has(a));
    held = next;
    for (const a of next) everHeld.add(a);
    /* Repetir a mesma lista não refaz o corredor de quem já está voltando. */
    if (!same) refreshEvacuation();
    return {ok: true, returnPermit: returnPermit()};
  }

  /* Obstáculo móvel (NPC, pedra). Não empurra ninguém nem fecha porta: nesses casos é recusado. */
  function setBlocker(id, rect, mapId = map.id) {
    if (busy) return {ok: false, reason: 'busy'};
    const list = blockersByMap.get(mapId);
    if (!list || !isId(id)) return {ok: false, reason: 'bad-blocker'};
    if (rect === null) return {ok: list.delete(id)};
    if (!rect || ![rect.x, rect.y, rect.w, rect.h].every((v) => Number.isFinite(v) && Math.abs(v) <= FAR) || rect.w <= 0 || rect.h <= 0) return {ok: false, reason: 'bad-blocker'};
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

  /* Alguém com pé e nível possíveis neste mapa? O nível vem do mapa: um alvo anotado no nível errado não vale. */
  const standsAt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.y >= 0 && p.x <= map.width && p.y <= map.height
    && Number.isInteger(p.level) && map.ground(p.x, p.y).level === p.level;

  const doorClosed = (d) => !isReturn(map.id, d.id) && ((d.requiresAbility !== null && !held.has(d.requiresAbility)) || !stepsOpen(map.id, d));

  /* Pergunta do host: dá para interagir daqui até ali? `true` só com a linha livre; qualquer dúvida é `false`.
     Durante a volta de emergência nada se alcança, nem alvo sem requisito. Não muda nada no campo. */
  function clearInteractionPath(query) {
    const {mapId, from, to, targetId} = query ?? {};
    if (mapId !== map.id || !standsAt(from) || !standsAt(to) || from.level !== to.level || returnPermit().length) return false;
    /* Água funda não é parede: se o alvo pede habilidade, quem confere é o host. Atalho fechado é obstáculo de verdade. */
    const barred = (box) => box.requires === null || (box.id !== null && !held.has(box.requires));
    return lineClear({map, half: lineHalf(f), bodies: [...blockersByMap.get(map.id)], doorClosed, barred}, from, to, targetId);
  }

  /* Junta o companheiro ao treinador. Só por pedido do host; o núcleo nunca faz isso sozinho. */
  function regroupCompanion() {
    if (busy) return {ok: false, reason: 'busy'};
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

  const status = () => ({steps, abilities: [...held].sort(), returnPermit: returnPermit(),
    returnPath: evac ? evac.cells.map((c) => ({...c})) : [], returnDoorId: trail.at(-1).free ? trail.at(-1).doorId : null,
    companionPermit: [...(pal?.evac?.abilities ?? [])].sort(),
    doorReady: steps >= doorsFrom, route: route ? {complete: route.complete, points: route.points.map((p) => ({...p}))} : null});

  remember();
  startEvacuation();
  place = placeOf(hero, f);
  return Object.freeze({tick, moveTo, cancelMove: () => { if (!busy) endRoute('cancelled'); }, setAbilities, setBlocker, regroupCompanion, clearInteractionPath, snapshotView, status});
}
