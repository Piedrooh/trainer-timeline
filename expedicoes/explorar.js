/* Gerado por previa/expedicoes-mapas/ferramentas/publica.py. Não editar aqui: a fonte está em previa/expedicoes-mapas. */
window.EXPLORAR_DADOS={"v":"00bc5d47","expedicoes":{"gruta-da-nascente":{"id":"gruta-da-nascente","nome":"Gruta da Nascente","habilidade":{"id":"dive","golpe":291,"nome":"Dive"},"meio":"agua","entrada":{"area":"lago","x":100,"y":236,"raio":24,"acao":"Mergulhar"},"mapa":"gruta","mapas":["gruta","nascente"],"textos":{"falta":"Venha com um Pokémon que mergulhe.","achou":"Pérola de água doce! Ela se formou na nascente do Lago.","ja":"A nascente segue brotando. A pérola daqui já está com você.","voltar":"Voltar à superfície","nome":"Pérola de água doce"}},"galerias-dos-fosseis":{"id":"galerias-dos-fosseis","nome":"Galerias dos Fósseis","habilidade":{"id":"dig","golpe":91,"nome":"Dig"},"meio":"terra","entrada":{"area":"vale","x":268,"y":88,"raio":24,"acao":"Cavar"},"mapa":"galerias","mapas":["galerias"],"textos":{"falta":"Venha com um Pokémon que cave.","achou":"Uma amonite! A concha virou pedra há muito, muito tempo.","voltar":"Voltar ao Vale","nome":"Amonite"}},"bosque-escondido":{"id":"bosque-escondido","nome":"Bosque Escondido","habilidade":{"id":"cut","golpe":15,"nome":"Cut"},"meio":"mata","entrada":{"area":"floresta","x":312,"y":66,"raio":24,"acao":"Cortar"},"mapa":"bosque","mapas":["bosque"],"textos":{"falta":"Venha com um Pokémon que corte o mato.","achou":"Uma folha dourada! Acabou de cair da árvore mais antiga do bosque.","voltar":"Voltar à Floresta","nome":"Folha dourada"}}}};
/* Motor isolado das expedições do PokeRanch. Não importa nem altera o motor dos habitats (tools/ranch-v3-engine.js, tools/tt.js).
   Só regras: andar, corrente, pistas, passagens, retorno e descoberta. Não usa DOM, rede nem armazenamento. */
(function (raiz, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else raiz.Expedicao = f(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PASSO = 1 / 60, VEL = { casa: 78, agua: 66, terra: 78, mata: 78 }, DIR = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
  function bits(s) { if (!s) return null; var b = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function semente(n) { var s = n >>> 0; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function dirDe(dx, dy) { return (Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8; }

  function Mapa(d) {
    this.d = d; this.w = d.w; this.h = d.h; var m = d.m; this.g = m.g; this.mw = m.mw; this.mh = m.mh; this.b = bits(m.b); this.c = bits(m.c); this.f = bits(m.f); this.a = bits(m.a);
    this.cob = {}; (d.coberturas || []).forEach(function (k) { k.cel.forEach(function (c) { this.cob[c[0] + ',' + c[1]] = k.id; }, this); }, this);
    this.livre = {}; this.trancas = (d.mudaveis || []).filter(function (q) { return q.caixa; }).map(function (q) { return [q.caixa[0], q.caixa[1], q.caixa[0] + q.caixa[2], q.caixa[1] + q.caixa[3], q.id]; });
    this.pt = {}; d.interacoes.forEach(function (i) { this.pt[i.id] = i; }, this);
  }
  Mapa.prototype.bit = function (M, x, y, fora) { var gx = Math.floor(x / this.g), gy = Math.floor(y / this.g); if (gx < 0 || gy < 0 || gx >= this.mw || gy >= this.mh) return fora; if (!M) return false; var n = gy * this.mw + gx; return !!(M[n >> 3] >> (7 - (n & 7)) & 1); };
  Mapa.prototype.raso = function (x, y) { return !!this.a && !!this.f && this.bit(this.a, x, y - 1, false); };
  Mapa.prototype.fechado = function (x, y) { if (this.bit(this.b, x, y, true) || this.bit(this.f, x, y, true)) return true; for (var i = 0; i < this.trancas.length; i++) { var q = this.trancas[i]; if (x >= q[0] && x < q[2] && y >= q[1] && y < q[3] && !this.livre[q[4]]) return true; } return false; };
  Mapa.prototype.pode = function (x, y) { var r = 6, k = this.d.cerca; if (k && (x < k[0] || y < k[1] || x > k[2] || y > k[3])) return false; return !this.fechado(x, y) && !this.fechado(x - r, y) && !this.fechado(x + r, y) && !this.fechado(x, y - 4) && !this.fechado(x - 4, y - 3) && !this.fechado(x + 4, y - 3); };
  /* corrente: onde existe é a camada "corrente" do mapa; para onde vai é a linha desenhada no Tiled mais perto */
  Mapa.prototype.corrente = function (x, y) {
    if (!this.c || !this.bit(this.c, x, y, false)) return null; var best = 1e9, r = null;
    this.d.correntes.forEach(function (c) { for (var i = 1; i < c.pts.length; i++) { var a = c.pts[i - 1], b = c.pts[i], vx = b[0] - a[0], vy = b[1] - a[1], l = Math.hypot(vx, vy) || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (l * l))), q = Math.hypot(a[0] + vx * t - x, a[1] + vy * t - y); if (q < best) { best = q; r = [vx / l * c.forca, vy / l * c.forca, c.forca]; } } });
    return best < 110 ? r : null;
  };
  /* caminho do toque, em passos de 8 px. Contra corrente mais forte que o passo não há caminho; atravessar custa mais que dar a volta */
  Mapa.prototype.caminho = function (ax, ay, bx, by, vel) {
    var P = 8, W = Math.ceil(this.w / P), H = Math.ceil(this.h / P), s = this, id = function (x, y) { return y * W + x; }, X = Math.floor(ax / P), Y = Math.floor(ay / P), bxi = Math.floor(bx / P), byi = Math.floor(by / P);
    var pd = new Map(), ok = function (x, y) { var k = id(x, y), v = pd.get(k); if (v === undefined) { v = x >= 0 && y >= 0 && x < W && y < H && s.pode(x * P + 4.5, y * P + 4.5); pd.set(k, v); } return v; };
    var G = new Map(), de = new Map(), F = [[0, id(X, Y)]], fim = new Set(), melhor = id(X, Y), md = Math.hypot(bxi - X, byi - Y); G.set(id(X, Y), 0);
    var sobe = function (n) { F.push(n); var i = F.length - 1; while (i) { var p = i - 1 >> 1; if (F[p][0] <= F[i][0]) break; var t = F[p]; F[p] = F[i]; F[i] = t; i = p; } };
    var tira = function () { var r = F[0], u = F.pop(); if (F.length) { F[0] = u; var i = 0; for (;;) { var a = 2 * i + 1, b = a + 1, m = i; if (a < F.length && F[a][0] < F[m][0]) m = a; if (b < F.length && F[b][0] < F[m][0]) m = b; if (m === i) break; var t = F[m]; F[m] = F[i]; F[i] = t; i = m; } } return r; };
    var gira = 0; while (F.length && gira++ < 24000) {
      var n = tira()[1]; if (fim.has(n)) continue; fim.add(n); var x = n % W, y = (n - x) / W, dd = Math.hypot(bxi - x, byi - y); if (dd < md) { md = dd; melhor = n; } if (x === bxi && y === byi) break;
      for (var k = 0; k < 8; k++) { var dx = DIR[k][0], dy = DIR[k][1], nx = x + dx, ny = y + dy; if (!ok(nx, ny) || dx && dy && (!ok(nx, y) || !ok(x, ny))) continue; var meio = true; for (var u = 2; u < 8 && meio; u += 2) meio = s.pode(x * P + 4.5 + dx * u, y * P + 4.5 + dy * u); if (!meio) continue;
        var l = dx && dy ? 1.414 : 1, c = s.corrente(nx * P + 4.5, ny * P + 4.5); if (c) { var pr = (c[0] * dx + c[1] * dy) / l; if (vel + pr < 8) continue; l *= (pr >= c[2] * .8 ? .7 : 3); }
        var g = G.get(n) + l, m = id(nx, ny); if (G.has(m) && G.get(m) <= g) continue; G.set(m, g); de.set(m, n); sobe([g + Math.hypot(bxi - nx, byi - ny), m]); } }
    var r = [], q = melhor; while (q !== undefined && q !== id(X, Y)) { r.push([q % W * P + 4.5, Math.floor(q / W) * P + 4.5]); q = de.get(q); } return r.reverse();
  };

  /* op.expedicao: um item de expedicoes.json. Nada aqui é próprio de um mapa só */
  function Jogo(mapas, op) {
    op = op || {}; this.X = op.expedicao; this.casa = this.X.entrada.area; this.direto = !!op.direto; this.M = {}; for (var k in mapas) this.M[k] = new Mapa(mapas[k]); this.R = semente(op.semente || 7); this.t = 0; this.resto = 0; this.descobertas = {}; (op.descobertas || []).forEach(function (d) { this.descobertas[d] = 1; }, this);
    this.comp = op.companheiro || null; this.ouve = op.evento || function () { }; this.pistas = {}; this.abertas = {}; this.tampa = {}; this.eu = { x: 0, y: 0, d: 0, f: 0, anda: 0 }; this.co = { x: 0, y: 0, d: 0, f: 0, anda: 0 }; this.fx = []; this.travado = 0; this.fase = 'livre'; this.ft = 0; this.escuro = 0; if (this.direto) this.chega(); else this.vai(this.casa, 'chegada');
  }
  var J = Jogo.prototype;
  /* direto: o rancho de verdade cuida da entrada, e o jogo já começa lá dentro. Sair vira a fase "fora" */
  J.chega = function () { this.vai(this.X.mapa, 'chegada'); this.fase = 'chega'; this.ft = 0; this.escuro = 1; if (this.meio === 'agua') for (var b = 0; b < 9; b++) this.solta('bolha', this.eu.x + (this.R() - .5) * 34, this.eu.y - this.R() * 26, { vy: -30 - this.R() * 20 }); };
  /* quantos passos atrás o companheiro anda: os grandes deixam espaço para o treinador aparecer */
  J.atraso = function () { var c = this.comp; return c && c.larg ? Math.max(32, Math.min(84, Math.round((c.larg * c.k * .5 + 12) / .8))) : 32; };
  J.vai = function (nome, ponto) { this.nome = nome; this.m = this.M[nome]; this.meio = nome === this.casa ? 'casa' : this.X.meio; var p = this.m.pt[ponto]; this.eu.x = p.x; this.eu.y = p.y; this.rastro = []; for (var i = this.atraso() + 8, ult = [p.x, p.y], L = []; L.length < i;) { var y = p.y + (p.atras || 1) * (L.length + 1) * .8; if (this.m.pode(p.x, y)) ult = [p.x, y]; L.push(ult); } this.rastro = L.reverse(); this.co.x = this.rastro[8][0]; this.co.y = this.rastro[8][1]; this.rota = null; this.alvo = null; this.fala = null; this.vistas = {}; this.balao = null; this.cor = {}; this.fx = []; this.semeia(); if (this.m.d.props.isola) { this.sala = this.dentro(); (this.m.d.coberturas || []).forEach(function (k) { this.tampa[k.id] = k.id === this.sala ? 0 : 1; }, this); } this.ouve('mapa', nome); };
  J.dentro = function () { return this.m.cob[Math.floor(this.eu.x / 24) + ',' + Math.floor(this.eu.y / 24)]; };
  /* o que muda de lugar para sempre nesta visita: terra cavada, moita cortada */
  J.muda = function (id) { this.m.livre[id] = 1; this.ouve('mudou', id); };
  /* bolhinhas que correm com a água: mostram onde há corrente e para onde ela leva */
  J.semeia = function () { this.deriva = []; if (!this.m.c) return; var a = []; for (var y = 0; y < this.m.mh; y += 3) for (var x = 0; x < this.m.mw; x += 3) if (this.m.bit(this.m.c, x * 4 + 2, y * 4 + 2, false)) a.push([x * 4 + 2, y * 4 + 2]); this.leito = a; for (var i = 0; i < 130; i++) { var p = a[Math.floor(this.R() * a.length)]; this.deriva.push({ x: p[0], y: p[1], t: this.R() * 2.4, q: Math.floor(this.R() * 3) }); } };
  J.elegivel = function () { return !!(this.comp && this.comp[this.X.habilidade.id]); };
  J.escolhe = function (c) { this.comp = c; };
  J.toque = function (x, y) { if (this.fase !== 'livre') return; this.alvo = [x, y]; this.replano = 0; };
  /* o que dá para fazer aqui, para a plaquinha */
  J.opcao = function () {
    if (this.fase !== 'livre') return null; var s = this, r = null, best = 34; this.m.d.interacoes.forEach(function (i) { if (!/^(pista|superficie|entrada|nascente|cava|corta|buraco|tesouro|vazio)$/.test(i.tipo) || i.tipo === 'corta' && s.m.livre[i.id] || i.tipo === 'cava' && !i.ponto && s.m.livre[i.id] || i.tipo === 'tesouro' && s.descobertas[i.item]) return; var d = Math.hypot(i.x - s.eu.x, i.y - s.eu.y); if (i.tipo === 'nascente') d -= 8; if (d < best) { best = d; r = i; } });
    if (r && r.tipo === 'entrada' && !this.elegivel()) return { id: r.id, tipo: 'fechada', titulo: this.X.habilidade.nome, texto: (this.comp ? this.comp.rotulo + ' não aprende ' + this.X.habilidade.nome + '.' : 'Falta um companheiro com ' + this.X.habilidade.nome + '.') + ' ' + this.X.textos.falta };
    if (r && r.tipo === 'cava' && this.m.livre[r.id]) return { id: r.id, tipo: 'desce', titulo: 'Descer', mapa: r.mapa, ponto: r.ponto, x: r.x, y: r.y }; return r;
  };
  J.age = function () {
    var o = this.opcao(); if (!o) return false; this.alvo = this.rota = null;
    if (o.tipo === 'entrada') { this.fase = 'mergulha'; this.ft = 0; this.golpe(o, this.m.pt['bolhas-entrada'] || o); this.ouve('entrou', this.X.id); }
    else if (o.tipo === 'cava' || o.tipo === 'corta') { this.fase = 'usa'; this.ft = 0; this.item = o; this.fez = 0; this.golpe(o, o); }
    else if (o.tipo === 'desce' || o.tipo === 'buraco') this.passa(o);
    else if (o.tipo === 'vazio') { this.solta('folhas', o.x, o.y - 6); this.diz(o.texto, 4); }
    else if (o.tipo === 'tesouro') { if (o.fx) this.solta(o.fx, o.x, o.y - 6); this.fase = 'descobre'; this.ft = 0; this.item = o; }
    else if (o.tipo === 'fechada') this.diz(o.texto, 3.6);
    else if (o.tipo === 'pista') { this.pistas[o.id] = 1; this.diz(o.texto, 5.5); this.ouve('pista', o.id); }
    else if (o.tipo === 'superficie') this.volta();
    else if (o.tipo === 'nascente') {
      if (this.descobertas[o.item]) this.diz(this.X.textos.ja, 4);
      else if (this.nascenteForte(o)) this.diz(o.texto, 4.5);
      else { this.fase = 'descobre'; this.ft = 0; this.item = o; }
    } return true;
  };
  /* o golpe do companheiro, com as peças de efeito do PMD */
  J.golpe = function (o, b) { var h = this.X.habilidade.id; if (h === 'dive') this.solta('mergulho', b.x, b.y); else if (h === 'dig') this.solta('cava', o.x, o.y + 4); else { this.solta('corte', o.x, o.y - 10); this.solta('folhas', o.x, o.y - 10); this.solta('folhas', o.x + 16, o.y - 14); } var C = this.co, d = dirDe(o.x - C.x, o.y - C.y); C.d = d; this.eu.d = dirDe(o.x - this.eu.x, o.y - this.eu.y); };
  J.passa = function (o) { this.fase = 'passa'; this.ft = 0; this.destino = o; };
  J.nascenteForte = function (o) { return this.t % (o.forte + o.calma) < o.forte; };
  /* sempre disponível, em qualquer ponto e sem perder nada */
  J.volta = function () { if (this.nome === this.casa || this.fase !== 'livre') return false; this.fase = 'sobe'; this.ft = 0; this.alvo = this.rota = null; this.ouve('subiu', this.nome); return true; };
  J.diz = function (t, s) { this.fala = { t: t, s: s || 4 }; };
  J.solta = function (q, x, y, o) { this.fx.push(Object.assign({ q: q, x: x, y: y, t: 0 }, o || {})); };
  J.avanca = function (dt, ent) { this.resto += Math.min(dt, .1); while (this.resto >= PASSO - 1e-9) { this.resto -= PASSO; this.passo(ent || { dx: 0, dy: 0 }); } };
  J.passo = function (ent) {
    if (this.fase === 'fora') return; var dt = PASSO, e = this.eu, m = this.m, s = this; this.t += dt; this.ft += dt;
    if (this.fala && (this.fala.s -= dt) <= 0) this.fala = null;
    this.fx.forEach(function (f) { f.t += dt; if (f.vy) { f.y += f.vy * dt; f.x += Math.sin(f.t * 5 + f.y * .05) * 6 * dt; } }); this.fx = this.fx.filter(function (f) { return f.t < ({ mergulho: .62, brilho: .9, cava: .72, corte: .45, folhas: .75 }[f.q] || 1.3); });
    m.d.interacoes.forEach(function (i) { if (i.tipo !== 'bolhas') return; var a = s.vistas[i.id] || 0; if (s.t < a) return; if (i.cada < 2) { s.vistas[i.id] = s.t + i.cada * (.6 + s.R() * .7); s.solta('bolha', i.x + (s.R() - .5) * 16, i.y, { vy: -26 }); } else { var n = s.cor[i.id] = (s.cor[i.id] || 0) + 1; s.solta('bolha', i.x + (s.R() - .5) * 12, i.y + 6, { vy: -22, cortina: 1 }); s.vistas[i.id] = s.t + (n % 7 ? .22 : i.cada); } });
    if (this.meio === 'agua' && this.t > (this.resp || 0)) { this.resp = this.t + 1.7 + this.R(); var q = this.R() < .5 ? e : this.co; this.solta('bolha', q.x + (q===e&&this.novoTrainer?18:3), q.y - (q===e&&this.novoTrainer?33:24), { vy: -24 }); }
    this.deriva.forEach(function (p) { p.t -= dt; var c = m.corrente(p.x, p.y); if (c) { p.x += c[0] * dt; p.y += c[1] * dt; } if (p.t <= 0 || !c) { var a = s.leito[Math.floor(s.R() * s.leito.length)]; p.x = a[0]; p.y = a[1]; p.t = 1.2 + s.R() * 1.6; p.t0 = p.t; } });
    if (this.fase === 'mergulha') { this.escuro = Math.min(1, Math.max(0, this.ft - .45) / .5); if (this.ft > .35 && !this.m.livre['entrada']) this.muda('entrada'); if (this.ft > 1.05) this.chega(); return; }
    if (this.fase === 'chega') { this.escuro = Math.max(0, 1 - this.ft / .6); if (this.ft > .7) { this.fase = 'livre'; this.escuro = 0; } return; }
    if (this.fase === 'sobe') { if (this.meio === 'agua' && this.ft < .9 && this.R() < .35) this.solta('bolha', e.x + (this.R() - .5) * 30, e.y - this.R() * 20, { vy: -44 }); this.escuro = Math.min(1, Math.max(0, this.ft - .6) / .5); if (this.ft > 1.15) { if (this.direto) { this.fase = 'fora'; this.escuro = 1; this.ouve('saiu', this.X.id); return; } var molha = this.meio === 'agua'; this.vai(this.casa, 'retorno'); var b = this.m.pt['bolhas-entrada']; if (molha && b) this.solta('mergulho', b.x, b.y); this.fase = 'chega'; this.ft = 0; } return; }
    if (this.fase === 'passa') { this.escuro = Math.min(1, this.ft / .35); if (this.ft > .4) { this.vai(this.destino.mapa || this.nome, this.destino.ponto); e.d = this.m.pt[this.destino.ponto].olha || 0; this.fase = 'chega'; this.ft = .1; } return; }
    if (this.fase === 'usa') { if (this.ft > .3 && !this.fez) { this.fez = 1; this.muda(this.item.id); } if (this.ft > .8) { this.fase = 'livre'; if (this.item.ponto) this.passa(this.item); else if (this.item.texto) this.diz(this.item.texto, 4); } return; }
    if (this.fase === 'descobre') { if (this.ft > .5 && !this.brilhou) { this.brilhou = 1; var i = this.item, tem = i.x_item !== undefined; this.solta('brilho', tem ? i.x_item : i.x, (tem ? i.y_item : i.y - 12) - 26); } if (this.ft > 1.9) { this.brilhou = 0; this.descobertas[this.item.item] = 1; this.fase = 'livre'; this.diz(this.X.textos.achou, 6); this.ouve('descoberta', this.item.item); } return; }
    // andar
    var v = VEL[this.meio], dx = ent.dx || 0, dy = ent.dy || 0;
    if (dx || dy) this.alvo = this.rota = null;
    else if (this.alvo) { if ((this.replano -= dt) <= 0 || !this.rota) { this.rota = m.caminho(e.x, e.y, this.alvo[0], this.alvo[1], v); this.replano = .5; if (this.travado > 8) { this.rota.unshift([Math.floor(e.x / 8) * 8 + 4.5, Math.floor(e.y / 8) * 8 + 4.5]); this.replano = .9; this.travado = -30; } } while (this.rota.length && Math.hypot(this.rota[0][0] - e.x, this.rota[0][1] - e.y) < (this.travado < 0 ? 1.6 : 4)) this.rota.shift(); if (!this.rota.length) this.alvo = this.rota = null; else { dx = this.rota[0][0] - e.x; dy = this.rota[0][1] - e.y; } }
    var l = Math.hypot(dx, dy), c = m.corrente(e.x, e.y); e.anda = l > .01; if (e.anda) { dx = dx / l * v; dy = dy / l * v; e.d = dirDe(dx, dy); e.f += dt * 7; } else { dx = dy = 0; e.f = 0; }
    this.levado = !!c && c[2] > v; if (c) { dx += c[0]; dy += c[1]; }
    var ox = e.x, oy = e.y, px = dx * dt, py = dy * dt; if (px && m.pode(e.x + px, e.y)) e.x += px; else if (px && !dy) { if (m.pode(e.x + px, e.y - 1)) { e.y -= .6; } else if (m.pode(e.x + px, e.y + 1)) { e.y += .6; } } if (py && m.pode(e.x, e.y + py)) e.y += py; else if (py && !dx) { if (m.pode(e.x - 1, e.y + py)) e.x -= .6; else if (m.pode(e.x + 1, e.y + py)) e.x += .6; }
    if (this.alvo) { if (Math.hypot(e.x - ox, e.y - oy) < .3) { if (++this.travado === 9) this.replano = 0; } else if (this.travado > 0) this.travado = 0; else if (this.travado < 0) this.travado++; } else this.travado = 0;
    if (Math.hypot(e.x - ox, e.y - oy) > .05) { var u = this.rastro[this.rastro.length - 1]; if (Math.hypot(e.x - u[0], e.y - u[1]) > .8) this.rastro.push([e.x, e.y]); if (this.rastro.length > 110) this.rastro.shift(); }
    var a = this.rastro[Math.max(0, this.rastro.length - this.atraso())], C = this.co, ax = a[0] - C.x, ay = a[1] - C.y, ad = Math.hypot(ax, ay); C.anda = ad > .4; if (C.anda) { C.x += ax * Math.min(1, dt * 9); C.y += ay * Math.min(1, dt * 9); C.d = dirDe(ax, ay); C.f += dt * 6; } else C.f = 0;
    // cortinas, tocas e passagens
    if (this.balao && (this.balao.s -= dt) <= 0) this.balao = null;
    this.atras = null; m.d.cortinas.forEach(function (k) { if (Math.abs(e.x - (k[1] + 26)) < 40 && e.y < k[3] + 8 && e.y > k[3] - 60) s.atras = k[5]; });
    var den = this.dentro(); if (den) this.sala = den; (m.d.coberturas || []).forEach(function (k) { if (k.id === den) s.abertas[k.id] = 1; var a = s.tampa[k.id] === undefined ? 1 : s.tampa[k.id]; s.tampa[k.id] = (m.d.props.isola ? k.id === s.sala : s.abertas[k.id]) ? Math.max(0, a - dt * 2.6) : m.d.props.isola ? Math.min(1, a + dt * 2.6) : a; });
    m.d.interacoes.forEach(function (i) { var d = Math.hypot(i.x - e.x, i.y - e.y);
      if (i.tipo === 'cortina') { if (d < 46 && !s.vistas[i.id]) { s.vistas[i.id] = 1; s.balao = { q: i.certa ? 'emocao' : 'duvida', s: 2.2 }; s.ouve('cortina', i.id); } else if (d > 120) s.vistas[i.id] = 0; }
      else if (i.tipo === 'toca') { if (d < 26 && !s.vistas[i.id]) { s.vistas[i.id] = 1; s.diz(i.texto, 4.5); s.ouve('toca', i.id); } else if (d > 90) s.vistas[i.id] = 0; }
      else if (i.tipo === 'nota') { if (d < 40 && !s.vistas[i.id]) { s.vistas[i.id] = 1; s.balao = { q: 'emocao', s: 2.2 }; } else if (d > 120) s.vistas[i.id] = 0; }
      else if (i.tipo === 'passagem' && d < 20) s.passa(i); });
  };
  /* o que entra no save: só a descoberta. Quem guarda é a aba de Expedições, por conta */
  J.registro = function () { return { expedicao: this.X.id, descobertas: Object.keys(this.descobertas).sort() }; };
  return { Jogo: Jogo, Mapa: Mapa, VEL: VEL, PASSO: PASSO };
});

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
