/* Casos válidos que um validador apressado recusaria, e as contas por baixo das regras. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {polygonHitsBox, polygonProblem, segmentHits, sweepHits} from '../src/geometry.js';
import {buildModel} from '../src/model.js';
import {createReach} from '../src/reach.js';
import {schemaErrors} from '../src/schema.js';
import {check, codesOf, entityOf, fresh, mapOf} from './helpers.js';

const put = (rows, cx, cy, text) => { rows[cy] = rows[cy].slice(0, cx) + text + rows[cy].slice(cx + text.length); };

test('conversar por cima da água pode; pegar, não', () => {
  /* A guia vai para a ilha: da margem dá para falar com ela, sem habilidade nenhuma. */
  const near = (change) => check((b) => {
    const m = mapOf(b);
    for (const rows of [m.grids.material, m.planeGroups[0].planes.find((p) => p.id === 'agua').rows]) put(rows, 25, 14, rows === m.grids.material ? 'rrr' : 'rrr');
    for (let j = 56; j < 60; j++) put(m.waterMask.rows, 100, j, '2'.repeat(12));
    put(m.grids.material, 25, 14, 'f'); put(m.planeGroups[0].planes.find((p) => p.id === 'agua').rows, 25, 14, 'f');
    for (let j = 56; j < 60; j++) put(m.waterMask.rows, 100, j, '3333');
    change(b);
  });
  const talk = near((b) => { const g = entityOf(b, 'guia'); Object.assign(g, {x: 392, y: 232}); delete g.solid; });
  assert.deepEqual(codesOf(talk), []);
  const swimmer = check((b) => { const g = entityOf(b, 'guia'); Object.assign(g, {x: 312, y: 200, expectsAbilities: ['mergulho']}); delete g.solid; });
  assert.deepEqual(codesOf(swimmer), []);
  const grab = near((b) => { const c = entityOf(b, 'concha-margem'); Object.assign(c, {x: 392, y: 232}); });
  assert.deepEqual(codesOf(grab), ['reach-across-gate', 'target-needs-ability']);
});

test('conversa de um lado e uma parede no meio não passa', () => {
  const r = check((b) => { Object.assign(entityOf(b, 'guia'), {x: 24, y: 274}); entityOf(b, 'guia').solid = {x: 19, y: 272, w: 10, h: 4}; });
  /* Dentro do cercado, a parede de pedra barra a linha; só a moita aberta deixa chegar. */
  assert.deepEqual(codesOf(r), ['target-needs-ability']);
});

test('habilidade no alvo e habilidade no corpo são coisas diferentes', () => {
  /* requiresAbility no alvo não abre a moita. */
  const r = check((b) => { const moita = entityOf(b, 'moita'); delete moita.solid.opensWith; entityOf(b, 'bau-cercado').requiresAbility = 'corte'; delete entityOf(b, 'bau-cercado').expectsAbilities; });
  assert.deepEqual(codesOf(r), ['target-unreachable', 'unreachable-area']);
});

test('saída trancada vale quando a entrada também é: quem entrou cumpriu o requisito', () => {
  const r = check((b) => { const fundo = mapOf(b, 'gruta-prova').doors[1]; fundo.requiresSteps = ['achar-concha']; });
  assert.deepEqual(codesOf(r), []);
});

test('dois grupos de planos, cada um com seus andares, são aceitos', () => {
  const r = check((b) => {
    const m = mapOf(b);
    const all = m.planeGroups[0].planes;
    const high = all.filter((p) => p.level === 1);
    m.planeGroups = [{id: 'campo', levels: [0], planes: all.filter((p) => p.level !== 1)}, {id: 'mirante', levels: [1], planes: [...high, {id: 'atores-do-mirante', role: 'actors'}]}];
  });
  assert.deepEqual(codesOf(r), []);
});

test('grupo só de cenário não precisa de marcador', () => {
  const r = check((b) => { const m = mapOf(b, 'gruta-prova'); m.planeGroups.push({id: 'neblina', levels: [], planes: [{id: 'fumaca', role: 'foreground', band: 'over', level: 0, legend: {c: 'copa'}, rows: m.grids.collision.map((l) => 'c'.repeat(l.length))}]}); });
  assert.deepEqual(codesOf(r), []);
});

test('grama alta pode cobrir de dois jeitos: folha pintada em faixas ou efeito preso ao pé', () => {
  const bush = (b) => { Object.assign(b.world.terrain.tallGrass, {cover: 'foot-effect', coverEffect: 'moita-no-pe'}); };
  const noLeaves = (b) => { const g = mapOf(b).planeGroups[0]; g.planes = g.planes.filter((p) => p.role !== 'strips'); };
  assert.deepEqual(codesOf(check((b) => { bush(b); noLeaves(b); })), []);
  /* Os dois juntos cobririam a perna duas vezes. */
  assert.deepEqual(codesOf(check(bush)), ['strip-material-conflict']);
  assert.deepEqual(codesOf(check(noLeaves)), ['strip-material-conflict']);
  /* Cobertura, velocidade e efeito de passo não puxam um ao outro. */
  assert.deepEqual(codesOf(check((b) => { bush(b); noLeaves(b); b.world.terrain.tallGrass.speed = 1; delete b.world.terrain.tallGrass.stepEffect; })), []);
  assert.deepEqual(codesOf(check((b) => { b.world.terrain.stone.speed = 0.5; })), []);
});

test('detalhe por cima da água não vira chão; água pintada no detalhe continua sendo água', () => {
  const water = (band, tile) => codesOf(check((b) => {
    const m = mapOf(b);
    const planes = m.planeGroups[0].planes;
    const blank = m.grids.collision.map((l) => '.'.repeat(l.length));
    put(blank, 20, 13, 'x');
    planes.splice(planes.findLastIndex((p) => p.band === band) + 1 || planes.findIndex((p) => p.band === 'sorted'), 0, {id: 'folhinha', role: 'ground', band, level: 0, legend: {x: tile}, rows: blank});
  }));
  assert.deepEqual(water('detail-high', 'terra'), []);
  assert.deepEqual(water('base', 'terra'), ['tile-material-conflict']);
  const dry = codesOf(check((b) => { const t = mapOf(b).planeGroups[0].planes.find((p) => p.id === 'terra'); t.legend.a = 'agua-rasa'; put(t.rows, 0, 9, 'a'); }));
  assert.deepEqual(dry, ['tile-material-conflict']);
});

test('mapa final com arte final passa', () => {
  const r = check((b) => { mapOf(b, 'gruta-prova').stage = 'final'; for (const n of ['piso-gruta', 'rocha']) b.art.tiles[n].placeholder = false; for (const n of ['mecanismo', 'pedra']) b.art.sprites[n].placeholder = false; for (const e of Object.values(b.art.effects)) e.placeholder = false; });
  assert.deepEqual(codesOf(r), []);
  /* Efeito de passo e sombra do pé também são arte. */
  const rough = (change) => check((b) => { b.art.stage = 'final'; for (const s of [...Object.values(b.art.tiles), ...Object.values(b.art.sprites), ...Object.values(b.art.effects)]) delete s.placeholder; for (const m of b.maps) m.stage = 'final'; change(b); }).findings.map((f) => [f.code, f.where, f.message]);
  assert.deepEqual(rough(() => {}), []);
  assert.deepEqual(rough((b) => { b.art.sprites['sombra-pe'].placeholder = true; }).map((f) => f[0]), ['placeholder-as-final']);
  assert.deepEqual(rough((b) => { b.art.effects.respingo.placeholder = true; }).map((f) => f[1]), ['terrain.shallowWater']);
  assert.deepEqual(rough((b) => { b.art.effects['moita-no-pe'].placeholder = true; }), []);
});

test('cada pedaço das regras conta sozinho', () => {
  const shade = (more) => ({id: 'solta', level: 0, x: 100, y: 100, sprite: 'sombra-pe', ...more});
  const mask = (i, j, v) => (b) => { const rows = mapOf(b).waterMask.rows; put(rows, i, j, v); };
  const deep = (() => { const m = mapOf(fresh()); const cy = m.grids.material.findIndex((r) => r.includes('fff')); return {cx: m.grids.material[cy].indexOf('fff') + 1, cy}; })();
  const shallow = (() => { const m = mapOf(fresh()); const cy = m.grids.material.findIndex((r) => r.includes('r')); return {cx: m.grids.material[cy].indexOf('r'), cy}; })();
  const cases = [
    ['só a altura fora da malha', (b) => { mapOf(b).height = 324; }, 'bad-size', true],
    ['chegada fora do mapa', (b) => { mapOf(b).doors[0].arrival.y = 320; }, 'out-of-bounds', true],
    ['sombra solta dentro', (b) => { mapOf(b).shades = [shade()]; }, 'out-of-bounds', false],
    ['sombra solta em x = 0 e y = 0', (b) => { mapOf(b).shades = [shade({x: 0, y: 0})]; }, 'out-of-bounds', false],
    ['sombra solta fora', (b) => { mapOf(b).shades = [shade({x: 480})]; }, 'out-of-bounds', true],
    ['corpo encostado em x = 0', (b) => { entityOf(b, 'bau-cercado').solid.x = 0; }, 'out-of-bounds', false],
    ['escada passando do lado do mapa', (b) => { Object.assign(mapOf(b).stairs[0].cell, {cx: 29, cw: 2}); }, 'stair-shape', true],
    ['escada passando do fim do mapa', (b) => { Object.assign(mapOf(b).stairs[0].cell, {cy: 19, ch: 2}); }, 'stair-shape', true],
    ['andar em dois grupos', (b) => { mapOf(b).planeGroups.push({id: 'outro', levels: [1], planes: [{id: 'mais', role: 'actors'}]}); }, 'level-without-group', true],
    ['ponto seguro com andar errado', (b) => { mapOf(b).safePoints[0].level = 1; }, 'entity-level', true],
    ['cenário com habilidade', (b) => { entityOf(b, 'arvore-oeste').requiresAbility = 'corte'; }, 'interaction-role', true],
    ['cenário com expectativa', (b) => { entityOf(b, 'arvore-oeste').expectsAbilities = ['corte']; }, 'interaction-role', true],
    ['pessoa que conversa e é pega', (b) => { entityOf(b, 'guia').interactions = ['dialogue', 'collect']; }, 'interaction-role', true],
    ['pessoa que só é pega', (b) => { entityOf(b, 'guia').interactions = ['collect']; }, 'interaction-role', true],
    ['alvo sem ação', (b) => { delete entityOf(b, 'placa').interactions; }, 'interaction-role', true],
    ['funda: um quadradinho raso no miolo', mask(deep.cx * 4 + 1, deep.cy * 4 + 2, '2'), 'water-mask-conflict', true],
    ['funda: margem rasa só na beirada da célula', mask(deep.cx * 4, deep.cy * 4, '2'), 'water-mask-conflict', false],
    ['rasa: miolo fundo', mask(shallow.cx * 4 + 1, shallow.cy * 4 + 1, '33'), 'water-mask-conflict', true],
    ['rasa: miolo com 1 e 2', mask(shallow.cx * 4 + 1, shallow.cy * 4 + 1, '12'), 'water-mask-conflict', false]
  ];
  for (const [name, change, code, expected] of cases) {
    const r = check(change);
    assert.equal(codesOf(r).includes(code), expected, name + ': ' + JSON.stringify(codesOf(r)));
  }
});

test('polígono em cima de célula sólida é aceito, mesmo encostando na livre', () => {
  const r = check((b) => { mapOf(b).collisionShapes = [{id: 'pedra-torta', level: 0, mask: ['andar'], points: [[32, 0], [80, 0], [32, 32]]}]; });
  assert.deepEqual(codesOf(r), []);
});

test('escada para cada lado: o modelo liga só as pontas', () => {
  for (const [up, cell, ends, sides] of [['N', {cx: 2, cy: 2, cw: 1, ch: 2}, [[40, 24], [40, 72]], [[24, 48], [56, 48]]], ['E', {cx: 2, cy: 2, cw: 2, ch: 1}, [[72, 40], [24, 40]], [[48, 24], [48, 56]]]]) {
    const high = (x, y) => (up === 'N' ? y < 2 : x > 3);
    const rows = Array.from({length: 6}, (_, y) => Array.from({length: 6}, (_, x) => (high(x, y) ? '1' : '0')).join(''));
    const map = {width: 96, height: 96, grids: {collision: rows.map(() => '......'), level: rows, material: rows.map(() => 'gggggg'), materialLegend: {g: 'ground'}}, access: {}, stairs: [{id: 'e', up, from: 0, to: 1, cell}], entities: [], doors: []};
    const model = buildModel(map);
    const reach = createReach(model, {...fresh().world});
    const from = (p) => { const seen = reach.blank(); reach.flood(seen, p, 0); return seen; };
    const middle = {x: (cell.cx + cell.cw / 2) * 16, y: (cell.cy + cell.ch / 2) * 16};
    const seen = from(middle);
    for (const [x, y] of ends) assert.ok(reach.reached(seen, {x, y}, 0), up + ' ponta ' + x + ',' + y);
    assert.equal(model.levelAt({x: ends[0][0], y: ends[0][1]}), 1);
    assert.equal(model.levelAt({x: ends[1][0], y: ends[1][1]}), 0);
    /* Pela lateral não se entra: um passo de 16 px atravessaria a beirada. */
    for (const [x, y] of sides) assert.ok(model.obstacles.some((o) => o.type === 'ledge' && sweepHits(middle, {x, y}, fresh().world.player.footprint, o)), up + ' lateral ' + x + ',' + y);
  }
});

test('contas: encostar não é entrar, e caixa sem espessura barra', () => {
  const foot = {left: 5, right: 5, up: 4, down: 2};
  const wall = {x0: 16, y0: 0, x1: 16, y1: 16};
  assert.equal(sweepHits({x: 11, y: 8}, {x: 11, y: 12}, foot, wall), false);
  assert.equal(sweepHits({x: 11, y: 8}, {x: 11.01, y: 8}, foot, wall), true);
  assert.equal(sweepHits({x: 0, y: 8}, {x: 400, y: 8}, foot, wall), true);
  assert.equal(segmentHits({x: 0, y: 0}, {x: 10, y: 10}, {x0: 10, y0: 0, x1: 20, y1: 10}), false);
});

test('contas: polígonos', () => {
  const ok = [[0, 0], [16, 0], [0, 16]];
  assert.equal(polygonProblem(ok, 32, 32), null);
  assert.equal(polygonProblem([...ok].reverse(), 32, 32), null);
  assert.match(polygonProblem([[0, 0], [16, 0], [33, 16]], 32, 32), /sai do mapa/);
  assert.match(polygonProblem([[0, 0], [8, 0], [16, 0], [0, 16]], 32, 32), /em linha/);
  assert.match(polygonProblem([[0, 0], [16, 0], [4, 4], [0, 16]], 32, 32), /convexo/);
  /* Estrela de cinco pontas: vira sempre para o mesmo lado, mas dá duas voltas. */
  const star = [0, 2, 4, 1, 3].map((k) => [16 + 15 * Math.cos(k * 2 * Math.PI / 5), 16 + 15 * Math.sin(k * 2 * Math.PI / 5)]);
  assert.match(polygonProblem(star, 32, 32), /cruza/);
  assert.equal(polygonHitsBox(ok, {x0: 16, y0: 0, x1: 32, y1: 16}), false);
  assert.equal(polygonHitsBox(ok, {x0: 8, y0: 8, x1: 24, y1: 24}), false);
  assert.equal(polygonHitsBox(ok, {x0: 7, y0: 7, x1: 24, y1: 24}), true);
});

test('os schemas só usam palavras que o leitor entende', () => {
  const dir = new URL('../schema/', import.meta.url);
  const files = readdirSync(dir);
  assert.deepEqual(files.sort(), ['art.schema.json', 'map.schema.json', 'world.schema.json']);
  const WORDS = new Set(['$schema', 'title', 'description', '$defs', '$ref', 'type', 'const', 'enum', 'pattern', 'maxLength', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'required', 'properties', 'additionalProperties', 'propertyNames', 'items', 'minItems', 'maxItems', 'uniqueItems', 'allOf', 'if', 'then', 'else']);
  const visit = (s, where) => {
    if (typeof s === 'boolean') return;
    for (const [k, v] of Object.entries(s)) {
      assert.ok(WORDS.has(k), where + ': ' + k);
      if (k === 'properties' || k === '$defs') for (const [n, q] of Object.entries(v)) visit(q, where + '.' + n);
      else if (['items', 'additionalProperties', 'propertyNames', 'if', 'then', 'else'].includes(k)) visit(v, where + '.' + k);
      else if (k === 'allOf') v.forEach((q, i) => visit(q, where + '.allOf' + i));
    }
  };
  for (const f of files) visit(JSON.parse(readFileSync(new URL(f, dir))), f);
  assert.throws(() => schemaErrors({oneOf: []}, 1), /não suportada/);
  assert.throws(() => schemaErrors({$defs: {}, $ref: '#/$defs/nada'}, 1), /\$ref/);
});
