/* Efeitos de terreno. Recebe o mundo já resolvido (pé, pulo, contato, material, perfil, passo e zona de sombra) e devolve o que há para
   desenhar. Não desenha, não lê o mapa, não muda a entrada e não responde nada que sirva de colisão. */
import {checkCatalog, checkInput, checkProfiles, checkRules, need} from './check.js';
import {coverBlits, hasContact, waterTarget} from './cover.js';
import {footPoint, footfalls} from './steps.js';
import {STEP_RANK} from './order.js';

/** Cor que multiplica o ator na zona de sombra. 26/32 é a hipótese da F05 para Guardian, não uma medida na tela. */
export const DEFAULT_SHADE = Object.freeze([207, 207, 207]);

/** Parte fracionária. Sem somar 1 a quem já é positivo: o arredondamento pulava por cima de um toque do pé. */
const wrap = (a) => { const r = a % 1; return r >= 0 ? r : r + 1 < 1 ? r + 1 : 0; };
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * @param catalog    medidas das peças (README); a imagem fica com quem desenha
 * @param rules      {material: {cover, coverEffect, stepEffect, submerge}}
 * @param profiles   {perfil: medidas do desenho}
 * @param shade      cor da zona de sombra, [r, g, b]
 * @param maxTravel  px num só quadro a partir dos quais é teletransporte, e não passo
 * @param maxSteps   efeitos soltos vivos ao mesmo tempo; ao passar, saem os mais antigos. Não limita atores
 */
export function createFieldEffects({catalog, rules, profiles, shade = DEFAULT_SHADE, maxTravel = 64, maxSteps = 2048}) {
  checkCatalog(catalog); checkRules(rules, catalog); checkProfiles(profiles);
  need(Array.isArray(shade) && shade.length === 3 && shade.every((v) => Number.isInteger(v) && v >= 0 && v <= 255), 'bad-shade', JSON.stringify(shade));
  need(Number.isFinite(maxTravel) && maxTravel > 0 && Number.isInteger(maxSteps) && maxSteps >= 0, 'bad-limit', maxTravel + ', ' + maxSteps);
  const tintOf = Object.freeze([...shade]);
  let mapId = null, last = 0, states = new Map(), live = [], dropped = 0;

  function reset() { states = new Map(); live = []; }

  function one(a, time) {
    const p = profiles[a.profile], r = rules[a.material], old = states.get(a.id);
    const dist = old ? Math.hypot(a.x - old.x, a.y - old.y) : 0, same = !!old && dist <= maxTravel && old.profile === a.profile;
    const contact = hasContact(a), walked = same && contact && old.contact ? dist : 0;   /* no ar não há passo, nem no quadro em que pousa */
    const tint = a.shaded && p.accepts.shade ? tintOf : null;

    /* ciclo do passo: a fase de quem chama, se vier; senão, a distância */
    let from = same ? old.cycle : 0, advance = walked / p.cycle;
    if (a.phase !== undefined) {
      const ph = wrap(a.phase);
      const d = same && old.phased ? wrap(ph - from) : 0;
      if (!(same && old.phased)) from = ph;
      advance = walked > 0 && d <= .75 ? d : 0;                                          /* mais que isso é a fase voltando */
    }
    if (walked > 0 && r.stepEffect && p.accepts.steps) {
      const e = catalog.steps[r.stepEffect];
      /* a ordem usa a linha do ator, e não a do pé de lá ou de cá: andando de lado, a própria poeira nunca sobe por cima do corpo */
      for (const {foot, at} of footfalls(p.footfalls, from, advance)) {
        const py = old.y + (a.y - old.y) * at, q = footPoint(old.x + (a.x - old.x) * at, py, a.direction, foot, p.spread);
        live.push({id: a.id + '~' + old.steps++, actorId: a.id, effect: r.stepEffect, e, x: q.x, y: q.y, level: a.level, depth: Math.round(py) + a.elevation, born: last + (time - last) * at, tint});
      }
    }

    /* água: enche aos poucos conforme anda, e fora dela o corpo volta inteiro na hora */
    const target = p.accepts.water ? waterTarget(r, p) : 0;
    let fill = target;
    if (target && same && old.contact && contact) fill = target > old.fill ? Math.min(target, old.fill + walked) : Math.max(target, old.fill - walked);
    const cut = Math.max(0, Math.round(fill - a.jump));

    /* moita presa ao pé: só enquanto as três condições valem neste quadro */
    const on = contact && r.cover === 'foot-effect' && p.accepts.cover;
    const travel = on ? (same && old.on === r.coverEffect ? old.travel + walked : 0) : 0;
    let cover = null;
    if (on) {
      const e = catalog.covers[r.coverEffect], x = Math.round(a.x), y = Math.round(a.y), frame = Math.floor(travel / e.pace) % e.frames;
      const q = coverBlits(e, p, frame), put = (b) => ({sx: b.sx, sy: b.sy, w: b.w, h: b.h, dx: b.dx + x, dy: b.dy + y, sheet: 'effects', tint});
      cover = {kind: 'foot-effect', effect: r.coverEffect, frame, back: q.back.map(put), front: q.front.map(put), bounds: {x: q.bounds.x + x, y: q.bounds.y + y, w: q.bounds.w, h: q.bounds.h}};
    } else if (target) cover = {kind: 'waterline', cut};
    else if (r.cover === 'strips' && contact) cover = {kind: 'strips'};

    const cycle = a.phase !== undefined ? wrap(a.phase) : wrap(from + advance);
    states.set(a.id, {x: a.x, y: a.y, profile: a.profile, contact, cycle, phased: a.phase !== undefined, steps: old ? old.steps : 0, fill, on: on ? r.coverEffect : null, travel});
    return {id: a.id, level: a.level, contact, cover, tint, phase: cycle, walked};
  }

  return Object.freeze({
    /** Um quadro: {mapId, time (ms), actors}. Devolve {actors: Map por id, steps: [...], dropped}. */
    update(input) {
      checkInput(input, rules, profiles);                     /* antes de mexer em qualquer coisa: entrada ruim não deixa meio quadro */
      const {time} = input;
      if (input.mapId !== mapId || time < last) { reset(); mapId = input.mapId; last = time; }
      const order = [...input.actors].sort((a, b) => cmp(a.id, b.id)), out = new Map();
      for (const a of order) out.set(a.id, one(a, time));
      if (states.size > order.length) for (const id of states.keys()) if (!out.has(id)) states.delete(id);   /* quem saiu do mapa não deixa estado */
      live = live.filter((s) => time - s.born < s.e.frames * s.e.frameMs);
      if (live.length > maxSteps) { const n = live.length - maxSteps; live.sort((a, b) => a.born - b.born || cmp(a.id, b.id)); live.splice(0, n); dropped += n; }
      last = time;
      const steps = live.map((s) => {
        const f = Math.min(s.e.frames - 1, Math.max(0, Math.floor((time - s.born) / s.e.frameMs)));
        return {id: s.id, kind: 'step', effect: s.effect, actorId: s.actorId, rank: STEP_RANK, level: s.level, depth: s.depth, seq: 0, x: s.x, y: s.y, frame: f,
          blits: [{sx: s.e.x + f * s.e.w, sy: s.e.y, w: s.e.w, h: s.e.h, dx: s.x - s.e.anchor[0], dy: s.y - s.e.anchor[1], sheet: 'effects', tint: s.tint}]};
      });
      return {mapId, time, actors: out, steps, dropped};
    },
    reset() { reset(); last = 0; mapId = null; dropped = 0; },
    /** Só para medir e testar: quantos atores têm estado e quantos efeitos soltos estão vivos. */
    get size() { return {actors: states.size, steps: live.length}; },
  });
}
