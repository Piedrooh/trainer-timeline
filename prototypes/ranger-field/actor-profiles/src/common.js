/* Erro de montagem (dados ou opção impossível). Pergunta ruim durante o jogo nunca lança: vira perfil reserva com motivo. */
export class ProfileError extends Error {
  constructor(code, detail) {
    super(detail ? code + ': ' + detail : code);
    this.name = 'ProfileError';
    this.code = code;
  }
}

export const positive = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0;

/* Lê um campo sem deixar um getter ou Proxy defeituoso derrubar quem chamou. */
export function peek(o, name) {
  try {
    return o !== null && typeof o === 'object' ? o[name] : undefined;
  } catch {
    return undefined;
  }
}
