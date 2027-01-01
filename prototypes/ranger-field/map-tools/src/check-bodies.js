/* Os corpos que cada mapa exige: porta, gatilho, ponto seguro, corredor, alvo e habilidade, cada um com o tamanho daquele corpo.
   O mapa diz quem precisa passar por ele. Quem ele não pede não é conferido, e ninguém é encolhido para caber.
   Aqui só entra o que o corpo muda: o que já está errado para o treinador sai em check-map.js e check-world.js, uma vez só. */
import {explore, gated} from './check-world.js';
import {finding} from './codes.js';
import {createReach, MAX_POINTS, meshSize, pointsText} from './reach.js';

const isTarget = (e) => e.role !== 'scenery' && e.interactions?.length > 0;
const list = (names) => names.join(', ');

/* earlier: os avisos já dados para o treinador. summary recebe uma linha por corpo e mapa. */
export function checkBodies(world, places, allIds, earlier, summary = [], maxPoints = MAX_POINTS) {
  const findings = [];
  const say = (code, mapId, where, detail, at) => { findings.push(finding(code, mapId, where, detail, at)); };
  const told = (code, mapId, where) => earlier.some((f) => f.code === code && f.mapId === mapId && f.where === where);
  const bodies = new Map((world.bodies ?? []).map((b) => [b.id, b]));

  /* ---- nomes ---- */
  for (const [id, b] of bodies) if (b.start) {
    const home = places.get(b.start.mapId)?.map;
    if (!allIds.has(b.start.mapId) || (home && !home.safePoints.some((p) => p.id === b.start.safePointId))) say('body-ref', null, 'bodies.' + id, 'começo em ' + b.start.mapId + '/' + b.start.safePointId);
  }
  for (const [mapId, {map}] of places) for (const ask of map.bodies ?? []) {
    if (!bodies.has(ask.id)) say('body-ref', mapId, ask.id, 'corpo que o mundo não declara');
    for (const d of ask.doors ?? []) if (!map.doors.some((q) => q.id === d)) say('body-ref', mapId, ask.id, 'porta ' + d);
    for (const t of ask.targets ?? []) if (!map.entities.some((e) => e.id === t && isTarget(e))) say('body-ref', mapId, ask.id, 'alvo ' + t);
  }
  if (findings.length) return findings;

  for (const body of bodies.values()) {
    const asks = new Map([...places].flatMap(([id, {map}]) => { const a = map.bodies?.find((q) => q.id === body.id); return a ? [[id, a]] : []; }));
    if (!asks.size) continue;
    /* As malhas de um corpo ficam todas na memória ao mesmo tempo. A conta vem antes de criar a primeira. */
    const sizes = [...asks.keys()].map((id) => [id, meshSize(places.get(id).map, world, body)]).sort((a, b) => b[1] - a[1]);
    const total = sizes.reduce((n, q) => n + q[1], 0);
    if (total > maxPoints) { say('too-big', sizes[0][0], body.id, 'este corpo pede ' + pointsText(total) + ' em ' + sizes.length + ' mapa(s), e cabem ' + pointsText(maxPoints)); continue; }
    const mine = new Map([...asks.keys()].map((id) => { const p = places.get(id); return [id, {map: p.map, model: p.model, reach: createReach(p.model, world, body)}]; }));
    const foot = new Map([...asks.keys()].map((id) => [id, places.get(id)]));
    const lists = (mapId, doorId) => asks.has(mapId) && (!asks.get(mapId).doors || asks.get(mapId).doors.includes(doorId));
    /* O corpo usa uma porta quando os dois lados dela o pedem. */
    const uses = (mapId, d) => lists(mapId, d.id) && lists(d.to.mapId, d.to.doorId);

    /* ---- portas e pontos seguros, um a um ---- */
    const shut = new Set();
    let explained = false;
    for (const [mapId, {map, reach}] of mine) {
      for (const d of map.doors.filter((q) => lists(mapId, q.id))) {
        const at = d.arrival;
        if (!uses(mapId, d)) {
          if (asks.get(mapId).doors) { explained = true; if (places.has(d.to.mapId)) say('body-door-one-sided', mapId, body.id + '/' + d.id, d.to.mapId + ' não pede ' + body.id + (asks.has(d.to.mapId) ? ' na porta ' + d.to.doorId : ''), at); }
          else if (places.has(d.to.mapId) && !asks.has(d.to.mapId)) say('body-door-skipped', mapId, body.id + '/' + d.id, d.to.mapId + ' não pede ' + body.id, at);
          continue;
        }
        if (!reach.fits(at, 0)) { shut.add(mapId + '/' + d.id); if (!told('door-arrival-blocked', mapId, d.id)) say('body-arrival-blocked', mapId, body.id + '/' + d.id, null, at); }
        else if (!reach.pushes(d, 0)) { shut.add(mapId + '/' + d.id); if (!told('door-not-pushable', mapId, d.id)) say('body-door-unusable', mapId, body.id + '/' + d.id, null, at); }
      }
      const exits = map.doors.filter((d) => uses(mapId, d) && !gated(d));
      for (const p of map.safePoints) {
        const at = {x: p.x, y: p.y};
        if (!reach.fits(p, 0)) { if (!told('safe-point-blocked', mapId, p.id)) say('body-safe-point-blocked', mapId, body.id + '/' + p.id, null, at); continue; }
        if (told('safe-point-isolated', mapId, p.id)) continue;
        const seen = reach.blank();
        reach.flood(seen, p, 0);
        if (exits.length ? exits.some((d) => reach.touchesDoor(seen, d, 0)) : reach.nearMain(seen, p)) continue;
        /* Se a porta que o treinador usaria já foi acusada, "não chega a ela" seria a mesma notícia duas vezes. */
        const base = foot.get(mapId).reach;
        const footSeen = base.blank();
        base.flood(footSeen, p, 0);
        if (exits.some((d) => shut.has(mapId + '/' + d.id) && base.touchesDoor(footSeen, d, 0))) continue;
        say('body-route-broken', mapId, body.id + '/' + p.id, exits.length ? 'não chega sem habilidade a ' + list(exits.map((d) => d.id)) : 'fica preso num canto do mapa', at);
      }
    }

    /* ---- aonde o corpo chega ---- */
    const home = body.start ?? world.start;
    const start = mine.get(home.mapId)?.map.safePoints.find((p) => p.id === home.safePointId);
    /* Um mapa ilegível ou um começo ruim já têm os próprios erros, e "não se chega" poderia ser culpa deles. */
    if ([...allIds].some((id) => !places.has(id))) continue;
    if (!asks.has(home.mapId)) { say('body-map-unreachable', home.mapId, body.id, 'o corpo começa aqui, e este mapa não o pede'); continue; }
    if (!start || !mine.get(home.mapId).reach.fits(start, 0)) continue;
    const seeds = [{mapId: home.mapId, x: start.x, y: start.y}];
    const walker = (where) => {
      const cache = new Map();
      const any = where.get(home.mapId).reach;
      return (abilities, free) => {
        const key = [...abilities].sort().join() + (free ? '+' : '');
        if (!cache.has(key)) cache.set(key, explore(where, seeds, any.bitsOf(abilities), (mapId, d) => uses(mapId, d) && (free || !d.requiresAbility || abilities.includes(d.requiresAbility))));
        return cache.get(key);
      };
    };
    const [walk, footWalk] = [walker(mine), walker(foot)];
    const full = walk(world.abilities, true);

    /* Entrada livre e saída trancada: a outra saída que o treinador usa serve também para este corpo? */
    for (const [mapId, {map}] of mine) for (const d of map.doors) {
      if (!uses(mapId, d) || gated(d) || !full.used.has(mapId + '/' + d.id)) continue;
      const out = mine.get(d.to.mapId).map.doors.find((o) => o.id === d.to.doorId);
      if (!out || !gated(out) || told('door-exit-locked', d.to.mapId, out.id)) continue;
      const back = explore(mine, [{mapId: d.to.mapId, ...out.arrival}], 0, (id, o) => uses(id, o) && !gated(o)).seen.get(home.mapId);
      if (!back || !mine.get(home.mapId).reach.reached(back, start, 0)) say('body-route-broken', d.to.mapId, body.id + '/' + out.id, 'entrou por ' + mapId + '/' + d.id + ' e não tem volta livre', out.arrival);
    }

    /* Uma porta já acusada explica o mapa que ficou atrás dela. */
    if (shut.size) explained = true;
    const unseen = [];
    for (const [mapId, {map, reach}] of mine) {
      const seen = full.seen.get(mapId);
      const row = {bodyId: body.id, mapId, doors: [], targets: [], missed: []};
      summary.push(row);
      if (!seen) {
        unseen.push(mapId);
        row.missed.push(...map.entities.filter(isTarget).map((e) => e.id));
        continue;
      }
      const base = foot.get(mapId).reach;
      const needed = new Map();
      /* Tira uma habilidade por vez: sobra só o que o caminho pede. */
      const needs = (works) => world.abilities.reduce((left, a) => { const less = left.filter((q) => q !== a); return works(less) ? less : left; }, world.abilities);
      const compare = (id, mineWorks, footWorks, said) => {
        if (!mineWorks(world.abilities) || !footWorks(world.abilities)) return;
        const more = needs(mineWorks).filter((a) => !said.includes(a) && !needs(footWorks).includes(a));
        if (more.length) needed.set(more.join(' e '), [...(needed.get(more.join(' e ')) ?? []), id]);
      };
      const said = map.expectsAbilities ?? [];

      for (const d of map.doors.filter((q) => uses(mapId, q))) {
        if (shut.has(mapId + '/' + d.id)) continue;
        if (!full.used.has(mapId + '/' + d.id)) { explained = true; if (!told('door-unreachable', mapId, d.id) && !shut.has(d.to.mapId + '/' + d.to.doorId)) say('body-door-unreachable', mapId, body.id + '/' + d.id, null, d.arrival); continue; }
        row.doors.push(d.id);
        const at = (go, r) => (abilities) => { const s = go(abilities, false).seen.get(mapId); return !!s && r.touchesDoor(s, d, r.bitsOf(abilities)); };
        compare(d.id, at(walk, reach), at(footWalk, base), said);
      }

      const wanted = asks.get(mapId).targets;
      for (const e of map.entities.filter(isTarget)) {
        if (reach.touches(seen, e, reach.all)) {
          row.targets.push(e.id);
          const at = (go, r) => (abilities) => { const s = go(abilities, false).seen.get(mapId); return !!s && r.touches(s, e, r.bitsOf(abilities)); };
          if (!wanted || wanted.includes(e.id)) compare(e.id, at(walk, reach), at(footWalk, base), [...said, ...(e.requiresAbility ? [e.requiresAbility] : []), ...(e.expectsAbilities ?? [])]);
        } else if (wanted?.includes(e.id)) {
          row.missed.push(e.id);
          if (!told('target-unreachable', mapId, e.id)) say('body-target-unreachable', mapId, body.id + '/' + e.id, null, {x: e.x, y: e.y});
        } else if (!told('target-unreachable', mapId, e.id)) row.missed.push(e.id);
      }
      if (!wanted && row.missed.length) say('body-target-missed', mapId, body.id, list(row.missed));
      for (const [more, ids] of needed) say('body-needs-ability', mapId, body.id, 'precisa de ' + more + ' para chegar a ' + list(ids) + ', e o treinador não');

      /* Corredor: dois lugares a que o corpo chega, que o treinador liga por dentro do mapa e o corpo só por fora. */
      const spots = [...map.doors.filter((d) => uses(mapId, d) && !shut.has(mapId + '/' + d.id)).map((d) => ({id: d.id, ...d.arrival})), ...map.safePoints].filter((p) => reach.reached(seen, p, reach.all));
      const joined = (r, p) => { const s = r.blank(); r.flood(s, p, r.all); return (q) => r.reached(s, q, r.all); };
      const split = [];
      const grouped = new Set();
      spots.forEach((p, i) => {
        if (grouped.has(p.id)) return;
        const [wide, thin] = [joined(reach, p), joined(base, p)];
        for (const q of spots.slice(i + 1)) if (wide(q)) grouped.add(q.id); else if (!grouped.has(q.id) && thin(q)) split.push(p.id + ' e ' + q.id);
      });
      if (split.length) say('body-path-split', mapId, body.id, list(split));
    }
    if (!explained) for (const mapId of unseen) if (!told('map-unreachable', mapId, null)) say('body-map-unreachable', mapId, body.id);
  }
  return findings;
}
