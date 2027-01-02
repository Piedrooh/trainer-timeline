/* Roteiros de conferência. Só dizem para onde ir: quem anda é a FIELD-B, com a mesma colisão do direcional. */
const a = (id) => ({area: id}), d = (id) => ({porta: id}), p = (x, y) => ({ponto: {x, y}});
export const ROTEIROS = Object.freeze({
  /* píer, vila, estação, toca e regresso: sobe pelo oeste e desce pelo leste */
  principal: [a('praia-oeste'), a('campo'), a('vila'), a('recanto'), a('planalto-oeste'), a('trilha-norte'), a('estacao'), d('ilha-estacao'),
    p(150, 200), p(150, 130), p(272, 140), p(400, 138), p(470, 180), p(272, 225), d('estacao-ilha'),
    a('clareira'), a('fazenda'), a('toca'), d('ilha-toca'), p(185, 300), p(185, 430), p(190, 545), p(185, 430), p(185, 300), d('toca-ilha'),
    a('recanto-rocha'), a('praia-leste'), a('pier')],
  /* o caminho alternativo, ao contrário: sobe pelo leste e desce pelo oeste */
  alternativo: [a('praia-leste'), a('recanto-rocha'), a('toca'), d('ilha-toca'), p(185, 300), d('toca-ilha'), a('fazenda'), a('clareira'), a('estacao'), d('ilha-estacao'), p(200, 160), d('estacao-ilha'),
    a('trilha-norte'), a('planalto-oeste'), a('vila'), a('recanto'), a('campo'), a('praia-oeste'), a('pier')],
});

/** Guia que segue um roteiro: chame `passo()` a cada quadro. Devolve 'andando', 'fim' ou {erro}. */
export function criaGuia(campo, areas, roteiro) {
  let k = -1, rota = false, mapa = null, parado = 0;
  const alvoDe = (q) => q.porta ? {doorId: q.porta} : q.ponto ?? areas.find((r) => r.id === q.area);
  const segue = () => { k++; rota = false; };
  segue();
  return {
    get etapa() { return roteiro[k]; },
    passo(eventos = []) {
      const q = roteiro[k];
      if (!q) return 'fim';
      const v = campo.vista();
      if (eventos.some((e) => e.type === 'map-changed')) { if (!q.porta) return {erro: 'trocou de mapa fora da hora', etapa: q}; segue(); mapa = v.mapId; return 'andando'; }
      if (!rota) {
        const r = campo.campo.moveTo(alvoDe(q));
        if (!r.ok) return {erro: r.reason, etapa: q, mapa: v.mapId};
        rota = true; parado = 0; return 'andando';
      }
      const fim = eventos.find((e) => e.type === 'path-ended');
      if (fim && !q.porta) { const t = alvoDe(q); if (Math.hypot(v.actor.x - t.x, v.actor.y - t.y) > 40) return {erro: 'parou longe: ' + fim.reason, etapa: q, x: v.actor.x, y: v.actor.y}; segue(); return roteiro[k] ? 'andando' : 'fim'; }
      if (fim && fim.reason !== 'map-changed') return {erro: 'porta: ' + fim.reason, etapa: q, x: v.actor.x, y: v.actor.y};
      if (++parado > 60 * 90) return {erro: 'demorou demais', etapa: q};
      return 'andando';
    },
  };
}
