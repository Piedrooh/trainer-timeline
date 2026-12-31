/* Desenho das expedições: transforma o estado do motor numa lista de carimbos. A tela executa a lista (pinta) e o gravador do GIF também. */
(function (raiz, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else raiz.DesenhoExpedicao = f(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var BAL = { emocao: [2, 9], duvida: [3, 10] };
  function camera(J, vw, vh) { var m = J.m, x = J.eu.x - vw / 2, y = J.eu.y - 16 - vh / 2; x = m.w <= vw ? (m.w - vw) / 2 : Math.max(0, Math.min(m.w - vw, x)); y = m.h <= vh ? (m.h - vh) / 2 : Math.max(0, Math.min(m.h - vh, y)); return [Math.round(x), Math.round(y)]; }
  /* carimbo: [imagem, sx, sy, sw, sh, dx, dy, dw, dh, alfa, espelha, mistura] em pixels da tela lógica */
  function quadro(J, A, vw, vh) {
    var c = camera(J, vw, vh), cx = c[0], cy = c[1], o = [], m = J.m, d = m.d, agua = J.meio === 'agua', t = J.t, seco = agua ? '-agua' : '';
    var p = function (img, sx, sy, sw, sh, x, y, w, h, a, e, b) { x -= cx; y -= cy; if (x > vw || y > vh || x + w < 0 || y + h < 0 || a <= 0) return; o.push([img, sx, sy, sw, sh, x, y, w, h, a === undefined ? 1 : a, e ? 1 : 0, b || 0]); };
    o.push([d.chao, cx, cy, vw, vh, 0, 0, vw, vh, 1, 0, 0]);
    J.deriva.forEach(function (q) { var a = Math.min(1, q.t / .4, ((q.t0 || 2) - q.t) / .3); p('fx-bolha.png', q.q * 24, 0, 24, 24, q.x - 12, q.y - 12, 24, 24, a * .85); });
    var L = []; d.objs.forEach(function (b) { var s = d.sp[b[0]]; L.push([b[3], function () { p(d.fl[0][0], s[0], s[1], s[2], s[3], b[1], b[2], s[2], s[3], 1, b[4]); }]); });
    /* o que muda: terra que vira buraco, moita que some, fóssil que sai da pedra */
    (d.mudaveis || []).forEach(function (b) { var n = J.m.livre[b.id] || b.item && (J.descobertas[b.item] || J.fase === 'descobre' && J.item.item === b.item) ? b.depois : b.peca; if (!n) return; var s = d.sp[n], c = b.x, z = b.depois && J.m.livre[b.id] ? b.y - 30 : b.y; L.push([z, function () { p(d.fl[0][0], s[0], s[1], s[2], s[3], Math.round(c - s[2] / 2), b.y - s[3], s[2], s[3], 1, b.esp); }]); });
    var boia = agua ? Math.sin(t * 2.6) * 1.2 : 0, ator = function (W, nome, por) { var a = A.atores[nome]; if (!a) return; if(a.novo&&typeof TrainerSprites!=='undefined'){
      var dive=agua&&a.dive,f;if(dive){f=TrainerSprites.dive(W.d,!!W.anda||J.fase==='sobe',J.t*1000);}else{var c=W.spriteClock||(W.spriteClock=TrainerSprites.clock()),cfg=TrainerSprites.config(a.gender);f=TrainerSprites.step(c,J.t*1000,{dir:W.d,moving:!!W.anda,phase:W.f/(7*cfg.runCounts[W.d]*cfg.runFrameMs/1000),blocked:agua||J.fase!=='livre'||!!J.fala,noIdle2:!!J.noIdle2,gender:a.gender});}
      var k=1,ax=f.ax*k,ay=f.ay*k,ct=!agua&&m.raso(W.x,W.y)?5:0,ra=Math.round(ct*k*.6),h=f.h-ct-(ct?f.h-f.ay:0);
      var sobe=J.fase==='sobe'?J.ft*J.ft*46:J.fase==='mergulha'?-Math.min(1,J.ft/.4)*22:0,al=J.fase==='sobe'?1-J.ft*.7:J.fase==='mergulha'?1-Math.max(0,J.ft-.2)/.25:1;
      p(dive?'ator-treinador-dive.png':'ator-treinador-land.png',f.col*f.w,f.row*f.h,f.w,h,Math.round(W.x-ax),Math.round(W.y-ay+2+boia*por-sobe+ra),f.w*k,h*k,Math.max(0,al));
      if(ct)p('fx-agua.png',Math.floor(t/.4)%3*24,0,24,10,Math.round(W.x-12),Math.round(W.y-ct*k+ra-4),24,10,1);
      return;
    } var n = a.eu ? a.n[W.d] : 4, f = W.anda ? (a.eu ? 1 + Math.floor(W.f) % n : Math.floor(W.f * (a.ritmo || 1)) % a.n[0]) : 0, w = a.fw * a.k, h = a.fh * a.k, sobe = J.fase === 'sobe' ? J.ft * J.ft * 46 : J.fase === 'mergulha' ? -Math.min(1, J.ft / .4) * 22 : 0, al = J.fase === 'sobe' ? 1 - J.ft * .7 : J.fase === 'mergulha' ? 1 - Math.max(0, J.ft - .2) / .25 : 1;
      var pe = a.pes ? a.pes[W.d] : a.pe || 0, v = m.raso(W.x, W.y) && J.fase !== 'sobe', ct = v ? (a.eu ? 5 : Math.max(2, Math.min(9, Math.round(a.alt * .17)))) : 0, ra = Math.round(ct * a.k * .6), hh = a.fh - pe - ct, X = Math.round(W.x - w / 2), Y = Math.round(W.y - (a.fh - pe) * a.k + 2 + boia * por - sobe + ra);
      p('ator-' + nome + seco + '.png', f * a.fw, W.d * a.fh, a.fw, v ? hh : a.fh, X, Y, w, v ? hh * a.k : h, Math.max(0, al));
      if (v && J.fase !== 'mergulha') { var lar = a.eu ? 24 : Math.max(24, Math.round(a.larg * a.k * .95) + 6); if (lar < 36) lar = 24; for (var q = 0; q <= lar - 24; q += Math.max(1, lar - 24)) p('fx-agua.png', Math.floor(t / .4) % 3 * 24, 0, 24, 10, Math.round(W.x - lar / 2) + q, Math.round(W.y - ct * a.k + ra - 4), 24, 10, 1); } };
    L.push([J.eu.y, function () { ator(J.eu, A.eu || 'piedro', 1); }]); /* colado no treinador, o companheiro fica atrás: ninguém some da tela */ if (J.comp) L.push([Math.hypot(J.co.x - J.eu.x, J.co.y - J.eu.y) < 24 ? Math.min(J.co.y, J.eu.y) - .1 : J.co.y - .1, function () { ator(J.co, J.comp.id, -1); }]);
    L.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (q) { q[1](); });
    (d.coberturas || []).forEach(function (k) { p(k.img, 0, 0, k.w, k.h, k.x, k.y, k.w, k.h, J.tampa[k.id] === undefined ? 1 : J.tampa[k.id]); });
    J.fx.forEach(function (f) { if (f.cortina) bolha(f); });
    d.cortinas.forEach(function (b) { var s = d.sp[b[0]]; p(d.fl[0][0], s[0], s[1], s[2], s[3], b[1], b[2], s[2], s[3], J.atras === b[5] ? .42 : 1, b[4]); });
    function bolha(f) { var q = f.t < .5 ? 3 + Math.floor(f.t * 8) : f.t < 1.05 ? 6 : 11 + (f.t > 1.18 ? 1 : 0); p('fx-bolha.png', q * 24, 0, 24, 24, f.x - 12, f.y - 12, 24, 24, .95); }
    d.interacoes.forEach(function (i) { if (i.tipo === 'nascente') { var forte = J.nascenteForte(i), ja = J.descobertas[i.item]; if (forte && J.fase !== 'descobre') for (var k = 0; k < 7; k++) { var u = (t * 1.5 + k / 7) % 1; p('fx-bolha.png', (4 + k % 4) * 24, 0, 24, 24, i.x_item - 12 + Math.sin(k * 2.4 + t * 3) * 11, i.y_item + 6 - u * 46, 24, 24, 1 - u * .6); }
      if (!ja) { var h = J.fase === 'descobre' ? Math.min(1, J.ft / .9) * 26 : 0; if (!forte || J.fase === 'descobre') p('fx-perola.png', 0, 0, 16, 16, i.x_item - 8, i.y_item - 8 - h, 16, 16, 1); if (!forte && J.fase === 'livre') p('fx-brilho.png', Math.floor(t * 9) % 10 * 40, 0, 40, 40, i.x_item - 20, i.y_item - 22, 40, 40, .9); } } });
    if (J.fase === 'descobre' && J.item.peca) { var it = d.sp[J.item.peca], ih = Math.min(1, J.ft / .9) * 26; p(d.fl[0][0], it[0], it[1], it[2], it[3], Math.round(J.item.x - it[2] / 2), Math.round(J.item.y - it[3] - 4 - ih), it[2], it[3], 1); }
    J.fx.forEach(function (f) { if (f.cortina) return; if (f.q === 'cava') p('fx-cava.png', Math.min(8, Math.floor(f.t * 13)) * 56, 0, 56, 56, f.x - 28, f.y - 48, 56, 56, 1); else if (f.q === 'corte') p('fx-corte.png', Math.min(8, Math.floor(f.t * 20)) * 72, 0, 72, 72, f.x - 36, f.y - 36, 72, 72, 1); else if (f.q === 'folhas') p('fx-folhas.png', Math.min(9, Math.floor(f.t * 13)) * 48, 0, 48, 48, f.x - 24, f.y - 30, 48, 48, 1); else if (f.q === 'bolha') bolha(f); else if (f.q === 'mergulho') p('fx-mergulho.png', Math.min(7, Math.floor(f.t * 13)) * 56, 0, 56, 56, f.x - 28, f.y - 44, 56, 56, 1); else if (f.q === 'brilho') p('fx-brilho.png', Math.min(9, Math.floor(f.t * 11)) * 40, 0, 40, 40, f.x - 40, f.y - 40, 80, 80, 1); });
    if (agua) { /* luz da superfície: a rede de luz é o tile de água da própria folha, passando devagar */ var z = m.pt.nascente || m.pt.chegada, off = Math.floor(t * 5) % 24; for (var gy = -6; gy < 6; gy++) for (var gx = -9; gx < 9; gx++) { var X = z.x + gx * 24 + off, Y = z.y + gy * 24 + Math.floor(off / 2), q = 1 - Math.hypot((X + 12 - z.x) / 200, (Y + 12 - z.y) / 130); if (q > 0 && !m.fechado(X + 12, Y + 12)) p('fx-luz.png', 0, 0, 24, 24, X, Y, 24, 24, Math.min(.34, q * .5), 0, 'screen'); } }
    if (d.luz) o.push([d.luz, cx / 8, cy / 8, vw / 8, vh / 8, 0, 0, vw, vh, 1, 0, 'multiply']);
    if (J.balao && J.comp) { var b = BAL[J.balao.q], a = A.atores[J.comp.id]; p('fx-baloes.png', Math.floor(t * 8) % b[1] * 16, b[0] * 16, 16, 16, J.co.x - 8, J.co.y - (a.alt || a.fh) * a.k - 18, 16, 16, 1); }
    if (J.escuro > 0) o.push(['#04101f', 0, 0, 0, 0, 0, 0, vw, vh, J.escuro, 0, 0]);
    return o;
  }
  function pinta(ctx, o, I) { for (var i = 0; i < o.length; i++) { var q = o[i]; ctx.globalAlpha = q[9]; ctx.globalCompositeOperation = q[11] || 'source-over'; ctx.imageSmoothingEnabled = q[11] === 'multiply'; if (q[0][0] === '#') { ctx.fillStyle = q[0]; ctx.fillRect(q[5], q[6], q[7], q[8]); continue; } var im = I[q[0]]; if (!im) continue; if (q[10]) { ctx.save(); ctx.translate(q[5] + q[7], q[6]); ctx.scale(-1, 1); ctx.drawImage(im, q[1], q[2], q[3], q[4], 0, 0, q[7], q[8]); ctx.restore(); } else ctx.drawImage(im, q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  return { quadro: quadro, pinta: pinta, camera: camera };
});
