/* Confere um conjunto de mapas ligados por portas: toda entrada tem volta e toda chegada é segura. */
import {CARDINAL, FieldError} from './common.js';
import {createAtlas} from './evacuation.js';
import {moveBody, overlapsSolid, readFootprint} from './collision.js';

const DOOR_REACH = 64;

export const inRect = (r, p) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;

/* Devolve a lista de problemas; vazia = tudo certo. `maps` é um Map de id → mapa compilado. */
export function worldProblems(maps, footprint) {
  const f = readFootprint(footprint);
  const problems = [];
  for (const map of maps.values()) {
    /* Nenhuma habilidade aberta: a chegada nunca pode depender de uma. */
    const space = {map, pass: new Set(), blockers: []};
    for (const d of map.doors) {
      const where = map.id + '/' + d.id;
      const back = maps.get(d.to.mapId)?.doors.find((o) => o.id === d.to.doorId);
      if (!back) problems.push(where + ': destino não existe');
      else if (back.to.mapId !== map.id || back.to.doorId !== d.id) problems.push(where + ': a porta de destino não volta para cá');
      if (overlapsSolid(space, f, d.arrival.x, d.arrival.y)) problems.push(where + ': chegada dentro de obstáculo ou de área com habilidade');
      else {
        if (map.doors.some((o) => inRect(o, d.arrival))) problems.push(where + ': chegada em cima de uma porta');
        let reached = false;
        const e = CARDINAL[d.enter];
        moveBody(space, f, d.arrival, e.x * DOOR_REACH, e.y * DOOR_REACH, (p) => (reached = inRect(d, p)));
        if (!reached) problems.push(where + ': da chegada não dá para voltar andando até a porta');
      }
    }
  }
  const atlas = createAtlas(maps, f);
  for (const map of maps.values()) {
    for (const p of map.safePoints) {
      const wrong = atlas.safePointProblem(map.id, p);
      if (wrong) problems.push(map.id + '/safePoint ' + p.x + ',' + p.y + ': ' + wrong);
    }
  }
  return problems;
}

export function checkWorld(maps, footprint) {
  const problems = worldProblems(maps, footprint);
  if (problems.length) throw new FieldError('bad-world', problems.join('; '));
}
