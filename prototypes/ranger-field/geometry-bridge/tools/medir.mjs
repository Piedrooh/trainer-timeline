/* Custo de 100 e 500 consultas por quadro, nos dois perfis, no mesmo mapa e com os mesmos pedidos.
   É referência da máquina onde roda. Não diz quantos quadros por segundo um celular fará.
     node prototypes/ranger-field/geometry-bridge/tools/medir.mjs */
import {cpus} from 'node:os';
import {performance} from 'node:perf_hooks';
import {createBridge} from '../index.js';
import {loadDeps} from './deps.mjs';

const {motion, hooked, geometry, fixture} = await loadDeps();
const FRAMES = 400;
const WARM = 120;
const at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * q)];
const ms = (v) => v.toFixed(3).replace('.', ',');
const us = (v) => (v * 1000).toFixed(2).replace('.', ',');
const row = (...cells) => console.log('| ' + cells.join(' | ') + ' |');

function random(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const maps = [fixture('campo-prova'), fixture('casa-prova')];
const bridge = createBridge({motion: hooked, geometry, maps});
const map = hooked.compileMap(maps[0]);
const PROFILES = [['base antiga', {kind: 'footprint'}], ['círculo r3', {kind: 'circle', radius: 3}], ['círculo r5', {kind: 'circle', radius: 5}], ['círculo r7', {kind: 'circle', radius: 7}]];

console.log(`Node ${process.version}, ${cpus()[0].model.trim()} (${cpus().length} núcleos), um processo só. ${FRAMES} quadros por linha, depois de ${WARM} de aquecimento.\n`);

/* Os mesmos pontos e direções para todos: só lugares onde os quatro perfis cabem. */
function crowd(n) {
  const rnd = random(7);
  const list = [];
  while (list.length < n) {
    const p = {x: rnd() * 384, y: rnd() * 256};
    if (PROFILES.every(([, profile]) => bridge.locks({mapId: 'campo-prova', profile, at: p}).fits)) list.push({p, k: motion.DIRECTIONS[Math.floor(rnd() * 8)]});
  }
  return list;
}

/* Cada quadro cria um `space` por ator, como a FIELD-B faz. Quem bate numa parede troca de direção. */
function colliderRun(actors, profile, px) {
  const f = bridge.footprint(profile);
  const foot = f.collider ? f.collider.footprint : f;
  const list = crowd(actors);
  const pass = new Set();
  const times = [];
  for (let n = 0; n < FRAMES + WARM; n++) {
    const t = performance.now();
    for (const a of list) {
      const space = {map, pass, blockers: []};
      const q = hooked.moveBody(space, foot, a.p, a.k.x * px, a.k.y * px);
      if (Math.abs(q.x - a.p.x) + Math.abs(q.y - a.p.y) < px / 2) a.k = motion.DIRECTIONS[(motion.DIRECTIONS.indexOf(a.k) + 3) % 8];
      a.p = q;
    }
    if (n >= WARM) times.push(performance.now() - t);
  }
  return times;
}

function queryRun(actors, profile, px) {
  const list = crowd(actors).map((a) => ({mapId: 'campo-prova', profile, from: a.p, intent: {dx: a.k.x, dy: a.k.y}, distance: px, state: {abilities: []}}));
  const times = [];
  for (let n = 0; n < FRAMES + WARM; n++) {
    const t = performance.now();
    for (const q of list) bridge.move(q);
    if (n >= WARM) times.push(performance.now() - t);
  }
  return times;
}

for (const [title, fn] of [['Dentro do campo: só a colisão de um passo', colliderRun], ['Consulta avulsa `move()`: lê o estado, confere se cabe, anda e descreve o chão', queryRun]]) {
  console.log('### ' + title + '\n');
  row('Perfil', 'px por passo', '100: mediana', '100: p95', '500: mediana', '500: p95', '500: pior', 'por consulta');
  row(...Array(8).fill('---'));
  for (const px of [80 / 60, 16]) for (const [name, profile] of PROFILES) {
    const a = fn(100, profile, px);
    const b = fn(500, profile, px);
    row(name, px === 16 ? '16' : '1,33', ms(at(a, 0.5)) + ' ms', ms(at(a, 0.95)) + ' ms', ms(at(b, 0.5)) + ' ms', ms(at(b, 0.95)) + ' ms', ms(at(b, 1)) + ' ms', us(at(b, 0.5) / 500) + ' µs');
  }
  console.log('');
}

/* Coisas que acontecem uma vez só, não a cada quadro. Mapa de 128 × 128 células com blocos espalhados. */
const N = 128;
const rnd = random(3);
const fill = (fn) => Array.from({length: N}, (_, y) => Array.from({length: N}, (_, x) => fn(x, y)).join(''));
const big = {schemaVersion: 1, id: 'grande', width: N * 16, height: N * 16, cellSize: 16, collision: {rows: fill((x, y) => (x > 2 && y > 2 && x < N - 3 && y < N - 3 && rnd() < 0.15 ? '#' : '.'))},
  elevation: {levelHeight: 16, rows: fill(() => '0'), stairs: []}, materials: {rows: fill(() => 'c'), legend: {c: 'ground'}}, access: {}, objects: [], doors: [], safePoints: [{x: 24, y: 24}], layers: []};
console.log('### Uma vez só, num mapa de 128 × 128 células\n');
row('Perfil', 'montar a ponte', 'abrir o campo', 'toque de ponta a ponta', 'plano de recuperação');
row(...Array(5).fill('---'));
const once = (fn, times = 9) => at(Array.from({length: times}, () => { const t = performance.now(); fn(); return performance.now() - t; }), 0.5);
for (const [name, profile] of [PROFILES[0], PROFILES[3]]) {
  const build = once(() => createBridge({motion: hooked, geometry, maps: [big]}), 5);
  const b = createBridge({motion: hooked, geometry, maps: [big]});
  const open = () => hooked.createField({maps: [big], start: {mapId: 'grande', x: 24, y: 24}, player: {footprint: b.footprint(profile)}, companion: null});
  const f = open();
  const touch = once(() => { if (!f.moveTo({x: N * 16 - 24, y: N * 16 - 24}).complete) throw new Error('sem caminho'); });
  row(name, ms(build) + ' ms', ms(once(open)) + ' ms', ms(touch) + ' ms', profile.radius ? ms(once(() => b.recovery({mapId: 'grande', profile, at: {x: N * 16 - 5, y: 24}}).view())) + ' ms' : 'não usa');
}
