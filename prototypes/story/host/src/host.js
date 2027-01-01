/* O host fica entre o mundo, o motor de história (STORY-B) e a UI (D03).

   A UI e o mundo mandam intenção {type, targetId}. O host descobre de qual missão se trata, confere conta, execução, mapa,
   nível, distância, caminho, habilidade e estado, e só então monta o envelope. Tudo é conferido outra vez com a trava da
   conta na mão (locks.js), contra o fato original: o mesmo mapa, alvo, ação, etapa, missão, sessão e execução. Quem grava é o
   motor. A recompensa só é anunciada quando ESTA ação recebeu rewardGranted.

   `me` é uma montagem: uma conta, uma UI, uma sessão. Trocou a conta, ela é desfeita, e o que ainda vier dela é descartado.
   Quem só pergunta (scene, journal, zone, status) confere a conta antes de responder; quem monta de novo é o quadro ou o sync. */
import {storyProblem, fenceKey} from './fence.js';
import {createFacts} from './facts.js';
import {doorNames, sameNames} from './gate.js';
import {createGuard} from './locks.js';
import {REACH, isReturning, nearestOffer, reachTarget, standing} from './reach.js';
import {createScript} from './script.js';

const CONTROL = new Set(['pause', 'resume', 'abandon']);
const PHYSICAL = new Set(['inspect', 'collect', 'interact']);
const RUNNING = new Set(['accepted', 'active', 'rewardPending']);
const STILL = {dx: 0, dy: 0};
/* motivo → aviso na tela. Motivo sem aviso fica só no resultado da ação. */
const NOTICE = {
  'out-of-range': 'out-of-range', 'target-not-here': 'out-of-range', 'map-changed': 'out-of-range', 'wrong-level': 'out-of-range',
  'path-blocked': 'path-blocked', 'path-unverified': 'path-blocked', 'returning': 'path-blocked', 'ability-missing': 'ability-missing',
  'write-failed': 'not-saved', 'write-unconfirmed': 'not-saved', 'storage-unavailable': 'not-saved', 'lock-aborted': 'not-saved', 'host-error': 'not-saved',
  'write-conflict': 'saved-elsewhere', 'stale-sequence': 'saved-elsewhere', 'sequence-gap': 'saved-elsewhere', 'run-changed': 'saved-elsewhere', 'step-changed': 'saved-elsewhere', 'not-eligible': 'saved-elsewhere',
  'already-committed': 'already-saved', 'lock-unavailable': 'no-lock'
};

const refuse = (reason) => ({ok: false, reason, effects: []});
const stops = (mode) => mode === 'fala' || mode === 'ganho';
const samePerson = (a, b) => (a && b ? a.scope === b.scope && a.actorId === b.actorId : !a && !b);
const sameIntent = (a, b) => Boolean(a && b) && a.type === b.type && a.targetId === b.targetId;

export function createStoryHost({
  story, mountQuestUI, catalog: given, content, scenes, zones, requirements, root, world, input, storage, locks, identity, abilities = () => [],
  reach = REACH, lockWaitMs = 5000, newId = (prefix) => prefix + '-' + crypto.randomUUID(), onOutcome = null, report = (error) => console.error(error)
}) {
  const catalog = structuredClone(given), checked = story.validateCatalog(catalog);
  const script = checked.ok ? createScript(catalog, {content, scenes, zones, requirements}) : checked;
  if (script.errors.length) throw new TypeError('createStoryHost: ' + script.errors.join('; '));
  const facts = createFacts(catalog);

  let m = null, alive = true, count = 0;
  const unbind = [];

  /* ---------- conta e montagem ---------- */
  function person() {
    const who = identity();
    return who && typeof who.scope === 'string' && typeof who.actorId === 'string' ? {scope: who.scope, actorId: who.actorId} : null;
  }
  /* A conta pode jogar a V2 agora? Lê o corte e o save. null quando pode; senão, o motivo. */
  function probe(me) {
    const {scope, actorId, guard} = me, closed = storyProblem({storage, scope, legacyKey: story.V1_PREFIX + scope});
    if (closed) return closed;
    if (!me.session) {
      const opened = story.openStory({storage, locks: guard, catalog, scope, actorId});
      if (!opened.ok) return opened.reason;
      me.session = opened.session;
    }
    const {ok, reason} = me.session.refresh();
    if (ok) me.view = me.session.view();
    return ok ? null : reason;
  }
  /* Acompanha o que está salvo. Uma leitura que falhou não apaga a tela: cada ação confere tudo de novo de qualquer jeito. */
  function follow(me) {
    const reason = probe(me), blocked = reason === 'storage-unavailable' && me.view ? me.blocked : reason;
    if (blocked && blocked !== me.blocked) warn(me, /^(cutover|legacy|fence|v1)-/.test(blocked) ? 'suspended' : 'unreadable');
    me.blocked = blocked;
  }
  function stopMoving() { input.clear(); world.stop?.(); }
  function unmount() {
    const old = m;
    if (!old) return;
    m = null;                                              // daqui em diante, nada da montagem velha é aceito
    old.cancel?.();
    old.ui.destroy();
    input.lock(false);
    stopMoving();
  }
  function mount(who) {
    unmount();
    if (!who) return;
    const {scope} = who;
    const me = m = {
      ...who, id: scope + ':m' + (++count), guard: createGuard({locks, legacyKey: story.V1_PREFIX + scope, storyKey: story.storageKey(scope)}),
      session: null, view: null, blocked: null,            // motor, último view dele, e por que a conta está parada
      cancel: null, mode: 'livre', dialogue: null, answered: null, notice: null, paused: null, zones: new Set(),
      offer: null, hud: null, drawn: null, ui: null        // o que está na tela: o botão, a missão e a versão desenhada
    };
    follow(me);
    me.ui = mountQuestUI(root, {onIntent: (intent) => fromUI(me, intent), onModalChange: (change) => modal(me, change)});
    draw(me);
  }
  /* true quando a conta em uso continua sendo a da montagem; senão, monta de novo para a conta certa */
  function samePlayer() {
    const who = person();
    if (samePerson(who, m)) return true;
    mount(who);
    return false;
  }
  /* A montagem, se a conta e o ator em uso ainda são os dela; senão null, e quem pergunta recebe a resposta vazia. Não monta
     nada: o mundo chama scene() no meio do desenho, e montar ali daria a volta. */
  const mine = () => (m && samePerson(person(), m) ? m : null);

  /* ---------- o que aparece ---------- */
  const questOf = (me, id) => me.view.quests.find((q) => q.id === id) ?? null;
  function warn(me, key) { if (content.notices[key]) me.notice = {id: 'aviso-' + (++count), text: content.notices[key]}; }
  /* A missão selecionada. A pausa tira a seleção no motor; a tela continua com ela até escolherem outra, para dar como retomar. */
  function shownQuest(me) {
    if (me.blocked || !me.view) return null;
    const active = questOf(me, me.view.activeQuestId), last = questOf(me, me.paused);
    return active ?? (last?.status === 'paused' ? last : null);
  }
  const isHere = (me) => (mapId, id) => script.isHere(me.view, mapId, id);
  const reaches = (me, targetId, action) => reachTarget({world, actorId: me.actorId, targetId, action, abilities: abilities(), reach, isHere: isHere(me)});

  /* Com quem se fala, e sobre o quê: {questId, talk}, {menu: [...]} ou null. */
  function topic(me, targetId, mapId) {
    const able = new Set(facts.at(me.view, targetId, mapId).filter((fact) => facts.isTalk(fact.type)).map((fact) => fact.questId));
    const talks = facts.talkers(me.view, targetId, mapId).map((q) => ({questId: q.id, title: q.title, talk: script.talk(me.view, q.id, targetId)})).filter((item) => item.talk);
    const ready = talks.filter((item) => able.has(item.questId));
    if (ready.length > 1) return {menu: ready};
    if (ready.length || talks.length) return ready[0] ?? talks[0];
    const idle = script.idle(me.view, targetId);
    return idle ? {questId: null, talk: idle} : null;
  }
  function look(me, targetId, mapId) {
    for (const q of facts.linked(me.view, targetId, mapId)) { const text = script.look(me.view, q.id, targetId); if (text) return text; }
    return null;
  }
  /* O botão deste alvo. `fact` diz a missão certa; sem ele, apertar só abre uma conversa ou um texto. */
  function offerAt(me, targetId, mapId) {
    const [fact] = facts.at(me.view, targetId, mapId);
    if (fact && PHYSICAL.has(fact.type)) return {type: fact.type, targetId, mapId, fact};
    if (topic(me, targetId, mapId)) return {type: 'dialogue', targetId, mapId, fact: null};
    return look(me, targetId, mapId) ? {type: 'inspect', targetId, mapId, fact: null} : null;
  }
  const offer = (me) => (me.blocked || !me.view ? null : nearestOffer({world, actorId: me.actorId, reach, isHere: isHere(me), offer: (targetId, mapId) => offerAt(me, targetId, mapId)}));
  const stamp = (me, near) => JSON.stringify([near, me.view?.revision, me.blocked]);

  /* Uma fala. Cada resposta guarda aqui o que ela faz; a UI só devolve {type, targetId}. Resposta que não cabe agora não aparece. */
  function speak(me, {questId = null, targetId, mapId}, lines) {
    if (!lines) { me.dialogue = null; return; }
    const now = me.view ? facts.at(me.view, targetId, mapId) : [];
    const choices = (lines.choices ?? []).flatMap(({label, type, topic: about}) => {
      if (about) return [{label, intent: {type: 'dialogue', targetId: about}, about}];
      if (!type) return [{label}];
      const fact = facts.isTalk(type) && now.find((item) => item.type === type && item.questId === questId);
      return fact ? [{label, intent: {type, targetId}, fact}] : [];
    });
    me.dialogue = {id: 'fala-' + (++count), targetId, mapId, name: lines.name ?? content.names?.[targetId] ?? '', lines: lines.lines, choices};
  }
  function converse(me, targetId, mapId, about = null) {
    const found = about ? {questId: about, talk: script.talk(me.view, about, targetId)} : topic(me, targetId, mapId);
    if (!found) return;
    if (!found.menu) return speak(me, {questId: found.questId, targetId, mapId}, found.talk);
    speak(me, {targetId, mapId}, {lines: content.menu.lines, choices: [...found.menu.map(({title, questId}) => ({label: title, topic: questId})), {label: content.menu.leave}]});
  }

  function draw(me, reward = null) {
    const near = offer(me), q = reward ? questOf(me, reward.questId) : shownQuest(me), {dialogue} = me;
    me.offer = near;
    me.hud = q && !reward ? {questId: q.id, runId: q.runId} : null;
    me.drawn = reward ? null : stamp(me, near);
    const label = near && content.labels?.[near.targetId];
    me.ui.render({
      session: me.id,
      quest: q && {id: q.id, title: q.title, status: q.status, steps: q.steps, rewardClaimable: q.rewardClaimable, rewardClaimed: q.rewardClaimed, ...(reward ? {reward: reward.card} : {})},
      interaction: near && {type: near.type, targetId: near.targetId, ...(label ? {label} : {})},
      dialogue: dialogue && !reward ? {id: dialogue.id, name: dialogue.name, lines: dialogue.lines, choices: dialogue.choices.map(({label: text, intent}) => ({label: text, ...(intent ? {intent} : {})}))} : null,
      notice: me.notice,
      rewardNotice: reward && {id: reward.eventId, session: me.id}
    });
  }
  /* A UI mostra um cartão por aviso. Mais de um prêmio na mesma conclusão vira um cartão com os nomes juntos. */
  function rewardCard(granted) {
    const cards = granted.map(({rewardId, itemId}) => content.rewards?.[rewardId] ?? {name: itemId});
    return {...cards[0], name: cards.map((card) => card.name).join(' + ')};
  }

  /* ---------- abriu ou fechou algo na tela: não é fato de missão ---------- */
  function modal(me, {mode, previousMode, dialogueId, reason}) {
    if (me !== m) return;
    me.mode = mode;
    if (stops(mode) || stops(previousMode)) stopMoving();
    input.lock(stops(mode));
    const closed = me.dialogue;
    if (previousMode !== 'fala' || mode === 'fala' || !closed || closed.id !== dialogueId) return;
    me.dialogue = null;
    if (reason !== 'answer') return;
    me.answered = closed;                                  // a UI manda a resposta em seguida, nesta mesma chamada
    queueMicrotask(() => { if (me.answered === closed) me.answered = null; });
  }

  /* ---------- intenções ---------- */
  function tell(result, intent) {
    if (onOutcome) try { onOutcome({intent, ...result}); } catch (error) { report(error); }
    return result;
  }
  /* o que impede qualquer ação nova, venha de onde vier */
  const closedNow = (me) => (me.cancel ? 'busy' : me.blocked ? me.blocked : !me.view ? 'quest-unavailable' : null);
  const talking = (me) => Boolean(me.dialogue) || stops(me.mode);

  function fromUI(me, raw) {
    const intent = {type: raw?.type, targetId: raw?.targetId}, stop = (reason) => { tell(refuse(reason), intent); };
    if (me !== m) return stop('session-changed');
    if (!samePlayer()) return stop('account-changed');
    const {answered} = me; me.answered = null;
    const closed = closedNow(me);
    if (closed) return stop(closed);
    const open = ({targetId, mapId}, show) => {
      const here = sameMap(reaches(me, targetId, intent.type), mapId);
      me.notice = null;
      if (!here.ok) { warn(me, NOTICE[here.reason]); draw(me); return stop(here.reason); }
      show(here.mapId);
      draw(me);
      tell({ok: true, effects: [], opened: me.dialogue?.id ?? null}, intent);
    };

    if (answered) {
      const choice = answered.choices.find((item) => sameIntent(item.intent, intent));
      if (!choice) return stop('not-offered');
      if (choice.about) return open(answered, (mapId) => converse(me, answered.targetId, mapId, choice.about));
      return void act(me, choice.fact, intent);
    }
    if (talking(me)) return stop('modal-open');
    if (CONTROL.has(intent.type)) return me.hud?.questId === intent.targetId ? void act(me, {...intent, ...me.hud}, intent) : stop('wrong-target');
    if (!sameIntent(me.offer, intent)) return stop('not-offered');
    if (me.offer.fact) return void act(me, me.offer.fact, intent);
    return open(me.offer, (mapId) => {
      if (intent.type === 'dialogue') converse(me, intent.targetId, mapId); else speak(me, {targetId: intent.targetId, mapId}, look(me, intent.targetId, mapId));
    });
  }

  /* o alvo está ao alcance, mas é o do mapa em que tudo começou? O mesmo ID pode existir em dois mapas */
  const sameMap = (here, mapId) => (here.ok && here.mapId !== mapId ? refuse('map-changed') : here);
  /* Confere o fato original com o mundo e o save de agora: mapa, alvo, ação, missão, execução e etapa. A sessão e a conta são
     conferidas em hold(). O motor conta a primeira etapa que serve; se ela não é mais a que a pessoa viu, não vale. */
  function verify(me, fact) {
    const control = CONTROL.has(fact.type);
    const here = sameMap(control ? standing(world, me.actorId) : reaches(me, fact.targetId, fact.type), fact.mapId);
    if (!here.ok) return here;
    const quest = questOf(me, fact.questId);
    if (quest?.runId !== fact.runId) return refuse('run-changed');
    /* verify() também roda depois de probe() dentro da trava: uma aba que acabou as etapas protege o prêmio ainda não recebido. */
    if (control) return fact.type === 'abandon' && quest?.rewardClaimable ? refuse('not-eligible') : here;
    const now = facts.at(me.view, fact.targetId, fact.mapId).find((item) => item.type === fact.type && item.questId === fact.questId);
    return !now ? refuse('not-eligible') : now.stepId !== fact.stepId ? refuse('step-changed') : here;
  }
  /* A parte comum de tudo o que grava: uma operação por vez, com prazo, conferida dentro da trava. */
  async function hold(me, check, task) {
    const wait = new AbortController(), timer = setTimeout(() => wait.abort(), lockWaitMs);
    me.cancel = () => wait.abort();
    try {
      return await me.guard.run(() => (me !== m ? 'session-changed' : !samePerson(person(), me) ? 'account-changed' : probe(me) ?? check()), () => task({signal: wait.signal}));
    } catch (error) {
      report(error);
      return refuse('host-error');
    } finally {
      clearTimeout(timer);
      me.cancel = null;
    }
  }
  /* A montagem ainda é a da ação? O que foi gravado está gravado, mas não há nada a mostrar em outra conta. */
  function settle(me) {
    const here = alive && me === m && samePlayer();
    if (m) follow(m);
    if (!here && m) draw(m);
    return here;
  }

  /* given: {type, targetId, mapId, questId, runId, stepId}, a missão já escolhida. Grava e mostra. Pausar, retomar e largar
     não têm alvo no mapa: valem para o mapa em que a pessoa estava ao pedir. */
  async function act(me, given, intent) {
    const fact = Object.freeze({mapId: world.state()?.mapId, ...given}), {type, targetId, mapId, questId, runId} = fact;
    me.notice = null;
    follow(me);
    const fits = me.blocked ? refuse(me.blocked) : verify(me, fact);
    if (!fits.ok) { warn(me, NOTICE[fits.reason]); draw(me); return tell(refuse(fits.reason), intent); }

    const event = {
      eventId: newId('ev'), scope: me.scope, actorId: me.actorId, questId, runId: type === 'accept' ? newId('run') : runId,
      sequence: questOf(me, questId).nextSequence, type, mapId, targetId, payload: {}
    };
    const {ok, reason, effects} = await hold(me, () => verify(me, fact).reason ?? null, (options) => me.session.dispatch(event, options));
    const outcome = {ok, ...(reason ? {reason} : {}), effects, event};

    if (!settle(me)) return tell({ok, ...(reason ? {reason} : {}), effects: [], dropped: true}, intent);   // a resposta já é para outra conta
    if (!ok) {
      if (!me.blocked) warn(me, NOTICE[reason]);
      draw(me);
      return tell(outcome, intent);
    }
    if (type === 'pause') me.paused = questId;
    const granted = effects.filter((effect) => effect.type === 'rewardGranted' && effect.questId === questId && effect.runId === event.runId);
    if (granted.length) draw(me, {questId, eventId: event.eventId, card: rewardCard(granted)});
    const step = effects.find((effect) => effect.type === 'stepCompleted');
    if (!CONTROL.has(type) && !me.blocked) speak(me, {questId, targetId, mapId: event.mapId}, script.after(questId, type, step?.stepId));
    draw(me);
    tell(outcome, intent);
    /* quem começou ou retomou sem nada selecionado provavelmente quer ver essa missão; nunca troca uma escolha já feita */
    if (['accept', 'resume'].includes(type) && !me.blocked && me.view.activeQuestId === null) await select(me, questId, event.runId);
    return outcome;
  }
  /* Objetivo em destaque. Não é fato de missão: não muda etapa, sequência nem recompensa. */
  async function select(me, questId, runId) {
    const check = () => (questId === null || questOf(me, questId)?.runId === runId ? null : 'run-changed');
    const {ok, reason, effects} = await hold(me, check, (options) => me.session.selectQuest(questId, options));
    const result = {ok, ...(reason ? {reason} : {}), effects};
    if (!settle(me)) return {...result, dropped: true};
    if (ok) me.paused = null; else if (!me.blocked) warn(me, NOTICE[reason]);
    draw(me);
    return result;
  }

  /* ---------- diário: a lista é contrato, não tela ---------- */
  function journal() {
    const me = mine();
    if (!me?.view) return {session: me?.id ?? null, blocked: me?.blocked ?? null, revision: null, activeQuestId: null, flags: [], chapters: [], main: [], side: []};
    const {id, view, blocked} = me;
    const list = (kind) => view.quests.filter((q) => q.kind === kind).map((q) => {
      const open = !blocked && (RUNNING.has(q.status) || q.status === 'paused'), running = open && RUNNING.has(q.status) && !q.outdated;
      return {
        questId: q.id, runId: q.runId, session: id, chapterId: q.chapterId, title: q.title, status: q.status, steps: q.steps, missing: q.missing,
        selected: view.activeQuestId === q.id, outdated: q.outdated, rewardClaimable: q.rewardClaimable, completions: q.completions,
        can: {select: running, pause: running, resume: open && q.status === 'paused' && !q.outdated, abandon: open}
      };
    });
    return structuredClone({session: id, blocked, revision: view.revision, activeQuestId: view.activeQuestId, flags: view.flags, chapters: view.chapters, main: list('main'), side: list('side')});
  }
  /* Um comando do diário: {type: select|pause|resume|abandon, questId, runId, session}, com os três últimos vindos da linha
     que a pessoa viu. Assim uma lista velha não alcança outra conta nem outra tentativa. questId null tira a seleção. */
  async function command({type, questId, runId, session} = {}) {
    const intent = {type, targetId: questId}, stop = (reason) => tell(refuse(reason), intent);
    if (!alive || !samePlayer()) return stop('account-changed');
    if (!m || session !== m.id) return stop('session-changed');
    const me = m, closed = closedNow(me);
    if (closed) return stop(closed);
    if (talking(me)) return stop('modal-open');
    if (type === 'select') {
      if (questId !== null && !questOf(me, questId)) return stop('unknown-quest');
      me.notice = null;
      return tell(await select(me, questId, runId), intent);
    }
    if (!CONTROL.has(type)) return stop('invalid-intent');
    return questOf(me, questId) ? act(me, {type, targetId: questId, questId, runId}, intent) : stop('unknown-quest');
  }

  /* Um fato que nasce no mundo, sem botão: {type: inspect|collect|interact, targetId}. Passa pelas mesmas conferências.
     Conversa, aceite, recompensa e comandos são escolhas da pessoa e nunca entram por aqui. */
  async function worldFact({type, targetId} = {}) {
    const intent = {type, targetId}, stop = (reason) => tell(refuse(reason), intent);
    if (!alive || !samePlayer()) return stop('account-changed');
    if (!m || !PHYSICAL.has(type)) return stop(m ? 'invalid-intent' : 'session-changed');
    const me = m, closed = closedNow(me);
    if (closed) return stop(closed);
    if (talking(me)) return stop('modal-open');
    const fact = facts.at(me.view, targetId, world.map()?.id).find((item) => item.type === type);
    return fact ? act(me, fact, intent) : stop('not-eligible');
  }

  /* ---------- portas ---------- */
  /* Só leitura: não redesenha, não grava e não pede a trava, porque a física pergunta no meio do passo. Dúvida é não. */
  function gate(question) {
    try {
      const map = world.map(), {mapId, doorId, requiresSteps} = question(map);
      const names = map && map.id === mapId ? doorNames(map, doorId) : null;
      if (!names) return false;
      if (!names.length) return true;
      if (!alive || !m || !sameNames(requiresSteps, names) || !samePerson(person(), m)) return false;
      const here = standing(world, m.actorId);
      return here.ok && !isReturning(here) && probe(m) === null && names.every((name) => script.opens(m.view, name));
    } catch (error) { report(error); return false; }
  }

  /* ---------- mapa e eventos de entrada ---------- */
  /* a história da conta em uso. null = mundo sem história: nenhum objeto de missão, ninguém fora do lugar de sempre */
  function current() { const me = mine(); return me && !me.blocked ? me.view : null; }
  /* O mundo avisa {zoneId, phase: enter | leave}, e pode repetir `enter` a cada quadro: o evento sai uma vez por entrada.
     Lembrar que o treinador está dentro é coisa da visita, não da história, e por isso não é salvo. Evento de uma vez só na
     história se escreve com `when`. Evento nunca é fato de missão. */
  function zone({zoneId, phase} = {}) {
    const no = (reason) => ({ok: false, reason, zoneId});
    const me = mine();
    if (!me) return no('account-changed');
    const here = standing(world, me.actorId);
    if (!here.ok) return no(here.reason);
    const id = here.mapId + '/' + zoneId, place = script.zone(here.mapId, zoneId);
    if (!place || !['enter', 'leave'].includes(phase)) return no('unknown-zone');
    if (phase === 'leave') { me.zones.delete(id); return {ok: true, zoneId, fired: false}; }
    if (me.zones.has(id)) return {ok: true, zoneId, fired: false};
    /* ainda não entrou de verdade: o próximo `enter` tenta de novo */
    if (isReturning(here)) return no('returning');
    if (me.cancel || talking(me)) return no('busy');
    me.zones.add(id);
    if (!script.zoneOpen(current(), place)) return {ok: true, zoneId, fired: false};
    if (place.lines) { speak(me, {targetId: zoneId, mapId: here.mapId}, place); draw(me); }
    return {ok: true, zoneId, fired: true};
  }

  const api = {
    /* monta para a conta em uso. Chamar de novo relê o save. */
    sync() {
      if (!alive || !samePlayer() || !m) return;
      follow(m);
      draw(m);
    },
    /* Abre de novo o save da conta, mesmo que ele tenha sumido ou voltado no tempo. Só por escolha explícita. */
    reopen() { if (alive) mount(person()); },
    /* um quadro do jogo, dt em segundos */
    tick(dt) {
      if (!alive) return;
      samePlayer();
      world.tick(dt, m && !stops(m.mode) ? input.vector() : STILL);
      if (!m) return;
      const left = m.dialogue && world.state()?.mapId !== m.dialogue.mapId;   // trocou de mapa no meio da conversa
      if (left) m.dialogue = null;
      const {mapId} = world.state() ?? {};
      for (const id of m.zones) if (!id.startsWith(mapId + '/')) m.zones.delete(id);   // saiu do mapa, saiu da área
      if (left || stamp(m, offer(m)) !== m.drawn) draw(m);
    },
    journal, command, worldFact, zone,
    /* quem está neste mapa, pela história: [{id, present, at}]. Vale para qualquer mapa, na hora */
    scene: (mapId) => script.scene(current(), mapId),
    /* a física chama canPassQuestGate({mapId, doorId, requiresSteps}) e recebe true ou false na hora */
    canPassQuestGate: (question) => gate(() => question ?? {}),
    /* a mesma pergunta para uma porta do mapa atual */
    canPass: (doorId) => gate((map) => ({mapId: map?.id, doorId, requiresSteps: map?.doors?.find((door) => door.id === doorId)?.requiresSteps})),
    doorClosed(doorId) { if (mine() && !api.canPass(doorId)) { warn(m, 'door-closed'); draw(m); } },
    /* só leitura, para diagnóstico */
    status() { const me = mine(); return {session: me?.id ?? null, mode: me?.mode ?? 'livre', busy: Boolean(me?.cancel), blocked: me?.blocked ?? null, questId: me?.hud?.questId ?? null}; },
    /* teclado, outras abas e volta para a página */
    bind(win) {
      const end = new win.AbortController(), {signal} = end;
      const ours = (key) => key === null || [story.storageKey, fenceKey, (scope) => story.V1_PREFIX + scope].some((name) => name(m.scope) === key);
      win.addEventListener('storage', (e) => { if (m && ours(e.key)) api.sync(); }, {signal});
      win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) api.sync(); }, {signal});
      unbind.push(input.bind(win), () => end.abort());
    },
    /* sair do campo só desmonta. Não pausa nem abandona nada. */
    destroy() {
      if (!alive) return;
      alive = false;
      unbind.splice(0).forEach((fn) => fn());
      unmount();
    }
  };
  api.sync();
  return api;
}
