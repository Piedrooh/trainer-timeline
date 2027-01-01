/* Versões aprovadas, lidas do git pelo SHA para uma pasta temporária que some no fim. Nada delas entra nesta branch.
   Se o commit não estiver no clone, é buscado no origin. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const APPROVED = {
  storyB: {sha: '4ed9506b89ee3d911ae4fc08d82425a645a57875', path: 'prototypes/story/progression'},
  d01: {sha: 'f73045ad851c20696aa9008383534a79f467a6a8', path: 'prototypes/ilha/core'},
  d03: {sha: 'da066c5db9c23f4d90480a356ffabc568f3c69f7', path: 'prototypes/ilha/ui'},
  fieldB: {sha: 'dcd9f3a7be309682d9efd9efe8f80d5889278ecb', path: 'prototypes/ranger-field/motion'},
  fieldC: {sha: '9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a', path: 'prototypes/ranger-field/host'}
};
const cwd = fileURLToPath(new URL('.', import.meta.url)), base = mkdtempSync(join(tmpdir(), 'pokeranch-story-c-'));
const git = (...args) => execFileSync('git', args, {cwd, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']});
const repo = git('rev-parse', '--show-toplevel').toString().trim();
process.on('exit', () => rmSync(base, {recursive: true, force: true}));

const has = (sha) => { try { git('cat-file', '-e', sha + '^{commit}'); return true; } catch { return false; } };
/* os arquivos de teste rodam em processos separados, e dois `fetch` ao mesmo tempo no mesmo clone se atrapalham: quem perde espera e olha de novo */
function bring(sha) {
  for (let left = 40; !has(sha); left--) {
    try { git('fetch', '--depth=1', 'origin', sha); } catch (error) {
      if (!left) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300 + Math.random() * 700);
    }
  }
}

const ready = new Map();
export function folder(name) {
  if (!ready.has(name)) {
    const {sha, path} = APPROVED[name];
    bring(sha);
    /* sem as telas paradas da D03, que são grandes e não servem aqui */
    execFileSync('tar', ['-x', '-C', base, '--exclude=preview'], {input: git('-C', repo, 'archive', sha, path)});
    ready.set(name, join(base, path));
  }
  return ready.get(name);
}
export const load = (name, file = 'index.js') => import(pathToFileURL(join(folder(name), file)));
export const json = (name, file) => JSON.parse(readFileSync(join(folder(name), file), 'utf8'));
