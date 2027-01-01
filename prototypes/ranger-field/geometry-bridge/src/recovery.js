/* Recuperação de quem aparece num lugar onde o círculo não cabe (save feito com a base antiga, por exemplo).
   Ninguém é transportado: o corpo sai andando, por um trecho reto e curto que a FIELD-D aceita, até um chão que se
   liga a pé a um ponto seguro de verdade. Sem esse caminho a resposta é recusa, e o host continua no perfil antigo. */

const CELL = 16;
/* Maior trecho apertado que se aceita andar. Passando disto não é "encostado na parede", é outro lugar. */
const EXIT_MAX = 48;
const NEAR = 1e-6;
const AROUND = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, -1], [-1, 1]];

const centre = (map, i) => ({x: (i % map.cols) * CELL + CELL / 2, y: Math.floor(i / map.cols) * CELL + CELL / 2});
const size = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/* Pontos seguros de verdade: os que o mapa declara e as chegadas de porta sem requisito. Nada é inventado a partir
   do tamanho do chão. */
function safePoints(map) {
  const free = map.doors.filter((d) => !d.requiresAbility && !d.requiresSteps.length);
  return [...map.safePoints.map((p) => ({x: p.x, y: p.y, kind: 'safe-point', id: null})), ...free.map((d) => ({...d.arrival, kind: 'arrival', id: d.id}))];
}

/* Anda de volta a partir dos pontos seguros, de célula em célula, só por onde o círculo passa.
   Devolve, para cada célula alcançada, a próxima em direção ao ponto seguro. */
function floodFrom(map, solver, space, points) {
  const next = new Map();
  const queue = [];
  points.forEach((p, n) => {
    const cx = Math.floor(p.x / CELL);
    const cy = Math.floor(p.y / CELL);
    for (const [dx, dy] of [[0, 0], ...AROUND]) {
      if (cx + dx < 0 || cy + dy < 0 || cx + dx >= map.cols || cy + dy >= map.rows) continue;
      const i = (cy + dy) * map.cols + cx + dx;
      const c = centre(map, i);
      if (next.has(i) || !solver.hullFree(space, c.x, c.y, p.x, p.y)) continue;
      next.set(i, {to: -1, point: n});
      queue.push(i);
    }
  });
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    const c = centre(map, i);
    const cx = i % map.cols;
    const cy = (i - cx) / map.cols;
    for (const [dx, dy] of AROUND) {
      if (cx + dx < 0 || cy + dy < 0 || cx + dx >= map.cols || cy + dy >= map.rows) continue;
      const j = (cy + dy) * map.cols + cx + dx;
      if (next.has(j)) continue;
      const p = centre(map, j);
      if (!solver.hullFree(space, p.x, p.y, c.x, c.y)) continue;
      next.set(j, {to: i, point: next.get(i).point});
      queue.push(j);
    }
  }
  return next;
}

/* read = {map, space, permit} já conferido. Devolve {status, reason, path, exit, safePoint}:
     fits     já cabe; nada a fazer
     recover  há caminho: path vai do trecho de saída até o ponto seguro; exit é o índice em que já cabe
     refused  não há; reason diz por quê */
export function planRecovery({geometry, worlds, solver, radius, map, space, permit, bodyWith}, at) {
  const no = (reason) => ({status: 'refused', reason});
  /* Quem está voltando sem habilidade já tem dono: o retorno seguro da FIELD-B. */
  if (permit) return no('returning');
  if (!solver.overlapsSolid(space, at.x, at.y)) return {status: 'fits', reason: null, path: [], exit: 0, safePoint: null};
  const {world, body: bare} = bodyWith();
  const body = {...bare, radius};
  /* Só cabe com mais habilidade: é chão fechado, não parede apertada. Aqui não se abre água nem atalho. */
  if (geometry.clearanceAt(world, {...body, mask: worlds.of(map).maskOf(new Set([...space.pass, ...map.required]))}, at, radius).fits) return no('gated-ground');
  if (geometry.clearanceAt(world, body, at, radius).status !== 'ok') return no('inside-wall');
  const points = safePoints(map);
  if (!points.length) return no('no-safe-point');
  const next = floodFrom(map, solver, space, points);
  if (!next.size) return no('no-safe-point');

  const exits = [...next.keys()].map((i) => ({i, far: size(at, centre(map, i))})).filter((e) => e.far <= EXIT_MAX)
    .sort((a, b) => a.far - b.far || a.i - b.i);
  const found = exits.find(({i}) => {
    const c = centre(map, i);
    return geometry.sweepCircle(world, body, at, {x: c.x - at.x, y: c.y - at.y}).status === 'free';
  });
  if (!found) return no('no-short-exit');
  const path = [];
  for (let i = found.i; i >= 0; i = next.get(i).to) path.push(centre(map, i));
  const point = points[next.get(found.i).point];
  path.push({x: point.x, y: point.y});
  return {status: 'recover', reason: null, path, exit: 0, safePoint: point};
}

/* Sessão curta: o host diz quantos pixels andar por passo e desenha onde o pé está. Ela não aceita direção de quem joga.
   `released` vira true quando o círculo já cabe: dali em diante o host pode abrir o campo nesse ponto ou seguir até o
   ponto seguro. Antes disso não há campo, então não há porta, interação nem progresso. */
export function createRecovery(plan, {describe, geometry, radius, solver, at, bodyWith}) {
  const going = plan.status === 'recover';
  const path = plan.path ?? [];
  let p = plan.status === 'refused' ? null : {x: at.x, y: at.y};
  let index = 0;
  let blocked = false;
  let released = plan.status === 'fits';

  const view = () => ({status: !going ? (p ? 'done' : 'refused') : index < path.length ? 'recovering' : 'done', reason: plan.reason, blocked, released,
    locks: {doors: released, interaction: released, progress: released}, safePoint: plan.safePoint ? {...plan.safePoint} : null,
    path: path.slice(index).map((q) => ({...q})), at: p ? describe(p) : null});

  /* `blockers` são os obstáculos móveis de agora; sem informar, valem os do plano. Alguém na frente faz esperar:
     o passo não anda, `blocked` fica true, e o próximo tenta de novo. */
  function step(distance, blockers) {
    if (!Number.isFinite(distance) || distance <= 0 || view().status !== 'recovering') return view();
    const now = bodyWith(blockers);
    blocked = now === null;
    /* No máximo uma célula por passo, para um quadro atrasado nunca parecer um salto. */
    let left = blocked ? 0 : Math.min(distance, CELL);
    while (left > NEAR && index < path.length) {
      const q = path[index];
      const far = size(p, q);
      if (far < NEAR) {
        index++;
        continue;
      }
      const k = Math.min(1, left / far);
      const r = geometry.sweepCircle(now.world, {...now.body, radius}, p, {x: (q.x - p.x) * k, y: (q.y - p.y) * k});
      if (r.status !== 'free') {
        blocked = true;
        break;
      }
      left -= far * k;
      p = k === 1 ? {x: q.x, y: q.y} : {x: r.x, y: r.y};
      if (k === 1) index++;
      released ||= !solver.overlapsSolid(now.space, p.x, p.y);
    }
    return view();
  }

  return Object.freeze({step, view});
}
