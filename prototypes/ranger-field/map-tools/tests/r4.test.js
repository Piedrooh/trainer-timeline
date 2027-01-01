/* Regressões da R4: o corpo que cada mapa exige, e os recortes de parede. Os raios são de prova; nenhum é de personagem.
   Os estragos de um campo só ficam em fixtures/defeitos.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {exportBridge, exportHost, exportMotion, exportRender, validateWorld} from '../index.js';
import {DEFECTS, ask} from '../fixtures/defeitos.js';
import {nearestPoint, pieceGap} from '../src/geometry.js';
import {buildModel} from '../src/model.js';
import {createReach} from '../src/reach.js';
import {main} from '../cli.js';
import {check, codesOf, fresh, mapOf} from './helpers.js';

const cave = (b) => mapOf(b, 'gruta-prova');
const doorOf = (b, id) => b.maps.flatMap((m) => m.doors).find((d) => d.id === id);
const round = (radius) => ({kind: 'circle', radius});
const plain = (v) => JSON.parse(JSON.stringify(v));
/* Mapa liso só com a física, e os corpos que o teste puser. */
function flat(cols, rows, solids = [], more = {}) {
  const grid = (ch) => Array.from({length: rows}, () => ch.repeat(cols));
  const base = fresh();
  const map = {format: 'ranger-field-map', formatVersion: 1, id: 'liso', stage: 'blockout', width: cols * 16, height: rows * 16, cellSize: 16, levels: [{level: 0, rise: 0}], levelHeight: 16,
    grids: {collision: grid('.'), level: grid('0'), material: grid('g'), materialLegend: {g: 'ground', f: 'deepWater'}}, access: {}, stairs: [],
    planeGroups: [{id: 'nada', levels: [0], planes: [{id: 'atores', role: 'actors'}]}],
    entities: solids.map(([x, y, w, h], i) => ({id: 'bloco-' + i, role: 'scenery', x, y, level: 0, solid: {x, y, w, h}})), doors: [], safePoints: [], ...more};
  return {world: {...base.world, maps: [], quests: []}, art: base.art, maps: [map]};
}
const reachOf = (b, body) => createReach(buildModel(b.maps[0]), b.world, body);
/* Indo de a, o corpo chega a b? */
function gets(b, body, from, to) {
  const reach = reachOf(b, body);
  const seen = reach.blank();
  reach.flood(seen, from, 0);
  return reach.reached(seen, to, 0);
}

/* ---- quem pede, e quem não pede ---- */

test('o mundo de prova serve para raios de 3 a 7,5 nos dois mapas, sem aviso nenhum', () => {
  for (const radius of [3, 5, 6, 7, 7.5]) {
    const r = check((b) => ask(b, radius));
    assert.deepEqual(r.findings, [], 'raio ' + radius);
    assert.deepEqual(r.bodies.map((q) => [q.bodyId, q.mapId, q.doors.length, q.missed.length]), [['redondo', 'vale-prova', 2, 0], ['redondo', 'gruta-prova', 2, 0]]);
  }
});

test('de 8 px em diante nenhuma das quatro portas abre', () => {
  const r = check((b) => ask(b, 8, {targets: []}, {targets: []}));
  assert.deepEqual(r.findings.map((f) => [f.code, f.where]), ['boca-gruta', 'portao-mirante', 'saida-gruta', 'fundo-gruta'].map((d) => ['body-door-unusable', 'redondo/' + d]));
});

test('corpo que nenhum mapa pede não é conferido, por maior que seja', () => {
  const r = check((b) => { b.world.bodies = [{id: 'enorme', ...round(64)}]; });
  assert.deepEqual(r.findings, []);
  assert.deepEqual(r.bodies, []);
});

test('cada corpo responde só por si', () => {
  const r = check((b) => {
    ask(b, 5);
    b.world.bodies.push({id: 'largo', ...round(9)});
    mapOf(b).bodies.push({id: 'largo', doors: []});
  });
  assert.deepEqual(r.findings.map((f) => [f.code, f.where, f.severity]), [['body-target-missed', 'largo', 'alerta']]);
  assert.match(r.findings[0].message, /bau-cercado/);
  assert.deepEqual(r.bodies.find((q) => q.bodyId === 'largo').missed, ['bau-cercado']);
});

test('pedir corpo ou recorte não muda nada para o treinador nem para A, B e C', () => {
  const [a, b] = [fresh(), fresh()];
  ask(b, 7);
  mapOf(b).refine = [{cell: [2, 0], shape: 'corner-se'}, {entityId: 'arvore-sul', pieces: [{segment: [[177, 256], [191, 265]]}]}];
  assert.deepEqual(validateWorld(b).findings, []);
  assert.deepEqual(validateWorld(b).routes, validateWorld(a).routes);
  for (const make of [exportRender, exportMotion, exportHost]) assert.deepEqual(plain(make(b)), plain(make(a)));
});

test('o que já está errado para o treinador não é repetido para o corpo', () => {
  for (const d of DEFECTS.filter((q) => !q.codes.some((c) => /^(body-|refine-)/.test(c)) && !/recorte|corpo/.test(q.name))) {
    const b = fresh();
    d.change(b);
    const before = codesOf(validateWorld(b));
    /* Mais fino que o treinador em tudo: nada de novo pode aparecer. */
    b.world.bodies = [{id: 'fino', ...round(2)}];
    for (const m of b.maps) if (m && typeof m === 'object') m.bodies = [{id: 'fino'}];
    const after = codesOf(validateWorld(b));
    assert.deepEqual(after.filter((c) => !before.includes(c)), [], d.name);
  }
});

test('o corpo pode começar em outro lugar, e o mapa do começo do jogo fica de fora', () => {
  const r = check((b) => { ask(b, 7, null, {doors: []}); b.world.bodies[0].start = {mapId: 'gruta-prova', safePointId: 'entrada'}; });
  assert.deepEqual(r.findings.map((f) => f.code), ['body-target-missed']);
  assert.equal(codesOf(check((b) => { ask(b, 7); b.world.bodies[0].start = {mapId: 'gruta-prova', safePointId: 'nada'}; })).join(), 'body-ref');
});

test('mapa ilegível não vira culpa do corpo', () => {
  const r = check((b) => { ask(b, 7); cave(b).grids.level[0] = '0'; });
  assert.deepEqual(codesOf(r), ['grid-size']);
});

test('a mesma porta, ponto ou alvo nunca é acusado duas vezes, mesmo com um corpo largo', () => {
  const pairs = {'door-arrival-blocked': 'body-arrival-blocked', 'door-not-pushable': 'body-door-unusable', 'door-unreachable': 'body-door-unreachable', 'safe-point-blocked': 'body-safe-point-blocked',
    'safe-point-isolated': 'body-route-broken', 'door-exit-locked': 'body-route-broken', 'target-unreachable': 'body-target-unreachable', 'map-unreachable': 'body-map-unreachable'};
  const met = new Set();
  for (const d of DEFECTS.filter((q) => q.codes.some((c) => pairs[c]))) {
    const b = fresh();
    d.change(b);
    b.world.bodies = [{id: 'redondo', ...round(7)}];
    for (const m of b.maps) m.bodies = [{id: 'redondo', targets: m.entities.filter((e) => e.role !== 'scenery').map((e) => e.id)}];
    const found = validateWorld(b).findings;
    for (const f of found.filter((q) => pairs[q.code])) {
      met.add(f.code);
      assert.ok(!found.some((q) => q.code === pairs[f.code] && q.mapId === f.mapId && q.where === 'redondo' + (f.where ? '/' + f.where : '')), d.name + ': ' + f.code + ' ' + f.where);
    }
  }
  assert.deepEqual([...met].sort(), Object.keys(pairs).sort());
});

test('o aviso do treinador numa porta não esconde o do corpo em outra', () => {
  const r = check((b) => {
    ask(b, 7);
    doorOf(b, 'boca-gruta').arrival = {x: 56, y: 24};
    doorOf(b, 'saida-gruta').arrival = {x: 85, y: 140};
  });
  assert.deepEqual(r.findings.filter((f) => /arrival/.test(f.code)).map((f) => [f.code, f.where]), [['door-arrival-blocked', 'boca-gruta'], ['body-arrival-blocked', 'redondo/saida-gruta']]);
});

test('mapa pedido aonde nenhuma porta pedida leva', () => {
  const r = check((b) => ask(b, 7, {}, {doors: [], targets: []}));
  assert.deepEqual(r.findings.map((f) => [f.code, f.mapId, f.where]), [['body-map-unreachable', 'gruta-prova', 'redondo']]);
  /* Quem nem começa não gera uma lista de consequências. */
  const stuck = check((b) => { ask(b, 7); Object.assign(mapOf(b).safePoints[0], {x: 26, y: 8}); });
  assert.deepEqual(stuck.findings.map((f) => [f.code, f.where]), [['body-safe-point-blocked', 'redondo/centro']]);
});

test('alvo que não existe, ou que é só cenário, não pode ser pedido', () => {
  for (const id of ['nada', 'moita']) assert.deepEqual(codesOf(check((b) => ask(b, 7, {targets: ['placa', id]}))), ['body-ref'], id);
  assert.deepEqual(codesOf(check((b) => ask(b, 7, {targets: ['placa', 'guia']}))), []);
});

test('o aviso de habilidade a mais diz qual e para quê, e vale também para habilidade pedida na porta', () => {
  const change = (name) => DEFECTS.find((d) => d.name === name).change;
  const [swim] = check(change('caminho seco estreito: o corpo só chega nadando')).findings;
  assert.match(swim.message, /precisa de mergulho para chegar a concha-margem, e/);
  /* A escada não serve ao corpo. A volta pela gruta serve, e a entrada dela pede corte. */
  const r = check((b) => { change('escada estreita com volta pela gruta')(b); doorOf(b, 'boca-gruta').requiresAbility = 'corte'; doorOf(b, 'saida-gruta').requiresAbility = 'corte'; });
  assert.match(r.findings.find((f) => f.code === 'body-needs-ability' && f.mapId === 'vale-prova').message, /precisa de corte para chegar a portao-mirante, e/);
  const meant = check((b) => { change('caminho seco estreito: o corpo só chega nadando')(b); mapOf(b).expectsAbilities = ['mergulho', 'corte']; });
  assert.ok(!codesOf(meant).includes('body-needs-ability'));
});

test('corredor partido: cada par aparece uma vez', () => {
  const r = check(DEFECTS.find((d) => d.name === 'escada estreita com volta pela gruta').change);
  assert.match(r.findings.find((f) => f.code === 'body-path-split').message, /: boca-gruta e portao-mirante$/);
});

/* ---- medidas ---- */

test('corredor: o círculo passa com mais de dois raios, e com dois raios justos não', () => {
  for (const [radius, thin] of [[3, 6], [5, 10], [7, 14], [10, 20], [6.5, 13], [2.25, 4.5]]) for (const turned of [false, true]) for (const shift of [0, 1, 5]) {
    const open = (gap) => {
      const y = 64 + shift;
      const solids = [[100, 0, 40, y], [100, y + gap, 40, 192 - y - gap]].map(([x, t, w, h]) => (turned ? [t, x, h, w] : [x, t, w, h]));
      const at = (x, v) => (turned ? {x: v, y: x} : {x, y: v});
      return gets(flat(15, 15, turned ? [...solids, [192, 100, 48, 40]] : [...solids, [100, 192, 40, 48]]), round(radius), at(40, 90), at(200, 90));
    };
    assert.equal(open(thin), false, 'raio ' + radius + ', vão ' + thin);
    assert.equal(open(Math.floor(thin) + 1), true, 'raio ' + radius + ', vão ' + (Math.floor(thin) + 1));
  }
});

test('base retangular torta: cada lado conta com a própria medida, em qualquer posição', () => {
  const body = {kind: 'footprint', footprint: {left: 3, right: 6.5, up: 2, down: 5}};
  for (const shift of [0, 1, 2, 3, 5, 7]) {
    const tall = (gap) => gets(flat(15, 15, [[100, 0, 40, 64 + shift], [100, 64 + shift + gap, 40, 176 - shift - gap]]), body, {x: 40, y: 90}, {x: 200, y: 90});
    const wide = (gap) => gets(flat(15, 15, [[0, 100, 64 + shift, 40], [64 + shift + gap, 100, 176 - shift - gap, 40]]), body, {x: 90, y: 40}, {x: 90, y: 200});
    assert.deepEqual([tall(6), tall(7), wide(9), wide(10)], [false, true, false, true], 'deslocado ' + shift);
  }
});

test('vão de 14 px: o treinador e o raio 5 passam, o raio 7 não', () => {
  const b = flat(15, 12, [[0, 80, 130, 16], [144, 80, 96, 16]]);
  const [a, c] = [{x: 60, y: 40}, {x: 60, y: 140}];
  assert.equal(gets(b, null, a, c), true);
  assert.equal(gets(b, round(5), a, c), true);
  assert.equal(gets(b, round(7), a, c), false);
  assert.equal(gets(b, {kind: 'footprint', footprint: {left: 7, right: 7, up: 4, down: 2}}, a, c), true);
  assert.equal(gets(b, {kind: 'footprint', footprint: {left: 7.5, right: 7, up: 4, down: 2}}, a, c), false);
});

test('entre duas quinas na diagonal vale a distância entre elas, e não a largura e a altura', () => {
  /* Quinas em (120, 88) e (132, 104): 12 por 16, e 20 de ponta a ponta. */
  const b = flat(16, 12, [[0, 72, 120, 16], [132, 104, 124, 16], [0, 120, 132, 72]]);
  const [a, c] = [{x: 40, y: 30}, {x: 60, y: 104}];
  assert.equal(gets(b, round(7.9), a, c), true);
  assert.equal(gets(flat(16, 12, [[0, 72, 120, 16], [132, 104, 124, 16], [0, 120, 132, 72]]), round(10.5), a, c), false);
});

test('a base do treinador e a mesma base pedida como corpo dão a mesma resposta', () => {
  const b = fresh();
  const body = {kind: 'footprint', footprint: b.world.player.footprint};
  for (const map of b.maps) {
    const model = buildModel(map);
    const [one, two] = [createReach(model, b.world), createReach(model, b.world, body)];
    for (const abilities of [[], b.world.abilities]) {
      const bits = one.bitsOf(abilities);
      const [s, t] = [one.blank(), two.blank()];
      one.flood(s, map.safePoints[0], bits);
      two.flood(t, map.safePoints[0], bits);
      for (let y = 4; y < map.height; y += 4) for (let x = 4; x < map.width; x += 4) {
        const p = {x, y};
        if (one.fits(p, bits)) assert.equal(two.reached(t, p, bits), one.reached(s, p, bits), map.id + ' ' + x + ',' + y);
      }
    }
  }
});

test('empurrado contra uma quina, o círculo escorrega para dentro do vão; contra a parede, para', () => {
  const door = (x) => ({id: 'porta', level: 0, trigger: {x: 96, y: 40, w: 32, h: 8}, enter: 'N', arrival: {x, y: 90}, to: {mapId: 'liso', doorId: 'porta'}});
  const pushes = (x, body) => { const b = flat(14, 8, [[0, 48, 96, 16], [128, 48, 96, 16]], {doors: [door(x)]}); return reachOf(b, body).pushes(b.maps[0].doors[0], 0); };
  assert.equal(pushes(112, round(7)), true);
  assert.equal(pushes(99, round(7)), true);
  assert.equal(pushes(80, round(7)), false);
  /* A base retangular não contorna: a 99 px um lado dela bate na quina. */
  assert.equal(pushes(99, null), false);
});

test('porta com habilidade no caminho: o corpo só passa por ela com a habilidade', () => {
  const r = check((b) => { ask(b, 7); for (const id of ['boca-gruta', 'portao-mirante', 'saida-gruta', 'fundo-gruta']) doorOf(b, id).requiresAbility = 'corte'; });
  /* O treinador também precisa dela, então o aviso é um só. */
  assert.deepEqual(codesOf(r), ['route-needs-ability']);
});

/* ---- recortes ---- */

test('um recorte abre caminho para o círculo, e só para ele', () => {
  /* Escada de células sólidas na diagonal com um bloco do outro lado: sem recorte o círculo não passa na quina. */
  const b = flat(12, 12);
  const rows = ['............', '............', '............', '#####.......', '#####.######', '#####.######', '#####.######', '#####.######', '............', '............', '............', '............'];
  const map = b.maps[0];
  map.grids.collision = rows;
  const [a, c] = [{x: 60, y: 24}, {x: 60, y: 160}];
  assert.equal(gets(b, round(9), a, c), false);
  map.refine = [4, 5, 6, 7].map((y) => ({cell: [6, y], shape: 'half-e'}));
  assert.equal(gets(b, round(9), a, c), true);
  assert.equal(gets(b, round(11), a, c), true);
  assert.equal(gets(b, round(12), a, c), false);
  const wide = {kind: 'footprint', footprint: {left: 7.9375, right: 7.9375, up: 4, down: 2}};
  const spot = {x: 92, y: 96};
  assert.equal(reachOf(b, round(7)).fits(spot, 0), true);
  assert.equal(reachOf(b, wide).fits(spot, 0), false);
  assert.equal(reachOf(b, null).fits(spot, 0), false);
});

test('parede fina recortada de um objeto barra os dois lados e mais nada', () => {
  const b = flat(12, 12, [[80, 80, 32, 32]], {});
  b.maps[0].refine = [{entityId: 'bloco-0', pieces: [{segment: [[80, 112], [112, 80]]}]}];
  const reach = reachOf(b, round(5));
  assert.equal(reach.fits({x: 88, y: 88}, 0), true);
  assert.equal(reach.fits({x: 96, y: 96}, 0), false);
  assert.equal(reach.fits({x: 104, y: 104}, 0), true);
  /* A linha de interação continua vendo o objeto inteiro, como na FIELD-B. */
  const e = {id: 'alvo', x: 70, y: 70, level: 0, interactions: ['inspect']};
  assert.equal(reach.touch({x: 88, y: 88}, e, 0), 'no');
});

test('recorte ruim dá um aviso só, e sair por qualquer lado conta', () => {
  const cut = (pieces, more = {}) => check((b) => { mapOf(b).refine = [{entityId: 'arvore-sul', pieces, ...more}]; }).findings.map((f) => f.code);
  /* O corpo da árvore vai de 177, 256 a 191, 265. */
  for (const far of [[170, 260], [198, 260], [184, 250], [184, 270]]) assert.deepEqual(cut([{points: [[180, 259], [188, 259], [184, 262]].map((p, i) => (i === 2 ? far : p))}]), ['refine-outside'], far.join());
  assert.deepEqual(cut([{points: [[180, 259], [188, 259], [184, 262]]}, {segment: [[177, 256], [192, 265]]}]), ['refine-outside']);
  assert.deepEqual(cut([{segment: [[180, 260], [180, 260]]}]), ['shape-invalid']);
  assert.deepEqual(cut([{points: [[177, 256], [191, 256], [191, 265], [177, 265]]}]), []);
  const twice = check((b) => { mapOf(b).refine = [{cell: [2, 0], shape: 'corner-se'}, {cell: [2, 0], shape: 'half-n'}]; });
  assert.deepEqual(codesOf(twice), ['refine-target']);
  /* O lado que dá para a escada pode ficar fechado por duas peças que se encontram. */
  const halves = (gap) => codesOf(check((b) => { mapOf(b).refine = [{cell: [20, 8], pieces: [{points: [[336, 128], [336, 136 - gap], [320, 128]]}, {points: [[336, 136], [336, 144], [320, 144]]}]}]; }));
  assert.deepEqual(halves(0), []);
  assert.deepEqual(halves(1), ['refine-level']);
});

test('distância até uma peça: zero por dentro e no cruzamento, nos dois sentidos dos vértices', () => {
  const big = [[0, 0], [100, 0], [100, 60], [0, 100]];
  for (const points of [big, [...big].reverse()]) {
    const gap = (ax, ay, bx = ax, by = ay) => pieceGap({x: ax, y: ay}, {x: bx, y: by}, points);
    assert.equal(gap(50, 40), 0);
    assert.equal(gap(-20, 50, 130, 50), 0);
    assert.equal(gap(50, 40, 50, -30), 0);
    assert.equal(gap(130, 30), 30);
    assert.equal(gap(-3, -40, -3, 140), 3);
    assert.equal(gap(103, -4), 5);
    assert.equal(gap(-30, -9, 130, -9), 9);
    assert.deepEqual(nearestPoint({x: 103, y: -4}, {points}), {x: 100, y: 0});
  }
  /* Dentro de uma peça maior que o corpo, ele não cabe só porque a borda está longe. */
  const b = flat(12, 12, [[40, 40, 96, 96]]);
  b.maps[0].refine = [{entityId: 'bloco-0', pieces: [{points: [[40, 40], [136, 40], [136, 136], [40, 130]]}]}];
  assert.equal(reachOf(b, round(3)).fits({x: 90, y: 90}, 0), false);
});

test('recorte com erro é dito antes, e os corpos esperam', () => {
  const r = check((b) => { ask(b, 8); mapOf(b).refine = [{cell: [10, 4], shape: 'half-n'}]; });
  assert.deepEqual(codesOf(r), ['refine-target']);
});

test('formato: cada recorte e cada corpo diz uma coisa só', () => {
  const bad = (change) => assert.ok(codesOf(check(change)).every((c) => c === 'bad-format' || c === 'unknown-field'), String(change));
  const cut = (item) => bad((b) => { mapOf(b).refine = [item]; });
  cut({cell: [2, 0]});
  cut({shape: 'full'});
  cut({cell: [2, 0], shape: 'meia'});
  cut({cell: [2, 0], entityId: 'arvore-sul', shape: 'full'});
  cut({entityId: 'arvore-sul', shape: 'full'});
  cut({cell: [2, 0], shape: 'full', pieces: [{segment: [[32, 0], [48, 0]]}]});
  cut({entityId: 'arvore-sul', pieces: [{}]});
  cut({entityId: 'arvore-sul', pieces: [{segment: [[177, 256], [180, 256]], points: [[177, 256], [180, 256], [180, 260]]}]});
  cut({cell: [2, 0], shape: 'full', level: 1});
  const body = (q) => bad((b) => { b.world.bodies = [{id: 'x', ...q}]; });
  body({kind: 'circle'});
  body({kind: 'circle', radius: 0});
  body({kind: 'circle', radius: 64.5});
  body({kind: 'circle', radius: 5, footprint: {left: 5, right: 5, up: 4, down: 2}});
  body({kind: 'footprint', footprint: {left: 8, right: 5, up: 4, down: 2}});
  body({kind: 'footprint', radius: 5});
  assert.deepEqual(codesOf(check((b) => { b.world.bodies = [{id: 'x', ...round(5)}, {id: 'x', ...round(6)}]; })), ['duplicate-id']);
  assert.deepEqual(codesOf(check((b) => { ask(b, 5); mapOf(b).bodies.push({id: 'redondo'}); })), ['duplicate-id']);
});

test('lixo em corpos e recortes não derruba o validador', () => {
  const base = fresh();
  ask(base, 5, {doors: ['boca-gruta'], targets: ['placa']}, {});
  base.world.bodies[0].start = {mapId: 'vale-prova', safePointId: 'centro'};
  base.maps[0].refine = [{cell: [2, 0], shape: 'corner-se'}, {entityId: 'arvore-sul', pieces: [{points: [[177, 256], [191, 256], [184, 265]]}]}];
  const paths = [];
  const walk = (v, path) => { paths.push(path); if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], [...path, k]); };
  walk(base.world.bodies, ['world', 'bodies']);
  walk(base.maps[0].bodies, ['maps', '0', 'bodies']);
  walk(base.maps[0].refine, ['maps', '0', 'refine']);
  for (const path of paths) for (const junk of [null, -1, 1.5, 1e9, '', 'x', [], {}]) {
    const b = structuredClone(base);
    path.slice(0, -1).reduce((o, k) => o[k], b)[path.at(-1)] = junk;
    assert.doesNotThrow(() => validateWorld(b), path.join('.') + ' = ' + JSON.stringify(junk));
  }
});

/* ---- saída para a FIELD-G ---- */

test('saída para a FIELD-G: perfis, mapas e recortes, e o que não cabe nela', () => {
  const b = fresh();
  ask(b, 9, {doors: [], targets: []}, null);
  mapOf(b).refine = [{cell: [2, 0], shape: 'corner-se'}, {entityId: 'arvore-sul', pieces: [{segment: [[177, 256], [191, 265]]}]}];
  const out = exportBridge(b);
  assert.deepEqual(plain(out.profiles), {redondo: {kind: 'circle', radius: 9}});
  assert.deepEqual(out.mapsOf, {redondo: ['vale-prova']});
  assert.deepEqual(out.refine, {'vale-prova': [{cell: [2, 0], shape: 'corner-se'}, {objectId: 'arvore-sul', pieces: [{segment: [{x: 177, y: 256}, {x: 191, y: 265}]}]}]});
  assert.deepEqual(out.issues.map((i) => i.code), ['every-door', 'tap-needs-room', 'whole-solid-for-others']);
  assert.deepEqual(exportBridge(fresh()), {maps: [{id: 'vale-prova'}, {id: 'gruta-prova'}], profiles: {}, mapsOf: {}, refine: {}, issues: []});
});

test('linha de comando: field-g.json sai quando há corpo pedido, ou a pedido', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'field-e-r4-'));
  try {
    const b = fresh();
    ask(b, 5);
    b.world.maps.forEach((name, i) => writeFileSync(join(dir, name), JSON.stringify(b.maps[i])));
    writeFileSync(join(dir, b.world.art), JSON.stringify(b.art));
    writeFileSync(join(dir, 'mundo.json'), JSON.stringify(b.world));
    assert.equal(await main(['exportar', join(dir, 'mundo.json'), '--saida', join(dir, 'fora')], () => {}), 0);
    assert.deepEqual(readdirSync(join(dir, 'fora')).sort(), ['field-a.json', 'field-b.json', 'field-c.json', 'field-g.json']);
    assert.equal(await main(['exportar', join(dir, 'mundo.json'), '--saida', join(dir, 'so-g'), '--para', 'g'], () => {}), 0);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'so-g', 'field-g.json'))), plain(exportBridge(b)));
  } finally { rmSync(dir, {recursive: true, force: true}); }
});
