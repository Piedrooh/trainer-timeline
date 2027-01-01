/* Lê um mundo do disco. Os caminhos de dentro do arquivo são relativos a ele e não podem sair da pasta. */
import {readFileSync} from 'node:fs';
import {dirname, isAbsolute, relative, resolve} from 'node:path';

export class LoadError extends Error {}

export function readJson(file) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch (e) { throw new LoadError('não deu para ler ' + file + ' (' + e.code + ')'); }
  try { return JSON.parse(text); } catch (e) { throw new LoadError(file + ' não é JSON válido: ' + e.message); }
}

export function loadWorld(file) {
  const root = dirname(resolve(file));
  const world = readJson(file);
  const side = (name) => {
    if (typeof name !== 'string') throw new LoadError(file + ': art e maps precisam ser nomes de arquivo');
    const path = resolve(root, name);
    const rel = relative(root, path);
    if (isAbsolute(name) || rel.startsWith('..') || isAbsolute(rel)) throw new LoadError(name + ' fica fora da pasta do mundo');
    return readJson(path);
  };
  if (!Array.isArray(world?.maps)) throw new LoadError(file + ' não é um arquivo de mundo: falta maps');
  return {world, art: side(world.art), maps: world.maps.map(side), ...(world.story === undefined ? {} : {story: storyFrom(side(world.story))})};
}

/* Missões de fora: uma definição do D01, um catálogo da STORY-B, ou uma lista. Fica só o que o mapa precisa saber. */
export function questsFrom(doc) {
  const list = Array.isArray(doc) ? doc : Array.isArray(doc?.quests) ? doc.quests : [doc];
  return list.map((q) => {
    if (!q?.accept || !q.claim || !Array.isArray(q.steps)) throw new LoadError('missão sem accept, steps ou claim');
    const contact = ({targetId, mapId}) => ({targetId, mapId});
    return {id: q.id, ...(q.setsFlags?.length ? {setsFlags: q.setsFlags} : {}), ...(q.requires?.quests?.length || q.requires?.flags?.length ? {requires: q.requires} : {}),
      accept: contact(q.accept), claim: contact(q.claim), steps: q.steps.map(({id, type, mapId, targets, requires}) => ({id, type, mapId, targets, requires: requires ?? []}))};
  });
}

/* A história: o arquivo no nosso formato, ou o catálogo da STORY-B com a tabela requirements da STORY-C ao lado.
   No catálogo, o que abre um capítulo abre também as missões dele. */
export function storyFrom(doc, requirements = doc?.requirements) {
  if (doc?.format === 'ranger-field-story') return doc;
  if (!Array.isArray(doc?.quests) || !requirements) throw new LoadError('a história precisa de quests e requirements');
  const opens = new Map((doc.chapters ?? []).map((c) => [c.id, c.requires]));
  const quests = doc.quests.map((q) => {
    const [own, chapter] = [q?.requires, opens.get(q?.chapterId)];
    const both = (k) => [...new Set([...(own?.[k] ?? []), ...(chapter?.[k] ?? [])])];
    return {...q, requires: {quests: both('quests'), flags: both('flags')}};
  });
  return {format: 'ranger-field-story', formatVersion: 1, flags: doc.flags ?? [], quests: questsFrom(quests), requirements};
}

/* O mesmo mundo com outra história. As missões passam a vir só dela. */
export function withStory(bundle, doc) {
  const {quests, ...world} = bundle.world;
  return {...bundle, world, story: storyFrom(doc)};
}
