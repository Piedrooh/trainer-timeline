/* O navegador: um pedido por ator e por passo, uma resposta com estado explícito. Não escolhe destino, não guarda posição
   de ninguém como verdade e nunca devolve um ponto que o corpo não alcance andando. Quem aplica o passo é o host. */
import {MAX_DT, PLAN, WALK_MODES, hash01, isPoint, need, pointToSegment} from './common.js';
import {createPlanner} from './planner.js';

const CRUMBS = 12;
const CRUMB_GAP = 8;
/* A esta distância do trecho seguinte, o ator já pode seguir por ele. */
const REACHED = 0.75;
/* Espera antes de tentar de novo quando há gente no caminho, em segundos. */
const RETRY = [0.5, 1, 2, 4];
const MAX_YIELDS = 4;
const MAX_DETOURS = 3;
const STALL = 1;

const isId = (v) => (typeof v === 'string' && v.length > 0) || Number.isFinite(v);
const isAmount = (v) => Number.isFinite(v) && v >= 0;
const isVersion = (v) => Number.isInteger(v) && v >= 0;

function readBlockers(list, self) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) return null;
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (!isPoint(b) || !isId(b.id) || !(b.r >= 0 && b.r <= 1024)) return null;
    if (b.id !== self) out.push(b);
  }
  return out;
}

export function createNavigator({maxBytes, spacing = 1.15} = {}) {
  need(maxBytes === undefined || maxBytes > 0, 'bad-max-bytes');
  need(spacing >= 1 && spacing <= 4, 'bad-spacing');
  const planner = createPlanner({maxBytes});
  const actors = new Map();
  let scene = null;
  const counts = {queries: 0, replans: 0};

  function setScene({scope, sceneSerial, mapId, oracle}) {
    need(isId(scope) && isId(sceneSerial) && isId(mapId), 'bad-scene');
    need(oracle && typeof oracle.canStepSegment === 'function' && typeof oracle.canStand === 'function' && Number.isFinite(oracle.revision), 'bad-oracle');
    /* Trocar de conta, de cena ou de mapa encerra todo pedido anterior. As grades do mapa continuam guardadas. */
    actors.clear();
    scene = {scope, sceneSerial, map: planner.openMap(mapId, oracle)};
  }

  const answer = (q, status, reason, more) => ({
    status, reason, handled: true, replanReason: null, nextWaypoint: null, path: [], step: null, blockedBy: [], lastSafe: null, retryIn: 0,
    token: {scope: q?.scope, sceneSerial: q?.sceneSerial, actorId: q?.actorId, intentVersion: q?.intentVersion, bodyVersion: q?.bodyVersion},
    ...more
  });

  /* Trecho livre de gente? Cada um cobra a distância de conforto, ou a de agora se ele já está mais perto que isso: pode sair, não entrar mais. */
  function crowdTest(people, body, x, y) {
    const list = [];
    for (const b of people) {
      const gap = Math.min((body.r + b.r) * spacing, Math.hypot(b.x - x, b.y - y) - 0.5);
      if (gap > 0) list.push({b, gap});
    }
    return list;
  }
  const hitOn = (list, a, c) => list.find(({b, gap}) => pointToSegment(b.x, b.y, a.x, a.y, c.x, c.y) < gap);

  /* Primeira pessoa encostada no caminho até `look` px à frente, com a distância até ela. */
  function ahead(list, from, path, i, look) {
    let a = from;
    let gone = 0;
    for (let k = i; k < path.length && gone < look; k++) {
      const c = path[k];
      const size = Math.hypot(c.x - a.x, c.y - a.y);
      const t = size > look - gone ? (look - gone) / size : 1;
      const cut = {x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t};
      const hit = hitOn(list, a, cut);
      if (hit) return {...hit, far: gone};
      gone += size;
      a = c;
    }
    return null;
  }

  /* Volta pelo próprio rastro: o ponto mais recente, alcançável em linha reta, de onde há entrada para a grade. */
  function crumbBack(rec, body, pos, grids) {
    let from = pos;
    const way = [];
    for (let i = rec.crumbs.length - 1; i >= 0; i--) {
      const c = rec.crumbs[i];
      if (!scene.map.oracle.canStepSegment(body, from.x, from.y, c.x, c.y)) return null;
      way.push(c);
      from = c;
      if (grids.some((g) => g.attach(c.x, c.y, body, 1).length)) return way;
    }
    return null;
  }

  function makePlan(q, rec, pos, why) {
    counts.replans++;
    const {map} = scene;
    const {oracle} = map;
    const options = {approach: q.approach ?? 0, budget: q.budget ?? Infinity, again: rec.state === 'wait'};
    rec.replan = why;
    rec.i = 0;
    rec.path = [];
    rec.exact = true;
    rec.stuck = null;
    rec.stall = 0;
    const got = planner.plan(map, rec.body, pos, rec.target, options);
    if (got.kind === 'path') { rec.path = got.path; rec.exact = got.exact; rec.state = 'path'; return; }
    if (got.kind === 'none') { rec.state = 'unreachable'; rec.why = got.reason; return; }
    if (got.kind === 'wait') { rec.state = 'wait'; return; }
    const back = crumbBack(rec, rec.body, pos, oracle.planBodies(rec.body).map((b) => planner.gridOf(map, b)));
    if (back) { rec.path = back; rec.state = 'back'; rec.replan = 'recovery'; rec.crumbs.length = 0; return; }
    rec.state = 'lost';
  }

  function block(rec, reason, by) {
    const wait = RETRY[Math.min(rec.tries, RETRY.length - 1)];
    rec.tries++;
    rec.hold = wait;
    rec.stuck = {reason, by};
  }

  function navigate(q) {
    counts.queries++;
    if (q === null || typeof q !== 'object' || !isId(q.actorId) || !isId(q.scope) || !isId(q.sceneSerial)
      || !isVersion(q.intentVersion) || !isVersion(q.bodyVersion) || !isPoint(q.position) || !isPoint(q.target)
      || !isAmount(q.dt) || !(q.speed === undefined || isAmount(q.speed))
      || !(q.approach === undefined || (isAmount(q.approach) && q.approach <= 512)) || !(q.budget === undefined || (typeof q.budget === 'number' && q.budget > 0))
      || !(q.arriveRadius === undefined || isAmount(q.arriveRadius))) return answer(q, 'blocked', 'bad-input');
    if (!WALK_MODES.includes(q.movementMode)) return answer(q, 'blocked', 'mode-excluded', {handled: false});
    if (scene === null || q.scope !== scene.scope || q.sceneSerial !== scene.sceneSerial) return answer(q, 'stale', 'scene');
    const {map} = scene;
    const {oracle} = map;
    const people = readBlockers(q.blockers, q.actorId);
    if (people === null) return answer(q, 'blocked', 'bad-input');

    let rec = actors.get(q.actorId);
    if (rec && q.intentVersion < rec.intent) return answer(q, 'stale', 'intent');
    if (rec && q.bodyVersion < rec.version) return answer(q, 'stale', 'body');
    const b = q.body;
    let why = null;
    if (!rec || rec.version !== q.bodyVersion || rec.mode !== q.movementMode || rec.raw.r !== b?.r || rec.raw.h !== b?.h || rec.raw.footprint !== b?.footprint) {
      const body = b !== null && typeof b === 'object' ? oracle.readBody({r: b.r, h: b.h, footprint: b.footprint, mode: q.movementMode}) : null;
      if (body === null) return answer(q, 'blocked', 'bad-body');
      if (!rec) {
        rec = {crumbs: [], path: [], i: 0, revision: map.oracle.revision, tries: 0, hold: 0, yields: 0, pause: 0, turns: 0, stall: 0, walked: 0, last: null, stuck: null, state: 'new', replan: null, why: null, exact: true};
        actors.set(q.actorId, rec);
        why = 'start';
      } else why = 'body';
      Object.assign(rec, {body, raw: {r: b.r, h: b.h, footprint: b.footprint}, version: q.bodyVersion, mode: q.movementMode});
    }
    const dt = Math.min(MAX_DT, q.dt);
    const pos = {x: q.position.x, y: q.position.y};
    if (planner.refresh(map)) { /* as grades já sabem da mudança; cada ator confere o próprio caminho abaixo */ }

    if (rec.intent !== q.intentVersion) { why ??= 'intent'; rec.tries = 0; rec.turns = 0; rec.yields = 0; rec.hold = 0; }
    else if (rec.target.x !== q.target.x || rec.target.y !== q.target.y || rec.approach !== (q.approach ?? 0)) why ??= 'target';
    rec.intent = q.intentVersion;
    rec.target = {x: q.target.x, y: q.target.y};
    rec.approach = q.approach ?? 0;
    rec.hold = Math.max(0, rec.hold - dt);
    rec.pause = Math.max(0, rec.pause - dt);

    /* Chegou? Com raio de chegada maior, só vale se não há parede entre os dois. */
    const left = Math.hypot(pos.x - rec.target.x, pos.y - rec.target.y);
    const near = q.arriveRadius ?? 0.5;
    if (left <= near && (left < 1e-9 || oracle.canStepSegment(rec.body, pos.x, pos.y, rec.target.x, rec.target.y))) {
      rec.path = []; rec.i = 0; rec.state = 'arrived'; rec.last = pos;
      return answer(q, 'arrived', null, {exact: true});
    }

    /* Posição em que o corpo não cabe: nada anda. O host leva a um lugar seguro com as regras dele. */
    if (!oracle.canStand(rec.body, pos.x, pos.y)) {
      rec.state = 'new';
      rec.path = [];
      return answer(q, 'blocked', 'unsafe-start', {lastSafe: rec.crumbs.length ? {...rec.crumbs[rec.crumbs.length - 1]} : null});
    }
    const lastCrumb = rec.crumbs[rec.crumbs.length - 1];
    if (!lastCrumb || Math.hypot(lastCrumb.x - pos.x, lastCrumb.y - pos.y) >= CRUMB_GAP) {
      rec.crumbs.push(pos);
      if (rec.crumbs.length > CRUMBS) rec.crumbs.shift();
    }

    if (rec.revision !== oracle.revision) {
      rec.revision = oracle.revision;
      let a = pos;
      const good = rec.state === 'path' && rec.path.length > rec.i && rec.path.slice(rec.i).every((p) => {
        const free = oracle.canStepSegment(rec.body, a.x, a.y, p.x, p.y);
        a = p;
        return free;
      });
      if (!good) why ??= 'map';
    }
    if (why === null && (rec.state === 'wait' || rec.state === 'arrived' || rec.state === 'new')) why = rec.state === 'wait' ? rec.replan : 'moved';

    /* Aplicou o passo sugerido e ele virava a esquina: continua do trecho em que o passo terminou. */
    if (rec.offer && rec.offer.path === rec.path && Math.abs(rec.offer.x - pos.x) + Math.abs(rec.offer.y - pos.y) < 1e-9) rec.i = Math.max(rec.i, rec.offer.i);
    rec.offer = null;

    /* Saiu do lugar sem ser pelo passo sugerido: o caminho só continua valendo se ainda dá para alcançar o próximo ponto. */
    const shift = rec.last ? Math.hypot(pos.x - rec.last.x, pos.y - rec.last.y) : 0;
    if (why === null && shift > 1e-6 && (rec.state === 'path' || rec.state === 'back')) {
      const p = rec.path[rec.i];
      if (!p || !oracle.canStepSegment(rec.body, pos.x, pos.y, p.x, p.y)) why = 'moved';
    } else if (why === null && shift > CRUMB_GAP && (rec.state === 'lost' || rec.state === 'unreachable')) why = 'moved';
    rec.walked += Math.min(shift, 64);
    if (rec.walked > 48) { rec.walked = 0; rec.turns = 0; rec.yields = 0; rec.tries = 0; }
    /* Mandou andar e ninguém andou: uma nova tentativa, depois avisa. */
    if (rec.moving && shift < 1e-3 && dt > 0) rec.stall += dt; else if (shift >= 1e-3) { rec.stall = 0; rec.stalled = false; }
    if (why === null && rec.stall >= STALL && !rec.stalled) { why = 'stalled'; rec.stalled = true; }
    rec.last = pos;
    rec.moving = false;

    let replanned = null;
    const replan = (reason) => { makePlan(q, rec, pos, reason); replanned = rec.replan; };
    if (why !== null) { rec.hold = 0; rec.stuck = null; rec.pause = 0; replan(why); }

    const out = (status, reason, more) => answer(q, status, reason, {replanReason: replanned, ...more});
    for (let round = 0; round < 4; round++) {
      if (rec.state === 'unreachable') return out('unreachable', rec.why);
      if (rec.state === 'wait') return out('blocked', 'planning');
      if (rec.state === 'lost') return out('blocked', 'no-entry', {lastSafe: {...rec.crumbs[rec.crumbs.length - 1]}});

      /* Passa para o próximo ponto assim que dá para ir a ele. */
      while (rec.i < rec.path.length) {
        const p = rec.path[rec.i];
        const d = Math.hypot(p.x - pos.x, p.y - pos.y);
        if (d < 1e-6) { rec.i++; continue; }
        const n = rec.path[rec.i + 1];
        if (n && pointToSegment(pos.x, pos.y, p.x, p.y, n.x, n.y) <= REACHED && oracle.canStepSegment(rec.body, pos.x, pos.y, n.x, n.y, PLAN)) { rec.i++; continue; }
        break;
      }
      if (rec.i >= rec.path.length) {
        if (rec.state === 'path' && !rec.exact) { rec.state = 'path'; return out('arrived', 'nearest', {exact: false}); }
        replan(rec.state === 'back' ? 'recovered' : 'moved');
        if (rec.state === 'path' && rec.path.length === 0) return out('arrived', 'nearest', {exact: false});
        continue;
      }

      const rest = () => rec.path.slice(rec.i).map((p) => ({x: p.x, y: p.y}));
      const crowd = crowdTest(people, rec.body, pos.x, pos.y);
      if (rec.stuck && rec.hold > 0) return out('blocked', rec.stuck.reason, {blockedBy: rec.stuck.by, retryIn: rec.hold, path: rest()});
      rec.stuck = null;
      const reachNow = (q.speed ?? 0) * dt;
      const hit = crowd.length ? ahead(crowd, pos, rec.path, rec.i, Math.max(32, rec.body.r * 2 + reachNow)) : null;
      if (hit && hit.b.moving && rec.yields < MAX_YIELDS) {
        /* Quem anda costuma sair do caminho: só espera quando já está encostando, e cada vez um tempo um pouco diferente. */
        if (rec.pause > 0) return out('blocked', 'yield', {blockedBy: [hit.b.id], retryIn: rec.pause, path: rest()});
        const soon = ahead(crowd, pos, rec.path, rec.i, 8 + reachNow);
        if (soon) {
          rec.yields++;
          rec.pause = 0.35 + 0.4 * hash01(q.actorId + '/' + q.intentVersion + '/' + rec.yields);
          return out('blocked', 'yield', {blockedBy: [soon.b.id], retryIn: rec.pause, path: rest()});
        }
      } else if (hit) {
        const wide = crowd.reduce((m, c) => Math.max(m, c.gap), 0);
        const way = rec.turns >= MAX_DETOURS ? null : planner.detour(map, rec.body, pos, rec.path.slice(rec.i), (a, c) => !hitOn(crowd, a, c), {look: wide * 2 + 32});
        if (way) {
          rec.turns++;
          rec.yields = 0;
          counts.replans++;
          rec.path = way;
          rec.i = 0;
          rec.replan = replanned = 'blocker';
          continue;
        } else {
          rec.turns = 0;
          block(rec, 'crowded', [hit.b.id]);
          return out('blocked', 'crowded', {blockedBy: [hit.b.id], retryIn: rec.hold, path: rest()});
        }
      }

      /* O passo deste dt: anda pelo caminho e confere cada pedaço. Nunca passa do que o corpo alcança varrendo. */
      let step = null;
      if (q.speed !== undefined) {
        let at = pos;
        let go = reachNow;
        let bad = false;
        let leg = rec.i;
        for (let k = rec.i; k < rec.path.length && go > 1e-9; k++) {
          const p = rec.path[k];
          const d = Math.hypot(p.x - at.x, p.y - at.y);
          const t = d > go ? go / d : 1;
          const to = t === 1 ? {x: p.x, y: p.y} : {x: at.x + (p.x - at.x) * t, y: at.y + (p.y - at.y) * t};
          if (!oracle.canStepSegment(rec.body, at.x, at.y, to.x, to.y)) { bad = true; break; }
          if (crowd.length && hitOn(crowd, at, to)) break;
          /* Virando a esquina no mesmo passo, a reta entre o começo e o fim também precisa servir: o host só vê as duas pontas. */
          if (at !== pos && (!oracle.canStepSegment(rec.body, pos.x, pos.y, to.x, to.y) || (crowd.length && hitOn(crowd, pos, to)))) break;
          at = to;
          go -= d * t;
          leg = k;
        }
        if (bad && at === pos) {
          if (round === 0) { replan('step'); continue; }
          rec.state = 'new';
          return out('blocked', 'step', {path: rest()});
        }
        step = {x: at.x, y: at.y};
        rec.moving = at !== pos;
        rec.offer = {x: at.x, y: at.y, i: leg, path: rec.path};
      }
      if (rec.stall >= STALL && rec.stalled) return out('blocked', 'stalled', {path: rest(), nextWaypoint: null});
      const path = rest();
      return out('moving', rec.state === 'back' ? 'recovery' : null, {nextWaypoint: path[0], path, step});
    }
    return out('blocked', 'planning');
  }

  return {
    setScene, navigate,
    forget(actorId) { return actors.delete(actorId); },
    /* Consulta sem ator: há caminho a pé entre dois pontos? Usada pelas vagas e por quem quer conferir um destino antes. */
    reaches(rawBody, from, to, movementMode = 'walk') {
      if (scene === null || !isPoint(from) || !isPoint(to) || !WALK_MODES.includes(movementMode)) return false;
      const {map} = scene;
      planner.refresh(map);
      const body = map.oracle.readBody({...rawBody, mode: movementMode});
      if (body === null || !map.oracle.canStand(body, from.x, from.y) || !map.oracle.canStand(body, to.x, to.y)) return false;
      const grid = planner.gridOf(map, body);
      const [a] = grid.attach(from.x, from.y, body, 1);
      const [b] = grid.attach(to.x, to.y, body, 1);
      return a !== undefined && b !== undefined && grid.partOf(a) === grid.partOf(b);
    },
    get scene() { return scene && {scope: scene.scope, sceneSerial: scene.sceneSerial, mapId: scene.map.id}; },
    get oracle() { return scene?.map.oracle ?? null; },
    stats: () => ({...counts, ...planner.stats, actors: actors.size, cache: planner.size()}),
    clearCache() { const s = scene; planner.clear(); actors.clear(); if (s) scene = {...s, map: planner.openMap(s.map.id, s.map.oracle)}; }
  };
}
