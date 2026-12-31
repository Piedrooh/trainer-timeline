/* Tira as imagens do conceito. Precisa de playwright-core e @sparticuz/chromium FORA do repositório e de um servidor na raiz:
   MODULOS=/pasta/node_modules SITE=http://localhost:8140/ SAIDA=/pasta node previa/mapa-da-reserva/ferramentas/imagens.mjs */
import { createRequire } from 'module'; import path from 'path';
const M = process.env.MODULOS, S = process.env.SITE, O = process.env.SAIDA, { chromium } = createRequire(M + '/x.js')('playwright-core'), C = (await import(path.join(M, '@sparticuz/chromium/build/index.js'))).default;
const b = await chromium.launch({ executablePath: await C.executablePath(), args: C.args, headless: true }), R = 'previa/mapa-da-reserva/index.html?limpo';
async function tela(w, h, url, arq, dpr = 1, antes) {
  const m = w < 700, p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: m, hasTouch: m, serviceWorkers: 'block' })).newPage(), er = [];
  p.on('pageerror', e => er.push(e.message)); p.on('response', r => { if (r.status() >= 400) er.push(r.status() + r.url()); });
  await p.route(u => !u.href.startsWith(S), r => r.abort()); await p.goto(S + url); await p.waitForTimeout(900); if (antes) await antes(p);
  await p.screenshot({ path: `${O}/${arq}.png` }); console.log(arq, er); await p.close();
}
await tela(1280, 800, R + '&cena=manha', 'mapa-1280x800'); await tela(390, 844, R + '&cena=fechado', 'mapa-390x844');
await tela(390, 844, R + '&cena=fechado', 'mapa-390x844@2x', 2);
/* onde abre: a página publicada como está, com o nome da área virando botão só nesta foto */
const rancho = abre => async p => {
  await p.waitForSelector('.rk', { timeout: 60000 }); await p.waitForTimeout(2200);
  await p.evaluate(abre => { const s = document.createElement('style'), m = innerWidth < 700; s.textContent = `.reserva .comandos h1{background:#fff;border-radius:30px;box-shadow:0 0 0 4px #ffb510,0 5px 0 #e79516;padding:${m ? '9px 11px 9px 8px' : '5px 14px 5px 10px'};${m ? 'margin-left:-8px;gap:4px' : 'margin-left:-6px;margin-right:6px'}}`; document.head.append(s);
    if (!abre) return; const f = document.createElement('iframe'), r = document.querySelector('.mapa-box').getBoundingClientRect(); f.src = 'previa/mapa-da-reserva/index.html?limpo&dentro&cena=manha';
    f.style.cssText = 'position:fixed;border:0;z-index:99999;' + (m ? 'left:0;bottom:0;width:100%;height:94dvh' : `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`); document.body.append(f); }, abre);
  await p.waitForTimeout(1500); };
const U = 'rancho.html?rancho-teste&hora=8&clima=neblina#centro';
await tela(1280, 800, U, 'abre-1280', 1, rancho(true)); await tela(390, 844, U, 'abre-390-antes', 1, rancho(false)); await tela(390, 844, U, 'abre-390', 1, rancho(true));
await b.close();
