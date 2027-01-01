/* Só da prévia: desenha os mapas, os objetos e os Pokémon com as folhas que o rancho já usa, lidas do próprio repositório.
   Nenhuma arte entra nesta pasta. Na cópia particular, window.PR_DADOS traz os mesmos dados já separados. */
import {RECORTES} from './recortes.js';
import {roda} from '../pr-roda.js';
const RAIZ = window.PR_RAIZ ?? '../../../';
const fotos = new Map();
const foto = (src) => { if (!fotos.has(src)) fotos.set(src, new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error(src)); i.src = RAIZ + src; })); return fotos.get(src); };
let D, R;
async function carrega() {
  if (window.PR_DADOS) { D = window.PR_DADOS.reserva; R = window.PR_DADOS.retratos; return; }
  const [h, r] = await Promise.all([fetch(RAIZ + 'rancho.html').then((x) => x.text()), fetch(RAIZ + 'ficha/retratos.json').then((x) => x.json())]);
  D = JSON.parse(h.match(/id="reserva-dados">([\s\S]*?)<\/script>/)[1]); R = r;
}
await carrega();   /* as telas já nascem com os retratos certos */
export const mon = (id) => { const m = D.mons.find((x) => x.id === id); if (!m) throw new Error('mon ' + id); return m; };
const olhar = {baixo: 0, direita: 2, cima: 4, esquerda: 6, bd: 1, be: 7};

async function poeMon(g, [id, x, y, dir = 'baixo', k], S) {
  if (id.startsWith('@')) { const i = await foto('img/reserva/treinador/' + id.slice(1) + '.png'); const [w, h] = [24, 32]; g.fillStyle = '#0b2b2b44'; g.beginPath(); g.ellipse(x * S, y * S, 8 * S, 3.5 * S, 0, 0, 7); g.fill(); g.drawImage(i, 0, 0, w, h, (x - w / 2) * S, (y - h + 1) * S, w * S, h * S); return; }
  const m = mon(id), [fw, fh, , , base, oy] = m.w, l = olhar[dir], i = await foto(m.at[0]), e = k ?? m.k ?? 1;
  g.fillStyle = '#0b2b2b40'; g.beginPath(); g.ellipse(x * S, y * S, fw * .3 * e * S, fw * .12 * e * S, 0, 0, 7); g.fill();
  const pe = fh - (base[l] ?? base[0]);
  g.drawImage(i, 0, oy + l * fh, fw, fh, (x - fw / 2 * e) * S, (y - pe * e) * S, fw * e * S, fh * e * S);
}
async function pecas(c) { return Promise.all(c.fl.map((f) => foto('img/reserva/cena/' + f[0]))); }
/* data-cena="campo" data-x data-y = centro em pixels do mapa; data-z = quantos pixels de tela por pixel do mapa */
async function cena(cv) {
  const d = cv.dataset, c = D.cenas[d.cena], r = cv.parentElement.getBoundingClientRect(), q = Math.max(1, +(document.documentElement.dataset.z || 1)), esc = cv.parentElement.offsetWidth ? r.width / cv.parentElement.offsetWidth : 1;
  const W = Math.round(r.width / esc), H = Math.round(r.height / esc); let z = +d.z || 2; z = Math.max(z, W / c.w, H / c.h);
  /* deitado, a folha cobre um lado: a câmera guarda quem importa no outro */
  const [mx, my] = d.deitado && H < 480 ? d.deitado.split(',').map(Number) : [+d.x, +d.y];
  const S = Math.max(2, Math.ceil(z * q)), vw = W / z, vh = H / z, x0 = Math.min(Math.max(0, mx - vw / 2), c.w - vw), y0 = Math.min(Math.max(0, my - vh / 2), c.h - vh);
  cv.width = Math.round(vw * S); cv.height = Math.round(vh * S); cv.style.cssText += `;width:${W}px;height:${H}px`;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(-Math.round(x0 * S), -Math.round(y0 * S));
  g.drawImage(await foto('img/reserva/cena/' + c.chao), 0, 0, c.w * S, c.h * S);
  for (const n of cv.parentElement.querySelectorAll('[data-mx]')) { n.style.left = (n.dataset.mx - x0) * z + 'px'; n.style.top = (n.dataset.my - y0) * z + 'px'; }
  for (const n of cv.parentElement.querySelectorAll('.pr-roda')) { const meio = 21 * z, x = (n.dataset.mx - x0) * z, y = (n.dataset.my - y0) * z - meio, pecas = [...n.children], mede = (b) => ({l: b.offsetWidth, a: b.offsetHeight});
    n.style.left = x + 'px'; n.style.top = y + 'px'; const r = roda(pecas.slice(1).map(mede), mede(pecas[0]), {e: x - 8, c: y - 8, d: W - x - 8, b: H - y - 8}, meio);
    [r.nome, ...r.itens].forEach((q, i) => { pecas[i].style.setProperty('--x', q.x.toFixed(1) + 'px'); pecas[i].style.setProperty('--y', q.y.toFixed(1) + 'px'); }); }
  /* menu do Pokémon: um anel dourado no chão diz com quem é */
  if (d.marca) { const [ax, ay] = d.marca.split(',').map(Number); g.lineWidth = 1.6 * S; g.strokeStyle = '#7a4b00aa'; g.beginPath(); g.ellipse(ax * S, (ay + .8) * S, 17 * S, 7 * S, 0, 0, 7); g.stroke(); g.strokeStyle = '#ffb510'; g.beginPath(); g.ellipse(ax * S, ay * S, 17 * S, 7 * S, 0, 0, 7); g.stroke(); }
  const fl = await pecas(c), fila = c.objs.map((o) => ({z: o[3], o})).concat(JSON.parse(d.gente || '[]').map((m) => ({z: m[2], m}))).sort((a, b) => a.z - b.z);
  for (const {o, m} of fila) {
    if (m) { await poeMon(g, m, S); continue; }
    const t = D.tam[o[0]], p = c.sp[o[0]]; if (t && p) g.drawImage(fl[p[0]], p[1], p[2], t[0], t[1], o[1] * S, o[2] * S, t[0] * S, t[1] * S);
  }
  /* decorar: a grade, o lugar livre e a peça que ainda não foi posta */
  if (d.grade) { const [gx, gy, gw, gh, nome, cor] = JSON.parse(d.grade);
    g.strokeStyle = '#ffffff59'; g.lineWidth = 1; for (let x = Math.ceil(x0 / 16) * 16; x < x0 + vw; x += 16) { g.beginPath(); g.moveTo(x * S + .5, y0 * S); g.lineTo(x * S + .5, (y0 + vh) * S); g.stroke(); } for (let y = Math.ceil(y0 / 16) * 16; y < y0 + vh; y += 16) { g.beginPath(); g.moveTo(x0 * S, y * S + .5); g.lineTo((x0 + vw) * S, y * S + .5); g.stroke(); }
    g.fillStyle = cor + '66'; g.fillRect(gx * S, gy * S, gw * S, gh * S); g.strokeStyle = '#fff'; g.lineWidth = 2 * S / z; g.strokeRect(gx * S, gy * S, gw * S, gh * S);
    const a = acha(nome), t = D.tam[nome]; g.globalAlpha = .88; g.drawImage((await pecas(a.c))[a.p[0]], a.p[1], a.p[2], t[0], t[1], (gx + gw / 2 - t[0] / 2) * S, (gy + gh - t[1]) * S, t[0] * S, t[1] * S); g.globalAlpha = 1; }
}
function acha(nome) { for (const c of Object.values(D.cenas)) if (c.sp[nome]) return {c, p: c.sp[nome]}; throw new Error('obj ' + nome); }
async function objeto(cv) {
  const n = cv.dataset.obj, k = +cv.dataset.k || 3, a = acha(n), t = D.tam[n], fl = await pecas(a.c);
  cv.width = t[0]; cv.height = t[1]; cv.style.width = t[0] * k + 'px'; cv.style.height = t[1] * k + 'px';
  cv.getContext('2d').drawImage(fl[a.p[0]], a.p[1], a.p[2], t[0], t[1], 0, 0, t[0], t[1]);
}
async function bicho(cv) {
  const k = +cv.dataset.k || 2, [x, y, w, h] = RECORTES[cv.dataset.mon], i = await foto(mon(cv.dataset.mon).at[0]);
  cv.width = w; cv.height = h; cv.style.width = w * k + 'px'; cv.style.height = h * k + 'px'; cv.getContext('2d').drawImage(i, x, y, w, h, 0, 0, w, h);
}
export const retrato = (id, n = 0) => `background-image:url(${RAIZ}img/ficha/${R[id][0]});background-position:${n % 4 * 100 / 3}% ${Math.floor(n / 4) * 100 / 3}%`;
/* o Trainer Card de verdade, sem redesenhar: a página dele num quadro, enquadrada no card */
function card(f) {
  return new Promise((ok) => { const w = f.ownerDocument.defaultView, cx = f.parentElement; f.onload = () => w.setTimeout(() => { try {
    const doc = f.contentDocument, el = [...doc.querySelectorAll('#card *')].find((n) => n.children.length > 1 && n.querySelector(':scope > img') && n.getBoundingClientRect().height > 300); doc.documentElement.style.overflow = 'hidden';
    const r = el.getBoundingClientRect(), y = r.top + doc.defaultView.scrollY; f.contentWindow.scrollTo(0, 0); f.style.height = y + r.height + 40 + 'px';
    const r2 = el.getBoundingClientRect(), k = cx.clientWidth / r2.width; f.style.transform = `scale(${k}) translate(${-r2.left}px,${-r2.top - doc.defaultView.scrollY}px)`; cx.style.height = r2.height * k + 'px';
  } catch (e) { console.error('card', e); } ok(); }, 1500); f.src = RAIZ + 'regiao/' + f.dataset.card + '.html'; });
}
export async function pinta(raiz) {
  const r = await Promise.allSettled([...[...raiz.querySelectorAll('canvas[data-cena]')].map(cena), ...[...raiz.querySelectorAll('canvas[data-obj]')].map(objeto), ...[...raiz.querySelectorAll('canvas[data-mon]')].map(bicho), ...[...raiz.querySelectorAll('iframe[data-card]')].map(card)]);
  const erros = r.filter((x) => x.status === 'rejected').map((x) => String(x.reason)); if (erros.length) console.error(erros.join(' | ')); return erros;
}
export {RAIZ};
