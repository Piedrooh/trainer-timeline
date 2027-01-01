/* Refaz as telas paradas: joga a prévia no jsdom, com o host de verdade, e guarda cada momento como SVG com o CSS de verdade
   (inclusive as media queries: cada quadro é uma imagem com o tamanho da tela). Precisa de jsdom e de python3 com Pillow.
     NODE_PATH=<pasta>/node_modules node prototypes/story/journal/telas/gerar.mjs */
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {extname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {montar} from '../previa/montar.mjs';
import {MAPAS} from '../previa/mapas.js';

const {JSDOM} = createRequire(import.meta.url)('jsdom');
const aqui = fileURLToPath(new URL('.', import.meta.url)), base = mkdtempSync(join(tmpdir(), 'pokeranch-telas-'));
process.on('exit', () => rmSync(base, {recursive: true, force: true}));
montar(base);
const P = join(base, 'prototypes'), traz = (f) => import(pathToFileURL(join(P, f)));
const [story, host, mundo, d03, campo, {criaCena}] = await Promise.all(['story/progression/index.js', 'story/host/index.js', 'story/host/mocks/world.js', 'ilha/ui/quest-ui.js', 'ranger-field/host/src/input.js', 'story/journal/previa/cena.js'].map(traz));
const pecas = {story, ...host, ...mundo, ...d03, ...campo}, catalog = JSON.parse(readFileSync(join(P, 'story/journal/fixtures/campanha-exemplo.json'), 'utf8'));

const tipo = {'.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2'}, guardado = new Map();
const uri = (f) => { if (!guardado.has(f)) guardado.set(f, 'data:' + tipo[extname(f)] + ';base64,' + readFileSync(f).toString('base64')); return guardado.get(f); };
const embute = (css, pasta) => css.replace(/url\((?:&quot;|["'])?([^"')&]+\.(?:webp|png|woff2))(?:&quot;|["'])?\)/g, (_, f) => 'url(' + uri(resolve(pasta, f)) + ')');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fontes = [500, 700, 800].map((w) => `@font-face{font-family:Round;font-weight:${w};src:url(${uri(join(base, `fonts/m-plus-rounded-1c-latin-${w}-normal.woff2`))})}`).join('');
const css = (toque) => embute(readFileSync(join(P, 'ilha/ui/quest-ui.css'), 'utf8'), join(P, 'ilha/ui')).replace('@media (hover:hover) and (pointer:fine)', toque ? '@media not all' : '@media all')
  + embute(readFileSync(join(P, 'story/journal/journal-ui.css'), 'utf8'), join(P, 'story/journal')).replace('@media(hover:hover)', '@media not all');
const fundo = (w, h) => { const f = join(base, `fundo-${w}-${h}.webp`); execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;w,h=int(sys.argv[3]),int(sys.argv[4]);i=Image.open(sys.argv[1]).convert("RGB");x,y=int((i.width-w)*.34),int((i.height-h)*.62);i.crop((x,y,x+w,y+h)).save(sys.argv[2],quality=82)', join(base, 'img/reserva/mundo-0211c818.webp'), f, String(w), String(h)]); return uri(f); };

async function quadro({w, h, toque, cenario = 'exemplo', joga, foco}) {
  const {window: win} = new JSDOM('<!doctype html><main id="jogo"></main>', {pretendToBeVisual: true}), root = win.document.getElementById('jogo');
  win.matchMedia = (q) => ({matches: q.includes('min-width:701px') ? w >= 701 : true});
  const s = await criaCena({pecas, root, catalog, mapas: MAPAS, cenario});
  s.ui.open();
  const $ = (sel) => root.querySelector(sel), toca = async (nome) => { const b = [...root.querySelectorAll('.jq button')].find((x) => x.textContent.startsWith(nome)); b.click(); for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
  await joga?.({s, $, toca, root, win});
  if (!foco) win.document.activeElement?.blur?.();
  const rolagem = $('.jq-corpo').scrollTop; void rolagem;
  const corpo = embute(new win.XMLSerializer().serializeToString(root), base);
  s.desmonta(); win.close();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${esc(fontes + css(toque))} *{animation:none!important;transition:none!important}</style><image href="${fundo(w, h)}" width="${w}" height="${h}"/><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${w}px;height:${h}px">${corpo.replace('<main', '<main style="position:absolute;inset:0"')}</div></foreignObject></svg>`;
}
/* sem base64 por cima de base64: o arquivo fica um terço menor */
const solto = (t) => t.replace(/[%#<>"&\n]/g, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
async function folha(nome, colunas, quadros) {
  let x = 0, y = 0, linha = 0, larg = 0; const partes = [];
  for (const [i, q] of quadros.entries()) {
    if (i && i % colunas === 0) { x = 0; y += linha + 16; linha = 0; }
    partes.push(`<image x="${x}" y="${y}" width="${q.w}" height="${q.h}" href="data:image/svg+xml,${solto(await quadro(q))}"/>`);
    x += q.w + 16; linha = Math.max(linha, q.h); larg = Math.max(larg, x - 16);
  }
  const alto = y + linha, arquivo = join(aqui, nome);
  writeFileSync(arquivo, `<svg xmlns="http://www.w3.org/2000/svg" width="${larg}" height="${alto}" viewBox="0 0 ${larg} ${alto}"><rect width="100%" height="100%" fill="#d9f1e2"/>${partes.join('')}</svg>\n`);
  console.log(nome, larg + 'x' + alto, Math.round(readFileSync(arquivo).length / 1024) + ' KB');
}

const cel = (joga, mais) => ({w: 390, h: 844, toque: true, joga, ...mais}), pc = (joga, mais) => ({w: 1280, h: 800, toque: false, joga, ...mais}), deitado = (joga) => ({w: 844, h: 390, toque: true, joga});
const lado = async ({toca}) => { await toca('Side Quests'); };
await folha('celular.svg', 3, [cel(), cel(lado), cel(async (t) => { await lado(t); await t.toca('Espinhos'); await t.toca('Abandonar'); })]);
await folha('celular-2.svg', 3, [cel(async (t) => { await lado(t); await t.toca('A pedra que brilha'); }), cel(lado, {cenario: 'cheio', w: 360, h: 640}), cel(null, {cenario: 'vazio', w: 360, h: 640})]);
await folha('computador.svg', 1, [pc()]);
await folha('computador-2.svg', 1, [pc(lado)]);
await folha('deitado.svg', 1, [deitado(), deitado(lado)]);
process.exit(0);
