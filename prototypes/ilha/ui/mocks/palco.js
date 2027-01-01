/* Palco da prévia: um cenário simples para a UI ter onde aparecer. NÃO é o mapa da ilha (esse é o D02):
   os quatro cenários são lugares do rancho usados como fundo, e as passagens são atalhos da prévia. */

const ART = '../../../img/', R = ART + 'reserva/';
const NPC = (src) => ({src: R + 'treinador/' + src, w: 24, h: 32});
const O = (src, x, y, w, h, sw, sh, quadros) => ({src: R + 'o/' + src, x, y, w, h, sw, sh, quadros});   // x, y = pé do objeto; sw, sh = base sólida

const CENAS = {
  'vila-mares': {
    nome: 'Vila das Marés', fundo: R + 'cena/centro-b010f403.webp', w: 704, h: 416, chao: [[40, 70], [664, 70], [664, 372], [40, 372]], nasce: [346, 300],
    objetos: [O('house_laranja.png', 190, 196, 182, 123, 150, 44), O('house_azul.png', 528, 196, 172, 123, 150, 44), O('well_hay_1.png', 346, 246, 56, 75, 44, 20), O('barrel_small_empty.png', 286, 200, 16, 20, 16, 8), O('palmeira.png', 90, 330, 48, 64, 12, 8), O('palmeira.png', 612, 344, 48, 64, 12, 8)],
    alvos: [{id: 'npc-pescador', x: 428, y: 268, npc: {...NPC('menino.png'), frente: true}}],
    saidas: [{para: 'costa-piscinas', nome: 'Costa', area: [0, 200, 52, 300], chega: [476, 214]}, {para: 'observatorio-mare', nome: 'Observatório', area: [652, 200, 704, 300], chega: [74, 218]}]
  },
  'costa-piscinas': {
    nome: 'Costa das Piscinas', fundo: R + 'cena/lago-ff3a8f1b.webp', dx: 1036, w: 500, h: 560, nasce: [460, 210],
    chao: [[120, 0], [162, 0], [162, 46], [250, 52], [318, 66], [350, 112], [376, 168], [500, 176], [500, 300], [436, 300], [428, 364], [345, 364], [336, 300], [366, 228], [358, 200], [328, 132], [306, 92], [165, 80], [159, 244], [123, 244], [123, 50]],
    objetos: [O('barrel_small_empty.png', 190, 62, 16, 20, 16, 8), O('palmeira.png', 352, 92, 48, 64, 12, 8)],
    alvos: [{id: 'caixa-praia', x: 396, y: 316, obj: O('caixa_r.png', 0, 0, 32, 32, 28, 12)}, {id: 'componente-litoral', x: 250, y: 76, obj: {src: '../../../previa/expedicoes-mapas/mapas/galerias-dos-fosseis/pecas/monte-areia.png', w: 28, h: 13, sw: 0, sh: 0}}],
    saidas: [{para: 'vila-mares', nome: 'Vila', area: [488, 160, 500, 300], chega: [72, 252]}, {para: 'farol-interior', nome: 'Farol', area: [110, 0, 170, 8], chega: [352, 300]}]
  },
  'farol-interior': {
    nome: 'Farol', fundo: R + 'cena/usina-649f9418.webp', w: 704, h: 416, dentro: [118, 64, 590, 324], chao: [[126, 88], [582, 88], [582, 318], [126, 318]], nasce: [352, 300],
    objetos: [O('crate_large_empty.png', 160, 112, 24, 29, 22, 10), O('crate_medium_closed.png', 188, 110, 16, 21, 16, 8), O('barrel_small_empty.png', 540, 112, 16, 20, 16, 8), O('table_medium_1.png', 490, 122, 42, 39, 40, 14), O('sack_3.png', 562, 118, 16, 14, 14, 8)],
    alvos: [{id: 'mecanismo-farol', x: 352, y: 190, obj: O('maquina.png', 0, 0, 45, 47, 42, 20, 4)}],
    saidas: [{para: 'costa-piscinas', nome: 'Sair', area: [310, 310, 394, 324], chega: [141, 22]}]
  },
  'observatorio-mare': {
    nome: 'Observatório de Maré', fundo: R + 'cena/dojo-86f03d14.webp', w: 704, h: 416, chao: [[0, 110], [670, 110], [670, 380], [0, 380]], nasce: [74, 218],
    objetos: [O('house_base.png', 356, 284, 160, 130, 146, 60), O('bulletinboard_1.png', 210, 190, 44, 42, 40, 10), O('palmeira.png', 560, 330, 48, 64, 12, 8)],
    alvos: [{id: 'npc-pesquisador', x: 262, y: 262, npc: NPC('menina.png')}],
    saidas: [{para: 'vila-mares', nome: 'Vila', area: [0, 180, 30, 260], chega: [632, 252]}]
  }
};
const TREINADOR = {src: R + 'treinador/piedro-land-c3592fd5.png', w: 32, h: 40};
const LUZ = {src: ART + 'expedicoes/mapas/fx-brilho.png', w: 40, h: 40, n: 10}, BALAO = {src: ART + 'expedicoes/mapas/fx-baloes.png', w: 16, h: 16, y: 32, n: 9};
const DIR = {'0,1': 0, '1,1': 1, '1,0': 2, '1,-1': 3, '0,-1': 4, '-1,-1': 5, '-1,0': 6, '-1,1': 7};
const TECLAS = {ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]};
const VEL = 87, ALCANCE = 34;

const cabe = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };

export function createPalco(canvas, {host, livre}) {
  const ctx = canvas.getContext('2d'), imgs = {}, apertadas = new Set(), corta = new AbortController(), s = {signal: corta.signal};
  const img = src => { if (!imgs[src]) { imgs[src] = new Image(); imgs[src].src = src; } return imgs[src]; };
  let cena, onde, x, y, dir = 0, andando = false, rumo = null, alvo = null, z = 2, w = 0, h = 0, antes = 0, raf = 0, barrado = 0, entrou = 0;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  function vai(id, pos) { onde = id; cena = CENAS[id]; [x, y] = pos || cena.nasce; rumo = null; alvo = null; entrou = performance.now(); host.perto(null); [cena.fundo, ...cena.objetos.map(o => o.src)].forEach(img); }
  function mede() {
    const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1; w = r.width; h = r.height;
    z = Math.max(2, Math.round(Math.min(w, h) / 230)); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
  }
  const solidos = () => cena.objetos.concat(cena.alvos.filter(a => !host.some(a.id)).map(a => a.npc ? {x: a.x, y: a.y, sw: 16, sh: 8} : {...a.obj, x: a.x, y: a.y}));
  const pode = (px, py) => cabe(cena.chao, px, py) && !solidos().some(o => o.sw && Math.abs(px - o.x) < o.sw / 2 + 5 && py > o.y - o.sh - 2 && py < o.y + 5);
  function camera() {
    const vw = w / z, vh = h / z, b = cena.dentro || [0, 0, cena.w, cena.h], eixo = (c, v, a, f) => f - a <= v ? (a + f - v) / 2 : Math.min(Math.max(c - v / 2, a), f - v);
    return [eixo(x, vw, b[0], b[2]), eixo(y - 14, vh, b[1], b[3])];
  }

  function anda(dt) {
    let vx = 0, vy = 0;
    for (const k of apertadas) { vx += TECLAS[k][0]; vy += TECLAS[k][1]; }
    vx = Math.sign(vx); vy = Math.sign(vy);
    if (vx || vy) rumo = null;
    else if (rumo) { const a = rumo[0] - x, b = rumo[1] - y, n = Math.hypot(a, b); if (n < 2) rumo = null; else { vx = a / n; vy = b / n; } }
    andando = false; if (!vx && !vy) return;
    const n = Math.hypot(vx, vy), p = Math.min(VEL * dt, rumo ? Math.hypot(rumo[0] - x, rumo[1] - y) : 1e9), nx = x + vx / n * p, ny = y + vy / n * p;
    dir = DIR[[Math.round(vx / n), Math.round(vy / n)].join(',')] ?? dir;
    if (pode(nx, ny)) { x = nx; y = ny; andando = true; }
    else if (Math.abs(vx) > .1 && pode(nx, y)) { x = nx; andando = true; }
    else if (Math.abs(vy) > .1 && pode(x, ny)) { y = ny; andando = true; }
    else rumo = null;
    const s = cena.saidas.find(s => x >= s.area[0] && x <= s.area[2] && y >= s.area[1] && y <= s.area[3]);
    if (s && performance.now() - entrou > 500) {
      if (host.porta(s.para)) vai(s.para, s.chega);
      else { rumo = null; if (performance.now() - barrado > 3000) { barrado = performance.now(); host.avisa('A porta do farol está emperrada.'); } }
    }
  }
  function procura() {
    let m = null, d = ALCANCE;
    for (const a of cena.alvos) { const q = Math.hypot(a.x - x, (a.y - y) * 1.1); if (q < d && !host.some(a.id)) { d = q; m = a; } }
    if ((m && m.id) !== (alvo && alvo.id)) { alvo = m; host.perto(m ? m.id : null); }
  }

  function desenha(t) {
    const d = devicePixelRatio || 1, e = z * d, [cx, cy] = camera(), q = v => Math.round(v * e) / e, parado = calmo.matches;
    const poe = (src, sx, sy, sw, sh, px, py) => { const i = img(src); if (i.complete && i.naturalWidth) ctx.drawImage(i, sx, sy, sw, sh, q(px - cx), q(py - cy), sw, sh); };
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = cena.dentro ? '#0b1a2b' : '#1d3b1c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(e, 0, 0, e, 0, 0); ctx.imageSmoothingEnabled = false;
    const b = cena.dentro || [0, 0, cena.w, cena.h]; poe(cena.fundo, (cena.dx || 0) + b[0], b[1], b[2] - b[0], b[3] - b[1], b[0], b[1]);
    const fila = cena.objetos.map(o => [o.y, () => poe(o.src, 0, 0, o.w, o.h, o.x - o.w / 2, o.y - o.h)]);
    for (const a of cena.alvos) {
      if (host.some(a.id)) continue;
      fila.push([a.y, () => {
        if (a.npc) {
          const perto = alvo === a, dx = x - a.x, dy = y - a.y, l = !perto || a.npc.frente ? 0 : Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 1 : 2 : dy < 0 ? 3 : 0;
          sombra(a.x, a.y); poe(a.npc.src, 24, l * 32, 24, 32, a.x - 12, a.y - 31);
          if (host.chama(a.id) && !(perto && !livre())) poe(BALAO.src, (parado ? 0 : Math.floor(t / 130) % BALAO.n) * 16, BALAO.y, 16, 16, a.x - 6, a.y - 50);
        } else {
          const o = a.obj, f = o.quadros && host.aceso() && !parado ? Math.floor(t / 140) % o.quadros : 0;
          poe(o.src, f * o.w, 0, o.w, o.h, a.x - o.w / 2, a.y - o.h);
          if (host.brilha(a.id)) poe(LUZ.src, (parado ? 4 : Math.floor(t / 110) % 16) * 40, 0, 40, 40, a.x - 20, a.y - o.h / 2 - 20);
        }
      }]);
    }
    fila.push([y, () => { sombra(x, y); const c = andando ? 6 + Math.floor(t / 95) % 6 : 0; poe(TREINADOR.src, c * 32, dir * 40, 32, 40, x - 16, y - 37); }]);
    function sombra(px, py) { ctx.fillStyle = '#0b2b2a3d'; ctx.beginPath(); ctx.ellipse(q(px - cx), q(py - cy), 8, 3, 0, 0, 7); ctx.fill(); }
    fila.sort((a, b) => a[0] - b[0]).forEach(f => f[1]());
    if (cena.dentro) { const g = ctx.createRadialGradient(352 - cx, 150 - cy, 10, 352 - cx, 150 - cy, 260); const on = host.aceso(); g.addColorStop(0, on ? '#ffe9a04d' : '#0b1a2b66'); g.addColorStop(1, on ? '#0b1a2b55' : '#0b1a2bb3'); ctx.fillStyle = g; ctx.fillRect(0, 0, w / z, h / z); }
    /* plaquinha das passagens */
    ctx.font = '800 7px Round,Nunito,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const s of cena.saidas) {
      const l = ctx.measureText(s.nome).width + 12, px = Math.min(Math.max((s.area[0] + s.area[2]) / 2, b[0] + l / 2 + 4), b[2] - l / 2 - 4) - cx, pz = px > -60 && px < w / z + 60 ? Math.min(Math.max(px, l / 2 + 4), w / z - l / 2 - 4) : px, py = Math.min(Math.max((s.area[1] + s.area[3]) / 2 - 24, b[1] + 12), b[3] - 12) - cy;
      ctx.fillStyle = '#0f3d3ab8'; ctx.beginPath(); ctx.roundRect(pz - l / 2, py - 6, l, 12, 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(s.nome, pz, py + .5);
    }
  }
  function quadro(t) {
    raf = requestAnimationFrame(quadro); const dt = Math.min(.05, (t - antes) / 1000 || 0); antes = t;
    if (livre()) { anda(dt); procura(); } else { andando = false; rumo = null; apertadas.clear(); }
    desenha(t);
  }

  canvas.addEventListener('pointerdown', e => {
    if (!livre()) return; const r = canvas.getBoundingClientRect(), [cx, cy] = camera(), px = (e.clientX - r.left) / z + cx, py = (e.clientY - r.top) / z + cy;
    const a = cena.alvos.find(a => !host.some(a.id) && Math.abs(a.x - px) < 20 && py > a.y - 42 && py < a.y + 10);
    rumo = a ? [a.x + (x < a.x ? -20 : 20), a.y + 7] : [px, py];
  }, s);
  addEventListener('keydown', e => { if (TECLAS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey && livre()) { e.preventDefault(); if (!e.repeat) apertadas.add(e.code); } }, s);   // tecla presa durante a conversa não volta a andar sozinha
  addEventListener('keyup', e => apertadas.delete(e.code), s);
  addEventListener('blur', () => apertadas.clear(), s);
  addEventListener('resize', mede, s);
  vai('vila-mares'); mede(); raf = requestAnimationFrame(quadro);
  return {vai, pode, para() { apertadas.clear(); rumo = null; andando = false; }, onde: () => ({mapa: onde, x, y}), poe(px, py) { x = px; y = py; rumo = null; procura(); }, destroy() { cancelAnimationFrame(raf); corta.abort(); }};
}
export {CENAS};
