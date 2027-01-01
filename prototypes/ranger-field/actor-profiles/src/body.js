/* Contas de corpo que o rancho já faz, copiadas de tools/tt.js em bf9b922. Não mudam tamanho nenhum: só dizem qual é. */

/* Régua de tamanho (ttTamK): altura na Pokédex em metros → altura na tela em px. Aprovada pelo Bruno; não mexer. */
const RULER = [[0, 22], [.4, 23.2], [.6, 25.7], [.8, 28.4], [1, 31], [1.5, 37.5], [2, 44], [2.5, 47], [3.5, 53], [4.5, 59.2], [9, 80]];

export function rulerScale(metres, ch) {
  let px = RULER[RULER.length - 1][1];
  for (let i = 1; i < RULER.length; i++) {
    if (metres <= RULER[i][0]) {
      const [a, b] = [RULER[i - 1], RULER[i]];
      px = a[1] + (b[1] - a[1]) * (metres - a[0]) / (b[0] - a[0]);
      break;
    }
  }
  return Math.max(.85, Math.min(1.8, Math.round(px / Math.max(1, ch) * 100) / 100));
}

/* criaMorador e portalCandidates: meia largura que bate no cenário, e altura livre que o corpo pede acima do pé. */
export const ranchRadius = (lw, k) => Math.max(4, lw * k * .32);
export const ranchReach = (lw, k) => Math.max(22, lw * k * .95);

/* cabe(): quem vai na proa da lancha. */
export const fitsBoat = (lw, ch, k) => lw * k <= 32.5 && ch * k <= 42.5;
