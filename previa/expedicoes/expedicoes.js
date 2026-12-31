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
        var n = {visitou: Number.isFinite(r.visitou) ? r.visitou : 0, descobertas: {}};
        e.descobertas.forEach(function (d) {
          var x = r.descobertas && r.descobertas[d.id];
          if (x && Number.isFinite(x.em)) n.descobertas[d.id] = {em: x.em, com: x.com ? {id: texto(x.com.id, 120), nome: texto(x.com.nome, 80), especie: texto(x.com.especie, 80)} : null};
        });
        if (n.visitou || Object.keys(n.descobertas).length) feito[e.id] = n;
      });
    }
    function visita(id, quando) {
      if (!por[id]) return false;
      var r = feito[id] || (feito[id] = {visitou: 0, descobertas: {}});
      if (r.visitou) return false;
      r.visitou = quando; return true;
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
        pistas: e.pistas.filter(function (p) { return p.quando === 'sempre' || p.quando === 'visitou' && r && r.visitou; }).map(function (p) { return p.texto; }),
        /* o que ainda não foi achado sai sem nome, sem texto e sem figura */
        descobertas: e.descobertas.map(function (d) { var x = r && r.descobertas[d.id]; return x ? {achada: true, id: d.id, nome: d.nome, texto: d.texto, sprite: d.sprite, em: x.em, com: x.com} : {achada: false}; })};
    }
    carrega(guardado);
    return {lista: function () { return lista.slice(); }, uma: function (id) { return por[id] || null; }, aprende: aprende, elegibilidade: elegibilidade,
      quemPode: quemPode, visita: visita, descobre: descobre, progresso: progresso, carrega: carrega,
      copia: function () { return JSON.parse(JSON.stringify({version: 1, expedicoes: feito})); }};
  }

  /* ---------- painel ---------- */
  function criaExpedicoes(op) {
    var regras = op.regras, base = op.base || '', aberta = null, mostrando = false, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
    var botao = document.createElement('button');
    botao.type = 'button'; botao.className = 'exped-btn'; botao.textContent = 'Expedições';
    botao.title = 'Expedições'; botao.setAttribute('aria-label', 'Expedições'); botao.setAttribute('aria-haspopup', 'dialog'); botao.setAttribute('aria-controls', 'rancho-exped'); botao.setAttribute('aria-expanded', 'false');
    op.comandos.insertBefore(botao, op.antes || null);
    var painel = document.createElement('dialog');
    painel.id = 'rancho-exped'; painel.className = 'rancho-diario rancho-exped'; painel.setAttribute('aria-labelledby', 'exped-titulo');
    painel.innerHTML = '<div class="diario-head"><div class="diario-emblema exped-emblema" aria-hidden="true"></div><div class="diario-titles"><h2 id="exped-titulo">Expedições</h2><p>Lugares para explorar com um companheiro</p></div><button type="button" class="diario-x" aria-label="Fechar expedições">×</button></div><div class="exped-corpo" tabindex="-1"></div>';
    var corpo = painel.querySelector('.exped-corpo');

    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
    function junta(pai) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) pai.appendChild(arguments[i]); return pai; }
    function dia(t) { return new Date(t).toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'}); }
    function estado(e, c) {
      var r = regras.elegibilidade(e.id, c), g = e.requisito.habilidade.nome;
      if (r.pode) return {ok: true, selo: 'Compatível', frase: c.nome + ' aprende ' + g + ' e pode ir com você.'};
      if (r.motivo === 'sem-companheiro') return {ok: false, vazio: true, selo: 'Sem companheiro', frase: 'Ninguém está com você. Toque num Pokémon e escolha Vem comigo.'};
      if (r.motivo === 'sem-dados') return {ok: false, selo: 'Incompatível', frase: 'Ainda não há a lista de golpes de ' + c.nome + '.'};
      if (r.motivo === 'outra-forma') return {ok: false, selo: 'Incompatível', frase: c.nome + ' não aprende ' + g + ' nesta forma.'};
      return {ok: false, selo: 'Incompatível', frase: c.nome + ' não aprende ' + g + '.'};
    }
    function selo(s) { return el('span', 'exped-selo ' + (s.ok ? 'ok' : s.vazio ? 'vazio' : 'nao'), s.selo); }
    function previa(e, s) {
      var f = el('div', 'exped-previa'), im = el('img'); im.src = base + e.previa.img; im.alt = e.previa.alt; im.decoding = 'async';
      f.classList.toggle('apagada', !s.ok); return junta(f, im, selo(s));
    }
    function figura(sp) {
      var i = el('i', 'exped-achado'), k = 2; i.setAttribute('aria-hidden', 'true');
      i.style.cssText = 'width:' + sp.w * k + 'px;height:' + sp.h * k + 'px;background-size:' + sp.w * sp.quadros * k + 'px ' + sp.h * k + 'px;--fim:-' + sp.w * sp.quadros * k + 'px;--n:' + sp.quadros;
      i.style.backgroundImage = 'url(' + JSON.stringify(base + sp.img) + ')'; if (calmo) i.style.animation = 'none'; return i;
    }
    function quem(c, s) {
      var d = el('div', 'exped-quem ' + (s.ok ? 'ok' : s.vazio ? 'vazio' : 'nao'));
      return junta(d, c ? op.retrato(c) : el('span', 'diario-sprite', '?'), junta(el('div'), c ? el('strong', '', c.nome + (c.nome === c.especie ? '' : ' · ' + c.especie)) : el('strong', '', 'Com você agora'), el('span', '', s.frase)));
    }
    function desenhaLista(c) {
      regras.lista().forEach(function (e) {
        var s = estado(e, c), p = regras.progresso(e.id), b = el('button', 'exped-card' + (s.ok ? ' ok' : '')); b.type = 'button'; b.dataset.expedicao = e.id;
        var txt = junta(el('div', 'exped-txt'), el('h3', '', e.nome), el('p', '', e.resumo));
        var pe = junta(el('div', 'exped-pe'), el('span', 'exped-golpe', e.requisito.habilidade.nome), p.completa ? el('span', 'exped-feita', 'Descoberta feita') : el('span', 'exped-frase', s.frase));
        if (p.completa) p.descobertas.forEach(function (d) { pe.appendChild(figura(d.sprite)); });
        b.onclick = function () { aberta = e.id; desenha(); corpo.scrollTop = 0; corpo.querySelector('.exped-volta').focus({preventScroll: true}); };
        corpo.appendChild(junta(b, previa(e, s), txt, pe));
      });
    }
    function parte(t) { var s = el('section', 'exped-parte'); s.appendChild(el('h4', '', t)); for (var i = 1; i < arguments.length; i++) if (arguments[i]) s.appendChild(arguments[i]); return s; }
    function onde(e) {
      var m = el('div', 'exped-mapa'), im = el('img'), z = el('span', 'exped-zona'), a = op.area(e.entrada.area), q = e.entrada.zona;
      im.src = a.img; im.alt = 'Mapa do ' + e.entrada.nome + ' com a região da entrada marcada'; im.decoding = 'async'; m.style.aspectRatio = a.w + '/' + a.h;
      z.style.cssText = 'left:' + q[0] / a.w * 100 + '%;top:' + q[1] / a.h * 100 + '%;width:' + q[2] / a.w * 100 + '%;height:' + q[3] / a.h * 100 + '%';
      return junta(m, im, z);
    }
    function desenhaUma(e, c) {
      var s = estado(e, c), p = regras.progresso(e.id), h = e.requisito.habilidade.nome, volta = el('button', 'diario-page exped-volta', '‹ Expedições'); volta.type = 'button';
      volta.onclick = function () { var id = aberta; aberta = null; desenha(); var b = corpo.querySelector('[data-expedicao="' + id + '"]'); if (b) b.focus({preventScroll: true}); };
      var podem = regras.quemPode(e.id, op.moradores()), fila = el('div', 'exped-fila');
      podem.slice(0, 6).forEach(function (m) { var i = op.retrato(m); i.removeAttribute('aria-hidden'); i.setAttribute('role', 'img'); i.setAttribute('aria-label', m.nome); i.title = m.nome; fila.appendChild(i); });
      if (podem.length > 6) fila.appendChild(el('span', 'exped-mais', '+' + (podem.length - 6)));
      var pistas = el('ul', 'exped-pistas'); p.pistas.forEach(function (t) { pistas.appendChild(el('li', '', t)); });
      var ach = el('div', 'exped-achados');
      p.descobertas.forEach(function (d) {
        var l = el('div', 'exped-item' + (d.achada ? ' sim' : ''));
        if (d.achada) junta(l, junta(el('span', 'exped-nicho'), figura(d.sprite)), junta(el('div'), el('strong', '', d.nome), el('p', '', d.texto), el('small', '', (d.com ? 'Com ' + d.com.nome + ', ' : '') + dia(d.em))));
        else junta(l, el('span', 'exped-nicho', '?'), junta(el('div'), el('strong', '', 'Ainda não descoberta'), el('p', '', p.visitou ? 'Você já esteve lá, mas falta achar algo.' : 'Só dá para saber indo até lá.')));
        ach.appendChild(l);
      });
      junta(corpo, volta, previa(e, s), junta(el('div', 'exped-txt'), el('h3', '', e.nome), el('p', '', e.descricao)),
        parte('Quem abre o caminho', quem(c, s), s.ok ? null : el('p', 'exped-nota', 'O companheiro precisa aprender ' + h + '. ' + (e.requisito.nota || '')),
          podem.length ? junta(el('div', 'exped-podem'), el('span', '', podem.length === 1 ? '1 morador aprende' : podem.length + ' moradores aprendem'), fila) : el('p', 'exped-nota', 'Por enquanto, ninguém do rancho aprende ' + h + '.')),
        parte('Onde fica a entrada', onde(e), junta(el('p', 'exped-onde'), el('strong', '', e.entrada.onde + '. '), document.createTextNode(e.entrada.pista)), el('p', 'exped-nota', 'O caminho só abre lá, com vocês dois na água. Daqui não dá para entrar.')),
        parte(p.pistas.length === 1 ? 'Pista' : 'Pistas', pistas),
        parte('Descobertas · ' + p.achadas + ' de ' + p.total, ach));
    }
    function desenha() { if (!mostrando) return; corpo.replaceChildren(); var c = op.companheiro(), e = aberta && regras.uma(aberta); corpo.classList.toggle('uma', !!e); if (e) desenhaUma(e, c); else { aberta = null; desenhaLista(c); } }
    function lugar() { if (mostrando) painel.style.setProperty('--diario-top', Math.max(12, Math.min(op.mapa.getBoundingClientRect().top, innerHeight - 380)) + 'px'); }
    function fecha() { if (!mostrando) return; mostrando = false; botao.setAttribute('aria-expanded', 'false'); if (painel.open) painel.close(); botao.focus({preventScroll: true}); }
    function abre() {
      if (mostrando) { fecha(); return; }
      if (!painel.isConnected) document.body.appendChild(painel);
      mostrando = true; aberta = null; botao.setAttribute('aria-expanded', 'true'); if (op.aoAbrir) op.aoAbrir();
      lugar(); painel.showModal(); desenha(); painel.querySelector('.diario-x').focus({preventScroll: true});
    }
    botao.onclick = abre; painel.querySelector('.diario-x').onclick = fecha;
    painel.addEventListener('cancel', function (ev) { ev.preventDefault(); if (aberta) corpo.querySelector('.exped-volta').click(); else fecha(); });
    painel.addEventListener('click', function (ev) { if (ev.target !== painel) return; var r = painel.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) fecha(); });
    addEventListener('resize', lugar, {passive: true}); addEventListener('scroll', lugar, {passive: true});
    return {abre: abre, fecha: fecha, atualiza: desenha, aberto: function () { return mostrando; }};
  }

  if (typeof module === 'object' && module.exports) module.exports = {Expedicoes: Expedicoes};
  else { raiz.Expedicoes = Expedicoes; raiz.criaExpedicoes = criaExpedicoes; }
})(typeof window === 'undefined' ? globalThis : window);
