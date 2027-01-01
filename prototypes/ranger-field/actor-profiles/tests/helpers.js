/* Lê o site e os módulos vizinhos só para conferir. FIELD-B e FIELD-D entram pelo SHA fixado, numa pasta temporária. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createCatalog} from '../index.js';

export const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
export const text = (p) => readFileSync(join(ROOT, p), 'utf8');
export const json = (p) => JSON.parse(text(p));

export const PINNED = {
  motion: {sha: 'dcd9f3a7be309682d9efd9efe8f80d5889278ecb', path: 'prototypes/ranger-field/motion'},
  geometry: {sha: 'bd495a21366ce64e801298065b560247c5d8a986', path: 'prototypes/ranger-field/geometry'}
};

export const siteData = () => ({bodies: json('prototypes/ranger-field/actor-profiles/data/bodies.json'), species: json('especies.json'),
  singles: json('avulsas.json'), swim: json('tools/nado.json').dex});
export const catalog = (options) => createCatalog(siteData(), options);

/* Devolve um carregador de arquivos do módulo fixado, ou null se o SHA não estiver neste clone. */
export function pinned(name) {
  const {sha, path} = PINNED[name];
  const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], {stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26});
  try {
    git('cat-file', '-e', sha + '^{commit}');
  } catch {
    return null;
  }
  const dir = mkdtempSync(join(tmpdir(), 'field-h-'));
  process.on('exit', () => rmSync(dir, {recursive: true, force: true}));
  execFileSync('tar', ['-x', '-C', dir], {input: git('archive', '--format=tar', sha, path)});
  return {load: (f) => import(pathToFileURL(join(dir, path, f)).href), json: (f) => JSON.parse(readFileSync(join(dir, path, f), 'utf8'))};
}
export const needs = (...mods) => (mods.every(Boolean) ? {} : {skip: 'faltam os SHAs da FIELD-B ou da FIELD-D: rode git fetch origin duet/ranger-field-motion duet/ranger-field-geometry'});

/* Trecho do tt.js do site, avaliado sozinho: o teste compara com a conta do jogo, não com uma cópia. */
export const TT = text('tools/tt.js');
export function slice(from, to) {
  const a = TT.indexOf(from);
  const b = TT.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('trecho não achado no tt.js: ' + from);
  return TT.slice(a, b);
}
export const gameRuler = new Function(slice('function ttTamK(', 'var TT_ESP=') + ';return ttTamK;')();
export const gameGroundFlyers = new Function(slice('var NAOVOA={', 'if(+p.dex===145') + ';return NAOVOA;')();

/* Passagens entre habitats com a função e os mapas do site. */
export function gameTrails() {
  const D = json('tools/reserva.json');
  const code = slice('var PERFIS =', '  var camasAtuais={};');
  const g = new Function('D', 'T', 'atob', code + ';return {graph:worldGraph,can:canTravelV3};')(D, D.t, (s) => Buffer.from(s, 'base64').toString('latin1'));
  return {pairs: Object.keys(g.graph).flatMap((a) => g.graph[a].map((b) => [a, b])), can: g.can};
}
export function gameEngine() {
  return new Function(text('tools/ranch-v3-engine.js') + ';return RanchV3;')();
}
