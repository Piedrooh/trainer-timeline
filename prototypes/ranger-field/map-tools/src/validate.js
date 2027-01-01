/* A conferência inteira, sem ler nem gravar arquivo. */
import {checkFormat, checkMap} from './check-map.js';
import {checkBodies} from './check-bodies.js';
import {buildPlaces, checkWorld} from './check-world.js';
import {finding} from './codes.js';
import {MAX_POINTS} from './reach.js';

/* bundle = {world, art, maps: [...], story?}. Devolve {ok, errors, warnings, findings, routes, bodies}.
   routes = [{mapId, targetId, abilities, declared}]: as habilidades que o caminho até cada alvo pede, para quem monta a história.
   bodies = [{bodyId, mapId, doors, targets, missed}]: por onde cada corpo pedido passa e a que alvos ele não chega.
   maxPoints: tamanho de malha aceito, para o treinador e para cada corpo. Acima dele o mapa é recusado antes de a memória ser reservada. */
export function validateWorld(bundle, {maxPoints = MAX_POINTS} = {}) {
  const {world, art, maps, story = null} = bundle;
  const routes = [];
  const bodies = [];
  const findings = [...checkFormat('world', world), ...checkFormat('art', art), ...(story === null ? [] : checkFormat('story', story))];
  if (!findings.length && story && world.quests) findings.push(finding('bad-format', null, 'quests', 'as missões estão no mundo e na história; deixe só na história'));
  if (!findings.length && world.story !== undefined && !story) findings.push(finding('bad-format', null, 'story', 'o mundo cita ' + world.story + ', e a história não veio junto'));
  if (!findings.length && world.player.id === world.player.companionId) findings.push(finding('duplicate-id', null, 'player', 'treinador e companheiro com o ID ' + world.player.id));
  if (!findings.length) for (const id of new Set((world.bodies ?? []).map((b) => b.id).filter((id, i, all) => all.indexOf(id) !== i))) findings.push(finding('duplicate-id', null, 'bodies', id));
  if (!findings.length) for (const [name, t] of Object.entries(world.terrain)) for (const e of [t.coverEffect, t.stepEffect]) {
    if (e !== undefined && !Object.hasOwn(art.effects, e)) findings.push(finding('unknown-art', null, 'terrain.' + name, e));
  }
  if (!findings.length) {
    const models = new Map();
    const ids = new Set();
    const budget = {left: maxPoints};
    for (const map of maps) {
      const r = checkMap(map, art, world, budget);
      findings.push(...r.findings);
      if (ids.has(map?.id)) { findings.push(finding('duplicate-map', map.id, map.id)); continue; }
      ids.add(map?.id);
      if (r.model) models.set(map.id, r.model);
    }
    const places = buildPlaces(world, models);
    findings.push(...checkWorld(world, places, ids, story, routes));
    /* Um recorte errado muda o que o corpo redondo encontra: primeiro ele, depois os corpos. */
    if (!findings.some((f) => /^refine-|^shape-invalid$/.test(f.code))) findings.push(...checkBodies(world, places, ids, [...findings], bodies, maxPoints));
  }
  const errors = findings.filter((f) => f.severity === 'erro').length;
  return {ok: errors === 0, errors, warnings: findings.length - errors, findings, routes, bodies};
}
