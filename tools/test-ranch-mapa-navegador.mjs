/* Mapa da reserva dentro do rancho, num Chromium de verdade.
   MODULOS=/pasta/node_modules SITE=http://localhost:8140/ [TELA=celular|computador] node tools/test-ranch-mapa-navegador.mjs   (playwright-core e @sparticuz/chromium fora do repositório) */
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import assert from 'assert/strict';
const M = process.env.MODULOS, S = process.env.SITE, { chromium } = createRequire(M + '/x.js')('playwright-core'), C = (await import(path.join(M, '@sparticuz/chromium/build/index.js'))).default;
const cenas = JSON.parse(fs.readFileSync('rancho.html', 'utf8').match(/id="reserva-dados">(.*?)<\/script>/s)[1]).cenas, js = fs.readFileSync('mapa-reserva/mapa.js', 'utf8'), mod = { exports: {} };
new Function('module', 'globalThis', js)(mod, {}); const { LUGAR } = mod.exports; let n = 0; const ok = (t, v) => { assert.ok(v, t); n++; };
/* lugares: tamanho igual ao da cena e vizinhos do lado certo */
for (const a in cenas) { ok(a + ' tamanho', LUGAR[a][2] === cenas[a].w && LUGAR[a][3] === cenas[a].h);
  for (const [l, [d]] of Object.entries(cenas[a].saidas)) { const [x, y, w, h] = LUGAR[a], [X, Y, W, H] = LUGAR[d]; ok(`${d} a ${l} de ${a}`, { L: X + W <= x + 32, R: X >= x + w - 32, T: Y + H <= y + 32, B: Y >= y + h - 32 }[l]); } }
ok('imagem do mundo existe', fs.existsSync(js.match(/img\/reserva\/mundo-\w+\.webp/)[0]));
const T = { computador: [1280, 800], celular: [390, 844] }, b = await chromium.launch({ executablePath: await C.executablePath(), args: C.args, headless: true });
for (const t of process.env.TELA ? [process.env.TELA] : Object.keys(T)) {
  const m = t === 'celular', p = await (await b.newContext({ viewport: { width: T[t][0], height: T[t][1] }, isMobile: m, hasTouch: m, serviceWorkers: 'block' })).newPage(), er = [], ped = [];
  p.on('pageerror', e => er.push(e.message)); p.on('console', c => { if (/indispon/.test(c.text())) er.push(c.text()); }); p.on('request', r => { if (/mundo-/.test(r.url())) ped.push(r.url()); }); p.on('response', r => { if (r.url().startsWith(S) && r.status() >= 400) er.push(r.url()); });
  await p.route(u => !u.href.startsWith(S), r => r.abort()); await p.goto(S + 'rancho.html?rancho-teste&hora=14&clima=chuva#jardim'); await p.waitForSelector('.rk', { state: 'attached' });
  if (!await p.locator('.eu').count()) await p.locator('.eu-bt[data-eu=piedro]').evaluate(e => e.click());
  const area = () => p.evaluate(() => document.querySelector('.ir[aria-pressed=true]').dataset.ir), snap = () => p.evaluate(() => JSON.stringify(Object.entries(window.ranchoV3Teste.snapshot().residents).map(([i, r]) => [i, r.area, r.home]))), pos = () => p.evaluate(() => document.querySelector('.eu').style.transform + document.querySelector('.eu').style.left);
  ok(t + ' fechado não baixa nem monta nada', !ped.length && !await p.locator('#rancho-mapa').count()); ok(t + ' título segue com o nome', /^Jardim/.test(await p.textContent('.comandos h1')) && await p.textContent('.comandos h1 span') === 'Jardim');
  const s0 = await snap(); await p.click('.mapa-btn'); await p.waitForSelector('#rancho-mapa[open]'); await p.waitForTimeout(300);
  ok(t + ' 13 habitats', await p.locator('.mapa-hab').count() === 13 && ped.length === 1); ok(t + ' marca o treinador', /você está aqui/.test(await p.getAttribute('.mapa-hab[data-a=jardim]', 'aria-label')));
  const c = await p.evaluate(() => { const r = window.ranchoV3Teste.snapshot().residents, o = {}; for (const i in r) o[r[i].area] = (o[r[i].area] || 0) + 1; return Object.fromEntries([...document.querySelectorAll('.mapa-hab')].map(e => [e.dataset.a, [+e.querySelector('b').textContent, o[e.dataset.a] || 0, !!e.querySelector('.mapa-clima')]])); });
  for (const a in c) ok(`${t} ${a}: ${c[a]}`, c[a][0] === c[a][1] && c[a][2] === (a !== 'celeiro'));
  for (const a in cenas) { await p.locator(`.mapa-hab[data-a=${a}]`).evaluate(e => e.click()); ok(`${t} ${a} destaca sem sair`, await p.textContent('.mapa-ficha h3') === (await p.textContent(`.ir[data-ir=${a}]`)).trim() && await p.locator('.mapa-ficha li').count() === c[a][0] && await area() === 'jardim'); }
  ok(t + ' não mexe nos moradores', await snap() === s0); const q = await pos(); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(250); await p.keyboard.up('ArrowLeft'); ok(t + ' treinador parado com o mapa aberto', await pos() === q);
  if (m) { ok('celular modal', await p.evaluate(() => document.querySelector('#rancho-mapa').matches(':modal'))); await p.click('.mapa-zoom'); await p.waitForTimeout(200); ok('ver tudo cabe', await p.evaluate(() => { const d = document.querySelector('.mapa-mundo').getBoundingClientRect(); return d.left >= 0 && d.right <= innerWidth && d.bottom <= innerHeight && [...document.querySelectorAll('.mapa-hab')].every(e => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.left >= 0 && r.right <= innerWidth; }); })); }
  else { await p.click('.ir[data-ir=floresta]'); await p.waitForTimeout(500); ok('a lista vale com o mapa aberto, e ele acompanha', await area() === 'floresta' && await p.textContent('.mapa-ficha h3') === 'Floresta' && /você está aqui/.test(await p.getAttribute('.mapa-hab[data-a=floresta]', 'aria-label')) && /^Floresta/.test(await p.textContent('.comandos h1'))); }
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(t + ' Esc fecha e devolve o foco', !await p.locator('#rancho-mapa[open]').count() && await p.evaluate(() => document.activeElement.className === 'mapa-btn'));
  for (const [x, d] of [['.exped-btn', '#rancho-exped'], ['.diario-btn', '#rancho-diario']]) { await p.click(x); await p.waitForSelector(d + '[open]'); await p.click(d + ' .diario-x'); ok(t + ' ' + d + ' continua', !await p.locator(d + '[open]').count()); }
  ok(t + ' sem rolagem lateral', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(er, [], t); await p.close(); }
await b.close(); console.log(n, 'verificações do mapa ok');
