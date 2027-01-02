/* O campo de prova da FIELD-A com a moita no lugar das folhas pintadas, desenhado pela FIELD-A de verdade com o encaixe aplicado. */
import {createFieldEffects, createRenderBridge} from '../index.js';
import {checkout} from './deps.js';
import {Soft} from './tela.js';
import {catalog as plain, effectsImage, grassCatalog} from './atlas-sintetico.js';
import {freeze, profiles} from './apoio.js';

export const rules = freeze({
  shortGrass: {cover: 'none', stepEffect: 'folhas'}, tallGrass: {cover: 'foot-effect', coverEffect: 'moita', stepEffect: 'folhas'}, ground: {cover: 'none', stepEffect: 'poeira'},
  stone: {cover: 'none', stepEffect: 'poeira'}, stairs: {cover: 'none', stepEffect: 'poeira'}, shallowWater: {cover: 'waterline', submerge: 'legs', stepEffect: 'respingo'}, deepWater: {cover: 'waterline', submerge: 'body'},
});

/** As mesmas regras, com a grama alta do Almia no lugar da moita presa ao pé. */
export const grassRules = freeze({...rules, tallGrass: {cover: 'grass', tuft: 'alto', height: 21, stepEffect: 'folhas'}});

export async function openField({grass = false} = {}) {
  const catalog = grass ? grassCatalog : plain;
  const a = await checkout('a', {hooked: true}), A = await a.load('index.js'), {readPng} = await a.load('tests/tela-soft.js');
  const atlas = freeze(a.json('assets/atlas.json')), base = a.json('fixtures/campo-prova.json'), image = readPng(a.at('assets/atlas.png')), fxImage = effectsImage(catalog);
  const map = freeze({...base, layers: base.layers.filter((l) => l.role !== 'strips')}), create = (w, h) => new Soft(w, h);
  const open = (o = {}) => { const fx = createFieldEffects({catalog, rules: grass ? grassRules : rules, profiles, ...o}); return {fx, bridge: createRenderBridge({effects: fx, map, image, effectsImage: fxImage, createCanvas: create, ...(o.plan ? {plan: o.plan} : {})})}; };

  /** Ator de teste: o mesmo objeto vira o estado da FIELD-A e a entrada daqui. */
  const who = (id, x, y, o = {}) => {
    const level = o.level ?? 0;
    return {id, x, y, level, direction: 0, sprite: 'exploradora', profile: 'pessoa', jump: 0, shaded: false, grounded: !o.jump, material: A.materialAt(map, level, x, y), elevation: A.elevationAt(map, level, x, y), animation: 'idle', ...o};
  };
  const state = (actors, camera = {x: 0, y: 0, zoom: 1}) => freeze({mapId: map.id, actor: toA(actors[0]), actors: actors.slice(1).map(toA), camera});
  const toA = (q) => ({id: q.id, sprite: q.sprite, x: q.x, y: q.y, level: q.level, zOffset: q.jump, direction: q.direction, animation: q.animation});
  const toF = ({sprite, animation, ...q}) => q;
  const input = (actors, time) => freeze({mapId: map.id, time, actors: actors.map(toF)});

  /** Um quadro. `effects: false` é a FIELD-A sozinha. */
  function draw(actors, {w = 480, h = 320, camera = {x: 0, y: 0, zoom: 1}, time = 0, effects = true, kit = null, skip = null} = {}) {
    const canvas = new Soft(w, h), r = A.createFieldRenderer({canvas, map, atlas, image, createCanvas: create}), k = kit || open();
    const extra = effects ? k.bridge.frame(k.fx.update(input(actors, time))) : null, info = r.render(state(actors, camera), {time, skip, extra});
    return {canvas, info};
  }
  /** Janela em volta de um ponto: mais rápida que o mapa todo. */
  const around = (q, r = 48) => ({w: 2 * r, h: 2 * r, camera: {x: Math.round(q.x) - r, y: Math.round(q.y) - r - 8, zoom: 1}});
  const bodyOf = (item) => { const b = item.body, out = []; for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (image.at(b.sx + i, b.sy + j)[3]) out.push({x: b.dx + i, y: b.dy + j, row: j, color: image.at(b.sx + i, b.sy + j).slice(0, 3)}); return out; };
  return {A, a, atlas, catalog, map, image, fxImage, open, who, state, input, draw, around, bodyOf, toF};
}
