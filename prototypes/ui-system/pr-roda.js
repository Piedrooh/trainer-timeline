/* RODA_START: onde fica cada ação em volta do Pokémon. itens = [{l,a}] e nome = {l,a} são medidas; caixa = {e,c,d,b}, a distância do corpo até
   cada beirada; corpo = meia altura dele. Abre para cima; perto da beirada gira até caber tudo, sem um cobrir o outro. Devolve x do meio e y do alto. */
export function roda(itens, nome, caixa, corpo) {
  var R = Math.max(104, Math.min(124, corpo + 50)), passo = Math.max(2 * Math.asin(44 / R), [0, 0, 1.45, 1][itens.length] || 0), bom = null;
  /* quanto uma peça cobre a outra: a ação é o botão redondo e, embaixo, o rótulo; o nome é uma peça só */
  function caixas(p) { return p.a < 50 ? [[p.x - p.l / 2, p.y, p.x + p.l / 2, p.y + p.a]] : [[p.x - 24, p.y, p.x + 24, p.y + 52], [p.x - p.l / 2, p.y + 54, p.x + p.l / 2, p.y + p.a]]; }
  function bate(p, q) { var s = 0; caixas(p).forEach(function (f) { caixas(q).forEach(function (g) { s += Math.max(0, Math.min(f[2], g[2]) - Math.max(f[0], g[0]) + 3) * Math.max(0, Math.min(f[3], g[3]) - Math.max(f[1], g[1]) + 3); }); }); return s; }
  [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180].forEach(function (giro) {
    var pos = itens.map(function (q, i) { var g = giro * Math.PI / 180 + (i - (itens.length - 1) / 2) * passo; return {x: R * Math.sin(g), y: -R * Math.cos(g) - 26, l: q.l, a: q.a}; });
    [1, -1].forEach(function (lado) {
      var n = {x: 0, y: lado > 0 ? Math.max(46, corpo + 14) : -Math.max(46, corpo + 14) - nome.a, l: nome.l, a: nome.a}, k = 0, custo;
      while (k++ < 60 && pos.some(function (p) { return bate(p, n) > 0; })) n.y += 4 * lado;
      var tudo = pos.concat(n), e = 1e9, c = 1e9, d = -1e9, b = -1e9, dx, dy;
      tudo.forEach(function (p, i) { e = Math.min(e, p.x - p.l / 2); d = Math.max(d, p.x + p.l / 2); c = Math.min(c, p.y); b = Math.max(b, p.y + p.a); });
      dx = Math.max(0, -caixa.e - e) || -Math.max(0, d - caixa.d); dy = Math.max(0, -caixa.c - c) || -Math.max(0, b - caixa.b);
      custo = Math.abs(giro) * .2 + (lado < 0 ? 12 : 0) + (Math.abs(n.y) - corpo) * .1 + (Math.abs(dx) + Math.abs(dy)) * 2 + (d - e > caixa.e + caixa.d || b - c > caixa.c + caixa.b ? 500 : 0);
      pos.forEach(function (p, i) { for (var j = 0; j < i; j++) custo += bate(p, pos[j]); });
      if (!bom || custo < bom.custo) bom = {custo: custo, itens: pos.map(function (p) { return {x: p.x + dx, y: p.y + dy}; }), nome: {x: n.x + dx, y: n.y + dy}, e: e + dx, c: c + dy, d: d + dx, b: b + dy};
    });
  });
  return bom;
}
/* RODA_END */
