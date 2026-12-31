/* MODULOS=/pasta/node_modules SITE=http://localhost:8140/ node previa/mapa-da-reserva/testes/navegador.mjs   (na raiz) */
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import assert from 'assert/strict';
const M = process.env.MODULOS, S = process.env.SITE, { chromium } = createRequire(M + '/x.js')('playwright-core'), C = (await import(path.join(M, '@sparticuz/chromium/build/index.js'))).default;
const cenas = JSON.parse(fs.readFileSync('rancho.html', 'utf8').match(/id="reserva-dados">(.*?)<\/script>/s)[1]).cenas;   // o mesmo grafo que o rancho no ar usa
const real = new Set(Object.keys(cenas).flatMap(a => Object.values(cenas[a].saidas).map(v => [a, v[0]].sort().join('-'))));
const b = await chromium.launch({ executablePath: await C.executablePath(), args: C.args, headless: true }); let n = 0; const ok = (t, f) => { assert.ok(f, t); n++; };
await Promise.all([[390, 844], [360, 640], [412, 915], [768, 1024], [1030, 610], [1280, 800], [1920, 1080]].map(async ([w, h]) => {
  const m = w < 700, t = w + 'x' + h, p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: m, isMobile: m, serviceWorkers: 'block' })).newPage(), er = [];
  p.on('pageerror', e => er.push(e.message)); p.on('response', r => { if (r.status() >= 400) er.push(r.url()); }); p.on('request', r => { if (!r.url().startsWith(S)) er.push('fora ' + r.url()); });
  await p.goto(S + 'previa/mapa-da-reserva/index.html?limpo'); await p.waitForTimeout(700);
  const q = await p.evaluate(() => ({ larg: document.documentElement.scrollWidth, t: [...document.querySelectorAll('.trilhas .chao')].map(e => e.dataset.t.split('-').sort().join('-')),
    h: [...document.querySelectorAll('.hab')].map(e => { const r = e.getBoundingClientRect(), s = e.querySelector('strong'); return { a: e.dataset.a, x: r.left, y: r.top, w: r.width, h: r.height, l: e.getAttribute('aria-label'), img: e.querySelector('img').naturalWidth, clima: !!e.querySelector('.clima'), n: e.querySelector('.n').textContent, corta: s.scrollWidth > s.clientWidth + 1 }; }) }));
  const H = Object.fromEntries(q.h.map(e => [e.a, e]));
  ok(t + ' 13 habitats', q.h.length === 13 && q.h.every(e => cenas[e.a] && e.img === 144)); ok(t + ' trilhas do grafo', q.t.length === real.size && q.t.every(e => real.has(e)));
  ok(t + ' sem rolagem lateral', q.larg <= w); ok(t + ' toque de 44 px', q.h.every(e => e.w >= 44 && e.h >= 44)); ok(t + ' nomes inteiros', q.h.every(e => !e.corta));
  for (const a in cenas) for (const [l, [d]] of Object.entries(cenas[a].saidas)) ok(`${t} ${d} fica a ${l} de ${a}`, { L: H[d].x < H[a].x && Math.abs(H[d].y - H[a].y) < 2, R: H[d].x > H[a].x && Math.abs(H[d].y - H[a].y) < 2, T: H[d].y < H[a].y && Math.abs(H[d].x - H[a].x) < 2, B: H[d].y > H[a].y && Math.abs(H[d].x - H[a].x) < 2 }[l]);
  for (const x of q.h) for (const y of q.h) if (x.a < y.a) ok(`${t} ${x.a} e ${y.a} separados`, x.x + x.w <= y.x || y.x + y.w <= x.x || x.y + x.h <= y.y || y.y + y.h <= x.y);
  ok(t + ' clima em todos, menos o Celeiro (sem clima no motor)', q.h.every(e => e.clima === (e.a !== 'celeiro'))); ok(t + ' marcas', /você está aqui/.test(H.centro.l) && /companheiro/.test(H.centro.l));
  if (h >= 800) ok(t + ' cabe sem rolar', q.h.every(e => e.x >= 0 && e.y >= 0 && e.x + e.w <= w && e.y + e.h <= h));
  const url = p.url(); for (const a in cenas) { await p.locator(`.hab[data-a=${a}]`)[m ? 'tap' : 'click'](); const r = await p.evaluate(() => ({ s: [...document.querySelectorAll('.hab[aria-pressed=true]')].map(e => e.dataset.a), g: document.querySelectorAll('.gente li').length, on: document.querySelectorAll('.chao.on').length })); ok(`${t} toque em ${a} destaca`, r.s.join() === a && r.g === +H[a].n && r.on === Object.keys(cenas[a].saidas).length); }
  ok(t + ' não navega nem salva', p.url() === url && await p.evaluate(() => history.length <= 2 && !localStorage.length && !sessionStorage.length));
  await p.locator('.hab[data-a=neve]').focus(); await p.keyboard.press('Enter'); ok(t + ' teclado', await p.getAttribute('.hab[data-a=neve]', 'aria-pressed') === 'true');
  assert.deepEqual(er, [], t); await p.close(); }));
await b.close(); console.log(n, 'verificações ok');
