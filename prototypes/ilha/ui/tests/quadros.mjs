/* Refaz as telas de preview/: joga a prévia no jsdom e desenha cada momento como SVG, com o CSS de verdade.
     NODE_PATH=<pasta>/node_modules node prototypes/ilha/ui/tests/quadros.mjs */
import {createRequire} from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const {JSDOM} = createRequire(import.meta.url)('jsdom');
const U = fileURLToPath(new URL('../', import.meta.url));
const {mountQuestUI} = await import(U + 'quest-ui.js'), {createMockHost} = await import(U + 'mocks/host.js'), {createPalco} = await import(U + 'mocks/palco.js');
const mime = {'.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2'}, cache = {};
const uri = f => cache[f] ||= 'data:' + mime[path.extname(f)] + ';base64,' + fs.readFileSync(path.resolve(U, f)).toString('base64');
const fontes = [500, 700, 800].map(w => `@font-face{font-family:Round;font-weight:${w};src:url(${uri(`../../../fonts/m-plus-rounded-1c-latin-${w}-normal.woff2`)})}`).join('');
const css0 = fs.readFileSync(U + 'quest-ui.css', 'utf8');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function foto(w, h, toque, roteiro) {
  const dom = new JSDOM('<!doctype html><main id="jogo"><canvas></canvas></main>', {pretendToBeVisual: true}), win = dom.window, d = win.document; let t = 1000, raf;
  const fila = []; win.setTimeout = f => fila.push(f); win.clearTimeout = () => {}; win.matchMedia = () => ({matches: true});
  const jogo = d.getElementById('jogo'), cv = d.querySelector('canvas'); let ops = [], e = 1, cor, fonte, rr, el;
  cv.getBoundingClientRect = () => ({left: 0, top: 0, width: w, height: h});
  cv.getContext = () => ({setTransform(a) { e = a; }, set fillStyle(v) { cor = v; }, set font(v) {}, set textAlign(v) {}, set textBaseline(v) {}, set imageSmoothingEnabled(v) {},
    measureText: s => ({width: s.length * 3.9}), beginPath() { rr = el = null; }, roundRect(...a) { rr = a; }, ellipse(...a) { el = a; },
    createRadialGradient: (x, y, r0, x1, y1, r) => ({g: [x, y, r], s: [], addColorStop(o, c) { this.s.push([o, c]); }}),
    fillRect(x, y, a, b) { ops.push(cor.g ? `<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${cor.g[0] * e}" cy="${cor.g[1] * e}" r="${cor.g[2] * e}">${cor.s.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join('')}</radialGradient><rect width="${w}" height="${h}" fill="url(#g)"/>` : `<rect width="${w}" height="${h}" fill="${cor}"/>`); },
    fill() { if (el) ops.push(`<ellipse cx="${el[0] * e}" cy="${el[1] * e}" rx="${el[2] * e}" ry="${el[3] * e}" fill="${cor}"/>`); if (rr) ops.push(`<rect x="${rr[0] * e}" y="${rr[1] * e}" width="${rr[2] * e}" height="${rr[3] * e}" rx="${rr[4] * e}" fill="${cor}"/>`); },
    fillText(s, x, y) { ops.push(`<text x="${x * e}" y="${y * e}" font-family="Round" font-weight="800" font-size="${7 * e}" fill="#fff" text-anchor="middle" dominant-baseline="central">${esc(s)}</text>`); },
    drawImage(i, sx, sy, sw, sh, x, y) { ops.push(`<svg x="${x * e}" y="${y * e}" width="${sw * e}" height="${sh * e}" viewBox="${sx} ${sy} ${sw} ${sh}" preserveAspectRatio="none"><image href="${uri(i.src)}" style="image-rendering:pixelated"/></svg>`); }});
  Object.assign(globalThis, {AbortController: win.AbortController, Image: class { constructor() { this.complete = true; this.naturalWidth = 1; } }, devicePixelRatio: 1, requestAnimationFrame: f => { raf = f; return 1; }, cancelAnimationFrame() {}, matchMedia: () => ({matches: true}), addEventListener() {}});
  let ui; const host = createMockHost({onView: v => ui.render(v)}); ui = mountQuestUI(jogo, {onIntent: i => host.intent(i)});
  const palco = createPalco(cv, {host, livre: () => /livre|diario/.test(jogo.dataset.ilhaUi)}); ui.render(host.view());
  const q = () => { t += 600; raf(t); fila.splice(0); }, $ = s => d.querySelector(s);
  const api = {ui, host, palco, $, d, q, vai(m, x, y) { palco.vai(m); palco.poe(x, y); q(); }, age() { $('.iq-acao').click(); ui_solta(); }, fim() { for (let i = 0; i < 9 && jogo.dataset.ilhaUi === 'fala' && $('.iq-opcoes').hidden; i++) $('.iq-segue').click(); }, diz(r) { api.linhas(); [...d.querySelectorAll('.iq-opcao')].find(b => b.textContent === r).click(); ui_solta(); }, linhas() { for (let i = 0; i < 9 && $('.iq-opcoes').hidden; i++) $('.iq-segue').click(); }};
  const ui_solta = () => { const f = fila.splice(0); f.forEach(x => { try { String(x).includes('travada') && x(); } catch (_) {} }); };
  roteiro(api); ops = []; raf(t + 1400);
  for (const i of d.querySelectorAll('.iq img')) i.setAttribute('src', uri(i.getAttribute('src')));
  const foc = d.activeElement; if (foc && foc.classList.contains('iq-opcao')) foc.classList.add('FOCO');
  let css = css0.replace(/\.iq-opcao:focus:before/g, '.iq-opcao.FOCO:before').replace(/\.iq-opcao:focus\{/g, '.iq-opcao.FOCO{').replace(/env\([^)]*\)/g, '0px');
  css = css.replace('@media (hover:hover) and (pointer:fine)', toque ? '@media not all' : '@media all') + '.iq *,.iq *:before,.iq *:after{animation:none!important;transition:none!important}';
  const corpo = new win.XMLSerializer().serializeToString(d.querySelector('.iq'));
  ui.destroy(); palco.destroy();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${esc(fontes)}</style>${ops.join('')}<foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${w}px;height:${h}px"><style>${esc(css)}</style>${corpo}</div></foreignObject></svg>`;
}
const aceita = a => { a.vai('vila-mares', 404, 276); a.age(); a.diz('Eu ajudo'); a.diz('O que você viu?'); a.fim(); };
const pecas = a => { aceita(a); a.vai('costa-piscinas', 388, 326); a.age(); a.fim(); a.vai('costa-piscinas', 244, 84); a.age(); a.fim(); };
const conserta = a => { pecas(a); a.vai('farol-interior', 352, 202); a.age(); a.fim(); };
const CENAS = {
  perto: a => a.vai('vila-mares', 404, 276),
  oferta: a => { a.vai('vila-mares', 404, 276); a.age(); a.linhas(); },
  caderno: a => { aceita(a); a.vai('costa-piscinas', 388, 326); a.$('.iq-chip').click(); },
  farol: a => { pecas(a); a.vai('farol-interior', 352, 202); a.age(); a.$('.iq-segue').click(); },
  relato: a => { conserta(a); a.vai('observatorio-mare', 240, 268); a.age(); a.linhas(); },
  ganho: a => { conserta(a); a.vai('observatorio-mare', 240, 268); a.age(); a.diz('Receber'); },
  porta: a => { aceita(a); a.vai('costa-piscinas', 170, 60); a.host.avisa('A porta do farol está emperrada.'); }
};
function folha(nome, limite, planos) {
  let x = 0, y = 0, linha = 0, larg = 0; const partes = [];
  for (const [c, w, h, toque] of planos) {
    const s = foto(w, h, toque, CENAS[c]); if (x + w > limite) { x = 0; y += linha + 12; linha = 0; }
    partes.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}"/>`); x += w + 12; linha = Math.max(linha, h); larg = Math.max(larg, x);
  }
  fs.writeFileSync(U + 'preview/' + nome, `<svg xmlns="http://www.w3.org/2000/svg" width="${larg - 12}" height="${y + linha}" viewBox="0 0 ${larg - 12} ${y + linha}"><rect width="100%" height="100%" fill="#dfe9e4"/>${partes.join('')}</svg>`);
}
const cel = (c, w = 390, h = 844) => [c, w, h, true], pc = c => [c, 1280, 800, false];
folha('celular.svg', 1200, [cel('perto'), cel('oferta'), cel('caderno'), cel('relato', 360, 640), cel('ganho'), cel('porta')]);
folha('deitado.svg', 900, [cel('oferta', 844, 390), cel('caderno', 844, 390), cel('ganho', 844, 390)]);
folha('computador.svg', 1300, [pc('oferta'), pc('caderno'), pc('farol')]);
process.exit(0);
