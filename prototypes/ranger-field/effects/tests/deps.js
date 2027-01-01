/* FIELD-A, B e E de verdade, lidas do git pelo SHA para uma pasta temporária que some no fim. Nenhum código delas fica nesta branch.
   O encaixe da FIELD-A é aplicado só nessa cópia. */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const PINS = Object.freeze({
  a: ['fea51fc9676c3e990edfab9708af413e5ede926a', 'prototypes/ranger-field/render'],
  b: ['dcd9f3a7be309682d9efd9efe8f80d5889278ecb', 'prototypes/ranger-field/motion'],
  e: ['5b5407130ab129ebd15a1f30ac2f069db5236446', 'prototypes/ranger-field/map-tools'],
});
const here = fileURLToPath(new URL('.', import.meta.url)), patch = fileURLToPath(new URL('../hook/field-a.patch', import.meta.url));
const git = (args, o = {}) => execFileSync('git', args, {cwd: here, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], ...o});

/* dois arquivos de teste podem buscar ao mesmo tempo num clone novo, e o git só deixa um por vez */
async function bring(sha) {
  for (let left = 8; ; left--) {
    try { git(['cat-file', '-e', sha + '^{commit}']); return; } catch { /* ainda não está aqui */ }
    try { git(['fetch', '--quiet', '--depth=1', 'origin', sha]); return; } catch (e) {
      if (!left || !/\.lock|shallow file has changed/.test(String(e.stderr))) throw e;
      await new Promise((r) => setTimeout(r, 300 + 100 * left));
    }
  }
}

/** Pasta com o módulo pedido. `hooked` aplica o encaixe da FIELD-A. */
export async function checkout(name, {hooked = false} = {}) {
  const [sha, path] = PINS[name]; await bring(sha);
  const dir = fs.mkdtempSync(join(tmpdir(), 'pokeranch-field-f-')); process.on('exit', () => fs.rmSync(dir, {recursive: true, force: true}));
  const root = git(['rev-parse', '--show-toplevel']).toString().trim();
  execFileSync('tar', ['-x', '-C', dir], {input: git(['archive', sha, path, ':(exclude)*/preview/imagens/*'], {cwd: root})});
  if (hooked) git(['apply', '--whitespace=nowarn', patch], {cwd: dir, env: {...process.env, GIT_CEILING_DIRECTORIES: tmpdir()}});
  const at = (f) => join(dir, path, f);
  return {at, load: (f) => import(pathToFileURL(at(f)).href), json: (f) => JSON.parse(fs.readFileSync(at(f), 'utf8'))};
}
