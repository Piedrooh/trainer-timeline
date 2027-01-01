/* Mede o custo de 100 e 500 corpos por passo num mundo sintético.
   É uma referência da máquina onde roda. Não diz quantos quadros por segundo um celular fará.
     node prototypes/ranger-field/geometry/tools/medir.mjs */
import {cpus} from 'node:os';
import {performance} from 'node:perf_hooks';
import {SHAPE_NAMES, clearanceAt, createWorld, intentDelta, moveCircle} from '../index.js';

const COLS = 256;
const ROWS = 192;
const STEPS = 1200;
const WARM = 300;
const RADII = [4, 5, 7, 7, 7.5, 10, 14];

function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rnd = random(1);
const legend = {'.': null};
SHAPE_NAMES.forEach((n, i) => { legend[String.fromCharCode(65 + i)] = n; });
const letters = Object.keys(legend).filter((c) => c !== '.');
const rows = Array.from({length: ROWS}, () => Array.from({length: COLS}, () => (rnd() < 0.12 ? letters[Math.floor(rnd() * letters.length)] : '.')).join(''));
const t0 = performance.now();
const world = createWorld({width: COLS * 16, height: ROWS * 16, cells: {rows, legend}});
const built = performance.now() - t0;

const at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * q)];
const f = (v, n = 2) => v.toFixed(n);

function run(actors, distance) {
  const r = random(7);
  const crowd = Array.from({length: actors}, (_, i) => {
    const body = {radius: RADII[i % RADII.length]};
    let p;
    do p = {x: r() * world.width, y: r() * world.height}; while (!clearanceAt(world, body, p).fits);
    return {body, p, d: {x: 0, y: 0}};
  });
  const probe = {cells: 0, shapes: 0};
  const times = [];
  let touched = 0;
  for (let s = 0; s < STEPS + WARM; s++) {
    for (const a of crowd) if (s === 0 || r() < 0.03) {
      const k = Math.floor(r() * 8) * Math.PI / 4;
      a.d = intentDelta(Math.cos(k), Math.sin(k), distance);
    }
    const start = performance.now();
    for (const a of crowd) {
      const q = moveCircle(world, a.body, a.p, a.d);
      a.p = q;
      if (q.contacts.length) touched++;
    }
    if (s >= WARM) times.push(performance.now() - start);
  }
  for (const a of crowd) moveCircle(world, a.body, a.p, a.d, probe);
  console.log(['', actors, distance, f(at(times, 0.5), 3) + ' ms', f(at(times, 0.95), 3) + ' ms', f(at(times, 1), 3) + ' ms', f(at(times, 0.5) * 1000 / actors) + ' µs',
    Math.round(100 * touched / actors / (STEPS + WARM)) + '%', f(probe.cells / actors, 1), f(probe.shapes / actors, 1), ''].join(' | ').trim());
}

console.log(`Node ${process.version}, ${process.platform} ${process.arch}, ${cpus()[0].model.trim()} (${cpus().length} núcleos), um processo só`);
console.log(`Mundo: ${COLS} × ${ROWS} células, ${world.shapes.length} peças, montado em ${f(built, 1)} ms. ${STEPS} passos por linha.`);
console.log('| Corpos | px por passo | Passo, mediana | p95 | Pior | Por corpo | Encostando | Células | Peças |\n|---|---|---|---|---|---|---|---|---|');
for (const distance of [1.5, 16, 200]) for (const actors of [100, 500]) run(actors, distance);

/* Quem começa apertado custa mais: é medido de novo a cada trecho curto até caber. */
const hall = createWorld({width: 640, height: 320, cells: {rows: Array.from({length: 20}, (_, i) => (i === 10 ? '#' : '.').repeat(40)), legend: {'.': null, '#': 'full'}}});
console.log('\n| Um corpo de raio 7 ao lado de uma parede reta | px por passo | Tempo |\n|---|---|---|');
for (const [name, y, distance, n] of [['com espaço', 100, 1.5, 20000], ['2 px da parede (apertado)', 158, 1.5, 4000], ['2 px da parede (apertado)', 158, 90, 200]]) {
  const all = [];
  for (let round = 0; round < 9; round++) {
    const start = performance.now();
    for (let i = 0; i < n; i++) moveCircle(hall, {radius: 7}, {x: 50 + i % 200, y}, {x: distance, y: 0});
    all.push((performance.now() - start) * 1000 / n);
  }
  console.log(['', name, distance, f(at(all, 0.5), 1) + ' µs', ''].join(' | ').trim());
}
