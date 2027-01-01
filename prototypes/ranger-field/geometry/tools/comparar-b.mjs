/* Compara a base da FIELD-B-R2 (10 × 6 px) com o círculo, usando o código dela só para leitura.
   Nada da FIELD-B está copiado aqui: passe o caminho de um checkout separado da branch dela.
     node prototypes/ranger-field/geometry/tools/comparar-b.mjs <checkout>/prototypes/ranger-field/motion */
import {readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {clearanceAt, createWorld, moveCircle} from '../index.js';

if (!process.argv[2]) {
  console.error('Falta o caminho da pasta motion da FIELD-B-R2.');
  process.exit(2);
}
const root = resolve(process.argv[2]);
const load = (p) => import(pathToFileURL(join(root, p)).href);
const {compileMap} = await load('src/map.js');
const {DEFAULT_FOOTPRINT: F, moveBody, overlapsSolid} = await load('src/collision.js');
const fixture = (n) => JSON.parse(readFileSync(join(root, 'fixtures', n + '.json'), 'utf8'));

/* Rascunho do adaptador: cada caixa da FIELD-B vira um polígono, e cada borda sem espessura, uma parede fina.
   O que pede habilidade vai para a família 2, que o host tira da máscara quando a habilidade está confirmada. */
function toWorld(map) {
  const boxes = new Set();
  map.near(0, 0, map.width, map.height, (b) => { boxes.add(b); });
  const shapes = [...boxes].map((b, i) => {
    const base = {id: 'b' + i, groups: b.requires === null ? 1 : 2};
    if (b.x0 === b.x1 || b.y0 === b.y1) return {...base, segment: [{x: b.x0, y: b.y0}, {x: b.x1, y: b.y1}]};
    return {...base, points: [{x: b.x0, y: b.y0}, {x: b.x1, y: b.y0}, {x: b.x1, y: b.y1}, {x: b.x0, y: b.y1}]};
  });
  return createWorld({width: map.width, height: map.height, shapes});
}

const plain = (rows) => compileMap({schemaVersion: 1, id: 'liso', width: rows[0].length * 16, height: rows.length * 16, cellSize: 16,
  collision: {rows}, elevation: {rows: rows.map((r) => '0'.repeat(r.length))}, materials: {rows: rows.map((r) => 'c'.repeat(r.length)), legend: {c: 'ground'}}});
const space = (map) => ({map, pass: new Set(), blockers: []});
const px = (v) => (Math.round(v * 1000) / 1000).toString().replace('.', ',');

console.log('## Distância do ponto do pé até a parede, parado contra um bloco de 16 px\n');
console.log('| Parede | FIELD-B-R2 | raio 3 | raio 5 | raio 7 |\n|---|---|---|---|---|');
const block = plain(Array.from({length: 11}, (_, y) => (y === 5 ? '.....#.....' : '...........')));
const blockWorld = toWorld(block);
for (const [name, from, d, gap] of [['à direita', {x: 40, y: 88}, [60, 0], (p) => 80 - p.x], ['à esquerda', {x: 136, y: 88}, [-60, 0], (p) => p.x - 96],
  ['abaixo', {x: 88, y: 40}, [0, 60], (p) => 80 - p.y], ['acima', {x: 88, y: 136}, [0, -60], (p) => p.y - 96]]) {
  const b = gap(moveBody(space(block), F, from, ...d));
  console.log('| ' + [name, b, ...[3, 5, 7].map((radius) => gap(moveCircle(blockWorld, {radius}, from, {x: d[0], y: d[1]})))].map((v) => typeof v === 'number' ? px(v) : v).join(' | ') + ' |');
}

console.log('\n## Onde o pé cabe nas fixtures da FIELD-B\n');
console.log('Pontos de 1 px aonde se chega a partir do início, sem habilidade.\n');
console.log('| Mapa | FIELD-B-R2 | raio 3 | raio 5 | raio 7 |\n|---|---|---|---|---|');
const notes = [];
for (const [name, start] of [['campo-prova', {x: 184, y: 136}], ['casa-prova', {x: 72, y: 104}]]) {
  const source = fixture(name);
  const map = compileMap(source);
  const world = toWorld(map);
  const flood = (fits, go) => {
    const seen = new Uint8Array(map.width * map.height);
    const todo = [start.y * map.width + start.x];
    if (!fits(start.x, start.y)) return seen;
    seen[todo[0]] = 1;
    while (todo.length) {
      const i = todo.pop();
      const x = i % map.width;
      const y = (i - x) / map.width;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + dy) * map.width + x + dx;
        if (x + dx < 0 || y + dy < 0 || x + dx >= map.width || y + dy >= map.height || seen[j] || !fits(x + dx, y + dy)) continue;
        const p = go(x, y, dx, dy);
        if (Math.abs(p.x - x - dx) > 0.001 || Math.abs(p.y - y - dy) > 0.001) continue;
        seen[j] = 1;
        todo.push(j);
      }
    }
    return seen;
  };
  const s = space(map);
  const byB = flood((x, y) => !overlapsSolid(s, F, x, y), (x, y, dx, dy) => moveBody(s, F, {x, y}, dx, dy));
  const byR = [3, 5, 7].map((radius) => flood((x, y) => clearanceAt(world, {radius}, {x, y}).fits, (x, y, dx, dy) => moveCircle(world, {radius}, {x, y}, {x: dx, y: dy})));
  const sum = (a) => a.reduce((n, v) => n + v, 0);
  console.log('| ' + [name, sum(byB), ...byR.map((a) => sum(a) + ' (' + Math.round(100 * sum(a) / sum(byB)) + '%)')].join(' | ') + ' |');
  const seven = byR[2];
  for (const d of map.doors) {
    let inside = 0;
    for (let y = Math.ceil(d.y0); y < d.y1; y++) for (let x = Math.ceil(d.x0); x < d.x1; x++) inside += seven[y * map.width + x];
    const c = clearanceAt(world, {radius: 7}, d.arrival);
    notes.push(`- ${name}, porta \`${d.id}\`: chegada a ${px(c.distance)} px da parede (${c.fits ? 'cabe' : 'não cabe'} o raio 7); ${inside ? 'o pé com raio 7 alcança o gatilho' : 'o pé com raio 7 não alcança o gatilho'}${d.requiresAbility ? ' (porta com habilidade)' : ''}.`);
  }
  const cells = [];
  for (let cy = 0; cy < map.rows; cy++) for (let cx = 0; cx < map.cols; cx++) {
    const i = (cy * 16 + 8) * map.width + cx * 16 + 8;
    if (byB[i] && !seven[i]) cells.push(cx + ',' + cy);
  }
  notes.push(`- ${name}: centros de célula que a FIELD-B-R2 alcança e o raio 7 não: ${cells.length ? cells.join(' · ') : 'nenhum'}.`);
}
console.log('\n' + notes.join('\n'));

console.log('\n## Custo na mesma máquina, mesmo mapa, mesmos pedidos\n');
console.log('| px por passo | FIELD-B-R2, só a base | Círculo, raio 7 |\n|---|---|---|');
{
  const map = compileMap(fixture('campo-prova'));
  const world = toWorld(map);
  const s = space(map);
  const spots = [];
  for (let y = 8; y < map.height; y += 5) for (let x = 8; x < map.width; x += 5) if (clearanceAt(world, {radius: 7}, {x, y}).fits && !overlapsSolid(s, F, x, y)) spots.push({x, y});
  const cost = (fn) => {
    const all = [];
    for (let round = 0; round < 60; round++) {
      const t = performance.now();
      for (let i = 0; i < spots.length; i++) fn(spots[i], i % 8 * Math.PI / 4);
      all.push((performance.now() - t) * 1000 / spots.length);
    }
    return all.slice(20).sort((a, b) => a - b)[20];
  };
  for (const far of [80 / 60, 16, 200]) {
    const b = cost((p, a) => moveBody(s, F, p, Math.cos(a) * far, Math.sin(a) * far));
    const c = cost((p, a) => moveCircle(world, {radius: 7}, p, {x: Math.cos(a) * far, y: Math.sin(a) * far}));
    console.log(`| ${px(far)} | ${px(Math.round(b * 100) / 100)} µs | ${px(Math.round(c * 100) / 100)} µs |`);
  }
}
