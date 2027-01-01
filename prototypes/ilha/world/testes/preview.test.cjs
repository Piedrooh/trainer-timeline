/* Abre o preview de verdade (index.html, mundo.js, tela.js) num DOM simulado e com canvas real, joga e confere. Sem navegador.
   Precisa de jsdom e @napi-rs/canvas, instalados fora do repositório:
   npm i --prefix /tmp/qa jsdom @napi-rs/canvas && NODE_PATH=/tmp/qa/node_modules node prototypes/ilha/world/testes/preview.test.cjs
   Com FOTOS=pasta grava as telas; com FILME=pasta grava os quadros do GIF. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'), { JSDOM } = require('jsdom'), K = require('@napi-rs/canvas');
const AQUI = path.join(__dirname, '../preview'), REPO = path.join(__dirname, '../../../..');
async function abre(w, h, dpr) {
  const erros = [], D = new JSDOM(fs.readFileSync(AQUI + '/index.html', 'utf8').replace(/<script src.*<\/script>/g, '').replace(/<link.*>/, ''), { url: 'http://local/prototypes/ilha/world/preview/', runScripts: 'outside-only', pretendToBeVisual: false }), J = D.window; let fila = [], t = 0, pedidos = new Set();
  J.innerWidth = w; J.innerHeight = h; J.devicePixelRatio = dpr; J.performance.now = () => t; J.requestAnimationFrame = f => { fila.push(f); return 1; }; J.HTMLElement.prototype.focus = function () { };
  const real = new WeakMap(), de = o => real.get(o) || o; const P = J.HTMLCanvasElement.prototype;
  const folha = e => { let c = real.get(e); const W = e.width, H = e.height; if (!c) { c = K.createCanvas(W, H); real.set(e, c); } else if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } return c; };
  P.getContext = function () { const e = this, c = folha(e).getContext('2d'); return new Proxy(c, { get(a, k) { folha(e); const v = a[k]; return k === 'drawImage' ? (o, ...r) => a.drawImage(o instanceof J.HTMLCanvasElement ? folha(o) : de(o), ...r) : typeof v === 'function' ? v.bind(a) : v; }, set(a, k, v) { a[k] = v; return true; } }); };
  P.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
  const arq = u => path.join(REPO, new URL(u, J.location.href).pathname);
  J.Image = class { set src(u) { const f = arq(u); pedidos.add(path.relative(REPO, f)); K.loadImage(fs.readFileSync(f)).then(i => { real.set(this, i); this.width = i.width; this.height = i.height; this.onload(); }, e => this.onerror(e)); } };
  J.fetch = u => Promise.resolve({ ok: true, json: () => Promise.resolve(J.JSON.parse(fs.readFileSync(arq(u), 'utf8'))) });
  J.addEventListener('error', e => erros.push(e.message)); for (const s of ['mundo.js', 'tela.js']) J.eval(fs.readFileSync(AQUI + '/' + s, 'utf8'));
  for (let i = 0; i < 200 && !J.ILHA; i++) await new Promise(r => setTimeout(r, 10)); assert(J.ILHA, 'o preview não abriu: ' + J.document.getElementById('aviso').textContent);
  const $ = i => J.document.getElementById(i), tela = $('cena'); const X = { J, $, S: J.ILHA, erros, pedidos, quadro(ms = 1000 / 60) { t += ms; const f = fila; fila = []; f.forEach(q => q(t)); }, roda(s, cada) { for (let i = 0; i < s * 60; i++) { X.quadro(); if (cada && cada(i) === false) return; } }, png: () => folha(tela).toBuffer('image/png'), jpg: () => folha(tela).toBuffer('image/jpeg', 92),
    marca(id, v) { const e = $(id); e.checked = v; e.dispatchEvent(new J.Event('change')); }, toca(x, y) { const e = new J.Event('pointerdown'); e.clientX = x; e.clientY = y; tela.dispatchEvent(e); }, tecla(q, k) { const e = new J.KeyboardEvent(q, { key: k, bubbles: true }); tela.dispatchEvent(e); } };
  X.quadro(); return X;
}
module.exports = { abre };
if (require.main === module) (async () => {
  const F = process.env.FOTOS; if (F) fs.mkdirSync(F, { recursive: true }); const foto = (X, n) => F && fs.writeFileSync(`${F}/${n}.png`, X.png());
  const por = {}; JSON.parse(fs.readFileSync(AQUI + '/../world.json')).maps.forEach(m => por[m.id] = m);
  for (const [nome, w, h, d] of [['computador', 1280, 720, 1], ['celular', 390, 780, 3]]) {
    const X = await abre(w, h, d), { S } = X; assert.equal(S.id, 'cais-enseada'); foto(X, nome + '-cais');
    X.tecla('keydown', 'ArrowUp'); const y0 = S.eu.y; X.roda(1); X.tecla('keyup', 'ArrowUp'); assert(S.eu.y < y0 - 60, 'a seta não andou'); const y1 = S.eu.y; X.roda(.3); assert.equal(S.eu.y, y1, 'continuou andando sem tecla');
    X.toca(w / 2, h / 2 - 60); assert(S.rota && S.rota.length > 2, 'o toque não traçou caminho'); X.roda(3); assert(!S.rota && S.eu.y < y1 - 10, 'o toque não levou');
    S.toque(540, 20); X.roda(20, () => S.id === 'cais-enseada'); assert.equal(S.id, 'vila-mares', 'a porta não levou à vila'); foto(X, nome + '-vila');
    for (const m of ['mata-nascente', 'observatorio-mare', 'ruinas-guardiao', 'costa-piscinas']) { X.$('mapa').value = m; X.$('mapa').onchange(); X.quadro(); assert.equal(S.id, m); foto(X, nome + '-' + m); }
    const f = por['costa-piscinas'].doors.find(q => q.toMapId === 'farol-interior'); S.eu.x = f.toEntry.x; S.vai('costa-piscinas', por['farol-interior'].doors[0].toEntry); S.toque(f.x, f.y + 6); X.roda(3); assert.equal(S.id, 'costa-piscinas', 'o farol abriu sem as peças'); assert.match(X.$('aviso').textContent, /fechado/); foto(X, nome + '-farol-fechado');
    X.marca('p-pecas', true); X.roda(1); assert.equal(S.id, 'farol-interior', 'o farol não abriu com as peças'); foto(X, nome + '-farol-dentro'); S.toque(288, 470); X.roda(6, () => S.id === 'farol-interior'); assert.equal(S.id, 'costa-piscinas', 'não saiu do farol');
    const c = por['mata-nascente'].shortcuts[0]; S.vai('mata-nascente', c.from); X.quadro(); assert.match(X.$('usa').textContent, /opcional/); X.$('usa').click(); assert(!S.abertos[c.id], 'cortou sem saber Cut'); X.marca('g-cut', true); X.quadro(); X.$('usa').click(); assert(S.abertos[c.id]); S.toque(c.to.x, c.to.y); X.roda(3); assert(S.eu.y < c.clears.y, 'não passou pela moita cortada'); foto(X, nome + '-cut');
    const v = por['costa-piscinas'].shortcuts[0]; S.vai('costa-piscinas', v.from); X.marca('g-dive', true); X.quadro(); X.$('usa').click(); X.quadro(); assert(Math.hypot(S.eu.x - v.to.x, S.eu.y - v.to.y) < 1); foto(X, nome + '-ilhota'); for (const q of ['v-colisao', 'v-nivel', 'v-ids', 'v-tudo']) X.marca(q, true); X.quadro(); foto(X, nome + '-revisao');
    assert.deepEqual(X.erros, []); console.log(`ok   ${nome} ${w}x${h}: teclas, toque, portas, trava do farol, Cut, Dive e camadas de revisão`);
    if (nome === 'computador') { const fora = [...X.pedidos].filter(p => !/^(img\/reserva\/o\/|previa\/expedicoes-mapas\/|prototypes\/ilha\/world\/tiled\/)/.test(p)); assert.deepEqual(fora, []); console.log(`ok   ${X.pedidos.size} imagens, todas do repositório`); }
  }
})().catch(e => { console.error('FALHA', e.message, e.stack.split('\n')[1]); process.exit(1); });
