/* Sessão de uma conta. Cada mudança roda inteira dentro da trava: lê o que está salvo, aplica a regra
   sobre isso, grava, confere e só então devolve efeitos. Não existe "salvar este snapshot": uma aba
   atrasada não tem como escrever por cima da história de outra. */
import {StoryError, copy, isId} from './common.js';
import {compileCatalog} from './catalog.js';
import {readEvent, reduce, selectQuest} from './reducer.js';
import {activeQuest, continues, emptyState, isOutdated, lastRun, missingFor, openRun, recordOf} from './state.js';
import {readState, storageKey, withLocks, writeState} from './store.js';
import {V1_PREFIX, v1Problem} from './v1.js';

const refuse = (reason) => ({ok: false, reason, effects: []});

/* Confere quem está pedindo e prepara o catálogo. Usado também pela migração. */
export function prepare({storage, catalog, scope, actorId}) {
  if (!isId(scope)) return {ok: false, reason: 'invalid-scope'};
  if (!isId(actorId)) return {ok: false, reason: 'invalid-id'};
  try {
    return {ok: true, context: {storage, rules: compileCatalog(catalog), scope, actorId}};
  } catch (error) {
    if (error instanceof StoryError) return {ok: false, reason: error.code, errors: error.details};
    throw error;
  }
}

/* O save lido continua o que esta sessão já viu? */
function regression(known, saved) {
  if (!known) return null;
  if (!saved) return 'save-missing';
  if (saved.revision < known.revision) return 'save-rolled-back';
  return continues(known, saved) ? null : 'diverged-snapshot';
}

/* Abre o que a conta tem salvo. Não grava nada e não repete efeito nenhum. */
export function openStory({storage, locks, catalog, scope, actorId} = {}) {
  const ready = prepare({storage, catalog, scope, actorId});
  if (!ready.ok) return ready;
  const {context} = ready, {rules} = context, first = readState(context);
  if (!first.ok) return {ok: false, reason: first.reason};
  let known = first.state, suspended = null;
  /* Se a V1 mudou depois de importada, a V2 fica só para consulta. Fora da trava isto é um aviso; change() confere de novo com ela. */
  const look = (event) => { const reason = v1Problem(context, known, event); suspended = reason === 'v1-changed' ? reason : null; return reason; };
  look();
  const now = () => known || emptyState({campaignId: rules.id, scope, actorId});

  function read() {
    const saved = readState(context);
    const reason = saved.ok ? regression(known, saved.state) : saved.reason;
    if (reason) return {ok: false, reason};
    known = saved.state;
    return saved;
  }
  /* A conta tem, ou teve, um save V1? Então toda mudança segura também a trava dele, sempre V1 antes de V2, como na migração.
     Receber segura as duas sempre: é a hora em que um save V1 recém-criado custaria uma recompensa repetida. */
  function hasV1() {
    try { return Boolean(known && known.imported) || ![null, undefined].includes(storage.getItem(V1_PREFIX + scope)); } catch { return false; }
  }
  const change = (rule, {signal, event, both = hasV1() || (event && event.type === 'claim')}) => withLocks({locks, names: both ? [V1_PREFIX + scope, storageKey(scope)] : [storageKey(scope)], signal}, () => {
    const saved = read();
    if (!saved.ok) return saved;
    /* o save V1 apareceu, ou foi importado, enquanto só a trava da V2 era esperada */
    if (!both && hasV1()) return {again: true};
    const old = look(event);
    if (old) return {ok: false, reason: old};
    const before = now(), result = rule(before);
    if (!result.ok) return result;
    if (result.state === before) return {ok: true, effects: []};
    const problem = writeState(storage, saved.raw, result.state);
    if (problem && problem !== 'already-committed') return {ok: false, reason: problem};
    known = result.state;
    return problem ? {ok: false, reason: problem} : {ok: true, effects: result.effects};
  }).then((result) => (result.again ? change(rule, {signal, event, both: true}) : result.ok ? result : refuse(result.reason)));

  const session = {
    /* ok só quando ESTA chamada gravou. Evento recusado não muda nada e não gasta sequência. */
    async dispatch(raw, {signal} = {}) {
      const {event, reason} = readEvent(raw);
      return event ? change((state) => reduce(rules, state, event), {signal, event}) : refuse(reason);
    },
    selectQuest: async (questId, {signal} = {}) => change((state) => selectQuest(rules, state, questId), {signal}),
    /* Acompanha o que outra aba gravou. Sem efeitos: quem comemora é a aba que gravou. */
    refresh() {
      const {ok, reason} = read();
      if (!ok) return {ok, reason};
      const old = look();
      return old ? {ok: false, reason: old} : {ok};
    },
    snapshot: () => (known ? copy(known) : null),
    view: () => ({...viewOf(rules, now()), suspended})
  };
  return {ok: true, session};
}

/* ---------- o que a tela desenha ---------- */
function questView(rules, state, quest) {
  const record = recordOf(state, quest.id), last = lastRun(record), run = openRun(state, quest.id);
  const chapter = quest.chapterId === null ? null : missingFor(state, rules.chapters.get(quest.chapterId).requires);
  const own = missingFor(state, quest.requires), union = (key) => [...new Set([...(chapter ? chapter[key] : []), ...own[key]])];
  const missing = {quests: union('quests'), flags: union('flags')}, unlocked = !missing.quests.length && !missing.flags.length;
  const outdated = isOutdated(rules, state, quest.id);
  const progress = last && last.questRevision === quest.revision ? last.progress : [], done = new Set(progress.map((item) => item.stepId));
  const ready = Boolean(run && !run.paused && !outdated), complete = progress.length === quest.steps.length;
  const status = run ? (run.paused ? 'paused' : complete ? 'rewardPending' : progress.length ? 'active' : 'accepted')
    : last && last.phase === 'completed' ? 'completed' : !unlocked ? 'locked' : last ? last.phase : 'available';
  return {
    id: quest.id, kind: quest.kind, chapterId: quest.chapterId, title: quest.title, status,
    acceptable: unlocked && !run && !(quest.repeatPolicy === 'once' && record && record.completions > 0),
    missing, outdated,
    runId: last ? last.runId : null,
    nextSequence: last ? last.lastSequence + 1 : 1,
    completions: record ? record.completions : 0,
    steps: quest.steps.map(({id, text, requires}) => ({
      id, text, status: done.has(id) ? 'done' : run && !outdated && requires.every((item) => done.has(item)) ? 'available' : 'locked'
    })),
    rewardClaimable: ready && complete,
    rewardClaimed: Boolean(last && last.phase === 'completed')
  };
}

function viewOf(rules, state) {
  const quests = [...rules.quests.values()].map((quest) => questView(rules, state, quest));
  const chapters = [...rules.chapters.values()].map(({id, title, requires}) => {
    const missing = missingFor(state, requires), main = quests.filter((quest) => quest.chapterId === id && quest.kind === 'main');
    const status = missing.quests.length || missing.flags.length ? 'locked' : main.every((quest) => quest.completions) ? 'completed' : 'available';
    return {id, title, status, missing};
  });
  return {revision: state.revision, activeQuestId: activeQuest(rules, state), flags: state.flags.map((flag) => flag.flagId), chapters, quests};
}
