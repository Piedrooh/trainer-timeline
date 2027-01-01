/* A marca do corte: uma chave por conta que diz qual versão pode gravar. Quem pergunta precisa estar com a trava da V1.

   fase       V1       V2
   (sem)      joga     joga só se não existe save V1
   frozen     parada   parada   corte começado e não terminado
   v2         parada   joga     enquanto o save V1 continuar como estava no corte
   refused    parada   parada   a migração recusou; espera decisão explícita

   Marca ilegível ou de outra versão para as duas. Não existe fase que reabra a V1. */
const VERSION = 1, PHASES = ['frozen', 'v2', 'refused'], FIELDS = ['schemaVersion', 'scope', 'phase', 'legacy', 'reason'];
export const fenceKey = (scope) => 'pokeranch-quests-fence:' + scope;
const isTextOrNull = (value) => value === null || typeof value === 'string';

/* {ok, fence} com fence null quando a conta nunca começou o corte, ou {ok:false, reason}. */
export function readFence(storage, scope) {
  let text, value;
  try { text = storage.getItem(fenceKey(scope)) ?? null; } catch { return {ok: false, reason: 'storage-unavailable'}; }
  if (text === null) return {ok: true, fence: null};
  try { value = JSON.parse(text); } catch { return {ok: false, reason: 'fence-invalid'}; }
  const fits = value !== null && typeof value === 'object' && Object.keys(value).length === FIELDS.length && FIELDS.every((key) => Object.hasOwn(value, key)) &&
    value.schemaVersion === VERSION && value.scope === scope && PHASES.includes(value.phase) && isTextOrNull(value.legacy) && isTextOrNull(value.reason);
  return fits ? {ok: true, fence: value} : {ok: false, reason: 'fence-invalid'};
}

/* true só quando a marca está lá, igual, depois de relida. */
export function writeFence(storage, scope, {phase, legacy, reason = null}) {
  const text = JSON.stringify({schemaVersion: VERSION, scope, phase, legacy, reason});
  try { storage.setItem(fenceKey(scope), text); } catch { /* quem decide é a releitura */ }
  try { return storage.getItem(fenceKey(scope)) === text; } catch { return false; }
}

/* Resumo do save V1, só para perceber que mudou. null quando não há save. Não é segurança. */
export function legacyMark(storage, legacyKey) {
  const text = storage.getItem(legacyKey) ?? null;
  if (text === null) return null;
  let a = 7, b = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = (Math.imul(a, 31) + c) | 0; b = Math.imul(b ^ c, 0x01000193); }
  return [text.length, a >>> 0, b >>> 0].map((n) => n.toString(36)).join('-');
}

/* A V2 pode mexer nesta conta? null quando sim. */
export function storyProblem({storage, scope, legacyKey}) {
  const {ok, reason, fence} = readFence(storage, scope);
  if (!ok) return reason;
  let now;
  try { now = legacyMark(storage, legacyKey); } catch { return 'storage-unavailable'; }
  if (!fence) return now === null ? null : 'cutover-required';
  if (fence.phase !== 'v2') return 'cutover-' + fence.phase;
  return now === null || now === fence.legacy ? null : 'legacy-changed';
}

/* A V1 pode mexer nesta conta? null quando sim. */
export function legacyProblem({storage, scope, storyKey}) {
  const {ok, reason, fence} = readFence(storage, scope);
  if (!ok) return reason;
  if (fence) return 'legacy-closed';
  try { return (storage.getItem(storyKey) ?? null) === null ? null : 'story-save-found'; } catch { return 'storage-unavailable'; }
}
