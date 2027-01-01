/* O que uma porta pede, lido do mapa de verdade. Só metadado: quem sabe da conta e do progresso é o host.
   requiresSteps: etapas da missão, conferidas aqui. requiresAbility: habilidade de campo, conferida pela física. */
const isList = (list) => Array.isArray(list) && list.every((id) => typeof id === 'string') && new Set(list).size === list.length;
const asks = (value) => value !== undefined && !(Array.isArray(value) && !value.length);

/* [] = porta sem requisito de missão, sempre livre. null = não dá para confiar: fica fechada. */
export function stepsOf(map, doorId) {
  const found = (map?.doors ?? []).filter((d) => d.id === doorId);
  if (!found.length) return null;
  const restricted = found.filter((d) => asks(d.requires) || asks(d.requiresSteps));
  if (!restricted.length) return [];
  /* `requires` é o campo antigo, que misturava habilidade com etapa */
  const [door] = restricted;
  if (found.length > 1 || asks(door.requires) || !isList(door.requiresSteps)) return null;
  return door.requiresSteps;
}

/* quem pergunta repete o requisito que leu; se não bate com o mapa, um dos dois está velho */
export function sameSteps(asked, steps) {
  return isList(asked) && asked.length === steps.length && asked.every((id) => steps.includes(id));
}
