/* Mundos sorteados, sempre os mesmos para a mesma semente: paredes, água funda, andares, escadas dos quatro lados e corpos fora da malha.
   Só a física importa aqui; nada é pintado, e por isso eles não passam na parte editorial. */
export function randomWorld(seed, base) {
  let s = seed * 2654435761 >>> 0;
  const rnd = (n) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  const cols = 14 + rnd(8);
  const rows = 12 + rnd(6);
  const grid = (ch) => Array.from({length: rows}, () => Array(cols).fill(ch));
  const [wall, level, ground] = [grid('.'), grid('0'), grid('g')];
  const box = (g, x, y, w, h, ch) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j]?.[i] !== undefined) g[j][i] = ch; };
  for (let k = 0; k < 3; k++) box(ground, rnd(cols), rnd(rows), 1 + rnd(5), 1 + rnd(5), 'f');
  const hx = 3 + rnd(4), hy = 3 + rnd(3), hw = 4 + rnd(4), hh = 3 + rnd(3);
  box(level, hx, hy, hw, hh, '1');
  const up = 'NSEW'[rnd(4)];
  /* A escada fica do lado de fora do platô, encostada nele e subindo para ele. */
  const cell = {N: {cx: hx + 1, cy: hy + hh, cw: 2, ch: 2}, S: {cx: hx + 1, cy: hy - 2, cw: 2, ch: 2}, E: {cx: hx - 2, cy: hy + 1, cw: 2, ch: 1}, W: {cx: hx + hw, cy: hy + 1, cw: 2, ch: 1}}[up];
  for (let k = 0; k < cols * rows / 7; k++) wall[rnd(rows)][rnd(cols)] = '#';
  for (const g of [wall, ground]) box(g, cell.cx - 1, cell.cy - 1, cell.cw + 2, cell.ch + 2, g === wall ? '.' : 'g');
  box(wall, 0, 0, 2, 2, '.');
  box(ground, 0, 0, 2, 2, 'g');
  const join = (g) => g.map((r) => r.join(''));
  const bodies = Array.from({length: 4}, (_, k) => ({id: 'corpo-' + k, role: 'scenery', x: 0, y: 0, level: 0,
    solid: {x: 34 + rnd((cols - 5) * 16), y: 34 + rnd((rows - 5) * 16), w: 3 + rnd(24), h: 3 + rnd(24), ...(k ? {} : {opensWith: 'corte'})}}));
  const map = {
    format: 'ranger-field-map', formatVersion: 1, id: 'sorteio', stage: 'blockout', width: cols * 16, height: rows * 16, cellSize: 16,
    levels: [{level: 0, rise: 0}, {level: 1, rise: 32}], levelHeight: 16,
    grids: {collision: join(wall), level: join(level), material: join(ground), materialLegend: {g: 'ground', f: 'deepWater'}}, access: {deepWater: 'mergulho'},
    stairs: [{id: 'escada', kind: 'ramp', up, from: 0, to: 1, cell}],
    planeGroups: [{id: 'nada', levels: [0, 1], planes: [{id: 'atores', role: 'actors'}]}], entities: bodies, doors: [], safePoints: [{id: 'canto', x: 8, y: 8, level: 0}]
  };
  return {world: {...base.world, maps: ['sorteio.json'], start: {mapId: 'sorteio', safePointId: 'canto'}, quests: []}, art: base.art, maps: [map]};
}
