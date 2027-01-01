/* D01 e D03 revisados, lidos do git pelo SHA para uma pasta temporária que some no fim. Nada deles entra nesta branch.
   Se o commit ainda não estiver no clone, é buscado no origin. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const D01 = {name: 'D01-R1', sha: 'f73045ad851c20696aa9008383534a79f467a6a8', path: 'prototypes/ilha/core'};
export const D03 = [
  {name: 'D03-R1', sha: '1a0609b68566bef691e7c67e97c82ff62551744b', path: 'prototypes/ilha/ui'},
  {name: 'D03-R2', sha: 'da066c5db9c23f4d90480a356ffabc568f3c69f7', path: 'prototypes/ilha/ui'}
];
const cwd = fileURLToPath(new URL('.', import.meta.url));
const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], {cwd, encoding: 'utf8'}).trim();
const git = (...args) => execFileSync('git', args, {cwd: repo, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']});

/* Extrai path no SHA pedido para dir e devolve a pasta. */
export function checkout({sha, path}, dir) {
  try { git('cat-file', '-e', sha + '^{commit}'); } catch { git('fetch', '--depth=1', 'origin', sha); }
  execFileSync('tar', ['-x', '-C', dir], {input: git('archive', sha, path)});
  return join(dir, path);
}
const dirs = [];
process.on('exit', () => dirs.forEach((dir) => rmSync(dir, {recursive: true, force: true})));
export function temp() {
  const dir = mkdtempSync(join(tmpdir(), 'pokeranch-field-c-'));
  dirs.push(dir);
  return dir;
}

const coreDir = checkout(D01, temp());
export const core = await import(pathToFileURL(join(coreDir, 'index.js')));
export const definition = JSON.parse(readFileSync(join(coreDir, 'fixtures/ilha-farol.json'), 'utf8'));
export const UIS = [];
for (const ui of D03) {
  const {mountQuestUI} = await import(pathToFileURL(join(checkout(ui, temp()), 'quest-ui.js')));
  UIS.push({...ui, mountQuestUI});
}
