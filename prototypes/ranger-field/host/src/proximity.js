/* Quem está ao alcance do treinador, lido do mundo na hora da pergunta. Não guarda nada e não muda o mundo.
   Distância entre os pés, em pixels de mundo, no mesmo nível. Oclusão é visual e não entra aqui. */
export const REACH = 34;

const no = (reason) => ({ok: false, reason});
const placed = (o) => !!o && [o.x, o.y, o.level].every(Number.isFinite);

/* Onde o treinador está, ou por que ainda não dá para saber. */
function standing(world, actorId) {
  const state = world.state(), map = world.map();
  if (!state || !map || state.mapId !== map.id || !placed(state.actor)) return no('world-not-ready');
  if (state.actor.id !== actorId) return no('wrong-actor');
  return {ok: true, state, map};
}
function measure(here, target, reach) {
  if (target.level !== here.state.actor.level) return no('wrong-level');
  const distance = Math.hypot(target.x - here.state.actor.x, target.y - here.state.actor.y);
  return distance <= reach ? {ok: true, mapId: here.map.id, target, distance} : no('out-of-range');
}
const inMap = (here) => [...(here.state.actors ?? []), ...(here.map.objects ?? [])].filter(placed);

/* {ok, mapId, target, distance} ou {ok:false, reason}. `abilities` é a lista confirmada pelo jogo, e só conta quando o alvo pede
   uma: poder nadar de volta, por exemplo, não é ter a habilidade. */
export function locateTarget({world, actorId, targetId, abilities = [], reach = REACH}) {
  const here = standing(world, actorId);
  if (!here.ok) return here;
  const target = inMap(here).find((o) => o.id === targetId);
  if (!target) return no('target-not-here');
  const found = measure(here, target, reach);
  if (found.ok && target.ability && !abilities.includes(target.ability)) return no('ability-missing');
  return found;
}

/* O alvo mais perto entre os que accept(id) aceita; empate se resolve pelo id, para não piscar entre dois. */
export function nearestTarget({world, actorId, accept, reach = REACH}) {
  const here = standing(world, actorId);
  if (!here.ok) return null;
  return inMap(here).map((o) => measure(here, o, reach)).filter((m) => m.ok)
    .sort((a, b) => a.distance - b.distance || (a.target.id < b.target.id ? -1 : 1))
    .find((m) => accept(m.target.id)) ?? null;
}
