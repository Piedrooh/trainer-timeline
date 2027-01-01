/* De onde vem um desbloqueio: só de um prêmio que já está no ledger das missões. Aqui só se lê. */
import {fail, isId, isInt} from './common.js';

/* Fonte a partir de uma sessão aberta da STORY-B (V2). refresh() e snapshot() não gravam nada.
   Sessão parada (V1 que mudou, save corrompido, save que voltou no tempo) não prova prêmio nenhum. */
export function storyAwards(story) {
  return {
    read() {
      const {ok, reason} = story.refresh();
      if (ok !== true) return fail(reason);
      const saved = story.snapshot();
      return saved ? {ok: true, scope: saved.scope, actorId: saved.actorId, entries: saved.ledger} : {ok: true, entries: []};
    }
  };
}

const isEntry = (entry) => entry !== null && typeof entry === 'object' && [entry.questId, entry.rewardId, entry.itemId, entry.runId].every(isId) && isInt(entry.sequence, 1) &&
  typeof entry.kind === 'string' && typeof entry.grant === 'string';

/* {ok:true, entries} só com os prêmios desta conta; qualquer dúvida sobre a fonte recusa tudo. */
export function readAwards(source, {scope, actorId}) {
  let found;
  try { found = source.read(); } catch { return fail('awards-unavailable'); }
  if (!found || found.ok !== true) return fail('awards-unavailable', found && isId(found.reason) ? {detail: found.reason} : {});
  if (!Array.isArray(found.entries) || !found.entries.every(isEntry)) return fail('awards-invalid');
  if (found.entries.length && (found.scope !== scope || found.actorId !== actorId)) return fail('awards-other-account');
  return {ok: true, entries: found.entries};
}

/* O prêmio que abre esta peça, ou undefined. Confere a missão, o prêmio e a peça: nome igual em outra missão não serve. */
export const awardFor = (item, entries) => entries.find((entry) => entry.kind === 'decorationUnlock' && entry.grant === 'once' && entry.itemId === item.id &&
  item.unlockedBy.some((from) => from.questId === entry.questId && from.rewardId === entry.rewardId));
