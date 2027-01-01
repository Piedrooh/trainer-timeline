/* Fila de seguidores. Cada um anda pelo rastro de quem vai à frente e para numa distância confortável.
   O rastro é do corpo da frente, então cada trecho é conferido de novo com o corpo de quem segue: se uma quina só serve
   para os pequenos, o grande dá a volta pelo navegador. Ninguém é posto perto do treinador: ou chega andando, ou espera. */
import {MAX_DT, WALK_MODES, isPoint, need} from './common.js';

const TRAIL_STEP = 3;
const TRAIL_MAX = 160;
/* Folga para voltar a andar depois de parado, para não ficar dando passinhos. */
const RESTART = 5;

/* Distância de conforto padrão entre dois corpos: a mesma ideia do motor, que cresce com o tamanho. */
export const comfortFor = (a, b) => Math.max(24, (a + b) * 1.25 + 4);

const isId = (v) => (typeof v === 'string' && v.length > 0) || Number.isFinite(v);

export function createFollowQueue(nav, {comfort = comfortFor, catchUp = 1.8, farGap = 90, leap = 48, retarget = 64} = {}) {
  need(nav && typeof nav.navigate === 'function', 'bad-navigator');
  need(typeof comfort === 'function' && catchUp >= 1 && catchUp <= 4 && farGap > 0 && leap > 0 && retarget > 0, 'bad-options');
  /* Os pedidos da fila ao navegador levam um papel próprio: não se misturam com os que o host faz para o mesmo Pokémon. */
  const role = nav.newRole('fila');
  /* Nunca volta atrás, nem quando a fila recomeça: resposta de uma fila velha não passa por atual. */
  let serial = 0;
  let who = null;
  /* Última versão aceita nesta cena. Sobrevive a um cancelamento, para o pedido atrasado continuar atrasado. */
  let last = null;
  let states = new Map();
  let leaderLast = null;

  const reply = (f, status, reason, more) => ({actorId: f?.actorId, status, reason, handled: true, step: null, nextWaypoint: null, path: [], gap: null, replanReason: null, blockedBy: [], ...more});

  /* Pedido que não é desta fila viva: responde e não encosta em nada do que ela lembra. */
  const old = (followers, reason) => ({status: 'stale', reason, followers: followers.map((f) => reply(f, 'stale', reason))});

  function cancel(followers, reason) {
    for (const id of states.keys()) nav.forget(id, role);
    states = new Map();
    who = null;
    leaderLast = null;
    return old(followers, reason);
  }

  const fresh = (f) => ({version: f.bodyVersion, body: f.body, ahead: null, trail: [], via: 'trail', goal: null, goalAhead: null, goalIndex: -1, moving: false, seen: null, wait: 0, serial: ++serial});

  function lengthOf(from, trail, to) {
    let size = 0;
    let a = from;
    for (const p of trail) { size += Math.hypot(p.x - a.x, p.y - a.y); a = p; }
    return size + Math.hypot(to.x - a.x, to.y - a.y);
  }

  /* leader: {id, x, y, r, movementMode} | null. followers: na ordem da fila, [{actorId, x, y, body, bodyVersion, movementMode, speed}]. */
  /* `queueVersion` (opcional): sobe quando muda o treinador ou a lista. Depois de usado, versão menor, ausente ou igual com outra lista é recusada. */
  function update({scope, sceneSerial, queueVersion, dt, leader, followers}) {
    need(Array.isArray(followers), 'bad-followers');
    const list = Array.from(followers);
    need(list.every((f) => f !== null && typeof f === 'object' && isId(f.actorId)) && new Set(list.map((f) => f.actorId)).size === list.length, 'bad-followers');
    if (!(dt >= 0 && Number.isFinite(dt))) return {status: 'blocked', reason: 'bad-input', followers: list.map((f) => reply(f, 'blocked', 'bad-input'))};
    const now = nav.scene;
    if (now === null || scope !== now.scope || sceneSerial !== now.sceneSerial) return old(list, 'scene');
    need(queueVersion === undefined || (Number.isInteger(queueVersion) && queueVersion >= 0), 'bad-queue-version');
    const live = who !== null && who.epoch === nav.epoch;
    if (last !== null && last.epoch !== nav.epoch) last = null;
    const roster = JSON.stringify([leader?.id ?? null, ...list.map((f) => f.actorId)]);
    if (last !== null && (!(queueVersion >= last.version) || (queueVersion === last.version && roster !== last.roster))) return old(list, 'queue');
    if (queueVersion !== undefined) last = {epoch: nav.epoch, version: queueVersion, roster};
    if (leader === null || leader === undefined || !isId(leader.id) || !isPoint(leader) || !(leader.r >= 0)) return cancel(list, 'leader-gone');
    if (who !== null && (!live || who.leader !== leader.id)) cancel(list, 'changed');
    who = {epoch: nav.epoch, leader: leader.id};
    for (const id of states.keys()) if (!list.some((f) => f.actorId === id)) { states.delete(id); nav.forget(id, role); }

    const t = Math.min(MAX_DT, dt);
    /* O treinador de barco ou no ar não deixa rastro para quem vai a pé: todos esperam onde estão. */
    const away = !WALK_MODES.includes(leader.movementMode ?? 'walk');
    const leapt = leaderLast !== null && Math.hypot(leader.x - leaderLast.x, leader.y - leaderLast.y) > leap;
    leaderLast = {x: leader.x, y: leader.y};
    /* Quem pode servir de referência para o de trás, do treinador para o fim da fila. */
    const line = [{id: leader.id, x: leader.x, y: leader.y, r: leader.r}];
    const out = list.map((f) => {
      const r = one(f, line, {scope, sceneSerial, t, away, leapt});
      if (r.ok) line.push({id: f.actorId, x: f.x, y: f.y, r: f.body.r});
      return r.reply;
    });
    return {status: 'ok', reason: away ? 'leader-away' : null, followers: out};
  }

  function one(f, line, {scope, sceneSerial, t, away, leapt}) {
    const no = (status, reason, more) => ({ok: false, reply: reply(f, status, reason, more)});
    if (!WALK_MODES.includes(f.movementMode)) { states.delete(f.actorId); nav.forget(f.actorId, role); return no('blocked', 'mode-excluded', {handled: false}); }
    const oracle = nav.oracle;
    if (!isPoint(f) || !(f.speed >= 0 && Number.isFinite(f.speed)) || !Number.isInteger(f.bodyVersion) || f.bodyVersion < 0) return no('blocked', 'bad-input');
    const body = f.body !== null && typeof f.body === 'object' ? oracle.readBody({...f.body, mode: f.movementMode}) : null;
    if (body === null) return no('blocked', 'bad-body');
    let s = states.get(f.actorId);
    if (s && f.bodyVersion < s.version) return no('stale', 'body');
    if (!s) states.set(f.actorId, s = fresh(f));
    /* Evoluiu ou mudou de tamanho: o rastro fica, mas a rota de antes não vale mais. */
    if (s.version !== f.bodyVersion) { s.version = f.bodyVersion; if (s.via === 'nav') s.goal = null; s.wait = 0; }

    const pos = {x: f.x, y: f.y};
    const pred = line[line.length - 1];
    if (s.ahead !== pred.id) { s.ahead = pred.id; s.trail = []; s.seen = null; s.via = 'trail'; s.goal = null; }
    const last = s.trail.length ? s.trail[s.trail.length - 1] : s.seen;
    /* Salto de quem vai à frente não é caminho: o rastro antigo perde o sentido e o novo começa dali. */
    if (last && (Math.hypot(pred.x - last.x, pred.y - last.y) > leap || (leapt && line.length === 1))) { s.trail = []; s.via = 'trail'; s.goal = null; s.cut = true; }
    else if (!last || Math.hypot(pred.x - last.x, pred.y - last.y) >= TRAIL_STEP) { if (last) s.trail.push({x: pred.x, y: pred.y}); }
    if (!s.seen || s.trail.length === 0) s.seen = {x: pred.x, y: pred.y};
    if (s.trail.length > TRAIL_MAX) s.trail.splice(0, s.trail.length - TRAIL_MAX);

    const want = comfort(pred.r, body.r);
    const gap = Math.hypot(pred.x - f.x, pred.y - f.y);
    if (away) { s.trail = []; s.moving = false; return {ok: true, reply: reply(f, 'blocked', 'leader-away', {gap})}; }
    if (!oracle.canStand(body, f.x, f.y)) return no('blocked', 'unsafe-start', {gap});
    const stop = (status, reason, more) => { s.moving = false; return {ok: true, reply: reply(f, status, reason, {gap, ...more})}; };

    /* Perto o bastante e sem parede entre os dois: chegou. O rastro que sobrou é volta inútil. */
    if (gap <= want && oracle.canStepSegment(body, f.x, f.y, pred.x, pred.y)) { s.trail = []; s.seen = {x: pred.x, y: pred.y}; s.via = 'trail'; s.goal = null; return stop('arrived', null); }

    if (s.via === 'trail') {
      const size = lengthOf(pos, s.trail, pred);
      if (size <= want + (s.moving ? 0 : RESTART) && oracle.canStepSegment(body, f.x, f.y, pred.x, pred.y)) return stop('arrived', null);
      let go = Math.min(paceOf(f.speed, size - want) * t, size - want);
      let at = pos;
      let first = null;
      while (go > 1e-9) {
        const p = s.trail[0] ?? pred;
        const d = Math.hypot(p.x - at.x, p.y - at.y);
        const k = d > go ? go / d : 1;
        const to = k === 1 ? {x: p.x, y: p.y} : {x: at.x + (p.x - at.x) * k, y: at.y + (p.y - at.y) * k};
        if (!oracle.canStepSegment(body, at.x, at.y, to.x, to.y)) break;
        if (at !== pos && !oracle.canStepSegment(body, pos.x, pos.y, to.x, to.y)) break;
        first ??= {x: p.x, y: p.y};
        at = to;
        go -= d * k;
        if (k === 1 && s.trail.length) s.trail.shift(); else break;
      }
      if (at !== pos) { s.moving = true; return {ok: true, reply: reply(f, 'moving', null, {gap, step: at, nextWaypoint: first, path: [first]})}; }
      if (!(t > 0) || f.speed === 0) return {ok: true, reply: reply(f, 'moving', null, {gap, step: pos, nextWaypoint: s.trail[0] ?? {x: pred.x, y: pred.y}})};
      /* O rastro não serve para este corpo: daqui em diante é com o navegador. */
      s.via = 'nav';
      s.goal = null;
    }

    s.wait = Math.max(0, s.wait - t);
    const drift = s.goalAhead ? Math.hypot(pred.x - s.goalAhead.x, pred.y - s.goalAhead.y) : Infinity;
    if (s.goal === null || (drift > retarget && s.wait === 0)) {
      if (s.goal === null && s.wait > 0) return {ok: false, reply: reply(f, 'unreachable', 'no-place', {gap})};
      /* O ponto do rastro mais perto da frente em que este corpo cabe, sem encostar em quem ele segue. */
      let goal = null;
      for (let i = s.trail.length - 1; i >= -1 && goal === null; i--) {
        const p = i >= 0 ? s.trail[i] : s.seen;
        if (Math.hypot(p.x - pred.x, p.y - pred.y) >= want * 0.75 && oracle.canStand(body, p.x, p.y)) { goal = {x: p.x, y: p.y}; s.goalIndex = i; }
      }
      if (goal === null && oracle.canStand(body, pred.x, pred.y)) { goal = {x: pred.x, y: pred.y}; s.goalIndex = s.trail.length - 1; }
      s.goal = goal;
      s.goalAhead = {x: pred.x, y: pred.y};
      s.serial = ++serial;
      s.wait = 0.5;
      if (goal === null) return {ok: false, reply: reply(f, 'unreachable', 'no-place', {gap})};
    }
    const r = nav.navigate({scope, sceneSerial, role, actorId: f.actorId, intentVersion: s.serial, bodyVersion: f.bodyVersion, movementMode: f.movementMode,
      position: pos, target: s.goal, dt: t, body: f.body, speed: paceOf(f.speed, gap - want)});
    if (r.status === 'arrived') {
      s.trail.splice(0, Math.max(0, s.goalIndex + 1));
      s.via = 'trail';
      s.goal = null;
      return {ok: true, reply: reply(f, 'moving', null, {gap, step: pos, nextWaypoint: s.trail[0] ?? {x: pred.x, y: pred.y}})};
    }
    s.moving = r.status === 'moving';
    /* Sem caminho, quem vem atrás segue o próximo da frente em vez de parar junto. Se só está esperando a conta, continua valendo. */
    return {ok: r.status === 'moving' || r.reason === 'planning', reply: reply(f, r.status, r.reason, {gap, step: r.step, nextWaypoint: r.nextWaypoint, path: r.path, replanReason: r.replanReason, blockedBy: r.blockedBy})};
  }

  /* Ritmo: o do próprio Pokémon; longe, acelera aos poucos até um limite. */
  const paceOf = (speed, behind) => speed * (1 + (catchUp - 1) * Math.min(1, Math.max(0, behind) / farGap));

  return {update, cancel: () => cancel([], 'cancelled'), get size() { return states.size; }};
}
