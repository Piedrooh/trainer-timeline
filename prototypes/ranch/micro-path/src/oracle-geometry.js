/* Oráculo opcional sobre a geometria circular da FIELD-D-R1, só leitura. O módulo dela entra de fora, por quem chama:
   nada é copiado nem importado daqui. Corpo que já começa apertado não anda por aqui; quem decide o que fazer é o host. */
import {CELL, need} from './common.js';

export function createGeometryOracle(geometry, world, {mask, level, skip, extra} = {}) {
  need(geometry && typeof geometry.sweepCircle === 'function' && typeof geometry.clearanceAt === 'function', 'bad-geometry');
  need(world !== null && typeof world === 'object' && world.width > 0 && world.height > 0, 'bad-world');
  const options = {};
  for (const [k, v] of Object.entries({mask, level, skip, extra})) if (v !== undefined) options[k] = v;
  const ops = {stand: 0, sweep: 0, reads: 0};
  const bodyAt = (b, margin) => (margin ? {...options, radius: b.r + margin} : b.body);
  const readBody = (b) => (b !== null && typeof b === 'object' && Number.isFinite(b.r) && b.r > 0 && b.r <= 61 ? {r: b.r, key: 'g|' + b.r, body: {...options, radius: b.r}} : null);
  function canStand(b, x, y, margin = 0) {
    ops.stand++;
    return geometry.clearanceAt(world, bodyAt(b, margin), {x, y}, b.r + margin).fits === true;
  }
  return {
    kind: 'geometry', width: world.width, height: world.height, ops, revision: 0,
    readBody, canStand,
    canStepSegment(b, x0, y0, x1, y1, margin = 0) {
      ops.sweep++;
      const body = bodyAt(b, margin);
      if (geometry.clearanceAt(world, body, {x: x0, y: y0}, body.radius).fits !== true) return false;
      return geometry.sweepCircle(world, body, {x: x0, y: y0}, {x: x1 - x0, y: y1 - y0}).status === 'free';
    },
    clearance(b, x, y, max = 24) {
      const c = geometry.clearanceAt(world, b.body, {x, y}, b.r + max);
      return c.status === 'ok' ? Math.max(0, c.distance - b.r - 1 / 512) : 0;
    },
    hopeless(b, x, y) {
      const r = b.r - CELL * 0.75;
      return r > 0 && geometry.clearanceAt(world, b.body, {x, y}, b.r).distance < r;
    },
    planBodies(b) { const round = b.r <= 60 ? readBody({r: Math.ceil(b.r)}) : b; return round.key === b.key ? [b] : [round, b]; },
    changesSince() { return []; }
  };
}
