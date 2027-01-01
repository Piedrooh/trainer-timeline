/* Prova em Chromium de verdade: teclado, toque, navigator.locks, eventos de storage e várias abas. Não roda com node --test.
   Precisa do playwright-core e de um Chromium:  PLAYWRIGHT=<.../playwright-core/index.mjs> CHROMIUM=<executável> node tests/navegador.mjs */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {serve} from './servir.js';
const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT)), PORT = 8125, KEY = 'pokeranch-quests-v1:campo-teste-a';
const server = await serve(PORT), browser = await chromium.launch({executablePath: process.env.CHROMIUM, args: ['--no-sandbox']});
const spot = {vila: ['vila-mares', 13, 7], caixa: ['costa-piscinas', 17, 7], litoral: ['costa-piscinas', 5, 10], dive: ['costa-piscinas', 12, 10], farol: ['farol-interior', 11, 6], obs: ['observatorio-mare', 8, 8]};

async function open(context, query) {
  const page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${PORT}/host/tests/navegador.html?${query}`); await page.waitForFunction(() => window.teste);
  const t = {
    page, errors, mode: () => page.evaluate(() => document.getElementById('ui').dataset.ilhaUi), pos: () => page.evaluate(() => { const {x, y} = teste.world.state().actor; return [x, y]; }),
    grants: () => page.evaluate(() => teste.outcomes.flatMap((o) => o.effects).filter((e) => e.type === 'rewardGranted').length),
    go: (k) => page.evaluate(([map, x, y]) => teste.world.place(map, {x: x * 16 + 8, y: y * 16 + 8}), spot[k]).then(() => page.waitForTimeout(80)),
    async act(touch) { await page.waitForTimeout(620); const b = page.locator('.iq-acao:visible'); if (touch) await b.tap(); else await page.keyboard.press('e'); await page.waitForTimeout(60); },
    async say(label, touch) {
      for (let i = 0; i < 12 && !await page.locator('.iq-opcao:visible').count(); i++) { if (touch) await page.locator('.iq-segue').tap(); else await page.keyboard.press('e'); await page.waitForTimeout(40); }
      await page.waitForTimeout(620); const b = page.locator('.iq-opcao', {hasText: label}); if (touch) await b.tap(); else await b.click(); await page.waitForTimeout(80);
    },
    async untilReward(pieces, touch) { await t.go('vila'); await t.act(touch); await t.say('Eu ajudo', touch); await t.say('O que você viu?', touch); for (const k of [...pieces, 'farol']) { await page.keyboard.press('Escape'); await t.go(k); await t.act(touch); } await page.keyboard.press('Escape'); await t.go('obs'); await t.act(touch); await t.say('Contar o que houve', touch); },
    save: () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)
  };
  return t;
}
async function check(name, fn) { const start = Date.now(); await fn(); console.log('ok', name, `(${((Date.now() - start) / 1000).toFixed(1)} s)`); }

const routes = [['caixa', 'litoral'], ['litoral', 'caixa'], ['caixa', 'dive'], ['dive', 'caixa']];
await Promise.all(['r1', 'r2'].flatMap((ui) => [
  ...routes.map((pieces, i) => check(`${ui} · percurso ${pieces.join(' e depois ')}${i % 2 ? ', com toque em 390x844' : ', com teclado'}`, async () => {
    const touch = i % 2 === 1, context = await browser.newContext(touch ? {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true} : {}), t = await open(context, `ui=${ui}&mergulho`);
    await t.untilReward(pieces, touch); assert.equal(await t.mode(), 'fala'); await t.say('Receber', touch); assert.equal(await t.mode(), 'ganho'); assert.equal(await t.grants(), 1); assert.equal((await t.save()).ledger.length, 1);
    await t.page.reload(); await t.page.waitForFunction(() => window.teste); await t.page.waitForTimeout(300); assert.equal(await t.mode(), 'livre'); assert.deepEqual(t.errors, []); await context.close();
  })),
  check(`${ui} · tecla mantida e dedo mantido atravessam a conversa sem andar`, async () => {
    const context = await browser.newContext(), t = await open(context, `ui=${ui}`), {page} = t, still = async () => { const a = await t.pos(); await page.waitForTimeout(250); assert.deepEqual(await t.pos(), a); };
    await t.go('vila'); await page.keyboard.down('ArrowDown'); await page.waitForTimeout(60); await t.page.locator('.iq-acao').click(); assert.equal(await t.mode(), 'fala'); await still(); await page.keyboard.press('Escape'); assert.equal(await t.mode(), 'livre'); await still();
    await page.keyboard.up('ArrowDown'); const a = await t.pos(); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(200); await page.keyboard.up('ArrowLeft'); assert((await t.pos())[0] < a[0]);
    await t.go('vila'); await page.mouse.move(300, 300); await page.mouse.down(); await page.mouse.move(300, 320); await page.waitForTimeout(60); await page.waitForTimeout(600); await t.go('vila'); await page.keyboard.press('e'); assert.equal(await t.mode(), 'fala'); await page.mouse.move(300, 340); await still(); await page.keyboard.press('Escape'); await page.mouse.move(300, 345); await still();
    await page.mouse.up(); assert.deepEqual(t.errors, []); await context.close();
  }),
  check(`${ui} · quatro abas apertam Receber juntas, 12 rodadas: uma recompensa por rodada e só ela festeja`, async () => {
    const context = await browser.newContext(), tabs = []; for (let i = 0; i < 4; i++) tabs.push(await open(context, `ui=${ui}`));
    await tabs[0].untilReward(['caixa', 'litoral']); const ready = JSON.stringify(await tabs[0].save());
    for (let round = 0; round < 12; round++) {
      await tabs[0].page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, ready]);
      await Promise.all(tabs.map(async (t) => { await t.page.reload(); await t.page.waitForFunction(() => window.teste); await t.go('obs'); }));
      await Promise.all(tabs.map((t) => t.page.evaluate(async () => { document.querySelector('.iq-acao').click(); for (let i = 0; i < 8 && document.querySelector('.iq-opcoes').hidden; i++) document.querySelector('.iq-segue').click(); })));
      const at = Date.now() + 250; await Promise.all(tabs.map((t) => t.page.evaluate((when) => { while (Date.now() < when); [...document.querySelectorAll('.iq-opcao')].find((b) => b.textContent === 'Receber').click(); }, at)));
      await tabs[0].page.waitForTimeout(200);
      const grants = await Promise.all(tabs.map((t) => t.grants())), modes = await Promise.all(tabs.map((t) => t.mode()));
      assert.equal(grants.reduce((a, b) => a + b), 1, grants.join()); assert.deepEqual(modes.map((m) => m === 'ganho'), grants.map((g) => g === 1)); assert.equal((await tabs[0].save()).ledger.length, 1);
      for (const t of tabs) assert.equal(await t.page.evaluate(() => teste.host.status().quest.rewardClaimed), true, 'as outras abas souberam pelo evento de storage');
    }
    for (const t of tabs) assert.deepEqual(t.errors, []); await context.close();
  }),
  check(`${ui} · trocar de conta com a conversa aberta desmonta, e a outra conta começa limpa`, async () => {
    const context = await browser.newContext(), t = await open(context, `ui=${ui}`), {page} = t; await t.go('vila'); await t.act(); await t.say('Eu ajudo'); assert.equal(await t.mode(), 'fala');
    await page.evaluate(() => document.querySelector('[data-conta=b]').click()); await page.waitForTimeout(100); assert.equal(await t.mode(), 'livre'); assert.equal(await page.evaluate(() => teste.host.status().quest.status), 'available');
    await page.evaluate(() => document.querySelector('[data-conta=a]').click()); await page.waitForTimeout(100); assert.equal(await page.evaluate(() => teste.host.status().quest.status), 'accepted'); assert.equal(await page.evaluate(() => localStorage.length), 1); assert.deepEqual(t.errors, []); await context.close();
  })
])).finally(async () => { await browser.close(); server.close(); });
console.log('tudo certo no Chromium', browser.version());
