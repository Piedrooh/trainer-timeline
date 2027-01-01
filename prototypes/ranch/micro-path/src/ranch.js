/* Lê uma cena de tools/reserva.json e monta o oráculo com as regras de chão do motor atual: a máscara de obstáculos,
   a água funda (a rasa não barra) e, para quem anda na lava, a máscara dela. Só leitura. */
import {need} from './common.js';
import {createMaskOracle} from './oracle-mask.js';

function bits(text, n) {
  const raw = atob(text);
  need(raw.length * 8 >= n, 'bad-mask');
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (raw.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  return out;
}

export function ranchOracle(scene) {
  const m = scene?.m;
  need(m && typeof m.b === 'string' && typeof m.a === 'string', 'bad-scene', 'faltam as máscaras de chão e água');
  const n = m.mw * m.mh;
  need(m.mw * m.g === scene.w && m.mh * m.g === scene.h, 'bad-scene', 'máscara de outro tamanho');
  const solid = bits(m.b, n);
  const deep = m.f ? bits(m.f, n) : scene.rasa ? null : bits(m.a, n);
  const lava = m.l ? bits(m.l, n) : null;
  const walk = new Uint8Array(n);
  const overLava = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    walk[i] = solid[i] | (deep ? deep[i] : 0);
    overLava[i] = (solid[i] && !(lava && lava[i]) ? 1 : 0) | (deep ? deep[i] : 0);
  }
  return createMaskOracle({width: scene.w, height: scene.h, cell: m.g, layers: {walk, lava: overLava}});
}
