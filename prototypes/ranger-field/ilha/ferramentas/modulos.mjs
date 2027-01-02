/* Junta os módulos aprovados, pelo SHA, numa pasta temporária, com os dois encaixes aplicados só na cópia. Nada deles entra nesta branch. */
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const P = 'prototypes/ranger-field/';
export const PINS = Object.freeze({
  render: {nome: 'FIELD-A-R1', sha: 'fea51fc9676c3e990edfab9708af413e5ede926a', path: P + 'render'},
  motion: {nome: 'FIELD-B-R2', sha: 'dcd9f3a7be309682d9efd9efe8f80d5889278ecb', path: P + 'motion'},
  geometry: {nome: 'FIELD-D-R1', sha: 'bd495a21366ce64e801298065b560247c5d8a986', path: P + 'geometry'},
  tools: {nome: 'FIELD-E-R5', sha: 'ad607617d28fcbaf375a8abf54882307b887e2ab', path: P + 'map-tools'},
  effects: {nome: 'FIELD-F-R2', sha: '4296d1dcf637966bf3efc3a36dda8a00b42d2473', path: P + 'effects'},
  bridge: {nome: 'FIELD-G-R2', sha: 'a3a4e5d7d350bee50cc7ca9b4577f879e5d6e1cb', path: P + 'geometry-bridge'},
});
/* Os encaixes que a FIELD-F e a FIELD-G propõem, como elas os entregam. */
const ENCAIXES = [P + 'effects/hook/field-a.patch', P + 'geometry-bridge/proposta/field-b-collider.patch'];

const aqui = fileURLToPath(new URL('.', import.meta.url));
const git = (cwd, args, more = {}) => execFileSync('git', args, {cwd, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'], ...more});

async function traz(sha) {
  for (let resta = 8; ; resta--) {
    try { git(aqui, ['cat-file', '-e', sha + '^{tree}']); return; } catch { /* ainda não está aqui */ }
    try { git(aqui, ['fetch', '--quiet', '--depth=1', 'origin', sha]); return; } catch (e) {
      if (!resta || !/\.lock|shallow file has changed/.test(String(e.stderr))) throw new Error('não achei o commit ' + sha + ': ' + e.stderr);
      await new Promise((r) => setTimeout(r, 250 + Math.random() * 500));
    }
  }
}

/** Monta a pasta. Sem `pasta`, usa uma temporária, que some no fim do processo. */
export async function montaModulos(pasta = null) {
  const dir = pasta ?? mkdtempSync(join(tmpdir(), 'ilha-modulos-'));
  if (!pasta) process.on('exit', () => rmSync(dir, {recursive: true, force: true}));
  const pronto = join(dir, 'pronto');
  if (!existsSync(pronto)) {
    mkdirSync(dir, {recursive: true});
    const raiz = git(aqui, ['rev-parse', '--show-toplevel']).toString().trim();
    for (const {sha, path} of Object.values(PINS)) { await traz(sha); execFileSync('tar', ['-x', '-C', dir], {input: git(raiz, ['archive', sha, path])}); }
    for (const f of ENCAIXES) git(dir, ['apply', '--whitespace=error', join(dir, f)], {env: {...process.env, GIT_CEILING_DIRECTORIES: join(dir, '..')}});
    /* A ponte pede duas funções que o index da FIELD-B não mostra. O validador da FIELD-E lê arquivo, e a página só precisa das saídas. */
    writeFileSync(join(dir, 'entrada.js'), [
      "export * as render from './" + PINS.render.path + "/index.js';", "export * as geometry from './" + PINS.geometry.path + "/index.js';",
      "export * as bridge from './" + PINS.bridge.path + "/index.js';", "export * as effects from './" + PINS.effects.path + "/index.js';",
      "export * as tools from './" + PINS.tools.path + "/src/export.js';", "export * as motion from './motion.js';", ''].join('\n'));
    writeFileSync(join(dir, 'motion.js'), "export * from './" + PINS.motion.path + "/index.js';\nexport {moveBody, overlapsSolid} from './" + PINS.motion.path + "/src/collision.js';\n");
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    writeFileSync(pronto, '');
  }
  return {dir, entrada: join(dir, 'entrada.js'), carrega: (f = 'entrada.js') => import(pathToFileURL(join(dir, f)).href), validador: () => import(pathToFileURL(join(dir, PINS.tools.path, 'index.js')).href)};
}
