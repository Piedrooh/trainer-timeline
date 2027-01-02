/* Andar até o lugar tocado. Quem acha o caminho é a FIELD-B. Encostado numa quina apertada ela pode responder que não há caminho: aí ele volta
   sobre os próprios passos, por onde entrou, e a busca é refeita no caminho. Quase sempre o primeiro passo resolve; nunca passa de 2,6 s. */
const PASSO = 160, TENTA = 50, LIMITE = 2600, T = 16, PEGADA = 5;
export function criaToque(campo) {
  let solto = null, rastro = [], mapa = null;
  /** Lugares para onde tentar sair: primeiro o rastro, de trás para a frente; depois as células abertas coladas, da mais perto para a mais longe; depois os oito lados. */
  function saidas(a, m) {
    const cx = Math.floor(a.x / T), cy = Math.floor(a.y / T), l = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (m.grids.collision[cy + j]?.[cx + i] === '.') l.push([(cx + i) * T + 8, (cy + j) * T + 8]);
    l.sort((p, q) => Math.hypot(p[0] - a.x, p[1] - a.y) - Math.hypot(q[0] - a.x, q[1] - a.y));
    for (let k = 0; k < 8; k++) l.push([a.x + Math.cos(k * 3 * Math.PI / 4) * 40, a.y + Math.sin(k * 3 * Math.PI / 4) * 40]);
    return [...rastro].reverse().concat(l);
  }
  const api = {
    vai(alvo, t) {
      solto = null; if (campo.campo.moveTo(alvo).ok) return true;
      const v = campo.vista(); solto = {alvo, ate: t + LIMITE, troca: t + PASSO, tenta: t + TENTA, k: 0, l: saidas(v.actor, campo.mundo.maps.find((m) => m.id === v.mapId))};
      return false;
    },
    /** Chame a cada quadro: guarda os últimos passos. */
    anota() {
      const v = campo.vista(), a = v.actor, u = rastro.at(-1); if (mapa !== v.mapId) { mapa = v.mapId; rastro = []; }
      if (!solto && (!u || Math.hypot(u[0] - a.x, u[1] - a.y) >= PEGADA)) { if (u && Math.hypot(u[0] - a.x, u[1] - a.y) > 40) rastro = []; rastro.push([a.x, a.y]); if (rastro.length > 24) rastro.shift(); }
    },
    /** Direção deste quadro: [0, 0] quando a busca já cuida do caminho. */
    passo(t) {
      if (!solto) return [0, 0];
      if (t >= solto.tenta) { if (campo.campo.moveTo(solto.alvo).ok || t > solto.ate) { solto = null; return [0, 0]; } solto.tenta = t + TENTA; }
      if (t >= solto.troca) { solto.k++; solto.troca = t + PASSO; }
      const p = solto.l[solto.k % solto.l.length], a = campo.vista().actor;
      const dx = p[0] - a.x, dy = p[1] - a.y, n = Math.hypot(dx, dy); if (n < 3) { solto.k++; solto.troca = t + PASSO; } return n < 1 ? [0, 0] : [dx / n, dy / n];
    },
    solta() { solto = null; },
    para() { solto = null; campo.campo.cancelMove(); },
  };
  return api;
}
