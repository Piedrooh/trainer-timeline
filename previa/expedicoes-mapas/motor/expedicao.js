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
