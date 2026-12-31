/* Abre o preview num Chromium de verdade. Precisa de @sparticuz/chromium e playwright-core FORA do repositório:
   NODE_PATH não vale para módulos ES, então rode com MODULOS=/caminho/node_modules node previa/expedicoes-mapas/testes/navegador.mjs [pasta_das_fotos] [pc|celular|deitado|pequeno] [gruta|outras] */
import { createRequire } from 'module'; import path from 'path'; import { fileURLToPath } from 'url'; import assert from 'assert';
const req = createRequire(process.env.MODULOS + '/x.js'), { chromium } = req('playwright-core'), spar = await import(path.join(process.env.MODULOS, '@sparticuz/chromium/build/index.js')).catch(() => ({ default: req('@sparticuz/chromium') })), C = spar.default.default || spar.default;
const url = 'file://' + path.join(path.dirname(fileURLToPath(import.meta.url)), '../preview/expedicoes.html'), foto = process.argv[2];
const b = await chromium.launch({ executablePath: await C.executablePath(), args: C.args, headless: true });
const so = process.argv[3], parte = process.argv[4]; // um tamanho por vez: várias telas juntas derrubam os quadros por segundo
for (const [n, w, h, t] of [['pc', 1280, 720, 0], ['celular', 390, 780, 1], ['deitado', 844, 390, 1], ['pequeno', 320, 568, 1]].filter(q => !so || q[0] === so)) {
  const x = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t, deviceScaleFactor: t ? 2 : 1 }), p = await x.newPage(), erro = [], rede = [];
  p.on('pageerror', e => erro.push(e.message)); p.on('console', m => m.type() === 'error' && erro.push(m.text())); p.on('request', r => /^(file|data|blob):/.test(r.url()) || rede.push(r.url()));
  await p.goto(url); await p.waitForFunction(() => window.JOGO); const f = s => foto && p.screenshot({ path: `${foto}/${n}-${s}.png` }), toca = async (sel) => t ? p.tap(sel) : p.click(sel);
  const mapa = (X, Y) => p.evaluate(([X, Y]) => { const J = window.JOGO, S = window.ESCALA, c = DesenhoExpedicao.camera(J, Math.ceil(innerWidth / S), Math.ceil(innerHeight / S)); return [(X - c[0]) * S, (Y - c[1]) * S]; }, [X, Y]);
  let fps = 0; if (parte !== 'outras') {
  // quem não aprende Dive fica do lado de fora
  await toca('#comp button:has-text("Wyrdeer")'); const [ax, ay] = await mapa(100, 236); await (t ? p.touchscreen.tap(ax, ay) : p.mouse.click(ax, ay)); await p.waitForSelector('#acao:not([hidden])'); await toca('#acao'); await p.waitForSelector('#fala:not([hidden])'); assert.match(await p.textContent('#fala'), /não aprende Dive/); await f('1-sem-dive'); assert.equal(await p.evaluate(() => JOGO.nome), 'lago');
  await toca('#comp button:has-text("Greninja")'); await p.waitForFunction(() => !JOGO.fala, null, { timeout: 9000 }); await toca('#acao'); await p.waitForFunction(() => JOGO.nome === 'gruta' && JOGO.fase === 'livre'); await p.waitForTimeout(500); await f('2-poco');
  const [bx, by] = await mapa(1376, 236); await (t ? p.touchscreen.tap(bx, by) : p.mouse.click(bx, by)); await p.waitForFunction(() => Math.hypot(JOGO.eu.x - 1306, JOGO.eu.y - 223) > 12, null, { timeout: 8000 }).catch(async () => { await f('erro'); throw Error(n + ': o toque não andou ' + await p.evaluate(() => JSON.stringify([JOGO.eu, JOGO.alvo, JOGO.fase]))); }); if (!t) { const y0 = await p.evaluate(() => { JOGO.alvo = null; JOGO.eu.x = 1400; JOGO.eu.y = 260; return JOGO.eu.y; }); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(400); await p.keyboard.up('ArrowUp'); assert((await p.evaluate(() => JOGO.eu.y)) < y0, 'a seta não andou'); }
  await toca('#revisao'); await p.waitForTimeout(150); await f('3-colisao'); await toca('#revisao');
  fps = await p.evaluate(() => new Promise(r => { let n = 0, t0 = performance.now(); (function q() { n++; performance.now() - t0 < 2500 ? requestAnimationFrame(q) : r(n / 2.5); })(); }));
  await p.evaluate(() => { JOGO.eu.x = 5.5 * 24; JOGO.eu.y = 16.6 * 24; }); await p.waitForTimeout(700); await f('4-fenda'); await p.evaluate(() => { JOGO.vai('nascente', 'chegada'); JOGO.toque(384, 312); }); await p.waitForSelector('#acao:not([hidden])', { timeout: 12000 }); await p.waitForFunction(() => !JOGO.nascenteForte(JOGO.m.pt.nascente)); await toca('#acao'); await p.waitForFunction(() => JOGO.registro().descobertas.length === 1, null, { timeout: 6000 }); await f('5-perola');
  const est = await p.evaluate(() => [...document.querySelectorAll('button:not([hidden]),#fala:not([hidden]),#lugar')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); return [e.textContent, r.left, r.right, r.top, r.bottom, r.height]; }).filter(r => r[5] && (r[1] < -1 || r[2] > innerWidth + 1 || r[3] < -1 || r[4] > innerHeight + 1))); assert.deepEqual(est, [], 'algo saiu da tela');
  await p.waitForFunction(() => JOGO.fase === 'livre'); await toca('#subir'); await p.waitForFunction(() => JOGO.nome === 'lago' && JOGO.fase === 'livre'); assert.deepEqual(erro, []); assert.deepEqual(rede, []); assert.equal(await p.evaluate(() => { try { return localStorage.length; } catch (e) { return 0; } }), 0);
  }
  if (parte !== 'gruta') {
  // as outras duas: quem não aprende fica fora, quem aprende entra, usa o golpe lá dentro e volta
  for (const [bot, nao, sim, mapa_, alvo, foto_] of [['Galerias', 'Roserade', 'Garchomp', 'galerias', 'cava-leste', 6], ['Bosque', 'Lucario', 'Heracross', 'bosque', 'moita-leste', 8]]) {
    await toca(`#exp button:has-text("${bot}")`); await toca(`#comp button:has-text("${nao}")`); await p.evaluate(() => { const q = JOGO.m.pt.retorno; JOGO.eu.x = q.x; JOGO.eu.y = q.y; }); await p.waitForSelector('#acao:not([hidden])'); await toca('#acao'); await p.waitForFunction(() => JOGO.fala && /não aprende/.test(JOGO.fala.t)); assert.equal(await p.evaluate(() => JOGO.nome === JOGO.casa), true); await f(foto_ + '-' + mapa_ + '-entrada');
    await toca(`#comp button:has-text("${sim}")`); await p.waitForFunction(() => !JOGO.fala, null, { timeout: 9000 }); await toca('#acao'); await p.waitForFunction(m => JOGO.nome === m && JOGO.fase === 'livre', mapa_); await p.evaluate(k => { const q = JOGO.m.pt[k]; JOGO.eu.x = q.x; JOGO.eu.y = q.y + (k[0] === 'm' ? 14 : 0); JOGO.dentro() && (JOGO.sala = JOGO.dentro()); }, alvo);
    await p.waitForSelector('#acao:not([hidden])'); await toca('#acao'); await p.waitForFunction(k => JOGO.m.livre[k] && JOGO.fase === 'livre', alvo); await p.waitForTimeout(700); await f((foto_ + 1) + '-' + mapa_); await toca('#subir'); await p.waitForFunction(() => JOGO.nome === JOGO.casa && JOGO.fase === 'livre');
  }
  }
  assert.deepEqual(erro, []); assert.deepEqual(rede, []);
  console.log('ok', n, w + 'x' + h, parte || 'tudo', fps ? fps.toFixed(0) + ' quadros por segundo' : ''); await x.close();
} await b.close(); console.log('navegador: passou');
