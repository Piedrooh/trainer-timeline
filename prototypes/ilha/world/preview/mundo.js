/* Andar pela Ilha das Marés usando só o world.json: colisão, portas, atalhos e caminho do toque. Não usa DOM, rede nem armazenamento.
   É o necessário para provar que o mapa funciona. Não é engine de quests: "passos" é uma lista que quem chama controla. */
(function (raiz, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else raiz.Mundo = f(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var R = 6, VEL = 78, RAIO_PORTA = 28, RAIO_USO = 34, PASSO = 1 / 60;
  function dirDe(dx, dy) { return (Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8; }

  function Mapa(d) { this.d = d; var c = d.collision; this.g = c.cellSize; this.cols = c.cols; this.rows = c.rows; this.c = new Uint8Array(c.cols * c.rows); for (var y = 0; y < c.rows; y++) for (var x = 0; x < c.cols; x++) this.c[y * c.cols + x] = +c.grid[y][x]; this.rota = null; }
  Mapa.prototype.cel = function (x, y) { var i = Math.floor(x / this.g), j = Math.floor(y / this.g); return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? 1 : this.c[j * this.cols + i]; };
  Mapa.prototype.fechado = function (x, y) { var v = this.cel(x, y); return v === 1 || v === 2; };
  /* o mesmo corpo do motor das expedições: 6 px para cada lado e um pouco acima do pé */
  Mapa.prototype.pode = function (x, y) { return !this.fechado(x, y) && !this.fechado(x - R, y) && !this.fechado(x + R, y) && !this.fechado(x, y - 4) && !this.fechado(x - 4, y - 3) && !this.fechado(x + 4, y - 3); };
  Mapa.prototype.raso = function (x, y) { return this.cel(x, y) === 3; };
  Mapa.prototype.nivel = function (x, y) { var t = this.d.terrain, l = t.levels[Math.floor(y / t.tileSize)]; return l ? +l[Math.floor(x / t.tileSize)] : 0; };
  Mapa.prototype.abre = function (q) { for (var y = q.y; y < q.y + q.height; y += this.g) for (var x = q.x; x < q.x + q.width; x += this.g) this.c[Math.floor(y / this.g) * this.cols + Math.floor(x / this.g)] = 0; };
  Mapa.prototype.no = function (i, j) { return i >= 0 && j >= 0 && i < this.cols && j < this.rows && this.pode(i * this.g + 4, j * this.g + 4); };
  Mapa.prototype.passa = function (i, j, di, dj) { for (var u = 0; u <= 8; u += 2) if (!this.pode(i * this.g + 4 + di * u, j * this.g + 4 + dj * u)) return false; return true; };
  /* A* na própria grade de 8 px, 8 direções, sem cortar quina. Devolve null se não há caminho */
  Mapa.prototype.caminho = function (ax, ay, bx, by, perto) {
    var W = this.cols, H = this.rows, g = this.g, s = this, A = this.encaixa(ax, ay), B = [Math.floor(bx / g), Math.floor(by / g)], al = (perto || 0) / g; if (!A) return null;
    var G = new Float64Array(W * H).fill(Infinity), de = new Int32Array(W * H).fill(-1), fim = new Uint8Array(W * H), F = [], h = function (i, j) { var a = Math.abs(i - B[0]), b = Math.abs(j - B[1]); return Math.max(0, Math.max(a, b) + .414 * Math.min(a, b) - al); };
    var sobe = function (k, v) { F.push([v, k]); var i = F.length - 1; while (i) { var p = i - 1 >> 1; if (F[p][0] <= F[i][0]) break; var t = F[p]; F[p] = F[i]; F[i] = t; i = p; } };
    var tira = function () { var r = F[0], u = F.pop(); if (F.length) { F[0] = u; for (var i = 0; ;) { var a = 2 * i + 1, b = a + 1, m = i; if (a < F.length && F[a][0] < F[m][0]) m = a; if (b < F.length && F[b][0] < F[m][0]) m = b; if (m === i) break; var t = F[m]; F[m] = F[i]; F[i] = t; i = m; } } return r[1]; };
    var n0 = A[1] * W + A[0], achou = -1; G[n0] = 0; sobe(n0, h(A[0], A[1])); this.visitados = 0;
    while (F.length) {
      var n = tira(); if (fim[n]) continue; fim[n] = 1; this.visitados++; var i = n % W, j = (n - i) / W; if (Math.hypot(i - B[0], j - B[1]) <= Math.max(al, .1)) { achou = n; break; }
      for (var dj = -1; dj < 2; dj++) for (var di = -1; di < 2; di++) { if (!di && !dj || !s.no(i + di, j + dj) || di && dj && (!s.no(i + di, j) || !s.no(i, j + dj)) || !s.passa(i, j, di, dj)) continue; var m = (j + dj) * W + i + di, v = G[n] + (di && dj ? 1.414 : 1); if (v < G[m]) { G[m] = v; de[m] = n; sobe(m, v + h(i + di, j + dj)); } }
    }
    if (achou < 0) return null; var r = []; for (var q = achou; q !== n0; q = de[q]) r.push([q % W * g + 4, Math.floor(q / W) * g + 4]); r.push([A[0] * g + 4, A[1] * g + 4]); r.reverse(); r.custo = G[achou] * g; return r;
  };
  /* a célula livre mais perto de um ponto */
  Mapa.prototype.encaixa = function (x, y) { var i = Math.floor(x / this.g), j = Math.floor(y / this.g), b = null, bd = 1e9; if (this.no(i, j)) return [i, j]; for (var a = -4; a < 5; a++) for (var c = -4; c < 5; c++) if (this.no(i + a, j + c)) { var d = Math.hypot((i + a) * this.g + 4 - x, (j + c) * this.g + 4 - y); if (d < bd) { bd = d; b = [i + a, j + c]; } } return b; };

  /* op.passos: ids de passos completos (o host manda). op.golpes: o que o companheiro sabe, ex. { cut: true } */
  function Ilha(world, op) { op = op || {}; this.w = world; this.M = {}; world.maps.forEach(function (m) { this.M[m.id] = new Mapa(m); }, this); this.passos = {}; (op.passos || []).forEach(function (p) { this.passos[p] = 1; }, this); this.golpes = op.golpes || {}; this.ouve = op.evento || function () { }; this.eu = { x: 0, y: 0, d: 0, f: 0, anda: false }; this.abertos = {}; var c = op.mapa || world.maps[0].id; this.vai(c, this.M[c].d.entry); }
  var I = Ilha.prototype;
  I.vai = function (id, p) { this.id = id; this.m = this.M[id]; this.eu.x = p.x; this.eu.y = p.y; this.rota = null; this.solta = null; this.m.d.doors.forEach(function (d) { if (Math.hypot(d.x - p.x, d.y - p.y) <= RAIO_PORTA) this.solta = d.id; }, this); this.ouve('mapa', id); };
  I.trancada = function (d) { var s = this; return !!d.requires && !d.requires.every(function (r) { return s.passos[r]; }); };
  I.porta = function () { var e = this.eu, r = null; this.m.d.doors.forEach(function (d) { if (Math.hypot(d.x - e.x, d.y - e.y) <= RAIO_PORTA) r = d; }); return r; };
  I.toque = function (x, y) { var r = this.m.caminho(this.eu.x, this.eu.y, x, y) || this.m.caminho(this.eu.x, this.eu.y, x, y, 40); this.rota = r; return !!r; };
  /* o que está ao alcance: primeiro os atalhos, depois as entidades */
  I.perto = function () {
    var e = this.eu, s = this, r = null, b = RAIO_USO; this.m.d.entities.forEach(function (n) { var d = Math.hypot(n.x - e.x, n.y - e.y); if (d < b) { b = d; r = { tipo: 'entidade', id: n.id, kind: n.kind, x: n.x, y: n.y }; } });
    this.m.d.shortcuts.forEach(function (a) { if (a.kind === 'clear' && s.abertos[a.id]) return; [a.from, a.to].forEach(function (p, k) { if (Math.hypot(p.x - e.x, p.y - e.y) < RAIO_USO && (!r || r.tipo !== 'atalho')) r = { tipo: 'atalho', id: a.id, ability: a.ability, pode: !!s.golpes[a.ability], volta: !!k, x: p.x, y: p.y, a: a }; }); }); return r;
  };
  I.usa = function () { var p = this.perto(); if (!p) return null; if (p.tipo === 'atalho') { if (!p.pode) return p; if (p.a.kind === 'clear') { this.m.abre(p.a.clears); this.abertos[p.id] = 1; } else { var q = p.volta ? p.a.from : p.a.to; this.eu.x = q.x; this.eu.y = q.y; this.rota = null; } } this.ouve(p.tipo, p.id); return p; };
  I.avanca = function (dt, ent) { this.resto = (this.resto || 0) + Math.min(dt, .1); while (this.resto >= PASSO - 1e-9) { this.resto -= PASSO; this.passo(ent || { dx: 0, dy: 0 }); } };
  I.passo = function (ent) {
    var e = this.eu, m = this.m, dx = ent.dx, dy = ent.dy, v = VEL * PASSO; if (dx || dy) this.rota = null;
    else if (this.rota) { while (this.rota.length && Math.hypot(this.rota[0][0] - e.x, this.rota[0][1] - e.y) < .02) this.rota.shift(); if (!this.rota.length) this.rota = null; else { dx = this.rota[0][0] - e.x; dy = this.rota[0][1] - e.y; } }
    var l = Math.hypot(dx, dy); e.anda = l > .01; if (e.anda) { v = Math.min(v, this.rota ? l : v); dx = dx / l * v; dy = dy / l * v; e.d = dirDe(dx, dy); e.f += PASSO * 7; if (this.rota) { if (m.pode(e.x + dx, e.y + dy)) { e.x += dx; e.y += dy; } else { e.x = this.rota[0][0]; e.y = this.rota[0][1]; } } /* a rota vai de centro a centro de célula, já conferida; só o primeiro passo pode precisar do encaixe */
      else { if (m.pode(e.x + dx, e.y)) e.x += dx; if (m.pode(e.x, e.y + dy)) e.y += dy; } } else e.f = 0;
    var d = this.porta(); if (!d) this.solta = null; else if (d.id !== this.solta) { this.solta = d.id; if (this.trancada(d)) this.ouve('trancada', d.id); else { var de = d; this.vai(de.toMapId, de.toEntry); this.ouve('porta', de.id); } }
  };
  return { Mapa: Mapa, Ilha: Ilha, R: R, VEL: VEL, RAIO_PORTA: RAIO_PORTA, RAIO_USO: RAIO_USO, PASSO: PASSO };
});
