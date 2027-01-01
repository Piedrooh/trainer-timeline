/* O treinador alcança este alvo agora? Lido do mundo na hora da pergunta, sem guardar nada.
   Distância entre os pés em pixels de mundo, no mesmo nível, dentro do mapa e com o caminho livre segundo a física.
   Qualquer dúvida é não. */
export const REACH = 34;

const no = (reason) => ({ok: false, reason});
const foot = ({x, y, level}) => ({x, y, level});
/* a borda de baixo e a da direita já são fora do mapa */
const inside = (map, at) => Boolean(at) && [at.x, at.y, at.level].every(Number.isFinite) && at.x >= 0 && at.y >= 0 && at.x < map.width && at.y < map.height;

/* Onde o treinador está, ou por que ainda não dá para saber. */
export function standing(world, actorId) {
  const state = world.state(), map = world.map();
  if (!state || !map || state.mapId !== map.id || !inside(map, state.actor)) return no('world-not-ready');
  return state.actor.id === actorId ? {ok: true, state, map, mapId: map.id} : no('wrong-actor');
}
/* Permissão de retorno da física (FIELD-B) ativa: só serve para voltar. Nada se alcança e nenhum portão novo abre.
   O campo é opcional no estado; quando existe, só a lista vazia quer dizer "sem retorno". */
export const isReturning = ({state}) => state.returnPermit !== undefined && !(Array.isArray(state.returnPermit) && state.returnPermit.length === 0);

/* Só `true` libera: erro, promessa ou ausência da pergunta contam como parede. `action` diz o que se quer fazer ali,
   porque conversar por cima da água é uma coisa e pegar um item do outro lado é outra. */
function blockage(world, here, target, action) {
  let clear;
  try { clear = world.clearInteractionPath({mapId: here.mapId, from: foot(here.state.actor), to: foot(target), targetId: target.id, action}); } catch { /* sem resposta */ }
  return clear === true ? null : clear === false ? 'path-blocked' : 'path-unverified';
}
function measure(here, target, reach) {
  if (target.level !== here.state.actor.level) return no('wrong-level');
  const distance = Math.hypot(target.x - here.state.actor.x, target.y - here.state.actor.y);
  return distance <= reach ? {ok: true, mapId: here.mapId, target, distance} : no('out-of-range');
}
/* `isHere` é a história: objeto de missão que não devia estar no mapa não se alcança, mesmo que o mundo o mostre por engano */
const around = ({state, map, mapId}, isHere) => [...(state.actors ?? []), ...(map.objects ?? [])].filter((o) => inside(map, o) && isHere(mapId, o.id));

/* {ok, mapId} ou {ok:false, reason}. `abilities` é só o que o jogo confirmou. */
export function reachTarget({world, actorId, targetId, action, abilities, reach, isHere}) {
  const here = standing(world, actorId);
  if (!here.ok) return here;
  if (isReturning(here)) return no('returning');
  const found = around(here, isHere).filter((o) => o.id === targetId);
  if (found.length !== 1) return no('target-not-here');      // dois com o mesmo ID: não dá para saber qual
  const near = measure(here, found[0], reach);
  if (!near.ok) return near;
  const blocked = blockage(world, here, found[0], action);
  if (blocked) return no(blocked);
  const {requiresAbility} = found[0];
  if (requiresAbility !== undefined && requiresAbility !== null && !(Array.isArray(abilities) && abilities.includes(requiresAbility))) return no('ability-missing');
  return near;
}

/* A oferta do alvo mais perto. offer(targetId, mapId) devolve {type, ...} ou null; empate se resolve pelo ID, para não piscar. */
export function nearestOffer({world, actorId, offer, reach, isHere}) {
  const here = standing(world, actorId);
  if (!here.ok || isReturning(here)) return null;
  const near = around(here, isHere).map((o) => measure(here, o, reach)).filter((o) => o.ok).sort((a, b) => a.distance - b.distance || (a.target.id < b.target.id ? -1 : 1));
  for (const {target} of near) {
    const found = offer(target.id, here.mapId);
    if (found && !blockage(world, here, target, found.type)) return found;
  }
  return null;
}
