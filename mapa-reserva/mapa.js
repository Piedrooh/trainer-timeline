/* Mapa da reserva (Bruno, 31/12: "Convive, antes do Android" e "Pq não põe o mapa mundi também?").
   Não conhece o motor: quem usa entrega o estado pronto em op.estado(). Só lê e destaca; nada aqui navega ou salva.
   Fechado, não custa nada: a imagem do mundo só baixa na primeira vez que abre, e o relógio só corre aberto. */
(function (raiz) {
  'use strict';
  var MUNDO = 'img/reserva/mundo-0211c818.webp', W = 4480, H = 3200;
  /* onde cada cena fica no mapa-múndi: x, y, largura, altura, nos mesmos pixels da cena */
  var LUGAR={usina:[96,1312,704,416],campo:[992,1312,704,416],centro:[1888,1312,704,416],floresta:[2784,1312,704,416],dojo:[3680,1312,704,416],celeiro:[992,704,704,576],jardim:[1888,704,704,416],
    escura:[1888,96,704,416],lago:[1056,2048,1536,560],montanha:[2784,1952,704,512],neve:[3680,1920,704,416],vale:[2784,2688,704,416],vulcao:[3680,2688,704,416]};
  var TEMPO = {sol: 'Sol', nuvens: 'Nuvens', neblina: 'Neblina', chuva: 'Chuva', tempestade: 'Tempestade', neve: 'Neve', granizo: 'Granizo', areia: 'Areia', brasas: 'Brasas'};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function conta(n) { return n === 0 ? 'ninguém' : n === 1 ? '1 morador' : n + ' moradores'; }

  /* op: base, titulo (h1 com o nome da área), palco (a cena), nomes, estado(), retrato(m), treinador(), aoAbrir()
     estado(): {atual, eu: [x, y] ou null, com: morador ou null, comArea, clima: {area: tipo}, gente: {area: [{id, nome, m}]}, cor: 'rgb()' ou ''} */
  function criaMapaReserva(op) {
    var h1 = op.titulo, bot = el('button', 'mapa-btn'), larga = matchMedia('(min-width:950px)'), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    bot.type = 'button'; bot.title = 'Mapa da reserva'; bot.setAttribute('aria-haspopup', 'dialog'); bot.setAttribute('aria-expanded', 'false'); bot.setAttribute('aria-controls', 'rancho-mapa');
    while (h1.firstChild) bot.appendChild(h1.firstChild); bot.appendChild(el('span', 'mapa-oculto', ', abrir o mapa')); h1.appendChild(bot);
    var d = null, janela, mundo, luz, ficha, zoom, pinos = {}, sel = null, perto = false, mostrando = false, relogio = 0, S = null;

    function monta() {
      d = el('dialog', 'pr mapa-reserva'); d.id = 'rancho-mapa'; d.setAttribute('aria-labelledby', 'mapa-titulo');
      var cab = el('div', 'mapa-cab pr-cab'), emb = el('span', 'pr-emblema'), t = el('h2', 'pr-h3 txt', 'Mapa da reserva'), x = el('button', 'mapa-x pr-ic p'), xi = el('i'); emb.setAttribute('aria-hidden', 'true'); emb.appendChild(el('span', 'pr-i mapa')); xi.appendChild(el('span', 'pr-i fecha')); x.appendChild(xi); t.id = 'mapa-titulo'; x.type = 'button'; x.setAttribute('aria-label', 'Fechar o mapa'); x.onclick = fecha;
      zoom = el('button', 'mapa-zoom pr-bt suave curto'); zoom.type = 'button'; zoom.onclick = function () { perto = !perto; mede(); centra(sel); };
      cab.appendChild(emb); cab.appendChild(t); cab.appendChild(zoom); cab.appendChild(x);
      janela = el('div', 'mapa-janela'); mundo = el('div', 'mapa-mundo'); mundo.setAttribute('role', 'group'); mundo.setAttribute('aria-label', 'Habitats');
      var im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = op.base + MUNDO; mundo.appendChild(im); luz = el('div', 'mapa-luz'); mundo.appendChild(luz);
      Object.keys(op.nomes).forEach(function (a) { var r = LUGAR[a]; if (!r) return; var b = el('button', 'mapa-hab'); b.type = 'button'; b.dataset.a = a;
        b.style.cssText = 'left:' + r[0] / W * 100 + '%;top:' + r[1] / H * 100 + '%;width:' + r[2] / W * 100 + '%;height:' + r[3] / H * 100 + '%'; b.onclick = function () { escolhe(a); }; mundo.appendChild(b); pinos[a] = b; });
      ficha = el('div', 'mapa-ficha'); ficha.setAttribute('aria-live', 'polite'); janela.appendChild(mundo);
      d.appendChild(cab); d.appendChild(janela); d.appendChild(ficha); document.body.appendChild(d);
      d.addEventListener('cancel', function (e) { e.preventDefault(); fecha(); });
      d.addEventListener('click', function (e) { if (e.target !== d) return; var r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fecha(); });
    }
    function icone(t) { var i = el('i', 'mapa-clima ' + t); i.setAttribute('aria-hidden', 'true'); return i; }
    function pinta() {
      S = op.estado(); luz.style.background = S.cor || 'none';
      Object.keys(pinos).forEach(function (a) {
        var b = pinos[a], n = (S.gente[a] || []).length, t = S.clima[a], aqui = a === S.atual, com = !!S.com && a === S.comArea, chave = [n, t, aqui && S.eu, com && S.com.id].join();
        b.setAttribute('aria-pressed', String(a === sel)); if (b.chave === chave) return; b.chave = chave; b.textContent = '';
        var p = el('span', 'mapa-placa'); if (t) p.appendChild(icone(t)); p.appendChild(el('strong', '', op.nomes[a])); p.appendChild(el('b', n ? '' : 'zero', n)); b.appendChild(p);
        if (aqui && S.eu || com) { var m = el('span', 'mapa-marca'), r = LUGAR[a], q = aqui && S.eu || [r[2] / 2, r[3] / 2]; m.style.left = Math.max(12, Math.min(88, q[0] / r[2] * 100)) + '%'; m.style.top = Math.max(38, Math.min(66, q[1] / r[3] * 100)) + '%'; if (aqui && S.eu) m.appendChild(op.treinador()); if (com) m.appendChild(op.retrato(S.com, 1)); b.appendChild(m); }
        b.setAttribute('aria-label', [op.nomes[a], t && TEMPO[t].toLowerCase(), conta(n), aqui && S.eu && 'você está aqui', com && S.com.nome + ' está com você'].filter(Boolean).join(', '));
      });
      mostra();
    }
    function mostra() {
      var l = S.gente[sel] || [], t = S.clima[sel], chave = [sel, t, l.map(function (r) { return r.id; })].join(); if (ficha.chave === chave) return; ficha.chave = chave; ficha.textContent = '';
      var c = el('div', 'mapa-quem'); c.appendChild(el('h3', 'pr-h2', op.nomes[sel])); var p = el('p'); if (t) { p.appendChild(icone(t)); p.appendChild(el('span', '', TEMPO[t])); } p.appendChild(el('span', '', l.length ? conta(l.length) : 'Ninguém por aqui agora')); c.appendChild(p); ficha.appendChild(c);
      if (l.length) { var u = el('ul'); l.forEach(function (r) { var i = el('li', S.com && r.id === S.com.id ? 'com' : ''), q = el('span', 'mapa-palco'); q.appendChild(op.retrato(r, 0)); i.appendChild(q); i.appendChild(el('small', '', r.nome)); u.appendChild(i); }); ficha.appendChild(u); }
    }
    function escolhe(a) { sel = a; pinta(); if (perto) centra(a, 1); }
    /* inteiro cabe na janela; de perto, no celular, ocupa a altura toda e corre para os lados com o dedo */
    function mede() {
      if (!mostrando) return;
      if (larga.matches) { var r = op.palco.getBoundingClientRect(), topo = Math.max(8, r.top); d.style.cssText = 'left:' + r.left + 'px;top:' + topo + 'px;width:' + r.width + 'px;height:' + Math.max(330, Math.min(r.bottom, innerHeight - 8) - topo) + 'px'; } else d.style.cssText = '';
      d.classList.toggle('tudo', !larga.matches && !perto && innerHeight > 500);
      var w = janela.clientWidth, h = d.classList.contains('tudo') ? d.clientHeight - 210 : janela.clientHeight, cabe = Math.min(w, h * W / H), cheio = Math.max(w, h * W / H), da = cheio > cabe * 1.35; zoom.hidden = !da; if (!da && perto) { perto = false; mede(); return; }
      zoom.textContent = perto ? 'Ver tudo' : 'Aproximar'; var L = Math.floor(perto ? cheio : cabe); mundo.style.width = L + 'px'; mundo.style.height = Math.round(L * H / W) + 'px'; d.classList.toggle('miudo', L < 620);
    }
    function centra(a, suave) { var r = LUGAR[a], L = mundo.clientWidth; janela.scrollTo({left: (r[0] + r[2] / 2) / W * L - janela.clientWidth / 2, top: (r[1] + r[3] / 2) / W * L - janela.clientHeight / 2, behavior: suave && !calmo ? 'smooth' : 'auto'}); }
    function tecla(e) { if (e.key === 'Escape' && !d.matches(':modal')) { e.preventDefault(); fecha(); } }
    function abre() {
      if (mostrando) { fecha(); return; }
      if (!d) monta(); if (op.aoAbrir) op.aoAbrir(); mostrando = true; bot.setAttribute('aria-expanded', 'true');
      /* no computador o mapa cobre só a cena e a lista de áreas continua valendo; no celular ele vem por cima de tudo */
      if (larga.matches) d.show(); else d.showModal();
      sel = op.estado().atual; perto = !larga.matches; mede(); pinta(); centra(sel); pinos[sel].focus({preventScroll: true});
      relogio = setInterval(pinta, 4000); addEventListener('keydown', tecla); addEventListener('resize', mede, {passive: true}); addEventListener('scroll', mede, {passive: true});
    }
    function fecha() { if (!mostrando) return; mostrando = false; clearInterval(relogio); removeEventListener('keydown', tecla); removeEventListener('resize', mede); removeEventListener('scroll', mede); bot.setAttribute('aria-expanded', 'false'); if (d.open) d.close(); bot.focus({preventScroll: true}); }
    bot.onclick = abre;
    larga.addEventListener('change', function () { if (mostrando) fecha(); });
    return {abre: abre, fecha: fecha, aberto: function () { return mostrando; }, muda: function (a) { if (mostrando) { sel = a; pinta(); } }};
  }
  if (typeof module === 'object' && module.exports) module.exports = {LUGAR: LUGAR, W: W, H: H};
  /* fundo: as áreas vizinhas em volta do mapa, quando a câmera do celular se afasta (tools/tt.js) */
  else { criaMapaReserva.fundo = {LUGAR: LUGAR, W: W, H: H, MUNDO: MUNDO}; raiz.criaMapaReserva = criaMapaReserva; }
})(typeof window === 'undefined' ? globalThis : window);
