import test from 'node:test';
import assert from 'node:assert/strict';
import {actor, atlas, image, map, scene, Soft, full} from './apoio.js';
import {buildDrawList, checkMap, chooseZoom, createCamera, createFieldRenderer, FieldRenderError, followCamera, viewSize} from '../index.js';

const fails = (code, f, name) => assert.throws(f, (e) => e instanceof FieldRenderError && e.code === code && e.message.length > code.length, name);
const layer = (m, id) => m.layers.find((l) => l.id === id);

test('mapa: cada defeito é recusado com código e lugar', () => {
  const bad = (code, f) => { const m = structuredClone(map); f(m); fails(code, () => checkMap(m, atlas), code + ' ' + f); };
  bad('bad-grid', (m) => { layer(m, 'chao').grid[3] = 99999; }); bad('bad-grid', (m) => { layer(m, 'chao').grid[3] = 1.5; }); bad('bad-grid', (m) => { layer(m, 'chao').grid[3] = NaN; }); bad('bad-grid', (m) => { layer(m, 'chao').grid.pop(); });
  bad('bad-grid', (m) => { layer(m, 'chao').grid = new Array(600); }); bad('bad-frames', (m) => { layer(m, 'agua').frames = []; }); bad('bad-frames', (m) => { layer(m, 'agua').frameMs = 0; }); bad('bad-frames', (m) => { layer(m, 'agua').frameMs = NaN; });
  bad('bad-anchor', (m) => { layer(m, 'plato-face').anchorY = NaN; }); bad('bad-anchor', (m) => { layer(m, 'plato-face').anchorY = 100.5; }); bad('bad-anchor', (m) => { delete layer(m, 'plato-tampo').frontY; }); bad('bad-anchor', (m) => { layer(m, 'plato-tampo').frontY = 100.5; });
  bad('bad-rows', (m) => { delete layer(m, 'grama-alta').rows; }); bad('bad-rows', (m) => { layer(m, 'grama-alta').rows[4] += 'a'; }); bad('bad-strips', (m) => { layer(m, 'grama-alta').rows[4] = 'z'.repeat(30); }); bad('bad-strips', (m) => { layer(m, 'grama-alta').pitch = 3; });
  bad('bad-role', (m) => { layer(m, 'chao').role = 'fundo'; }); bad('bad-layers', (m) => { layer(m, 'chao').level = 1; }); bad('bad-level', (m) => { layer(m, 'plato-tampo').level = 7; }); bad('bad-ramp', (m) => { layer(m, 'escada').ramp = 'outra'; });
  bad('bad-position', (m) => { m.objects[1].x = 10.5; }); bad('bad-position', (m) => { m.objects[1].y = NaN; }); bad('bad-position', (m) => { m.objects[0].parts[0].depth = Infinity; }); bad('bad-position', (m) => { m.shades[0].x = .2; });
  bad('missing-sprite', (m) => { m.objects[0].parts[0].sprite = 'nada'; }); bad('missing-sprite', (m) => { m.objects[0].parts[0].sprite = 'constructor'; }); bad('duplicate-id', (m) => { m.objects[1].id = 'casa'; });
  bad('bad-size', (m) => { m.width = 481; }); bad('bad-size', (m) => { m.height = '320'; }); bad('bad-schema', (m) => { m.schemaVersion = 2; });
  bad('bad-elevation', (m) => { m.elevation.levels[1] = NaN; }); bad('bad-ramp', (m) => { m.elevation.ramps[0].h = 0; }); bad('bad-ramp', (m) => { m.elevation.levels[1] = 90; }); bad('bad-materials', (m) => { m.materials.water.rows[3] = 'x'.repeat(120); });
  assert.equal(checkMap(map, atlas), map);
});

test('estado: posição, nível, direção, animação, id e folha', () => {
  const run = (a, o) => () => buildDrawList({map, atlas, view: full, state: scene([{...actor('t', 50, 50), ...a}], o)});
  for (const x of [NaN, Infinity, undefined, '5', null]) fails('bad-position', run({x}), String(x));
  for (const d of [1.5, -1, 8, NaN, undefined, '2']) fails('bad-direction', run({direction: d}), String(d));
  for (const l of [.5, 2, NaN, undefined]) fails('bad-level', run({level: l}), String(l));
  fails('bad-position', run({zOffset: NaN})); fails('bad-animation', run({animation: {name: 'walk', phase: NaN}})); fails('bad-animation', run({animation: 3})); fails('missing-sprite', run({sprite: undefined})); fails('missing-sprite', run({sprite: 'muro'}));
  fails('duplicate-id', () => buildDrawList({map, atlas, view: full, state: scene([actor('t', 1, 1), actor('t', 2, 2)])})); fails('wrong-map', run({}, {mapId: 'outro'})); fails('unknown-object', run({}, {objects: {cassa: {state: 'open'}}}));
  fails('bad-time', () => buildDrawList({map, atlas, view: full, state: scene([actor('t', 1, 1)]), time: NaN})); fails('bad-view', () => buildDrawList({map, atlas, view: {x: .5, y: 0, w: 10, h: 10}, state: scene([actor('t', 1, 1)])}));
});

test('câmera: direção 1,5, dt NaN e companhia param com motivo', () => {
  const c = createCamera(), v = {w: 200, h: 100}, t = {x: 100, y: 100, direction: 2}, f = (o = {}) => () => followCamera({...c, ...o.c}, {...t, ...o.t}, 'dt' in o ? o.dt : .016, o.v || v, o.m || map);
  for (const direction of [1.5, 8, -1, NaN]) fails('bad-direction', f({t: {direction}}), String(direction));
  for (const dt of [NaN, -1, Infinity, undefined]) fails('bad-time', f({dt}), String(dt));
  fails('bad-position', f({t: {x: NaN}})); fails('bad-view', f({v: {w: 0, h: 10}})); fails('bad-size', f({m: {width: NaN, height: 3}})); fails('bad-camera', f({c: {ox: NaN}})); fails('bad-camera', f({c: {zoom: 1.5}})); fails('bad-camera', f({c: {speed: undefined}}));
  for (const [w, h] of [[0, 100], [NaN, 100], [100, -5]]) fails('bad-view', () => chooseZoom(w, h, map)); fails('bad-view', () => viewSize(100, 100, 0));
  f()();
});

test('renderer: entrada ruim não apaga o último quadro, e o seguinte volta a funcionar', () => {
  const canvas = new Soft(200, 120), make = (o = {}) => createFieldRenderer({canvas, map, atlas, image, createCanvas: (w, h) => new Soft(w, h), ...o}), r = make();
  const ok = scene([actor('t', 90, 80)], {camera: {x: 10.25, y: 20, zoom: 2}}); r.render(ok); const before = canvas.data.slice();
  for (const camera of [{x: NaN, y: 0, zoom: 2}, {x: 0, y: 0, zoom: 1.5}, {x: 0, y: 0, zoom: 0}, undefined]) fails('bad-camera', () => r.render({...ok, camera}));
  fails('bad-position', () => r.render({...ok, actor: {...ok.actor, y: NaN}})); fails('bad-time', () => r.render(ok, {time: -1}));
  assert.deepEqual(canvas.data, before); r.render(ok); assert.deepEqual(canvas.data, before);
  fails('bad-atlas', () => make({image: new Soft(64, 64)})); fails('bad-atlas', () => make({atlas: {...atlas, tiles: NaN}}));
});
