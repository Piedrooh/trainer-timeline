/* A história vista pelo mundo: missões, flags e o que cada requisito de porta quer dizer. Só lê; quem manda é o conteúdo da história.
   Nomes de etapa se repetem entre missões, então toda referência a etapa leva a missão junto: missao/etapa. */
const STATUS = ['locked', 'available', 'accepted', 'active', 'paused', 'rewardPending', 'completed', 'abandoned'];
const SHAPES = ['flagId', 'questId', 'questId,stepId', 'questId,status'];

export const questsOf = ({world, story}) => story?.quests ?? world.quests ?? [];

const twice = (list) => [...new Set(list.filter((v, i) => list.indexOf(v) !== i))];

/* IDs repetidos entre missões e dentro de cada uma. O mesmo nome de etapa em duas missões pode. */
export function checkQuestIds(quests, say) {
  for (const id of twice(quests.map((q) => q.id))) say('duplicate-id', null, 'quests', id);
  for (const q of quests) for (const id of twice(q.steps.map((s) => s.id))) say('duplicate-id', null, q.id, 'etapa ' + id);
}

/* O que está errado numa condição, ou null. Mesma regra da STORY-C: ela recusa a montagem nos mesmos casos. */
function conditionProblem(need, quests, flags) {
  const {not, ...rest} = need;
  const shape = Object.keys(rest).sort().join();
  if (!SHAPES.includes(shape)) return 'forma ' + (shape || 'vazia');
  if (need.flagId !== undefined) return flags.includes(need.flagId) ? null : 'flag ' + need.flagId;
  const quest = quests.find((q) => q.id === need.questId);
  if (!quest) return 'missão ' + need.questId;
  return need.stepId === undefined || quest.steps.some((s) => s.id === need.stepId) ? null : 'etapa ' + need.questId + '/' + need.stepId;
}

/* Uma lista exige tudo ao mesmo tempo. Aqui só se recusa o que é impossível à primeira vista: a mesma condição com e sem `not`, ou
   estados da mesma missão que não se cruzam. Não é prova geral: outras combinações impossíveis ainda passam. Devolve o motivo, ou null. */
export function contradiction(list) {
  const wanted = new Map();
  const left = new Map();
  for (const {flagId, questId, stepId, status, not = false} of list) {
    if (status) {
      const now = (left.get(questId) ?? STATUS).filter((s) => status.includes(s) !== not);
      if (!now.length) return 'nenhum estado de ' + questId + ' serve a todas as condições';
      left.set(questId, now);
      continue;
    }
    const key = flagId ? 'flag ' + flagId : stepId ? 'etapa ' + questId + '/' + stepId : 'missão ' + questId;
    if (wanted.has(key) && wanted.get(key) !== not) return key + ' pedida com e sem not';
    wanted.set(key, not);
  }
  return null;
}

export function checkReferences({story, quests}, say) {
  const flags = story?.flags ?? [];
  for (const q of quests) {
    for (const id of q.requires?.quests ?? []) if (!quests.some((o) => o.id === id)) say('requirement-ref', null, q.id + '.requires', 'missão ' + id);
    for (const id of [...(q.requires?.flags ?? []), ...(q.setsFlags ?? [])]) if (!flags.includes(id)) say('requirement-ref', null, q.id, 'flag ' + id);
  }
  const sets = new Set(quests.flatMap((q) => q.setsFlags ?? []));
  for (const id of flags) if (!sets.has(id)) say('requirement-ref', null, 'flags', 'nenhuma missão liga ' + id);
  for (const [name, list] of Object.entries(story?.requirements ?? {})) {
    const problems = list.map((need) => conditionProblem(need, quests, flags));
    problems.forEach((problem, i) => { if (problem) say('requirement-ref', null, 'requirements.' + name + '[' + i + ']', problem); });
    const clash = problems.some(Boolean) ? null : contradiction(list);
    if (clash) say('requirement-impossible', null, 'requirements.' + name, clash);
  }
}

/* O nome que uma porta pede. Com a tabela, só vale o que está nela. Sem a tabela, vale o ID de uma etapa que só uma missão tenha. */
export function checkGate(name, {story, quests}) {
  if (story) return Object.hasOwn(story.requirements, name) ? null : ['gate-undefined', name];
  const owners = quests.filter((q) => q.steps.some((s) => s.id === name)).map((q) => q.id);
  return !owners.length ? ['unknown-step', name] : owners.length > 1 ? ['ambiguous-step', name + ' em ' + owners.join(' e ')] : null;
}

/* O progresso no papel: só cresce. `not` conta como possível, porque no começo da história ele vale. */
export function createProgress({story, quests}) {
  const done = new Set();
  const key = (questId, what) => questId + '/' + what;
  const has = (questId, what) => done.has(key(questId, what));
  const flagOn = (id) => quests.some((q) => q.setsFlags?.includes(id) && has(q.id, '#claim'));
  const unlocked = (q) => (q.requires?.quests ?? []).every((id) => has(id, '#claim')) && (q.requires?.flags ?? []).every(flagOn);
  const stages = {
    locked: () => true, available: unlocked, completed: (q) => has(q.id, '#claim'),
    accepted: (q) => has(q.id, '#accept'), active: (q) => has(q.id, '#accept'), paused: (q) => has(q.id, '#accept'), abandoned: (q) => has(q.id, '#accept'),
    rewardPending: (q) => has(q.id, '#accept') && q.steps.every((s) => has(q.id, s.id))
  };
  function holds({flagId, questId, stepId, status, not}) {
    if (not) return true;
    if (flagId) return flagOn(flagId);
    if (status) { const q = quests.find((o) => o.id === questId); return status.some((s) => stages[s](q)); }
    return has(questId, stepId ?? '#claim');
  }
  const opens = (name) => (story ? Object.hasOwn(story.requirements, name) && story.requirements[name].every(holds) : quests.some((q) => has(q.id, name)));
  return {has, unlocked, opens, mark: (questId, what) => !has(questId, what) && !!done.add(key(questId, what))};
}
