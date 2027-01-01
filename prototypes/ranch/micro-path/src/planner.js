/* Do lugar de um ator até o destino: linha reta quando dá, senão pelo campo compartilhado. Guarda grades e campos num
   espaço limitado e joga fora primeiro o que ninguém usa há mais tempo. */
import {COMFORT, PLAN} from './common.js';
import {Field} from './field.js';
import {Grid} from './grid.js';
import {createSearch} from './search.js';
import {charge, createWork, paidOracle} from './work.js';

const ENTRIES = 4;
/* Abaixo desta folga o trecho é apertado, e aí o caminho pode passar rente à parede. */
const SNUG = 3;
/* Um campo inteiro custa umas três buscas, então só compensa a partir do terceiro pedido do mesmo destino. */
const WORTH = 3;

export function createPlanner({maxBytes = 12 * 1024 * 1024} = {}) {
  /* mapId → {oracle, revision, grids, fields}. Map guarda a ordem de uso: o primeiro é o mais antigo. */
  const maps = new Map();
  const fields = new Map();
  const asked = new Map();
  let tally = 0;
  const work = createWork();
  const search = createSearch(work);
  const stats = {plans: 0, direct: 0, fieldsBuilt: 0, fieldHits: 0, evicted: 0, settled: 0, searches: 0, searched: 0, detours: 0, detourCells: 0};
  let bytes = 0;

  function dropField(key) { bytes -= fields.get(key).bytes; fields.delete(key); }
  function dropMap(id) {
    const map = maps.get(id);
    for (const k of [...fields.keys()]) if (fields.get(k).map === map) dropField(k);
    for (const g of map.grids.values()) bytes -= g.counted;
    maps.delete(id);
  }

  function openMap(id, oracle) {
    let map = maps.get(id);
    if (map && map.oracle !== oracle) { dropMap(id); map = undefined; }
    if (!map) map = {id, oracle, paid: paidOracle(oracle, work), revision: oracle.revision, grids: new Map()};
    maps.delete(id);
    maps.set(id, map);
    return map;
  }

  /* O mapa mudou: esquece os campos dele e só o pedaço mexido das grades. */
  function refresh(map) {
    if (map.revision === map.oracle.revision) return false;
    const areas = map.oracle.changesSince(map.revision);
    search.drop();
    for (const k of [...fields.keys()]) if (fields.get(k).map === map) dropField(k);
    if (areas === null) { for (const g of map.grids.values()) bytes -= g.counted; map.grids.clear(); }
    else for (const g of map.grids.values()) for (const a of areas) g.forget(a);
    map.revision = map.oracle.revision;
    return true;
  }

  function gridOf(map, body) {
    let g = map.grids.get(body.key);
    if (g) { map.grids.delete(body.key); map.grids.set(body.key, g); return g; }
    g = new Grid(map.paid, body);
    charge(work, Math.ceil(g.size / 256));
    g.counted = g.size * 7;
    map.grids.set(body.key, g);
    bytes += g.counted;
    trim(map, g);
    return g;
  }

  /* Nunca joga fora o mapa aberto, a grade ou o campo que está sendo usado agora. */
  function trim(map, grid, field) {
    for (const k of [...fields.keys()]) {
      if (bytes <= maxBytes) return;
      if (fields.get(k) !== field) { dropField(k); stats.evicted++; }
    }
    for (const id of [...maps.keys()]) {
      if (bytes <= maxBytes) return;
      if (maps.get(id) !== map) { dropMap(id); stats.evicted++; }
    }
    for (const [k, g] of [...map.grids]) {
      if (bytes <= maxBytes) return;
      if (g === grid) continue;
      map.grids.delete(k);
      bytes -= g.counted;
      stats.evicted++;
    }
  }

  /* Quantas vezes cada destino foi pedido. Envelhece pela metade, para o que já não interessa ceder o lugar. */
  function askedFor(id) {
    const n = (asked.get(id) ?? 0) + 1;
    asked.set(id, n);
    if (++tally >= 4096) {
      tally = 0;
      for (const [k, v] of asked) { if (v < 2) asked.delete(k); else asked.set(k, v >> 1); }
    }
    return n;
  }

  /* O campo de um destino, ou null se ele não compensa: só quem é pedido de novo ganha campo, e com a memória cheia
     só entra tirando outro menos pedido. Sem isso, destinos demais se expulsam em roda e ninguém aproveita nada. */
  function fieldOf(map, grid, key, sources, force) {
    const id = map.id + '|' + grid.body.key + '|' + key;
    const n = askedFor(id);
    let f = fields.get(id);
    if (f && f.grid === grid) { stats.fieldHits++; fields.delete(id); fields.set(id, f); return f; }
    if (f) dropField(id);
    if (!force) {
      if (n < WORTH) return null;
      const room = grid.size * 5;
      if (bytes + room > maxBytes) {
        let weak = null;
        let low = n;
        for (const k of fields.keys()) { const v = asked.get(k) ?? 0; if (v < low) { low = v; weak = k; } }
        if (weak === null) return null;
        dropField(weak);
        stats.evicted++;
      }
    }
    f = new Field(grid, sources());
    charge(work, Math.ceil(grid.size / 256));
    f.map = map;
    f.id = id;
    fields.set(id, f);
    bytes += f.bytes;
    stats.fieldsBuilt++;
    trim(map, grid, f);
    return f;
  }

  /* Destino onde o corpo não cabe, com permissão para parar perto: vale qualquer casa livre até `approach` px dele. */
  function* nearby(grid, target, approach) {
    const reach = Math.ceil(approach / 4) + 1;
    const cx = Math.floor(target.x / 4);
    const cy = Math.floor(target.y / 4);
    for (let y = Math.max(0, cy - reach); y <= Math.min(grid.rows - 1, cy + reach); y++) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(grid.cols - 1, cx + reach); x++) {
        const c = y * grid.cols + x;
        if (!grid.fits(c)) { yield null; continue; }
        const d = Math.hypot(grid.x(c) - target.x, grid.y(c) - target.y);
        /* Parar mais longe do destino custa o dobro de andar, então ele chega o mais perto que valer a pena. */
        yield d <= approach ? [c, Math.round(d * 20)] : null;
      }
    }
  }

  /* O trecho serve? Com folga sempre; rente à parede só quando o lugar é apertado mesmo. */
  const roomy = (oracle, body, a, b) => oracle.canStepSegment(body, a.x, a.y, b.x, b.y, COMFORT);
  function firm(oracle, body, a, b) {
    return oracle.canStepSegment(body, a.x, a.y, b.x, b.y, PLAN)
      || ((!oracle.canStand(body, a.x, a.y, PLAN) || !oracle.canStand(body, b.x, b.y, PLAN)) && oracle.canStepSegment(body, a.x, a.y, b.x, b.y));
  }

  /* Estica o caminho: de cada ponto vai reto até o mais longe que der. Devolve null se algum trecho não serve ao corpo exato. */
  function pull(grid, body, points, extra) {
    const {oracle} = grid;
    const out = [];
    let i = 0;
    while (i < points.length - 1) {
      let best = -1;
      let snug = points[i].room < SNUG || points[i + 1].room < SNUG;
      const ok = (j) => {
        const a = points[i];
        const b = points[j];
        if (extra && !extra(a, b)) return false;
        return roomy(oracle, body, a, b) || ((snug || j === i + 1) && firm(oracle, body, a, b));
      };
      if (ok(i + 1)) best = i + 1;
      /* Dobra o salto enquanto serve, depois volta afinando. */
      let bad = points.length;
      for (let hop = 2; best > 0 && best < points.length - 1; hop *= 2) {
        const j = Math.min(points.length - 1, i + hop);
        for (let k = best; k <= j && !snug; k++) snug = points[k].room < SNUG;
        if (!ok(j)) { bad = j; break; }
        best = j;
      }
      while (best > 0 && bad - best > 1) {
        const mid = (best + bad) >> 1;
        if (ok(mid)) best = mid; else bad = mid;
      }
      if (best < 0) {
        /* O corpo exato não é o da grade: entre dois pontos vizinhos ele pode precisar virar no meio. */
        const a = points[i];
        const b = points[i + 1];
        const turn = a.turned ? null : grid.elbow(body, a.x, a.y, b.x, b.y);
        if (turn === null || (extra && !(extra(a, turn) && extra(turn, b)))) return null;
        points.splice(i + 1, 0, {...turn, room: 0, turned: true});
        continue;
      }
      out.push({x: points[best].x, y: points[best].y});
      i = best;
    }
    return out;
  }
  const spot = (grid, c) => ({x: grid.x(c), y: grid.y(c), room: grid.room[c]});

  /* Gerador: cede a vez (yield) quando acaba o que se podia gastar e, chamado de novo, continua de onde parou.
     Devolve {kind: 'path', path, exact} | {kind: 'none', reason} | {kind: 'lost'}. Só vale enquanto o mapa for o mesmo. */
  function* plan(map, body, from, target, {approach = 0, again = false} = {}) {
    const oracle = map.paid;
    stats.plans++;
    const exact = oracle.canStand(body, target.x, target.y);
    if (!exact && !(approach > 0)) return {kind: 'none', reason: 'target-solid'};
    const start = {x: from.x, y: from.y, room: oracle.clearance(body, from.x, from.y)};
    const end = {x: target.x, y: target.y, room: exact ? oracle.clearance(body, target.x, target.y) : 0};
    if (exact && (roomy(oracle, body, start, end) || ((start.room < SNUG || end.room < SNUG) && firm(oracle, body, start, end)))) {
      stats.direct++;
      return {kind: 'path', path: [{x: target.x, y: target.y}], exact};
    }
    let lost = false;
    let reason = 'no-route';
    for (const wide of map.oracle.planBodies(body)) {
      if (work.left <= 0) yield;
      const grid = gridOf(map, wide);
      const entry = grid.attach(from.x, from.y, body, ENTRIES);
      if (!entry.length) { lost = true; continue; }
      let field;
      let cells = null;
      if (exact) {
        const [goal] = grid.attach(target.x, target.y, body, 1);
        if (goal === undefined) { lost = false; reason = 'target-tight'; continue; }
        /* Os dois pedaços já são conhecidos e diferentes: não há o que procurar. */
        if (grid.part && grid.part[goal] && grid.part[entry[0]] && grid.part[goal] !== grid.part[entry[0]]) { lost = false; continue; }
        field = fieldOf(map, grid, goal, () => [[goal, 0]], again);
        if (field === null) {
          stats.searches++;
          const ticket = search.start(grid, entry.map((c) => [c, Math.round(Math.hypot(grid.x(c) - from.x, grid.y(c) - from.y) * 10)]), goal);
          let got;
          while ((got = search.run(ticket)).status === 'pause') { stats.searched += got.opened; yield; }
          stats.searched += got.opened;
          if (got.status === 'none') {
            /* Marca os pedaços, até onde der: a próxima pergunta entre eles já sai respondida. */
            grid.partOf(goal, work);
            grid.partOf(entry[0], work);
            lost = false;
            continue;
          }
          /* Outra busca tomou o lugar desta no meio: termina pelo campo, que ninguém toma. */
          if (got.status === 'lost') field = fieldOf(map, grid, goal, () => [[goal, 0]], true);
          else cells = got.cells;
        }
      } else {
        field = fieldOf(map, grid, target.x + ',' + target.y + '~' + approach, () => nearby(grid, target, approach), true);
      }
      if (cells === null) {
        let got;
        for (;;) {
          const before = field.settled;
          const size = field.bytes;
          got = field.settle(entry[0], work);
          /* Enquanto esperava, o campo pode ter saído do cache: continua servindo a este pedido, fora da conta. */
          if (fields.get(field.id) === field) bytes += field.bytes - size;
          stats.settled += field.settled - before;
          if (got !== 'budget') break;
          yield;
        }
        if (got === 'none') { lost = false; continue; }
        cells = field.chain(entry[0]);
      }
      if (work.left <= 0) yield;
      const points = [start, ...grid.points(cells)];
      if (exact) points.push(end);
      const path = pull(grid, body, points);
      if (path) return {kind: 'path', path, exact};
      /* A grade arredondada passou onde o corpo exato não passa: tenta com a exata. */
      reason = 'no-route';
    }
    return lost ? {kind: 'lost'} : {kind: 'none', reason};
  }

  /* Volta em torno de quem está no caminho. O resto da rota já é bom: procura só até um ponto dela, depois do aperto, em que
     não há ninguém encostado, e segue dali. `free(a, b)` diz se o trecho não encosta em ninguém, e `people` quantos são.
     Gerador, como `plan`: devolve o caminho novo ou null. */
  function* detour(map, body, from, route, free, {limit = 6000, look = 64, people = 1} = {}) {
    const oracle = map.paid;
    const price = Math.ceil(people / 8);
    const clear = (a, b) => { charge(work, price); return free(a, b); };
    stats.detours++;
    const start = {x: from.x, y: from.y, room: oracle.clearance(body, from.x, from.y)};
    const joins = rejoin(from, route, clear, look);
    for (const wide of map.oracle.planBodies(body)) {
      if (work.left <= 0) yield;
      const grid = gridOf(map, wide);
      const entry = grid.attach(from.x, from.y, body, ENTRIES).filter((c) => clear(start, spot(grid, c)))
        .map((c) => [c, Math.round(Math.hypot(grid.x(c) - from.x, grid.y(c) - from.y) * 10)]);
      if (!entry.length) continue;
      for (const {p, next} of joins) {
        const [goal] = grid.attach(p.x, p.y, body, 1);
        if (goal === undefined) continue;
        const begin = () => search.start(grid, entry, goal, {limit, clear: (a, b) => clear({x: grid.x(a), y: grid.y(a)}, {x: grid.x(b), y: grid.y(b)})});
        let ticket = begin();
        let got;
        let whole = false;
        while ((got = search.run(ticket, whole)).status === 'pause' || got.status === 'lost') {
          stats.detourCells += got.opened;
          /* Perdeu o lugar para outra busca: recomeça e vai até o fim, para não ficar nessa roda. */
          if (got.status === 'lost') { whole = true; ticket = begin(); } else yield;
        }
        stats.detourCells += got.opened;
        if (got.status !== 'found') continue;
        const path = pull(grid, body, [start, ...grid.points(got.cells), {...p, room: oracle.clearance(body, p.x, p.y)}], clear);
        if (path) return [...path, ...route.slice(next).map((q) => ({x: q.x, y: q.y}))];
      }
    }
    return null;
  }

  /* Pontos da rota, de 8 em 8 px, a partir dos quais os próximos `look` px estão livres, só depois do primeiro aperto.
     Devolve o primeiro e o fim da rota. */
  function rejoin(from, route, clear, look) {
    const dots = [];
    let a = from;
    for (let k = 0; k < route.length; k++) {
      const c = route[k];
      const size = Math.hypot(c.x - a.x, c.y - a.y);
      for (let d = 8; d < size; d += 8) dots.push({p: {x: a.x + (c.x - a.x) * d / size, y: a.y + (c.y - a.y) * d / size}, next: k});
      dots.push({p: {x: c.x, y: c.y}, next: k + 1});
      a = c;
    }
    const span = Math.ceil(look / 8);
    const free = dots.map(({p}, i) => clear(i ? dots[i - 1].p : from, p));
    const out = [];
    const bad = free.indexOf(false);
    for (let i = Math.max(0, bad); i < dots.length && out.length === 0; i++) {
      if (!clear(dots[i].p, dots[i].p)) continue;
      if (free.slice(i + 1, i + 1 + span).every(Boolean)) out.push(dots[i]);
    }
    const end = dots[dots.length - 1];
    if (end && out[0] !== end && clear(end.p, end.p)) out.push(end);
    return out;
  }

  return {
    openMap, refresh, plan, detour, gridOf, pull, nearby, search, stats, work,
    bytes: () => bytes,
    size: () => ({maps: maps.size, fields: fields.size, grids: [...maps.values()].reduce((n, m) => n + m.grids.size, 0), bytes}),
    clear() { search.drop(); asked.clear(); tally = 0; for (const id of [...maps.keys()]) dropMap(id); }
  };
}
