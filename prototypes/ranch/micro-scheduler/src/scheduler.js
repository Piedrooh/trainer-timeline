/* Fila do movimento local. O anfitrião conta quem existe e quanto tempo passou; daqui sai, um por vez, quem anda agora.

   Cada ator guarda o tick em que foi atendido pela última vez. O tempo que ele recebe é a diferença até agora,
   sem conta por quadro para quem está esperando. Quem vence entra numa fila por prazo: o prazo não muda enquanto
   ele espera, e quem acabou de ser atendido volta com um prazo maior. Por isso ninguém fica para trás para sempre. */
import {COMPANION, VISIBLE, NEAR, FAR, REST, BANDS, WHEEL, SchedulerError, readOptions} from './options.js';
import {Grid} from './grid.js';
import {Heap} from './heap.js';
import {hashText, roll} from './hash.js';

const MAX_SIDE = 65536;
const MAX_RADIUS = 1024;
const MAX_WAIT = 3600;
const EPS = 1e-6;
const MOVE = 0;
const IDLE = 1;
const EXTERNAL = 2;
const TOKEN = ['intentVersion', 'bodyVersion', 'movementMode'];
const DONE = new Set(['moving', 'blocked', 'arrived']);

const isPoint = (p) => p !== null && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.y);
const isBetween = (v, min, max) => typeof v === 'number' && v > min && v <= max;
const isVersion = (v) => Number.isInteger(v) && v >= 0;
const isScope = (v) => (typeof v === 'string' && v.length > 0) || Number.isFinite(v);

export function createMicroScheduler(options) {
  const o = readOptions(options);
  const periods = [o.periods.companion, 0, o.periods.near, o.periods.far, o.periods.rest];
  const slack = [-Infinity, o.slack.visible, o.slack.near, o.slack.far, o.slack.rest];

  const slowestVisible = Math.max(...o.visiblePeriods.map((s) => s.period));

  let place = null;            // {scope, sceneSerial, width, height}
  let highest = -1;            // maior sceneSerial já aberto; não volta atrás nem ao fechar
  let grid = null;
  let actors = new Map();
  let born = 0;                // conta quem entra; quem sai e volta recebe número novo
  let externals = new Set();
  let wheel = [];
  let heap = new Heap();
  let now = 0;
  let carry = 0;
  let lastClock = null;
  let companionId = null;
  let view = null;             // faixa de células à vista, e a de perto; null = tudo à vista
  let visibleCount = 0;
  let open = null;             // {rec, grant, dt}
  let frame = null;
  let total = newTotal();
  const found = [];
  const leg = {ux: 0, uy: 0, len: 0};

  function newTotal() {
    return {frames: 0, served: 0, late: 0, maxWait: 0, droppedTicks: 0, abandoned: 0, stale: 0};
  }

  /* ---------- lugar ---------- */

  /* O número da abertura só cresce, qualquer que seja a conta. É o que deixa recusar uma abertura atrasada da conta
     anterior, e garante que nenhuma mensagem velha volte a casar com o lugar de agora. */
  function enter(input) {
    const ok = input !== null && typeof input === 'object' && isScope(input.scope) && isVersion(input.sceneSerial) &&
      input.width > 0 && input.width <= MAX_SIDE && input.height > 0 && input.height <= MAX_SIDE;
    if (!ok) throw new SchedulerError('bad-scene');
    if (input.sceneSerial <= highest) return {status: 'stale'};
    highest = input.sceneSerial;
    reset();
    place = {scope: input.scope, sceneSerial: input.sceneSerial, width: input.width, height: input.height};
    grid = new Grid(input.width, input.height, o.cell);
    return {status: 'ok'};
  }

  function leave(ref) {
    if (!isHere(ref)) return {status: 'stale'};
    reset();
    return {status: 'ok'};
  }

  function reset() {
    place = null;
    grid = null;
    actors = new Map();
    born = 0;
    externals = new Set();
    wheel = Array.from({length: WHEEL}, () => []);
    heap = new Heap();
    now = 0;
    carry = 0;
    lastClock = null;
    companionId = null;
    view = null;
    visibleCount = 0;
    open = null;
    frame = null;
    total = newTotal();
  }

  const isHere = (v) => place !== null && v !== null && typeof v === 'object' &&
    v.scope === place.scope && v.sceneSerial === place.sceneSerial;

  /* ---------- faixas e prazos ---------- */

  function bandOf(r) {
    if (r.kind === EXTERNAL) return -1;
    if (r.id === companionId) return COMPANION;
    if (r.kind === IDLE) return REST;
    if (!view) return VISIBLE;
    const i = grid.col(r.x);
    const j = grid.row(r.y);
    if (i >= view.x0 && i <= view.x1 && j >= view.y0 && j <= view.y1) return VISIBLE;
    const n = o.nearCells;
    return i >= view.x0 - n && i <= view.x1 + n && j >= view.y0 - n && j <= view.y1 + n ? NEAR : FAR;
  }

  function setBand(r, band) {
    if (r.band === VISIBLE) visibleCount--;
    if (band === VISIBLE) visibleCount++;
    r.band = band;
  }

  function periodOf(band) {
    if (band !== VISIBLE) return periods[band];
    for (const s of o.visiblePeriods) if (visibleCount <= s.upTo) return s.period;
    return periods[FAR];
  }

  /* O balde do ator sai do nome dele: cada um tem a sua vez dentro do intervalo, e a carga se espalha entre os quadros.
     Depois de um atraso ele volta para o mesmo balde, com pelo menos meio intervalo de distância.
     Quem acaba de entrar na faixa (gap falso) usa o intervalo mais longo dos visíveis, para a vez dele não depender
     de quantos já tinham sido contados, ou seja, da ordem da lista. */
  function nextDue(r, gap) {
    const p = gap || r.band !== VISIBLE ? periodOf(r.band) : slowestVisible;
    const at = now + (gap ? Math.max(1, Math.ceil(p / 2)) : 1);
    return at + ((p - ((at + r.hash) % p)) % p);
  }

  function intoWheel(r, due) {
    const slot = wheel[due % WHEEL];
    r.due = due;
    r.wi = slot.length;
    slot.push(r);
  }

  function outOfWheel(r) {
    const slot = wheel[r.due % WHEEL];
    const last = slot.pop();
    if (last !== r) {
      slot[r.wi] = last;
      last.wi = r.wi;
    }
    r.wi = -1;
  }

  function unqueue(r) {
    if (r.wi >= 0) outOfWheel(r);
    else if (r.hi >= 0) heap.remove(r);
  }

  function enqueue(r, gap) {
    if (r.kind === EXTERNAL) return;
    intoWheel(r, r.until > now ? Math.min(r.until + 1, now + WHEEL - 1) : nextDue(r, gap));
  }

  /* Adianta a vez de quem está na roda, se a faixa ou a intenção nova pedir. */
  function hurry(r) {
    if (r.wi < 0 || r.until > now) return;
    const due = nextDue(r, false);
    if (due < r.due) {
      outOfWheel(r);
      intoWheel(r, due);
    }
  }

  /* Confere a faixa de quem está esperando. Subir de faixa adianta a vez; descer só vale no próximo atendimento. */
  function reband(r) {
    const band = bandOf(r);
    if (band === r.band) return;
    const better = band < r.band;
    setBand(r, band);
    if (r.hi >= 0) {
      if (better) r.deadline = r.due + slack[band];
      heap.fix(r.hi, r);
    } else if (better) {
      hurry(r);
    }
  }

  /* A concessão aberta deste ator deixou de valer. Ninguém escreveu nada; ele volta para a fila. */
  function revoke(r) {
    if (!open || open.rec !== r) return;
    open = null;
    enqueue(r, true);
  }

  /* ---------- atores ---------- */

  function kindOf(mode, target) {
    if (o.restModes.has(mode)) return IDLE;
    if (!o.walkModes.has(mode)) return EXTERNAL;
    return target === null ? IDLE : MOVE;
  }

  /* Lê tudo uma vez só e confere. Devolve uma cópia própria, ou 'stale' / 'invalid'. Depois daqui o objeto de quem
     chamou não é mais lido. */
  function read(s) {
    try {
      if (s === null || typeof s !== 'object') return 'invalid';
      if (!isHere(s)) return 'stale';
      const {actorId: id, position: p, target: t = null, radius, speed = o.speed, space = o.space,
        intentVersion = 0, bodyVersion = 0, movementMode = 'walk', actorSerial} = s;
      const a = {id, x: p.x, y: p.y, target: t === null ? null : Object.freeze({x: t.x, y: t.y}), radius, speed, space, intentVersion, bodyVersion, movementMode};
      const ok = typeof id === 'string' && id.length > 0 && isPoint(a) && (a.target === null || isPoint(a.target)) &&
        isBetween(radius, 0, MAX_RADIUS) && isBetween(speed, 0, Infinity) && Number.isFinite(speed) &&
        Number.isFinite(space) && space >= 1 && space <= 8 &&
        isVersion(intentVersion) && isVersion(bodyVersion) && typeof movementMode === 'string';
      if (!ok) return 'invalid';
      const r = actors.get(id);
      if (actorSerial !== undefined && actorSerial !== r?.actorSerial) return 'stale';
      return r && (intentVersion < r.intentVersion || bodyVersion < r.bodyVersion) ? 'stale' : a;
    } catch {
      return 'invalid';
    }
  }

  /* Inclui ou atualiza um ator. Não existe quantidade máxima. */
  function upsert(s) {
    const a = read(s);
    return typeof a === 'string' ? a : apply(a);
  }

  function apply(a) {
    const r = actors.get(a.id);
    if (!r) return create(a);
    const {target} = a;
    const moved = a.x !== r.x || a.y !== r.y;
    const newBody = a.bodyVersion !== r.bodyVersion || a.radius !== r.r;
    const newIntent = a.intentVersion !== r.intentVersion;
    const newMode = a.movementMode !== r.movementMode;
    const newPace = a.speed !== r.speed || a.space !== r.space;
    const newTarget = (target === null) !== (r.target === null) ||
      (target !== null && (target.x !== r.target.x || target.y !== r.target.y));
    if (!moved && !newBody && !newIntent && !newMode && !newTarget && !newPace) return 'same';

    r.speed = a.speed;
    r.space = a.space;
    r.intentVersion = a.intentVersion;
    r.bodyVersion = a.bodyVersion;
    r.movementMode = a.movementMode;
    if (newTarget) r.target = target;
    if (newBody) {
      grid.remove(r);
      r.x = a.x;
      r.y = a.y;
      r.r = a.radius;
      grid.add(r);
    } else if (moved) {
      grid.move(r, a.x, a.y);
    }
    if (newIntent || newTarget || newMode || newBody) {
      r.status = 'moving';
      /* A espera que ele pediu era do plano antigo. */
      if (r.until > now) {
        r.until = 0;
        r.lastTick = now;
        hurry(r);
      }
    }
    revoke(r);
    setKind(r, newPace && !newTarget && !newIntent && !newMode && !newBody && !moved ? r.kind : kindOf(r.movementMode, r.target), newMode || newBody);
    return 'updated';
  }

  function create(a) {
    const r = {
      id: a.id, actorSerial: ++born, hash: hashText(o.seed, a.id), x: a.x, y: a.y, r: a.radius, speed: a.speed, space: a.space,
      intentVersion: a.intentVersion, bodyVersion: a.bodyVersion, movementMode: a.movementMode,
      target: a.target, kind: kindOf(a.movementMode, a.target), band: -1, status: 'moving',
      lastTick: now, until: 0, due: 0, deadline: 0, wi: -1, hi: -1, turns: 0,
      gx0: 0, gx1: 0, gy0: 0, gy1: 0, seen: 0
    };
    actors.set(r.id, r);
    grid.add(r);
    setBand(r, bandOf(r));
    if (r.kind === EXTERNAL) externals.add(r);
    else enqueue(r, false);
    return 'added';
  }

  /* Quem estava parado ou nas mãos do anfitrião começa a contar agora: a espera antiga não vira passo. */
  function setKind(r, kind, fresh) {
    if (kind !== r.kind) {
      fresh = true;
      if (kind === EXTERNAL) {
        unqueue(r);
        externals.add(r);
      } else if (r.kind === EXTERNAL) {
        externals.delete(r);
      }
      const was = r.kind;
      r.kind = kind;
      if (was === EXTERNAL) {
        setBand(r, bandOf(r));
        r.lastTick = now;
        enqueue(r, false);
        return;
      }
    }
    if (fresh) r.lastTick = now;
    reband(r);
  }

  /* De quem a chamada fala. Dois jeitos:
     - só {scope, sceneSerial, actorId}: ordem direta do anfitrião, que fala do ator como ele está agora;
     - com qualquer outro campo de uma concessão: mensagem, que pode chegar atrasada. Precisa trazer o actorSerial, que
       separa quem saiu de quem voltou com o mesmo nome, e tudo o que vier precisa ser igual ao de agora. */
  function find(ref) {
    if (!isHere(ref)) return undefined;
    const r = actors.get(ref.actorId);
    if (!r) return undefined;
    const t = ref.target;
    let message = t !== undefined;
    for (const k of TOKEN) {
      if (ref[k] === undefined) continue;
      if (ref[k] !== r[k]) return undefined;
      message = true;
    }
    if (ref.actorSerial === undefined ? message : ref.actorSerial !== r.actorSerial) return undefined;
    if (t === undefined || t === r.target) return r;
    return t !== null && r.target !== null && t.x === r.target.x && t.y === r.target.y ? r : undefined;
  }

  function remove(ref) {
    const r = find(ref);
    return r ? drop(r) : 'stale';
  }

  function drop(r) {
    if (open && open.rec === r) open = null;
    unqueue(r);
    externals.delete(r);
    grid.remove(r);
    setBand(r, -1);
    actors.delete(r.id);
    return 'removed';
  }

  /* Alguém de fora pôs o ator em outro ponto (treinador, lancha, pulo, arraste). Não mexe no tempo dele. */
  function touch(ref, x, y) {
    const r = find(ref);
    if (!r) return 'stale';
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 'invalid';
    if (x === r.x && y === r.y) return 'same';
    grid.move(r, x, y);
    revoke(r);
    reband(r);
    return 'updated';
  }

  /* Deixa o ator quieto por um tempo (segundos): espera na trombada, descanso no ponto, cochilo. Ele sai da fila e não
     gasta nada até lá, e a espera não vira passo depois. Destino, intenção, corpo ou modo novo cancelam a espera.
     Pedido durante a vez dele, não cancela a vez: a entrega continua valendo, e a espera conta desde o pedido. */
  function hold(ref, seconds) {
    const r = find(ref);
    if (!r) return 'stale';
    if (!(seconds >= 0 && seconds <= MAX_WAIT)) return 'invalid';
    if (r.kind === EXTERNAL) return 'same';
    unqueue(r);
    r.until = now + Math.ceil(seconds / o.tick - EPS);
    if (!open || open.rec !== r) enqueue(r, true);
    return 'updated';
  }

  /* Lista inteira do habitat de uma vez: inclui, atualiza e tira quem não veio. Como ela também tira, vale tudo ou
     nada: um item de outra conta, velho, repetido ou estragado recusa a lista inteira antes de qualquer mudança. */
  function sync(input) {
    const count = {status: 'ok', added: 0, updated: 0, same: 0, removed: 0};
    if (input === null || typeof input !== 'object' || !Array.isArray(input.actors)) return {...count, status: 'invalid'};
    if (!isHere(input)) return {...count, status: 'stale'};
    const ready = [];
    const names = new Set();
    for (let i = 0; i < input.actors.length; i++) {
      const a = read(input.actors[i]);
      if (typeof a === 'string') return {...count, status: a};
      ready.push(a);
      names.add(a.id);
    }
    if (names.size !== ready.length) return {...count, status: 'invalid'};
    for (const r of actors.values()) {
      if (!names.has(r.id)) {
        drop(r);
        count.removed++;
      }
    }
    for (const a of ready) count[apply(a)]++;
    return count;
  }

  /* ---------- quadro ---------- */

  function setCompanion(id) {
    if (id === companionId) return;
    const before = companionId === null ? undefined : actors.get(companionId);
    companionId = id;
    if (before) reband(before);
    const after = id === null ? undefined : actors.get(id);
    if (after) reband(after);
  }

  function setView(v) {
    const ok = v !== null && v !== undefined && isPoint(v) && v.w >= 0 && v.h >= 0;
    const p = o.viewPad;
    const next = ok ? {
      x0: grid.col(v.x - p.x), x1: grid.col(v.x + v.w + p.x),
      y0: grid.row(v.y - p.top), y1: grid.row(v.y + v.h + p.bottom)
    } : null;
    if (next === view) return;
    if (next && view && next.x0 === view.x0 && next.x1 === view.x1 && next.y0 === view.y0 && next.y1 === view.y1) return;
    const all = !next || !view;
    view = next;
    if (all) {
      for (const r of actors.values()) reband(r);
      return;
    }
    /* Só quem está nas células à vista ou perto pode ter subido de faixa. */
    const n = o.nearCells;
    for (let j = Math.max(0, next.y0 - n); j <= Math.min(grid.rows - 1, next.y1 + n); j++) {
      for (let i = Math.max(0, next.x0 - n); i <= Math.min(grid.cols - 1, next.x1 + n); i++) {
        const list = grid.cells[j * grid.cols + i];
        if (list) for (let k = 0; k < list.length; k++) if (list[k].kind !== EXTERNAL) reband(list[k]);
      }
    }
  }

  /* Confere tudo antes de mexer em qualquer coisa: um quadro recusado deixa o quadro e a vez atuais como estavam. */
  function beginFrame(input) {
    if (!isHere(input)) {
      total.stale++;
      return {status: 'stale', ticks: 0, due: 0};
    }
    let dt = input.dt;
    const clock = input.clock;
    if (!Number.isFinite(dt) || dt < 0 || (clock !== undefined && !Number.isFinite(clock))) return {status: 'invalid', ticks: 0, due: 0};

    if (open) close('abandoned');
    frame = null;
    if (clock !== undefined) {
      /* Só vale tempo o relógio que passa do maior já visto. Quadro repetido, ou que voltou e avançou de novo, não vale. */
      if (lastClock !== null && clock <= lastClock) dt = 0;
      else lastClock = clock;
    }
    setCompanion(typeof input.companionId === 'string' ? input.companionId : null);
    setView(input.view);
    if (input.paused) return {status: 'paused', ticks: 0, due: heap.size};

    carry += Math.min(dt, o.maxFrame);
    const ticks = Math.floor(carry / o.tick + EPS);
    carry = Math.max(0, carry - ticks * o.tick);
    for (let i = 0; i < ticks; i++) {
      const slot = wheel[++now % WHEEL];
      for (let k = 0; k < slot.length; k++) {
        const r = slot[k];
        r.wi = -1;
        if (r.until >= now) {
          intoWheel(r, Math.min(r.until + 1, now + WHEEL - 1));
          continue;
        }
        /* O tempo de espera foi gasto esperando: não vira passo. */
        if (r.until > r.lastTick) r.lastTick = r.until;
        r.deadline = r.due + slack[r.band];
        heap.push(r);
      }
      slot.length = 0;
    }
    if (ticks > 0 && o.positionOf) for (const r of externals) refresh(r);
    const b = input.budget ?? {};
    frame = {
      ops: Number.isFinite(b.ops) ? b.ops : Infinity,
      until: Number.isFinite(b.ms) && o.now ? o.now() + b.ms : Infinity,
      spent: 0, served: 0, scanned: grid.scanned, found: grid.found, dropped: 0
    };
    total.frames++;
    return {status: 'ok', ticks, due: heap.size};
  }

  function refresh(r) {
    const p = o.positionOf(r.id);
    if (isPoint(p) && (p.x !== r.x || p.y !== r.y)) {
      grid.move(r, p.x, p.y);
      if (r.kind !== EXTERNAL) reband(r);
    }
  }

  /* O próximo da fila, ou null quando acabou a fila ou o orçamento. */
  function next() {
    if (open) close('abandoned');
    while (frame) {
      const r = heap.peek();
      if (!r) return null;
      const over = frame.spent >= frame.ops || (frame.until !== Infinity && o.now() >= frame.until);
      if (over && r.band !== COMPANION && frame.served >= o.minPerFrame) return null;
      heap.remove(r);
      const owed = now - r.lastTick;
      if (owed <= 0) {
        enqueue(r, false);
        continue;
      }
      if (o.positionOf) refresh(r);
      setBand(r, bandOf(r));
      return grantTo(r, owed);
    }
    return null;
  }

  function grantTo(r, owed) {
    const cap = r.band === COMPANION || r.band === VISIBLE ? o.catchUp.shown : o.catchUp.hidden;
    const ticks = Math.min(owed, cap);
    const waited = now - r.due;
    r.lastTick = now;
    frame.served++;
    frame.dropped += owed - ticks;
    total.served++;
    total.droppedTicks += owed - ticks;
    if (waited > 0) total.late++;
    if (waited > total.maxWait) total.maxWait = waited;

    const dt = ticks * o.tick;
    const steps = Math.ceil(ticks / o.maxStepTicks);
    frame.spent += 1 + steps;
    /* Congelada até o fundo: o módulo de passo lê, mas não muda quem é, por quanto tempo nem de onde parte. */
    const grant = Object.freeze({
      scope: place.scope, sceneSerial: place.sceneSerial, actorId: r.id, actorSerial: r.actorSerial,
      intentVersion: r.intentVersion, bodyVersion: r.bodyVersion, movementMode: r.movementMode,
      position: Object.freeze({x: r.x, y: r.y}), target: r.target,
      dt, ticks, steps, stepDt: dt / steps, band: BANDS[r.band], waited, roll: roll(r.hash, r.turns++)
    });
    open = {rec: r, grant, dt};
    return grant;
  }

  /* ---------- quem está por perto ----------
     As duas perguntas só valem para a concessão aberta e usam a posição de agora, não a do começo do quadro.
     Quem está parado esperando não precisa perguntar, e então não paga por isso. */

  /* O trecho: até `to` inteiro, ou rumo ao alvo só até onde dá para andar nesta vez. */
  function aim(to) {
    const r = open.rec;
    const p = to ?? r.target;
    leg.ux = leg.uy = leg.len = 0;
    if (!isPoint(p)) return;
    const dx = p.x - r.x;
    const dy = p.y - r.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return;
    leg.ux = dx / d;
    leg.uy = dy / d;
    leg.len = to ? d : Math.min(d, r.speed * open.dt);
  }

  function search(r) {
    found.length = 0;
    grid.corridor(r.x, r.y, r.x + leg.ux * leg.len, r.y + leg.uy * leg.len, r.r, r.space, o.slop, r, found);
    frame.spent += found.length;
  }

  /* Quantos px do trecho até encostar na distância pessoal de q, ou -1 se não vai encostar.
     Já colado conta 0 se for chegar mais perto; indo embora não conta. */
  function contact(r, q) {
    const ex = q.x - r.x;
    const ey = q.y - r.y;
    const along = ex * leg.ux + ey * leg.uy;
    if (along <= 0 || leg.len === 0) return -1;
    const lim = (r.r + q.r) * r.space;
    const gap = ex * ex + ey * ey - lim * lim;
    if (gap < 0) return 0;
    const cut = along * along - gap;
    if (cut <= 0) return -1;
    const t = along - Math.sqrt(cut);
    return t < leg.len ? t : -1;
  }

  /* Dá para seguir? Devolve o primeiro corpo no caminho e a quantos px dele se encosta. Não conhece paredes. */
  function ahead(grant, to) {
    if (!open || open.grant !== grant) return {status: 'stale', blockedBy: null, hit: null};
    const r = open.rec;
    aim(to);
    search(r);
    let first = null;
    let hit = Infinity;
    for (let i = 0; i < found.length; i++) {
      const q = found[i];
      const t = contact(r, q);
      if (t < 0 || t > hit) continue;
      /* Empate: o mais perto; depois, o nome. Igual à ordem da lista completa. */
      if (t === hit) {
        const d = Math.hypot(q.x - r.x, q.y - r.y) - Math.hypot(first.x - r.x, first.y - r.y);
        if (d > 0 || (d === 0 && q.id > first.id)) continue;
      }
      first = q;
      hit = t;
    }
    return first === null ? {status: 'moving', blockedBy: null, hit: null} : {status: 'blocked', blockedBy: first.id, hit};
  }

  /* A lista completa do trecho, do primeiro contato ao mais longe. id, x, y, r e moving são os nomes que a MICRO-B
     espera em `blockers`. */
  function around(grant, to) {
    if (!open || open.grant !== grant) return [];
    const r = open.rec;
    aim(to);
    search(r);
    const list = found.map((q) => {
      const t = contact(r, q);
      return {id: q.id, x: q.x, y: q.y, r: q.r, moving: q.kind === MOVE && q.status === 'moving',
        hit: t < 0 ? null : t, distance: Math.hypot(q.x - r.x, q.y - r.y)};
    });
    return list.sort(byContact);
  }

  function byContact(a, b) {
    if (a.hit !== b.hit) return a.hit === null ? 1 : b.hit === null ? -1 : a.hit - b.hit;
    return a.distance - b.distance || (a.id < b.id ? -1 : 1);
  }

  function close(how) {
    const r = open.rec;
    open = null;
    if (how === 'abandoned') total.abandoned++;
    enqueue(r, true);
  }

  /* O que o módulo de passo fez com a concessão. Resposta 'stale' ou 'invalid': descarte a posição calculada.
     Em 'moving', 'blocked' ou 'arrived', o índice já está com a posição nova e o anfitrião pode aplicá-la. */
  function commit(grant, result) {
    if (!open || open.grant !== grant) {
      total.stale++;
      return 'stale';
    }
    const r = open.rec;
    const status = result?.status ?? 'moving';
    if (!isPoint(result) || !DONE.has(status)) {
      close('invalid');
      return 'invalid';
    }
    open = null;
    if (result.x !== r.x || result.y !== r.y) grid.move(r, result.x, result.y);
    r.status = status;
    /* Chegou: passa a esperar como quem está parado, até vir destino novo. */
    if (status === 'arrived' && r.kind === MOVE) r.kind = IDLE;
    setBand(r, bandOf(r));
    enqueue(r, true);
    return status;
  }

  function endFrame() {
    if (open) close('abandoned');
    if (!frame) return {status: 'idle', served: 0, pending: heap.size, candidates: 0, scanned: 0, droppedTicks: 0};
    const f = frame;
    frame = null;
    return {status: 'ok', served: f.served, pending: heap.size, candidates: grid.found - f.found,
      scanned: grid.scanned - f.scanned, droppedTicks: f.dropped};
  }

  /* ---------- leitura ---------- */

  function statusOf(actorId) {
    const r = actors.get(actorId);
    if (!r) return {status: 'stale'};
    return {status: r.status, actorSerial: r.actorSerial, band: r.kind === EXTERNAL ? 'external' : BANDS[r.band],
      x: r.x, y: r.y, owedTicks: r.kind === EXTERNAL || r.until > now ? 0 : now - r.lastTick, waitTicks: Math.max(0, r.until - now), queued: r.hi >= 0};
  }

  /* Quantos corpos encostam num círculo. É só uma informação para espalhar melhor; nada é recusado por ela. */
  function densityAt(x, y, radius) {
    if (!grid || !Number.isFinite(x) || !Number.isFinite(y) || !(radius >= 0)) return 0;
    return grid.corridor(x, y, x, y, radius, 1, 0, null, []).length;
  }

  function stats() {
    return {tick: now, actors: actors.size, external: externals.size, visible: visibleCount, pending: heap.size,
      cells: grid ? grid.cells.length : 0, ...total};
  }

  return Object.freeze({enter, leave, upsert, remove, touch, hold, sync, beginFrame, next, ahead, around, commit, endFrame, statusOf, densityAt, stats});
}
