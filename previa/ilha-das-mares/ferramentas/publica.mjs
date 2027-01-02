/* Gera o que vai ao ar: expedicoes/ilha.js (código) e img/expedicoes/ilha/ (mapas e desenhos).
   node previa/ilha-das-mares/ferramentas/publica.mjs <pasta da arte>      Precisa do esbuild no PATH ou em ESBUILD. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {montaModulos} from './modulos.mjs';

const ilha = fileURLToPath(new URL('..', import.meta.url)), raiz = resolve(ilha, '../..'), dest = join(raiz, 'img/expedicoes/ilha'), arte = process.argv[2] ? resolve(process.argv[2]) : dest;
const dado = (n) => JSON.parse(readFileSync(join(ilha, 'dados', n + '.json'), 'utf8')), IMGS = ['atlas-ilha', 'atlas-estacao', 'atlas-toca', 'grama'].map((n) => n + '.webp');
mkdirSync(dest, {recursive: true});
const dados = JSON.stringify({mundo: {world: dado('mundo'), art: dado('arte'), maps: ['ilha', 'estacao', 'toca'].map(dado)}, planos: Object.fromEntries(['ilha', 'estacao', 'toca'].map((n) => [n, dado('planos-' + n)])), areas: dado('areas').areas});
writeFileSync(join(dest, 'dados.json'), dados);
const h = createHash('sha256').update(dados);
for (const n of IMGS) { if (arte !== dest) copyFileSync(join(arte, n), join(dest, n)); h.update(readFileSync(join(dest, n))); }
const V = h.digest('hex').slice(0, 8), {entrada} = await montaModulos(), dir = mkdtempSync(join(tmpdir(), 'ilha-pub-'));
writeFileSync(join(dir, 'e.js'), `import * as modulos from ${JSON.stringify(entrada)};\nimport {cria} from ${JSON.stringify(join(ilha, 'src/tela.js'))};\nwindow.IlhaDasMares = cria(modulos, ${JSON.stringify(V)});\n`);
execFileSync(process.env.ESBUILD || 'esbuild', [join(dir, 'e.js'), '--bundle', '--minify', '--format=iife', '--target=es2020', '--banner:js=/* Gerado por previa/ilha-das-mares/ferramentas/publica.mjs. Não editar aqui. */', '--outfile=' + join(raiz, 'expedicoes/ilha.js')], {stdio: ['ignore', 'ignore', 'inherit']});
rmSync(dir, {recursive: true, force: true});
console.log('versão', V, 'código', (readFileSync(join(raiz, 'expedicoes/ilha.js')).length / 1024).toFixed(0) + ' KB', 'dados', (dados.length / 1024).toFixed(0) + ' KB');
