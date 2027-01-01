/* Traz a FIELD-B-R2 e a FIELD-D-R1 do git, pelo SHA, para uma pasta temporária que some no fim.
   Nada delas fica nesta branch, e as branches delas não são tocadas. */
import {execFileSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const PINS = Object.freeze({
  motion: {sha: 'dcd9f3a7be309682d9efd9efe8f80d5889278ecb', path: 'prototypes/ranger-field/motion'},
  geometry: {sha: 'bd495a21366ce64e801298065b560247c5d8a986', path: 'prototypes/ranger-field/geometry'}
});
export const PATCH = fileURLToPath(new URL('../proposta/field-b-collider.patch', import.meta.url));

const here = fileURLToPath(new URL('.', import.meta.url));
const git = (cwd, ...args) => execFileSync('git', args, {cwd, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']});

/* Vários arquivos de teste podem buscar ao mesmo tempo, e o git só deixa um por vez: quem perde espera e olha de novo. */
async function bring(sha) {
  for (let left = 8; ; left--) {
    try { git(here, 'cat-file', '-e', sha + '^{tree}'); return; } catch { /* ainda não está aqui */ }
    try { git(here, 'fetch', '--quiet', '--depth=1', 'origin', sha); return; } catch (e) {
      if (!left || !/\.lock|shallow file has changed/.test(String(e.stderr))) throw new Error('não achei o commit ' + sha + ' no git: ' + e.stderr);
      await new Promise((r) => setTimeout(r, 250 + Math.random() * 500));
    }
  }
}

let ready = null;

/* {motion, hooked, geometry, dirs, fixture}. `motion` é a FIELD-B como foi entregue, mais as duas funções de colisão que
   o index dela não exporta; `hooked` é uma cópia com a proposta aplicada. */
export function loadDeps() {
  return (ready ??= (async () => {
    const root = git(here, 'rev-parse', '--show-toplevel').toString().trim();
    const dir = mkdtempSync(join(tmpdir(), 'pokeranch-field-g-'));
    process.on('exit', () => rmSync(dir, {recursive: true, force: true}));
    for (const {sha, path} of Object.values(PINS)) {
      await bring(sha);
      execFileSync('tar', ['-x', '-C', dir], {input: git(root, 'archive', sha, path)});
    }
    const dirs = {motion: join(dir, PINS.motion.path), geometry: join(dir, PINS.geometry.path), hooked: join(dir, 'hooked', PINS.motion.path)};
    cpSync(dirs.motion, dirs.hooked, {recursive: true});
    execFileSync('git', ['apply', '--whitespace=error', PATCH], {cwd: join(dir, 'hooked'), stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, GIT_CEILING_DIRECTORIES: dir}});
    const load = (base, file) => import(pathToFileURL(join(base, file)).href);
    const {moveBody, overlapsSolid} = await load(dirs.motion, 'src/collision.js');
    return {
      motion: {...await load(dirs.motion, 'index.js'), moveBody, overlapsSolid},
      hooked: await load(dirs.hooked, 'index.js'),
      geometry: await load(dirs.geometry, 'index.js'),
      dirs,
      fixture: (name) => JSON.parse(readFileSync(join(dirs.motion, 'fixtures', name + '.json'), 'utf8'))
    };
  })());
}
