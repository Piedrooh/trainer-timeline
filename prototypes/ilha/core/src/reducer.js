/* Regra pura: (definição, estado, evento) → novo estado + efeitos, ou a recusa com o motivo.
   Não altera o que recebe. Proximidade e elegibilidade já foram conferidas pelo host. */
import {hasExactKeys, isId, isPlainObject} from './common.js';
import {EVENT_ID_WINDOW} from './snapshot.js';

const STEP_EVENTS = ['dialogue', 'inspect', 'collect', 'interact'];
const CONTROL_EVENTS = ['pause', 'resume', 'abandon'];
export const EVENT_TYPES = ['accept', ...STEP_EVENTS, ...CONTROL_EVENTS, 'claim'];
const ENVELOPE = ['eventId', 'runId', 'sequence', 'type', 'mapId', 'actorId', 'targetId', 'payload'];
const PAYLOAD_KEY = /^[a-zA-Z][a-zA-Z0-9]{0,31}$/, PAYLOAD_KEYS = 8, PAYLOAD_TEXT = 120;

/* Payload é só anotação do host: raso, pequeno, nunca decide progresso e não é salvo. */
function isPayload(payload) {
  if (!isPlainObject(payload)) return false;
  const keys = Reflect.ownKeys(payload);
  return keys.length <= PAYLOAD_KEYS && keys.every((key) => {
    if (typeof key !== 'string' || !PAYLOAD_KEY.test(key)) return false;
    const value = payload[key];
    return value === null || typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && value.length <= PAYLOAD_TEXT);
  });
}

/* Copia o envelope uma vez só; daqui para a frente ninguém relê o objeto de fora. */
function readEvent(raw) {
  try {
    if (!hasExactKeys(raw, ENVELOPE)) return {reason: 'invalid-envelope'};
    const {eventId, runId, sequence, type, mapId, actorId, targetId, payload} = raw;
    if (![eventId, runId, mapId, actorId, targetId].every(isId)) return {reason: 'invalid-id'};
    if (!Number.isSafeInteger(sequence) || sequence < 1) return {reason: 'invalid-sequence'};
    if (!EVENT_TYPES.includes(type)) return {reason: 'unknown-type'};
    if (!isPayload(payload)) return {reason: 'invalid-payload'};
    return {event: {eventId, runId, sequence, type, mapId, actorId, targetId}};
  } catch {
    return {reason: 'invalid-envelope'};
  }
}

export function completedSteps(state) {
  return new Set(state.progress.map((p) => p.stepId));
}
export function objectivesDone(definition, state) {
  return state.progress.length === definition.steps.length;
}

/* Alvo e mapa de quem dá a missão ou recebe o relato. */
function checkContact(contact, event) {
  if (event.targetId !== contact.targetId) return 'wrong-target';
  return event.mapId === contact.mapId ? null : 'wrong-map';
}

/* Acha a etapa que este fato conclui, ou explica por que nenhuma serve. */
function findStep(definition, state, event) {
  const sameTarget = definition.steps.filter((step) => step.targets.includes(event.targetId));
  if (!sameTarget.length) return {reason: 'wrong-target'};
  const sameType = sameTarget.filter((step) => step.type === event.type);
  if (!sameType.length) return {reason: 'wrong-type'};
  const here = sameType.filter((step) => step.mapId === event.mapId);
  if (!here.length) return {reason: 'wrong-map'};
  const done = completedSteps(state), open = here.filter((step) => !done.has(step.id));
  if (!open.length) return {reason: 'step-already-done'};
  const step = open.find((candidate) => candidate.requires.every((id) => done.has(id)));
  return step ? {step} : {reason: 'requirements-not-met'};
}

/* O que muda no estado, sem cursor. Devolve {reason} ou {change, effects}. */
function apply(definition, state, event) {
  const {run} = state, {type} = event;
  if (type === 'accept') {
    const wrong = checkContact(definition.accept, event);
    if (wrong) return {reason: wrong};
    if (run.phase !== 'available') return {reason: run.phase === 'accepted' ? 'already-accepted' : 'quest-' + run.phase};
    return {change: {run: {...run, phase: 'accepted'}}, effects: [{type: 'questAccepted'}]};
  }
  if (run.phase === 'available') return {reason: 'not-accepted'};
  if (run.phase === 'abandoned') return {reason: 'quest-abandoned'};
  if (run.phase === 'completed') return {reason: type === 'claim' ? 'reward-already-claimed' : 'quest-completed'};

  if (CONTROL_EVENTS.includes(type)) {
    if (event.targetId !== definition.id) return {reason: 'wrong-target'};
    if (type === 'abandon') return {change: {run: {...run, phase: 'abandoned', paused: false}}, effects: [{type: 'questAbandoned'}]};
    if ((type === 'pause') === run.paused) return {reason: run.paused ? 'already-paused' : 'not-paused'};
    return {change: {run: {...run, paused: !run.paused}}, effects: [{type: run.paused ? 'questResumed' : 'questPaused'}]};
  }
  if (run.paused) return {reason: 'quest-paused'};

  if (type === 'claim') {
    const wrong = checkContact(definition.claim, event);
    if (wrong) return {reason: wrong};
    if (!objectivesDone(definition, state)) return {reason: 'objectives-incomplete'};
    const {id: rewardId, kind, itemId} = definition.reward;
    /* Recompensa e conclusão nascem no mesmo estado: não existe uma sem a outra. */
    return {
      change: {run: {...run, phase: 'completed'}, ledger: [...state.ledger, {questId: definition.id, rewardId, kind, itemId, runId: run.runId, sequence: event.sequence}]},
      effects: [{type: 'rewardGranted', rewardId, kind, itemId}, {type: 'questCompleted'}]
    };
  }

  const {step, reason} = findStep(definition, state, event);
  if (!step) return {reason};
  const progress = [...state.progress, {stepId: step.id, targetId: event.targetId, sequence: event.sequence}];
  const effects = [{type: 'stepCompleted', stepId: step.id, targetId: event.targetId}];
  if (progress.length === definition.steps.length) effects.push({type: 'objectivesComplete'});
  return {change: {progress}, effects};
}

export function reduce(definition, state, raw) {
  const refuse = (reason) => ({ok: false, reason, state, effects: []});
  const {event, reason} = readEvent(raw);
  if (!event) return refuse(reason);
  if (event.runId !== state.run.runId) return refuse('wrong-run');
  if (event.actorId !== state.run.actorId) return refuse('wrong-actor');
  if (state.cursor.eventIds.includes(event.eventId) || state.past.eventIds.includes(event.eventId)) return refuse('duplicate-event');
  const expected = state.cursor.lastSequence + 1;
  if (event.sequence !== expected) return refuse(event.sequence < expected ? 'stale-sequence' : 'sequence-gap');

  const result = apply(definition, state, event);
  if (result.reason) return refuse(result.reason);
  const cursor = {lastSequence: event.sequence, eventIds: [...state.cursor.eventIds, event.eventId].slice(-EVENT_ID_WINDOW)};
  const mark = {questId: definition.id, runId: event.runId};
  return {ok: true, state: {...state, ...result.change, cursor}, effects: result.effects.map((effect) => ({...effect, ...mark}))};
}
