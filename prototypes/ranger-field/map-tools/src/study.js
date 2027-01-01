/* Lê FIELD-A, B, C e a STORY-C do git, pelo SHA, para uma pasta temporária que some no fim. Nada delas fica nesta branch. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {TARGETS} from './export.js';

const here = fileURLToPath(new URL('.', import.meta.url));

/* Devolve {a, b, c, s}: os módulos e as fixtures próprias de cada um. Lança se o commit não estiver ao alcance. */
export async function openStudy() {
  const git = (...args) => execFileSync('git', args, {cwd: here, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']});
  const root = git('rev-parse', '--show-toplevel').toString().trim();
  const dir = mkdtempSync(join(tmpdir(), 'pokeranch-field-e-'));
  process.on('exit', () => rmSync(dir, {recursive: true, force: true}));
  for (const {sha, path} of Object.values(TARGETS)) {
    try { git('cat-file', '-e', sha + '^{commit}'); } catch { git('fetch', '--quiet', '--depth=1', 'origin', sha); }
    /* Sem as imagens da prévia: aqui só interessa o código e as fixtures. */
    const tar = execFileSync('git', ['archive', sha, path, ':(exclude)*/preview/*'], {cwd: root, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']});
    execFileSync('tar', ['-x', '-C', dir], {input: tar});
  }
  const at = (t, file) => join(dir, TARGETS[t].path, file);
  const load = (t, file) => import(pathToFileURL(at(t, file)).href);
  const json = (t, file) => JSON.parse(readFileSync(at(t, file), 'utf8'));
  return {
    a: {...await load('a', 'index.js'), fixture: json('a', 'fixtures/campo-prova.json')},
    b: {...await load('b', 'index.js'), fixture: json('b', 'fixtures/campo-prova.json')},
    c: {...await load('c', 'index.js'), ...await load('c', 'src/proximity.js'), ...await load('c', 'src/gate.js'), ...await load('c', 'mocks/world.js')},
    s: {...await load('s', 'src/script.js'), ...await load('s', 'content/teste.js'), catalog: json('s', 'fixtures/campanha-host.json')}
  };
}
