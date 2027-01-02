import test from 'node:test';
import assert from 'node:assert/strict';
import {alcance, areas, dado, DIR, mapa, naRampa, novo, RAIO, regua, sorteio} from './apoio.js';
import {criaGuia, ROTEIROS} from '../src/percurso.js';

/* Confere um passo: fora de parede, fora d'água, e andar só troca em cima de uma passagem. */
function fiscal(id, op) {
  const d = regua(id, op), m = mapa(id); let antes = null;
  return (v) => {
    const a = v.actor, k = d(a.x, a.y);
    assert.ok(k >= RAIO - .02, `${id} ${a.x.toFixed(2)},${a.y.toFixed(2)}: ${k.toFixed(3)} px da parede`);
    assert.notEqual(a.material, 'deepWater');
    if (antes && antes.level !== a.level) assert.ok(naRampa(m, a.x, a.y, 3), `${id}: trocou do andar ${antes.level} para o ${a.level} em ${a.x.toFixed(1)},${a.y.toFixed(1)}`);
    antes = {level: a.level};
  };
}

for (const nome of Object.keys(ROTEIROS)) test('percurso ' + nome + ', do píer ao píer', () => {
  const c = novo(), g = criaGuia(c, areas, ROTEIROS[nome]), portas = [], andares = new Set(), f = {}; let e = [], r, q = 0;
  do {
    r = g.passo(e); e = c.anda(1 / 60, 0, 0);
    for (const x of e) if (x.type === 'map-changed') { portas.push(x.doorId); f[x.to] = fiscal(x.to); }
    const v = c.vista(); (f[v.mapId] ??= fiscal(v.mapId))(v); if (v.mapId === 'ilha') andares.add(v.actor.level);
    assert.ok(++q < 60 * 400);
  } while (r === 'andando');
  assert.equal(r, 'fim', JSON.stringify(r));
  assert.deepEqual(portas, nome === 'principal' ? ['ilha-estacao', 'estacao-ilha', 'ilha-toca', 'toca-ilha'] : ['ilha-toca', 'toca-ilha', 'ilha-estacao', 'estacao-ilha']);
  assert.deepEqual([...andares].sort(), [0, 1, 2]);
  const v = c.vista(); assert.ok(Math.hypot(v.actor.x - 856, v.actor.y - 1672) < 12);
});

test('caminhadas sorteadas nas três cenas: nunca dentro de parede, nunca na água, andar só pela passagem', () => {
  for (const [id, x, y, n] of [['ilha', 856, 1664, 26], ['estacao', 272, 232, 6], ['toca', 185, 300, 10]]) {
    const todos = alcance(id, x, y);
    for (let s = 0; s < n; s++) {
      const r = sorteio(s * 977 + id.length), p = todos[Math.floor(r() * todos.length)], c = novo({inicio: {mapId: id, ...p}}), f = fiscal(id); let d = 0;
      assert.equal(c.recuperado, false);
      for (let t = 0; t < 60 * 40; t++) { if (t % 24 === 0) d = Math.floor(r() * 8); c.anda(1 / 60, ...DIR[d]); const v = c.vista(); if (v.mapId !== id) break; f(v); }
    }
  }
});

test('blocos de relevo: empurrando a beirada pelos quatro lados e pelas diagonais ninguém sobe nem desce', () => {
  const m = mapa('ilha'), todos = alcance('ilha', 856, 1664), nivel = (p) => +m.grids.level[p.y >> 4][p.x >> 4];
  const grade = new Map(); for (const p of todos) { const k = (p.x >> 6) + ',' + (p.y >> 6); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(p); }
  /* pontos com chão de outro andar a menos de 170 px, longe de passagem */
  const beira = todos.filter((p) => !naRampa(m, p.x, p.y, 90) && [-2, -1, 0, 1, 2].some((i) => [-2, -1, 0, 1, 2].some((j) => (grade.get(((p.x >> 6) + i) + ',' + ((p.y >> 6) + j)) ?? []).some((q) => nivel(q) !== nivel(p) && Math.hypot(q.x - p.x, q.y - p.y) < 170))));
  assert.ok(beira.length > 400, 'só ' + beira.length);
  const r = sorteio(7), d = regua('ilha'); let feitos = 0; const lados = new Set();
  for (let i = 0; i < 120; i++) {
    const p = beira[Math.floor(r() * beira.length)], c = novo({inicio: {mapId: 'ilha', ...p}, companheiro: false}), k = i % 8, antes = c.vista().actor.level;
    for (let t = 0; t < 75; t++) { c.anda(1 / 60, ...DIR[k]); const a = c.vista().actor; if (naRampa(m, a.x, a.y, 8)) break; assert.equal(a.level, antes, JSON.stringify(p)); assert.ok(d(a.x, a.y) >= RAIO - .02); }
    feitos++; lados.add(antes + ':' + k);
  }
  assert.ok(feitos === 120 && lados.size >= 20, [...lados].join(' '));
});

test('ninguém atravessa tronco, e as quinas deixam deslizar', () => {
  const {troncos} = dado('troncos'), todos = alcance('ilha', 856, 1664);
  for (const [x, y] of troncos) assert.ok(todos.every((p) => Math.hypot(p.x - x, p.y - y) >= 5), 'tronco ' + x + ',' + y);
  /* de encontro à parede da sede, na diagonal, o corpo segue andando para o lado */
  const c = novo({inicio: {mapId: 'ilha', x: 330, y: 846}, companheiro: false}), x0 = c.vista().actor.x;
  for (let t = 0; t < 30; t++) c.anda(1 / 60, 1, -1);
  assert.ok(c.vista().actor.x - x0 > 12);
});

test('portas: ida e volta guardam o lugar de cada uma', () => {
  for (const [mapId, x, y, dx, dy, para, vx, vy] of [['ilha', 1335, 205, 0, -1, 'estacao', 0, 1], ['ilha', 1352, 1215, 0, -1, 'toca', 0, -1]]) {
    const c = novo({inicio: {mapId, x, y}});
    for (let volta = 0; volta < 12; volta++) {
      let n = 0; while (c.vista().mapId === 'ilha' && n++ < 200) c.anda(1 / 60, dx, dy); assert.equal(c.vista().mapId, para);
      for (let t = 0; t < 30; t++) c.anda(1 / 60, 0, 0);
      n = 0; while (c.vista().mapId === para && n++ < 200) c.anda(1 / 60, vx, vy); assert.equal(c.vista().mapId, 'ilha');
      const a = c.vista().actor; assert.ok(Math.hypot(a.x - x, a.y - y) < 24, para + ': voltou em ' + a.x + ',' + a.y);
      for (let t = 0; t < 30; t++) c.anda(1 / 60, 0, 0);
    }
  }
});

test('saída norte: fechada sem a chave, aberta com ela, e quem ficou do outro lado volta', () => {
  const sobe = (c, n = 240) => { for (let t = 0; t < n; t++) c.anda(1 / 60, 0, -1); return c.vista().actor.y; };
  const c = novo({inicio: {mapId: 'ilha', x: 656, y: 130}}); assert.ok(sobe(c) > 60);
  assert.ok(c.setNorte(true)); assert.ok(sobe(c) < 16);
  assert.ok(c.setNorte(false)); for (let t = 0; t < 300; t++) c.anda(1 / 60, 0, 1);
  assert.ok(c.vista().actor.y > 120); assert.ok(sobe(c) > 60);
});

test('recuperação segura: posição impossível vira o ponto seguro mais perto, e a boa fica como está', () => {
  const d = regua('ilha');
  for (const p of [{mapId: 'ilha', x: 560, y: 740}, {mapId: 'ilha', x: 100, y: 1712}, {mapId: 'ilha', x: -50, y: 90}, {mapId: 'ilha', x: NaN, y: 3}, {mapId: 'nenhum', x: 1, y: 1}, {mapId: 'toca', x: 190, y: 640}, {mapId: 'estacao', x: 272, y: 190}, {mapId: 'ilha', x: 655, y: 20}]) {
    const c = novo({inicio: p}), v = c.vista(); assert.equal(c.recuperado, true, JSON.stringify(p)); assert.ok(regua(v.mapId)(v.actor.x, v.actor.y) >= RAIO);
  }
  const c = novo({inicio: {mapId: 'ilha', x: 1048, y: 488, direction: 2}}); assert.equal(c.recuperado, false); assert.equal(c.vista().actor.x, 1048);
  c.anda(1 / 60, 1, 0); c.destrava(); const a = c.vista().actor; assert.ok(d(a.x, a.y) >= RAIO);
});

test('alvos: cada um responde de perto e calado de longe', () => {
  for (const m of ['ilha', 'estacao', 'toca'].map(mapa)) for (const e of m.entities.filter((q) => q.id !== 'saida-norte-fechada')) {
    const c = novo({inicio: {mapId: m.id, x: e.x, y: e.y}, companheiro: false}); assert.equal(c.recuperado, false, e.id);
    assert.ok(c.alvo({ancoras: true}), e.id); if (!/^ancora/.test(e.kind)) assert.equal(c.alvo()?.id, e.id);
  }
  assert.equal(novo({inicio: {mapId: 'ilha', x: 568, y: 1224}}).alvo(), null);
  /* na ponta do píer o pé entra numa célula recortada, e o barco continua ao alcance */
  const c = novo({inicio: {mapId: 'ilha', x: 855, y: 1690}, companheiro: false}); for (let i = 0; i < 90; i++) c.anda(1 / 60, 0, 1);
  assert.ok(c.vista().actor.y > 1712); assert.equal(c.alvo()?.id, 'pier-embarque');
});

test('a grama alta vale só nas células pintadas e deixa o passo um pouco mais lento', () => {
  const m = mapa('ilha'), g = []; m.grids.material.forEach((l, y) => [...l].forEach((c, x) => c === 'g' && g.push([x, y])));
  assert.equal(g.length, 64);
  const [x, y] = g.find(([a, b]) => m.grids.material[b][a + 1] === 'g' && m.grids.collision[b][a] === '.' && m.grids.collision[b][a + 1] === '.');
  const c = novo({inicio: {mapId: 'ilha', x: x * 16 + 4, y: y * 16 + 10}, companheiro: false}); assert.equal(c.vista().actor.material, 'tallGrass');
  const x0 = c.vista().actor.x; for (let t = 0; t < 10; t++) c.anda(1 / 60, 1, 0);
  assert.ok(Math.abs(c.vista().actor.x - x0 - 96 * .85 / 6) < .5);
});

test('a praia vai até a água: dá para andar na areia toda e molhar o pé, sem parede invisível antes do mar', () => {
  const m = mapa('ilha');
  for (const x of [40, 120, 300, 480, 620, 760, 960, 1120, 1300, 1480, 1660, 1750]) {
    const c = novo({inicio: {mapId: 'ilha', x, y: 1630}, companheiro: false}); assert.equal(c.recuperado, false, 'areia em ' + x);
    for (let t = 0; t < 120; t++) c.anda(1 / 60, 0, 1);
    const a = c.vista().actor; assert.equal(a.material, 'shallowWater', x + ': parou em ' + a.x + ',' + a.y + ', em ' + a.material);
  }
  assert.equal(m.access.deepWater, 'mergulho');
});

test('atrás de copa de árvore solta o caminho é aberto: só o tronco e a moita barram; a frente da sede é livre', () => {
  for (const [x, y, ate] of [[1104, 262, 345], [1060, 262, 340], [1210, 285, 370], [1240, 285, 370], [815, 985, 1060]]) {
    const c = novo({inicio: {mapId: 'ilha', x, y, direction: 0}}); assert.equal(c.recuperado, false, x + ',' + y);
    for (let i = 0; i < 90; i++) c.anda(1 / 60, 0, 1); assert.ok(c.vista().actor.y >= ate, x + ': parou em ' + c.vista().actor.y);
  }
  const s = novo({inicio: {mapId: 'ilha', x: 290, y: 850, direction: 2}}); assert.equal(s.recuperado, false);
  for (let i = 0; i < 120; i++) s.anda(1 / 60, 1, 0); assert.ok(s.vista().actor.x > 450, 'frente da sede: ' + s.vista().actor.x);
});

test('a chegada é em cima do píer, com o embarque ao alcance descendo reto', () => {
  const c = novo(), v = c.vista().actor; assert.ok(v.x >= 842 && v.x <= 868 && v.y < 1640, v.x + ',' + v.y); assert.notEqual(v.material, 'shallowWater');
  for (let i = 0; i < 60; i++) c.anda(1 / 60, 0, 1);
  assert.equal(c.alvo()?.id, 'pier-embarque');
});
