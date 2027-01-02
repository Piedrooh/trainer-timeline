/* Um HTML só, que abre sem servidor: node empacota.mjs <pasta da arte privada> <saida.html>
   A arte entra por argumento e a saída é privada: nenhum dos dois pode ir para o repositório. Precisa do esbuild no PATH ou em ESBUILD. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {montaModulos} from './modulos.mjs';

const [arte, saida] = process.argv.slice(2).map((p) => resolve(p));
if (!saida) { console.error('uso: node empacota.mjs <pasta da arte privada> <saida.html>'); process.exit(2); }
const ilha = fileURLToPath(new URL('..', import.meta.url)), raiz = join(ilha, '../../..');
if (saida.startsWith(resolve(raiz))) { console.error('a saída tem arte privada e não pode ficar dentro do repositório'); process.exit(2); }
const {entrada} = await montaModulos();
const b64 = (f, tipo) => 'data:' + tipo + ';base64,' + readFileSync(f).toString('base64');
const dir = mkdtempSync(join(tmpdir(), 'ilha-pacote-'));
const dado = (n) => JSON.stringify(join(ilha, 'dados', n + '.json'));
const figuras = Object.fromEntries(['atlas-ilha', 'atlas-estacao', 'atlas-toca', 'grama'].map((n) => { try { return [n, b64(join(arte, n + '.webp'), 'image/webp')]; } catch { return [n, b64(join(arte, n + '.png'), 'image/png')]; } }));
writeFileSync(join(dir, 'e.js'), `import * as modulos from ${JSON.stringify(entrada)};
import {iniciaPagina} from ${JSON.stringify(join(ilha, 'src/pagina.js'))};
import world from ${dado('mundo')}; import art from ${dado('arte')}; import ilha from ${dado('ilha')}; import estacao from ${dado('estacao')}; import toca from ${dado('toca')};
import pi from ${dado('planos-ilha')}; import pe from ${dado('planos-estacao')}; import pt from ${dado('planos-toca')}; import {areas} from ${dado('areas')};
const F = window.__FIG; delete window.__FIG;
const abre = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; };
const [a, b, c, g] = await Promise.all([F['atlas-ilha'], F['atlas-estacao'], F['atlas-toca'], F.grama].map(abre));
window.previa = iniciaPagina({modulos, mundo: {world, art, maps: [ilha, estacao, toca]}, planos: {ilha: pi, estacao: pe, toca: pt}, areas, imagens: {ilha: a, estacao: b, toca: c, grama: g}});
`);
execFileSync(process.env.ESBUILD || 'esbuild', [join(dir, 'e.js'), '--bundle', '--minify', '--format=esm', '--target=es2022', '--outfile=' + join(dir, 's.js')], {stdio: ['ignore', 'ignore', 'inherit']});
const fonte = [500, 700, 800].map((w) => `@font-face{font-family:Round;font-weight:${w};font-display:swap;src:url(${b64(join(raiz, `fonts/m-plus-rounded-1c-latin-${w}-normal.woff2`), 'font/woff2')}) format("woff2")}`).join('');
const kit = fonte + readFileSync(join(raiz, 'ui/pr-ui.css'), 'utf8') + readFileSync(join(raiz, 'ui/pr-icones.css'), 'utf8').replace('.pr-base{', '.pr-base,.pr{');
const controle = (n) => b64(join(raiz, 'previa/modo-jogo/controle', n + '.png'), 'image/png');
const poe = (h, k, v) => { if (!h.includes(k)) throw new Error('falta ' + k); return h.split(k).join(v); };
let html = readFileSync(join(ilha, 'index.html'), 'utf8');
html = poe(html, '/*KIT*/', kit); html = poe(html, '/*BASE*/', controle('base')); html = poe(html, '/*BOTAO*/', controle('botao'));
const js = readFileSync(join(dir, 's.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
html = poe(html, '<script type="module">/*JOGO*/</script>', `<script>window.__FIG=${JSON.stringify(figuras)}</script>\n<script type="module">${js}</script>`);
writeFileSync(saida, html); rmSync(dir, {recursive: true, force: true});
console.log(saida, (html.length / 1e6).toFixed(1) + ' MB');
