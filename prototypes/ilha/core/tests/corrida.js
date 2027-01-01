/* Corrida entre abas: várias sessões disputam a mesma conta sintética. Roda em threads do Node (threads.js)
   e em abas de verdade (abas.html). Todo eventId é determinístico, para as abas criarem o mesmo ID. */
import {openQuestSession, withAccountLock} from '../index.js';

export function nextEvent(definition, session) {
  const {run, cursor} = session.snapshot(), view = session.view(), sequence = cursor.lastSequence + 1;
  const step = definition.steps[view.steps.findIndex((s) => s.status === 'available')];
  const [type, contact] = view.status === 'available' ? ['accept', definition.accept]
    : view.rewardClaimable ? ['claim', definition.claim]
      : [step.type, {targetId: step.targets[0], mapId: step.mapId}];
  return {eventId: run.runId + '-ev-' + sequence, runId: run.runId, sequence, type, mapId: contact.mapId, actorId: run.actorId, targetId: contact.targetId, payload: {}};
}

const who = (round) => ({scope: 'conta-corrida-' + round, actorId: 'jogador-corrida', runId: 'run-corrida-' + round});
const open = (storage, definition, round) => {
  const {ok, reason, session} = openQuestSession({storage, definition, ...who(round)});
  if (!ok) throw new Error(reason);
  return session;
};

/* Deixa a conta da rodada com a recompensa esperando. Uma aba só, antes da largada. */
export function prepareClaim(storage, definition, round) {
  const session = open(storage, definition, round);
  while (!session.view().rewardClaimable) {
    const {ok, reason} = session.dispatch(nextEvent(definition, session));
    if (!ok) throw new Error(reason);
  }
}

/* Prova 1: todas abrem com a recompensa esperando e só depois da largada pedem a mesma recompensa. */
export async function claimRace({storage, locks, definition, round, start}) {
  const session = open(storage, definition, round), event = nextEvent(definition, session);
  await start();
  const result = await withAccountLock({locks, scope: who(round).scope}, () => session.dispatch(event));
  return {ok: result.ok, reason: result.reason, effects: result.effects.map((e) => e.type), claimed: session.view().rewardClaimed};
}

/* Prova 2: todas jogam a missão inteira ao mesmo tempo; quem perde a vez reabre e continua de onde a conta está. */
export async function missionRace({storage, locks, definition, round, start}) {
  const effects = [];
  let session = open(storage, definition, round), event = nextEvent(definition, session);
  await start();
  for (;;) {
    const result = await withAccountLock({locks, scope: who(round).scope}, () => session.dispatch(event));
    effects.push(...result.effects.map((e) => e.type));
    if (!result.ok) session = open(storage, definition, round);
    if (session.view().rewardClaimed) return effects;
    event = nextEvent(definition, session);
  }
}
