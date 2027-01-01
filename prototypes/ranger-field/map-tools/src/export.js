/* Um mapa, três saídas: o que a FIELD-A desenha, o que a FIELD-B simula e o que a FIELD-C consulta.
   Só metadado. Cada saída traz `issues`: o que o mapa diz e aquele módulo, na versão estudada, não sabe representar.
   Nada é aproximado calado. Recebe um mundo já validado. */
import {CELL, buildModel, toBox} from './model.js';
import {questsOf} from './story.js';

/* Versões cujo formato estes adaptadores seguem. Lidas em checkout à parte; nenhum código delas está aqui. */
export const TARGETS = Object.freeze({
  a: Object.freeze({name: 'FIELD-A-R1', sha: 'fea51fc9676c3e990edfab9708af413e5ede926a', path: 'prototypes/ranger-field/render'}),
  b: Object.freeze({name: 'FIELD-B-R2', sha: 'dcd9f3a7be309682d9efd9efe8f80d5889278ecb', path: 'prototypes/ranger-field/motion'}),
  c: Object.freeze({name: 'FIELD-C-R1', sha: '9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a', path: 'prototypes/ranger-field/host'}),
  d: Object.freeze({name: 'FIELD-D-R1', sha: 'bd495a21366ce64e801298065b560247c5d8a986', path: 'prototypes/ranger-field/geometry'}),
  g: Object.freeze({name: 'FIELD-G-R2', sha: 'a3a4e5d7d350bee50cc7ca9b4577f879e5d6e1cb', path: 'prototypes/ranger-field/geometry-bridge'}),
  s: Object.freeze({name: 'STORY-C-R1', sha: 'c4933aa638b08861f5773a60bd09fd3a5e752739', path: 'prototypes/story/host'})
});

const pick = (from, keys) => Object.fromEntries(keys.filter((k) => from[k] !== undefined).map((k) => [k, from[k]]));
const copy = (v) => structuredClone(v);

/* ---- FIELD-A: planos, peças e projeção ---- */
export function exportRender({world, art, maps}) {
  const issues = [];
  /* O que a FIELD-A-R1 ainda não desenha, dito uma vez para o mundo todo. */
  const used = new Set(maps.flatMap((m) => m.grids.material.flatMap((r) => [...new Set(r)].map((ch) => m.grids.materialLegend[ch]))));
  const general = (code, list, message) => { if (list.length) issues.push({target: 'a', code, mapId: null, where: list.join(', '), message}); };
  const wet = (n) => n === 'shallowWater' || n === 'deepWater';
  general('no-step-effects', [...used].filter((n) => world.terrain[n].stepEffect).sort(), 'a FIELD-A-R1 não solta efeito a cada passo');
  general('no-foot-effect', [...used].filter((n) => world.terrain[n].cover === 'foot-effect').sort(), 'a FIELD-A-R1 só cobre a perna com folhas pintadas em faixas; não liga efeito preso ao pé');
  general('fixed-waterline', [...used].filter((n) => (world.terrain[n].cover === 'waterline') !== wet(n)).sort(), 'a FIELD-A-R1 afunda o corpo sempre na água e só nela');
  general('no-draw-override', maps.flatMap((m) => m.entities.filter((e) => e.drawAs).map((e) => m.id + '/' + e.id)), 'a FIELD-A-R1 desenha todo ator e objeto pela ordem do pé');
  general('no-actor-shade', maps.filter((m) => m.actorShade?.rows.some((r) => r.includes('s'))).map((m) => m.id), 'a FIELD-A-R1 não escurece o ator por área');
  const out = maps.map((map) => {
    const issue = (code, where, message) => issues.push({target: 'a', code, mapId: map.id, where, message});
    const rise = new Map(map.levels.map((l) => [l.level, l.rise]));
    const painted = (p) => p.rows.reduce((y, r, cy) => (/[^.]/.test(r) ? (cy + 1) * CELL : y), 0);
    if (map.planeGroups.filter((g) => g.levels.length).length > 1) issue('one-queue', null, 'a FIELD-A tem uma fila só: com dois marcadores de atores, o foreground do primeiro grupo também cobriria quem é do segundo');
    if (map.levels.some((l) => l.rise !== l.level * (rise.get(1) ?? 0))) issue('uneven-rise', null, 'zPerLevel supõe a mesma altura em todos os andares; com rise desigual sobra zOffset como se fosse pulo');

    const tileOf = (p, ch) => art.tiles[p.legend[ch]];
    function grids(p) {
      const used = [...new Set(p.rows.join(''))].filter((ch) => ch !== '.').map((ch) => tileOf(p, ch));
      const moving = used.filter((t) => t.frames);
      const count = Math.max(1, ...moving.map((t) => t.frames.length));
      const ms = moving[0]?.frameMs;
      if (moving.some((t) => t.frames.length !== count || t.frameMs !== ms)) issue('mixed-frames', p.id, 'os tiles animados de um plano precisam ter o mesmo número de quadros e o mesmo tempo');
      if (moving.length && p.role !== 'ground') issue('still-plane', p.id, 'só ground anima; o plano sai parado no primeiro quadro');
      const frame = (k) => p.rows.flatMap((r) => [...r].map((ch) => { if (ch === '.') return 0; const t = tileOf(p, ch); return t.frames ? t.frames[k % t.frames.length] : t.index; }));
      return moving.length && p.role === 'ground' ? {frames: Array.from({length: count}, (_, k) => frame(k)), frameMs: ms} : {grid: frame(0)};
    }
    const layers = [];
    for (const g of map.planeGroups) for (const p of g.planes) {
      if (p.role === 'actors') continue;
      const base = {id: p.id, role: p.role, level: p.level};
      if (p.role === 'strips') { layers.push({...base, sprite: p.sprite, pitch: p.pitch, rows: [...p.rows]}); continue; }
      const layer = {...base, ...grids(p)};
      /* Aqui a linha de apoio é a do mapa. Na FIELD-A ela já é profundidade, que soma a altura do chão onde o paredão se apoia. */
      if (p.role === 'face') layer.anchorY = p.anchorY + rise.get(p.level);
      if (p.role === 'surface') {
        const stair = p.stairId && map.stairs.find((s) => s.id === p.stairId);
        layer.frontY = painted(p) + rise.get(stair ? stair.from : p.level);
        if (stair) layer.ramp = stair.id;
      }
      if ((layer.anchorY ?? layer.frontY ?? 1) > map.height) issue('front-off-map', p.id, 'a linha de apoio passa do fim do mapa, e a FIELD-A recusa');
      layers.push(layer);
    }

    const ramps = map.stairs.map((s) => {
      const r = {x: s.cell.cx * CELL, y: s.cell.cy * CELL, w: s.cell.cw * CELL, h: s.cell.ch * CELL};
      if (s.up !== 'N') issue('stair-side', s.id, 'a FIELD-A só desenha escada que sobe para o norte; esta sobe para ' + s.up);
      else if (rise.get(s.to) - rise.get(s.from) > r.h) issue('stair-steep', s.id, 'sobe mais de 1 px por linha');
      return {id: s.id, axis: 'y', fromLevel: s.from, toLevel: s.to, ...r};
    });
    const levelRows = (level) => map.grids.material.map((r, cy) => [...r].map((ch, cx) => (Number(map.grids.level[cy][cx]) === level ? ch : '.')).join(''));
    return {
      schemaVersion: 1, id: map.id, width: map.width, height: map.height, cellSize: map.cellSize,
      elevation: {levels: Object.fromEntries(rise), zPerLevel: map.levelHeight, ramps},
      materials: {legend: copy(map.grids.materialLegend), levels: Object.fromEntries(map.levels.map((l) => [l.level, levelRows(l.level)])), ...(map.waterMask ? {water: copy(map.waterMask)} : {})},
      layers,
      objects: map.entities.filter((e) => e.parts).map((e) => ({id: e.id, ...(e.kind ? {type: e.kind} : {}), ...copy(pick(e, ['x', 'y', 'level', 'parts', 'state', 'shade']))})),
      shades: copy(map.shades ?? [])
    };
  });
  return {maps: out, sprites: Object.fromEntries(maps.flatMap((m) => m.entities.filter((e) => e.sprite).map((e) => [e.id, e.sprite]))), issues};
}

export class ExportError extends Error {}

/* ---- FIELD-B: chão, paredes, escadas e portas ----
   A FIELD-B não recebe o andar da porta. Com um gatilho que pega dois andares, a saída abriria a porta para quem está embaixo, então
   ela é recusada. `guard: false` só serve à comparação, que quer ver o que a FIELD-B faz. */
export function exportMotion({world, maps}, {guard = true} = {}) {
  const issues = [];
  const out = maps.map((map) => {
    if (guard && map.doors.length) {
      const model = buildModel(map);
      const bad = map.doors.find((d) => model.levelsIn(toBox(d.trigger)).some((q) => q.level !== d.level));
      if (bad) throw new ExportError(map.id + '/' + bad.id + ': o gatilho pega outro andar além do ' + bad.level + ', e a FIELD-B não confere andar');
    }
    if (map.collisionShapes?.length) issues.push({target: 'b', code: 'shapes-unread', mapId: map.id, where: map.collisionShapes.map((s) => s.id).join(', '), message: 'a FIELD-B-R2 não lê polígono; vale a grade de células, mais grossa'});
    return {
      schemaVersion: 1, id: map.id, width: map.width, height: map.height, cellSize: map.cellSize,
      collision: {rows: [...map.grids.collision]},
      elevation: {levelHeight: map.levelHeight, rows: [...map.grids.level], stairs: map.stairs.map((s) => ({id: s.id, up: s.up, from: s.from, to: s.to, ...s.cell}))},
      materials: {rows: [...map.grids.material], legend: copy(map.grids.materialLegend)},
      access: copy(map.access),
      /* Gente anda, então o corpo de npc vai em blockers. Aqui requiresAbility quer dizer "o corpo some com a habilidade". */
      objects: map.entities.filter((e) => e.solid && e.role !== 'npc').map((e) => ({id: e.id, solid: pick(e.solid, ['x', 'y', 'w', 'h']), ...(e.solid.opensWith ? {requiresAbility: e.solid.opensWith} : {})})),
      doors: map.doors.map((d) => copy(pick(d, ['id', 'trigger', 'enter', 'arrival', 'to', 'requiresAbility', 'requiresSteps']))),
      safePoints: map.safePoints.map((p) => pick(p, ['x', 'y'])),
      layers: []
    };
  });
  const home = maps.find((m) => m.id === world.start.mapId).safePoints.find((p) => p.id === world.start.safePointId);
  const blockers = maps.flatMap((m) => m.entities.filter((e) => e.solid && e.role === 'npc').map((e) => ({mapId: m.id, id: e.id, rect: pick(e.solid, ['x', 'y', 'w', 'h'])})));
  return {maps: out, start: {mapId: world.start.mapId, x: home.x, y: home.y, direction: 0}, player: {id: world.player.id, footprint: copy(world.player.footprint)},
    terrain: Object.fromEntries(Object.entries(world.terrain).map(([name, t]) => [name, t.speed])),
    companion: world.player.companionId ? {id: world.player.companionId} : null, blockers, issues};
}

/* ---- FIELD-C: alvos, pessoas, portões e o papel de cada alvo ---- */
export function exportHost({world, maps, story}) {
  const issues = [];
  const roles = {};
  const out = maps.map((map) => {
    const levelHeight = map.levelHeight;
    for (const e of map.entities) {
      if (!e.interactions) continue;
      (roles[map.id] ??= {})[e.id] = [...e.interactions];
      if (e.interactions.length > 1) issues.push({target: 'c', code: 'one-button', mapId: map.id, where: e.id, message: 'a FIELD-C-R1 guarda um tipo de botão por alvo, o da primeira etapa; ' + e.interactions.join(' e ') + ' não aparecem os dois'});
    }
    return {
      id: map.id, width: map.width, height: map.height,
      objects: map.entities.filter((e) => e.role === 'target').map((e) => pick(e, ['id', 'x', 'y', 'level', 'requiresAbility'])),
      doors: map.doors.map((d) => copy(pick(d, ['id', 'requiresSteps', 'requiresAbility']))),
      actors: map.entities.filter((e) => e.role === 'npc').map((e) => ({...pick(e, ['id', 'x', 'y', 'level', 'requiresAbility']), zOffset: e.level * levelHeight, direction: e.direction ?? 0, animation: 'idle'})),
      /* Estado inicial das peças, no formato de state.objects da FIELD-A. */
      objectStates: Object.fromEntries(map.entities.filter((e) => e.state).map((e) => [e.id, {state: e.state}]))
    };
  });
  return {maps: out, roles, interactionReach: world.interactionReach, quests: copy(questsOf({world, story})), issues};
}

/* ---- FIELD-G: corpos e recortes ----
   profiles é o `profile` de cada corpo, refine é o parâmetro de mesmo nome da ponte, e mapsOf diz em que mapas cada corpo foi pedido.
   Os mapas em si são os da saída para a FIELD-B. */
export function exportBridge({world, maps}) {
  const issues = [];
  const spot = ([x, y]) => ({x, y});
  const bodies = world.bodies ?? [];
  const asks = (id) => maps.filter((m) => m.bodies?.some((b) => b.id === id));
  for (const b of bodies) {
    for (const m of asks(b.id).filter((q) => q.bodies.find((a) => a.id === b.id).doors)) issues.push({target: 'g', code: 'every-door', mapId: m.id, where: b.id, message: 'validate() da ponte e a FIELD-B conferem todas as portas dos mapas que recebem, e não só as que este corpo usa'});
    if (b.kind === 'circle' && b.radius >= CELL / 2) issues.push({target: 'g', code: 'tap-needs-room', mapId: null, where: b.id, message: 'com raio de 8 px ou mais, o toque não entra em corredor de uma ou duas células; com o direcional entra onde o corpo cabe'});
  }
  for (const m of maps) if (m.refine?.length) issues.push({target: 'g', code: 'whole-solid-for-others', mapId: m.id, where: null, message: 'recorte só existe para o corpo redondo; a base retangular e a linha de interação continuam vendo o sólido inteiro'});
  return {
    maps: maps.map((m) => ({id: m.id})),
    profiles: Object.fromEntries(bodies.map((b) => [b.id, pick(b, ['kind', 'radius', 'footprint'])].map(copy))),
    mapsOf: Object.fromEntries(bodies.map((b) => [b.id, asks(b.id).map((m) => m.id)])),
    refine: Object.fromEntries(maps.filter((m) => m.refine?.length).map((m) => [m.id, m.refine.map((r) => ({
      ...(r.cell ? {cell: [...r.cell]} : {objectId: r.entityId}),
      ...(r.shape ? {shape: r.shape} : {pieces: r.pieces.map((p) => (p.points ? {points: p.points.map(spot)} : {segment: p.segment.map(spot)}))})
    }))])),
    issues
  };
}

/* Atlas de mentira com as medidas do catálogo, para a FIELD-A conferir o mapa sem nenhuma imagem. Não serve para desenhar. */
export function measureAtlas(art) {
  let y = 0;
  const sprites = {};
  for (const [name, s] of Object.entries(art.sprites)) {
    const place = (w, h, more) => { sprites[name] = {x: 0, y, w, h, ...more}; y += h; };
    if (s.type === 'actor') place(s.w * 2, s.h * 8, {frame: [s.w, s.h], anchor: [...s.anchor], leg: 6, body: 12, directions: 8, animations: {idle: [0], walk: [0, 1]}, shadow: s.shade});
    else if (s.type === 'strips') place(s.w, s.h * s.variants.length, {frame: [s.w, s.h], frames: 1, variants: Object.fromEntries(s.variants.map((v, i) => [v, [i]]))});
    else place(s.w, s.h, {anchor: [...s.anchor]});
  }
  const last = Math.max(...Object.values(art.tiles).flatMap((t) => [t.index, ...(t.frames ?? [])]));
  return {schemaVersion: 1, tileSize: art.tileSize, tileColumns: 32, tiles: last + 1, sprites};
}
