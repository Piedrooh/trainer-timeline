/* Erros de montagem e leituras de entrada que todos os arquivos usam. */

/* Erro de montagem (mapa, peça ou perfil impossível). Entrada ruim durante o jogo nunca lança. */
export class BridgeError extends Error {
  constructor(code, detail) {
    super(detail ? code + ': ' + detail : code);
    this.name = 'BridgeError';
    this.code = code;
  }
}

export function need(ok, code, detail) {
  if (!ok) throw new BridgeError(code, detail);
}

export const isPoint = (p) => p !== null && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.y);

export const isRect = (r) => r !== null && typeof r === 'object' && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0;

/* Lista de textos sem buraco. Um array esparso não passa. */
export const isNames = (v) => Array.isArray(v) && Array.from(v).every((a) => typeof a === 'string');
