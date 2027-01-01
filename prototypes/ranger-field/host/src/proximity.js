/* Quem está ao alcance do treinador, lido do mundo na hora da pergunta. Não guarda nada e não muda o mundo.
   Distância entre os pés, em pixels de mundo, no mesmo nível, e com o caminho livre segundo a física do mundo.
   Oclusão é visual e não entra aqui. */
export const REACH = 34;

const no = (reason) => ({ok: false, reason});
const placed = (o) => !!o && [o.x, o.y, o.level].every(Number.isFinite);
const foot = ({x, y, level}) => ({x, y, level});

/* Onde o treinador está, ou por que ainda não dá para saber. */
export function standing(world, actorId) {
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
/* Há parede entre os pés? Quem responde é a física. Só `true` libera: sem resposta, ninguém alcança. */
function blockage(world, here, target) {
  let clear;
  try { clear = world.clearInteractionPath({mapId: here.map.id, from: foot(here.state.actor), to: foot(target), targetId: target.id}); } catch { /* sem a pergunta ou sem resposta */ }
  return clear === true ? null : clear === false ? 'path-blocked' : 'path-unverified';
}
const inMap = (here) => [...(here.state.actors ?? []), ...(here.map.objects ?? [])].filter(placed);

/* {ok, mapId, target, distance} ou {ok:false, reason}. `abilities` é a lista confirmada pelo jogo, e só conta quando o alvo pede
   uma: a permissão de retorno da física, por exemplo, não é ter a habilidade. */
export function locateTarget({world, actorId, targetId, abilities = [], reach = REACH}) {
  const here = standing(world, actorId);
  if (!here.ok) return here;
  const target = inMap(here).find((o) => o.id === targetId);
  if (!target) return no('target-not-here');
  const found = measure(here, target, reach);
  if (!found.ok) return found;
  const blocked = blockage(world, here, target);
  if (blocked) return no(blocked);
  if (target.requiresAbility !== undefined && !(Array.isArray(abilities) && abilities.includes(target.requiresAbility))) return no('ability-missing');
  return found;
}

/* O alvo mais perto entre os que accept(id) aceita e que se alcança; empate se resolve pelo id, para não piscar entre dois. */
export function nearestTarget({world, actorId, accept, reach = REACH}) {
  const here = standing(world, actorId);
  if (!here.ok) return null;
  return inMap(here).map((o) => measure(here, o, reach)).filter((m) => m.ok)
    .sort((a, b) => a.distance - b.distance || (a.target.id < b.target.id ? -1 : 1))
    .find((m) => accept(m.target.id) && !blockage(world, here, m.target)) ?? null;
}
