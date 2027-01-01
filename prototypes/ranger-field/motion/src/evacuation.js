/* Retorno seguro: descobre se alguém ficou preso ao perder uma habilidade e abre só o corredor de volta.
   Aqui nada concede habilidade nem abre porta: o resultado é uma lista de células liberadas uma a uma. */
import {CELL} from './common.js';
import {gatesIn, hullFree} from './collision.js';
import {AROUND, cellsAround, centre, heap} from './path.js';

const NONE = new Set();
const keyOf = (pass) => [...pass].sort().join();

/* Chão dividido em regiões ligadas a pé com as habilidades dadas. Fica guardado, porque o mapa não muda. */
export function createAtlas(maps, f) {
  const saved = new Map();

  function regions(mapId, pass) {
    const map = maps.get(mapId);
    /* Só importam as habilidades que fecham algum chão deste mapa. */
    const key = mapId + '|' + keyOf(map.required.filter((a) => pass.has(a)));
    if (saved.has(key)) return saved.get(key);
    const space = {map, pass, blockers: []};
    const label = new Int32Array(map.cols * map.rows).fill(-1);
    const cells = [];
    for (let i = 0; i < label.length; i++) {
      const c = centre(map, i);
      if (label[i] >= 0 || !hullFree(space, f, c.x, c.y, c.x, c.y)) continue;
      const mine = [i];
      label[i] = cells.length;
      for (let n = 0; n < mine.length; n++) {
        const p = centre(map, mine[n]);
        for (const j of cellsAround(map, p)) {
          const q = centre(map, j);
          if (label[j] < 0 && hullFree(space, f, p.x, p.y, q.x, q.y)) {
            label[j] = label[i];
            mine.push(j);
          }
        }
      }
      cells.push(mine);
    }
    /* Região de um ponto qualquer, ou -1 quando dali não se chega a nenhum centro de célula. */
    const at = (p) => {
      const i = cellsAround(map, p).find((j) => label[j] >= 0 && hullFree(space, f, p.x, p.y, centre(map, j).x, centre(map, j).y));
      return i === undefined ? -1 : label[i];
    };
    const found = {label, cells, at};
    saved.set(key, found);
    return found;
  }

  /* Região cercada só por área que pede habilidade. */
  function isSurrounded(mapId, region) {
    const map = maps.get(mapId);
    const dry = regions(mapId, NONE);
    return dry.cells[region].every((i) => {
      const cx = i % map.cols;
      const cy = (i - cx) / map.cols;
      return AROUND.slice(1, 5).every(([x, y]) => {
        if (cx + x < 0 || cy + y < 0 || cx + x >= map.cols || cy + y >= map.rows) return false;
        const j = (cy + y) * map.cols + cx + x;
        return dry.label[j] === region || map.cellGate[j] !== null;
      });
    });
  }

  /* Ilha: região cercada, sem porta e sem ponto seguro declarado. */
  function isIslet(mapId, region) {
    const map = maps.get(mapId);
    const dry = regions(mapId, NONE);
    const has = (p) => dry.at(p) === region;
    return !map.doors.some((d) => has(d.arrival)) && !map.safePoints.some(has) && isSurrounded(mapId, region);
  }

  /* O que há de errado em chamar este ponto de chão seguro, ou null. Ninguém pode ficar preso nele sem habilidade. */
  function safePointProblem(mapId, p) {
    const map = maps.get(mapId);
    if (!hullFree({map, pass: NONE, blockers: []}, f, p.x, p.y, p.x, p.y)) return 'a base não cabe: parede, obstáculo, borda ou área com habilidade';
    const dry = regions(mapId, NONE);
    const region = dry.at(p);
    if (region < 0) return 'não dá para sair dele andando';
    const free = (d) => !d.requiresAbility && !d.requiresSteps.length;
    if (levels({held: NONE, lent: NONE, mains: [largest()], doorOpen: (_, d) => free(d)})(mapId, region) === 0) return null;
    if (isSurrounded(mapId, region)) return 'fica numa ilha, sem caminho a pé até o chão principal';
    const doors = map.doors.filter(free);
    if (doors.some((d) => dry.at(d.arrival) === region)) return null;
    /* Se o mapa tem porta livre, mas em outro trecho, a saída está do outro lado. Sem porta livre nenhuma, a margem
       declarada vale, desde que não seja um bolsão entre paredes. */
    const wide = regions(mapId, new Set(map.required));
    const main = dry.cells.reduce((a, b) => (b.length > a.length ? b : a));
    if (doors.length || wide.label[dry.cells[region][0]] !== wide.label[main[0]]) return 'fica num trecho isolado, sem porta livre';
    return null;
  }

  /* O maior chão livre do mundo. Só serve quando não se sabe de onde o jogador veio e nenhum safePoint foi declarado. */
  function largest() {
    let best = null;
    for (const map of maps.values()) {
      for (const cells of regions(map.id, NONE).cells) if (cells.length > (best?.size ?? 0)) best = {size: cells.length, mapId: map.id, ...centre(map, cells[0])};
    }
    return best;
  }

  /* Distância de cada região até o chão normal: 0 = dá para voltar só andando e por portas abertas;
     n = precisa de n corredores. Devolve level(mapId, região), Infinity quando não há volta. */
  function levels({held, lent, mains, doorOpen}) {
    const relaxed = new Set([...held, ...lent]);
    const key = (mapId, region) => mapId + '#' + region;
    const level = new Map();
    const into = new Map();
    const comps = new Map();
    for (const map of maps.values()) {
      const now = regions(map.id, held);
      const wide = regions(map.id, relaxed);
      now.cells.forEach((cells, region) => {
        const c = map.id + '#' + wide.label[cells[0]];
        if (!comps.has(c)) comps.set(c, []);
        comps.get(c).push(key(map.id, region));
      });
      for (const d of map.doors) {
        if (!doorOpen(map.id, d)) continue;
        const to = maps.get(d.to.mapId);
        const out = to.doors.find((o) => o.id === d.to.doorId);
        const dest = key(to.id, regions(to.id, held).at(out.arrival));
        if (!into.has(dest)) into.set(dest, []);
        into.get(dest).push(key(map.id, now.at(d.arrival)));
      }
    }
    let wave = mains.map((p) => key(p.mapId, regions(p.mapId, held).at(p)));
    for (let n = 0; wave.length; n++) {
      const reached = [];
      while (wave.length) {
        const k = wave.pop();
        if (level.has(k) || k.endsWith('#-1')) continue;
        level.set(k, n);
        reached.push(k);
        wave.push(...(into.get(k) ?? []));
      }
      if (!reached.length) break;
      for (const list of comps.values()) if (list.some((k) => level.has(k))) wave.push(...list.filter((k) => !level.has(k)));
    }
    return (mapId, region) => level.get(key(mapId, region)) ?? Infinity;
  }

  /* Caminho mais curto em linha reta de célula em célula até uma que sirva. Evita pisar em outra região e abrir atalho. */
  function route(map, from, pass, held, allowed, isGoal) {
    const space = {map, pass, blockers: []};
    const now = regions(map.id, held);
    const best = new Map();
    const came = new Map();
    const open = heap();
    let order = 0;
    const offer = (i, cost, parent, p) => {
      const q = centre(map, i);
      if (!hullFree(space, f, p.x, p.y, q.x, q.y)) return;
      const foreign = now.label[i] >= 0 && !allowed.has(now.label[i]);
      const total = cost + Math.hypot(q.x - p.x, q.y - p.y) / CELL + (foreign ? 1000 : 0)
        + 50 * gatesIn(map, f, p, q).filter((g) => g.id !== null && !held.has(g.requires)).length;
      if (total >= (best.get(i) ?? Infinity)) return;
      best.set(i, total);
      came.set(i, parent);
      open.push({i, f: total, order: order++});
    };
    /* Começa pelo centro da própria célula; as vizinhas só se ele estiver tapado. */
    cellsAround(map, from).forEach((i, n) => offer(i, n ? 5 : 0, -1, from));
    while (open.size) {
      const n = open.pop();
      if (n.f > best.get(n.i)) continue;
      if (isGoal(n.i)) {
        const list = [];
        for (let i = n.i; i >= 0; i = came.get(i)) list.push(i);
        return list.reverse();
      }
      const p = centre(map, n.i);
      for (const j of cellsAround(map, p).filter((c) => c === n.i - 1 || c === n.i + 1 || Math.abs(c - n.i) === map.cols)) offer(j, n.f, n.i, p);
    }
    return null;
  }

  /* Junta os caminhos num corredor: as células deles, uma de folga na água em volta, e paredes contra outras ilhas. */
  function corridor(map, from, routes, held, lent, allowed) {
    const now = regions(map.id, held);
    const onPath = new Set(routes.flat());
    const boxes = new Set(gatesIn(map, f, from, from).filter((g) => !held.has(g.requires)));
    for (const list of routes) {
      let p = from;
      for (const i of list) {
        const q = centre(map, i);
        for (const g of gatesIn(map, f, p, q)) if (!held.has(g.requires)) boxes.add(g);
        p = q;
      }
    }
    const used = [...onPath].filter((i) => boxes.has(map.cellGate[i]));
    for (const i of used) for (const j of cellsAround(map, centre(map, i))) if (lent.has(map.cellGate[j]?.requires)) boxes.add(map.cellGate[j]);
    /* Células que a base toca no primeiro trecho, que pode ser torto. Parede ali fecharia o próprio caminho. */
    const first = new Set();
    for (const list of routes) {
      const q = centre(map, list[0]);
      for (let y = Math.floor((Math.min(from.y, q.y) - f.up) / CELL); y * CELL < Math.max(from.y, q.y) + f.down; y++) {
        for (let x = Math.floor((Math.min(from.x, q.x) - f.left) / CELL); x * CELL < Math.max(from.x, q.x) + f.right; x++) first.add(y * map.cols + x);
      }
    }
    const walls = new Set();
    for (let i = 0; i < now.label.length; i++) {
      if (!boxes.has(map.cellGate[i])) continue;
      for (const j of cellsAround(map, centre(map, i))) if (now.label[j] >= 0 && !allowed.has(now.label[j]) && !onPath.has(j) && !first.has(j)) walls.add(j);
    }
    return {mapId: map.id, boxes, abilities: new Set([...boxes].map((g) => g.requires)),
      walls: [...walls].map((j) => {
        const c = centre(map, j);
        return {x0: c.x - CELL / 2, y0: c.y - CELL / 2, x1: c.x + CELL / 2, y1: c.y + CELL / 2, requires: null};
      }),
      cells: [...onPath].sort((a, b) => a - b).map((i) => centre(map, i))};
  }

  return {regions, isIslet, safePointProblem, largest, levels, route, corridor};
}
