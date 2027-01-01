/* Valida a definição declarativa de uma missão. Só dados: nenhum texto daqui é executado.
   Campo desconhecido é erro, para uma regra escrita errada não passar calada. */
import {hasExactKeys, isId, isPlainObject} from './common.js';

export const STEP_TYPES = ['dialogue', 'inspect', 'collect', 'interact'];
const MAX_STEPS = 32, MAX_TARGETS = 8, MAX_TEXT = 160;
const KEYS = ['schemaVersion', 'id', 'revision', 'destinationId', 'title', 'giverId', 'availability', 'repeatPolicy', 'accept', 'steps', 'claim', 'reward'];
const STEP_KEYS = ['id', 'type', 'policy', 'targets', 'mapId', 'requires', 'text'];

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= MAX_TEXT;
}
function isContact(value) {
  return hasExactKeys(value, ['targetId', 'mapId']) && isId(value.targetId) && isId(value.mapId);
}

/* Devolve {ok, errors}. Cada erro diz onde está o problema. */
export function validateDefinition(definition) {
  const errors = [];
  const need = (condition, message) => { if (!condition) errors.push(message); return condition; };
  if (!need(isPlainObject(definition), 'definition: precisa ser um objeto')) return {ok: false, errors};
  if (!need(hasExactKeys(definition, KEYS), 'definition: campos esperados: ' + KEYS.join(', '))) return {ok: false, errors};

  need(definition.schemaVersion === 1, 'schemaVersion: só a versão 1 é conhecida');
  need(isId(definition.id), 'id: ID inválido');
  need(Number.isSafeInteger(definition.revision) && definition.revision >= 1, 'revision: inteiro a partir de 1');
  need(isId(definition.destinationId), 'destinationId: ID inválido');
  need(isText(definition.title), 'title: texto vazio ou longo demais');
  need(isId(definition.giverId), 'giverId: ID inválido');
  need(hasExactKeys(definition.availability, ['type']) && definition.availability.type === 'always', 'availability: só {"type":"always"} é aceito nesta versão');
  need(definition.repeatPolicy === 'once', 'repeatPolicy: só "once" é aceito nesta versão');
  if (need(isContact(definition.accept), 'accept: precisa de targetId e mapId')) {
    need(definition.accept.targetId === definition.giverId, 'accept.targetId: precisa ser o giverId');
  }
  need(isContact(definition.claim), 'claim: precisa de targetId e mapId');
  need(hasExactKeys(definition.reward, ['id', 'kind', 'itemId']) && isId(definition.reward.id) && isId(definition.reward.itemId) &&
    definition.reward.kind === 'decorationUnlock', 'reward: precisa de id, itemId e kind "decorationUnlock"');

  if (!need(Array.isArray(definition.steps) && definition.steps.length > 0 && definition.steps.length <= MAX_STEPS, 'steps: lista de 1 a ' + MAX_STEPS + ' etapas')) {
    return {ok: false, errors};
  }
  /* Uma etapa só pode depender das que vêm antes na lista: isso impede ciclo e etapa impossível. */
  const before = new Set();
  definition.steps.forEach((step, index) => {
    const at = 'steps[' + index + ']';
    if (!need(hasExactKeys(step, STEP_KEYS), at + ': campos esperados: ' + STEP_KEYS.join(', '))) return;
    need(isId(step.id) && !before.has(step.id), at + '.id: inválido ou repetido');
    need(STEP_TYPES.includes(step.type), at + '.type: desconhecido');
    need(step.policy === 'any', at + '.policy: só "any" é aceito; para exigir todos, use uma etapa por alvo');
    need(Array.isArray(step.targets) && step.targets.length > 0 && step.targets.length <= MAX_TARGETS &&
      step.targets.every(isId) && new Set(step.targets).size === step.targets.length, at + '.targets: lista de IDs sem repetição');
    need(isId(step.mapId), at + '.mapId: ID inválido');
    need(Array.isArray(step.requires) && step.requires.every((id) => before.has(id)) &&
      new Set(step.requires).size === step.requires.length, at + '.requires: só etapas anteriores, sem repetição');
    need(isText(step.text), at + '.text: texto vazio ou longo demais');
    before.add(step.id);
  });
  return {ok: errors.length === 0, errors};
}
