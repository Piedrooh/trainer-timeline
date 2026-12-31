/* Protótipo num Chromium de verdade, sem rede externa e sem conta.
   Uso: sirva a raiz do repositório (ex.: http-server -p 8123) e rode, com playwright-core instalado fora do repositório:
   CHROMIUM=/caminho/chromium PLAYWRIGHT=/caminho/playwright-core/index.mjs node previa/expedicoes/teste-navegador.mjs */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT).href), URL_ = process.env.URL || 'http://localhost:8123/previa/expedicoes/', FOTOS = process.env.FOTOS;
const nav = await chromium.launch({executablePath: process.env.CHROMIUM, args: ['--no-sandbox'], headless: true});
const T = [['computador', 1280, 860], ['notebook', 1366, 768], ['tela-grande', 1920, 1000], ['celular', 390, 780, true], ['celular-estreito', 360, 740, true], ['celular-pequeno', 320, 640, true], ['celular-deitado', 844, 390, true]];
for (const [tela, width, height, toque] of process.env.TELA ? T.filter(t => t[0] === process.env.TELA) : T) {
  const ctx = await nav.newContext({viewport: {width, height}, hasTouch: !!toque, isMobile: !!toque, deviceScaleFactor: toque ? 2 : 1, locale: 'pt-BR'}), p = await ctx.newPage(), erros = [], fora = [];
  p.on('pageerror', e => erros.push(e.message)); p.on('console', m => m.type() === 'error' && erros.push(m.text())); p.on('response', r => r.status() > 399 && erros.push(r.status() + ' ' + r.url()));
  p.on('request', r => { if (new URL(r.url()).origin !== new URL(URL_).origin && !r.url().startsWith('data:')) fora.push(r.url()); });
  await p.goto(URL_); await p.waitForSelector('html[data-pronto]'); await p.waitForTimeout(300);
  const foto = n => FOTOS ? p.screenshot({path: `${FOTOS}/${tela}-${n}.png`}) : 0, toca = s => toque ? p.tap(s) : p.click(s), txt = s => p.textContent(s);
  const cabe = async () => { const r = await p.evaluate(() => { const a = document.querySelector('#rancho-exped').getBoundingClientRect(), c = document.querySelector('.exped-corpo'); return {l: a.left, r: a.right, t: a.top, b: a.bottom, w: innerWidth, h: innerHeight, sobra: c.scrollWidth - c.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth}; }); assert.ok(r.l >= -1 && r.r <= r.w + 1 && r.t >= 0 && r.b <= r.h + 1 && r.sobra <= 0 && r.pagina <= 0, tela + JSON.stringify(r)); };
  const leva = async nome => { await toca(`.bicho[aria-label^="${nome}"]`); await toca('.acoes button'); await p.waitForTimeout(60); };
  /* a placa do logo não cobre nenhum botão */
  const livre = await p.evaluate(() => { const l = document.querySelector('.marca').getBoundingClientRect(); return [...document.querySelectorAll('.comandos button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= l.right || r.right <= l.left || r.top >= l.bottom; }); });
  assert.ok(livre, tela + ': logo cobre botão'); await foto('0-mapa');
  /* o nome de cada área continua legível ao lado dos botões */
  const cortados = await p.evaluate(async () => { const n = []; for (const b of document.querySelectorAll('.ir')) { b.click(); await new Promise(r => setTimeout(r, 40)); const s = document.querySelector('.comandos h1 span'), g = document.createRange(); g.selectNodeContents(s); if (g.getBoundingClientRect().right > document.querySelector('.exped-btn').getBoundingClientRect().left) n.push(s.textContent); } document.querySelector('[data-ir=lago]').click(); return n; });
  assert.deepEqual(cortados, [], tela + ': nome cortado');
  await toca('.exped-btn'); await cabe(); assert.equal(await txt('.exped-selo'), 'Precisa de Dive'); assert.equal(await p.locator('.exped-card').count(), 1); await foto('1-sem-companheiro'); await toca('.exped-x');
  assert.equal(await p.evaluate(() => document.activeElement.className), 'exped-btn');
  await leva('Fita'); await toca('.exped-btn'); await cabe(); assert.equal(await txt('.exped-selo'), 'Precisa de Dive'); assert.match(await p.getAttribute('.exped-card', 'aria-label'), /Fita não aprende Dive/); assert.match(await txt('#rancho-exped .diario-titles p'), /Explore e descubra/); assert.equal(await p.locator('.exped-corpo button').count(), 1); await foto('2-bloqueado');
  await toca('.exped-card'); await cabe(); await foto('3-bloqueado-detalhe'); await toca('.exped-x');
  await leva('Neblina'); await toca('.exped-btn'); assert.equal(await txt('.exped-selo'), 'Dive'); await foto('4-elegivel');
  const antes = p.url(), area = await txt('.comandos h1 span');
  await toca('.exped-card'); await cabe(); await foto('5-elegivel-detalhe');
  /* consulta apenas: sem botão de entrar, sem link, sem troca de mapa, sem spoiler */
  assert.deepEqual(await p.locator('.exped-corpo button, .exped-corpo a').allTextContents(), []); assert.deepEqual(await p.locator('.exped-mon').allTextContents(), ['Neblinacom você', 'BrumaLago', 'CoralLago']); assert.equal(await txt('.exped-vazia'), 'Explore e descubra'); assert.equal(p.url(), antes); assert.equal(await txt('.comandos h1 span'), area);
  assert.doesNotMatch(await p.innerHTML('#rancho-exped'), /p[ée]rola/i);
  await p.evaluate(() => { document.querySelector('.exped-corpo').scrollTop = 1e4; }); 
  await p.keyboard.press('Escape'); assert.equal(await p.locator('.exped-card').count(), 1); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.querySelector('#rancho-exped').open), false);
  await toca('[data-fase=visitou]'); await toca('.exped-btn'); await toca('.exped-card'); assert.equal(await p.locator('.exped-vazia').count(), 0); await foto('6-explorando'); assert.doesNotMatch(await p.innerHTML('#rancho-exped'), /p[ée]rola/i); await toca('.exped-x');
  await toca('[data-fase=completou]'); await toca('.exped-btn'); assert.equal(await p.locator('.exped-cena .exped-achado').count(), 1); await foto('7-descobriu'); await toca('.exped-card'); assert.match(await txt('.exped-item'), /Pérola de água doce.*com Neblina/); await p.evaluate(() => { document.querySelector('.exped-corpo').scrollTop = 1e4; }); await foto('8-descobriu-detalhe'); await cabe(); await toca('.exped-x');
  /* o companheiro continua em outro mapa, e o painel segue igual */
  await p.evaluate(() => document.querySelector('[data-ir=dojo]').click()); await p.waitForTimeout(100); assert.equal(await p.locator('.bicho:not(.eu)').count(), 1); await toca('.exped-btn'); assert.equal(await txt('.exped-selo'), 'Dive');
  /* as cenas são desenhadas mesmo: nenhum quadro liso */
  await toca('.exped-card'); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => { const c = document.querySelector('.exped-corpo canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4004) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size > 40; }), tela + ': carta vazia');
  assert.deepEqual(erros, []); assert.deepEqual(fora, []); assert.deepEqual(await p.evaluate(() => Object.keys(localStorage)), []);
  console.log('ok  ' + tela + ' ' + width + 'x' + height); await ctx.close();
}
await nav.close();
