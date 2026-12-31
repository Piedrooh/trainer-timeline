/* Tela das expedições dentro do PokeRanch. O rancho entrega o companheiro e o treinador prontos e recebe de volta o que foi achado;
   aqui não há nada do motor dos habitats. Sem mapa na tela (Bruno, 31/12: "é pra exploração mesmo"). */
(function (raiz) {
  'use strict';
  var IMG = {}, DADOS = {}, FX = ['mergulho', 'cava', 'corte', 'folhas', 'bolha', 'brilho', 'perola', 'agua', 'baloes', 'luz'], EXP = raiz.EXPLORAR_DADOS, dentro = null;
  function u(base, n) { return base + 'img/expedicoes/mapas/' + n + '?v=' + EXP.v; }
  function img(base, n) { return IMG[n] || (IMG[n] = new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { delete IMG[n]; no(new Error(n)); }; i.src = u(base, n); })); }
  function mapa(base, n) { return DADOS[n] || (DADOS[n] = fetch(u(base, n + '.json')).then(function (r) { if (!r.ok) throw new Error(n); return r.json(); }).catch(function (e) { delete DADOS[n]; throw e; })); }
  /* tudo o que uma expedição usa; pode ser chamado antes, quando o treinador chega perto da entrada */
  function prepara(base, id) {
    var X = EXP.expedicoes[id], M = {}, I = {};
    return Promise.all(X.mapas.map(function (n) { return mapa(base, n).then(function (d) { M[n] = d; }); })).then(function () {
      var l = FX.map(function (k) { return 'fx-' + k + '.png'; }); X.mapas.forEach(function (n) { var d = M[n]; l.push(d.chao); if (d.luz) l.push(d.luz); if (d.fl[0]) l.push(d.fl[0][0]); (d.coberturas || []).forEach(function (c) { l.push(c.img); }); });
      return Promise.all(l.map(function (n) { return img(base, n).then(function (i) { I[n] = i; }); }));
    }).then(function () { return { X: X, M: M, I: I }; });
  }
  function solta(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('folha')); }; i.src = src; }); }
  /* folha de andar de qualquer Pokémon, com as 8 direções; embaixo da água ela ganha a mesma paleta do mapa */
  function folha(im, fw, fh, n, dirs, y0) { var c = document.createElement('canvas'); c.width = fw * n; c.height = fh * 8; var g = c.getContext('2d'); for (var d = 0; d < 8; d++) g.drawImage(im, 0, y0 + (d < dirs ? d : 0) * fh, fw * n, fh, 0, d * fh, fw * n, fh); return c; }
  function azul(c) { var o = document.createElement('canvas'); o.width = c.width; o.height = c.height; var g = o.getContext('2d'); g.drawImage(c, 0, 0);
    try { var D = g.getImageData(0, 0, o.width, o.height), a = D.data; for (var i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; var m = (a[i] + a[i + 1] + a[i + 2]) / 3; a[i] = m + (a[i] - m) * 1.12 + 6; a[i + 1] = (m + (a[i + 1] - m) * 1.12) * 1.12 + 12; a[i + 2] = (m + (a[i + 2] - m) * 1.12) * 1.2 + 18; } g.putImageData(D, 0, 0); } catch (e) { } return o; }
  function atores(op, agua) {
    var C = op.companheiro, w = C.w, soma = w[3].reduce(function (a, b) { return a + b; }, 0) / 60 || 1, A = { eu: 'treinador', atores: {} };
    var novo=op.eu.novo?Promise.all([solta(op.eu.novo.land),op.eu.novo.dive?solta(op.eu.novo.dive):Promise.resolve(null)]).catch(function(){return null;}):Promise.resolve(null);
    return Promise.all([solta(C.src), solta(op.eu.src),novo]).then(function (r) {
      var c = folha(r[0], w[0], w[1], w[2], w[4].length, w[5] || 0), e = folha(r[1], 24, 32, Math.floor(r[1].naturalWidth / 24), 8, 0), I = { 'ator-comp.png': c, 'ator-treinador.png': e };
      if (agua) { I['ator-comp-agua.png'] = azul(c); I['ator-treinador-agua.png'] = azul(e); }
      A.atores.comp = { fw: w[0], fh: w[1], n: [w[2]], k: C.k || 1, pes: [0, 1, 2, 3, 4, 5, 6, 7].map(function (d) { return w[4][d < w[4].length ? d : 0] || 0; }), alt: C.alto, larg: C.largo, ritmo: w[2] / soma / 6 };
      A.atores.treinador = { fw: 24, fh: 32, n: op.eu.n, k: op.eu.k, eu: 1 };
      if(r[2]){A.atores.treinador.novo=1;A.atores.treinador.gender=op.eu.gender||'piedro';A.atores.treinador.dive=!!r[2][1];I['ator-treinador-land.png']=r[2][0];if(r[2][1])I['ator-treinador-dive.png']=r[2][1];}
      return { A: A, I: I };
    });
  }

  function abre(op) {
    if (dentro) return dentro; var J = null, A, I, vw = 480, vh = 300, S = 2, tec = {}, seg = 0, ant = 0, fim = false, rodando = false, saindo = false, X = EXP.expedicoes[op.id], textoVelho = {};
    var D = document.createElement('dialog'); D.className = 'explora'; D.setAttribute('aria-label', X.nome);
    D.innerHTML = '<canvas aria-label="Ande com as setas ou tocando no lugar" role="img"></canvas><div class="ex-topo"><div class="ex-lugar" role="status"></div><button type="button" class="ex-sai"></button></div><div class="ex-fala" role="status" hidden></div><button type="button" class="ex-acao" hidden></button>';
    var q = function (s) { return D.querySelector(s); }, cv = q('canvas'), g = cv.getContext('2d'), acao = q('.ex-acao'), sai = q('.ex-sai'), fala = q('.ex-fala'), lugar = q('.ex-lugar'); sai.textContent = X.textos.voltar;
    function poe(e, t) { if (textoVelho[e.className] !== t) { textoVelho[e.className] = t; e.textContent = t; } }
    function tam() { var w = innerWidth, h = innerHeight, d = Math.min(3, devicePixelRatio || 1); S = Math.max(1, Math.round(Math.max(1, Math.min(w / 360, h / 320)) * d) / d); vw = Math.ceil(w / S); vh = Math.ceil(h / S); cv.width = vw; cv.height = vh; cv.style.width = vw * S + 'px'; cv.style.height = vh * S + 'px'; }
    function hud() { var o = J.opcao(); acao.hidden = saindo || !o || !!(J.fala && o.tipo !== 'superficie'); if (o) poe(acao, o.titulo); fala.hidden = !J.fala; if (J.fala) poe(fala, J.fala.t); poe(lugar, J.m.d.props.nome); sai.hidden = J.fase === 'fora'; }
    var raf=0;function quadro(t) {
      if (!rodando) return; raf=requestAnimationFrame(quadro); if (t - ant < 14) return; var dt = Math.min(.1, (t - ant) / 1000 || 0); ant = t;
      try { if(op.valido&&!op.valido()){termina();return;} if(saindo&&J.fase==='livre')J.volta(); J.avanca(dt, { dx: (tec.r ? 1 : 0) - (tec.l ? 1 : 0), dy: (tec.d ? 1 : 0) - (tec.u ? 1 : 0) }); if (J.fase === 'fora') { termina(); return; } g.fillStyle = '#04101f'; g.fillRect(0, 0, vw, vh); raiz.DesenhoExpedicao.pinta(g, raiz.DesenhoExpedicao.quadro(J, A, vw, vh), I); hud(); } catch (e) { console.error(e); termina(); }
    }
    /* sempre dá para sair, e nada se perde: a descoberta já foi guardada na hora */
    function termina(erro) { if (fim) return; fim = true; rodando = false;sai.disabled=true;if(raf)cancelAnimationFrame(raf);raf=0; removeEventListener('resize', tam); removeEventListener('blur', para); if (op.aoSair) op.aoSair(!!erro); D.classList.remove('pronta', 'escura'); setTimeout(function () { if (D.open) D.close(); D.remove(); dentro = null; if (op.aoFechar) op.aoFechar(); }, erro ? 250 : 450); if (erro && op.falhou) op.falhou(); }
    function para() { tec = {}; seg = 0; if(J)J.eu.spriteClock=null; }
    function pedeSaida(){if(fim)return;saindo=true;para();if(!J){termina();return;}if(J.fase==='livre')J.volta();}
    function foco(e) { if (!J) return; var c = raiz.DesenhoExpedicao.camera(J, vw, vh); J.toque(e.clientX / S + c[0], e.clientY / S + c[1]); }
    cv.addEventListener('pointerdown', function (e) { if(J)J.eu.spriteClock=null;seg = 1; foco(e); }); cv.addEventListener('pointermove', function (e) { if (seg) foco(e); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { cv.addEventListener(n, function () { seg = 0; }); });
    var K = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    D.addEventListener('keydown', function (e) { if(J)J.eu.spriteClock=null;e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return; var k = K[e.code]; if (k) { tec[k] = 1; e.preventDefault(); return; } if (e.repeat || !J) return; if (e.code === 'KeyE' || (e.code === 'Enter' || e.code === 'Space') && e.target.tagName !== 'BUTTON') { e.preventDefault(); J.age(); } });
    D.addEventListener('keyup', function (e) { e.stopPropagation(); if (K[e.code]) tec[K[e.code]] = 0; });
    D.addEventListener('cancel', function (e) { e.preventDefault(); pedeSaida(); }); addEventListener('blur', para); addEventListener('resize', tam);
    acao.onclick = function () { if (J){J.eu.spriteClock=null;J.age();} D.focus(); }; sai.onclick = function () { pedeSaida(); D.focus(); }; D.tabIndex = -1;
    document.body.appendChild(D); D.showModal(); D.focus(); tam(); void D.offsetWidth;
    var escura = new Promise(function (ok) { setTimeout(function () { if (!fim) D.classList.add('escura'); setTimeout(ok, 520); }, op.espera || 0); });
    Promise.all([prepara(op.base, op.id), atores(op, X.meio === 'agua'), escura]).then(function (r) {
      if (fim) return;if(op.valido&&!op.valido()){termina();return;} A = r[1].A; I = Object.assign({}, r[0].I, r[1].I); var C = op.companheiro, comp = Object.assign({ id: 'comp', rotulo: C.nome }, A.atores.comp); comp[X.habilidade.id] = true;
      if (op.aoEntrar && op.aoEntrar()===false) {termina();return;}
      J = new raiz.Expedicao.Jogo(r[0].M, { expedicao: X, companheiro: comp, descobertas: op.achadas || [], direto: true, semente: Date.now() & 65535, evento: function (n, v) { if (n === 'descoberta' && op.aoAchar && op.aoAchar(v)===false) {J.diz('Não foi possível guardar a descoberta. Volte e tente novamente.',5);pedeSaida();} if (n === 'mudou' && op.som) op.som(X.habilidade.id); } });
      J.novoTrainer=!!A.atores.treinador.novo;J.noIdle2=matchMedia('(prefers-reduced-motion: reduce)').matches;api.jogo = J; D.classList.add('pronta'); rodando = true; ant = performance.now(); raf=requestAnimationFrame(quadro);
    }).catch(function (e) { console.warn('Expedição não abriu', e); termina(true); });
    var api = dentro = { fecha: function () { termina(); }, jogo: null, tela: function () { return { S: S, vw: vw, vh: vh }; } };
    return api;
  }
  raiz.Explorar = { abre: abre, prepara: prepara, aberta: function () { return !!dentro; }, atual: function () { return dentro; } };
})(window);
