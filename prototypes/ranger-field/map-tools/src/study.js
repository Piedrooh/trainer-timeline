/* Lê FIELD-A, B, C, D, G e a STORY-C do git, pelo SHA, para uma pasta temporária que some no fim. Nada delas fica nesta branch. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {TARGETS} from './export.js';

const here = fileURLToPath(new URL('.', import.meta.url));

/* Num clone novo, dois arquivos de teste buscam ao mesmo tempo, e o git só deixa um por vez. Quem perde espera e olha de novo. */
async function bring(git, sha) {
  for (let left = 8; ; left--) {
    try { git('cat-file', '-e', sha + '^{commit}'); return; } catch { /* ainda não está aqui */ }
    try { git('fetch', '--quiet', '--depth=1', 'origin', sha); return; } catch (e) {
      if (!left || !/\.lock|shallow file has changed/.test(String(e.stderr))) throw e;
      await new Promise((r) => setTimeout(r, 250 + Math.random() * 500));
    }
  }
}

/* Devolve {a, b, c, d, g, s}: os módulos e as fixtures próprias de cada um. Lança se o commit não estiver ao alcance. */
export async function openStudy() {
  const git = (...args) => execFileSync('git', args, {cwd: here, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']});
  const root = git('rev-parse', '--show-toplevel').toString().trim();
  const dir = mkdtempSync(join(tmpdir(), 'pokeranch-field-e-'));
  process.on('exit', () => rmSync(dir, {recursive: true, force: true}));
  for (const {sha, path} of Object.values(TARGETS)) {
    await bring(git, sha);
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
    d: await load('d', 'index.js'),
    /* A ponte pede moveBody e overlapsSolid, que a FIELD-B-R2 ainda não exporta no index dela. */
    g: {...await load('g', 'index.js'), motion: {...await load('b', 'index.js'), ...await load('b', 'src/collision.js')}},
    s: {...await load('s', 'src/script.js'), ...await load('s', 'content/teste.js'), catalog: json('s', 'fixtures/campanha-host.json')}
  };
}
