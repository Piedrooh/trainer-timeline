/* Base de comparação: a busca que o rancho usa hoje, recortada de tools/tt.js na hora de rodar e só para leitura.
   Nada dela está copiado nesta pasta. Se o motor mudar de forma, o recorte falha com erro claro em vez de comparar outra coisa. */
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const source = readFileSync(join(ROOT, 'tools/tt.js'), 'utf8');
export const reserve = JSON.parse(readFileSync(join(ROOT, 'tools/reserva.json'), 'utf8'));

function between(from, to) {
  const a = source.indexOf(from);
  const b = source.indexOf(to, a);
  if (a < 0 || b < 0 || source.indexOf(from, a + 1) >= 0) throw new Error('tools/tt.js mudou: não achei "' + from + '"');
  return source.slice(a, b);
}
const feet = between('  function chao(cx,cy)', '  function soltaPreso(W)');
const search = between('  /* lugar livre mais perto de um ponto', '  /* centro do Dojo é da luta');
const straight = between('  function reto(W,x0,y0,x1,y1)', '  /* rota até ficar ao lado');

/* Motor de uma cena. `count` liga a contagem de casas abertas e de testes de chão, que custa tempo; a medida de tempo roda sem ela. */
export function engineFor(name, {count = false} = {}) {
  const C = reserve.cenas[name];
  const bytes = (t) => Uint8Array.from(Buffer.from(t, 'base64'));
  const MB = bytes(C.m.b);
  const MA = bytes(C.m.a);
  const MF = C.m.f ? bytes(C.m.f) : C.rasa ? null : MA;
  const ML = C.m.l ? bytes(C.m.l) : null;
  let code = feet + search + straight;
  if (count) {
    if (!code.includes('fe[c]=se;visto++;') || !code.includes('function pode(W,px,py){')) throw new Error('tools/tt.js mudou: contagem');
    code = code.replace('fe[c]=se;visto++;', 'fe[c]=se;visto++;OPS.cells++;').replace('function pode(W,px,py){', 'function pode(W,px,py){OPS.stands++;');
  }
  const ops = {cells: 0, stands: 0};
  const make = new Function('D', 'C', 'MK', 'MB', 'MA', 'MF', 'ML', 'T', 'ws', 'sceneSerial', 'je', 'naBoca', 'navega', 'OPS', 'performance',
    code + ';return {pode:pode,busca:busca,reto:reto,vaga:vaga};');
  const api = make({w: C.w, h: C.h, nado: null}, C, C.m, MB, MA, MF, ML, reserve.t, [], 1, () => ({d: 1}), () => false, () => false, ops, performance);
  return {...api, ops, scene: C};
}
export const residentBody = (width) => ({r: Math.max(4, width * 0.32), h: Math.max(22, width * 0.95)});
export const scenes = Object.keys(reserve.cenas);
