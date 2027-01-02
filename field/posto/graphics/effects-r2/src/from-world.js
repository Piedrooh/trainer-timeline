/* Do mapa da FIELD-E e do estado da FIELD-B para a entrada daqui. Só lê. */
import {need} from './check.js';
import {BANDS} from './order.js';

/** `terrain` do mundo. A velocidade fica de fora de propósito. Água funda cobre o corpo; qualquer outra linha d'água, a perna.
    @param grass  {material: {tuft, height}}: nesses, a grama alta medida no Almia, no lugar da moita presa ao pé */
export function rulesFromWorld(world, {grass = {}} = {}) {
  return Object.fromEntries(Object.entries(world.terrain).map(([name, t]) => [name, Object.hasOwn(grass, name) ? {cover: 'grass', ...grass[name], ...(t.stepEffect ? {stepEffect: t.stepEffect} : {})} : {
    cover: t.cover, ...(t.coverEffect ? {coverEffect: t.coverEffect} : {}), ...(t.stepEffect ? {stepEffect: t.stepEffect} : {}),
    ...(t.cover === 'waterline' ? {submerge: name === 'deepWater' ? 'body' : 'legs'} : {}),
  }]));
}

/** Faixas e grupos dos planos, e quem foge da ordem do pé. */
export function planFromMap(map) {
  const layers = {}, levels = {};
  map.planeGroups.forEach((g, group) => {
    for (const l of g.levels) levels[l] = group;
    for (const p of g.planes) if (p.role !== 'actors') { need(BANDS.includes(p.band), 'bad-band', p.id + ': ' + p.band); layers[p.id] = {group, band: p.band}; }
  });
  return {layers, levels, above: map.entities.filter((e) => e.drawAs === 'above-over').map((e) => e.id)};
}

/** Zona que escurece o ator: a célula sob o pé. Fora do mapa é claro. Não é colisão. */
export function shadeZone(map) {
  const rows = map.actorShade ? map.actorShade.rows : [], T = map.cellSize;
  return (x, y) => { const r = rows[Math.floor(y / T)]; return !!r && r[Math.floor(x / T)] === 's'; };
}

/** Altura pintada do chão (`rise`) a partir da altura física (`zOffset` da FIELD-B), contínua na escada. */
export function riseAt(map, z) {
  const rise = new Map(map.levels.map((l) => [l.level, l.rise])), k = z / map.levelHeight, a = Math.floor(k);
  need(rise.has(a), 'bad-height', map.id + ': ' + z);
  const lo = rise.get(a), hi = rise.get(a + 1);
  return hi === undefined ? lo : lo + (hi - lo) * (k - a);
}

/**
 * @param snapshot  snapshotView() da FIELD-B
 * @param map       o mapa da FIELD-E com o mesmo id
 * @param profiles  {idDoAtor: perfil}   @param jumps  {idDoAtor: px no ar}; a FIELD-B-R2 não pula, então quem sabe é o host
 */
export function inputsFromMotion(snapshot, {map, profiles, jumps = {}}) {
  need(snapshot.mapId === map.id, 'wrong-map', snapshot.mapId + ' no mapa ' + map.id);
  const shaded = shadeZone(map);
  return [snapshot.actor, ...(snapshot.actors || [])].filter(Boolean).map((a) => {
    const jump = Object.hasOwn(jumps, a.id) ? jumps[a.id] : 0;
    return {id: a.id, x: a.x, y: a.y, level: a.level, elevation: riseAt(map, a.zOffset), jump, grounded: jump <= 0, material: a.material,
      direction: a.direction, profile: profiles[a.id], shaded: shaded(a.x, a.y)};
  });
}
