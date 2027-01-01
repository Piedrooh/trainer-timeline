/* Coordenadas do campo. Tudo aqui é função pura: lê o mapa e a posição, não guarda nem muda nada.

   x, y     pé do ator, em px do mapa (o mesmo px em que o mapa está pintado)
   level    andar lógico: 0 no chão, 1 no platô
   zOffset  pulo: levanta só o desenho, nunca o pé, a sombra ou a profundidade */

/** Ordem das linhas da folha, a mesma do motor do rancho. */
export const DIRECTIONS = Object.freeze(['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']);

export function directionFromVector(dx, dy, fallback = 0) {
  if (!dx && !dy) return fallback;
  return (Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8;
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Altura do chão sob o pé, em px. Na escada ela varia aos poucos, e por isso nada pula de ordem no meio do degrau. */
export function elevationAt(map, level, x, y) {
  const e = map.elevation;
  if (!e) return 0;
  for (const r of e.ramps || []) {
    /* o pé na linha de baixo da escada (y = r.y + r.h) já conta como o começo dela */
    if (!inside(r, x, y - 1) || (level !== r.fromLevel && level !== r.toLevel)) continue;
    const a = e.levels[r.fromLevel] || 0, b = e.levels[r.toLevel] || 0;
    const t = r.axis === 'x' ? (x - r.x) / r.w : (r.y + r.h - y) / r.h;
    return a + (b - a) * Math.min(1, Math.max(0, t));
  }
  return e.levels[level] || 0;
}

/** Parte do zOffset que só repete o nível. A arte já desenha o platô alto, então essa parte sai antes de desenhar.
    Com `elevation.zPerLevel` (a FIELD-B usa 16) o que sobra é só pulo; sem ele, o zOffset inteiro é pulo. */
export function levelOffset(map, level, x, y) {
  const e = map.elevation, per = e && e.zPerLevel, one = e && e.levels[1];
  return per && one ? (elevationAt(map, level, x, y) / one) * per : 0;
}

/** Profundidade: onde o pé estaria no terreno plano, sem a altura pintada. Maior = mais perto de quem olha. */
export function groundDepth(map, level, x, y) {
  return Math.round(y) + Math.round(elevationAt(map, level, x, y));
}

function cell(rows, size, x, y) {
  const r = rows && rows[Math.floor(y / size)];
  return r === undefined ? undefined : r[Math.floor(x / size)];
}

/** O nível existe neste ponto? Usado para a sombra não escorrer pela beirada do platô. */
export function existsAt(map, level, x, y) {
  if (!level) return true;
  const c = cell(map.materials && map.materials.levels[level], map.cellSize, x, y);
  return c !== undefined && c !== '.';
}

export function materialAt(map, level, x, y) {
  const m = map.materials;
  const c = m && cell(m.levels[level], map.cellSize, x, y);
  return (c !== undefined && m.legend[c]) || 'ground';
}

/** Lâmina d'água no ponto: 0 seco, 1 beirada, 2 raso, 3 fundo. Sem o plano fino, usa o material da célula. */
export function waterAt(map, level, x, y) {
  const w = map.materials && map.materials.water;
  if (w) return level ? 0 : +(cell(w.rows, w.cellSize, x, y) || 0);
  const m = materialAt(map, level, x, y);
  return m === 'deepWater' ? 3 : m === 'shallowWater' ? 2 : 0;
}
