/* Onde cada etapa acontece. O journal() da STORY-C não traz região, e ela é dado do catálogo, não progresso: por isso vem
   numa tabela à parte, só de leitura. `maps` é {mapId: {name, thumb?, scene?, at?}}; mapa sem nome aparece sem região. */
export function placesFromCatalog(catalog, maps = {}) {
  const quests = {};
  for (const q of catalog.quests) quests[q.id] = {claim: q.claim.mapId, steps: Object.fromEntries(q.steps.map((s) => [s.id, s.mapId]))};
  return {maps, quests};
}
