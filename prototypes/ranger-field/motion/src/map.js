/* Lê a fixture e monta o mapa de consulta: caixas sólidas, áreas que pedem habilidade, paredes finas
   entre alturas diferentes, escadas e portas. Nada aqui sabe de imagem, camada ou transparência. */
import {CARDINAL, CELL, FieldError, MATERIALS} from './common.js';

const isInt = Number.isSafeInteger;
/* Maior lado de um mapa, em pixels. Segura qualquer conta de posição bem longe de estourar. */
const MAX_SIDE = 65536;
const OPPOSITE = {N: 'S', S: 'N', E: 'W', W: 'E'};
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function need(ok, code, detail) {
  if (!ok) throw new FieldError(code, detail);
}

function checkId(id, where) {
  need(typeof id === 'string' && id.length <= 64 && ID.test(id), 'bad-id', where);
}

const isSide = (v) => typeof v === 'string' && Object.hasOwn(CARDINAL, v);

/* Habilidade pedida por uma porta ou objeto. `requires` é o nome antigo do mesmo campo e só vale como texto:
   uma lista ali seria etapa de missão no lugar errado. */
function readAbility(o) {
  const old = o.requires !== undefined;
  need(!(old && o.requiresAbility !== undefined), 'bad-requires', o.id + ': use só requiresAbility');
  const ability = old ? o.requires : o.requiresAbility;
  if (ability === undefined) return null;
  need(typeof ability === 'string', 'bad-requires', o.id + ': habilidade é um texto; etapas vão em requiresSteps');
  checkId(ability, o.id + '.requiresAbility');
  return ability;
}

function readSteps(d) {
  if (d.requiresSteps === undefined) return Object.freeze([]);
  const list = d.requiresSteps;
  need(Array.isArray(list) && list.length <= 64 && new Set(list).size === list.length, 'bad-requires', d.id + ': requiresSteps é uma lista sem repetição');
  for (const id of list) checkId(id, d.id + '.requiresSteps');
  return Object.freeze([...list]);
}

function checkRows(rows, cols, count, where) {
  need(Array.isArray(rows) && rows.length === count && rows.every((r) => typeof r === 'string' && r.length === cols),
    'bad-rows', where + ' precisa de ' + count + ' linhas de ' + cols);
}

function readRect(r, map, where) {
  need(r && [r.x, r.y, r.w, r.h].every(isInt) && r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0
    && r.x + r.w <= map.width && r.y + r.h <= map.height, 'bad-rect', where);
  return {x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h};
}

export function compileMap(source) {
  need(source && source.schemaVersion === 1, 'bad-schema', 'schemaVersion precisa ser 1');
  checkId(source.id, 'mapa');
  const {width, height, cellSize} = source;
  need(cellSize === CELL, 'bad-cell-size', String(cellSize));
  need(isInt(width) && isInt(height) && width > 0 && height > 0 && width <= MAX_SIDE && height <= MAX_SIDE && width % CELL === 0 && height % CELL === 0, 'bad-size', source.id);
  const cols = width / CELL;
  const rows = height / CELL;
  const size = {width, height};

  checkRows(source.collision?.rows, cols, rows, 'collision.rows');
  checkRows(source.elevation?.rows, cols, rows, 'elevation.rows');
  checkRows(source.materials?.rows, cols, rows, 'materials.rows');
  const levelHeight = source.elevation.levelHeight ?? CELL;
  need(isInt(levelHeight) && levelHeight > 0, 'bad-level-height', source.id);
  const access = source.access ?? {};
  for (const [material, ability] of Object.entries(access)) {
    need(MATERIALS.includes(material), 'bad-access', material);
    checkId(ability, 'access.' + material);
  }

  const count = cols * rows;
  const solid = new Uint8Array(count);
  const level = new Int8Array(count);
  const material = new Array(count);
  const stairAt = new Array(count).fill(null);
  const legend = source.materials.legend ?? {};
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const i = cy * cols + cx;
      const c = source.collision.rows[cy][cx];
      need(c === '#' || c === '.', 'bad-collision-code', c + ' em ' + cx + ',' + cy);
      solid[i] = c === '#' ? 1 : 0;
      const h = source.elevation.rows[cy][cx];
      need(h >= '0' && h <= '9', 'bad-elevation-code', h + ' em ' + cx + ',' + cy);
      level[i] = Number(h);
      const m = legend[source.materials.rows[cy][cx]];
      need(MATERIALS.includes(m), 'bad-material', source.materials.rows[cy][cx] + ' em ' + cx + ',' + cy);
      /* Sem isto, esquecer a regra de acesso deixaria a água funda livre. */
      need(m !== 'deepWater' || access.deepWater, 'deep-water-without-access', source.id);
      material[i] = m;
    }
  }

  /* Um só espaço de nomes no mapa: escadas, objetos e portas. */
  const ids = new Set();
  const claim = (id) => {
    need(!ids.has(id), 'duplicate-id', id);
    ids.add(id);
  };
  const stairs = (source.elevation.stairs ?? []).map((s) => {
    checkId(s.id, 'escada');
    claim(s.id);
    need(isSide(s.up), 'bad-stair', s.id + ': up precisa ser N, S, E ou W');
    need(isInt(s.from) && s.from >= 0 && s.from <= 8 && s.to === s.from + 1, 'bad-stair', s.id + ': cada escada liga um nível ao seguinte');
    need([s.cx, s.cy, s.cw, s.ch].every(isInt) && s.cw > 0 && s.ch > 0 && s.cx >= 0 && s.cy >= 0
      && s.cx + s.cw <= cols && s.cy + s.ch <= rows, 'bad-stair', s.id + ': fora do mapa');
    const stair = Object.freeze({id: s.id, up: s.up, from: s.from, to: s.to,
      x0: s.cx * CELL, y0: s.cy * CELL, x1: (s.cx + s.cw) * CELL, y1: (s.cy + s.ch) * CELL});
    for (let cy = s.cy; cy < s.cy + s.ch; cy++) {
      for (let cx = s.cx; cx < s.cx + s.cw; cx++) {
        const i = cy * cols + cx;
        need(!stairAt[i], 'bad-stair', s.id + ': cruza outra escada');
        need(!solid[i], 'bad-stair', s.id + ': tem célula sólida');
        stairAt[i] = stair;
      }
    }
    return stair;
  });

  /* Cada célula guarda as caixas que tocam nela. */
  const bins = Array.from({length: count}, () => []);
  function addBox(box) {
    const c0 = Math.max(0, Math.floor(box.x0 / CELL));
    const r0 = Math.max(0, Math.floor(box.y0 / CELL));
    const c1 = Math.min(cols - 1, Math.floor(box.x1 / CELL));
    const r1 = Math.min(rows - 1, Math.floor(box.y1 / CELL));
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) bins[cy * cols + cx].push(box);
  }
  /* Caixa da própria célula quando o material dela pede habilidade. */
  const cellGate = new Array(count).fill(null);
  const box = (x0, y0, x1, y1, requires, id) => Object.freeze({x0, y0, x1, y1, requires: requires ?? null, id: id ?? null});

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const i = cy * cols + cx;
      const x = cx * CELL;
      const y = cy * CELL;
      if (solid[i]) addBox(box(x, y, x + CELL, y + CELL));
      else if (access[material[i]]) addBox(cellGate[i] = box(x, y, x + CELL, y + CELL, access[material[i]]));
      /* Parede sem espessura onde duas células vizinhas não se ligam: borda de penhasco e lateral de escada. */
      if (cx + 1 < cols && !solid[i] && !solid[i + 1] && edgeLevel(i, 'E') !== edgeLevel(i + 1, 'W')) addBox(box(x + CELL, y, x + CELL, y + CELL));
      if (cy + 1 < rows && !solid[i] && !solid[i + cols] && edgeLevel(i, 'S') !== edgeLevel(i + cols, 'N')) addBox(box(x, y + CELL, x + CELL, y + CELL));
    }
  }

  /* Altura com que a célula chega num lado. Dentro da mesma escada tudo se liga; a lateral dela não se liga a nada. */
  function edgeLevel(i, side) {
    const s = stairAt[i];
    if (!s) return level[i];
    const cx = i % cols;
    const cy = (i - cx) / cols;
    const n = {E: [cx + 1, cy], W: [cx - 1, cy], S: [cx, cy + 1], N: [cx, cy - 1]}[side];
    if (n[0] >= 0 && n[1] >= 0 && n[0] < cols && n[1] < rows && stairAt[n[1] * cols + n[0]] === s) return s;
    if (side === s.up) return s.to;
    if (side === OPPOSITE[s.up]) return s.from;
    /* NaN é diferente de tudo, até de outra lateral. */
    return NaN;
  }

  /* Escada que não encosta no nível certo nas duas pontas seria um beco: melhor recusar o mapa. */
  for (const s of stairs) {
    const ends = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]};
    for (const [side, want] of [[s.up, s.to], [OPPOSITE[s.up], s.from]]) {
      let open = false;
      for (let i = 0; i < count; i++) {
        if (stairAt[i] !== s) continue;
        const cx = i % cols + ends[side][0];
        const cy = Math.floor(i / cols) + ends[side][1];
        const j = cy * cols + cx;
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows || stairAt[j] === s || solid[j]) continue;
        if (edgeLevel(j, OPPOSITE[side]) === want) open = true;
      }
      need(open, 'bad-stair', s.id + ': a ponta ' + side + ' não chega ao nível ' + want);
    }
  }

  /* Habilidades que fecham algum chão. Portas ficam de fora: nenhuma permissão de retorno as abre. */
  const required = new Set(Object.values(access));
  const objects = (source.objects ?? []).map((o) => {
    checkId(o.id, 'objeto');
    claim(o.id);
    if (!o.solid) return o.id;
    const r = readRect(o.solid, size, o.id);
    const ability = readAbility(o);
    if (ability) required.add(ability);
    addBox(box(r.x0, r.y0, r.x1, r.y1, ability, o.id));
    return o.id;
  });

  const doors = (source.doors ?? []).map((d) => {
    checkId(d.id, 'porta');
    claim(d.id);
    need(isSide(d.enter), 'bad-door', d.id + ': enter precisa ser N, S, E ou W');
    checkId(d.to?.mapId, d.id + '.to.mapId');
    checkId(d.to?.doorId, d.id + '.to.doorId');
    need(isInt(d.arrival?.x) && isInt(d.arrival?.y), 'bad-door', d.id + ': arrival');
    return Object.freeze({id: d.id, ...readRect(d.trigger, size, d.id), enter: d.enter, requiresAbility: readAbility(d), requiresSteps: readSteps(d),
      to: Object.freeze({mapId: d.to.mapId, doorId: d.to.doorId}), arrival: Object.freeze({x: d.arrival.x, y: d.arrival.y})});
  });

  /* Pontos que o mapa declara como chão normal, para onde sempre é seguro voltar. */
  const safePoints = (source.safePoints ?? []).map((p) => {
    need(isInt(p?.x) && isInt(p?.y) && p.x >= 0 && p.y >= 0 && p.x < width && p.y < height, 'bad-safe-point', source.id);
    return Object.freeze({x: p.x, y: p.y});
  });

  function cellAt(x, y) {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(x / CELL)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor(y / CELL)));
    return cy * cols + cx;
  }

  /* Altura sob o pé. Na escada z sobe sem degrau e o nível inteiro troca na metade. */
  function ground(x, y) {
    const i = cellAt(x, y);
    const s = stairAt[i];
    if (!s) return {level: level[i], z: level[i] * levelHeight, stairId: null};
    const t = {N: (s.y1 - y) / (s.y1 - s.y0), S: (y - s.y0) / (s.y1 - s.y0), E: (x - s.x0) / (s.x1 - s.x0), W: (s.x1 - x) / (s.x1 - s.x0)}[s.up];
    return {level: t < 0.5 ? s.from : s.to, z: (s.from + t) * levelHeight, stairId: s.id};
  }

  /* Visita as caixas perto da região. Uma caixa grande pode aparecer mais de uma vez, o que não muda o resultado. */
  function near(x0, y0, x1, y1, visit) {
    const c0 = Math.max(0, Math.floor(x0 / CELL));
    const r0 = Math.max(0, Math.floor(y0 / CELL));
    const c1 = Math.min(cols - 1, Math.floor(x1 / CELL));
    const r1 = Math.min(rows - 1, Math.floor(y1 / CELL));
    for (let cy = r0; cy <= r1; cy++) {
      for (let cx = c0; cx <= c1; cx++) {
        for (const b of bins[cy * cols + cx]) if (visit(b) === false) return false;
      }
    }
    return true;
  }

  return Object.freeze({id: source.id, width, height, cols, rows, levelHeight, stairs: Object.freeze(stairs), objects: Object.freeze(objects),
    doors: Object.freeze(doors), safePoints: Object.freeze(safePoints), cellGate, required: Object.freeze([...required].sort()),
    ground, near, materialAt: (x, y) => material[cellAt(x, y)]});
}
