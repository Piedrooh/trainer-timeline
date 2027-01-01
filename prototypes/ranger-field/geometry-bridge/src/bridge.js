/* Junta a FIELD-B e a FIELD-D por perfil de corpo. O perfil retangular da FIELD-B é o padrão; o círculo só existe
   para quem pede, com o raio que pedir. Nada aqui guarda posição, conhece velocidade ou escolhe raio de ninguém. */
import {isNames, isPoint, isRect, need} from './common.js';
import {createCollider, readRadius} from './collider.js';
import {createRecovery, planRecovery} from './recovery.js';
import {createWorlds} from './world.js';

const MOTION = ['DEFAULT_FOOTPRINT', 'DIRECTIONS', 'compileMap', 'moveBody', 'overlapsSolid'];
const GEOMETRY = ['MAX_RADIUS', 'SKIN', 'clearanceAt', 'compileShape', 'createWorld', 'intentDelta', 'moveCircle', 'shapePoints', 'sweepCircle'];
/* Quanto se empurra, a partir da chegada, até alcançar o gatilho. É o mesmo teste da FIELD-B. */
const DOOR_REACH = 64;
const MAX_DISTANCE = 4096;
const LEGACY = Object.freeze({kind: 'footprint'});

const boxOf = (r) => ({x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h, requires: null});
const inRect = (r, p) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;
const AXIS = {N: {x: 0, y: -1}, S: {x: 0, y: 1}, E: {x: 1, y: 0}, W: {x: -1, y: 0}};

export function createBridge({motion, geometry, maps: sources, refine = {}}) {
  for (const k of MOTION) need(motion?.[k] !== undefined, 'bad-motion', 'falta ' + k);
  for (const k of GEOMETRY) need(geometry?.[k] !== undefined, 'bad-geometry', 'falta ' + k);
  need(Array.isArray(sources) && sources.length > 0, 'bad-maps');
  need(refine !== null && typeof refine === 'object', 'bad-refine');
  const worlds = createWorlds(geometry, motion, sources, refine);
  const colliders = new Map();

  /* ---- Perfis ---- */

  const circle = (radius) => {
    if (!colliders.has(radius)) colliders.set(radius, createCollider(geometry, worlds, radius));
    return colliders.get(radius);
  };

  /* profile → as quatro perguntas, para qualquer dos dois perfis. */
  function solverOf(profile) {
    need(profile !== null && typeof profile === 'object', 'bad-profile');
    if (profile.kind === 'circle') return circle(readRadius(geometry, profile.radius));
    need(profile.kind === 'footprint', 'bad-profile', String(profile.kind));
    const f = profile.footprint ?? motion.DEFAULT_FOOTPRINT;
    return {moveBody: (space, ...rest) => motion.moveBody(space, f, ...rest), overlapsSolid: (space, x, y) => motion.overlapsSolid(space, f, x, y)};
  }

  /* O que entra em `player.footprint` ou `companion.footprint` do createField. Para o círculo é um objeto sem medidas:
     uma FIELD-B sem o encaixe recusa com bad-footprint, em vez de andar com um quadrado. */
  function footprint(profile = LEGACY) {
    solverOf(profile);
    return profile.kind === 'circle' ? Object.freeze({collider: circle(profile.radius)}) : profile.footprint ?? motion.DEFAULT_FOOTPRINT;
  }

  /* ---- Estado do host, só lido ---- */

  /* state = {abilities, blockers, returnPath, returnPermit, returnDoorId}, como em status() da FIELD-B. Devolve {space} ou {error}. */
  function readState(mapId, state) {
    const map = worlds.maps.get(mapId);
    if (!map) return {error: 'unknown-map'};
    const {abilities = [], blockers = [], returnPath = [], returnPermit = [], returnDoorId = null} = state ?? {};
    if (!isNames(abilities) || !isNames(returnPermit)) return {error: 'bad-abilities'};
    if (!Array.isArray(blockers) || !Array.from(blockers).every(isRect)) return {error: 'bad-blockers'};
    if (!Array.isArray(returnPath) || !Array.from(returnPath).every(isPoint)) return {error: 'bad-return-path'};
    if (returnDoorId !== null && !map.doors.some((d) => d.id === returnDoorId)) return {error: 'bad-return-door'};
    /* As células do corredor de volta que o campo anunciou, e só as que a permissão dele cobre. Nenhum outro portão
       do mapa se abre por haver uma volta em curso. A folga de uma célula em volta delas só o campo conhece. */
    const open = new Set();
    for (const c of returnPath) if (c.x >= 0 && c.y >= 0 && c.x < map.width && c.y < map.height) {
      const gate = map.cellGate[Math.floor(c.y / 16) * map.cols + Math.floor(c.x / 16)];
      if (gate && returnPermit.includes(gate.requires)) open.add(gate);
    }
    return {map, returnDoorId, permit: returnPermit.length > 0, space: {map, pass: new Set(abilities), open,
      blockers: blockers.map(boxOf)}};
  }

  function readPlace(mapId, at, state) {
    try {
      const read = readState(mapId, state);
      if (read.error) return read;
      if (!isPoint(at) || at.x < 0 || at.y < 0 || at.x >= read.map.width || at.y >= read.map.height) return {error: 'bad-position'};
      /* O nível é do mapa. Se o host acha que o ator está em outro, alguém está errado: melhor não andar. */
      if (at.level !== undefined && at.level !== read.map.ground(at.x, at.y).level) return {error: 'level-mismatch'};
      return read;
    } catch {
      /* Só chega aqui um objeto que lança ao ser lido. */
      return {error: 'bad-input'};
    }
  }

  const describe = (map, p) => {
    const g = map.ground(p.x, p.y);
    return {x: p.x, y: p.y, level: g.level, zOffset: g.z, stairId: g.stairId, material: map.materialAt(p.x, p.y)};
  };

  /* ---- Consultas ---- */

  /* Um passo de qualquer perfil, sem campo e sem guardar nada. `distance` vem do host, já com a velocidade do terreno.
     Entrada ruim não lança: ok é false, com reason, e a posição não muda. */
  function move({mapId, profile = LEGACY, from, intent, distance, state} = {}) {
    const solver = solverOf(profile);
    const read = readPlace(mapId, from, state);
    const bad = (reason) => ({ok: false, reason, x: isPoint(from) ? from.x : null, y: isPoint(from) ? from.y : null, status: 'refused', moved: {x: 0, y: 0}, fits: false});
    if (read.error) return bad(read.error);
    if (!isPoint({x: intent?.dx, y: intent?.dy})) return bad('bad-intent');
    if (!Number.isFinite(distance) || distance < 0 || distance > MAX_DISTANCE) return bad('bad-distance');
    const {map, space} = read;
    /* Posição que não cabe não anda por aqui: o caminho dela é a recuperação. */
    if (solver.overlapsSolid(space, from.x, from.y)) return {...bad('does-not-fit'), ...describe(map, from)};
    const d = geometry.intentDelta(intent.dx, intent.dy, distance);
    const asked = Math.hypot(d.x, d.y);
    const p = asked ? solver.moveBody(space, from, d.x, d.y) : from;
    const moved = {x: p.x - from.x, y: p.y - from.y};
    const went = Math.hypot(moved.x, moved.y);
    const status = !asked ? 'still' : went < 1e-9 ? 'blocked' : Math.hypot(moved.x - d.x, moved.y - d.y) < 1e-6 ? 'free' : 'slid';
    return {ok: true, reason: null, ...describe(map, p), status, moved, fits: true};
  }

  /* O que este corpo pode fazer parado aqui. Só é true o que está provado; dúvida é false. Cabe aqui quem caberia em move().
     Com uma volta em curso (returnPermit), tudo fica travado, menos a porta de volta que a FIELD-B garantiu. Quem decide se
     uma porta abre continua sendo a FIELD-B; isto só diz se vale a pena perguntar. */
  function locks({mapId, profile = LEGACY, at, state} = {}) {
    const solver = solverOf(profile);
    const read = readPlace(mapId, at, state);
    const answer = (fits, free, reason, returnDoorId = null) => ({fits, doors: free, interaction: free, progress: free, returnDoorId, reason});
    if (read.error) return answer(false, false, read.error);
    if (solver.overlapsSolid(read.space, at.x, at.y)) return answer(false, false, 'does-not-fit');
    return read.permit ? answer(true, false, 'returning', read.returnDoorId) : answer(true, true, null);
  }

  /* ---- Conferência antes de usar um perfil ---- */

  /* Dá para subir a escada com este corpo? Tenta uma faixa por pixel, do chão de baixo ao de cima. */
  function stairOpen(solver, space, s) {
    const e = AXIS[s.up];
    const along = e.x ? [s.x0, s.x1] : [s.y0, s.y1];
    const across = e.x ? [s.y0, s.y1] : [s.x0, s.x1];
    const sign = e.x || e.y;
    const from = sign > 0 ? along[0] - 2 : along[1] + 2;
    const far = along[1] - along[0] + 4;
    for (let v = across[0] + 0.5; v < across[1]; v += 0.5) {
      const p = e.x ? {x: from, y: v} : {x: v, y: from};
      if (solver.overlapsSolid(space, p.x, p.y)) continue;
      const q = solver.moveBody(space, p, e.x * far, e.y * far);
      if (Math.abs(q.x - p.x - e.x * far) < 1e-6 && Math.abs(q.y - p.y - e.y * far) < 1e-6) return true;
    }
    return false;
  }

  /* Problemas de cada mapa para este corpo; vazia = nada achado. Não conserta nem troca de perfil sozinha.
     Todas as habilidades contam como abertas: aqui só interessa se o corpo cabe. */
  function validate(profile = LEGACY) {
    const solver = solverOf(profile);
    const found = [];
    for (const map of worlds.maps.values()) {
      const bare = {map, pass: new Set(), blockers: []};
      const able = {map, pass: new Set(map.required), blockers: []};
      const say = (code, id) => found.push({code, mapId: map.id, id});
      for (const d of map.doors) {
        if (solver.overlapsSolid(bare, d.arrival.x, d.arrival.y)) say('arrival-does-not-fit', d.id);
        else {
          let reached = false;
          const e = AXIS[d.enter];
          solver.moveBody(bare, d.arrival, e.x * DOOR_REACH, e.y * DOOR_REACH, (p) => (reached = inRect(d, p)));
          if (!reached) say('door-out-of-reach', d.id);
        }
      }
      for (const p of map.safePoints) if (solver.overlapsSolid(bare, p.x, p.y)) say('safe-point-does-not-fit', p.x + ',' + p.y);
      for (const s of map.stairs) if (!stairOpen(solver, able, s)) say('stair-too-narrow', s.id);
    }
    return found;
  }

  /* O companheiro segue a trilha exata do treinador. Ele cabe nela sempre que o corpo dele fica dentro do do treinador. */
  function companionFits(hero = LEGACY, pal = LEGACY) {
    const a = footprint(hero);
    const b = footprint(pal);
    if (a.collider && b.collider) return pal.radius <= hero.radius;
    const sides = ['left', 'right', 'up', 'down'];
    if (a.collider) return Math.hypot(Math.max(b.left, b.right), Math.max(b.up, b.down)) <= hero.radius;
    return sides.every((k) => (b.collider ? pal.radius : b[k]) <= a[k]);
  }

  /* ---- Recuperação ---- */

  function recovery({mapId, profile, at, state} = {}) {
    need(profile?.kind === 'circle', 'bad-profile', 'só o círculo precisa de recuperação');
    const solver = solverOf(profile);
    const read = readPlace(mapId, at, state);
    const {map, space} = read;
    /* Corpo e espaço com os obstáculos dados, ou null se a lista for ruim. */
    const bodyWith = (blockers) => {
      if (blockers !== undefined && (!Array.isArray(blockers) || !Array.from(blockers).every(isRect))) return null;
      const now = blockers === undefined ? space : {...space, blockers: blockers.map(boxOf)};
      const {world, maskOf} = worlds.of(map);
      return {world, body: {mask: maskOf(space.pass), extra: now.blockers.map((b) => worlds.shapeOf(map, b))}};
    };
    const shared = {geometry, worlds, solver, radius: profile.radius, bodyWith};
    const plan = read.error ? {status: 'refused', reason: read.error} : planRecovery({...shared, ...read}, at);
    return createRecovery(plan, {...shared, at, describe: (p) => describe(map, p)});
  }

  return Object.freeze({footprint, move, locks, validate, companionFits, recovery, mapIds: Object.freeze([...worlds.maps.keys()])});
}
