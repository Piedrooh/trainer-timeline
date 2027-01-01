/* Compara a fila com o laço de hoje: mesmo habitat, mesma população, mesma semente, mesmo passo, mesma máquina.
   O tempo inclui tudo do movimento local: refazer ou atualizar o índice, achar vizinhos, decidir a vez, conferir o chão e andar.
   Não inclui desenho, procura de caminho nem rotina. É uma referência da máquina onde roda; não diz nada de quadros por segundo.
     node --expose-gc tools/medir.mjs [--json] */
import {spawnSync} from 'node:child_process';
import {cpus} from 'node:os';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {createMicroScheduler} from '../index.js';
import {population, reference, scheduled} from './habitat.mjs';

const DT = 1 / 60;
const WARM = 900;
const FRAMES = 3600;
const ROUNDS = 5;
const SIZES = [100, 500, 501, 900, 1500];
/* A vista é a de um celular em pé. Em Posto, sem vista, o mapa inteiro aparece, como no computador. */
const PLACES = [
  {name: 'centro', label: 'Posto, mapa inteiro à vista'},
  {name: 'lago', label: 'Lago, vista de celular', view: {x: 600, y: 0, w: 320, h: 560}},
  {name: 'aberto', label: 'campo aberto sintético, vista de celular', view: {x: 1800, y: 900, w: 320, h: 560}}
];

const build = (kind, pop, place) => (kind === 'hoje' ? reference(pop)
  : scheduled(pop, {createMicroScheduler, view: place.view, syncAll: kind === 'lista'}));

function measure(kind, place, n, seed) {
  const pop = population(place.name, n, seed);
  globalThis.gc();
  const before = process.memoryUsage().heapUsed;
  const run = build(kind, pop, place);
  for (let i = 0; i < WARM; i++) run.frame(DT);
  globalThis.gc();
  const heap = process.memoryUsage().heapUsed - before;
  const walked = pop.ws.reduce((a, W) => a + W.walked, 0);
  const times = new Float64Array(FRAMES);
  for (let i = 0; i < FRAMES; i++) {
    const a = performance.now();
    run.frame(DT);
    times[i] = performance.now() - a;
  }
  const total = times.reduce((a, b) => a + b, 0);
  times.sort();
  const at = (p) => times[Math.floor(FRAMES * p)];
  return {total: total / (FRAMES * DT), p50: at(0.5), p95: at(0.95), p99: at(0.99), max: times[FRAMES - 1],
    heap, walked: (pop.ws.reduce((a, W) => a + W.walked, 0) - walked) / n / (FRAMES * DT)};
}

/* Contagem à parte, para o contador não entrar no tempo. */
function count(kind, place, n, seed) {
  const c = {consultas: 0, vistos: 0};
  const pop = population(place.name, n, seed, c);
  const run = build(kind, pop, place);
  let scanned = 0;
  let served = 0;
  for (let i = 0; i < WARM + 1200; i++) {
    if (i === WARM) c.vistos = 0;
    const k = run.frame(DT);
    if (i >= WARM) {
      served += k;
      if (run.tail) scanned += run.tail.scanned;
    }
  }
  return {served: served / 20, scanned: (run.tail ? scanned : c.vistos) / 20};
}

const median = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];

if (process.argv[2] === '--um') {
  const [kind, name, n, seed] = process.argv.slice(3);
  const place = PLACES.find((p) => p.name === name);
  console.log(JSON.stringify({...measure(kind, place, +n, +seed), ...(seed === '1' ? count(kind, place, +n, 1) : {})}));
} else {
  const me = fileURLToPath(import.meta.url);
  const rows = [];
  for (const place of PLACES) {
    for (const n of SIZES) {
      const got = {hoje: [], fila: [], lista: []};
      /* Um processo por medida, alternando os lados, para um não aquecer nem sujar o outro. */
      for (let seed = 1; seed <= ROUNDS; seed++) {
        for (const kind of Object.keys(got)) {
          const r = spawnSync(process.execPath, ['--expose-gc', '--min-semi-space-size=64', '--max-semi-space-size=64', me, '--um', kind, place.name, String(n), String(seed)], {encoding: 'utf8'});
          if (r.status !== 0) throw new Error(r.stderr);
          got[kind].push(JSON.parse(r.stdout));
        }
      }
      for (const [kind, list] of Object.entries(got)) {
        const row = {place: place.label, n, kind};
        for (const k of Object.keys(list[0])) row[k] = median(list.filter((v) => k in v).map((v) => v[k]));
        rows.push(row);
      }
    }
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else {
    console.log(cpus()[0].model.trim() + ', Node ' + process.version + ', mediana de ' + ROUNDS + ' sementes, 60 s simulados a 60 quadros por segundo');
    for (const r of rows) {
      console.log([r.place, r.n, r.kind, 'ms/s ' + r.total.toFixed(2), 'p50 ' + r.p50.toFixed(3), 'p95 ' + r.p95.toFixed(3), 'p99 ' + r.p99.toFixed(3),
        'pior ' + r.max.toFixed(2), 'memória ' + (r.heap / 1024).toFixed(0) + ' KB',
        'vezes/s ' + r.served.toFixed(0), 'corpos vistos/s ' + r.scanned.toFixed(0), 'px/s ' + r.walked.toFixed(2)].join(' | '));
    }
  }
}
