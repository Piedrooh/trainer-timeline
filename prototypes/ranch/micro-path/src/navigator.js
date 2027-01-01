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
/* Quadros sem perguntar até quem está na fila do planejamento perder o lugar. */
const PATIENCE = 8;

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
  const counts = {queries: 0, replans: 0, frames: 0, denied: 0, worstCall: 0};
  const {work} = planner;
  let epoch = 0;
  let roles = 0;
  /* Trabalho caro por quadro: null = sem limite. Com limite, um planeja por vez, na ordem em que precisaram esperar. */
  let frame = null;
  const line = new Map();

  /* Abre um quadro. `work` é quanto se pode gastar planejando até o próximo; null tira o limite. */
  function beginFrame({work: most} = {}) {
    need(most === null || (typeof most === 'number' && most > 0), 'bad-work');
    counts.frames++;
    frame = most === null ? null : {n: (frame?.n ?? 0) + 1, left: most};
    if (frame === null) line.clear();
    else for (const [k, rec] of line) if (frame.n - rec.asked > PATIENCE) line.delete(k);
  }
  /* A vez de planejar é deste ator? Quem ouve não entra na fila e mantém o lugar nela. */
  function admit(key, rec) {
    if (frame === null) return true;
    rec.asked = frame.n;
    const [head] = line.keys();
    if (frame.left > 0 && (head === undefined || head === key)) return true;
    if (!line.has(key)) line.set(key, rec);
    counts.denied++;
    return false;
  }
  /* Roda um pedaço de trabalho caro dentro do que se pode gastar. */
  function spend(key, rec, budget, run) {
    const before = work.spent;
    work.left = frame?.left ?? Infinity;
    work.cells = budget ?? Infinity;
    try { return run(); } finally {
      const used = work.spent - before;
      work.left = work.cells = Infinity;
      if (frame !== null) frame.left -= used;
      rec.used += used;
      counts.worstCall = Math.max(counts.worstCall, used);
    }
  }

  function setScene({scope, sceneSerial, mapId, oracle}) {
    need(isId(scope) && isId(sceneSerial) && isId(mapId), 'bad-scene');
    need(oracle && typeof oracle.canStepSegment === 'function' && typeof oracle.canStand === 'function' && Number.isFinite(oracle.revision), 'bad-oracle');
    /* Trocar de conta, de cena ou de mapa encerra todo pedido anterior. As grades do mapa continuam guardadas. */
    actors.clear();
    line.clear();
    epoch++;
    scene = {scope, sceneSerial, map: planner.openMap(mapId, oracle)};
  }

  const answer = (q, status, reason, more) => ({
    status, reason, handled: true, replanReason: null, nextWaypoint: null, path: [], step: null, blockedBy: [], lastSafe: null, retryIn: 0, work: 0,
    token: {scope: q?.scope, sceneSerial: q?.sceneSerial, actorId: q?.actorId, intentVersion: q?.intentVersion, bodyVersion: q?.bodyVersion, ...(q?.role === undefined ? {} : {role: q.role})},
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
    const oracle = scene.map.paid;
    let from = pos;
    const way = [];
    for (let i = rec.crumbs.length - 1; i >= 0; i--) {
      const c = rec.crumbs[i];
      if (!oracle.canStepSegment(body, from.x, from.y, c.x, c.y)) return null;
      way.push(c);
      from = c;
      if (grids.some((g) => g.attach(c.x, c.y, body, 1).length)) return way;
    }
    return null;
  }

  /* `go`: o mesmo pedido de antes, que ficou no meio. Continua dali, a não ser que o ator tenha mudado de lugar. */
  function makePlan(q, key, rec, pos, why, go) {
    const {map} = scene;
    const {oracle} = map;
    rec.replan = why;
    rec.i = 0;
    rec.path = [];
    rec.exact = true;
    rec.stuck = null;
    rec.stall = 0;
    rec.around = null;
    if (!go) { rec.job = null; rec.begun = false; }
    rec.state = 'wait';
    if (!admit(key, rec)) return;
    const moved = rec.job !== null && (rec.jobAt.x !== pos.x || rec.jobAt.y !== pos.y);
    if (rec.job === null || moved) {
      counts.replans++;
      rec.job = planner.plan(map, rec.body, pos, rec.target, {approach: q.approach ?? 0, again: moved || rec.begun});
      rec.jobAt = pos;
      rec.begun = true;
    }
    const {done, value: got} = spend(key, rec, q.budget, () => rec.job.next());
    if (!done) { if (frame !== null && !line.has(key)) line.set(key, rec); return; }
    rec.job = null;
    line.delete(key);
    if (got.kind === 'path') { rec.path = got.path; rec.exact = got.exact; rec.state = 'path'; return; }
    if (got.kind === 'none') { rec.state = 'unreachable'; rec.why = got.reason; return; }
    const back = spend(key, rec, q.budget, () => crumbBack(rec, rec.body, pos, oracle.planBodies(rec.body).map((b) => planner.gridOf(map, b))));
    if (back) { rec.path = back; rec.state = 'back'; rec.replan = 'recovery'; rec.crumbs.length = 0; return; }
    rec.state = 'lost';
  }

  /* A volta em torno de alguém. undefined = ainda está procurando; null = não há. */
  function goAround(q, key, rec, pos, crowd) {
    const {map} = scene;
    const old = rec.around;
    if (old && (old.pos.x !== pos.x || old.pos.y !== pos.y || old.path !== rec.path || old.i !== rec.i || old.revision !== map.oracle.revision)) rec.around = null;
    if (!admit(key, rec)) return undefined;
    if (rec.around === null) {
      /* As pessoas ficam como estavam quando a conta começou. O caminho que sair é conferido com as de agora antes de andar. */
      const people = crowd.map(({b, gap}) => ({b: {id: b.id, x: b.x, y: b.y}, gap}));
      const wide = people.reduce((m, c) => Math.max(m, c.gap), 0);
      rec.around = {pos, path: rec.path, i: rec.i, revision: map.oracle.revision,
        job: planner.detour(map, rec.body, pos, rec.path.slice(rec.i), (a, c) => !hitOn(people, a, c), {look: wide * 2 + 32, people: people.length})};
    }
    const {done, value} = spend(key, rec, q.budget, () => rec.around.job.next());
    if (!done) { if (frame !== null && !line.has(key)) line.set(key, rec); return undefined; }
    rec.around = null;
    line.delete(key);
    return value;
  }

  function block(rec, reason, by) {
    const wait = RETRY[Math.min(rec.tries, RETRY.length - 1)];
    rec.tries++;
    rec.hold = wait;
    rec.stuck = {reason, by};
  }

  /* O mesmo Pokémon pode ter dois pedidos ao mesmo tempo, um do host e outro da fila de seguidores: cada papel tem o seu registro. */
  const keyOf = (actorId, role) => (role === undefined ? actorId : role + '\u0000' + typeof actorId + '\u0000' + actorId);

  function navigate(q) {
    counts.queries++;
    if (q === null || typeof q !== 'object' || !isId(q.actorId) || !isId(q.scope) || !isId(q.sceneSerial)
      || !isVersion(q.intentVersion) || !isVersion(q.bodyVersion) || !isPoint(q.position) || !isPoint(q.target)
      || !isAmount(q.dt) || !(q.speed === undefined || isAmount(q.speed))
      || !(q.approach === undefined || (isAmount(q.approach) && q.approach <= 512)) || !(q.budget === undefined || (typeof q.budget === 'number' && q.budget > 0))
      || !(q.arriveRadius === undefined || isAmount(q.arriveRadius)) || !(q.role === undefined || (typeof q.role === 'string' && q.role !== ''))) return answer(q, 'blocked', 'bad-input');
    if (!WALK_MODES.includes(q.movementMode)) return answer(q, 'blocked', 'mode-excluded', {handled: false});
    if (scene === null || q.scope !== scene.scope || q.sceneSerial !== scene.sceneSerial) return answer(q, 'stale', 'scene');
    const {map} = scene;
    const {oracle} = map;
    const people = readBlockers(q.blockers, q.actorId);
    if (people === null) return answer(q, 'blocked', 'bad-input');

    const key = keyOf(q.actorId, q.role);
    let rec = actors.get(key);
    if (rec && q.intentVersion < rec.intent) return answer(q, 'stale', 'intent');
    if (rec && q.bodyVersion < rec.version) return answer(q, 'stale', 'body');
    const b = q.body;
    let why = null;
    if (!rec || rec.version !== q.bodyVersion || rec.mode !== q.movementMode || rec.raw.r !== b?.r || rec.raw.h !== b?.h || rec.raw.footprint !== b?.footprint) {
      const body = b !== null && typeof b === 'object' ? oracle.readBody({r: b.r, h: b.h, footprint: b.footprint, mode: q.movementMode}) : null;
      if (body === null) return answer(q, 'blocked', 'bad-body');
      if (!rec) {
        rec = {crumbs: [], path: [], i: 0, revision: map.oracle.revision, tries: 0, hold: 0, yields: 0, pause: 0, turns: 0, stall: 0, walked: 0, last: null, stuck: null, state: 'new', replan: null, why: null, exact: true, job: null, jobAt: null, begun: false, around: null, asked: 0, used: 0};
        actors.set(key, rec);
        why = 'start';
      } else why = 'body';
      Object.assign(rec, {body, raw: {r: b.r, h: b.h, footprint: b.footprint}, version: q.bodyVersion, mode: q.movementMode});
    }
    rec.used = 0;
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

    /* Posição em que o corpo não cabe: nada anda e nada chega, mesmo em cima do destino. O host leva a um lugar seguro com as regras dele. */
    if (!oracle.canStand(rec.body, pos.x, pos.y)) {
      rec.state = 'new';
      rec.path = [];
      line.delete(key);
      return answer(q, 'blocked', 'unsafe-start', {lastSafe: rec.crumbs.length ? {...rec.crumbs[rec.crumbs.length - 1]} : null});
    }

    /* Chegou? Com raio de chegada maior, só vale se não há parede entre os dois. */
    const left = Math.hypot(pos.x - rec.target.x, pos.y - rec.target.y);
    const near = q.arriveRadius ?? 0.5;
    if (left <= near && (left < 1e-9 || oracle.canStepSegment(rec.body, pos.x, pos.y, rec.target.x, rec.target.y))) {
      rec.path = []; rec.i = 0; rec.state = 'arrived'; rec.last = pos;
      line.delete(key);
      return answer(q, 'arrived', null, {exact: true});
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
    const go = why === null && rec.state === 'wait';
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
    const replan = (reason, on = false) => { makePlan(q, key, rec, pos, reason, on); replanned = rec.replan; };
    if (why !== null) { rec.hold = 0; rec.stuck = null; rec.pause = 0; replan(why, go); }

    const out = (status, reason, more) => {
      /* Quem não precisa mais planejar sai da fila na hora, para não segurar os outros. */
      if (reason !== 'planning') line.delete(key);
      return answer(q, status, reason, {replanReason: replanned, work: rec.used, ...more});
    };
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
        const way = rec.turns >= MAX_DETOURS ? null : goAround(q, key, rec, pos, crowd);
        if (way === undefined) return out('blocked', 'planning', {blockedBy: [hit.b.id], path: rest()});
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
    beginFrame,
    forget(actorId, role) { const key = keyOf(actorId, role); line.delete(key); return actors.delete(key); },
    /* Nome de papel que ninguém mais usa neste navegador. */
    newRole(name) { return name + '#' + ++roles; },
    /* Muda a cada setScene, mesmo que a cena seja a mesma de antes. */
    get epoch() { return epoch; },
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
    stats: () => ({...counts, ...planner.stats, work: work.spent, waiting: line.size, actors: actors.size, cache: planner.size()}),
    clearCache() { const s = scene; planner.clear(); actors.clear(); line.clear(); epoch++; if (s) scene = {...s, map: planner.openMap(s.map.id, s.map.oracle)}; }
  };
}
