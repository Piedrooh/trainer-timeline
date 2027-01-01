import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuestSession, validateDefinition} from '../index.js';
import {A, FAROL} from './helpers.js';

test('a fixture O Farol Adormecido é válida e usa os IDs congelados no contrato', () => {
  assert.deepEqual(validateDefinition(FAROL), {ok: true, errors: []});
  assert.equal(FAROL.id, 'ilha-farol');
  assert.equal(FAROL.destinationId, 'ilha-das-mares');
  assert.deepEqual(FAROL.steps.map((s) => [s.id, s.type, s.targets, s.mapId, s.requires]), [
    ['pista', 'dialogue', ['npc-pescador'], 'vila-mares', []],
    ['peca-a', 'inspect', ['caixa-praia'], 'costa-piscinas', ['pista']],
    ['peca-b', 'collect', ['componente-litoral', 'componente-dive'], 'costa-piscinas', ['pista']],
    ['restaurar', 'interact', ['mecanismo-farol'], 'farol-interior', ['peca-a', 'peca-b']],
    ['relato', 'dialogue', ['npc-pesquisador'], 'observatorio-mare', ['restaurar']]
  ]);
  assert.deepEqual(FAROL.accept, {targetId: 'npc-pescador', mapId: 'vila-mares'});
  assert.deepEqual(FAROL.claim, {targetId: 'npc-pesquisador', mapId: 'observatorio-mare'});
  assert.deepEqual(FAROL.reward, {id: 'recompensa-farol-v1', kind: 'decorationUnlock', itemId: 'luminaria-maritima'});
});

const broken = {
  'não é objeto': () => null,
  'campo desconhecido': (d) => { d.script = 'x'; },
  'campo faltando': (d) => { delete d.reward; },
  'versão futura': (d) => { d.schemaVersion = 2; },
  'ID fora do padrão': (d) => { d.id = 'Ilha_Farol'; },
  'quem aceita não é quem dá a missão': (d) => { d.accept.targetId = 'npc-pesquisador'; },
  'repetição não suportada': (d) => { d.repeatPolicy = 'daily'; },
  'disponibilidade não suportada': (d) => { d.availability = {type: 'level'}; },
  'recompensa de outro tipo': (d) => { d.reward.kind = 'coins'; },
  'sem etapas': (d) => { d.steps = []; },
  'etapa repetida': (d) => { d.steps[1].id = 'pista'; },
  'tipo de etapa desconhecido': (d) => { d.steps[0].type = 'battle'; },
  'política não suportada': (d) => { d.steps[2].policy = 'all'; },
  'alvo repetido': (d) => { d.steps[2].targets = ['caixa-praia', 'caixa-praia']; },
  'requisito inexistente': (d) => { d.steps[1].requires = ['nada']; },
  'requisito circular': (d) => { d.steps[0].requires = ['relato']; },
  'texto vazio': (d) => { d.steps[0].text = ' '; }
};
for (const [name, change] of Object.entries(broken)) {
  test('definição recusada: ' + name, () => {
    const copy = structuredClone(FAROL), replaced = change(copy), definition = replaced === undefined ? copy : replaced;
    const result = validateDefinition(definition);
    assert.equal(result.ok, false);
    assert.ok(result.errors.length > 0);
    assert.throws(() => createQuestSession({definition, ...A}), {code: 'invalid-definition'});
  });
}

test('mudar a definição depois de criar a sessão não muda a missão em andamento', () => {
  const definition = structuredClone(FAROL), session = createQuestSession({definition, ...A});
  definition.steps.length = 1;
  definition.reward.itemId = 'outra-coisa';
  assert.equal(session.view().steps.length, 5);
});
