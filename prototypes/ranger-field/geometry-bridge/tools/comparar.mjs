/* Onde a base antiga e o círculo discordam: chão alcançável com o direcional, pontos alcançáveis pelo toque,
   percurso do mesmo toque e portas que o raio não alcança. Não escolhe raio nenhum.
     node prototypes/ranger-field/geometry-bridge/tools/comparar.mjs */
import {readFileSync} from 'node:fs';
import {createBridge} from '../index.js';
import {loadDeps} from './deps.mjs';

const {motion, hooked, geometry, fixture} = await loadDeps();
const slope = JSON.parse(readFileSync(new URL('../fixtures/encosta-prova.json', import.meta.url), 'utf8'));
const pair = [fixture('campo-prova'), fixture('casa-prova')];
const CASES = [[pair, {}, 'campo-prova', {x: 184, y: 136}], [pair, {}, 'casa-prova', {x: 72, y: 104}], [[slope.map], {[slope.map.id]: slope.refine}, slope.map.id, {x: 136, y: 136}]];
const PROFILES = [['base antiga', {kind: 'footprint'}], ...[3, 5, 7, 10].map((radius) => ['r' + radius, {kind: 'circle', radius}])];
const row = (...cells) => console.log('| ' + cells.join(' | ') + ' |');
const sum = (a) => a.reduce((n, v) => n + v, 0);
const share = (n, of) => n + ' (' + Math.round(100 * n / of) + '%)';

/* Pontos de 1 px aonde se chega andando de um em um nas quatro direções. */
function flood(bridge, mapId, profile, start, {width, height}) {
  const seen = new Uint8Array(width * height);
  const todo = [start.y * width + start.x];
  seen[todo[0]] = 1;
  while (todo.length) {
    const i = todo.pop();
    const x = i % width;
    const y = (i - x) / width;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = (y + dy) * width + x + dx;
      if (x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height || seen[j]) continue;
      const r = bridge.move({mapId, profile, from: {x, y}, intent: {dx, dy}, distance: 1});
      if (!r.ok || Math.abs(r.x - x - dx) > 0.001 || Math.abs(r.y - y - dy) > 0.001 || !bridge.locks({mapId, profile, at: {x: x + dx, y: y + dy}}).fits) continue;
      seen[j] = 1;
      todo.push(j);
    }
  }
  return seen;
}

console.log('## Chão alcançável e toque, sem habilidade\n');
row('Mapa', 'Perfil', 'Chão com o direcional', 'Centros de célula pelo toque', 'Avisos da ponte');
row(...Array(5).fill('---'));
const notes = [];
for (const [maps, refine, mapId, start] of CASES) {
  const source = maps.find((m) => m.id === mapId);
  const bridge = createBridge({motion: hooked, geometry, maps, refine});
  let old = null;
  for (const [name, profile] of PROFILES) {
    const wrong = bridge.validate(profile).filter((p) => p.mapId === mapId).map((p) => p.code + ' ' + p.id);
    const ground = flood(bridge, mapId, profile, start, source);
    /* O campo só abre se o mundo inteiro aceitar este corpo; senão o toque fica sem resposta. */
    let cells = null;
    if (!bridge.validate(profile).length) {
      const f = hooked.createField({maps, start: {mapId, ...start}, player: {footprint: bridge.footprint(profile)}, companion: null});
      cells = [];
      for (let cy = 0; cy < source.height / 16; cy++) for (let cx = 0; cx < source.width / 16; cx++) if (f.moveTo({x: cx * 16 + 8, y: cy * 16 + 8}).complete) cells.push(cx + ',' + cy);
    }
    old ??= {ground: sum(ground), cells};
    row(mapId, name, share(sum(ground), old.ground), cells ? share(cells.length, old.cells.length) : 'o campo recusa', wrong.join('; ') || 'nenhum');
    if (!cells || cells === old.cells) continue;
    const lost = old.cells.filter((c) => !cells.includes(c));
    const won = cells.filter((c) => !old.cells.includes(c));
    if (lost.length || won.length) notes.push(`- ${mapId}, ${name}: ${lost.length ? 'perde ' + lost.join(' · ') : ''}${lost.length && won.length ? '; ' : ''}${won.length ? 'ganha ' + won.join(' · ') : ''}`);
  }
}
console.log('\nCélulas (coluna,linha) que mudam no toque:\n\n' + (notes.join('\n') || '- nenhuma'));

console.log('\n## Mesmo toque, mesmo início\n');
row('Percurso no campo-prova', 'Perfil', 'Passos', 'Pixels andados', 'Maior afastamento da trilha antiga');
row(...Array(5).fill('---'));
const bridge = createBridge({motion: hooked, geometry, maps: pair});
for (const [name, from, to] of [['praça até o mirante', {x: 184, y: 136}, {x: 300, y: 40}], ['atrás da casa', {x: 120, y: 90}, {x: 60, y: 22}], ['em volta do muro', {x: 184, y: 200}, {x: 60, y: 220}]]) {
  let old = null;
  for (const [label, profile] of PROFILES.slice(0, 4)) {
    const f = hooked.createField({maps: pair, start: {mapId: 'campo-prova', ...from}, player: {footprint: bridge.footprint(profile)}, companion: null});
    if (!f.moveTo(to).complete) {
      row(name, label, 'não chega', '', '');
      continue;
    }
    const trail = [from];
    while (f.status().route) {
      f.tick(motion.STEP, {});
      const {x, y} = f.snapshotView().actor;
      trail.push({x, y});
    }
    const px = trail.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - trail[i].x, p.y - trail[i].y), 0);
    old ??= trail;
    const away = Math.max(...trail.map((p) => Math.min(...old.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))));
    row(name, label, trail.length - 1, px.toFixed(1).replace('.', ','), away.toFixed(1).replace('.', ',') + ' px');
  }
}
