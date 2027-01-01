/* Contagem sintética: quantas respostas, de que tipo e por quê. Guarda a chave da espécie e nunca ID, apelido ou conta. */
export function createTelemetry({maxKeys = 200} = {}) {
  let total = 0;
  const status = {real: 0, partial: 0, fallback: 0};
  const reasons = new Map();
  let dropped = 0;
  return Object.freeze({
    record(profile) {
      total++;
      status[profile.status]++;
      for (const r of profile.reasons) {
        const slot = reasons.get(r) ?? {count: 0, keys: new Set()};
        slot.count++;
        const key = profile.key ?? '(sem chave)';
        if (slot.keys.has(key) || slot.keys.size < maxKeys) slot.keys.add(key);
        else dropped++;
        reasons.set(r, slot);
      }
    },
    report: () => ({total, status: {...status}, dropped,
      reasons: Object.fromEntries([...reasons].sort(([a], [b]) => (a < b ? -1 : 1)).map(([r, s]) => [r, {count: s.count, keys: [...s.keys].sort()}]))})
  });
}
