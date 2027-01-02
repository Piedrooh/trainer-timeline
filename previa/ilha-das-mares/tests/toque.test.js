import test from 'node:test';
import assert from 'node:assert/strict';
import {DIR, novo, sorteio} from './apoio.js';
import {criaToque} from '../src/toque.js';

for (const semente of [3, 5, 8]) test('toque ' + semente + ': de qualquer ponto em que o treinador para, o toque leva de volta ao píer', () => {
  const c = novo({companheiro: false}), q = criaToque(c), r = sorteio(semente), t0 = Date.now(); let t = 0, presos = 0, n = 0, d = DIR[4];
  c.vai({mapId: 'ilha', x: 862, y: 1560});
  for (let i = 0; i < 60 * 400 && Date.now() - t0 < 15000; i++) {
    if (i % 25 === 0) d = DIR[Math.floor(r() * 8)];
    c.anda(1 / 60, d[0] / Math.hypot(...d), d[1] / Math.hypot(...d)); t += 1000 / 60; q.anota();
    if (i % 60) continue;
    n++; if (c.vista().mapId !== 'ilha') break;
    if (c.campo.moveTo({x: 862, y: 1580}).ok) { c.campo.cancelMove(); continue; }
    presos++; let foi = q.vai({x: 862, y: 1580}, t);
    for (let k = 0; k < 170 && !foi; k++) { const [x, y] = q.passo(t); c.anda(1 / 60, x, y); t += 1000 / 60; const b = c.vista().actor; foi = !!c.campo.status().route || Math.hypot(b.x - 862, b.y - 1580) < 8; }
    const a = c.vista().actor; assert.ok(foi, 'preso em ' + a.x.toFixed(1) + ', ' + a.y.toFixed(1)); q.para();
  }
  assert.ok(presos > 0 && n > 100, 'o passeio não passou por nenhuma quina apertada: ' + presos + ' de ' + n);
});

test('alvos: só o píer vale a partir da célula ao lado; nenhum outro alvo responde através de parede', () => {
  const c = novo({companheiro: false});
  for (const m of c.mundo.maps) for (const e of m.entities.filter((q) => q.role === 'target' && q.kind !== 'pier' && !/^ancora/.test(q.kind) && q.id !== 'saida-norte-fechada')) for (let k = 0; k < 8; k++) {
    const x = e.x + Math.cos(k * Math.PI / 4) * 30, y = e.y + Math.sin(k * Math.PI / 4) * 30;
    if (c.vai({mapId: m.id, x, y})) continue;
    const a = c.vista().actor, g = c.alvo();
    if (g && g.kind !== 'pier') assert.ok(c.campo.clearInteractionPath({mapId: m.id, from: {x: a.x, y: a.y, level: a.level}, to: {x: g.x, y: g.y, level: g.level}, targetId: g.id}), g.id);
  }
});
