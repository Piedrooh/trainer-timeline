/* Os mapas juntos: portas, retorno, aonde se chega e se as missões terminam. */
import {finding} from './codes.js';
import {clusters} from './check-map.js';
import {inBox, toBox} from './model.js';
import {createReach} from './reach.js';

const gated = (d) => !!d.requiresAbility || !!d.requiresSteps;
const isTarget = (e) => e.role !== 'scenery' && e.interactions?.length > 0;

/* places: Map de id → {map, model, reach}, só com mapas legíveis. */
export function buildPlaces(world, models) {
  return new Map([...models].map(([id, model]) => [id, {map: model.map, model, reach: createReach(model, world)}]));
}

/* Inunda o mundo a partir de sementes. canPass(mapId, porta) diz quais portas abrem. */
export function explore(places, seeds, bits, canPass) {
  const seen = new Map();
  const used = new Set();
  const queue = [...seeds];
  while (queue.length) {
    const {mapId, x, y} = queue.pop();
    const place = places.get(mapId);
    if (!place) continue;
    if (!seen.has(mapId)) seen.set(mapId, place.reach.blank());
    if (!place.reach.flood(seen.get(mapId), {x, y}, bits)) continue;
    for (const d of place.map.doors) {
      const key = mapId + '/' + d.id;
      if (used.has(key) || !canPass(mapId, d) || !place.reach.touchesDoor(seen.get(mapId), d, bits)) continue;
      used.add(key);
      const out = places.get(d.to.mapId)?.map.doors.find((o) => o.id === d.to.doorId);
      if (out) queue.push({mapId: d.to.mapId, ...out.arrival});
    }
  }
  return {seen, used};
}

export function checkWorld(world, places, allIds) {
  const findings = [];
  const say = (code, mapId, where, detail, at) => { findings.push(finding(code, mapId, where, detail, at)); };
  /* Um mapa ilegível já tem os próprios erros. O que depende dele fica sem resposta, e não errado. */
  const broken = [...allIds].filter((id) => !places.has(id));
  const entityAt = (mapId, id) => places.get(mapId)?.map.entities.find((e) => e.id === id);

  /* ---- portas, uma a uma ---- */
  for (const [mapId, {map, reach}] of places) {
    for (const d of map.doors) {
      const at = d.arrival;
      if (!allIds.has(d.to.mapId)) say('door-target-missing', mapId, d.id, 'mapa ' + d.to.mapId, at);
      else if (places.has(d.to.mapId)) {
        const out = places.get(d.to.mapId).map.doors.find((o) => o.id === d.to.doorId);
        if (!out) say('door-target-missing', mapId, d.id, d.to.mapId + '/' + d.to.doorId, at);
        else if (out.to.mapId !== mapId || out.to.doorId !== d.id) say('door-no-return', mapId, d.id, d.to.mapId + '/' + out.id + ' leva a ' + out.to.mapId + '/' + out.to.doorId, at);
      }
      if (!reach.fits(at, 0)) { say('door-arrival-blocked', mapId, d.id, null, at); continue; }
      const on = map.doors.find((o) => inBox(toBox(o.trigger), at));
      if (on) say('door-arrival-on-trigger', mapId, d.id, 'gatilho de ' + on.id, at);
      else if (!reach.pushes(d, 0)) say('door-not-pushable', mapId, d.id, null, at);
    }
  }
  /* ---- pontos seguros ---- */
  for (const [mapId, {map, reach}] of places) {
    /* A pé e sem habilidade, um ponto seguro precisa de porta livre no mesmo trecho. Num mapa sem porta livre nenhuma,
       serve o maior chão, ou uma margem que só a água separa dele. Ilha não serve. */
    const anyFree = map.doors.some((d) => !gated(d));
    for (const p of map.safePoints) {
      if (!reach.fits(p, 0)) { say('safe-point-blocked', mapId, p.id, null, {x: p.x, y: p.y}); continue; }
      const seen = reach.blank();
      reach.flood(seen, p, 0);
      const fine = anyFree ? map.doors.some((d) => !gated(d) && reach.touchesDoor(seen, d, 0)) : reach.nearMain(seen, p);
      if (!fine) say('safe-point-isolated', mapId, p.id, null, {x: p.x, y: p.y});
    }
  }

  /* ---- aonde se chega ---- */
  const start = places.get(world.start.mapId)?.map.safePoints.find((p) => p.id === world.start.safePointId);
  if (!start) {
    if (!broken.includes(world.start.mapId)) say('start-missing', world.start.mapId, world.start.safePointId);
    return findings;
  }
  const seeds = [{mapId: world.start.mapId, x: start.x, y: start.y}];
  const cache = new Map();
  /* Portas contam como abertas: o requisito delas está escrito. O que se mede é o chão. */
  const withAbilities = (list) => {
    const key = [...new Set(list)].sort().join();
    if (!cache.has(key)) cache.set(key, explore(places, seeds, places.get(world.start.mapId).reach.bitsOf(list), () => true));
    return cache.get(key);
  };
  const full = withAbilities(world.abilities);

  /* Entrar sem requisito e ficar preso: de dentro, só por portas livres e sem habilidade, não se volta ao começo.
     Quem cumpriu um requisito na entrada volta por ela mesmo sem ele (FIELD-B), e por isso fica de fora. */
  if (!broken.length) for (const [mapId, {map}] of places) for (const d of map.doors) {
    const out = places.get(d.to.mapId)?.map.doors.find((o) => o.id === d.to.doorId);
    if (!out || gated(d) || !gated(out) || !full.used.has(mapId + '/' + d.id)) continue;
    const back = explore(places, [{mapId: d.to.mapId, ...out.arrival}], 0, (_, o) => !gated(o)).seen.get(world.start.mapId);
    if (!back || !places.get(world.start.mapId).reach.reached(back, start, 0)) say('door-exit-locked', d.to.mapId, out.id, 'entrada livre em ' + mapId + '/' + d.id, out.arrival);
  }

  /* Com um mapa ilegível no meio, "não se chega" pode ser culpa dele: só se afirma o que não depende disso. */
  for (const [mapId, {map, reach}] of places) {
    const seen = full.seen.get(mapId);
    if (!seen) { if (!broken.length) say('map-unreachable', mapId, null); continue; }
    const shut = broken.length ? [] : map.doors.filter((d) => !full.used.has(mapId + '/' + d.id));
    for (const d of shut) say('door-unreachable', mapId, d.id, null, d.arrival);
    /* Com porta fora de alcance, a área atrás dela é consequência. */
    if (!broken.length && !shut.length) for (const g of clusters(reach.unreachedCells(seen, reach.all))) say('unreachable-area', mapId, null, g.count + ' célula(s)', g.at);

    for (const e of map.entities.filter(isTarget)) {
      const at = {x: e.x, y: e.y};
      const ok = (list) => { const s = withAbilities(list).seen.get(mapId); return !!s && reach.touches(s, e, reach.bitsOf(list)); };
      const declared = [...new Set([...(e.requiresAbility ? [e.requiresAbility] : []), ...(e.expectsAbilities ?? [])])];
      if (!ok(declared)) {
        if (ok(world.abilities)) {
          const one = world.abilities.find((a) => ok([...declared, a]));
          say('target-needs-ability', mapId, e.id, one ? 'precisa de ' + one : 'precisa de mais de uma habilidade', at);
        } else if (!broken.length) say('target-unreachable', mapId, e.id, null, at);
      }
      const dry = withAbilities([]).seen.get(mapId);
      /* Quem já chega a pé não ganha nada pegando por cima da água. */
      if (!e.requiresAbility && dry && !ok([])) {
        const n = reach.acrossAt(dry, e, 0);
        if (n !== undefined) { const p = reach.at(n); say('reach-across-gate', mapId, e.id, 'do pé em ' + p.x + ', ' + p.y, at); }
      }
    }
  }

  /* ---- missões ---- */
  const homes = new Map();
  for (const [mapId, {map}] of places) for (const e of map.entities.filter(isTarget)) homes.set(e.id, [...(homes.get(e.id) ?? []), mapId]);
  for (const [id, list] of homes) if (list.length > 1) say('id-in-two-maps', null, id, list.join(' e '));

  const quests = world.quests ?? [];
  const stepOwners = new Map();
  for (const q of quests) for (const s of q.steps) stepOwners.set(s.id, [...(stepOwners.get(s.id) ?? []), q.id]);
  for (const [mapId, {map}] of places) for (const d of map.doors) for (const s of d.requiresSteps ?? []) {
    const owners = stepOwners.get(s) ?? [];
    if (!owners.length) say('unknown-step', mapId, d.id, s, d.arrival);
    if (owners.length > 1) say('ambiguous-step', mapId, d.id, s + ' em ' + owners.join(' e '), d.arrival);
  }

  let sound = !broken.length;
  for (const q of quests) {
    const uses = [['accept', 'dialogue', q.accept.mapId, [q.accept.targetId]], ...q.steps.map((s) => [s.id, s.type, s.mapId, s.targets]), ['claim', 'dialogue', q.claim.mapId, [q.claim.targetId]]];
    const before = new Set();
    for (const s of q.steps) { for (const r of s.requires) if (!before.has(r)) { say('quest-stuck', s.mapId, q.id + '/' + s.id, 'depende de ' + r + ', que não vem antes dela'); sound = false; } before.add(s.id); }
    for (const [what, type, mapId, targets] of uses) {
      if (broken.includes(mapId)) continue;
      for (const id of targets) {
        const e = entityAt(mapId, id);
        if (!e) { say('quest-target-missing', mapId, q.id + '/' + what, id); sound = false; }
        else if (!e.interactions?.includes(type)) { say('quest-target-type', mapId, q.id + '/' + what, id + ' não oferece ' + type, {x: e.x, y: e.y}); sound = false; }
      }
    }
  }
  /* Joga as missões no papel: com todas as habilidades, mas com os portões abrindo só quando as etapas saem. */
  if (sound && quests.length) {
    const done = new Set();
    for (let grew = true; grew;) {
      grew = false;
      const now = explore(places, seeds, places.get(world.start.mapId).reach.all, (_, d) => (d.requiresSteps ?? []).every((s) => done.has(s)));
      const can = (mapId, id) => { const s = now.seen.get(mapId); const r = places.get(mapId).reach; return !!s && r.touches(s, entityAt(mapId, id), r.all); };
      const mark = (key) => { if (!done.has(key)) { done.add(key); grew = true; } };
      for (const q of quests) {
        const k = (s) => q.id + '/' + s;
        if (can(q.accept.mapId, q.accept.targetId)) mark(k('accept'));
        if (!done.has(k('accept'))) continue;
        for (const s of q.steps) if (s.requires.every((r) => done.has(k(r))) && s.targets.some((t) => can(s.mapId, t))) { mark(k(s.id)); mark(s.id); }
        if (q.steps.every((s) => done.has(k(s.id))) && can(q.claim.mapId, q.claim.targetId)) mark(k('claim'));
      }
    }
    for (const q of quests) {
      const missing = ['accept', ...q.steps.map((s) => s.id), 'claim'].find((s) => !done.has(q.id + '/' + s));
      if (missing) say('quest-stuck', null, q.id, 'para em ' + missing);
    }
  }
  return findings;
}
