/* Intenção de quem joga → deslocamento. Fica fora do cálculo de colisão de propósito:
   a diagonal é normalizada aqui, uma vez, e o deslize nunca é esticado de volta.
   `distance` (pixels neste passo) vem do host; este módulo não conhece velocidade nenhuma. */
export function intentDelta(dx, dy, distance) {
  if (![dx, dy, distance].every(Number.isFinite) || distance <= 0) return {x: 0, y: 0};
  /* Dividir pelo maior lado antes evita estouro com vetores enormes. */
  const big = Math.max(Math.abs(dx), Math.abs(dy));
  if (big === 0) return {x: 0, y: 0};
  const ux = dx / big;
  const uy = dy / big;
  const size = Math.hypot(ux, uy);
  return {x: ux / size * distance, y: uy / size * distance};
}
