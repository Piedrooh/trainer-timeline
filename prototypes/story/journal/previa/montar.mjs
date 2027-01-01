/* Junta a prévia em uma pasta fora do repositório: esta branch mais a STORY-B, a STORY-C, a D03 e o teclado da FIELD-C, lidos do
   git pelo SHA e sem mudança. Nada delas é copiado para a branch.
     node prototypes/story/journal/previa/montar.mjs /tmp/previa-missoes        (depois: python3 -m http.server -d /tmp/previa-missoes 8123) */
import {execFileSync} from 'node:child_process';
import {cpSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {MAPAS, TREINADOR} from './mapas.js';

export const PECAS = {
  storyB: ['4ed9506b89ee3d911ae4fc08d82425a645a57875', 'prototypes/story/progression', ['index.js', 'src']],
  storyC: ['c4933aa638b08861f5773a60bd09fd3a5e752739', 'prototypes/story/host', ['index.js', 'src', 'mocks']],
  d03: ['da066c5db9c23f4d90480a356ffabc568f3c69f7', 'prototypes/ilha/ui', ['quest-ui.js', 'quest-ui.css']],
  fieldC: ['9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a', 'prototypes/ranger-field/host', ['src/input.js', 'tests/dom.js']]
};
const aqui = fileURLToPath(new URL('.', import.meta.url)), repo = join(aqui, '../../../..');
const git = (...a) => execFileSync('git', a, {cwd: repo, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']});
/* Várias pastas de teste montam ao mesmo tempo, e dois `fetch` no mesmo clone se atrapalham: quem perde olha de novo */
function traz(sha) {
  for (let i = 0; i < 20; i++) {
    try { git('cat-file', '-e', sha + '^{commit}'); return; } catch { /* ainda não está aqui */ }
    try { git('fetch', '--depth=1', 'origin', sha); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); }
  }
  throw new Error('commit de estudo não encontrado: ' + sha);
}
export function pecasPara(destino) {
  mkdirSync(destino, {recursive: true});
  for (const [sha, pasta, itens] of Object.values(PECAS)) {
    traz(sha);
    execFileSync('tar', ['-x', '-C', destino], {input: git('archive', sha, ...itens.map((i) => pasta + '/' + i))});
  }
}
export function montar(destino) {
  pecasPara(destino);
  const copia = (f) => { mkdirSync(dirname(join(destino, f)), {recursive: true}); cpSync(join(repo, f), join(destino, f), {recursive: true}); };
  const daqui = 'prototypes/story/journal/';
  for (const f of ['index.js', 'journal-ui.js', 'journal-ui.css', 'places.js', 'fixtures/campanha-exemplo.json', 'previa/cena.js', 'previa/mapas.js', 'previa/pagina.js']) copia(daqui + f);
  for (const m of Object.values(MAPAS)) { copia(m.thumb); copia(m.scene); }
  for (const f of [TREINADOR, 'img/reserva/fx/at-icones-97c0f6d6.webp', 'img/reserva/mundo-0211c818.webp', ...[500, 700, 800].map((w) => `fonts/m-plus-rounded-1c-latin-${w}-normal.woff2`)]) copia(f);
  writeFileSync(join(destino, 'index.html'), readFileSync(join(aqui, 'index.html')));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { montar(process.argv[2] ?? '/tmp/previa-missoes'); console.log('pronto: ' + (process.argv[2] ?? '/tmp/previa-missoes')); }
