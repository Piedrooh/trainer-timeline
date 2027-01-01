/* Mundo de mentira para testar o host, no formato do contrato do sprint 02. Não é o FIELD-A nem o FIELD-B, e não é mapa do jogo:
   quatro grades sintéticas de 24x16 células de 16 px, só com o que a missão precisa. O passo aqui é propositalmente simples.
   O contrato usa `height` duas vezes no mapa (altura em pixels e relevo); aqui o relevo se chama `elevation`. */
const CELL = 16, SPEED = 87, SUBSTEP = 4;
const LEGEND = {
  '.': {material: 'shortGrass'}, g: {material: 'tallGrass'}, o: {material: 'stone'}, D: {material: 'stone'},
  '~': {material: 'shallowWater'}, W: {material: 'deepWater', solid: true},
  S: {material: 'stairs', stairs: true}, '^': {material: 'ground', level: 1},
  T: {material: 'shortGrass', solid: true, wall: true}, H: {material: 'stone', solid: true, wall: true}, '#': {material: 'stone', solid: true, wall: true}
};

/* grama curta e alta, árvore, casa, escada, penhasco, água rasa e funda e portas */
const VILA = `
TTTTTTTTTTTTTTTTTTTTTTTT
T....HHHHH......^^^^^^^T
T....HHHHH......^^^^^^^T
T....HHHHH......^^^^^^^T
T...............##S####T
T......................T
T..ggggg...............T
D..ggggg...............D
T..ggggg.....T.........T
T......................T
T...~~~~~~.............T
T..~~WWWW~~............T
T..~~WWWW~~............T
T...~~~~~~.............T
T......................T
TTTTTTTTTTTTTTTTTTTTTTTT`;
const COSTA = `
TTTTTTTTTTTDTTTTTTTTTTTT
T......................T
T......................T
T...T..............T...T
T......................T
T......................T
T......................T
D......................T
T......................T
T......................T
T........~~~~~~........T
T......~~~WWWW~~~......T
T......~~WWWWWW~~......T
T......~~~WWWW~~~......T
T........~~~~~~........T
TTTTTTTTTTTTTTTTTTTTTTTT`;
const ROOM = (exit) => `
########################
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
${exit === 'right' ? '#ooooooooooooooooooooooD' : '#oooooooooooooooooooooo#'}
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
#oooooooooooooooooooooo#
${exit === 'down' ? '###########D############' : '########################'}`;

export const center = (cx, cy) => ({x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2});
const at = (cx, cy, level = 0) => ({...center(cx, cy), level});
const door = (id, cx, cy, toMapId, toEntry, requiresSteps) => ({id, ...center(cx, cy), toMapId, toEntry, ...(requiresSteps ? {requiresSteps} : {})});

function build(id, text, {npcs = [], objects = [], doors = []}) {
  const rows = text.trim().split('\n'), cells = rows.map((row) => [...row].map((c) => LEGEND[c]));
  const grid = (fn) => cells.map((row) => row.map(fn));
  return {
    npcs,
    map: {
      schemaVersion: 1, id, width: cells[0].length * CELL, height: cells.length * CELL, cellSize: CELL,
      collision: {solid: grid((c) => !!c.solid), wall: grid((c) => !!c.wall)}, elevation: {level: grid((c) => c.level ?? 0), stairs: grid((c) => !!c.stairs)},
      materials: {cells: grid((c) => c.material)}, doors, objects, layers: []
    }
  };
}
const PLACES = [
  build('vila-mares', VILA, {
    npcs: [{id: 'npc-pescador', ...at(13, 6)}],
    doors: [door('vila-observatorio', 0, 7, 'observatorio-mare', at(22, 7)), door('vila-costa', 23, 7, 'costa-piscinas', at(1, 7))]
  }),
  build('costa-piscinas', COSTA, {
    objects: [{id: 'caixa-praia', ...at(17, 6)}, {id: 'componente-litoral', ...at(5, 11)}, {id: 'componente-dive', ...at(12, 11), requiresAbility: 'dive'}],
    doors: [door('costa-vila', 0, 7, 'vila-mares', at(22, 7)), door('costa-farol', 11, 0, 'farol-interior', at(11, 14), ['peca-a', 'peca-b'])]
  }),
  build('farol-interior', ROOM('down'), {
    objects: [{id: 'mecanismo-farol', ...at(11, 5)}],
    doors: [door('farol-costa', 11, 15, 'costa-piscinas', at(11, 1))]
  }),
  build('observatorio-mare', ROOM('right'), {
    npcs: [{id: 'npc-pesquisador', ...at(8, 7)}],
    doors: [door('observatorio-vila', 23, 7, 'vila-mares', at(1, 7))]
  })
];

export function createMockWorld({actorId}) {
  const places = new Map(PLACES.map((p) => [p.map.id, p]));
  let place = places.get('vila-mares'), host = null, bumped = null, ticks = 0, stopped = 0;
  const actor = {id: actorId, ...at(11, 9), zOffset: 0, direction: 0, animation: 'idle'};
  const friend = {id: 'companheiro', ...at(10, 9), zOffset: 0, direction: 0, animation: 'idle'};
  const npcs = new Map(PLACES.map((p) => [p.map.id, p.npcs.map((n) => ({...n, zOffset: 0, direction: 0, animation: 'idle'}))]));

  const cell = (v) => Math.floor(v / CELL);
  /* nível em que se chega andando de um ponto a outro, ou null quando não passa */
  function step(from, to) {
    const {collision, elevation} = place.map, x = cell(to.x), y = cell(to.y);
    if (collision.solid[y]?.[x] !== false) return null;
    if (elevation.stairs[y][x]) return from.level;
    const level = elevation.level[y][x], fromStairs = elevation.stairs[cell(from.y)][cell(from.x)];
    return level === from.level || fromStairs ? level : null;
  }
  function enter(mapId, entry) {
    place = places.get(mapId);
    Object.assign(actor, entry, {animation: 'idle'});
    Object.assign(friend, entry);
  }
  function doors() {
    const here = place.map.doors.find((d) => cell(d.x) === cell(actor.x) && cell(d.y) === cell(actor.y));
    if (!here) { bumped = null; return false; }
    /* como o FIELD-B vai fazer: só portão de missão pergunta ao host, e sem resposta fica fechado */
    const {requiresSteps} = here;
    if (!requiresSteps?.length || host?.canPassQuestGate({mapId: place.map.id, doorId: here.id, requiresSteps}) === true) { enter(here.toMapId, here.toEntry); return true; }
    if (bumped !== here.id) { bumped = here.id; host?.doorClosed(here.id); }
    return false;
  }
  return {
    state: () => ({
      mapId: place.map.id, width: place.map.width, height: place.map.height, actor: {...actor},
      actors: [...npcs.get(place.map.id), friend].map((a) => ({...a})),
      camera: {x: actor.x, y: actor.y, zoom: 1}, material: place.map.materials.cells[cell(actor.y)][cell(actor.x)]
    }),
    map: () => place.map,
    tick(dt, {dx, dy}) {
      ticks++;
      actor.animation = dx || dy ? 'walk' : 'idle';
      for (let left = SPEED * dt; left > 0 && (dx || dy); left -= SUBSTEP) {
        const size = Math.min(left, SUBSTEP), to = {x: actor.x + dx * size, y: actor.y + dy * size}, level = step(actor, to);
        if (level === null) break;
        Object.assign(actor, to, {level});
        if (doors()) break;
      }
      /* o companheiro se aproxima sem colisão: aqui ele só precisa ser alguém que anda */
      const gap = Math.hypot(actor.x - friend.x, actor.y - friend.y);
      if (gap > 20) { friend.x += (actor.x - friend.x) * Math.min(1, dt * 4); friend.y += (actor.y - friend.y) * Math.min(1, dt * 4); friend.level = actor.level; }
    },
    /* só desta fixture: amostra a linha entre os pés, com 2 px de folga. Parede e degrau barram; água funda não. */
    clearInteractionPath({mapId, from, to}) {
      if (mapId !== place.map.id || from.level !== to.level) return false;
      const {collision, elevation} = place.map, dx = to.x - from.x, dy = to.y - from.y, size = Math.hypot(dx, dy) || 1;
      for (let d = 0; d <= size; d += 0.5) for (const side of [-2, 0, 2]) {
        const x = cell(from.x + (dx * d - dy * side) / size), y = cell(from.y + (dy * d + dx * side) / size);
        if (collision.wall[y]?.[x] !== false || (elevation.level[y][x] !== from.level && !elevation.stairs[y][x])) return false;
      }
      return true;
    },
    stop() { stopped++; actor.animation = 'idle'; },
    /* ---------- só para os testes ---------- */
    connect(h) { host = h; },
    place(mapId, entry) { enter(mapId, {level: 0, ...entry}); },
    playAs(id) { actor.id = id; enter('vila-mares', at(11, 9)); },
    npc: (id) => [...npcs.values()].flat().find((n) => n.id === id),
    step,
    count: () => ({ticks, stopped})
  };
}
