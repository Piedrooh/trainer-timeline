/* Campo da Ilha das Marés: junta os módulos aprovados e mais nada. Quem decide movimento, parede, andar e porta é a FIELD-B com o círculo da
   FIELD-D (pela FIELD-G); quem desenha é a FIELD-A; a grama alta é a FIELD-F. Não guarda save, não conhece conta, missão, prêmio ou combate. */
import {mapaDeCena, mapaPlano} from './arte.js';

/** Chave sintética da saída norte. Na integração, quem a liga é a flag da história. */
export const PASSAGEM_NORTE = 'passagem-norte';
export const RAIO = 7, VELOCIDADE = 96;

const GRAMA = {schemaVersion: 1, width: 144, height: 52, covers: {},
  /* pegada na areia: a própria areia escurecida, que clareia em seis quadros e some */
  steps: {pegada: {x: 0, y: 48, w: 4, h: 4, frames: 6, frameMs: 900, anchor: [2, 2]}},
  tufts: {almia: {frames: 3, frameMs: 8000 / 30, h: 16, rise: 21, cut: 13, pieces: [{x: 0, y: 0, w: 16}, {x: 0, y: 16, w: 32}, {x: 0, y: 32, w: 48}]}}};
const ACEITA = {cover: true, steps: true, shade: true, water: true};
export const PERFIS = {
  piedro: {footWidth: 30, width: 22, leg: 9, body: 17, shoulder: 21, coverMax: 17, cycle: 38, footfalls: [0, .5], spread: 3, accepts: ACEITA},
  greninja: {footWidth: 24, width: 24, leg: 5, body: 11, shoulder: 15, coverMax: 11, cycle: 34, footfalls: [0, .5], spread: 3, accepts: ACEITA},
};

/**
 * @param modulos  {render, motion, geometry, bridge, effects, tools}: os index.js fixados, com os dois encaixes aplicados
 * @param mundo    {world, art, maps} da FIELD-E          @param planos {idDoMapa: manifesto}
 * @param raio     raio do corpo; 7 é a referência do treinador
 * @param inicio   {mapId, x, y, direction} de um retrato anterior; se o corpo não couber ali, volta ao ponto seguro mais perto
 */
export function criaCampo({modulos, mundo, planos, raio = RAIO, velocidade = VELOCIDADE, inicio = null, norteAberto = false, companheiro = true}) {
  const {motion, geometry, tools} = modulos, perfil = {kind: 'circle', radius: raio};
  const saidaB = tools.exportMotion(mundo), saidaG = tools.exportBridge(mundo), saidaA = tools.exportRender(mundo);
  const ponte = modulos.bridge.createBridge({motion, geometry, maps: saidaB.maps, refine: saidaG.refine});
  const faltas = ponte.validate(perfil);
  if (faltas.length) throw new Error('corpo de raio ' + raio + ' não cabe: ' + JSON.stringify(faltas));
  const fonte = new Map(mundo.maps.map((m) => [m.id, m]));
  let aberto = norteAberto;

  /** Posição que não cabe nunca vira jogo: vale o ponto seguro mais perto do mesmo mapa ou, sem mapa, o píer. */
  function seguro(p) {
    const m = p && fonte.get(p.mapId);
    if (!m) return {...saidaB.start, recuperado: !!p};
    const state = {abilities: aberto ? [PASSAGEM_NORTE] : []};
    if (Number.isFinite(p.x) && Number.isFinite(p.y) && ponte.locks({mapId: m.id, profile: perfil, at: {x: p.x, y: p.y}, state}).fits) return {mapId: m.id, x: p.x, y: p.y, direction: p.direction ?? 0, recuperado: false};
    const longe = (q) => (Number.isFinite(p.x) && Number.isFinite(p.y) ? Math.hypot(q.x - p.x, q.y - p.y) : 0);
    const q = [...m.safePoints].sort((a, b) => longe(a) - longe(b))[0];
    return {mapId: m.id, x: q.x, y: q.y, direction: 0, recuperado: true};
  }
  function abre(onde) {
    const s = seguro(onde), corpo = ponte.footprint(perfil);
    const campo = motion.createField({maps: saidaB.maps, start: {mapId: s.mapId, x: s.x, y: s.y, direction: s.direction}, terrain: saidaB.terrain,
      player: {id: saidaB.player.id, footprint: corpo, speed: velocidade}, companion: companheiro ? {id: saidaB.companion.id, footprint: corpo, gap: 22, speed: velocidade} : null, abilities: aberto ? [PASSAGEM_NORTE] : []});
    return {campo, recuperado: s.recuperado};
  }
  let {campo, recuperado} = abre(inicio);

  return {
    ponte, perfil, saidaA, mundo, planos,
    get recuperado() { return recuperado; },
    get campo() { return campo; },
    get norteAberto() { return aberto; },
    /** Um quadro de física. `dx, dy` de -1 a 1. Devolve os eventos da FIELD-B. */
    anda: (dt, dx, dy) => campo.tick(dt, {dx, dy}).events,
    vista: () => campo.snapshotView(),
    /** Liga e desliga o gatilho sintético da saída norte. */
    setNorte(v) { const r = campo.setAbilities(v ? [PASSAGEM_NORTE] : []); if (r.ok) aberto = v; return r.ok; },
    /** Volta ao ponto seguro mais perto, no mesmo mapa. */
    destrava() { const v = campo.snapshotView(), m = fonte.get(v.mapId), d = (q) => Math.hypot(q.x - v.actor.x, q.y - v.actor.y), q = [...m.safePoints].sort((a, b) => d(a) - d(b))[0]; ({campo} = abre({mapId: m.id, x: q.x, y: q.y})); },
    vai(onde) { ({campo, recuperado} = abre(onde)); return recuperado; },
    /** Alvo com que dá para interagir daqui, o mais perto, ou null. Âncoras de NPC e de missão só contam com `ancoras`. */
    alvo({ancoras = false} = {}) {
      const v = campo.snapshotView(), a = v.actor, m = fonte.get(v.mapId), ate = mundo.world.interactionReach;
      const l = m.entities.filter((e) => e.role === 'target' && e.id !== 'saida-norte-fechada' && (ancoras || !/^ancora/.test(e.kind)) && Math.hypot(e.x - a.x, e.y - a.y) <= ate)
        .sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
      /* A linha livre é medida nas células; a beirada recortada do píer pode estar numa célula sólida. Só no embarque vale a borda da célula aberta
         ao lado: nos outros alvos isso deixaria agir através de uma parede (revisão do Dot, R1). */
      const c = m.cellSize, cx = Math.floor(a.x / c), cy = Math.floor(a.y / c), solida = m.grids.collision[cy]?.[cx] !== '.';
      const de = solida ? [[a.x, cy * c - 6], [a.x, (cy + 1) * c + 6], [cx * c - 6, a.y], [(cx + 1) * c + 6, a.y]].filter(([x, y]) => m.grids.collision[Math.floor(y / c)]?.[Math.floor(x / c)] === '.') : [[a.x, a.y]];
      const livre = (e) => (e.kind === 'pier' ? de : [[a.x, a.y]]).some(([x, y]) => campo.clearInteractionPath({mapId: v.mapId, from: {x, y, level: a.level}, to: {x: e.x, y: e.y, level: e.level}, targetId: e.id}));
      return l.find(livre) ?? null;
    },
  };
}

/** Desenho de todas as cenas num canvas. `imagens` = {idDoMapa: atlas, grama}. `elenco` = {folhas: {idDoAtor: folha}, perfis} para quem não é o Piedro com o Greninja. */
export function criaTela({modulos, campo, canvas, imagens, elenco = null, createCanvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h})}) {
  const {render, effects} = modulos, {mundo, planos, saidaA} = campo, cenas = new Map();
  const folha = elenco ? elenco.folhas : {[mundo.world.player.id]: 'piedro', [mundo.world.player.companionId]: 'greninja'}, perfis = elenco ? elenco.perfis : PERFIS;
  const regras = effects.rulesFromWorld(mundo.world, {grass: {tallGrass: {tuft: 'almia', height: 21}}});
  let camera = render.createCamera({zoom: 1}), onde = null, relogio = 0;

  function cena(id, aberta) {
    const k = id + (aberta ? '+norte' : '');
    let c = cenas.get(k);
    if (c) return c;
    const map = mapaDeCena(saidaA.maps.find((m) => m.id === id), planos[id], {aberta}), fonte = mundo.maps.find((m) => m.id === id), image = imagens[id];
    const fx = effects.createFieldEffects({catalog: GRAMA, rules: regras, profiles: perfis});
    const r = render.createFieldRenderer({canvas, map, atlas: planos[id].atlas, image, sprites: folha, createCanvas, maxChunks: 220, background: planos[id].escuro ? '#000000' : '#163f2c'});
    const p = effects.createRenderBridge({effects: fx, map, image, effectsImage: imagens.grama, createCanvas, plan: {levels: Object.fromEntries(fonte.levels.map((l) => [l.level, 0]))}});
    cenas.set(k, c = {map, fx, r, p, plano: mapaPlano(fonte)});
    return c;
  }
  return {
    get camera() { return camera; },
    cena,
    /** @param zoom inteiro; `dt` em segundos */
    desenha(dt, {zoom, skip = null, corte = false} = {}) {
      const v = campo.vista();
      /* no começo os dois estão no mesmo ponto: o companheiro só aparece quando sai de trás do treinador */
      v.actors = v.actors.filter((p) => Math.hypot(p.x - v.actor.x, p.y - v.actor.y) >= 6);
      const aberta = v.mapId === 'ilha' && campo.norteAberto, c = cena(v.mapId, aberta), chave = v.mapId + aberta;
      relogio += dt * 1000;
      if (corte || onde !== v.mapId || camera.zoom !== zoom) camera = render.createCamera({...camera, zoom, started: false});
      onde = v.mapId;
      const a = v.actor, movendo = a.animation === 'walk';
      camera = render.followCamera(camera, {x: a.x, y: a.y, direction: a.direction, moving: movendo}, Math.min(dt, .1), render.viewSize(canvas.width, canvas.height, zoom), c.map);
      const q = c.fx.update({session: chave, mapId: v.mapId, time: relogio, actors: effects.inputsFromMotion(v, {map: c.plano, profiles: folha})});
      const ator = (p) => ({id: p.id, x: p.x, y: p.y, level: p.level, zOffset: 0, direction: p.direction, animation: p.animation === 'walk' ? {name: 'walk', phase: q.actors.get(p.id).phase} : 'idle'});
      const info = c.r.render({mapId: v.mapId, actor: ator(v.actor), actors: v.actors.map(ator), camera}, {time: relogio, skip, extra: c.p.frame(q, chave)});
      return {...info, vista: v};
    },
  };
}
