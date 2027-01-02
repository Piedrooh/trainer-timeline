/* Conferência de tudo que entra. Dado inválido para aqui, com código e lugar, antes de virar NaN no meio da fila. */
export class FieldEffectsError extends Error {
  constructor(code, detail) { super(code + ': ' + detail); this.name = 'FieldEffectsError'; this.code = code; this.detail = detail; }
}
export function need(ok, code, detail) { if (!ok) throw new FieldEffectsError(code, detail); }

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Cópia própria e congelada: quem entregou a configuração pode mexer na dele sem mudar a daqui. */
export function freezeCopy(v, name) {
  let c; try { c = structuredClone(v); } catch { need(false, 'bad-config', name + ': só dados, sem função'); }
  return freeze(c);
}

const int = Number.isInteger, num = Number.isFinite, obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/* só propriedade própria: "constructor" ou "__proto__" não podem passar por nome de efeito */
export const has = (o, k) => obj(o) && Object.prototype.hasOwnProperty.call(o, k);
const text = (v) => typeof v === 'string' && v.length > 0;
const show = (v) => (typeof v === 'number' || v === undefined ? String(v) : JSON.stringify(v));
const pos = (v) => int(v) && v > 0, nat = (v) => int(v) && v >= 0;
const MAX = 32768;

export const COVERS = Object.freeze(['none', 'strips', 'foot-effect', 'grass', 'waterline']);

/** Medidas das peças de efeito na imagem. Nenhum pixel é lido aqui. */
export function checkCatalog(c) {
  need(obj(c) && c.schemaVersion === 1, 'bad-catalog', 'schemaVersion ' + show(c && c.schemaVersion));
  need(pos(c.width) && pos(c.height), 'bad-catalog', 'width e height da imagem');
  need(obj(c.covers) && obj(c.steps), 'bad-catalog', 'covers e steps');
  const inside = (x, y, w, h, where) => need(nat(x) && nat(y) && x + w <= c.width && y + h <= c.height, 'bad-catalog', where + ': fora da imagem');
  for (const [n, e] of Object.entries(c.covers)) {
    need(obj(e) && pos(e.frames) && num(e.pace) && e.pace > 0, 'bad-cover', n + ': frames e pace');
    need(Array.isArray(e.sizes) && e.sizes.length > 0, 'bad-cover', n + ': sizes');
    for (const [k, s] of e.sizes.entries()) {
      const where = n + ' tamanho ' + k;
      need(obj(s) && pos(s.cap) && pos(s.mid) && pos(s.h) && nat(s.base) && s.base < s.h, 'bad-cover', where + ': cap, mid, h, base');
      inside(s.x, s.y, e.frames * (2 * s.cap + s.mid), 2 * s.h, where);
      need(!k || s.h - s.base > e.sizes[k - 1].h - e.sizes[k - 1].base, 'bad-cover', where + ': do mais baixo para o mais alto');
    }
  }
  need(c.tufts === undefined || obj(c.tufts), 'bad-catalog', 'tufts');
  for (const [n, e] of Object.entries(c.tufts || {})) {
    need(obj(e) && pos(e.frames) && num(e.frameMs) && e.frameMs > 0 && pos(e.h) && pos(e.cut) && pos(e.rise) && e.cut < e.rise && e.rise - e.cut < e.h, 'bad-tuft', n + ': frames, frameMs, h, rise e cut');
    need(Array.isArray(e.pieces) && e.pieces.length > 0 && e.pieces.every((p) => obj(p) && pos(p.w)), 'bad-tuft', n + ': pieces');
    for (const p of e.pieces) inside(p.x, p.y, e.frames * p.w, e.h, n + ' de ' + p.w + ' px');
  }
  for (const [n, e] of Object.entries(c.steps)) {
    need(obj(e) && pos(e.w) && pos(e.h) && pos(e.frames) && num(e.frameMs) && e.frameMs > 0, 'bad-step', n);
    need(Array.isArray(e.anchor) && e.anchor.length === 2 && e.anchor.every(nat) && e.anchor[0] <= e.w && e.anchor[1] <= e.h, 'bad-step', n + ': anchor');
    inside(e.x, e.y, e.frames * e.w, e.h, n);
  }
  return c;
}

/** O que cada material mostra. Velocidade e acesso não entram: quem cuida disso é a física. */
export function checkRules(rules, catalog) {
  need(obj(rules) && Object.keys(rules).length > 0, 'bad-rules', 'nenhum material');
  for (const [m, r] of Object.entries(rules)) {
    need(obj(r) && COVERS.includes(r.cover), 'bad-rules', m + ': cover ' + show(r && r.cover));
    need((r.cover === 'foot-effect') === (r.coverEffect !== undefined), 'bad-rules', m + ': coverEffect anda junto com foot-effect');
    if (r.coverEffect !== undefined) need(has(catalog.covers, r.coverEffect), 'unknown-effect', m + ': ' + show(r.coverEffect));
    need((r.cover === 'grass') === (r.tuft !== undefined) && (r.cover === 'grass') === (r.height !== undefined), 'bad-rules', m + ': tuft e height andam junto com grass');
    if (r.cover === 'grass') { need(has(catalog.tufts, r.tuft), 'unknown-effect', m + ': ' + show(r.tuft)); need(pos(r.height) && r.height <= 255, 'bad-rules', m + ': height ' + show(r.height)); }
    need((r.cover === 'waterline') === (r.submerge !== undefined), 'bad-rules', m + ': submerge anda junto com waterline');
    if (r.submerge !== undefined) need(r.submerge === 'legs' || r.submerge === 'body', 'bad-rules', m + ': submerge ' + show(r.submerge));
    if (r.stepEffect !== undefined) need(has(catalog.steps, r.stepEffect), 'unknown-effect', m + ': ' + show(r.stepEffect));
  }
  return rules;
}

/** Perfil visual: medidas do desenho. Não é o corpo da colisão, e a física não deve ler nada daqui. */
export function checkProfiles(profiles) {
  need(obj(profiles) && Object.keys(profiles).length > 0, 'bad-profile', 'nenhum perfil');
  for (const [n, p] of Object.entries(profiles)) {
    need(obj(p) && pos(p.footWidth) && p.footWidth <= 512, 'bad-profile', n + ': footWidth ' + show(p && p.footWidth));
    need(pos(p.leg) && pos(p.body) && p.body >= p.leg, 'bad-profile', n + ': leg e body');
    need(pos(p.coverMax) && p.coverMax <= p.body, 'bad-profile', n + ': coverMax ' + show(p.coverMax) + ' não pode passar de body');
    for (const k of ['shoulder', 'width']) need(p[k] === undefined || (pos(p[k]) && p[k] <= 512), 'bad-profile', n + ': ' + k + ' ' + show(p[k]));
    need(num(p.cycle) && p.cycle >= 2, 'bad-profile', n + ': cycle ' + show(p.cycle));
    need(Array.isArray(p.footfalls) && p.footfalls.length > 0 && p.footfalls.every((f, k) => num(f) && f >= 0 && f < 1 && (!k || f > p.footfalls[k - 1])), 'bad-profile', n + ': footfalls');
    need(num(p.spread) && p.spread >= 0 && p.spread <= 256, 'bad-profile', n + ': spread ' + show(p.spread));
    need(obj(p.accepts) && ['cover', 'steps', 'shade', 'water'].every((k) => typeof p.accepts[k] === 'boolean'), 'bad-profile', n + ': accepts');
  }
  return profiles;
}

export function checkInput(q, rules, profiles) {
  need(obj(q) && text(q.mapId), 'bad-input', 'mapId');
  need(num(q.time) && q.time >= 0, 'bad-input', 'time ' + show(q.time));
  need(q.session === undefined || q.session === null || text(q.session), 'bad-input', 'session ' + show(q.session));
  need(Array.isArray(q.actors), 'bad-input', 'actors');
  const ids = new Set();
  for (const a of q.actors) {
    need(obj(a) && text(a.id), 'bad-actor', 'id ' + show(a && a.id)); need(!ids.has(a.id), 'duplicate-id', a.id); ids.add(a.id);
    need(num(a.x) && num(a.y) && Math.abs(a.x) <= MAX && Math.abs(a.y) <= MAX, 'bad-actor', a.id + ': posição ' + show(a.x) + ', ' + show(a.y));
    need(nat(a.level) && num(a.elevation) && a.elevation >= 0, 'bad-actor', a.id + ': level e elevation');
    need(num(a.jump) && a.jump >= 0, 'bad-actor', a.id + ': jump ' + show(a.jump));
    need(typeof a.grounded === 'boolean' && typeof a.shaded === 'boolean', 'bad-actor', a.id + ': grounded e shaded');
    need(int(a.direction) && a.direction >= 0 && a.direction <= 7, 'bad-actor', a.id + ': direction ' + show(a.direction));
    need(has(rules, a.material), 'unknown-material', a.id + ': ' + show(a.material));
    need(has(profiles, a.profile), 'unknown-profile', a.id + ': ' + show(a.profile));
    need(a.phase === undefined || num(a.phase), 'bad-actor', a.id + ': phase ' + show(a.phase));
  }
}

/** A perna nunca é coberta duas vezes: onde o material liga o efeito no pé, o mapa não pode ter folha pintada.
    `map` é o formato da FIELD-A: layers com role "strips" e materials.levels com legend. */
export function checkExclusive(map, rules) {
  const m = map.materials;
  for (const l of map.layers) {
    if (l.role !== 'strips') continue;
    const rows = m && m.levels[l.level];
    l.rows.forEach((row, cy) => [...row].forEach((ch, cx) => {
      if (ch === '.') return;
      const name = rows && rows[cy] && m.legend[rows[cy][cx]];
      need(!(has(rules, name) && ['foot-effect', 'grass'].includes(rules[name].cover)), 'double-cover', l.id + ' (célula ' + cx + ',' + cy + '): folha pintada onde ' + name + ' já cobre o corpo');
    }));
  }
  return map;
}
