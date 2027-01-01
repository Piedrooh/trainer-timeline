/* Corte da V1 para a V2, em uma conta de teste. Ordem fixa: parar as duas, migrar, e só então abrir a V2.
   Interromper em qualquer ponto deixa as duas paradas; chamar de novo continua de onde parou.
   O save V1 nunca é escrito nem apagado. Não existe caminho de volta para a V1. */
import {legacyMark, legacyProblem, readFence, storyProblem, writeFence} from './fence.js';

/* Este protótipo não tem autorização para tocar em save real. */
const TEST_SCOPE = /^conta-teste-[a-z0-9]+(-[a-z0-9]+)*$/;
/* A migração não chegou a responder sobre o save: a conta fica parada, e pode tentar de novo. */
const TRY_AGAIN = new Set(['storage-unavailable', 'write-failed', 'write-conflict', 'write-unconfirmed', 'lock-unavailable', 'lock-aborted']);
const refuse = (reason, more = {}) => ({ok: false, reason, ...more});

/* Duas travas, V1 antes de V2, para tudo o que mexe na marca. */
async function withBoth({locks, names, signal}, task) {
  const options = signal ? {mode: 'exclusive', signal} : {mode: 'exclusive'};
  let started = false;
  const enter = (left) => locks.request(left[0], options, (lock) => {
    if (!lock) return refuse('lock-unavailable');
    if (left.length > 1) return enter(left.slice(1));
    started = true;
    return task();
  });
  try { return await enter(names); } catch (error) {
    if (started) throw error;
    return refuse(signal?.aborted ? 'lock-aborted' : 'lock-unavailable');
  }
}

/* {ok:true, status} com imported, already-imported, nothing-to-import ou already-cut; ou {ok:false, reason, cause?}.
   legacyExcluded: quem publica afirma que nenhuma aba, cache ou service worker ainda roda um host V1 que não conhece a marca.
   O código não tem como conferir isso. Sem `true`, nada começa.
   retry: decisão explícita de tentar outra vez uma conta que ficou em `refused`. */
export async function runCutover({story, storage, locks, catalog, scope, actorId, legacyExcluded, retry = false, signal} = {}) {
  if (typeof scope !== 'string' || !TEST_SCOPE.test(scope)) return refuse('not-a-test-account');
  if (legacyExcluded !== true) return refuse('legacy-not-excluded');
  const legacyKey = story.V1_PREFIX + scope, held = {locks, names: [legacyKey, story.storageKey(scope)], signal};
  const mark = () => legacyMark(storage, legacyKey);
  /* corte já resolvido por esta ou por outra aba; null = ainda há o que fazer */
  const settled = (fence) => {
    if (fence?.phase === 'v2') { const reason = storyProblem({storage, scope, legacyKey}); return reason ? refuse(reason) : {ok: true, status: 'already-cut'}; }
    return fence?.phase === 'refused' ? refuse('cutover-refused', {cause: fence.reason}) : null;
  };

  const frozen = await withBoth(held, () => {
    const {ok, reason, fence} = readFence(storage, scope);
    if (!ok) return refuse(reason);
    const over = retry && fence?.phase === 'refused' ? null : settled(fence);
    if (over) return {over};
    try { return writeFence(storage, scope, {phase: 'frozen', legacy: mark()}) ? {} : refuse('fence-not-saved'); } catch { return refuse('storage-unavailable'); }
  });
  if (frozen.over) return frozen.over;
  if (frozen.reason) return refuse(frozen.reason);

  const moved = await story.migrateFromV1({storage, locks, catalog, scope, actorId, signal});
  if (!moved.ok && TRY_AGAIN.has(moved.reason)) return refuse(moved.reason);

  return withBoth(held, () => {
    const {ok, reason, fence} = readFence(storage, scope);
    if (!ok || !fence) return refuse(reason ?? 'fence-invalid');
    const over = settled(fence);
    if (over) return over;
    let now;
    try { now = mark(); } catch { return refuse('storage-unavailable'); }
    /* alguém que não conhece a marca gravou na V1 durante o corte */
    const cause = !moved.ok ? moved.reason : now !== fence.legacy ? 'legacy-changed' : null;
    if (!writeFence(storage, scope, {phase: cause ? 'refused' : 'v2', legacy: fence.legacy, reason: cause})) return refuse('fence-not-saved');
    return cause ? refuse('cutover-refused', {cause}) : {ok: true, status: moved.status};
  });
}

/* O motor V1 (D01) com a marca conferida dentro da trava dele, antes de cada tarefa. Serve ao host V1 sem mudar o código dele:
   a FIELD-C recebe o motor de fora e só grava por withAccountLock. Quem gravar fora da trava não passa por aqui. */
export function fenceLegacyCore(core, {story, storage}) {
  return {
    ...core,
    withAccountLock: (options, task) => core.withAccountLock(options, () => {
      const reason = legacyProblem({storage, scope: options.scope, storyKey: story.storageKey(options.scope)});
      return reason ? {ok: false, reason, effects: []} : task();
    })
  };
}
