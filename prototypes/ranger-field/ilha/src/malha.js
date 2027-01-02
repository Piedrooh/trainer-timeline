/* Desenho de conferência: a malha que a física usa de verdade, por cima da cena. Não entra no jogo. */
const COR = {solido: '#ff2f4a66', fio: '#ffffff', porta: '#ffd23a', corpo: '#00e5ff', alvo: '#ffffff', niveis: ['#3aa0ff26', '#3affa026', '#ffb63a30']};

/** Peças sólidas do mapa, como o círculo as encontra: [[x, y], ...] */
export function pecas(mapa, {aberta = false} = {}) {
  const T = 16, out = [], feito = new Map();
  for (const r of mapa.refine ?? []) if (r.cell) feito.set(r.cell.join(), r.pieces.map((p) => p.points)); else if (!aberta) out.push(...r.pieces.map((p) => p.points));
  mapa.grids.collision.forEach((l, cy) => [...l].forEach((c, cx) => { if (c !== '#') return; const q = feito.get(cx + ',' + cy), x = cx * T, y = cy * T; if (q) out.push(...q); else out.push([[x, y], [x + T, y], [x + T, y + T], [x, y + T]]); }));
  return out;
}

export function desenhaMalha(ctx, mapa, info, raio, lista) {
  const z = info.zoom, X = (x) => (x - info.view.x) * z - info.sub.x, Y = (y) => (y - info.view.y) * z - info.sub.y, v = info.view, T = 16;
  ctx.save();
  for (let cy = Math.max(0, v.y >> 4); cy <= Math.min(mapa.height / T - 1, (v.y + v.h) >> 4); cy++) for (let cx = Math.max(0, v.x >> 4); cx <= Math.min(mapa.width / T - 1, (v.x + v.w) >> 4); cx++) {
    ctx.fillStyle = COR.niveis[+mapa.grids.level[cy][cx]]; ctx.fillRect(X(cx * T), Y(cy * T), T * z, T * z);
  }
  ctx.fillStyle = COR.solido; ctx.beginPath();
  for (const p of lista) {
    if (p.every(([x]) => x < v.x) || p.every(([x]) => x > v.x + v.w) || p.every(([, y]) => y < v.y) || p.every(([, y]) => y > v.y + v.h)) continue;
    p.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath();
  }
  ctx.fill(); ctx.lineWidth = Math.max(1, z / 3);
  ctx.strokeStyle = COR.porta; for (const d of mapa.doors) ctx.strokeRect(X(d.trigger.x), Y(d.trigger.y), d.trigger.w * z, d.trigger.h * z);
  for (const s of mapa.stairs) ctx.strokeRect(X(s.cell.cx * T), Y(s.cell.cy * T), s.cell.cw * T * z, s.cell.ch * T * z);
  ctx.strokeStyle = COR.alvo; for (const e of mapa.entities) { ctx.beginPath(); ctx.arc(X(e.x), Y(e.y), 3 * z, 0, 7); ctx.stroke(); }
  ctx.strokeStyle = COR.corpo; for (const a of [info.vista.actor, ...info.vista.actors]) { ctx.beginPath(); ctx.arc(X(a.x), Y(a.y), raio * z, 0, 7); ctx.stroke(); }
  ctx.restore();
}
