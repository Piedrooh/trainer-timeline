/* Protótipo da aba Expedições: tela do rancho com mapa parado e Pokémon de exemplo (apelidos inventados).
   Não carrega o motor, não lê nem grava saves e não fala com o Firebase. */
(async function () {
  'use strict';
  var AT = '../../img/reserva/a/atlas/';
  /* at: folha e tamanho; w: primeiro quadro andando, usado nos retratos como no Diário [w, h, folga embaixo, quadros]; i: parado de frente [w, h, quadros, linha]; ch/lw/k: medidas do jogo */
  var GENTE = [
    {id: 'ex-1', nome: 'Neblina', especie: 'Greninja', chave: '658', at: ['greninja-90cdeb22.png', 768, 1384], w: [32, 48, 16, 4], i: [32, 56, [40, 12, 2, 3, 6, 2, 4], 384], ch: 29, lw: 21, k: 1.29, x: 1112, y: 96},
    {id: 'ex-2', nome: 'Fita', especie: 'Dratini', chave: '147', at: ['dratini-58315eb3.png', 640, 1256], w: [32, 40, 10, 5], i: [32, 40, [10, 20, 10, 20], 320], ch: 23, lw: 21, k: 1.1, x: 1052, y: 120},
    {id: 'ex-3', nome: 'Farol', especie: 'Ampharos', chave: '181', at: ['ampharos-b2ff33d7.png', 768, 1584], w: [32, 56, 22, 4], i: [32, 64, [8, 8, 4, 6, 4, 8, 8], 448], ch: 22, lw: 20, k: 1.4, x: 1262, y: 82},
    {id: 'ex-4', nome: 'Bruma', especie: 'Samurott de Hisui', chave: '503/0001', at: ['samurott-hisui-8f5a7135.png', 880, 1288], w: [40, 40, 10, 4], i: [40, 48, [60, 12, 12, 12], 320], ch: 29, lw: 26, k: 1.29, x: 975, y: 104},
    {id: 'ex-5', nome: 'Passista', especie: 'Quaquaval', chave: '914', at: ['quaquaval-29422284.png', 1232, 1800], w: [32, 72, 30, 8], i: [40, 64, [30, 30], 576], ch: 38, lw: 22, k: 1.4, x: 1330, y: 100},
    {id: 'ex-6', nome: 'Coral', especie: 'Politoed', chave: '186', at: ['politoed-d89ff1a1.png', 864, 1696], w: [40, 72, 30, 7], i: [32, 64, [40, 3, 5, 3, 6], 576], ch: 25, lw: 21, k: 1.29, x: 905, y: 116}
  ];
  async function dado(n) { var e = document.getElementById(n); return e ? JSON.parse(e.textContent) : (await fetch(n + '.json')).json(); }
  var CENAS = await dado('cenas'), regras = Expedicoes(await dado('catalogo'), await dado('aptidoes'));
  var $ = function (s) { return document.querySelector(s); }, mapa = $('.mapa'), chao = $('.chao'), comp = null, area = 'lago', menu = null, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var JAN = {x: 832, y: 0, w: 704, h: 416};   /* pedaço do Lago que aparece */
  function img(n) { return '../../img/reserva/' + n; }

  function folha(d, m, s) {   /* quadro parado, animado pelos tempos da folha */
    var q = m.i, t = 0, k = 0;
    d.style.width = q[0] * s + 'px'; d.style.height = q[1] * s + 'px'; d.style.backgroundImage = 'url(' + AT + m.at[0] + ')'; d.style.backgroundSize = m.at[1] * s + 'px ' + m.at[2] * s + 'px';
    function passo() { d.style.backgroundPosition = -k * q[0] * s + 'px ' + -q[3] * s + 'px'; t = q[2][k] * 1000 / 60; k = (k + 1) % q[2].length; if (!calmo) d._t = setTimeout(passo, t * 1.6); }
    clearTimeout(d._t); passo();
  }
  function retrato(m) {
    var o = document.createElement('span'), f = document.createElement('span'), s = Math.min(2, 42 / m.ch, 43 / m.lw);
    o.className = 'diario-sprite'; o.setAttribute('aria-hidden', 'true'); f.className = 'diario-frame';
    f.style.width = m.w[0] * s + 'px'; f.style.height = m.w[1] * s + 'px'; f.style.backgroundImage = 'url(' + AT + m.at[0] + ')'; f.style.backgroundSize = m.at[1] * s + 'px ' + m.at[2] * s + 'px';
    f.style.marginTop = (m.w[2] + m.ch / 2 - m.w[1] / 2) * s + 'px';   /* centra o corpo, não o quadro */
    o.appendChild(f); return o;
  }
  /* cena da aba: qualquer Pokémon com folha de andar entra, sem desenho próprio; embaixo da água a mesma folha ganha o azul */
  var FOLHAS = {}, rascunho = document.createElement('canvas');
  function carrega(src) { var i = FOLHAS[src]; if (!i) { i = FOLHAS[src] = new Image(); i.onload = function () { i.ok = 1; }; i.src = src; } return i.ok ? i : null; }
  GENTE.forEach(function (m) { carrega(AT + m.at[0]); });
  function desenhaMon(x, m, px, py, o) {
    var i = carrega(AT + m.at[0]); if (!i) return; var w = m.w[0], h = m.w[1], q = o.anda ? Math.floor(o.t * 7) % m.w[3] : 0, k = m.k, r = rascunho, c = r.getContext('2d');
    r.width = w; r.height = h; c.drawImage(i, q * w, o.dir * h, w, h, 0, 0, w, h);
    if (o.agua) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = .3; c.fillStyle = '#2f7fd0'; c.fillRect(0, 0, w, h); }
    x.drawImage(r, Math.round(px - w * k / 2), Math.round(py - (h - m.w[2]) * k), w * k, h * k);
  }
  function desenhaEu(x, px, py) { var i = carrega(img('treinador/piedro.png')); if (i) x.drawImage(i, 0, 0, 24, 32, Math.round(px - 15), Math.round(py - 38), 30, 40); }
  carrega(img('treinador/piedro.png'));
  function fechaMenu() { if (menu) { menu.remove(); menu = null; } }
  function abreMenu(m, b) {
    fechaMenu(); menu = document.createElement('div'); menu.className = 'acoes menu-nome';
    var n = document.createElement('span'), o = document.createElement('div'), a = document.createElement('button'), ic = document.createElement('i');
    n.className = 'nm'; n.textContent = m.nome + ' · ' + m.especie; o.className = 'ops'; a.type = 'button'; ic.style.cssText = 'background-image:url(' + img('fx/itens.png') + ');background-position:-60px 0';
    a.append(ic, comp === m ? 'Até logo' : 'Vem comigo'); a.onclick = function () { comp = comp === m ? null : m; fechaMenu(); desenha(); painel.atualiza(); };
    o.appendChild(a); menu.append(n, o); mapa.appendChild(menu);
    var r = b.getBoundingClientRect(), q = mapa.getBoundingClientRect(), x = r.left - q.left + r.width / 2 - menu.offsetWidth / 2;
    menu.style.transform = 'translate(' + Math.max(4, Math.min(q.width - menu.offsetWidth - 4, x)) + 'px,' + Math.max(4, r.top - q.top - menu.offsetHeight + r.height * .22) + 'px)'; a.focus({preventScroll: true});
  }
  function desenha() {
    fechaMenu(); mapa.querySelectorAll('.bicho').forEach(function (b) { clearTimeout(b._t); b.remove(); });
    var c = CENAS[area], J = area === 'lago' ? JAN : {x: Math.max(0, (c.w - 704) / 2), y: Math.max(0, (c.h - 416) / 2), w: 704, h: 416}, S = mapa.clientWidth / J.w;
    chao.src = img('cena/' + c.chao); chao.style.cssText = 'width:' + c.w * S + 'px;height:' + c.h * S + 'px;left:' + -J.x * S + 'px;top:' + -J.y * S + 'px';
    var eu = area === 'lago' ? [1172, 150] : [J.x + 352, J.y + 230], t = document.createElement('div'), k = S * 1.25;
    t.className = 'bicho eu'; t.style.cssText = 'width:' + 24 * k + 'px;height:' + 32 * k + 'px;background-image:url(' + img('treinador/piedro.png') + ');background-size:' + 168 * k + 'px ' + 256 * k + 'px;left:' + ((eu[0] - J.x) * S - 12 * k) + 'px;top:' + ((eu[1] - J.y) * S - 30 * k) + 'px;z-index:' + eu[1];
    mapa.appendChild(t);
    GENTE.forEach(function (m) {
      if (area !== 'lago' && m !== comp) return;
      var b = document.createElement('button'), s = S * m.k, x = m === comp ? eu[0] + 34 : m.x, y = m === comp ? eu[1] + 2 : m.y;
      b.type = 'button'; b.className = 'bicho'; b.setAttribute('aria-label', m.nome + ', ' + m.especie + (m === comp ? ', está com você' : '')); folha(b, m, s);
      b.style.left = (x - J.x) * S - m.i[0] * s / 2 + 'px'; b.style.top = (y - J.y) * S - (m.i[1] / 2 + m.ch / 2) * s + 'px'; b.style.zIndex = y;
      b.onclick = function (ev) { ev.stopPropagation(); abreMenu(m, b); }; mapa.appendChild(b);
    });
  }
  mapa.onclick = fechaMenu;
  document.querySelectorAll('.ir').forEach(function (b) {
    b.setAttribute('aria-pressed', String(b.dataset.ir === area));
    b.onclick = function () { area = b.dataset.ir; document.querySelectorAll('.ir').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); desenha(); };
  });

  var painel = criaExpedicoes({
    regras: regras, comandos: $('.comandos'), antes: $('.comandos button'), mapa: $('.mapa-box'), aoAbrir: fechaMenu, retrato: retrato,
    companheiro: function () { return comp; }, moradores: function () { return GENTE; },
    desenha: desenhaMon, desenhaEu: desenhaEu, onde: function () { return 'Lago'; }, neblina: img('fx/neblina.png'), balao: {img: img('fx/baloes.png'), linha: 3, quadros: 10}
  });
  /* o Diário aparece para mostrar a vizinhança dos botões; aqui ele não abre */
  var di = document.createElement('button'); di.type = 'button'; di.className = 'diario-btn'; di.textContent = 'Diário'; $('.comandos').insertBefore(di, $('.comandos .som'));
  document.querySelectorAll('[data-fase]').forEach(function (b) {
    b.onclick = function () {
      var f = b.dataset.fase, quem = comp && regras.elegibilidade('gruta-da-nascente', comp).pode ? comp : GENTE[0]; regras.carrega(null);
      if (f !== 'antes') ['chegada', 'bosque', 'campina'].forEach(function (t) { regras.viu('gruta-da-nascente', t, Date.now()); });
      if (f === 'completou') regras.uma('gruta-da-nascente').carta.trechos.forEach(function (t) { regras.viu('gruta-da-nascente', t.id, Date.now()); });
      if (f === 'completou') regras.descobre('gruta-da-nascente', 'perola-de-agua-doce', quem, Date.now());
      document.querySelectorAll('[data-fase]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); painel.atualiza();
    };
  });
  new ResizeObserver(desenha).observe($('.mapa-box')); desenha();
  document.documentElement.dataset.pronto = '1';
})();
