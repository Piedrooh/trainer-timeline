import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuestSession, nextRunSnapshot} from '../index.js';
import {A, FACT, FAROL, FULL, send} from './helpers.js';

const fresh = () => createQuestSession({definition: FAROL, ...A});
const play = (session, facts) => facts.map((fact) => {
  const result = send(session, fact);
  assert.equal(result.ok, true, fact + ': ' + result.reason);
  return result;
});
const stepsOf = (session) => Object.fromEntries(session.view().steps.map((s) => [s.id, s.status]));
/* recusa com o motivo esperado, sem efeito e sem mexer em nada */
function refused(session, fact, reason, over) {
  const before = session.snapshot();
  assert.deepEqual(send(session, fact, over), {ok: false, reason, effects: []});
  assert.deepEqual(session.snapshot(), before);
}

test('missão nova: disponível, tudo trancado, nada a receber', () => {
  const session = fresh();
  assert.deepEqual(session.view(), {
    status: 'available',
    steps: FAROL.steps.map(({id, text}) => ({id, status: 'locked', text})),
    rewardClaimable: false,
    rewardClaimed: false
  });
});

test('caminho completo, com status e efeitos de cada passo', () => {
  const session = fresh(), mark = {questId: 'ilha-farol', runId: A.runId}, seen = [];
  for (const fact of FULL) seen.push([fact, play(session, [fact])[0].effects, session.view().status]);
  const done = (stepId, targetId) => ({type: 'stepCompleted', stepId, targetId, ...mark});
  assert.deepEqual(seen, [
    ['accept', [{type: 'questAccepted', ...mark}], 'accepted'],
    ['pista', [done('pista', 'npc-pescador')], 'active'],
    ['pecaA', [done('peca-a', 'caixa-praia')], 'active'],
    ['litoral', [done('peca-b', 'componente-litoral')], 'active'],
    ['restaurar', [done('restaurar', 'mecanismo-farol')], 'active'],
    ['relato', [done('relato', 'npc-pesquisador'), {type: 'objectivesComplete', ...mark}], 'rewardPending'],
    ['claim', [{type: 'rewardGranted', rewardId: 'recompensa-farol-v1', kind: 'decorationUnlock', itemId: 'luminaria-maritima', ...mark}, {type: 'questCompleted', ...mark}], 'completed']
  ]);
  assert.deepEqual(session.snapshot().ledger, [{questId: 'ilha-farol', rewardId: 'recompensa-farol-v1', kind: 'decorationUnlock', itemId: 'luminaria-maritima', runId: A.runId, sequence: 7}]);
});

test('as peças valem em qualquer ordem e por qualquer rota', () => {
  const ends = [];
  for (const pieces of [['pecaA', 'litoral'], ['litoral', 'pecaA'], ['pecaA', 'dive'], ['dive', 'pecaA']]) {
    const session = fresh();
    play(session, ['accept', 'pista', ...pieces, 'restaurar', 'relato', 'claim']);
    ends.push(session.view());
  }
  for (const end of ends) assert.deepEqual(end, ends[0]);
  assert.equal(ends[0].rewardClaimed, true);
});

test('a segunda rota da peça B não dá crédito extra', () => {
  for (const [first, second] of [['litoral', 'dive'], ['dive', 'litoral']]) {
    const session = fresh();
    play(session, ['accept', 'pista', first]);
    refused(session, second, 'step-already-done');
    refused(session, first, 'step-already-done');
  }
});

test('etapas abrem na ordem certa', () => {
  const session = fresh();
  play(session, ['accept']);
  assert.deepEqual(stepsOf(session), {pista: 'available', 'peca-a': 'locked', 'peca-b': 'locked', restaurar: 'locked', relato: 'locked'});
  for (const fact of ['pecaA', 'litoral', 'dive', 'restaurar', 'relato']) refused(session, fact, 'requirements-not-met');
  play(session, ['pista']);
  assert.deepEqual(stepsOf(session), {pista: 'done', 'peca-a': 'available', 'peca-b': 'available', restaurar: 'locked', relato: 'locked'});
  play(session, ['pecaA']);
  refused(session, 'restaurar', 'requirements-not-met');
  play(session, ['dive']);
  assert.equal(stepsOf(session).restaurar, 'available');
  refused(session, 'relato', 'requirements-not-met');
});

test('sem aceitar, nada conta', () => {
  const session = fresh();
  for (const fact of Object.keys(FACT).filter((name) => name !== 'accept')) refused(session, fact, 'not-accepted');
  play(session, ['accept']);
  refused(session, 'accept', 'already-accepted');
});

test('recompensa: só depois do relato, com a pessoa certa, no lugar certo e uma vez', () => {
  const session = fresh();
  play(session, ['accept']);
  for (const fact of ['pista', 'pecaA', 'litoral', 'restaurar', 'relato']) {
    refused(session, 'claim', 'objectives-incomplete');
    play(session, [fact]);
  }
  refused(session, 'claim', 'wrong-target', {targetId: 'npc-pescador'});
  refused(session, 'claim', 'wrong-map', {mapId: 'vila-mares'});
  play(session, ['claim']);
  refused(session, 'claim', 'reward-already-claimed');
  for (const fact of ['accept', 'pista', 'pause', 'resume', 'abandon']) refused(session, fact, 'quest-completed');
  assert.equal(session.snapshot().ledger.length, 1);
});

test('pausar e retomar em qualquer ponto não perde nem avança nada', () => {
  const session = fresh();
  for (const fact of FULL.slice(0, -1)) {
    play(session, [fact]);
    const before = session.view();
    refused(session, 'resume', 'not-paused');
    play(session, ['pause']);
    assert.deepEqual(session.view(), {...before, status: 'paused', rewardClaimable: false});
    refused(session, 'pause', 'already-paused');
    for (const other of ['pista', 'pecaA', 'litoral', 'dive', 'restaurar', 'relato', 'claim']) refused(session, other, 'quest-paused');
    play(session, ['resume']);
    assert.deepEqual(session.view(), before);
  }
  play(session, ['claim']);
});

test('abandonar encerra sem recompensa, mesmo pausada ou com tudo pronto', () => {
  for (const facts of [['accept'], ['accept', 'pista', 'pause'], FULL.slice(0, -1)]) {
    const session = fresh();
    play(session, [...facts, 'abandon']);
    assert.equal(session.view().status, 'abandoned');
    assert.equal(session.view().rewardClaimable, false);
    assert.deepEqual(session.snapshot().ledger, []);
    for (const fact of ['accept', 'pista', 'claim', 'pause', 'resume', 'abandon']) refused(session, fact, 'quest-abandoned');
  }
});

test('depois do abandono, nova execução começa do zero com outro runId', () => {
  const session = fresh();
  play(session, ['accept', 'pista', 'pecaA', 'abandon']);
  const old = session.snapshot(), snapshot = nextRunSnapshot({definition: FAROL, snapshot: old, runId: 'run-a-2'});
  const again = createQuestSession({definition: FAROL, ...A, runId: 'run-a-2', snapshot});
  assert.equal(again.view().status, 'available');
  refused(again, 'accept', 'wrong-run', {runId: A.runId});
  play(again, FULL);
  assert.equal(again.view().rewardClaimed, true);
  assert.throws(() => nextRunSnapshot({definition: FAROL, snapshot: old, runId: A.runId}), {code: 'run-id-reused'});
  assert.throws(() => nextRunSnapshot({definition: FAROL, snapshot: again.snapshot(), runId: 'run-a-3'}), {code: 'run-not-abandoned'});
});
