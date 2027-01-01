/* A conferência inteira, sem ler nem gravar arquivo. */
import {checkFormat, checkMap} from './check-map.js';
import {buildPlaces, checkWorld} from './check-world.js';
import {finding} from './codes.js';

/* bundle = {world, art, maps: [...]}. Devolve {ok, errors, warnings, findings}. */
export function validateWorld(bundle) {
  const {world, art, maps} = bundle;
  const findings = [...checkFormat('world', world), ...checkFormat('art', art)];
  if (!findings.length) for (const [name, t] of Object.entries(world.terrain)) for (const e of [t.coverEffect, t.stepEffect]) {
    if (e !== undefined && !Object.hasOwn(art.effects, e)) findings.push(finding('unknown-art', null, 'terrain.' + name, e));
  }
  if (!findings.length) {
    const models = new Map();
    const ids = new Set();
    for (const map of maps) {
      const r = checkMap(map, art, world);
      findings.push(...r.findings);
      if (ids.has(map?.id)) { findings.push(finding('duplicate-map', map.id, map.id)); continue; }
      ids.add(map?.id);
      if (r.model) models.set(map.id, r.model);
    }
    findings.push(...checkWorld(world, buildPlaces(world, models), ids));
  }
  const errors = findings.filter((f) => f.severity === 'erro').length;
  return {ok: errors === 0, errors, warnings: findings.length - errors, findings};
}
