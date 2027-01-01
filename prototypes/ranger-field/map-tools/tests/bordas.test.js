/* Contas de borda: o último pixel, a última célula, o vão justo. É onde um validador erra sem ninguém notar. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {lineHits, overlap, polygonHitsBox, polygonProblem} from '../src/geometry.js';
import {buildModel, inBox} from '../src/model.js';
import {createReach} from '../src/reach.js';
import {checkWorld, buildPlaces} from '../src/check-world.js';
import {fresh} from './helpers.js';

const WORLD = {...fresh().world, quests: []};
/* Mapa só de física, desenhado em letras: # sólido, . chão, ~ água funda, 1 andar de cima, / escada que sobe para o norte. */
function tiny(lines, more = {}) {
  const grid = (f) => lines.map((l) => [...l].map(f).join(''));
  const stairs = [];
  lines.forEach((l, cy) => [...l].forEach((ch, cx) => { if (ch === '/' && lines[cy - 1]?.[cx] !== '/') stairs.push({id: 'e' + cx, kind: 'ramp', up: 'N', from: 0, to: 1, cell: {cx, cy, cw: 1, ch: lines.slice(cy).findIndex((q) => q[cx] !== '/')}}); }));
  const map = {id: 'mini', width: lines[0].length * 16, height: lines.length * 16,
    grids: {collision: grid((c) => (c === '#' ? '#' : '.')), level: grid((c) => (c === '1' ? '1' : '0')), material: grid((c) => (c === '~' ? 'f' : 'g')), materialLegend: {g: 'ground', f: 'deepWater'}},
    access: {deepWater: 'mergulho'}, stairs, entities: [], doors: [], safePoints: [], ...more};
  const model = buildModel(map);
  const reach = createReach(model, WORLD);
  const from = (p, abilities = []) => { const seen = reach.blank(); reach.flood(seen, p, reach.bitsOf(abilities)); return seen; };
  return {map, model, reach, from};
}
const can = (t, a, b, abilities = []) => t.reach.reached(t.from(a, abilities), b, t.reach.bitsOf(abilities));
const SE = {x: 8, y: 8};

test('a base cabe encostada nas quatro beiradas do mapa, e nem um tico além', () => {
  const t = tiny(['...', '...', '...']);
  /* Base: 5 para cada lado, 4 para cima e 2 para baixo. Mapa de 48 × 48. */
  for (const [x, y] of [[5, 20], [43, 20], [20, 4], [20, 46]]) assert.equal(t.reach.fits({x, y}, 0), true, x + ',' + y);
  for (const [x, y] of [[4.9, 20], [43.1, 20], [20, 3.9], [20, 46.1], [-5, 20], [20, 60]]) assert.equal(t.reach.fits({x, y}, 0), false, x + ',' + y);
  assert.ok(can(t, SE, {x: 43, y: 46}));
});

test('contra parede, água e corpo: encostar cabe, entrar não', () => {
  const t = tiny(['...', '.#.', '..~'], {entities: [{id: 'caixa', solid: {x: 33, y: 20, w: 6, h: 6}}]});
  for (const [x, y] of [[11, 24], [20, 14], [20, 36]]) assert.equal(t.reach.fits({x, y}, 0), true, x + ',' + y);
  for (const [x, y] of [[11.1, 24], [20, 14.1], [20, 35.9]]) assert.equal(t.reach.fits({x, y}, 0), false, x + ',' + y);
  assert.equal(t.reach.fits({x: 40, y: 40}, 0), false);
  assert.equal(t.reach.fits({x: 40, y: 40}, t.reach.all), true);
  assert.equal(t.reach.fits({x: 36, y: 24}, t.reach.all), false);
  assert.equal(t.reach.fits({x: 38, y: 30}, t.reach.all), true);
});

test('corredor de uma célula passa nos dois sentidos; quina com quina, não', () => {
  assert.ok(can(tiny(['.#.', '...', '.#.']), {x: 8, y: 24}, {x: 40, y: 24}));
  assert.ok(can(tiny(['...', '#.#', '...']), {x: 24, y: 8}, {x: 24, y: 40}));
  const corner = tiny(['.#', '#.']);
  assert.equal(can(corner, SE, {x: 24, y: 24}), false);
});

test('andares: penhasco fecha dos quatro lados e a escada abre só pelas pontas', () => {
  const t = tiny(['.....', '.111.', '.111.', '../..', '../..', '.....']);
  assert.equal(t.map.stairs.length, 1);
  for (const [x, y] of [[40, 8], [8, 24], [72, 24], [24, 56]]) assert.ok(can(t, SE, {x, y}), x + ',' + y);
  assert.ok(can(t, SE, {x: 40, y: 24}));
  const shut = tiny(['.....', '.111.', '.111.', '.....']);
  for (const [x, y] of [[40, 24], [24, 40], [56, 24]]) assert.equal(can(shut, SE, {x, y}), false);
  /* No meio da escada o andar troca: exatamente na metade já é o de cima. */
  assert.deepEqual([[40, 79], [40, 64.1], [40, 64], [40, 49]].map(([x, y]) => t.model.levelAt({x, y})), [0, 0, 1, 1]);
  /* Fora do mapa vale a célula da beirada. */
  assert.equal(t.model.levelAt({x: -9, y: 999}), 0);
});

test('dentro e fora: início incluído, fim não', () => {
  const {model} = tiny(['...', '...']);
  for (const [x, y, ok] of [[0, 0, true], [47, 31, true], [48, 0, false], [0, 32, false], [-1, 0, false], [0, -1, false]]) assert.equal(model.within({x, y}), ok, x + ',' + y);
  for (const [cx, cy, ok] of [[0, 0, true], [2, 1, true], [3, 0, false], [0, 2, false], [-1, 0, false], [0, -1, false]]) assert.equal(model.inside(cx, cy), ok, cx + ',' + cy);
  const box = {x0: 0, y0: 0, x1: 10, y1: 10};
  for (const [x, y, ok] of [[0, 5, true], [10, 5, true], [5, 0, true], [5, 10, true], [-1, 5, false], [11, 5, false], [5, -1, false], [5, 11, false]]) assert.equal(inBox(box, {x, y}), ok, x + ',' + y);
});

test('corpos encostados não se cruzam', () => {
  const a = {x0: 10, y0: 10, x1: 20, y1: 20};
  for (const [x, y, hit] of [[20, 10, false], [0, 10, false], [10, 20, false], [10, 0, false], [19, 19, true], [1, 1, true]]) {
    const b = {x0: x, y0: y, x1: x + 10, y1: y + 10};
    assert.equal(overlap(a, b), hit, x + ',' + y);
    assert.equal(overlap(b, a), hit, x + ',' + y);
  }
});

test('polígono pode tocar a beirada do mapa e a célula vizinha', () => {
  assert.equal(polygonProblem([[0, 0], [32, 0], [32, 32], [0, 32]], 32, 32), null);
  for (const p of [[-1, 4], [4, -1], [33, 4], [4, 33]]) assert.match(polygonProblem([[10, 10], [20, 10], p], 32, 32), /sai do mapa/);
  /* Losango cuja caixa em volta cobre o canto, mas o corpo não: só um eixo inclinado separa. */
  const diamond = [[16, 0], [32, 16], [16, 32], [0, 16]];
  for (const [x, y] of [[0, 0], [24, 0], [24, 24], [0, 24]]) assert.equal(polygonHitsBox(diamond, {x0: x, y0: y, x1: x + 8, y1: y + 8}), false, x + ',' + y);
  for (const [x, y] of [[1, 1], [23, 1], [23, 23], [1, 23]]) assert.equal(polygonHitsBox(diamond, {x0: x, y0: y, x1: x + 8, y1: y + 8}), true, x + ',' + y);
  assert.equal(polygonHitsBox(diamond, {x0: 32, y0: 0, x1: 48, y1: 32}), false);
  assert.equal(polygonHitsBox(diamond, {x0: 0, y0: 32, x1: 32, y1: 48}), false);
});

test('linha de interação: 2 px de folga de cada lado', () => {
  const wall = {x0: 20, y0: 0, x1: 30, y1: 10};
  assert.equal(lineHits({x: 0, y: 12}, {x: 60, y: 12}, 2, wall), false);
  assert.equal(lineHits({x: 0, y: 11.9}, {x: 60, y: 11.9}, 2, wall), true);
  /* Linha em pé, sem variação de x. */
  assert.equal(lineHits({x: 18, y: 0}, {x: 18, y: 40}, 2, wall), false);
  assert.equal(lineHits({x: 18.1, y: 0}, {x: 18.1, y: 40}, 2, wall), true);
});

test('alcance: 34 px vale, 34,1 não; e o corpo do próprio alvo não conta', () => {
  const target = (x, solid) => ({id: 'alvo', role: 'target', x, y: 8, level: 0, interactions: ['collect'], ...(solid ? {solid} : {})});
  const t = (e) => tiny(['......'], {entities: [e]});
  assert.equal(t(target(54)).reach.touch({x: 20, y: 8}, target(54), 0), 'yes');
  assert.equal(t(target(54.1)).reach.touch({x: 20, y: 8}, target(54.1), 0), 'no');
  const own = target(50, {x: 44, y: 3, w: 12, h: 8});
  assert.equal(t(own).reach.touch({x: 20, y: 8}, own, 0), 'yes');
  /* Um corpo igual, com outro nome, barra. */
  const other = tiny(['......'], {entities: [target(50), {...own, id: 'caixote'}]});
  assert.equal(other.reach.touch({x: 20, y: 8}, target(50), 0), 'no');
});

test('soleira: porta que pede algo barra a linha; porta livre, não', () => {
  const door = (more) => ({id: 'p', level: 0, trigger: {x: 32, y: 0, w: 8, h: 16}, enter: 'E', arrival: {x: 16, y: 8}, to: {mapId: 'mini', doorId: 'p'}, ...more});
  const e = {id: 'alvo', role: 'target', x: 50, y: 8, level: 0, interactions: ['collect']};
  const ask = (more, bits = 0) => { const t = tiny(['......'], {entities: [e], doors: [door(more)]}); return t.reach.touch({x: 20, y: 8}, e, bits && t.reach.all); };
  assert.equal(ask({}), 'yes');
  assert.equal(ask({requiresAbility: 'corte'}), 'no');
  assert.equal(ask({requiresAbility: 'corte'}, 1), 'yes');
  assert.equal(ask({requiresSteps: ['x']}, 1), 'no');
});

test('porta: o gatilho precisa estar a até 64 px em linha reta', () => {
  const at = (x) => { const d = {id: 'p', trigger: {x, y: 0, w: 4, h: 16}, enter: 'E', arrival: {x: 8, y: 8}}; return tiny(['......'], {doors: [d]}).reach.pushes(d, 0); };
  assert.equal(at(72), true);
  assert.equal(at(73), false);
});

test('ponto seguro em mapa sem porta livre: margem serve, ilha e bolsão não', () => {
  const ask = (lines, x, y) => {
    const t = tiny(lines, {safePoints: [{id: 'aqui', x, y, level: 0}]});
    const world = {...WORLD, start: {mapId: 'mini', safePointId: 'aqui'}};
    return checkWorld(world, buildPlaces(world, new Map([['mini', t.model]])), new Set(['mini'])).some((f) => f.code === 'safe-point-isolated');
  };
  assert.equal(ask(['..~....', '..~....'], 88, 8), false, 'maior chão');
  assert.equal(ask(['..~....', '..~....', '##~....'], 8, 8), false, 'margem encostada em parede');
  assert.equal(ask(['..~....', '..~....'], 8, 8), false, 'margem encostada na beirada do mapa');
  assert.equal(ask(['~~~~...', '~..~...', '~~~~...'], 24, 24), true, 'ilha');
  assert.equal(ask(['..#....', '..#....'], 8, 8), true, 'bolsão entre paredes');
  assert.equal(ask(['....#..', '....#..'], 88, 8), true, 'bolsão à direita, menor que o resto');
});

test('área fora de alcance: só células em que o pé cabe', () => {
  const t = tiny(['..#.', '..#.', '####']);
  assert.deepEqual(t.reach.unreachedCells(t.from(SE), 0), [{cx: 3, cy: 0}, {cx: 3, cy: 1}]);
  /* Um corpo que ocupa a célula toda não é área perdida. */
  const full = tiny(['..#.', '..#.', '####'], {entities: [{id: 'pedra', solid: {x: 48, y: 0, w: 16, h: 32}}]});
  assert.deepEqual(full.reach.unreachedCells(full.from(SE), 0), []);
});

test('área alcançada pela metade não é área perdida', () => {
  /* Uma tábua deitada corta a fileira do meio: de cima se chega à metade dela; a de baixo, não. */
  const t = tiny(['..', '..', '..'], {entities: [{id: 'tabua', solid: {x: 0, y: 23, w: 32, h: 1}}]});
  const seen = t.from(SE);
  assert.deepEqual([20, 28].map((y) => t.reach.reached(seen, {x: 8, y}, 0)), [true, false]);
  assert.deepEqual(t.reach.unreachedCells(seen, 0), [{cx: 0, cy: 2}, {cx: 1, cy: 2}]);
});

test('vão do tamanho exato do pé, na malha, conta como passagem; um pouco menor, não', () => {
  /* Entre a parede (até y = 16) e o corpo: o pé tem 6 px de altura. */
  const gap = (y) => can(tiny(['.#.', '...'], {entities: [{id: 'tora', solid: {x: 20, y, w: 8, h: 32 - y}}]}), {x: 8, y: 20}, {x: 40, y: 20});
  assert.equal(gap(22), true);
  assert.equal(gap(21.9), false);
});

test('início da busca: só pontos a que o pé chega em linha reta', () => {
  /* O ponto da malha do outro lado da tábua está a menos de um passo, mas não se atravessa. */
  const t = tiny(['....', '....'], {entities: [{id: 'tabua', solid: {x: 31, y: 0, w: 1, h: 32}}]});
  assert.equal(can(t, {x: 26, y: 8}, {x: 40, y: 8}), false);
});
