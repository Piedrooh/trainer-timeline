/* O host fica entre o mundo, o motor de missões (D01) e a UI (D03).

   A UI manda intenção {type, targetId}. O host confere conta, execução, mapa, nível, distância e estado, e só então monta
   o fato verificado (o envelope do motor). O fato é conferido de novo e gravado dentro da trava da conta, sempre sobre o
   save relido ali. A recompensa só é anunciada quando ESTA ação recebeu rewardGranted já gravado.

   Uma montagem (`m`) vale para uma conta e uma execução. Trocou qualquer uma das duas, a UI é desmontada e montada de novo,
   e tudo que ainda vier da montagem velha é descartado. */
import {sameSteps, stepsOf} from './gate.js';
import {locateTarget, nearestTarget, standing, REACH} from './proximity.js';

const CONTROL = new Set(['pause', 'resume', 'abandon']);
const STEP = new Set(['dialogue', 'inspect', 'collect', 'interact']);
const STILL = {dx: 0, dy: 0};
const NOTICE = {
  'out-of-range': 'out-of-range', 'target-not-here': 'out-of-range', 'wrong-level': 'out-of-range', 'path-blocked': 'path-blocked', 'path-unverified': 'path-blocked', 'ability-missing': 'ability-missing',
  'write-failed': 'not-saved', 'storage-unavailable': 'not-saved', 'lock-aborted': 'not-saved', 'host-error': 'not-saved',
  'write-conflict': 'saved-elsewhere', 'stale-snapshot': 'saved-elsewhere', 'diverged-snapshot': 'saved-elsewhere', 'run-conflict': 'saved-elsewhere',
  'run-changed': 'saved-elsewhere', 'not-eligible': 'saved-elsewhere', 'already-committed': 'already-saved', 'lock-unavailable': 'no-lock'
};

const refuse = (reason) => ({ok: false, reason, effects: []});
const stops = (mode) => mode === 'fala' || mode === 'ganho';
const sameIntent = (a, b) => !!a && !!b && a.type === b.type && a.targetId === b.targetId;
const samePerson = (a, b) => !a || !b ? !a && !b : a.scope === b.scope && a.actorId === b.actorId;

export function createFieldHost({
  core, mountQuestUI, definition, content, root, world, input, storage, locks, identity, abilities = () => [],
  reach = REACH, lockWaitMs = 5000, newId = (prefix) => prefix + '-' + crypto.randomUUID(),
  onOutcome = null, report = (error) => console.error(error)
}) {
  const checked = core.validateDefinition(definition);
  if (!checked.ok) throw new TypeError('createFieldHost: ' + checked.errors.join('; '));

  if (typeof world.clearInteractionPath !== 'function') report(new Error('createFieldHost: o mundo não tem clearInteractionPath; nenhum alvo pode ser alcançado'));

  /* que tipo de botão cada alvo da missão oferece */
  const roles = new Map([[definition.accept.targetId, 'dialogue'], [definition.claim.targetId, 'dialogue']]);
  for (const step of definition.steps) for (const id of step.targets) if (!roles.has(id)) roles.set(id, step.type);

  let m = null, alive = true, count = 0;
  const unbind = [];

  /* ---------- conta, execução e montagem ---------- */
  function person() {
    const who = identity();
    return who && typeof who.scope === 'string' && typeof who.actorId === 'string' ? {scope: who.scope, actorId: who.actorId} : null;
  }
  /* Relê o save da conta. Save que sumiu no meio da missão vira outra execução: um runId já usado não volta. */
  function read(me) {
    const {scope, actorId} = me, saved = core.load(storage, scope);
    if (!saved.ok) return saved;
    const vanished = !saved.snapshot && me.session?.snapshot().cursor.lastSequence > 0;
    return core.openQuestSession({storage, definition, scope, actorId, runId: me.runId && !vanished ? me.runId : newId('run')});
  }
  function stopMoving() { input.clear(); world.stop?.(); }

  function unmount() {
    const old = m;
    if (!old) return;
    m = null;                                    // daqui em diante, nada da montagem velha é aceito
    old.cancel?.();
    old.ui.destroy();
    input.lock(false);
    stopMoving();
  }
  function mount(who, opened = who && read(who)) {
    unmount();
    if (!who) return;
    const me = m = {
      scope: who.scope, actorId: who.actorId, session: opened.ok ? opened.session : null, error: opened.ok ? null : opened.reason,
      runId: null, id: null, paid: false, mode: 'livre', dialogue: null, answered: null, notice: null, rewardNotice: null, cancel: null, shown: null, ui: null
    };
    if (me.session) {
      me.runId = me.session.snapshot().run.runId;
      me.id = me.scope + ':' + me.runId;
      me.paid = me.session.view().rewardClaimed;
    } else warn('unreadable');
    me.ui = mountQuestUI(root, {onIntent: (intent) => receive(me, intent), onModalChange: (change) => modal(me, change)});
    draw();
  }
  /* true quando a conta em uso continua sendo a da montagem; senão, remonta para a conta certa */
  function samePlayer() {
    const who = person();
    if (samePerson(who, m)) return true;
    mount(who);
    return false;
  }
  /* Passa a mostrar esta sessão. Outra execução, ou recompensa paga que não foi desta ação, começa numa UI limpa:
     assim nenhuma versão da UI confunde "ficou paga" com "eu recebi agora". */
  function adopt(session, mine = false) {
    const paid = session.view().rewardClaimed;
    if (!m.session || session.snapshot().run.runId !== m.runId || (paid && !m.paid && !mine)) return mount(m, {ok: true, session});
    m.session = session;
    m.paid = paid;
  }
  function refresh() {
    const opened = read(m);
    if (opened.ok) return adopt(opened.session);
    if (opened.reason === 'storage-unavailable' && m.session) return;
    if (m.error !== opened.reason) mount(m, opened);
  }

  /* ---------- o que a UI mostra ---------- */
  function speak(lines) {
    m.dialogue = lines ? {id: 'fala-' + (++count), mapId: world.state().mapId, ...lines} : null;
  }
  function warn(key) {
    if (content.notices[key]) m.notice = {id: 'aviso-' + (++count), text: content.notices[key]};
  }
  const quest = () => m.session.view();
  /* missão largada não conta mais como feita: o motor só zera as etapas quando ela é aceita de novo */
  const context = (q = quest()) => {
    const {status, steps} = q;
    return {status, done: new Set(status === 'abandoned' ? [] : steps.filter((s) => s.status === 'done').map((s) => s.id))};
  };

  /* Este fato cabe no estado atual? Devolve o mapa onde ele precisa acontecer. */
  function rule({type, targetId}, q) {
    if (type === 'accept') return targetId === definition.accept.targetId && ['available', 'abandoned'].includes(q.status) ? definition.accept : null;
    if (type === 'claim') return targetId === definition.claim.targetId && q.rewardClaimable ? definition.claim : null;
    if (!['accepted', 'active'].includes(q.status)) return null;
    const open = new Set(q.steps.filter((s) => s.status === 'available').map((s) => s.id));
    return definition.steps.find((s) => s.type === type && s.targets.includes(targetId) && open.has(s.id)) ?? null;
  }
  function offers(targetId) {
    const type = roles.get(targetId);
    if (!type) return false;
    return type === 'dialogue' || !!rule({type, targetId}, quest()) || !!content.look(targetId, context());
  }
  function interaction() {
    if (!m.session) return null;
    const near = nearestTarget({world, actorId: m.actorId, accept: offers, reach});
    if (!near) return null;
    const targetId = near.target.id, label = content.labels[targetId];
    return {type: roles.get(targetId), targetId, ...(label ? {label} : {})};
  }
  function draw() {
    if (!m) return;
    const me = m, {dialogue, rewardNotice} = me, near = interaction();
    me.shown = JSON.stringify(near);
    me.rewardNotice = null;                      // sai em um render só
    me.ui.render({
      ...(me.id ? {session: me.id} : {}),
      quest: me.session ? {...quest(), id: definition.id, title: content.title, reward: content.reward} : null,
      interaction: near,
      dialogue: dialogue && {id: dialogue.id, name: dialogue.name, lines: dialogue.lines, choices: dialogue.choices},
      notice: me.notice,
      rewardNotice
    });
  }

  /* ---------- abriu ou fechou algo na tela: não é fato de missão ---------- */
  function modal(me, {mode, previousMode, dialogueId, reason}) {
    if (me !== m) return;
    me.mode = mode;
    if (stops(mode) || stops(previousMode)) stopMoving();
    input.lock(stops(mode));
    if (previousMode !== 'fala' || mode === 'fala' || !dialogueId || me.dialogue?.id !== dialogueId) return;
    if (reason === 'answer') {
      /* a resposta chega logo em seguida, na mesma chamada. Se a UI a engolir, ela não pode valer depois */
      const closed = me.answered = me.dialogue;
      queueMicrotask(() => { if (me.answered === closed) me.answered = null; });
    }
    me.dialogue = null;
  }

  /* ---------- intenção ---------- */
  function receive(me, intent) {
    const done = (result) => { if (onOutcome) try { onOutcome({intent: {type: intent?.type, targetId: intent?.targetId}, ...result}); } catch (error) { report(error); } };
    const stop = (reason) => { done(refuse(reason)); };
    const tell = (reason) => { me.notice = null; warn(NOTICE[reason]); draw(); stop(reason); };
    if (me !== m) return stop('session-changed');
    if (!samePlayer()) return stop('account-changed');

    const answered = me.answered; me.answered = null;
    const {type, targetId} = intent ?? {};
    if (typeof targetId !== 'string' || !(CONTROL.has(type) || STEP.has(type) || type === 'accept' || type === 'claim')) return stop('invalid-intent');
    if (!me.session) return stop('quest-unavailable');
    if (me.cancel) return stop('busy');
    const chosen = !!answered && answered.choices.some((c) => sameIntent(c.intent, intent));
    if (answered && !chosen) return stop('not-offered');
    if (!chosen && (me.dialogue || stops(me.mode))) return stop('modal-open');

    const go = () => {
      me.notice = null;
      commit(me, {type, targetId}).then(done).catch((error) => { report(error); stop('host-error'); });
    };
    if (CONTROL.has(type)) return targetId === definition.id ? go() : stop('wrong-target');
    if (!chosen && (type === 'accept' || type === 'claim')) return stop('needs-conversation');
    if (!chosen && roles.get(targetId) !== type) return stop('wrong-target');

    const here = locate(me, targetId);
    if (!here.ok) return tell(here.reason);
    /* apertar "Falar" abre a conversa; só a resposta escolhida nela pode virar fato */
    const only = chosen ? null : type === 'dialogue' ? content.talk(targetId, context()) : rule({type, targetId}, quest()) ? null : content.look(targetId, context());
    if (only) {
      me.notice = null;
      speak(only);
      const opened = m.dialogue.id;
      draw();
      return done({ok: true, effects: [], opened});
    }
    const checkedNow = verify(me, {type, targetId}, quest());
    return checkedNow.ok ? go() : tell(checkedNow.reason);
  }

  const locate = (me, targetId) => locateTarget({world, actorId: me.actorId, targetId, abilities: abilities(), reach});

  /* posição, mapa, identidade e estado de um fato, conferidos na hora */
  function verify(me, intent, q) {
    if (CONTROL.has(intent.type)) {
      const state = world.state();
      if (!state || state.mapId !== world.map()?.id) return refuse('world-not-ready');
      return state.actor?.id === me.actorId ? {ok: true, mapId: state.mapId} : refuse('wrong-actor');
    }
    const here = locate(me, intent.targetId);
    if (!here.ok) return here;
    const fits = rule(intent, q);
    if (!fits) return refuse('not-eligible');
    return fits.mapId === here.mapId ? {ok: true, mapId: here.mapId} : refuse('wrong-map');
  }

  /* Roda dentro da trava da conta, sem esperar por nada: relê, confere outra vez e grava. */
  function act(me, intent) {
    if (me !== m) return refuse('session-changed');
    if (!samePerson(person(), me)) return refuse('account-changed');
    const opened = read(me);
    if (!opened.ok) return refuse(opened.reason);
    let {session} = opened;
    const before = session.snapshot().run;
    if (before.runId !== me.runId) return refuse('run-changed');
    const fact = verify(me, intent, session.view());
    if (!fact.ok) return refuse(fact.reason);
    if (intent.type === 'accept' && before.phase === 'abandoned') {
      const again = core.restartQuestSession({storage, definition, scope: me.scope, actorId: me.actorId, runId: newId('run')});
      if (!again.ok) return refuse(again.reason);
      session = again.session;
    }
    const {run, cursor} = session.snapshot();
    const event = {
      eventId: newId('ev'), runId: run.runId, sequence: cursor.lastSequence + 1,
      type: intent.type, mapId: fact.mapId, actorId: me.actorId, targetId: intent.targetId, payload: {}
    };
    return {...session.dispatch(event), event, session};
  }

  async function commit(me, intent) {
    const wait = new AbortController(), timer = setTimeout(() => wait.abort(), lockWaitMs);
    me.cancel = () => wait.abort();
    let result;
    try { result = await core.withAccountLock({locks, scope: me.scope, signal: wait.signal}, () => act(me, intent)); }
    catch (error) { report(error); result = refuse('host-error'); }
    clearTimeout(timer);
    me.cancel = null;
    const {ok, reason, effects, event} = result, outcome = {ok, ...(reason ? {reason} : {}), effects, ...(event ? {event} : {})};

    /* a conta ou a execução mudou durante a espera: o que foi gravado está gravado, mas não há nada a mostrar aqui */
    if (!alive || me !== m || !samePlayer()) {
      if (m) refresh();
      draw();
      return {...outcome, dropped: true};
    }
    if (!ok) {
      refresh();
      warn(NOTICE[reason]);
      draw();
      return outcome;
    }
    const granted = effects.some((e) => e.type === 'rewardGranted' && e.runId === event.runId);
    adopt(result.session, granted);
    if (granted) m.rewardNotice = {id: event.eventId, session: m.id};
    speak(content.after({...intent, stepId: effects.find((e) => e.type === 'stepCompleted')?.stepId}));
    draw();
    return outcome;
  }

  /* ---------- portas ---------- */
  /* As etapas pedidas estão feitas agora, no save, pela conta e pela execução montadas? Só leitura: não remonta, não grava e
     não pede a trava, porque a física pergunta no meio do passo. Qualquer dúvida responde não. */
  function stepsSaved(steps) {
    if (!m?.session || !samePerson(person(), m) || !standing(world, m.actorId).ok) return false;
    const opened = read(m);
    if (!opened.ok || opened.session.snapshot().run.runId !== m.runId) return false;
    const {done} = context(opened.session.view());
    return steps.every((id) => done.has(id));
  }
  function gate(question) {
    try {
      const map = world.map(), {mapId, doorId, requiresSteps} = question(map);
      const steps = map && map.id === mapId ? stepsOf(map, doorId) : null;
      return !!steps && (!steps.length || (sameSteps(requiresSteps, steps) && stepsSaved(steps)));
    } catch (error) { report(error); return false; }
  }
  const canPassQuestGate = (question) => gate(() => question ?? {});
  /* a mesma pergunta para uma porta do mapa atual, sem repetir o requisito */
  const canPass = (doorId) => gate((map) => ({mapId: map?.id, doorId, requiresSteps: map?.doors?.find((d) => d.id === doorId)?.requiresSteps}));

  const api = {
    /* monta para a conta em uso. Chamar de novo relê o save. */
    sync() {
      if (!alive || !samePlayer() || !m || m.cancel) return;
      refresh();
      draw();
    },
    /* um quadro do jogo, dt em segundos. O mundo recebe {dx, dy}; parado durante conversa e recompensa. */
    tick(dt) {
      if (!alive) return;
      samePlayer();
      world.tick(dt, m && !stops(m.mode) ? input.vector() : STILL);
      if (!m) return;
      const left = m.dialogue && world.state()?.mapId !== m.dialogue.mapId;   // trocou de mapa no meio da conversa
      if (left) m.dialogue = null;
      if (left || JSON.stringify(interaction()) !== m.shown) draw();
    },
    /* portão de missão: a física chama canPassQuestGate({mapId, doorId, requiresSteps}) e recebe true ou false na hora.
       Porta sem requiresSteps, como a saída, está sempre livre. requiresAbility é da física e não passa por aqui. */
    canPassQuestGate, canPass,
    doorClosed(doorId) { if (m && !canPass(doorId)) { warn('door-closed'); draw(); } },
    /* só leitura, para o motor de campo e para diagnóstico */
    status: () => ({session: m?.id ?? null, mode: m?.mode ?? 'livre', busy: !!m?.cancel, error: m?.error ?? null, quest: m?.session ? quest() : null}),
    /* teclado, perda de foco, outras abas e volta para a página */
    bind(win) {
      const end = new win.AbortController(), {signal} = end;
      win.addEventListener('storage', (e) => { if (m && (e.key === null || e.key === core.storageKey(m.scope))) api.sync(); }, {signal});
      win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) api.sync(); }, {signal});
      unbind.push(input.bind(win), () => end.abort());
    },
    /* sair do campo só desmonta. Não pausa nem abandona a missão. */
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
