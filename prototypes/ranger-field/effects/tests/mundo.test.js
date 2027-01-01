/* O mundo de prova da FIELD-E, andado pela FIELD-B e com a fila da FIELD-A. Os três são os de verdade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createFieldEffects, createRenderBridge, inputsFromMotion, orderItems, planFromMap, riseAt, rulesFromWorld, shadeZone} from '../index.js';
import {catalog, effectsImage} from './atlas-sintetico.js';
import {freeze, profiles} from './apoio.js';
import {checkout} from './deps.js';
import {Soft} from './tela.js';

const [e, b, a] = [await checkout('e'), await checkout('b'), await checkout('a', {hooked: true})];
const E = await e.load('index.js'), B = await b.load('index.js'), A = await a.load('index.js');
const world = E.loadWorld(e.at('fixtures/mundo-prova/mundo.json')), [vale] = world.maps;
/* o mundo de prova usa folhas pintadas; aqui a grama alta passa a ligar o efeito no pé, e o plano de folhas sai */
const bush = structuredClone(world); bush.world.terrain.tallGrass = {...bush.world.terrain.tallGrass, cover: 'foot-effect', coverEffect: 'moita'};
for (const m of bush.maps) for (const g of m.planeGroups) g.planes = g.planes.filter((p) => p.role !== 'strips');
freeze(bush);
const who = {trainer: 'pessoa', companion: 'pequeno'};

test('regras saem do terreno da FIELD-E, sem a velocidade', () => {
  const r = rulesFromWorld(bush.world); assert.deepEqual(r.tallGrass, {cover: 'foot-effect', coverEffect: 'moita', stepEffect: 'folhas'});
  assert.deepEqual([r.shallowWater.submerge, r.deepWater.submerge, r.ground.submerge], ['legs', 'body', undefined]);
  assert.ok(Object.values(r).every((q) => !('speed' in q))); assert.doesNotThrow(() => createFieldEffects({catalog, rules: r, profiles}));
  assert.equal(rulesFromWorld(world.world).tallGrass.cover, 'strips');
});

test('zona de sombra: as mesmas células do mapa, e fora dele é claro', () => {
  const z = shadeZone(vale); let n = 0; vale.actorShade.rows.forEach((r, cy) => [...r].forEach((ch, cx) => { for (const [i, j] of [[0, 0], [15.99, 15.99]]) assert.equal(z(cx * 16 + i, cy * 16 + j), ch === 's'); n += ch === 's'; }));
  assert.ok(n > 0); assert.equal(z(-1, 5), false); assert.equal(z(5, 9999), false); assert.equal(shadeZone({cellSize: 16})(5, 5), false);
});

test('altura pintada segue a escada sem degrau', () => { assert.equal(riseAt(vale, 0), 0); assert.equal(riseAt(vale, 8), 16); assert.equal(riseAt(vale, 16), 32); assert.throws(() => riseAt(vale, 99), {code: 'bad-height'}); });

/** Anda pelo vale: sobe a escada, desce, entra na grama alta e na água. */
function trip(effects) {
  const {maps, start, player, companion, terrain, blockers} = E.exportMotion(bush), f = B.createField({maps, start: {mapId: 'vale-prova', x: 352, y: 160, direction: 4}, player, companion, terrain, abilities: ['mergulho', 'corte']});
  for (const q of blockers) f.setBlocker(q.id, q.rect, q.mapId);
  const legs = [[0, -1, 120], [-1, 0, 40], [1, 0, 40], [0, 1, 130], [-1, 0, 210], [0, 1, 80], [1, 0, 260], [0, -1, 30], [1, 1, 80], [-1, -1, 40]], out = [], fx = effects && createFieldEffects({catalog, rules: rulesFromWorld(bush.world), profiles}), see = typeof effects === 'function' ? effects(fx) : null; let t = 0;
  for (const [dx, dy, n] of legs) for (let k = 0; k < n; k++) {
    f.tick(1 / 60, {dx, dy}); const s = freeze(f.snapshotView());
    if (s.mapId !== vale.id) return out;
    const v = fx && fx.update({mapId: s.mapId, time: t++ * 1000 / 60, actors: inputsFromMotion(s, {map: bush.maps[0], profiles: who})}); out.push({s, v});
    if (see) see(s, v, out.length - 1);
  }
  return out;
}

test('a física não muda com os efeitos ligados, quadro a quadro, e a cobertura sempre bate com o material da FIELD-B', () => {
  const off = trip(false), on = trip(true), met = new Set(), seen = new Set(), levels = new Set(); assert.deepEqual(on.map((q) => q.s), off.map((q) => q.s)); assert.ok(on.length > 600, String(on.length));
  for (const {s, v} of on) for (const q of [s.actor, ...s.actors]) { const c = v.actors.get(q.id).cover; met.add(q.material); levels.add(q.level); assert.equal(c?.kind ?? null, {tallGrass: 'foot-effect', shallowWater: 'waterline', deepWater: 'waterline'}[q.material] ?? null); for (const p of v.steps) seen.add(p.effect); }
  assert.ok(['tallGrass', 'shallowWater', 'stairs', 'deepWater'].every((m) => met.has(m)), [...met].join()); assert.deepEqual([...seen].sort(), ['folhas', 'poeira', 'respingo']); assert.deepEqual([...levels].sort(), [0, 1]);
  console.log(`    passeio: ${on.length} quadros, materiais ${[...met].join(', ')}`);
});

test('na FIELD-A: com um grupo de planos a fila é a mesma dela; o ator e o efeito de passo têm a mesma profundidade do chão', () => {
  const r = E.exportRender(bush), map = r.maps[0], atlas = E.measureAtlas(bush.art), plan = planFromMap(bush.maps[0]); let steps = 0;
  const open = (effects) => createRenderBridge({effects, map, plan, image: new Soft(64, 4096), effectsImage: effectsImage(), createCanvas: (w, h) => new Soft(w, h)}), sprites = {trainer: 'treinador', companion: 'companheiro'}, view = {x: 0, y: 0, w: map.width, h: map.height};
  trip((fx) => { const bridge = open(fx); return (s, v, k) => {
    if (k % 6) return; const plain = A.buildDrawList({map, atlas, state: s, view, sprites}), list = A.buildDrawList({map, atlas, state: s, view, sprites, extra: bridge.frame(v)});
    const fixed = (l) => l.filter((i) => i.kind !== 'step' && i.kind !== 'surface').map((i) => i.id);   /* o tampo é cortado em mais fatias quando há mais o que cobrir */
    assert.deepEqual(fixed(list), fixed(plain)); assert.deepEqual(orderItems(plain, plan).map((i) => i.id), plain.map((i) => i.id));
    for (const p of list.filter((i) => i.kind === 'step')) { steps++; assert.ok(Math.abs(p.depth - A.groundDepth(map, p.level, p.x, p.y)) <= 4, p.id + ' ' + p.depth); }
  }; });
  assert.ok(steps > 100);
  assert.ok(!E.exportRender(bush).issues.some((i) => i.code === 'no-draw-override') && E.exportRender(bush).issues.some((i) => i.code === 'no-foot-effect'));
});

test('folha pintada e efeito no pé juntos são recusados no encaixe, e exceção de ordem vem do mapa', () => {
  const both = E.exportRender(world).maps[0];
  assert.throws(() => createRenderBridge({effects: createFieldEffects({catalog, rules: rulesFromWorld(bush.world), profiles}), map: both, image: {}, effectsImage: {}, createCanvas: () => null}), {code: 'double-cover'});
  const m = structuredClone(vale); m.entities[0].drawAs = 'above-over'; assert.deepEqual(planFromMap(m).above, [m.entities[0].id]); m.planeGroups[0].planes[0].band = 'teto'; assert.throws(() => planFromMap(m), {code: 'bad-band'});
});
