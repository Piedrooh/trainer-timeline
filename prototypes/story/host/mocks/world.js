/* Mundo de mentira para testar o host: salas sintéticas de células de 16 px. Não é mapa do jogo nem a física da FIELD-B.
   `#` parede, `.` chão, `~` água funda (não se anda; conversa atravessa, item só com 'dive'), `^` chão do nível 1. */
const CELL = 16, SPEED = 90;
export const center = (cx, cy, level = 0) => ({x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2, level});

export const ROOMS = {
  'praca-teste': {
    rows: ['################', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '################'],
    npcs: {'npc-guia': [3, 2], 'npc-sineira': [8, 2], 'npc-guarda': [13, 2], 'npc-pastora': [11, 4]}, objects: {'canteiro': [3, 5], 'lampiao': [13, 5]},
    doors: [{id: 'praca-mata', at: [15, 4], to: ['mata-teste', 1, 4]}]
  },
  'mata-teste': {
    rows: ['####################', '#......#...^^^.....#', '#......#...^^^.....#', '#......#...........#', '#..................#', '#.........~~~......#', '#.........~~~......#', '#.........~~~......#', '####################'],
    objects: {'tronco-oco': [3, 2], 'corda-margem': [8, 2], 'corda-funda': [11, 6, 0, 'dive'], 'saco-sementes': [12, 1, 1], 'ponte-caida': [17, 6], 'espinho-a': [3, 6], 'espinho-b': [5, 6], 'espinho-c': [7, 6]},
    doors: [{id: 'mata-praca', at: [0, 4], to: ['praca-teste', 14, 4]}, {id: 'mata-torre', at: [19, 4], to: ['torre-teste', 1, 2], requiresSteps: ['badalo-achado']}, {id: 'mata-alem', at: [17, 0], to: ['torre-teste', 1, 2], requiresSteps: ['ponte-firme', 'horta-pronta']}]
  },
  'torre-teste': {rows: ['########', '#......#', '#......#', '#......#', '########'], objects: {'sino-antigo': [5, 2]}, doors: [{id: 'torre-mata', at: [0, 2], to: ['mata-teste', 18, 4]}]}
};

/* Qualquer catálogo ganha um mundo de salas abertas: cada alvo em um canto do seu mapa. Serve aos testes do corte, que usam a campanha da STORY-B. */
export function roomsFor(catalog) {
  const rooms = {}, put = (mapId, targetId) => { const list = (rooms[mapId] ??= []); if (!list.includes(targetId)) list.push(targetId); };
  for (const q of catalog.quests) for (const c of [q.accept, q.claim, ...q.steps.flatMap((s) => s.targets.map((targetId) => ({targetId, mapId: s.mapId})))]) put(c.mapId, c.targetId);
  return Object.fromEntries(Object.entries(rooms).map(([id, targets]) => {
    const wide = targets.length * 5 + 2;
    return [id, {rows: ['#'.repeat(wide), ...Array(5).fill('#' + '.'.repeat(wide - 2) + '#'), '#'.repeat(wide)], objects: Object.fromEntries(targets.map((t, i) => [t, [i * 5 + 3, 2]])), doors: []}];
  }));
}

export function createMockWorld({actorId, rooms = ROOMS, abilities = () => []}) {
  const maps = Object.fromEntries(Object.entries(rooms).map(([id, room]) => [id, {
    id, width: room.rows[0].length * CELL, height: room.rows.length * CELL,
    objects: Object.entries(room.objects ?? {}).map(([name, [cx, cy, level, requiresAbility]]) => ({id: name, ...center(cx, cy, level), ...(requiresAbility ? {requiresAbility} : {})})),
    doors: room.doors.map(({id: name, at, requiresSteps}) => ({id: name, ...center(...at), ...(requiresSteps ? {requiresSteps} : {})}))
  }]));
  const npcs = Object.fromEntries(Object.entries(rooms).map(([id, room]) => [id, Object.entries(room.npcs ?? {}).map(([name, at]) => ({id: name, ...center(...at)}))]));
  let mapId = Object.keys(rooms)[0], host = null;
  const actor = {id: actorId, ...center(1, 1)}, world = {returnPermit: [], stops: 0};
  /* a história diz quem está no mapa; quem não está na tabela fica onde o mapa pôs */
  const staged = (list) => { const scene = new Map((host?.scene(mapId) ?? []).map((a) => [a.id, a])); return list.filter((o) => scene.get(o.id)?.present !== false).map((o) => ({...o, ...scene.get(o.id)?.at})); };
  const cellAt = (x, y) => rooms[mapId].rows[Math.floor(y / CELL)]?.[Math.floor(x / CELL)] ?? '#';

  return Object.assign(world, {
    state: () => ({mapId, actor: {...actor}, actors: staged(npcs[mapId]), returnPermit: [...world.returnPermit]}),
    map: () => ({...maps[mapId], objects: staged(maps[mapId].objects)}),
    clearInteractionPath({from, to, action}) {
      const size = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), swims = action === 'dialogue' || abilities().includes('dive');
      for (let d = 0; d <= size; d++) { const cell = cellAt(from.x + (to.x - from.x) * d / size, from.y + (to.y - from.y) * d / size); if (cell === '#' || (cell === '~' && !swims)) return false; }
      return true;
    },
    tick(dt, {dx, dy}) {
      const x = actor.x + dx * SPEED * dt, y = actor.y + dy * SPEED * dt, door = rooms[mapId].doors.find((d) => cellAt(x, y) === '#' && d.at[0] === Math.floor(x / CELL) && d.at[1] === Math.floor(y / CELL));
      if (door) { const asked = maps[mapId].doors.find((d) => d.id === door.id); if (host.canPassQuestGate({mapId, doorId: door.id, requiresSteps: asked.requiresSteps ?? []}) === true) world.place(...door.to); else host.doorClosed(door.id); } else if (!'#~'.includes(cellAt(x, y))) Object.assign(actor, {x, y});
    },
    stop() { world.stops++; },
    /* ---------- só para os testes ---------- */
    connect(h) { host = h; },
    place(map, cx, cy, level = 0) { mapId = map; Object.assign(actor, center(cx, cy, level)); },
    /* encosta no alvo, sem andar */
    goTo(targetId) {
      for (const id of Object.keys(maps)) {
        mapId = id;
        const base = [...npcs[id], ...maps[id].objects].find((o) => o.id === targetId), t = {...base, ...host?.scene(id).find((a) => a.id === targetId)?.at};
        if (base) return void Object.assign(actor, {x: t.x, y: t.y + CELL, level: t.level});
      }
    },
    playAs(id) { actor.id = id; }
  });
}
