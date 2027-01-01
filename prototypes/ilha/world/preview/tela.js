/* Desenho do preview. Lê world.json (regras) e cena.json (tiles e peças) e pinta com os PNG que já estão no repositório.
   Só o setor atual é montado em memória. Nada daqui é para o jogo: serve para revisar o mapa. */
(function () {
  'use strict';
  var RAIZ = '../../../../', TERRA = RAIZ + 'prototypes/ilha/world/tiled/terreno-ilha.png', EU = RAIZ + 'previa/expedicoes-mapas/dados/ator-piedro.png', QUADROS = [2, 4, 6, 4, 2, 4, 6, 4], T = 24;
  var $ = function (i) { return document.getElementById(i); }, tela = $('cena'), ctx = tela.getContext('2d'), emb = window.ILHA_DADOS || null, I = {}, W, C, S, solo, objs, mascara = {}, tecla = {}, recado = 0;
  var COR = { npc: '#ffe45c', inspect: '#ff9d4d', collect: '#7dffb0', interact: '#ff7de0', exit: '#9fd4ff', poi: '#ffffff' }, GOLPE = { cut: 'Cut', dive: 'Dive', dig: 'Dig' };
  function json(n, u) { return emb ? Promise.resolve(emb[n]) : fetch(u).then(function (r) { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); }); }
  function img(u) { if (I[u]) return I[u].p; var i = new Image(), q = I[u] = { i: i }; q.p = new Promise(function (ok, no) { i.onload = function () { ok(i); }; i.onerror = function () { no(Error('imagem ' + u)); }; }); i.src = emb ? emb.img[u.slice(RAIZ.length)] : u; return q.p; }
  function folha(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function cadaTile(s, f) { var n = 0; s.split(',').forEach(function (p) { var q = p.split('*'), g = +q[0], k = +(q[1] || 1); if (g) for (var i = 0; i < k; i++) f(n + i, g); n += k; }); }
  function corMascara(m, qual) {   // um pixel por célula, ampliado na hora de desenhar
    var k = m.d.id + qual; if (mascara[k]) return mascara[k]; var nv = qual === 'nivel', t = m.d.terrain.levels, w = nv ? t[0].length : m.cols, h = nv ? t.length : m.rows, c = folha(w, h), x = c.getContext('2d'), cor = nv ? [null, 'rgba(255,235,90,.28)', 'rgba(255,150,40,.36)', 'rgba(230,70,200,.4)'] : [null, 'rgba(235,50,50,.5)', 'rgba(15,30,150,.5)', 'rgba(90,230,255,.35)'];
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { var v = nv ? +t[j][i] : m.c[j * w + i]; if (cor[v]) { x.fillStyle = cor[v]; x.fillRect(i, j, 1, 1); } } return mascara[k] = c;
  }
  function monta(id) {
    var c = C.maps[id], m = S.M[id].d, s = folha(m.width, m.height), x = s.getContext('2d'), A = I[TERRA].i, n = A.width / T;
    for (var k in c.cam) cadaTile(c.cam[k], function (i, g) { g--; x.drawImage(A, g % n * T, Math.floor(g / n) * T, T, T, i % c.w * T, Math.floor(i / c.w) * T, T, T); });
    solo = s; objs = c.objs.map(function (o) { var p = C.pecas[o[0]], r = p[1]; return { n: o[0], im: I[RAIZ + p[0]].i, r: r, x: o[1], y: o[2], z: o[3], e: o[4] }; }); $('mapa').value = id;
  }
  function diz(t) { $('aviso').textContent = t; clearTimeout(recado); recado = setTimeout(function () { $('aviso').textContent = ''; }, 3200); }
  function rotulo(id) { var r = C.maps[S.id].rotulos[id]; return r && r.titulo || id; }
  function ouve(q, v) { if (q === 'mapa' && S) monta(v); if (q === 'trancada') diz('O farol está fechado. Abre com as peças A e B (marque em Revisar).'); }
  function camera() {
    var w = tela.width, h = tela.height, m = S.m.d, tudo = $('v-tudo').checked, z = tudo ? Math.min(w / m.width, h / m.height) : Math.max(1, Math.round(Math.min(w / 360, h / 250))), lim = function (p, t, v) { return t <= v ? (t - v) / 2 : Math.max(0, Math.min(t - v, p - v / 2)); };
    var x = lim(S.eu.x, m.width, w / z), y = lim(S.eu.y - 10, m.height, h / z); return tudo ? { z: z, x: x, y: y } : { z: z, x: Math.round(x * z) / z, y: Math.round(y * z) / z };
  }
  function boneco(x, y, cor) {   // marcação de NPC: volume simples, não é arte final
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, y, 9, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#20243a'; ctx.fillRect(x - 7, y - 17, 14, 17); ctx.fillStyle = cor; ctx.fillRect(x - 6, y - 16, 12, 15); ctx.fillStyle = '#20243a'; ctx.fillRect(x - 6, y - 28, 12, 12); ctx.fillStyle = '#f6d6b4'; ctx.fillRect(x - 5, y - 27, 10, 10);
  }
  function etiqueta(t, x, y, c, z) { ctx.font = '600 ' + 12 / z * Math.max(1, devicePixelRatio || 1) + 'px system-ui, sans-serif'; ctx.lineWidth = 3 / z * (devicePixelRatio || 1); ctx.strokeStyle = '#10131f'; ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y); }
  function desenha(t) {
    var k = camera(), m = S.m, d = m.d, e = S.eu, v = C.maps[S.id]; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = S.id === 'farol-interior' ? '#1a1416' : '#0b45d2'; ctx.fillRect(0, 0, tela.width, tela.height); ctx.imageSmoothingEnabled = k.z < 1; ctx.setTransform(k.z, 0, 0, k.z, -k.x * k.z, -k.y * k.z);
    ctx.drawImage(solo, 0, 0); if ($('v-nivel').checked) { ctx.imageSmoothingEnabled = false; ctx.drawImage(corMascara(m, 'nivel'), 0, 0, d.width, d.height); }
    var L = objs.filter(function (o) { return !(o.n === 'moita-cortavel' && v.corte.some(function (q) { return S.abertos[q[0]] && o.z > q[1].y - 4 && o.z < q[1].y + q[1].height + 8; })); }).map(function (o) { return [o.z, function () {
      var w = o.r[2], h = o.r[3], tampa = o.z > e.y + 2 && h > 55 && e.x > o.x + 4 && e.x < o.x + w - 4 && e.y > o.y + 12; ctx.globalAlpha = tampa ? .5 : 1; if (o.e) { ctx.save(); ctx.translate(o.x + w, o.y); ctx.scale(-1, 1); ctx.drawImage(o.im, o.r[0], o.r[1], w, h, 0, 0, w, h); ctx.restore(); } else ctx.drawImage(o.im, o.r[0], o.r[1], w, h, o.x, o.y, w, h); ctx.globalAlpha = 1; }]; });
    d.entities.forEach(function (n) { if (n.kind === 'npc') L.push([n.y, function () { boneco(n.x, n.y, COR.npc); }]); else if (n.kind === 'collect') L.push([n.y, function () { var b = Math.round(Math.sin(t * 3) * 2); ctx.fillStyle = '#20243a'; ctx.fillRect(n.x - 5, n.y - 13 + b, 10, 10); ctx.fillStyle = COR.collect; ctx.fillRect(n.x - 4, n.y - 12 + b, 8, 8); }]); });
    L.push([e.y, function () { var raso = m.raso(e.x, e.y), f = e.anda ? 1 + Math.floor(e.f) % QUADROS[e.d] : 0, h = raso ? 25 : 32; ctx.fillStyle = 'rgba(0,0,0,.25)'; if (!raso) { ctx.beginPath(); ctx.ellipse(e.x, e.y - 1, 8, 3.5, 0, 0, 7); ctx.fill(); } ctx.drawImage(I[EU].i, f * 24, e.d * 32, 24, h, Math.round(e.x) - 12, Math.round(e.y) - 28 + (raso ? 5 : 0), 24, h); }]);
    L.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (q) { q[1](); });
    if ($('v-colisao').checked) { ctx.imageSmoothingEnabled = false; ctx.drawImage(corMascara(m, S.abertos[v.corte.length && v.corte[0][0]] ? 'colisao-aberta' : 'colisao'), 0, 0, d.width, d.height); }
    d.shortcuts.forEach(function (a) { if (!S.golpes[a.ability] || S.abertos[a.id]) return; [a.from, a.to].forEach(function (p) { ctx.strokeStyle = '#ff5cf4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y - 2, 9 + Math.sin(t * 4) * 1.5, 0, 7); ctx.stroke(); }); });
    if ($('v-ids').checked) { d.entities.forEach(function (n) { ctx.fillStyle = COR[n.kind]; ctx.beginPath(); ctx.arc(n.x, n.y, 3.5, 0, 7); ctx.fill(); etiqueta(n.id, n.x + 6, n.y + 4, COR[n.kind], k.z); }); d.doors.forEach(function (q) { ctx.strokeStyle = S.trancada(q) ? '#ff8c7a' : '#c8ffc8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, Mundo.RAIO_PORTA, 0, 7); ctx.stroke(); etiqueta(q.id, Math.min(q.x + 8, d.width - 120), Math.max(14, Math.min(q.y - 6, d.height - 6)), '#c8ffc8', k.z); }); d.shortcuts.forEach(function (a) { etiqueta(a.id, a.x + 12, a.y + 14, '#ffb3fa', k.z); }); }
  }
  function prompt() {
    var p = S.perto(), b = $('usa'), t = ''; if (p && p.tipo === 'atalho') t = p.pode ? { cut: 'Cortar a moita', dive: p.volta ? 'Mergulhar de volta' : 'Mergulhar até a ilhota', dig: p.volta ? 'Cavar de volta' : 'Cavar até o pátio' }[p.ability] : 'Atalho opcional: ' + GOLPE[p.ability]; else if (p) t = rotulo(p.id); b.hidden = !t; if (b.textContent !== t) b.textContent = t;
  }
  function usa() { var p = S.usa(); if (!p) return; if (p.tipo === 'atalho') diz(p.pode ? p.id : 'O companheiro não sabe ' + GOLPE[p.ability] + '. Dá para ir pelo caminho normal.'); else diz(p.id + ' · ' + p.kind + '. Aqui o jogo avisaria a missão.'); }
  function tamanho() { var r = Math.min(3, window.devicePixelRatio || 1); tela.width = Math.round(innerWidth * r); tela.height = Math.round(innerHeight * r); }
  function direcao() { var t = tecla; return { dx: (t.ArrowRight || t.d ? 1 : 0) - (t.ArrowLeft || t.a ? 1 : 0), dy: (t.ArrowDown || t.s ? 1 : 0) - (t.ArrowUp || t.w ? 1 : 0) }; }
  function liga() {
    W.maps.forEach(function (m) { var o = document.createElement('option'); o.value = m.id; o.textContent = C.maps[m.id].titulo; $('mapa').appendChild(o); }); $('mapa').onchange = function () { S.vai(this.value, S.M[this.value].d.entry); tela.focus(); };
    $('abre').onclick = function () { var p = $('painel'); p.hidden = !p.hidden; this.setAttribute('aria-expanded', String(!p.hidden)); };
    ['cut', 'dive', 'dig'].forEach(function (g) { $('g-' + g).onchange = function () { S.golpes[g] = this.checked; }; }); $('p-pecas').onchange = function () { S.passos['peca-a'] = S.passos['peca-b'] = this.checked ? 1 : 0; S.solta = null; };
    $('usa').onclick = function () { usa(); tela.focus(); };
    addEventListener('keydown', function (e) { var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (/^(SELECT|INPUT|BUTTON)$/.test(e.target.tagName)) return; if (/^(Arrow|[wasd]$)/.test(k)) { tecla[k] = 1; e.preventDefault(); } if (k === 'Enter' || k === ' ' || k === 'e') { usa(); e.preventDefault(); } });
    addEventListener('keyup', function (e) { delete tecla[e.key.length === 1 ? e.key.toLowerCase() : e.key]; }); addEventListener('blur', function () { tecla = {}; }); addEventListener('resize', tamanho);
    tela.addEventListener('pointerdown', function (e) { var b = tela.getBoundingClientRect(), k = camera(), r = tela.width / b.width; S.toque((e.clientX - b.left) * r / k.z + k.x, (e.clientY - b.top) * r / k.z + k.y); tela.focus(); });
  }
  Promise.all([json('world', '../world.json'), json('cena', 'cena.json')]).then(function (r) {
    W = r[0]; var c = r[1], u = {}; for (var k in c.pecas) u[RAIZ + c.pecas[k][0]] = 1; u[TERRA] = u[EU] = 1; return Promise.all(Object.keys(u).map(img)).then(function () {
      C = c; S = new Mundo.Ilha(W, { evento: ouve }); window.ILHA = S; monta(S.id); liga(); tamanho(); $('mapa').value = S.id; var ult = performance.now(), anda = function (t) { S.avanca((t - ult) / 1000, direcao()); ult = t; prompt(); desenha(t / 1000); requestAnimationFrame(anda); }; requestAnimationFrame(anda);
    });
  }).catch(function (e) { $('aviso').textContent = 'Não abriu: ' + e.message + '. Rode python3 -m http.server na raiz do repositório.'; });
})();
