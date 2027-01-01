/* Catálogo declarativo: capítulos, missões, pré-requisitos e recompensas. Só dados, nada daqui é executado.
   Campo desconhecido é erro, para uma regra escrita errada não passar calada. */
import {StoryError, copy, isId, isIdList, isInt, isRecord} from './common.js';

export const STEP_TYPES = ['dialogue', 'inspect', 'collect', 'interact'];
/* decorationUnlock é um desbloqueio permanente, então nunca sai duas vezes. souvenir pode sair por execução. */
export const REWARD_KINDS = ['decorationUnlock', 'souvenir'];
export const LIMITS = {flags: 128, chapters: 32, quests: 64, steps: 24, targets: 8, requires: 16, rewards: 4, text: 160};

const CATALOG = ['schemaVersion', 'id', 'flags', 'chapters', 'quests'];
const CHAPTER = ['id', 'title', 'requires'];
const QUEST = ['id', 'revision', 'kind', 'chapterId', 'title', 'requires', 'repeatPolicy', 'accept', 'steps', 'claim', 'rewards', 'setsFlags'];
const STEP = ['id', 'type', 'targets', 'mapId', 'requires', 'text'];
const REWARD = ['id', 'kind', 'itemId', 'grant'];

const isText = (value) => typeof value === 'string' && value.trim() !== '' && value.length <= LIMITS.text;
const isContact = (value) => isRecord(value, ['targetId', 'mapId']) && isId(value.targetId) && isId(value.mapId);
const isRequires = (value) => isRecord(value, ['quests', 'flags']) && isIdList(value.quests, LIMITS.requires) && isIdList(value.flags, LIMITS.requires);

/* 1ª passada: cada peça tem a forma certa. Só depois disso vale olhar as ligações. */
function checkShapes(catalog, need) {
  if (!need(isRecord(catalog, CATALOG), 'catalog: campos esperados: ' + CATALOG.join(', '))) return;
  need(catalog.schemaVersion === 2, 'schemaVersion: só a versão 2 é conhecida');
  need(isId(catalog.id), 'id: ID inválido');
  need(isIdList(catalog.flags, LIMITS.flags), 'flags: lista de IDs sem repetição');
  const list = (name, max) => need(Array.isArray(catalog[name]) && catalog[name].length <= max, name + ': lista de até ' + max) ? catalog[name] : [];
  const unique = (items, name) => {
    const ids = items.map((item) => (isRecord(item) ? item.id : undefined));
    ids.forEach((id, i) => need(isId(id) && ids.indexOf(id) === i, name + '[' + i + '].id: inválido ou repetido'));
  };

  const chapters = list('chapters', LIMITS.chapters), quests = list('quests', LIMITS.quests);
  need(quests.length > 0, 'quests: precisa de pelo menos uma missão');
  unique(chapters, 'chapters'); unique(quests, 'quests');
  chapters.forEach((chapter, i) => {
    const at = 'chapters[' + i + ']';
    if (!need(isRecord(chapter, CHAPTER), at + ': campos esperados: ' + CHAPTER.join(', '))) return;
    need(isText(chapter.title), at + '.title: texto vazio ou longo demais');
    need(isRequires(chapter.requires), at + '.requires: precisa de quests e flags, sem repetição');
  });
  quests.forEach((quest, i) => checkQuest(quest, 'quests[' + i + ']', need));
}

function checkQuest(quest, at, need) {
  if (!need(isRecord(quest, QUEST), at + ': campos esperados: ' + QUEST.join(', '))) return;
  need(isInt(quest.revision, 1), at + '.revision: inteiro a partir de 1');
  need(['main', 'side'].includes(quest.kind), at + '.kind: "main" ou "side"');
  need(quest.chapterId === null || isId(quest.chapterId), at + '.chapterId: ID ou null');
  need(quest.kind !== 'main' || quest.chapterId !== null, at + '.chapterId: missão principal precisa de capítulo');
  need(isText(quest.title), at + '.title: texto vazio ou longo demais');
  need(isRequires(quest.requires), at + '.requires: precisa de quests e flags, sem repetição');
  need(['once', 'repeatable'].includes(quest.repeatPolicy), at + '.repeatPolicy: "once" ou "repeatable"');
  need(quest.kind !== 'main' || quest.repeatPolicy === 'once', at + '.repeatPolicy: missão principal é sempre "once"');
  need(isContact(quest.accept), at + '.accept: precisa de targetId e mapId');
  need(isContact(quest.claim), at + '.claim: precisa de targetId e mapId');
  need(isIdList(quest.setsFlags, LIMITS.flags), at + '.setsFlags: lista de IDs sem repetição');

  if (need(Array.isArray(quest.rewards) && quest.rewards.length <= LIMITS.rewards, at + '.rewards: lista de até ' + LIMITS.rewards)) {
    const ids = quest.rewards.map((reward) => (isRecord(reward) ? reward.id : undefined));
    quest.rewards.forEach((reward, n) => {
      const here = at + '.rewards[' + n + ']';
      if (!need(isRecord(reward, REWARD), here + ': campos esperados: ' + REWARD.join(', '))) return;
      need(isId(reward.id) && ids.indexOf(reward.id) === n, here + '.id: inválido ou repetido');
      need(REWARD_KINDS.includes(reward.kind), here + '.kind: desconhecido');
      need(isId(reward.itemId), here + '.itemId: ID inválido');
      need(reward.grant === 'once' || (reward.grant === 'perRun' && quest.repeatPolicy === 'repeatable' && reward.kind === 'souvenir'),
        here + '.grant: "once", ou "perRun" só para souvenir de missão "repeatable"');
    });
  }
  if (!need(Array.isArray(quest.steps) && quest.steps.length > 0 && quest.steps.length <= LIMITS.steps, at + '.steps: lista de 1 a ' + LIMITS.steps)) return;
  /* etapa só depende das anteriores: assim não há ciclo nem etapa impossível */
  const before = [];
  quest.steps.forEach((step, n) => {
    const here = at + '.steps[' + n + ']';
    if (!need(isRecord(step, STEP), here + ': campos esperados: ' + STEP.join(', '))) return;
    need(isId(step.id) && !before.includes(step.id), here + '.id: inválido ou repetido');
    need(STEP_TYPES.includes(step.type), here + '.type: só ' + STEP_TYPES.join(', ') + '; visitar um lugar não é etapa');
    need(isIdList(step.targets, LIMITS.targets) && step.targets.length > 0, here + '.targets: lista de IDs sem repetição');
    need(isId(step.mapId), here + '.mapId: ID inválido');
    need(isIdList(step.requires, LIMITS.steps) && step.requires.every((id) => before.includes(id)), here + '.requires: só etapas anteriores, sem repetição');
    need(isText(step.text), here + '.text: texto vazio ou longo demais');
    before.push(step.id);
  });
}

/* 2ª passada: referências, ciclos e a promessa de que a campanha nunca depende de missão opcional. */
function checkLinks({flags, chapters, quests}, need) {
  const byId = new Map(quests.map((quest) => [quest.id, quest])), chapterIds = new Set(chapters.map((chapter) => chapter.id));
  const setters = (flag) => quests.filter((quest) => quest.setsFlags.includes(flag));
  for (const flag of flags) need(setters(flag).length > 0, 'flags: nenhuma missão liga "' + flag + '"');
  for (const {id} of chapters) need(quests.some((quest) => quest.kind === 'main' && quest.chapterId === id), 'capítulo "' + id + '": precisa de uma missão principal');
  for (const quest of quests) {
    need(quest.chapterId === null || chapterIds.has(quest.chapterId), 'missão "' + quest.id + '": capítulo desconhecido "' + quest.chapterId + '"');
    for (const flag of quest.setsFlags) need(flags.includes(flag), 'missão "' + quest.id + '": liga a flag não declarada "' + flag + '"');
  }

  const edges = new Map();
  const link = (node, label, requires, campaign) => {
    for (const id of requires.quests) {
      if (need(byId.has(id), label + ': exige a missão desconhecida "' + id + '"') && campaign) {
        need(byId.get(id).kind === 'main', label + ': a campanha não pode depender da missão opcional "' + id + '"');
      }
    }
    for (const flag of requires.flags) {
      if (need(flags.includes(flag), label + ': exige a flag desconhecida "' + flag + '"') && campaign) {
        need(setters(flag).some((quest) => quest.kind === 'main'), label + ': a flag "' + flag + '" só vem de missão opcional');
      }
    }
    edges.set(node, [...requires.quests, ...requires.flags.flatMap((flag) => setters(flag).map((quest) => quest.id))].map((id) => 'missão ' + id));
  };
  for (const {id, requires} of chapters) link('capítulo ' + id, 'capítulo "' + id + '"', requires, true);
  for (const {id, kind, chapterId, requires} of quests) {
    link('missão ' + id, 'missão "' + id + '"', requires, kind === 'main');
    if (chapterId !== null) edges.get('missão ' + id).push('capítulo ' + chapterId);
  }
  const cycle = findCycle(edges);
  need(!cycle, 'pré-requisitos em ciclo: ' + (cycle || []).join(' → '));
}

function findCycle(edges) {
  const done = new Set(), path = [];
  const visit = (node) => {
    if (path.includes(node)) return [...path.slice(path.indexOf(node)), node];
    if (done.has(node) || !edges.has(node)) return null;
    path.push(node);
    for (const next of edges.get(node)) { const cycle = visit(next); if (cycle) return cycle; }
    path.pop(); done.add(node);
    return null;
  };
  for (const node of edges.keys()) { const cycle = visit(node); if (cycle) return cycle; }
  return null;
}

/* {ok, errors}. Cada erro diz onde está o problema. */
export function validateCatalog(catalog) {
  const errors = [];
  const need = (condition, message) => { if (!condition) errors.push(message); return Boolean(condition); };
  checkShapes(catalog, need);
  if (!errors.length) checkLinks(catalog, need);
  return {ok: errors.length === 0, errors};
}

/* Cópia própria, pronta para consulta: mexer no JSON original depois não muda as regras. */
export function compileCatalog(catalog) {
  const {ok, errors} = validateCatalog(catalog);
  if (!ok) throw new StoryError('invalid-catalog', errors);
  const own = copy(catalog);
  return {
    id: own.id,
    flags: new Set(own.flags),
    chapters: new Map(own.chapters.map((chapter) => [chapter.id, chapter])),
    quests: new Map(own.quests.map((quest) => [quest.id, quest]))
  };
}
