/* Troca de corpo: evolução, troca de folha ou de forma. Decide só quando a colisão nova pode valer.
   Nunca move ninguém e nunca olha nem devolve ID, apelido, Nature ou save. */

const shapeOf = (c) => JSON.stringify([c.kind, c.footprint, c.radius]);

/* fits(collision) pergunta ao mapa se a colisão nova cabe onde o Pokémon está. Só `true` conta.
   Devolve {changed, visual, collision, pending, reason}:
     visual     perfil que o desenho já pode usar
     collision  colisão que vale agora
     pending    colisão que espera espaço, ou null. Enquanto houver, pergunte de novo quando ele andar */
export function planBodyChange(current, next, fits) {
  const out = (changed, collision, pending, reason) => Object.freeze({changed, visual: next, collision, pending, reason});
  if (current.bodyVersion === next.bodyVersion) return out(false, current.collision, null, null);
  if (shapeOf(current.collision) === shapeOf(next.collision)) return out(true, next.collision, null, null);
  let ok = false;
  let reason = 'no-room';
  try {
    ok = typeof fits === 'function' ? fits(next.collision) : undefined;
    if (ok === undefined) reason = 'no-oracle';
    /* Resposta que só chega depois não serve para decidir agora; a falha dela não pode virar erro solto. */
    if (typeof ok?.then === 'function') {
      reason = 'async-oracle';
      Promise.resolve(ok).catch(() => {});
    }
  } catch {
    reason = 'oracle-failed';
  }
  return ok === true ? out(true, next.collision, null, null) : out(true, current.collision, next.collision, reason);
}
