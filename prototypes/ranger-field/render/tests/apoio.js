import fs from 'node:fs';
import {Soft, readPng} from './tela-soft.js';
import {createFieldRenderer, buildDrawList} from '../index.js';

const at = (p) => new URL('../' + p, import.meta.url);
const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/* congelados: se o renderer tentar mudar o mapa ou o estado, o teste quebra (módulos ES são estritos) */
export const map = freeze(JSON.parse(fs.readFileSync(at('fixtures/campo-prova.json'))));
export const atlas = freeze(JSON.parse(fs.readFileSync(at('assets/atlas.json'))));
export const image = readPng(at('assets/atlas.png'));
export {freeze, Soft};

export const actor = (id, x, y, o = {}) => ({id, sprite: 'exploradora', x, y, level: 0, zOffset: 0, direction: 0, animation: 'idle', ...o});
export const scene = (actors, o = {}) => freeze({mapId: map.id, width: map.width, height: map.height, actor: actors[0], actors: actors.slice(1), camera: {x: 0, y: 0, zoom: 1}, material: 'ground', ...o});
export const full = {x: 0, y: 0, w: map.width, h: map.height};
export const list = (state, time = 0, m = map) => buildDrawList({map: m, atlas, state, view: full, time});

export function draw(state, {w = map.width, h = map.height, time = 0, skip = null, m = map, chunks} = {}) {
  const canvas = new Soft(w, h);
  const r = createFieldRenderer({canvas, map: m, atlas, image, createCanvas: (a, b) => new Soft(a, b), ...(chunks ? {maxChunks: chunks} : {})});
  const info = r.render(state, {time, skip});
  return {canvas, info, r};
}

/** Pixels opacos do corpo do ator, em coordenada de mapa, com a cor e a linha dentro do quadro. */
export function bodyPixels(item) {
  const b = item.body, out = [];
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
    if (image.at(b.sx + i, b.sy + j)[3]) out.push({x: b.dx + i, y: b.dy + j, row: j, key: image.key(b.sx + i, b.sy + j)});
  }
  return out;
}

/** Quais pixels do ator aparecem no quadro pronto: troca a cena com e sem ele e vê onde mudou, mais os de cor igual.
    Desenha só uma janela em volta do pé, para o teste ser rápido; `inteiro` desenha o mapa todo. */
export function visible(state, id, {inteiro = false, ...opt} = {}) {
  const who = [state.actor, ...state.actors].find((q) => q.id === id), x = inteiro ? 0 : Math.round(who.x) - 40, y = inteiro ? 0 : Math.round(who.y) - 56;
  const s = {...state, camera: {x, y, zoom: 1}}, o = inteiro ? opt : {...opt, w: 80, h: 72};
  const a = draw(s, o), b = draw(s, {...o, skip: (it) => it.id === id});
  const it = a.info.list.find((q) => q.id === id), px = bodyPixels(it);
  return {item: it, all: px, seen: px.filter((p) => a.canvas.key(p.x - x, p.y - y) === p.key && a.canvas.key(p.x - x, p.y - y) !== b.canvas.key(p.x - x, p.y - y))};
}
