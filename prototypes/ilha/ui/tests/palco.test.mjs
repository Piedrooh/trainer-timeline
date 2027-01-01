/* Confere o palco da prévia: dá para andar de onde se chega até cada alvo e cada passagem.
     node --test prototypes/ilha/ui/tests/palco.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPalco, CENAS} from '../mocks/palco.js';
import {createMockHost, ALVOS} from '../mocks/host.js';

let quadro; const ouve = {};
const nada = new Proxy(() => {}, {get: (_, k) => k === 'measureText' ? () => ({width: 20}) : k === 'createRadialGradient' ? () => ({addColorStop() {}}) : () => {}, set: () => true});
Object.assign(globalThis, {Image: class { complete = true; naturalWidth = 1; }, devicePixelRatio: 1, requestAnimationFrame: f => { quadro = f; return 1; }, cancelAnimationFrame() {}, matchMedia: () => ({matches: true}), addEventListener(t, f) { ouve[t] = f; }});
const monta = () => createPalco({getContext: () => nada, getBoundingClientRect: () => ({left: 0, top: 0, width: 390, height: 844}), addEventListener() {}}, {host: createMockHost({onView() {}}), livre: () => true});

test('todo alvo e toda passagem se alcançam a pé, e toda chegada cai em chão livre', () => {
  const p = monta(), vistos = new Set();
  for (const [mapa, c] of Object.entries(CENAS)) {
    p.vai(mapa); const chegadas = [c.nasce, ...Object.values(CENAS).flatMap(o => o.saidas.filter(s => s.para === mapa).map(s => s.chega))];
    for (const ini of chegadas) {
      assert(p.pode(...ini), mapa + ' chegada ' + ini); const ja = new Set([ini.join()]), fila = [ini];
      while (fila.length) { const [x, y] = fila.pop(); for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const k = [x + a, y + b]; if (!ja.has(k.join()) && p.pode(...k)) { ja.add(k.join()); fila.push(k); } } }
      const chao = [...ja].map(k => k.split(',').map(Number));
      for (const a of c.alvos) { assert(chao.some(([x, y]) => Math.hypot(a.x - x, a.y - y) < 28), mapa + ' alvo ' + a.id); vistos.add(a.id); }
      for (const s of c.saidas) assert(chao.some(([x, y]) => x >= s.area[0] && x <= s.area[2] && y >= s.area[1] && y <= s.area[3]), mapa + ' passagem para ' + s.para);
    }
  }
  assert.deepEqual([...vistos].sort(), Object.keys(ALVOS).sort()); p.destroy();
});

test('R1.4 tecla presa não volta a andar sozinha depois de uma conversa', () => {
  const p = monta(); let t = 1000; const anda = () => { const a = p.onde().x; for (let i = 0; i < 10; i++) quadro(t += 16); return p.onde().x - a; }, tecla = (tipo, repeat = false) => ouve[tipo]({code: 'KeyD', repeat, preventDefault() {}});
  quadro(t); tecla('keydown'); assert(anda() > 0); p.para(); assert.equal(anda(), 0); tecla('keydown', true); assert.equal(anda(), 0, 'a repetição da tecla presa não conta'); tecla('keyup'); tecla('keydown'); assert(anda() > 0); p.destroy();
});
