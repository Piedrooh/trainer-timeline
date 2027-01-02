/* Aba Expedições do PokeRanch. Duas partes que não conhecem o motor do rancho:
   Expedicoes(...)       regras: catálogo, quem pode entrar, descobertas. Sem tela e sem rede; roda no Node para os testes.
   criaExpedicoes(...)   painel no mesmo molde do Diário. Só consulta: não há botão que leve ao mapa.
   Quem usa entrega o companheiro e os moradores prontos: {id, nome, especie, chave, ...}. chave = ttChave do jogo ("658", "503/0001"). */
(function (raiz) {
  'use strict';

  function Expedicoes(catalogo, aptidoes, guardado) {
    var lista = catalogo.expedicoes, por = Object.create(null), sabe = Object.create(null), conhecida = new Set(aptidoes.conhecidas);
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
          if (x && Number.isFinite(x.em)) n.descobertas[d.id] = {em: x.em, com: x.com ? {id: texto(x.com.id, 160), nome: texto(x.com.nome, 80), especie: texto(x.com.especie, 80)} : null};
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
        /* o que ainda não foi achado sai sem nome, sem texto e sem figura */
        descobertas: e.descobertas.map(function (d) { var x = r && r.descobertas[d.id]; return x ? {achada: true, id: d.id, nome: d.nome, texto: d.texto, sprite: d.sprite, em: x.em, com: x.com} : {achada: false}; })};
    }
    carrega(guardado);
    return {lista: function () { return lista.slice(); }, uma: function (id) { return por[id] || null; }, aprende: aprende, elegibilidade: elegibilidade,
      quemPode: quemPode, visita: visita, descobre: descobre, progresso: progresso, carrega: carrega,
      copia: function () { return JSON.parse(JSON.stringify({version: 1, expedicoes: feito})); }};
  }

  /* Leitura e escrita conservadoras; jamais sobrescrever versão desconhecida ou registro malformado.
     A transação relê a conta imediatamente antes de cada gravação. O ID original do morador não muda na evolução. */
  function registroExpedicoes(storage, scope, regras) {
    var key = 'pokeranch-expedicoes-v1:' + scope, good = {version: 1, expedicoes: {}};
    function obj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
    function campos(x, l) { return obj(x) && Object.keys(x).every(function(k){return l.indexOf(k)>=0;}); }
    function stamp(t) { return Number.isSafeInteger(t) && t > 0; }
    function read() {
      if (!scope) return {ok:false};
      try {
        var raw = storage.getItem(key), g = raw === null ? good : JSON.parse(raw);
        if (!campos(g, ['version','expedicoes']) || g.version !== 1 || !obj(g.expedicoes)) return {ok:false};
        var ids = Object.keys(g.expedicoes);
        if (!ids.every(function(id){
          var e = regras.uma(id), r = g.expedicoes[id];
          return !!e && campos(r,['visitou','descobertas']) && stamp(r.visitou) && obj(r.descobertas) &&
            Object.keys(r.descobertas).every(function(d){
              var x=r.descobertas[d]; return e.descobertas.some(function(z){return z.id===d;}) && campos(x,['em','com']) &&
                stamp(x.em) && x.em >= r.visitou && (x.com===null || campos(x.com,['id','nome','especie']) &&
                  typeof x.com.id==='string' && !!x.com.id && x.com.id.length<=160 &&
                  typeof x.com.nome==='string' && x.com.nome.length<=80 && typeof x.com.especie==='string' && x.com.especie.length<=80);
            });
        })) return {ok:false};
        return {ok:true,data:g};
      } catch(e) { return {ok:false}; }
    }
    function update(id, d, c, t) {
      var r=read(); if(!r.ok)return {ok:false}; regras.carrega(r.data);
      if (d) { var e=regras.uma(id); if(!e || !e.descobertas.some(function(z){return z.id===d;}) || !c || typeof c.id!=='string' || !c.id || c.id.length>160 || !regras.elegibilidade(id,c).pode)return {ok:false}; }
      if(!stamp(t) || !regras.uma(id))return {ok:false};
      // relógio do dispositivo pode voltar: preserve a primeira visita.
      var anterior=r.data.expedicoes[id]; if(anterior)t=Math.max(t,anterior.visitou);
      var novo=d?regras.descobre(id,d,{id:c.id,nome:String(c.nome||'').slice(0,80),especie:String(c.especie||'').slice(0,80)},t):regras.visita(id,t);
      if(!novo)return {ok:true,novo:false};
      try { var payload=JSON.stringify(regras.copia());storage.setItem(key,payload);if(storage.getItem(key)!==payload)return {ok:false};return {ok:true,novo:true}; }
      catch(e) { regras.carrega(r.data);return {ok:false}; }
    }
    return {read:read,update:update};
  }

  /* ---------- painel ---------- */
  function criaExpedicoes(op) {
    var regras = null, esperando = false, base = op.base || '', aberta = null, mostrando = false, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, relogio = 0, telas = [], IMG = {};
    var botao = document.createElement('button');
    botao.type = 'button'; botao.className = 'exped-btn'; botao.textContent = 'Expedições'; botao.title = 'Expedições';
    botao.setAttribute('aria-label', 'Expedições'); botao.setAttribute('aria-haspopup', 'dialog'); botao.setAttribute('aria-controls', 'rancho-exped'); botao.setAttribute('aria-expanded', 'false');
    op.comandos.insertBefore(botao, op.antes || null);
    var painel = document.createElement('dialog');
    painel.id = 'rancho-exped'; painel.className = 'pr rancho-diario rancho-exped'; painel.setAttribute('aria-labelledby', 'exped-titulo');
    painel.innerHTML = '<div class="diario-head pr-cab"><span class="pr-emblema" aria-hidden="true"><span class="pr-i expedicao"></span></span><div class="txt"><h2 class="pr-h2" id="exped-titulo">Expedições</h2><p class="pr-sub">Explore e descubra</p></div><button type="button" class="diario-x exped-x pr-ic p" aria-label="Fechar expedições"><i><span class="pr-i fecha"></span></i></button></div><div class="exped-corpo" tabindex="-1"></div>';
    var corpo = painel.querySelector('.exped-corpo');

    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
    function junta(pai) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) pai.appendChild(arguments[i]); return pai; }
    function dia(t) { return new Date(t).toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'}); }
    function img(n) { var i = IMG[n]; if (!i) { i = IMG[n] = new Image(); i.onload = function () { i.ok = true; if (calmo) pinta(performance.now()); }; i.src = base + n; } return i.ok ? i : null; }
    /* a tela só mostra o selo; a frase inteira fica para quem usa leitor de tela */
    function estado(e, c) {
      var r = regras.elegibilidade(e.id, c), g = e.requisito.habilidade.nome;
      if (r.pode) return {ok: true, selo: g, frase: c.nome + ' aprende ' + g + ' e pode ir'};
      return {selo: 'Precisa de ' + g, frase: r.motivo === 'sem-companheiro' ? 'Precisa de um companheiro que aprenda ' + g : r.motivo === 'sem-dados' ? 'Sem a lista de golpes de ' + c.nome : c.nome + ' não aprende ' + g + (r.motivo === 'outra-forma' ? ' nesta forma' : '')};
    }

    /* ---- a cena: em cima o rancho, embaixo o lugar escondido ---- */
    function tela(w, h, nome, fn) {
      var c = el('canvas'); c.width = w * 2; c.height = h * 2; c.setAttribute('role', 'img'); c.setAttribute('aria-label', nome);
      var x = c.getContext('2d'); telas.push(function (t) { x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; fn(x, t); }); return c;
    }
    function quadro(x, n, w, h, q, cx, cy, k) { var i = img(n); if (i) x.drawImage(i, q * w, 0, w, h, Math.round(cx - w * k / 2), Math.round(cy - h * k / 2), w * k, h * k); }
    function bolhas(x, t, cx, cy, n, alto, a) { for (var k = 0; k < n; k++) { var u = (t * .42 + k / n) % 1; x.globalAlpha = a * (1 - u * .7); quadro(x, 'img/expedicoes/fx-bolha.png', 24, 24, 2 + k % 5, cx + Math.sin(k * 2.4 + t * 2) * 9, cy - u * alto, 1); } x.globalAlpha = 1; }
    function cena(e, c, s) {
      var q = e.cena, W = q.w, H = q.h, dive = !q.modo, m = e.entrada.marca, faz = {cava: ' cava no ', corta: ' corta a moita da '}[q.modo] || ' mergulha no ', vai = dive ? ' e nada até a ' : ' e chega em ', COR = {cava: ['58,32,14', '26,15,8'], corta: ['14,56,28', '7,26,14']}[q.modo] || ['9,52,122', '6,30,74'];
      return tela(W, H, s.ok ? c.nome + faz + e.entrada.nome + vai + e.nome : (c ? c.nome + ' e o treinador param' : 'O treinador para') + ' na entrada, e o lugar embaixo fica escuro', function (x, t) {
        var T = calmo ? 4.6 : t % 8.5, a = img(q.cima), b = img(q.baixo);
        if (a) x.drawImage(a, 0, 0);
        x.save(); x.beginPath(); x.rect(0, q.corte + 40, W, H); x.clip(); if (b) x.drawImage(b, 0, H - b.height); x.restore();
        if (!s.ok) { x.globalAlpha = .74; x.fillStyle = '#061226'; x.fillRect(0, q.corte + 40, W, H); x.globalAlpha = 1; }
        /* do rancho para o lugar escondido (água, terra ou mata): a emenda fica no trecho todo coberto */
        var g = x.createLinearGradient(0, q.corte, 0, q.corte + 92), cor = COR[s.ok ? 0 : 1]; g.addColorStop(0, 'rgba(' + cor + ',0)'); g.addColorStop(.4, 'rgb(' + cor + ')'); g.addColorStop(.5, 'rgb(' + cor + ')'); g.addColorStop(1, 'rgba(' + cor + ',0)');
        x.fillStyle = g; x.fillRect(0, q.corte, W, 92);
        if (s.ok && dive) { x.globalCompositeOperation = 'screen'; var l = x.createLinearGradient(0, q.corte, 0, H); l.addColorStop(0, 'rgba(120,200,255,.34)'); l.addColorStop(1, 'rgba(120,200,255,0)'); x.fillStyle = l; x.beginPath(); x.moveTo(q.salto[0] - 20, q.corte + 10); x.lineTo(q.salto[0] + 20, q.corte + 10); x.lineTo(q.salto[0] + 92, H); x.lineTo(q.salto[0] - 78, H); x.fill(); x.globalCompositeOperation = 'source-over'; }
        if (dive) bolhas(x, t, q.salto[0], q.salto[1] + 10, s.ok ? 4 : 2, 22, s.ok ? .95 : .55);
        else { var p = s.ok && T > 1.95 ? m.depois : m, pi = p && img(p.img); if (pi) x.drawImage(pi, Math.round(q.salto[0] - p.w / 2), q.salto[1] - p.h); }
        op.desenhaEu(x, q.treinador[0], q.treinador[1], q.raso ? t + 1 : 0);
        if (!c) return;
        var X0 = Math.max(q.companheiro[0] + 5, q.treinador[0] + 9 + c.largo / 2);   /* os grandes ficam mais para o lado, sem cobrir o treinador */
        if (!s.ok) { op.desenha(x, c, X0, q.companheiro[1], {dir: 6, t: 0, raso: q.raso ? t + 1 : 0}); var ba = op.balao; if (ba && img(ba.img)) x.drawImage(img(ba.img), Math.floor(t * 8) % ba.quadros * 16, ba.linha * 16, 16, 16, X0 - 8, Math.max(2, q.companheiro[1] - c.alto - 20), 16, 16); return; }
        if (!dive) {   /* chega perto, usa o golpe e aparece do outro lado */
          var perto = Math.max(X0, q.salto[0] - m.w / 2 - c.largo / 2 - 4), a1 = Math.max(0, Math.min(1, (T - .5) / .9)); x.globalAlpha = T < 2.4 ? 1 : Math.max(0, 1 - (T - 2.4) / .4);
          op.desenha(x, c, X0 + (perto - X0) * a1, q.companheiro[1] + (q.salto[1] + 2 - q.companheiro[1]) * a1, {dir: a1 && a1 < 1 ? 2 : T < .5 ? 0 : 2, t: t, anda: a1 > 0 && a1 < 1}); x.globalAlpha = 1;
          if (T >= 1.6 && T < 2.3 && !calmo) { if (q.modo === 'cava') quadro(x, 'img/expedicoes/mapas/fx-cava.png', 56, 56, Math.min(8, Math.floor((T - 1.6) * 13)), q.salto[0], q.salto[1] - 16, 1); else { quadro(x, 'img/expedicoes/mapas/fx-corte.png', 72, 72, Math.min(8, Math.floor((T - 1.6) * 20)), q.salto[0], q.salto[1] - 14, 1); quadro(x, 'img/expedicoes/mapas/fx-folhas.png', 48, 48, Math.min(9, Math.floor((T - 1.6) * 14)), q.salto[0], q.salto[1] - 18, 1); } }
          if (T >= 2.8) { var o = q.nado, w = Math.min(1, (T - 2.8) / 3.4), X1 = o[0] + (o[2] - o[0]) * w, Y1 = o[1] + (o[3] - o[1]) * w; x.globalAlpha = Math.min(1, (T - 2.8) / .5); op.desenha(x, c, X1, Y1, {dir: w < 1 ? 2 : 0, t: t, anda: w < 1}); x.globalAlpha = 1; }
          return;
        }
        if (T < 1.3) op.desenha(x, c, X0, q.companheiro[1], {dir: 0, t: 0, raso: q.raso ? t + 1 : 0});
        else if (T < 1.75) { var u = (T - 1.3) / .45; op.desenha(x, c, X0 + (q.salto[0] - X0) * u, q.companheiro[1] + (q.salto[1] - q.companheiro[1]) * u - Math.sin(u * Math.PI) * 24, {dir: 0, t: t, anda: 1}); }
        if (T >= 1.7 && T < 2.35 && !calmo) quadro(x, 'img/expedicoes/fx-mergulho.png', 56, 56, Math.min(7, Math.floor((T - 1.7) * 12.5)), q.salto[0], q.salto[1] - 14, 1);
        if (T >= 2.3) {
          var n = q.nado, v = T - 2.3, X, Y, d = 0, f = Math.min(1, v / .5);
          if (v < 1.3) { X = q.salto[0]; Y = 192 + (n[1] - 192) * v / 1.3; } else if (v < 3.1) { var r = (v - 1.3) / 1.8; X = q.salto[0] + (n[0] - q.salto[0]) * r; Y = n[1]; d = 6; } else { var z = Math.min(1, (v - 3.1) / 3); X = n[0] + (n[2] - n[0]) * z; Y = n[1] + (n[3] - n[1]) * z; d = 2; }
          x.globalAlpha = f; op.desenha(x, c, X, Y + Math.sin(t * 2.6) * 1.5, {dir: d, t: t, anda: 1, agua: 1}); x.globalAlpha = 1; bolhas(x, t, X + 8, Y - 30, 2, 26, .8);
        }
      });
    }

    function figura(sp) {
      var i = el('i', 'exped-achado'), k = 2; i.setAttribute('aria-hidden', 'true');
      i.style.cssText = 'width:' + sp.w * k + 'px;height:' + sp.h * k + 'px;background-size:' + sp.w * sp.quadros * k + 'px ' + sp.h * k + 'px;--fim:-' + sp.w * sp.quadros * k + 'px;--n:' + sp.quadros;
      i.style.backgroundImage = 'url(' + JSON.stringify(base + sp.img) + ')'; if (calmo) i.style.animation = 'none'; return i;
    }
    function selo(s, c) { return el('span', 'exped-selo pr-selo ponto ' + (s.ok ? 'ok' : c ? 'nao' : 'vazio'), s.selo); }
    function desenhaLista(c) {
      regras.lista().forEach(function (e) {
        var s = estado(e, c), p = regras.progresso(e.id), sim = aberta === e.id, item = el('div', 'exped-item-lista' + (s.ok ? ' ok' : '')), b = el('button', 'exped-card'), f = el('div', 'exped-cena'), mais = el('div', 'exped-mais');
        b.type = 'button'; b.dataset.expedicao = e.id; mais.id = 'exped-' + e.id; mais.hidden = !sim; b.setAttribute('aria-expanded', String(sim)); b.setAttribute('aria-controls', mais.id);
        b.setAttribute('aria-label', e.nome + ', ' + e.lugar.toLowerCase() + '. ' + s.frase + '.');
        junta(f, cena(e, c, s), selo(s, c), junta(el('div', 'exped-nome'), el('strong', '', e.nome), el('span', '', e.lugar)));
        if (p.completa) p.descobertas.forEach(function (d) { f.appendChild(figura(d.sprite)); }); b.appendChild(f);
        dentro(mais, e, c, p);
        b.onclick = function () {
          var abrir = mais.hidden; aberta = abrir ? e.id : null;
          corpo.querySelectorAll('.exped-mais').forEach(function (m) { m.hidden = m !== mais || !abrir; }); corpo.querySelectorAll('.exped-card').forEach(function (o) { o.setAttribute('aria-expanded', String(o === b && abrir)); });
          if (abrir) mais.scrollIntoView({block: 'nearest', behavior: calmo ? 'auto' : 'smooth'});
        };
        corpo.appendChild(junta(item, b, mais));
      });
    }
    /* ao tocar no card: o que já foi descoberto e quem no rancho aprende a habilidade */
    function dentro(mais, e, c, p) {
      var podem = regras.quemPode(e.id, op.moradores()), h = e.requisito.habilidade.nome;
      p.descobertas.forEach(function (d) { if (d.achada) mais.appendChild(junta(el('div', 'exped-item pr-nota'), figura(d.sprite), junta(el('div', 'txt'), el('strong', 'pr-h3', d.nome), el('small', '', (d.com ? 'com ' + d.com.nome + ', ' : '') + dia(d.em))))); });
      if (!podem.length) { mais.appendChild(el('p', 'exped-ninguem', 'Ninguém do rancho aprende ' + h + ' ainda')); return; }
      var fila = el('ul', 'exped-fila'); fila.setAttribute('aria-label', 'Quem aprende ' + h);
      podem.slice(0, 12).forEach(function (r) { var com = c && c.id === r.id, li = junta(el('li', 'exped-mon' + (com ? ' com' : '')), op.retrato(r), el('span', '', r.nome), el('small', '', com ? 'com você' : op.onde(r))); fila.appendChild(li); });
      mais.appendChild(fila);
    }
    function pinta(ms) { telas.forEach(function (f) { f(ms / 1000 - relogio); }); }
    var raf=0; function gira(ms) { raf=0; if (!mostrando) return; if (!gira.u || ms - gira.u > 40) { gira.u = ms; pinta(ms); } raf=requestAnimationFrame(gira); }
    function desenha() { if (!mostrando) return; corpo.replaceChildren(); telas = []; relogio = performance.now() / 1000; desenhaLista(op.companheiro()); pinta(performance.now()); }
    function lugar() { if (mostrando && op.lugar) op.lugar(painel); }
    function fecha() { if (!mostrando) return; mostrando = false; if(raf)cancelAnimationFrame(raf);raf=0; telas = []; botao.setAttribute('aria-expanded', 'false'); if (painel.open) painel.close(); botao.focus({preventScroll: true}); }
    function abre() {
      if (mostrando) { fecha(); return; }
      if (!regras) {
        if (esperando) return; esperando = true;
        var scope=op.scope&&op.scope();op.carrega().then(function (r) { regras = r; esperando = false; if(!op.scope||scope===op.scope())abre(); }, function () { esperando = false; if (op.falhou) op.falhou(); }); return;
      }
      if (op.guardado) regras.carrega(op.guardado());
      if (!painel.isConnected) document.body.appendChild(painel);
      mostrando = true; aberta = null; botao.setAttribute('aria-expanded', 'true'); if (op.aoAbrir) op.aoAbrir();
      lugar(); painel.showModal(); desenha(); if (!calmo && !raf) raf=requestAnimationFrame(gira); painel.querySelector('.exped-x').focus({preventScroll: true});
    }
    botao.onclick = abre; painel.querySelector('.exped-x').onclick = fecha;
    painel.addEventListener('cancel', function (ev) { ev.preventDefault(); fecha(); });
    painel.addEventListener('click', function (ev) { if (ev.target !== painel) return; var r = painel.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) fecha(); });
    addEventListener('resize', lugar, {passive: true}); addEventListener('scroll', lugar, {passive: true});
    return {abre: abre, fecha: fecha, atualiza: desenha, aberto: function () { return mostrando; }};
  }

  if (typeof module === 'object' && module.exports) module.exports = {Expedicoes: Expedicoes, registroExpedicoes:registroExpedicoes};
  else { raiz.Expedicoes = Expedicoes; raiz.registroExpedicoes=registroExpedicoes; raiz.criaExpedicoes = criaExpedicoes; }
})(typeof window === 'undefined' ? globalThis : window);
