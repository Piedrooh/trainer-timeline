/* Portões de missão. A física só conhece `requiresSteps`, uma lista de nomes. Com várias missões, o mesmo nome de etapa pode
   existir em duas delas, e uma porta pode pedir uma flag. Por isso cada nome aponta para uma condição declarada
   (conditions.js). Nome sem condição declarada deixa a porta fechada. */
const isNames = (list) => Array.isArray(list) && list.every((name) => typeof name === 'string') && new Set(list).size === list.length;

/* Os nomes que esta porta pede no mapa. [] = porta livre. null = metadado ruim, fica fechada. */
export function doorNames(map, doorId) {
  const found = (map?.doors ?? []).filter((door) => door.id === doorId);
  if (found.length !== 1) return null;
  const [{requiresSteps, requires}] = found;
  if (requires !== undefined) return null;                 // campo antigo, que misturava habilidade e etapa
  return requiresSteps === undefined ? [] : isNames(requiresSteps) ? requiresSteps : null;
}
/* quem pergunta repete o que leu; se não bate com o mapa, um dos dois está velho */
export const sameNames = (asked, names) => isNames(asked) && asked.length === names.length && asked.every((name) => names.includes(name));
