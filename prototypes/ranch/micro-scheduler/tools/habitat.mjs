/* Monta um habitat com o chão e a colisão de verdade do rancho, só para medir e testar.
   As funções saem do tools/tt.js do próprio repositório na hora de rodar: nada é copiado para cá nem alterado lá. */
import {readFileSync} from 'node:fs';

const root = new URL('../../../../', import.meta.url);
const tt = readFileSync(new URL('tools/tt.js', root), 'utf8');
const reserva = JSON.parse(readFileSync(new URL('tools/reserva.json', root), 'utf8'));

function cut(from, to) {
  const a = tt.indexOf(from);
  const b = tt.indexOf(to, a);
  if (a < 0 || b < 0 || tt.indexOf(from, a + 1) >= 0) throw new Error('tt.js mudou: não achei ' + from);
  return tt.slice(a, b);
}

const code = [
  cut('  var JE={ag:', '  function amigo(A,B)'),
  cut('  function chao(cx,cy)', '  /* presos (Bruno, 31/12'),
  cut('  var gradeProxima=null,raioMax=0', '  function procura(W,dt)'),
  cut('  function tapaTrilha(x,y,r)', '  /* no máximo 3 buscas por vez'),
  cut('  function naBoca(E)', '  function perto(W,px,py,ant)'),
  cut('  function reto(W,x0,y0,x1,y1)', '  /* rota até ficar ao lado de um Pokémon')
].join('\n');

const bits = (text) => (text ? new Uint8Array(Buffer.from(text, 'base64')) : null);

/* Campo sem parede nenhuma, maior que qualquer habitat: só para ver o custo quando há espaço para todos. */
const OPEN = {w: 4096, h: 2304, saidas: {}, rasa: 1, andar: Array.from({length: 144}, () => '.'.repeat(256)),
  m: {g: 4, mw: 1024, mh: 576, b: Buffer.alloc(1024 * 576 / 8).toString('base64')}};

/* Para contar consultas sem mexer na medida de tempo: o mesmo código, com dois contadores. */
function counted(text) {
  const out = text.replace('l.push(b[k]);', '{CONTA.vistos++;l.push(b[k]);}').replace('function bloqueador(W,px,py,ant){', '$&CONTA.consultas++;');
  if (out.length < text.length + 30) throw new Error('tt.js mudou: não achei onde contar');
  return out;
}

/* ws é a lista viva de andantes, como no rancho. */
export function habitat(name, ws, count = null) {
  const C = name === 'aberto' ? OPEN : reserva.cenas[name];
  const D = {w: C.w, h: C.h};
  const a = bits(C.m.a);
  const run = new Function('C', 'D', 'MK', 'MB', 'MA', 'MF', 'ML', 'ws', 'T', 'DESC', 'CONTA',
    (count ? counted(code) : code) + '\nreturn {je,pode,reto,indexaProximos,proximos,bloqueador};');
  const api = run(C, D, C.m, bits(C.m.b), a, C.m.f ? bits(C.m.f) : C.rasa ? null : a, bits(C.m.l), ws, 16, false, count);
  const floor = [];
  C.andar.forEach((row, y) => [...row].forEach((c, x) => { if (c === '.') floor.push([x * 16 + 8, y * 16 + 13]); }));
  return {...api, width: C.w, height: C.h, floor};
}

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const MOODS = ['ag', 'fi', 'tr'];

/* n andantes, cada um com um circuito fechado de pontos ligados por trechos retos livres.
   Os raios seguem os dos 88 moradores de hoje: 5 a 25, quase todos perto de 9. */
export function population(name, n, seed = 1, count = null) {
  const ws = [];
  const H = habitat(name, ws, count);
  const rnd = random(seed);
  for (let i = 0; i < n; i++) {
    const big = rnd();
    const r = big < 0.9 ? 5.3 + rnd() * 7 : 12 + rnd() * 13;
    const W = {id: 'm' + i, m: {pe: MOODS[i % 3]}, x: 0, y: 0, r, h: r * 2.6, st: 'anda', voa: false, nada: false, alt: 0};
    let p = null;
    while (!p) {
      const q = H.floor[Math.floor(rnd() * H.floor.length)];
      if (H.pode(W, q[0], q[1])) p = q;
    }
    const path = [p];
    for (let k = 0; k < 400 && path.length < 5; k++) {
      const [x, y] = path.at(-1);
      const u = x + (rnd() - 0.5) * 256;
      const v = y + (rnd() - 0.5) * 256;
      if (Math.hypot(u - x, v - y) > 24 && H.reto(W, x, y, u, v)) path.push([u, v]);
    }
    /* Vai e volta pelo mesmo caminho. */
    W.path = path.concat(path.slice(1, -1).reverse());
    if (W.path.length === 1) W.path.push([p[0] + 0.01, p[1]]);
    Object.assign(W, {x: p[0], y: p[1], leg: 1, dir: 1, wait: 0, tries: 0, walked: 0, rnd: random(seed * 7919 + i), v: 24 * H.je({m: W.m}).v, rest: H.je({m: W.m}).p, reach: 1.15 * H.je({m: W.m}).d});
    ws.push(W);
  }
  return {H, ws};
}

const nextLeg = (W) => {
  W.leg = (W.leg + W.dir + W.path.length) % W.path.length;
  W.tries = 0;
};

/* Um passo igual nos dois lados, com os tempos do rancho: anda reto, confere o chão, descansa em cada ponto,
   espera quem está na frente e desiste depois de quatro esperas.
   blocked(nx, ny) é a única parte que muda entre a referência e a fila. Devolve true se o destino mudou. */
export function stepWalker(H, W, dt, blocked) {
  if (W.wait > 0) {
    W.wait -= dt;
    return false;
  }
  const [tx, ty] = W.path[W.leg];
  const dx = tx - W.x;
  const dy = ty - W.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.01) {
    nextLeg(W);
    W.wait = W.rest * (1.5 + W.rnd() * 4);
    return true;
  }
  const a = Math.min(d, W.v * dt);
  const nx = W.x + dx / d * a;
  const ny = W.y + dy / d * a;
  if (!H.reto(W, W.x, W.y, nx, ny)) {
    W.dir = -W.dir;
    nextLeg(W);
    return true;
  }
  if (blocked(nx, ny)) {
    W.wait = 0.35 + W.rnd() * 0.4;
    if (++W.tries > 4) {
      W.dir = -W.dir;
      nextLeg(W);
      return true;
    }
    return false;
  }
  W.x = nx;
  W.y = ny;
  W.walked += a;
  return false;
}

/* O laço de hoje (tt.js, 5294 a 5313): a cada 30, 47 ou 64 ms refaz a grade inteira e anda todo mundo no mesmo quadro. */
export function reference({H, ws}) {
  const n = ws.length;
  const delay = n > 200 ? 0.064 : n > 96 ? 0.047 : 0.03;
  let acc = 0;
  return {H, ws, frame(dt) {
    acc = Math.min(0.1, acc + dt);
    if (acc < delay) return 0;
    const step = acc;
    acc = 0;
    H.indexaProximos();
    for (let i = 0; i < ws.length; i++) {
      const W = ws[i];
      stepWalker(H, W, step, (nx, ny) => H.bloqueador(W, nx, ny, 1));
    }
    return ws.length;
  }};
}

/* O mesmo mundo, com a fila decidindo quem anda em cada quadro. */
export function scheduled({H, ws}, {createMicroScheduler, options, view, budget, syncAll = false}) {
  const sched = createMicroScheduler(options);
  const here = {scope: 'conta-teste', sceneSerial: 1};
  sched.enter({...here, width: H.width, height: H.height});
  const byId = new Map(ws.map((W) => [W.id, W]));
  const snap = (W) => ({...here, actorId: W.id, intentVersion: W.intent, bodyVersion: 0, movementMode: 'walk',
    position: {x: W.x, y: W.y}, radius: W.r, target: {x: W.path[W.leg][0], y: W.path[W.leg][1]}, speed: W.v, space: W.reach});
  for (const W of ws) {
    W.intent = 0;
    sched.upsert(snap(W));
  }
  let clock = 0;
  const out = {H, ws, sched, tail: null, served: null, frame(dt) {
    if (syncAll) sched.sync({...here, actors: ws.map(snap)});
    clock += dt * 1000;
    sched.beginFrame({...here, dt, clock, view, companionId: 'm0', budget});
    for (let g = sched.next(); g; g = sched.next()) {
      const W = byId.get(g.actorId);
      const changed = stepWalker(H, W, g.dt, (nx, ny) => sched.ahead(g, {x: nx, y: ny}).status === 'blocked');
      sched.commit(g, {x: W.x, y: W.y, status: W.wait > 0 && !changed ? 'blocked' : 'moving'});
      if (changed) {
        W.intent++;
        sched.upsert(snap(W));
      }
      if (W.wait > 0) {
        sched.hold({...here, actorId: W.id}, W.wait);
        W.wait = 0;
      }
      if (out.served) out.served(g);
    }
    out.tail = sched.endFrame();
    return out.tail.served;
  }};
  return out;
}
