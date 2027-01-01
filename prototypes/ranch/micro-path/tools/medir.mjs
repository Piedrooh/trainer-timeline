/* Custo do navegador contra a busca atual do rancho, na mesma máquina, com os mesmos mapas, corpos, saídas e destinos.
     node --expose-gc prototypes/ranch/micro-path/tools/medir.mjs [cena] [parte]
   É referência desta máquina. Não diz quantos quadros por segundo um celular fará. */
import {performance} from 'node:perf_hooks';
import {cpus} from 'node:os';
import {createFollowQueue, createNavigator, ranchOracle} from '../index.js';
import {Field} from '../src/field.js';
import {createPlanner} from '../src/planner.js';
import {engineFor, reserve, residentBody} from './base-rancho.mjs';

const WIDTHS = [17, 24, 32, 40, 52, 64, 78];
const REPEAT = 3;
/* 'Quente': as mesmas perguntas já foram feitas quatro vezes, dos dois lados. */
const WARM = 4;
const lcg = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
const sorted = (l) => [...l].sort((a, b) => a - b);
const mid = (l) => sorted(l)[l.length >> 1];
const at = (l, q) => sorted(l)[Math.min(l.length - 1, Math.floor(l.length * q))];
const br = (v, n = 2) => v.toFixed(n).replace('.', ',');
const heap = () => { if (!globalThis.gc) return NaN; globalThis.gc(); globalThis.gc(); return process.memoryUsage().heapUsed + process.memoryUsage().arrayBuffers; };

/* Mesmos pedidos para os dois lados. `goals` é quantos destinos diferentes existem (0 = um por ator). */
function requests(name, n, goals, {near = Infinity, seed = 11} = {}) {
  const oracle = ranchOracle(reserve.cenas[name]);
  const rnd = lcg(seed);
  const big = residentBody(78);
  const nav = createNavigator();
  nav.setScene({scope: 'm', sceneSerial: 1, mapId: name, oracle});
  const read = WIDTHS.map((w) => oracle.readBody(residentBody(w)));
  /* Só entram pontos em que todos os tamanhos cabem e que o maior alcança: assim os dois lados fazem o mesmo trabalho útil. */
  const free = (from) => {
    for (let i = 0; i < 20000; i++) {
      const x = from ? from.x + (rnd() - 0.5) * 2 * near : rnd() * oracle.width;
      const y = from ? from.y + (rnd() - 0.5) * 2 * near : rnd() * oracle.height;
      if (read.every((b) => oracle.canStand(b, x, y)) && (!hub || nav.reaches(big, hub, {x, y}))) return {x, y};
    }
    throw new Error('sem lugar livre em ' + name);
  };
  let hub = null;
  const first = free(null);
  hub = first;
  const anchors = Array.from({length: goals}, () => free(null));
  return Array.from({length: n}, (_, i) => {
    const body = residentBody(WIDTHS[i % WIDTHS.length]);
    const from = free(null);
    return {id: 'a' + i, body, from, to: goals ? anchors[i % goals] : free(near < Infinity ? from : null)};
  });
}
const ask = (r, more) => ({scope: 'm', sceneSerial: 1, actorId: r.id, intentVersion: 1, bodyVersion: 1, movementMode: 'walk', position: r.from, target: r.to, dt: 0, body: r.body, ...more});

function runMine(name, list, warm) {
  const oracle = ranchOracle(reserve.cenas[name]);
  const nav = createNavigator();
  const scene = {scope: 'm', sceneSerial: 1, mapId: name, oracle};
  nav.setScene(scene);
  const pass = () => { const per = []; let ok = 0; for (const r of list) { const a = performance.now(); if (nav.navigate(ask(r)).status === 'moving') ok++; per.push(performance.now() - a); } return {per, ok}; };
  for (let k = 0; warm && k < WARM; k++) { pass(); nav.setScene(scene); }
  const before = {...nav.stats()};
  const {per, ok} = pass();
  const s = nav.stats();
  return {total: per.reduce((a, b) => a + b, 0), p50: at(per, 0.5), p95: at(per, 0.95), max: Math.max(...per), ok, cells: s.settled + s.searched - before.settled - before.searched, cache: s.cache};
}
function runEngine(name, list, warm) {
  const pass = (E) => { const per = []; let ok = 0; for (const r of list) { const a = performance.now(); if (E.busca({...r.body, x: r.from.x, y: r.from.y, m: {}, nada: 0, lv: 0}, r.to.x, r.to.y, {}).length) ok++; per.push(performance.now() - a); } return {per, ok}; };
  const E = engineFor(name);
  for (let k = 0; warm && k < WARM; k++) pass(E);
  const {per, ok} = pass(E);
  const C = engineFor(name, {count: true});
  if (warm) pass(C);
  C.ops.cells = 0;
  pass(C);
  return {total: per.reduce((a, b) => a + b, 0), p50: at(per, 0.5), p95: at(per, 0.95), max: Math.max(...per), ok, cells: C.ops.cells};
}

function table(title, name, goals, options) {
  console.log('\n### ' + title + ' (' + name + ')\n');
  console.log('| Consultas | Estado | Busca atual | Navegador | Casas abertas: atual / navegador | p95 por consulta: atual / navegador | Pior consulta: atual / navegador |');
  console.log('|---|---|---|---|---|---|---|');
  for (const n of [100, 500, 900, 1500]) {
    const list = requests(name, n, goals, options);
    for (const warm of [false, true]) {
      const E = [];
      const M = [];
      for (let k = 0; k < REPEAT; k++) { E.push(runEngine(name, list, warm)); M.push(runMine(name, list, warm)); }
      if (E[0].ok !== n || M[0].ok !== n) console.log('atenção: chegaram ' + E[0].ok + ' na busca atual e ' + M[0].ok + ' no navegador, de ' + n);
      const m = (l, k) => mid(l.map((x) => x[k]));
      console.log('| ' + [n, warm ? 'quente' : 'frio', br(m(E, 'total')) + ' ms', br(m(M, 'total')) + ' ms', E[0].cells.toLocaleString('pt-BR') + ' / ' + M[0].cells.toLocaleString('pt-BR'),
        br(m(E, 'p95'), 3) + ' / ' + br(m(M, 'p95'), 3) + ' ms', br(m(E, 'max')) + ' / ' + br(m(M, 'max')) + ' ms'].join(' | ') + ' |');
    }
  }
}

/* Todos andando ao mesmo tempo, 30 passos por segundo, sem vizinhos: o custo de conferir e mover em cada passo. */
function walking(name) {
  console.log('\n### Andando de verdade, 300 passos de 33 ms (' + name + ')\n');
  console.log('"Entrando aos poucos": só 12 atores novos por passo, o papel da MICRO-A. Os outros esperam a vez.\n');
  console.log('| Atores | Entrada | Por passo, mediana | p95 | Pior passo | Por ator na mediana | Chegaram | Dentro de parede |\n|---|---|---|---|---|---|---|---|');
  for (const n of [100, 500, 900, 1500]) for (const gate of [Infinity, 12]) {
    const list = requests(name, n, 12);
    const oracle = ranchOracle(reserve.cenas[name]);
    const nav = createNavigator();
    nav.setScene({scope: 'm', sceneSerial: 1, mapId: name, oracle});
    const pos = list.map((r) => r.from);
    const done = new Set();
    const ticks = [];
    let bad = 0;
    const bodies = list.map((r) => oracle.readBody(r.body));
    for (let t = 0; t < 300; t++) {
      const a = performance.now();
      for (let i = 0; i < Math.min(n, (t + 1) * gate); i++) {
        const r = nav.navigate(ask(list[i], {position: pos[i], dt: 0.033, speed: 60}));
        if (r.status === 'moving') pos[i] = r.step; else if (r.status === 'arrived') done.add(i);
      }
      ticks.push(performance.now() - a);
      for (let i = 0; i < n; i++) if (!oracle.canStand(bodies[i], pos[i].x, pos[i].y)) bad++;
    }
    console.log('| ' + [n, gate === Infinity ? 'todos no mesmo passo' : 'aos poucos', br(mid(ticks)) + ' ms', br(at(ticks, 0.95)) + ' ms', br(Math.max(...ticks)) + ' ms', br(mid(ticks) * 1000 / n) + ' µs', done.size, bad].join(' | ') + ' |');
  }
}

function memory(name) {
  const held = [];
  console.log('\n### Memória (' + name + ', 12 destinos)\n');
  console.log('| Atores | Busca atual: grades | Navegador: grades e campos | Navegador: por ator, com caminho e rastro |\n|---|---|---|---|');
  for (const n of [100, 500, 900, 1500]) {
    const list = requests(name, n, 12);
    const E = engineFor(name);
    /* Guarda os motores até o fim: um que fosse recolhido no meio apareceria como memória negativa no seguinte. */
    held.push(E);
    const h0 = heap();
    for (const r of list) E.busca({...r.body, x: r.from.x, y: r.from.y, m: {}, nada: 0, lv: 0}, r.to.x, r.to.y, {});
    const h1 = heap();
    const nav = createNavigator();
    nav.setScene({scope: 'm', sceneSerial: 1, mapId: name, oracle: ranchOracle(reserve.cenas[name])});
    const pos = list.map((r) => r.from);
    const h2 = heap();
    for (let t = 0; t < 120; t++) list.forEach((r, i) => { const a = nav.navigate(ask(r, {position: pos[i], dt: 0.033, speed: 60})); if (a.status === 'moving') pos[i] = a.step; });
    const h3 = heap();
    const cache = nav.stats().cache.bytes;
    console.log('| ' + [n, br((h1 - h0) / 1048576) + ' MB', br(cache / 1048576) + ' MB', br(Math.max(0, h3 - h2 - cache) / n / 1024) + ' KB'].join(' | ') + ' |');
    held.push(nav);
  }
}

function queue(name) {
  console.log('\n### Fila de seguidores, 600 passos (' + name + ')\n');
  console.log('| Seguidores | Por passo, mediana | p95 | Pior passo |\n|---|---|---|---|');
  const list = requests(name, 2, 0);
  for (const n of [1, 6, 30, 100]) {
    const nav = createNavigator();
    nav.setScene({scope: 'm', sceneSerial: 1, mapId: name, oracle: ranchOracle(reserve.cenas[name])});
    const line = createFollowQueue(nav);
    const lead = {...list[0].from};
    const row = Array.from({length: n}, (_, i) => ({actorId: 'f' + i, ...list[0].from, body: residentBody(WIDTHS[i % 4]), bodyVersion: 1, movementMode: 'walk', speed: 60}));
    const ticks = [];
    for (let t = 0; t < 600; t++) {
      const to = t % 400 < 200 ? list[0].to : list[1].to;
      const g = nav.navigate({...ask({id: 'lider', body: {r: 6, h: 30}, from: {...lead}, to}), intentVersion: Math.floor(t / 200), dt: 0.033, speed: 80});
      if (g.step) Object.assign(lead, g.step);
      const a = performance.now();
      const r = line.update({scope: 'm', sceneSerial: 1, dt: 0.033, leader: {id: 'lider', ...lead, r: 6}, followers: row});
      ticks.push(performance.now() - a);
      r.followers.forEach((f, i) => { if (f.step) Object.assign(row[i], f.step); });
    }
    console.log('| ' + [n, br(mid(ticks), 3) + ' ms', br(at(ticks, 0.95), 3) + ' ms', br(Math.max(...ticks), 3) + ' ms'].join(' | ') + ' |');
  }
}

/* Todos pedem caminho no mesmo passo, com o trabalho caro limitado por quadro. Mostra o que o limite segura e o que custa em espera. */
function limited(name) {
  console.log('\n### Trabalho caro limitado por quadro: todos pedem no primeiro, destinos próprios no mapa todo (' + name + ')\n');
  console.log('| Atores | Unidades por quadro | Pior quadro | p95 dos quadros com conta | Maior gasto num quadro | Última resposta no quadro | Tempo somado |\n|---|---|---|---|---|---|---|');
  for (const n of [100, 500, 900]) {
    const list = requests(name, n, 0);
    for (const most of [Infinity, 8000, 4000, 2000, 1000]) {
      const runs = [];
      for (let k = 0; k < REPEAT; k++) {
        const nav = createNavigator();
        nav.setScene({scope: 'm', sceneSerial: 1, mapId: name, oracle: ranchOracle(reserve.cenas[name])});
        const ticks = [];
        let big = 0;
        let wait = list;
        while (wait.length) {
          const before = nav.stats().work;
          const a = performance.now();
          nav.beginFrame({work: most === Infinity ? null : most});
          wait = wait.filter((r) => nav.navigate(ask(r)).reason === 'planning');
          ticks.push(performance.now() - a);
          big = Math.max(big, nav.stats().work - before);
        }
        runs.push({max: Math.max(...ticks), p95: at(ticks, 0.95), big, frames: ticks.length, total: ticks.reduce((a, b) => a + b, 0)});
      }
      const m = (k) => mid(runs.map((r) => r[k]));
      console.log('| ' + [n, most === Infinity ? 'sem limite' : most, br(m('max')) + ' ms', br(m('p95')) + ' ms', m('big').toLocaleString('pt-BR'), m('frames'), br(m('total'), 0) + ' ms'].join(' | ') + ' |');
    }
  }
}

/* Quanto custa cada pedaço que a busca não conta, sozinho, no pior caso visto. */
function pieces(name) {
  const oracle = ranchOracle(reserve.cenas[name]);
  const rnd = lcg(3);
  const rows = {};
  const note = (k, ms, units) => { const r = rows[k] ??= {ms: [], units: []}; r.ms.push(ms); r.units.push(units); };
  for (const v of [17, 40, 78]) {
    const raw = residentBody(v);
    const body = oracle.readBody(raw);
    const free = () => { for (;;) { const p = {x: rnd() * oracle.width, y: rnd() * oracle.height}; if (oracle.canStand(body, p.x, p.y)) return p; } };
    for (let k = 0; k < 12; k++) {
      const planner = createPlanner();
      const map = planner.openMap(name, oracle);
      const {work} = planner;
      const time = (label, run) => { const u = work.spent; const a = performance.now(); const out = run(); note(label, performance.now() - a, work.spent - u); return out; };
      const [a, b] = [free(), free()];
      const grid = time('Abrir a grade de um tamanho novo', () => planner.gridOf(map, body));
      const [c] = time('Entrar na grade (até 4 casas), casas nunca vistas', () => grid.attach(a.x, a.y, body, 4));
      time('Entrar na grade, casas já vistas', () => grid.attach(a.x, a.y, body, 4));
      if (c === undefined) continue;
      time('Marcar o pedaço inteiro do mapa, grade vazia', () => grid.partOf(c));
      const [g] = grid.attach(b.x, b.y, body, 1);
      if (g === undefined) continue;
      const field = time('Abrir um campo', () => new Field(grid, [[g, 0]]));
      time('Campo do mapa inteiro, grade pronta', () => { const wide = {left: Infinity, cells: Infinity, spent: 0}; field.settle(-1, wide); work.spent += wide.spent; });
      if (!field.has(c)) continue;
      planner.search.drop();
      const t0 = planner.search(grid, [[c, 0]], g);
      time('Esticar o caminho achado', () => planner.pull(grid, body, [{...a, room: 0}, ...grid.points(t0.cells), {...b, room: 0}]));
      time('Parar perto: olhar 64 px em volta do destino', () => { for (const s of planner.nearby(grid, b, 64)) void s; });
      time('Parar perto: olhar 512 px em volta do destino', () => { for (const s of planner.nearby(grid, b, 512)) void s; });
    }
  }
  /* Uma volta por pessoas, com 6000 casas de teto por procura, no aperto de um anel fechado de gente. */
  for (let k = 0; k < 12; k++) {
    const nav = createNavigator();
    nav.setScene({scope: 'm', sceneSerial: 1, mapId: name, oracle});
    const body = oracle.readBody(residentBody(24));
    let p;
    do p = {x: 80 + rnd() * (oracle.width - 160), y: 80 + rnd() * (oracle.height - 160)}; while (!oracle.canStand(body, p.x, p.y));
    const list = requests(name, 1, 0, {seed: 40 + k});
    const q = {...ask({...list[0], body: residentBody(24)}), dt: 0.033, speed: 60};
    const first = nav.navigate(q);
    if (first.status !== 'moving') continue;
    const people = Array.from({length: 24}, (_, i) => ({id: 'g' + i, x: q.position.x + Math.cos(i * Math.PI / 12) * 70, y: q.position.y + Math.sin(i * Math.PI / 12) * 70, r: 12, moving: false}));
    people.push({id: 'perto', x: q.position.x + (first.nextWaypoint.x - q.position.x) * 0.01 + Math.sign(first.nextWaypoint.x - q.position.x) * 24, y: q.position.y, r: 8, moving: false});
    const a = performance.now();
    const r = nav.navigate({...q, blockers: people});
    if (r.work > 0) note('Volta em torno de 25 pessoas em anel', performance.now() - a, r.work);
  }
  /* Obstáculo que entra com todos andando: cada um confere de novo o próprio caminho. */
  for (const n of [100, 900]) for (const most of [null, 4000]) {
    const list = requests(name, n, 12);
    const own = ranchOracle(reserve.cenas[name]);
    const nav = createNavigator();
    nav.setScene({scope: 'm', sceneSerial: 1, mapId: name, oracle: own});
    for (const r of list) nav.navigate(ask(r));
    for (let k = 0; k < 6; k++) {
      const spot = list[k >> 1].to;
      const a = performance.now();
      const u = nav.stats().work;
      nav.beginFrame({work: most});
      own.setBlocked({x: spot.x + 8, y: spot.y + 8, width: 4, height: 4}, k % 2 === 0);
      for (const r of list) nav.navigate(ask(r));
      note('Obstáculo entra ou sai com ' + n + ' andando, ' + (most ? 'limite de ' + most + ' por quadro' : 'sem limite'), performance.now() - a, nav.stats().work - u);
      /* Deixa todos com caminho outra vez antes da próxima mudança. */
      nav.beginFrame({work: null});
      for (const r of list) nav.navigate(ask(r));
    }
  }
  console.log('\n### Pedaços fora da conta das casas abertas (' + name + ')\n');
  console.log('| Pedaço | Mediana | Pior | Unidades: mediana / pior |\n|---|---|---|---|');
  for (const [k, r] of Object.entries(rows)) console.log('| ' + [k, br(mid(r.ms), 3) + ' ms', br(Math.max(...r.ms), 2) + ' ms', Math.round(mid(r.units)).toLocaleString('pt-BR') + ' / ' + Math.max(...r.units).toLocaleString('pt-BR')].join(' | ') + ' |');
}

/* Aquecimento do compilador dos dois lados, fora da conta. */
for (const goals of [6, 0]) { const l = requests('campo', 400, goals); for (let k = 0; k < 3; k++) { runEngine('campo', l, false); runMine('campo', l, false); } }

const scene = process.argv[2] ?? 'lago';
const only = process.argv[3];
console.log('Máquina: ' + cpus()[0].model.trim() + ', ' + cpus().length + ' núcleos, Node ' + process.versions.node + ', um processo. Mediana de ' + REPEAT + ' rodadas.');
const parts = {
  dividido: () => table('12 destinos divididos por todos', scene, 12),
  longe: () => table('Um destino por ator, no mapa todo', scene, 0),
  perto: () => table('Um destino por ator, a até 128 px', scene, 0, {near: 128}),
  andando: () => walking(scene),
  fila: () => queue(scene),
  memoria: () => memory(scene),
  limite: () => limited(scene),
  pedacos: () => pieces(scene)
};
if (only !== undefined && !Object.hasOwn(parts, only)) throw new Error('partes: ' + Object.keys(parts).join(', '));
for (const [k, run] of Object.entries(parts)) if (only === undefined || only === k) run();
