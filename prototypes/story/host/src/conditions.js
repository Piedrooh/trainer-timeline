/* Uma língua só para tudo o que depende do progresso: falas, quem está no mapa, eventos de entrada e portões.
   Só lê o view() do motor, que já é o save. Nada aqui guarda estado: a mesma história dá sempre a mesma resposta.

     {flagId}                    flag da história ligada
     {questId}                   missão concluída pelo menos uma vez
     {questId, stepId}           etapa feita na tentativa atual, ou na que concluiu a missão
     {questId, status: [...]}    missão em um destes estados do motor
     qualquer uma com not: true  o contrário

   Dentro do texto de uma missão, questId pode faltar: vale a própria. `when` é uma lista, e todas precisam valer.
   Variantes são listas em ordem: a primeira que vale vence, e a última costuma não ter `when`. */
const STATUS = new Set(['locked', 'available', 'accepted', 'active', 'paused', 'rewardPending', 'completed', 'abandoned']);
const SHAPES = ['flagId', 'questId', 'questId,stepId', 'questId,status'];

/* missão largada não conta mais como feita: o motor guarda as etapas dela só como histórico */
export const doneSteps = (q) => new Set(q.status === 'abandoned' ? [] : q.steps.filter((step) => step.status === 'done').map((step) => step.id));

export function createConditions(catalog) {
  const quests = new Map(catalog.quests.map((quest) => [quest.id, quest]));
  const whole = (need, own) => (own && !need.flagId && !need.questId ? {questId: own, ...need} : need);

  function holds(view, need, own) {
    const {flagId, questId, stepId, status, not = false} = whole(need, own), q = view.quests.find((item) => item.id === questId);
    const yes = flagId ? view.flags.includes(flagId) : status ? status.includes(q.status) : stepId ? doneSteps(q).has(stepId) : q.completions > 0;
    return yes !== not;
  }
  /* sem save legível (view null), só vale o que não depende de progresso */
  const all = (view, when = [], own = null) => when.length === 0 || (view !== null && when.every((need) => holds(view, need, own)));

  function fits(raw, own) {
    if (raw === null || typeof raw !== 'object' || ![undefined, true].includes(raw.not)) return false;
    const {not, ...need} = whole(raw, own), {flagId, questId, stepId, status} = need;
    if (!SHAPES.includes(Object.keys(need).sort().join())) return false;
    if (flagId !== undefined) return catalog.flags.includes(flagId);
    return quests.has(questId) && (stepId === undefined || quests.get(questId).steps.some((step) => step.id === stepId)) &&
      (status === undefined || (Array.isArray(status) && status.length > 0 && status.every((item) => STATUS.has(item))));
  }
  return {
    all,
    pick: (view, variants = [], own = null) => variants.find((variant) => all(view, variant.when, own)) ?? null,
    /* Conferido na montagem: um ID errado seria uma porta fechada ou uma pessoa sumida para sempre. */
    check: (when, own = null) => when === undefined || (Array.isArray(when) && when.every((need) => fits(need, own)))
  };
}
