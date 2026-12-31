/* Aba Expedições do PokeRanch (concept). Duas partes que não conhecem o motor do rancho:
   Expedicoes(...)       regras: catálogo, quem pode entrar, descobertas. Sem tela e sem rede; roda no Node para os testes.
   criaExpedicoes(...)   painel no mesmo molde do Diário. Só consulta: não há botão que leve ao mapa.
   Quem usa entrega o companheiro e os moradores prontos: {id, nome, especie, chave, ...}. chave = ttChave do jogo ("658", "503/0001"). */
(function (raiz) {
  'use strict';

  function Expedicoes(catalogo, aptidoes, guardado) {
    var lista = catalogo.expedicoes, por = {}, sabe = {}, conhecida = new Set(aptidoes.conhecidas);
    Object.keys(aptidoes.habilidades).forEach(function (h) { sabe[h] = new Set(aptidoes.habilidades[h]); });
    lista.forEach(function (e) {
      if (por[e.id]) throw new Error('Expedição repetida: ' + e.id);
      if (!sabe[e.requisito.habilidade.id]) throw new Error('Sem lista de quem aprende ' + e.requisito.habilidade.nome);
      por[e.id] = e;
    });

    /* Aprende na forma em que está. Nem o tipo, nem o habitat, nem outra forma da espécie contam. */
    function aprende(chave, habilidade) { return !!sabe[habilidade] && sabe[habilidade].has(String(chave)); }
    function outraForma(chave, habilidade) {
      var dex = String(chave).split('/')[0], achou = false;
      sabe[habilidade].forEach(function (k) { if (k !== String(chave) && k.split('/')[0] === dex) achou = true; });
      return achou;
    }
    function elegibilidade(id, companheiro) {
      var h = por[id].requisito.habilidade;
      if (!companheiro) return {pode: false, motivo: 'sem-companheiro'};
      if (!conhecida.has(String(companheiro.chave))) return {pode: false, motivo: 'sem-dados'};
      if (aprende(companheiro.chave, h.id)) return {pode: true, motivo: 'aprende'};
      return {pode: false, motivo: outraForma(companheiro.chave, h.id) ? 'outra-forma' : 'nao-aprende'};
    }
    function quemPode(id, moradores) {
      var h = por[id].requisito.habilidade.id;
      return moradores.filter(function (m) { return aprende(m.chave, h); });
    }

    /* Descobertas: um registro por expedição e por descoberta. A primeira vale; repetir não muda nada. */
    var feito = {};
    function texto(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
    function carrega(g) {
      feito = {};
      if (!g || g.version !== 1 || !g.expedicoes || typeof g.expedicoes !== 'object') return;
      lista.forEach(function (e) {
        var r = g.expedicoes[e.id]; if (!r || typeof r !== 'object') return;
        var tr = e.carta.trechos.map(function (t) { return t.id; }), n = {visitou: Number.isFinite(r.visitou) ? r.visitou : 0, trechos: Array.isArray(r.trechos) ? tr.filter(function (t) { return r.trechos.indexOf(t) >= 0; }) : [], descobertas: {}};
        e.descobertas.forEach(function (d) {
          var x = r.descobertas && r.descobertas[d.id];
          if (x && Number.isFinite(x.em)) n.descobertas[d.id] = {em: x.em, com: x.com ? {id: texto(x.com.id, 120), nome: texto(x.com.nome, 80), especie: texto(x.com.especie, 80)} : null};
        });
        if (n.visitou || Object.keys(n.descobertas).length) feito[e.id] = n;
      });
    }
    function visita(id, quando) {
      if (!por[id]) return false;
      var r = feito[id] || (feito[id] = {visitou: 0, trechos: [], descobertas: {}});
      if (r.visitou) return false;
      r.visitou = quando; return true;
    }
    /* cada pedaço do mapa por onde vocês passaram fica desenhado na carta */
    function viu(id, trecho, quando) {
      if (!por[id] || !por[id].carta.trechos.some(function (t) { return t.id === trecho; })) return false;
      visita(id, quando);
      if (feito[id].trechos.indexOf(trecho) >= 0) return false;
      feito[id].trechos.push(trecho); return true;
    }
    function descobre(id, descoberta, companheiro, quando) {
      if (!por[id] || !por[id].descobertas.some(function (d) { return d.id === descoberta; })) return false;
      visita(id, quando);
      if (feito[id].descobertas[descoberta]) return false;
      feito[id].descobertas[descoberta] = {em: quando, com: companheiro ? {id: companheiro.id, nome: companheiro.nome, especie: companheiro.especie} : null};
      return true;
    }
    function progresso(id) {
      var e = por[id], r = feito[id], achadas = e.descobertas.filter(function (d) { return r && r.descobertas[d.id]; });
      return {visitou: !!(r && r.visitou), total: e.descobertas.length, achadas: achadas.length, completa: achadas.length === e.descobertas.length,
trechos: e.carta.trechos.filter(function (t) { return r && r.trechos.indexOf(t.id) >= 0; }),
        anotacoes: e.anotacoes.filter(function (n) { return r && r.trechos.indexOf(n.trecho) >= 0; }).map(function (n) { return n.texto; }),
        /* o que ainda não foi achado sai sem nome, sem texto e sem figura */
        descobertas: e.descobertas.map(function (d) { var x = r && r.descobertas[d.id]; return x ? {achada: true, id: d.id, nome: d.nome, texto: d.texto, sprite: d.sprite, carta: d.carta, em: x.em, com: x.com} : {achada: false}; })};
    }
    carrega(guardado);
    return {lista: function () { return lista.slice(); }, uma: function (id) { return por[id] || null; }, aprende: aprende, elegibilidade: elegibilidade,
      quemPode: quemPode, visita: visita, viu: viu, descobre: descobre, progresso: progresso, carrega: carrega,
      copia: function () { return JSON.parse(JSON.stringify({version: 1, expedicoes: feito})); }};
  }

  /* ---------- painel ---------- */
  function criaExpedicoes(op) {
    var regras = op.regras, base = op.base || '', aberta = null, mostrando = false, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, relogio = 0, telas = [], IMG = {};
    var botao = document.createElement('button');
    botao.type = 'button'; botao.className = 'exped-btn'; botao.textContent = 'Expedições'; botao.title = 'Expedições';
    botao.setAttribute('aria-label', 'Expedições'); botao.setAttribute('aria-haspopup', 'dialog'); botao.setAttribute('aria-controls', 'rancho-exped'); botao.setAttribute('aria-expanded', 'false');
    op.comandos.insertBefore(botao, op.antes || null);
    var painel = document.createElement('dialog');
    painel.id = 'rancho-exped'; painel.className = 'rancho-diario rancho-exped'; painel.setAttribute('aria-labelledby', 'exped-titulo');
    painel.innerHTML = '<div class="diario-head"><button type="button" class="diario-x exped-volta" aria-label="Voltar às expedições" hidden>‹</button><div class="diario-emblema exped-emblema" aria-hidden="true"></div><div class="diario-titles"><h2 id="exped-titulo"></h2><p></p></div><button type="button" class="diario-x exped-x" aria-label="Fechar expedições">×</button></div><div class="exped-corpo" tabindex="-1"></div>';
    var corpo = painel.querySelector('.exped-corpo'), volta = painel.querySelector('.exped-volta');

    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
    function junta(pai) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) pai.appendChild(arguments[i]); return pai; }
    function dia(t) { return new Date(t).toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'}); }
    function img(n) { var i = IMG[n]; if (!i) { i = IMG[n] = new Image(); i.onload = function () { i.ok = true; if (calmo) pinta(performance.now()); }; i.src = base + n; } return i.ok ? i : null; }
    function lista(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }
    function estado(e, c) {
      var r = regras.elegibilidade(e.id, c), g = e.requisito.habilidade.nome, podem = regras.quemPode(e.id, op.moradores()).map(function (m) { return m.nome; }), quem = podem.length ? lista(podem.slice(0, 3)) + (podem.length > 3 ? ' e mais ' + (podem.length - 3) : '') : '';
      var chama = !quem ? 'Ninguém do rancho aprende ' + g + ' ainda.' : podem.length === 1 ? quem + ' aprende.' : quem + ' aprendem.';
      if (r.pode) return {ok: true, selo: 'Compatível', titulo: c.nome + ' leva você até lá', frase: 'A entrada fica na ' + e.entrada.onde + '. ' + e.entrada.pista};
      if (r.motivo === 'sem-companheiro') return {selo: 'Sem companheiro', titulo: 'Vá com alguém que aprenda ' + g, frase: chama};
      if (r.motivo === 'sem-dados') return {selo: 'Incompatível', titulo: 'Ainda não há a lista de golpes de ' + c.nome, frase: chama};
      return {selo: 'Incompatível', titulo: c.nome + ' não aprende ' + g + (r.motivo === 'outra-forma' ? ' nesta forma' : ''), frase: chama};
    }

    /* ---- a cena: em cima o rancho, embaixo o lugar escondido ---- */
    function tela(w, h, nome, fn) {
      var c = el('canvas'); c.width = w * 2; c.height = h * 2; c.setAttribute('role', 'img'); c.setAttribute('aria-label', nome);
      var x = c.getContext('2d'); telas.push(function (t) { x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; fn(x, t); }); return c;
    }
    function quadro(x, n, w, h, q, cx, cy, k) { var i = img(n); if (i) x.drawImage(i, q * w, 0, w, h, Math.round(cx - w * k / 2), Math.round(cy - h * k / 2), w * k, h * k); }
    function bolhas(x, t, cx, cy, n, alto, a) { for (var k = 0; k < n; k++) { var u = (t * .42 + k / n) % 1; x.globalAlpha = a * (1 - u * .7); quadro(x, 'img/fx-bolha.png', 24, 24, 2 + k % 5, cx + Math.sin(k * 2.4 + t * 2) * 9, cy - u * alto, 1); } x.globalAlpha = 1; }
    function cena(e, c, s) {
      var q = e.cena, W = q.w, H = q.h;
      return tela(W, H, s.ok ? c.nome + ' mergulha no ' + e.entrada.nome + ' e nada até a ' + e.nome : (c ? c.nome + ' e o treinador param' : 'O treinador para') + ' na entrada, e o lugar embaixo fica escuro', function (x, t) {
        var T = calmo ? 4.6 : t % 8.5, a = img(q.cima), b = img(q.baixo);
        if (a) x.drawImage(a, 0, 0);
        x.save(); x.beginPath(); x.rect(0, q.corte + 40, W, H); x.clip(); if (b) x.drawImage(b, 0, H - b.height); x.restore();
        if (!s.ok) { x.globalAlpha = .74; x.fillStyle = '#061226'; x.fillRect(0, q.corte + 40, W, H); x.globalAlpha = 1; }
        /* da água do Lago para o fundo: a emenda fica no trecho todo coberto */
        var g = x.createLinearGradient(0, q.corte, 0, q.corte + 92), cor = s.ok ? '9,52,122' : '6,30,74'; g.addColorStop(0, 'rgba(' + cor + ',0)'); g.addColorStop(.4, 'rgb(' + cor + ')'); g.addColorStop(.5, 'rgb(' + cor + ')'); g.addColorStop(1, 'rgba(' + cor + ',0)');
        x.fillStyle = g; x.fillRect(0, q.corte, W, 92);
        if (s.ok) { x.globalCompositeOperation = 'screen'; var l = x.createLinearGradient(0, q.corte, 0, H); l.addColorStop(0, 'rgba(120,200,255,.34)'); l.addColorStop(1, 'rgba(120,200,255,0)'); x.fillStyle = l; x.beginPath(); x.moveTo(q.salto[0] - 20, q.corte + 10); x.lineTo(q.salto[0] + 20, q.corte + 10); x.lineTo(q.salto[0] + 92, H); x.lineTo(q.salto[0] - 78, H); x.fill(); x.globalCompositeOperation = 'source-over'; }
        bolhas(x, t, q.salto[0], q.salto[1] + 10, s.ok ? 4 : 2, 22, s.ok ? .95 : .55);
        op.desenhaEu(x, q.treinador[0], q.treinador[1], 0);
        if (!c) return;
        if (!s.ok) { op.desenha(x, c, q.companheiro[0] + 5, q.companheiro[1], {dir: 6, t: 0, k: 1}); var ba = op.balao; if (ba && img(ba.img)) x.drawImage(img(ba.img), Math.floor(t * 8) % ba.quadros * 16, ba.linha * 16, 16, 16, q.companheiro[0] - 3, q.companheiro[1] - 56, 16, 16); return; }
        if (T < 1.3) op.desenha(x, c, q.companheiro[0] + 5, q.companheiro[1], {dir: 0, t: 0, k: 1});
        else if (T < 1.75) { var u = (T - 1.3) / .45; op.desenha(x, c, q.companheiro[0] + 5 + (q.salto[0] - q.companheiro[0] - 5) * u, q.companheiro[1] + (q.salto[1] - q.companheiro[1]) * u - Math.sin(u * Math.PI) * 24, {dir: 0, t: t, anda: 1, k: 1}); }
        if (T >= 1.7 && T < 2.35 && !calmo) quadro(x, 'img/fx-mergulho.png', 56, 56, Math.min(7, Math.floor((T - 1.7) * 12.5)), q.salto[0], q.salto[1] - 14, 1);
        if (T >= 2.3) {
          var n = q.nado, v = T - 2.3, X, Y, d = 0, f = Math.min(1, v / .5);
          if (v < 1.3) { X = q.salto[0]; Y = 192 + (n[1] - 192) * v / 1.3; } else if (v < 3.1) { var r = (v - 1.3) / 1.8; X = q.salto[0] + (n[0] - q.salto[0]) * r; Y = n[1]; d = 6; } else { var z = Math.min(1, (v - 3.1) / 3); X = n[0] + (n[2] - n[0]) * z; Y = n[1] + (n[3] - n[1]) * z; d = 2; }
          x.globalAlpha = f; op.desenha(x, c, X, Y + Math.sin(t * 2.6) * 1.5, {dir: d, t: t, anda: 1, agua: 1, k: 1}); x.globalAlpha = 1; bolhas(x, t, X + 8, Y - 30, 2, 26, .8);
        }
      });
    }

    /* ---- a carta: só aparece o que vocês já exploraram ---- */
    function carta(e, p) {
      var m = e.carta, w = m.w, h = m.h, fumo = document.createElement('canvas'), pronto = '';
      function nevoa() {
        var nb = op.neblina && img(op.neblina), k = nb ? 'n' : 's'; if (k === pronto) return; pronto = k; fumo.width = w; fumo.height = h; var f = fumo.getContext('2d');
        f.fillStyle = '#0b1c3a'; f.fillRect(0, 0, w, h);
        if (nb) { f.globalAlpha = .2; f.imageSmoothingEnabled = true; f.drawImage(nb, -40, -20, w + 120, h + 60); f.drawImage(nb, -320, -260, w + 700, h + 420); f.globalAlpha = 1; }
        f.globalCompositeOperation = 'destination-out';
        (p.trechos.length ? p.trechos : [{x: m.entrada[0], y: m.entrada[1] + 6, r: 62}]).forEach(function (t) { var g = f.createRadialGradient(t.x, t.y, t.r * .5, t.x, t.y, t.r); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); f.fillStyle = g; f.fillRect(t.x - t.r, t.y - t.r, t.r * 2, t.r * 2); });
      }
      return tela(w, h, p.completa ? 'Carta da ' + e.nome + ' completa' : p.visitou ? 'Carta da ' + e.nome + ' com os trechos já explorados' : 'Carta da ' + e.nome + ' ainda coberta', function (x, t) {
        var i = img(p.completa ? m.aberta : m.img); x.fillStyle = '#0b1c3a'; x.fillRect(0, 0, w, h); if (i) { x.imageSmoothingEnabled = true; x.drawImage(i, 0, 0, w, h); x.imageSmoothingEnabled = false; }
        if (!p.completa) { nevoa(); x.drawImage(fumo, 0, 0); }
        bolhas(x, t, m.entrada[0], m.entrada[1] + 12, 3, 34, 1);
        p.descobertas.forEach(function (d) { if (!d.achada) return; var c = d.carta, s = img(d.sprite.img); quadro(x, 'img/fx-brilho.png', 40, 40, Math.floor(t * 8) % 10, c[0], c[1], 1.6); if (s) x.drawImage(s, Math.floor(t * 3) % d.sprite.quadros * 16, 0, 16, 16, c[0] - 16, c[1] - 18, 32, 32); });
      });
    }
    function figura(sp) {
      var i = el('i', 'exped-achado'), k = 2; i.setAttribute('aria-hidden', 'true');
      i.style.cssText = 'width:' + sp.w * k + 'px;height:' + sp.h * k + 'px;background-size:' + sp.w * sp.quadros * k + 'px ' + sp.h * k + 'px;--fim:-' + sp.w * sp.quadros * k + 'px;--n:' + sp.quadros;
      i.style.backgroundImage = 'url(' + JSON.stringify(base + sp.img) + ')'; if (calmo) i.style.animation = 'none'; return i;
    }
    function selo(s, c) { return el('span', 'exped-selo ' + (s.ok ? 'ok' : c ? 'nao' : 'vazio'), s.selo); }
    function cabeca(t, p, dentro) { painel.querySelector('h2').textContent = t; painel.querySelector('.diario-titles p').textContent = p; volta.hidden = !dentro; painel.querySelector('.exped-emblema').hidden = dentro; }
    function desenhaLista(c) {
      cabeca('Expedições', 'Lugares escondidos no rancho', false);
      regras.lista().forEach(function (e) {
        var s = estado(e, c), p = regras.progresso(e.id), b = el('button', 'exped-card' + (s.ok ? ' ok' : '')), f = el('div', 'exped-cena'); b.type = 'button'; b.dataset.expedicao = e.id;
        junta(f, cena(e, c, s), selo(s, c), junta(el('div', 'exped-nome'), el('strong', '', e.nome), el('span', '', e.lugar)));
        var pe = junta(el('div', 'exped-pe'), junta(el('div'), el('strong', '', s.titulo), el('span', '', s.frase))); if (p.completa) p.descobertas.forEach(function (d) { pe.appendChild(figura(d.sprite)); });
        junta(b, f, pe, el('div', 'exped-abre', p.completa ? 'Ver a carta completa' : p.visitou ? 'Continuar a carta' : 'Abrir a carta'));
        b.onclick = function () { aberta = e.id; desenha(); corpo.scrollTop = 0; volta.focus({preventScroll: true}); };
        corpo.appendChild(b);
      });
    }
    function desenhaUma(e, c) {
      var s = estado(e, c), p = regras.progresso(e.id), h = e.requisito.habilidade.nome, m = el('div', 'exped-carta'), podem = regras.quemPode(e.id, op.moradores());
      cabeca(e.nome, e.lugar, true); junta(m, carta(e, p));
      if (!p.visitou) m.appendChild(el('p', 'exped-vazia', 'A carta se desenha enquanto vocês exploram.'));
      var fila = el('div', 'exped-fila'), dica = el('p', 'exped-dica', s.titulo + '. ' + s.frase); dica.setAttribute('aria-live', 'polite');
      podem.slice(0, 12).forEach(function (r) { var b = el('button', 'exped-mon' + (c && c.id === r.id ? ' com' : '')); b.type = 'button'; b.setAttribute('aria-label', r.nome + (c && c.id === r.id ? ', está com você' : '')); junta(b, op.retrato(r), el('span', '', r.nome)); b.onclick = function () { dica.textContent = c && c.id === r.id ? r.nome + ' está com você. A entrada fica na ' + e.entrada.onde + '.' : r.nome + ' está no ' + op.onde(r) + '. Chegue perto, toque em ' + r.nome + ' e escolha Vem comigo.'; }; fila.appendChild(b); });
      junta(corpo, m, junta(el('section', 'exped-parte'), el('h3', '', 'Quem sabe o caminho'), podem.length ? fila : null, dica));
      if (p.anotacoes.length) { var n = el('section', 'exped-parte'); n.appendChild(el('h3', '', 'O que vocês notaram')); p.anotacoes.forEach(function (t) { n.appendChild(el('p', 'exped-nota', t)); }); corpo.appendChild(n); }
      p.descobertas.forEach(function (d) { if (d.achada) corpo.insertBefore(junta(el('div', 'exped-item'), figura(d.sprite), junta(el('div'), el('strong', '', d.nome), el('p', '', d.texto), el('small', '', (d.com ? 'Encontrada com ' + d.com.nome + ', ' : '') + dia(d.em)))), m.nextSibling); });
      if (!p.completa && p.visitou) corpo.appendChild(el('p', 'exped-falta', 'Ainda há um segredo escondido aqui.'));
    }
    function pinta(ms) { telas.forEach(function (f) { f(ms / 1000 - relogio); }); }
    function gira(ms) { if (!mostrando) return; if (!gira.u || ms - gira.u > 40) { gira.u = ms; pinta(ms); } requestAnimationFrame(gira); }
    function desenha() { if (!mostrando) return; corpo.replaceChildren(); telas = []; relogio = performance.now() / 1000; var c = op.companheiro(), e = aberta && regras.uma(aberta); if (e) desenhaUma(e, c); else { aberta = null; desenhaLista(c); } pinta(performance.now()); }
    function lugar() { if (mostrando) painel.style.setProperty('--diario-top', Math.max(12, Math.min(op.mapa.getBoundingClientRect().top, innerHeight - 380)) + 'px'); }
    function fecha() { if (!mostrando) return; mostrando = false; telas = []; botao.setAttribute('aria-expanded', 'false'); if (painel.open) painel.close(); botao.focus({preventScroll: true}); }
    function abre() {
      if (mostrando) { fecha(); return; }
      if (!painel.isConnected) document.body.appendChild(painel);
      mostrando = true; aberta = null; botao.setAttribute('aria-expanded', 'true'); if (op.aoAbrir) op.aoAbrir();
      lugar(); painel.showModal(); desenha(); if (!calmo) requestAnimationFrame(gira); painel.querySelector('.exped-x').focus({preventScroll: true});
    }
    function sai() { var id = aberta; aberta = null; desenha(); var b = corpo.querySelector('[data-expedicao="' + id + '"]'); if (b) b.focus({preventScroll: true}); }
    botao.onclick = abre; painel.querySelector('.exped-x').onclick = fecha; volta.onclick = sai;
    painel.addEventListener('cancel', function (ev) { ev.preventDefault(); if (aberta) sai(); else fecha(); });
    painel.addEventListener('click', function (ev) { if (ev.target !== painel) return; var r = painel.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) fecha(); });
    addEventListener('resize', lugar, {passive: true}); addEventListener('scroll', lugar, {passive: true});
    return {abre: abre, fecha: fecha, atualiza: desenha, aberto: function () { return mostrando; }};
  }

  if (typeof module === 'object' && module.exports) module.exports = {Expedicoes: Expedicoes};
  else { raiz.Expedicoes = Expedicoes; raiz.criaExpedicoes = criaExpedicoes; }
})(typeof window === 'undefined' ? globalThis : window);
