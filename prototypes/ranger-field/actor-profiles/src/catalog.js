/* Resolve o perfil de qualquer espécie e forma. Toda pergunta tem resposta; quando ela não é a folha de verdade, `status` e `reasons` dizem. */
import {ProfileError, peek, positive} from './common.js';
import {joinKey, readKey} from './keys.js';
import {fitsBoat, ranchRadius, ranchReach, rulerScale} from './body.js';
import {locomotionOf} from './locomotion.js';
import {resolveCollision} from './collision.js';

/* Quadrado de betaFallback, em tools/tt.js: o tamanho que o beta usa quando não há desenho nenhum. */
const NEUTRAL = Object.freeze({lw: 22, ch: 22});
/* montaPMD: escala de quem não está no especies.json, e as duas exceções escolhidas pelo Bruno. */
const UNLISTED_SCALE = 1.1;
const FIXED_SCALE = {26: 1.1, 149: 1.5};

function readSheets(singles) {
  const out = new Map();
  for (const [key, m] of Object.entries(singles)) {
    if (![m.lw, m.ch, m.k, m.w?.[0], m.w?.[1]].every(positive) || !Array.isArray(m.w[4])) throw new ProfileError('bad-sheet', key);
    out.set(key, {lw: m.lw, ch: m.ch, k: m.k, frame: [m.w[0], m.w[1]], feet: m.w[4], shadowSize: null, groundGap: null, flyPose: m.f ? 'own' : '', from: 'single'});
  }
  return out;
}

/* data:
     bodies   data/bodies.json deste módulo
     species  especies.json do site: [dex, nome, tipos, altura em dm, sid, sinais, forma?]
     singles  avulsas.json do site (folhas próprias)
     swim     campo `dex` de tools/nado.json (folhas de nado e de lava)
   options:
     collision   escolha para todos os perfis
     overrides   {chave: {collision}}, escolha para um perfil
     telemetry   de createTelemetry() */
export function createCatalog(data, options = {}) {
  const {bodies, species, singles = {}, swim = {}} = data ?? {};
  if (!bodies || typeof bodies.bodies !== 'object' || !Array.isArray(species)) throw new ProfileError('bad-data', 'faltam bodies ou species');
  const {telemetry = null} = options;

  const registry = new Map();
  for (const e of species) {
    if (!Array.isArray(e) || !Number.isSafeInteger(e[0]) || !Array.isArray(e[2]) || !positive(e[3])) throw new ProfileError('bad-species', JSON.stringify(e)?.slice(0, 80));
    const key = joinKey(e[0], e[6] ?? '');
    if (registry.has(key)) throw new ProfileError('duplicate-species', key);
    registry.set(key, {name: e[1], types: Object.freeze([...e[2]]), metres: e[3] / 10, shinySheet: (e[5] & 4) !== 0});
  }
  const sheets = new Map(Object.entries(bodies.bodies).map(([key, b]) => {
    if (![b[0], b[1], b[2], b[3]].every(positive)) throw new ProfileError('bad-body', key);
    return [key, {lw: b[0], ch: b[1], k: null, frame: [b[2], b[3]], feet: b[4], shadowSize: b[5], groundGap: b[6], flyPose: b[7], from: 'library'}];
  }));
  /* O rancho procura a folha avulsa antes da biblioteca. */
  for (const [key, s] of readSheets(singles)) sheets.set(key, s);
  const shinySizes = new Map(Object.entries(bodies.shiny ?? {}));
  const missing = new Map(Object.entries(bodies.missing ?? {}));
  const swimSheets = new Map(Object.entries(swim));

  const overrides = new Map();
  for (const [raw, o] of Object.entries(options.overrides ?? {})) {
    const k = readKey(raw);
    if (!k || !(registry.has(joinKey(k.dex, k.form)) || sheets.has(joinKey(k.dex, k.form)))) throw new ProfileError('bad-override', raw);
    overrides.set(joinKey(k.dex, k.form), o);
  }
  /* Escolha errada na montagem é erro de quem montou; só a feita na hora vira reserva. */
  for (const [where, c] of [['collision', options.collision], ...[...overrides].map(([k, o]) => [k, o.collision])]) {
    const reason = resolveCollision({radius: 4}, c).reason;
    if (reason) throw new ProfileError('bad-collision', where + ': ' + reason);
  }

  const cache = new Map();

  /* Corpo de catálogo para a chave pedida, do mais certo ao mais genérico. */
  function bodyFor(dex, form, reasons) {
    const key = joinKey(dex, form);
    if (sheets.has(key)) return {sheet: sheets.get(key), key, own: true};
    const base = String(dex);
    if (form && sheets.has(base)) {
      reasons.push(registry.has(key) ? 'form-without-sheet' : 'unknown-form');
      return {sheet: sheets.get(base), key: base, own: false};
    }
    if (registry.has(key) || registry.has(base)) {
      if (form && !registry.has(key)) reasons.push('unknown-form');
      reasons.push(missing.get(key) === 'no-walk' ? 'species-without-walk' : 'species-without-sheet');
    } else reasons.push('unknown-species');
    return {sheet: null, key, own: false};
  }

  function scaleFor(dex, form, sheet, ownSheet, entry) {
    if (ownSheet && sheet.k !== null) return [sheet.k, 'single'];
    if (!form && FIXED_SCALE[dex]) return [FIXED_SCALE[dex], 'chosen'];
    if (dex === 149) return [FIXED_SCALE[149], 'chosen'];
    if (entry) return [rulerScale(entry.metres, sheet ? sheet.ch : NEUTRAL.ch), 'ruler'];
    return sheet ? [UNLISTED_SCALE, 'unlisted'] : [1, 'neutral'];
  }

  /* `live` é o morador como está na tela. {lw, ch, k} bastam para o corpo, e ele manda, porque é o que a pessoa vê.
     Com a folha de andar (`w`), é o morador inteiro: pé, quadro, voo e água também vêm dele. */
  function readLive(live, reasons) {
    if (live === undefined || live === null) return null;
    const v = {lw: peek(live, 'lw'), ch: peek(live, 'ch'), k: peek(live, 'k') ?? 1, submerged: Boolean(peek(live, 'sub')), sheet: null, resident: null};
    if (![v.lw, v.ch, v.k].every(positive) || ![v.lw * v.k, v.ch * v.k].every(positive)) {
      reasons.push('bad-live-body');
      return null;
    }
    const w = peek(live, 'w');
    if (w === undefined || w === null) return v;
    const feet = peek(w, 4);
    if (![peek(w, 0), peek(w, 1)].every(positive) || !Array.isArray(feet) || !feet.every(Number.isFinite)) {
      reasons.push('bad-live-sheet');
      return v;
    }
    v.sheet = {frame: [w[0], w[1]], feet, shadowSize: null, groundGap: null};
    v.resident = {flies: Boolean(peek(live, 'v')), aquatic: Boolean(peek(live, 'n')), ownPose: Boolean(peek(live, 'f'))};
    return v;
  }

  function build(k, shiny, habitat, liveInput, choice) {
    const reasons = k?.badForm ? ['bad-form'] : [];
    if (!k) reasons.push('bad-key');
    const dex = k?.dex ?? 0;
    const form = k?.form ?? '';
    const key = k ? joinKey(dex, form) : null;
    const entry = registry.get(key) ?? null;
    const base = registry.get(String(dex)) ?? null;
    const found = k ? bodyFor(dex, form, reasons) : {sheet: null, own: false};
    const {sheet} = found;
    const live = readLive(liveInput, reasons);

    let size = sheet ?? NEUTRAL;
    const shinySize = shiny && found.own && (!entry || entry.shinySheet) ? shinySizes.get(key) : null;
    if (shinySize) size = {lw: shinySize[0], ch: shinySize[1]};
    /* A forma fora do cadastro não tem altura nem tipos próprios: os tipos vêm da espécie, e o motivo avisa. */
    const unlisted = Boolean(k && !entry && found.own);
    if (unlisted) reasons.push('unlisted-form');
    const [scale, scaleFrom] = scaleFor(dex, form, shinySize ? {...sheet, ch: size.ch} : sheet, found.own, entry ?? (found.own ? null : base));
    const body = live ?? {lw: size.lw, ch: size.ch, k: scale};

    /* `status` fala do corpo: medido na tela ou na folha da própria espécie é real. */
    const status = live || (found.own && !unlisted) ? 'real' : found.own ? 'partial' : 'fallback';
    const types = (entry ?? base)?.types ?? Object.freeze([]);
    const locomotion = locomotionOf({dex, form, types, shiny, habitat, sheet: sheet?.from ?? null, flyPose: sheet?.flyPose ?? '',
      swimSheet: swimSheets.get(String(dex)), submerged: live?.submerged ?? false, resident: live?.resident ?? null});
    const foot = live?.sheet ?? sheet;
    const ranch = Object.freeze({radius: ranchRadius(body.lw, body.k), reach: ranchReach(body.lw, body.k)});
    const collision = resolveCollision(ranch, choice ?? overrides.get(key)?.collision ?? options.collision);
    if (collision.reason) reasons.push(collision.reason);
    const boat = fitsBoat(body.lw, body.ch, body.k) ? 'bow' : locomotion.home === 'water' ? 'alongside' : 'shore';

    const profile = {
      key, name: entry?.name ?? base?.name ?? null, registered: entry !== null, status, reasons: Object.freeze(reasons),
      source: Object.freeze({body: live ? 'live' : sheet ? sheet.from : 'neutral', scale: live ? 'live' : scaleFrom, sheetKey: sheet ? found.key : null}),
      body: Object.freeze({lw: body.lw, ch: body.ch, k: body.k, width: body.lw * body.k, height: body.ch * body.k}),
      /* Quadro da folha de andar e distância do pé até a borda de baixo, por direção (0 S … 7 SW, a ordem da FIELD-B). */
      anchor: foot ? Object.freeze({frame: Object.freeze([...foot.frame]), feet: Object.freeze([...foot.feet]), shadowSize: foot.shadowSize, groundGap: foot.groundGap}) : null,
      ranch, locomotion, companion: Object.freeze({follows: true, boat}), collision
    };
    profile.bodyVersion = versionOf(profile);
    return Object.freeze(profile);
  }

  /* input: chave, número ou {dex, fm | form, shiny, habitat, live, collision}. */
  function resolve(input) {
    const k = readKey(input);
    const shiny = peek(input, 'shiny') === true;
    const habitat = peek(input, 'habitat');
    const live = peek(input, 'live');
    const choice = peek(input, 'collision');
    const plain = (live === undefined || live === null) && (choice === undefined || choice === null) && k && !k.badForm;
    const id = plain ? joinKey(k.dex, k.form) + (shiny ? '*' : '') + (habitat === 'lago' ? '~' : '') : null;
    let profile = id && cache.get(id);
    if (!profile) {
      profile = build(k, shiny, habitat, live, choice);
      /* Só guarda o que existe: chave inventada não enche a memória. */
      if (id && (profile.registered || profile.status === 'partial')) cache.set(id, profile);
    }
    telemetry?.record(profile);
    return profile;
  }

  return Object.freeze({
    resolve,
    /* Todas as chaves do cadastro, na ordem do arquivo. */
    keys: () => [...registry.keys()],
    /* Formas que a biblioteca tem e o cadastro não. */
    unlisted: () => [...sheets.keys()].filter((key) => !registry.has(key)),
    library: Object.freeze({name: bodies.library ?? null, sha: bodies.sha ?? null})
  });
}

/* Texto curto que muda quando o corpo, os modos ou a colisão mudam. Não entra em save nenhum. */
function versionOf(p) {
  const c = p.collision;
  const shape = c.kind === 'circle' ? 'c' + c.radius : 'f' + Object.values(c.footprint).join('_');
  const l = p.locomotion;
  return ['v1', p.key ?? '-', p.body.lw + 'x' + p.body.ch + '@' + p.body.k, [l.walk, l.swim, l.lava, l.fly, l.home].map((m) => m ?? '-').join('.'), shape].join('|');
}
