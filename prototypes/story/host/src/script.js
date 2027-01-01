/* O que a campanha mostra conforme a história: falas, quem está em cada mapa, eventos de entrada e requisitos das portas.
   Só dados, escritos por quem faz a campanha. Este módulo confere os IDs na montagem e responde a partir do view(). */
import {createConditions} from './conditions.js';

/* os nomes vêm do mundo e do mapa: `toString` ou `constructor` não podem achar nada aqui */
const own = (table, key) => (table && Object.hasOwn(table, key) ? table[key] : undefined);

export function createScript(catalog, {content, scenes = {}, zones = {}, requirements = {}}) {
  const {all, pick, check} = createConditions(catalog), errors = [];
  const need = (fine, where) => { if (!fine) errors.push(where); };
  const variants = (table, where, questId) => {
    for (const [id, list] of Object.entries(table ?? {})) {
      if (Array.isArray(list)) list.forEach((variant, i) => need(check(variant.when, questId), where + '.' + id + '[' + i + '].when'));
      else need(false, where + '.' + id + ': precisa ser uma lista de variantes');
    }
  };
  for (const [id, quest] of Object.entries(content.quests)) {
    need(catalog.quests.some((item) => item.id === id), 'content.quests.' + id + ': missão desconhecida');
    variants(quest.talk, 'content.quests.' + id + '.talk', id); variants(quest.look, 'content.quests.' + id + '.look', id);
  }
  variants(content.idle, 'content.idle');
  for (const [mapId, actors] of Object.entries(scenes)) variants(actors, 'scenes.' + mapId);
  for (const [mapId, places] of Object.entries(zones)) for (const [id, zone] of Object.entries(places)) need(check(zone.when), 'zones.' + mapId + '.' + id + '.when');
  for (const [name, when] of Object.entries(requirements)) need(Array.isArray(when) && when.length > 0 && check(when), 'requirements.' + name);
  if (errors.length) return {errors};

  return {
    errors,
    talk: (view, questId, targetId) => pick(view, own(own(content.quests, questId)?.talk, targetId), questId),
    look: (view, questId, targetId) => pick(view, own(own(content.quests, questId)?.look, targetId), questId),
    idle: (view, targetId) => pick(view, own(content.idle, targetId)),
    after(questId, type, stepId) {
      const {accept, claim, steps} = own(content.quests, questId)?.after ?? {};
      return (type === 'accept' ? accept : type === 'claim' ? claim : own(steps, stepId)) ?? null;
    },
    opens: (view, name) => Object.hasOwn(requirements, name) && all(view, requirements[name]),
    /* Quem está neste mapa agora: [{id, present, at}], na ordem da tabela. Função pura do save: entrar de novo, recarregar ou
       perguntar de outro mapa dá a mesma resposta. Sem variante que valha, a pessoa ou o objeto não está lá.
       `at` null = fica onde o mapa já o põe. Quem não está na tabela é assunto só do mapa. */
    scene: (view, mapId) => Object.entries(own(scenes, mapId) ?? {}).map(([id, list]) => { const now = pick(view, list); return {id, present: now !== null, at: now?.at ? {...now.at} : null}; }),
    isHere: (view, mapId, id) => { const list = own(own(scenes, mapId), id); return list === undefined || pick(view, list) !== null; },
    zone: (mapId, zoneId) => own(own(zones, mapId), zoneId) ?? null,
    zoneOpen: (view, zone) => all(view, zone.when)
  };
}
