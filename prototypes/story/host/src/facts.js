/* O que cada alvo pode fazer andar agora, em quais missões. Lê o catálogo e o view() do motor; não decide progresso.

   A UI e o mundo só dizem {type, targetId}. O mesmo alvo pode servir a várias missões, então é aqui que se descobre quais.
   Ordem: a missão selecionada primeiro, depois a ordem do catálogo. Dentro de uma missão: receber, etapa, aceitar. */
export function createFacts(catalog) {
  const quests = new Map(catalog.quests.map((quest) => [quest.id, quest]));
  const TALK = new Set(['accept', 'claim', 'dialogue']);
  const ordered = (view) => [...view.quests].sort((a, b) => (b.id === view.activeQuestId) - (a.id === view.activeQuestId));
  const at = (place, targetId, mapId) => place.targetId === targetId && place.mapId === mapId;

  function ofQuest(q, targetId, mapId) {
    const quest = quests.get(q.id), mark = {targetId, mapId, questId: q.id, runId: q.runId, stepId: null}, list = [];
    if (q.rewardClaimable && at(quest.claim, targetId, mapId)) list.push({type: 'claim', ...mark});
    if (['accepted', 'active'].includes(q.status) && !q.outdated) {
      const open = new Set(q.steps.filter((step) => step.status === 'available').map((step) => step.id));
      for (const step of quest.steps) if (open.has(step.id) && step.mapId === mapId && step.targets.includes(targetId)) list.push({type: step.type, ...mark, stepId: step.id});
    }
    if (q.acceptable && at(quest.accept, targetId, mapId)) list.push({type: 'accept', ...mark});
    return list;
  }
  return {
    /* [{type, targetId, mapId, questId, runId, stepId}] possíveis neste alvo e neste mapa. stepId é null em aceitar e receber */
    at: (view, targetId, mapId) => ordered(view).flatMap((q) => ofQuest(q, targetId, mapId)),
    /* missões que têm alguma conversa com este alvo, façam algo agora ou não */
    talkers: (view, targetId, mapId) => ordered(view).filter(({id}) => {
      const quest = quests.get(id);
      return at(quest.accept, targetId, mapId) || at(quest.claim, targetId, mapId) || quest.steps.some((step) => step.type === 'dialogue' && step.mapId === mapId && step.targets.includes(targetId));
    }),
    linked: (view, targetId, mapId) => ordered(view).filter(({id}) => quests.get(id).steps.some((step) => step.mapId === mapId && step.targets.includes(targetId))),
    isTalk: (type) => TALK.has(type)
  };
}
