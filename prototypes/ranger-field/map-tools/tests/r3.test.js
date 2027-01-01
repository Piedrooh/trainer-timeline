/* Regressões da R3: requisito de porta que se contradiz. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateWorld, withStory} from '../index.js';
import {openStudy} from '../src/study.js';
import {contradiction} from '../src/story.js';
import {codesOf, fresh} from './helpers.js';

let study = null;
let why = false;
try { study = await openStudy(); } catch (e) { why = 'módulos fora de alcance: ' + e.message.split('\n')[0]; }
const opt = {skip: why};
const STORY = JSON.parse(readFileSync(new URL('../fixtures/mundo-prova/historia-prova.json', import.meta.url), 'utf8'));
const check = (list) => validateWorld(withStory(fresh(), {...structuredClone(STORY), requirements: {'achar-concha': list}}));
const STATUS = ['locked', 'available', 'accepted', 'active', 'paused', 'rewardPending', 'completed', 'abandoned'];
const quest = {questId: 'concha-perdida'};
const step = {...quest, stepId: 'achar-concha'};
const flag = {flagId: 'concha-devolvida'};
const no = (c) => ({...c, not: true});

test('o caso da revisão: a mesma etapa com e sem not reprova, e diz qual é', () => {
  const r = check([step, no(step)]);
  assert.equal(r.ok, false);
  assert.deepEqual(r.findings.map((f) => [f.code, f.where]), [['requirement-impossible', 'requirements.achar-concha']]);
  assert.match(r.findings[0].message, /etapa concha-perdida\/achar-concha pedida com e sem not/);
});

test('flag, missão e etapa: em qualquer ordem, perto ou longe', () => {
  for (const c of [flag, quest, step]) for (const list of [[c, no(c)], [no(c), c], [c, {...quest, status: ['active']}, no(c)]]) assert.deepEqual(codesOf(check(list)), ['requirement-impossible'], JSON.stringify(list));
});

test('estados da mesma missão precisam ter um em comum', () => {
  const at = (...status) => ({...quest, status});
  for (const list of [[at('active'), at('completed')], [at('active'), no(at('active'))], [at('active', 'paused'), no(at('paused', 'active', 'locked'))], [at('active', 'paused'), at('paused', 'locked'), at('locked', 'active')], [no(at(...STATUS))]]) {
    assert.deepEqual(codesOf(check(list)), ['requirement-impossible'], JSON.stringify(list));
  }
  for (const list of [[at('active', 'paused'), at('paused', 'locked')], [at('active', 'paused'), no(at('paused'))], [no(at('active')), no(at('paused'))], [at('active'), at('active')]]) assert.equal(contradiction(list), null, JSON.stringify(list));
});

test('negação que vale continua valendo, e coisas diferentes não se misturam', () => {
  assert.deepEqual(codesOf(check([step, no(flag)])), []);
  assert.deepEqual(codesOf(check([step, no({questId: 'segunda-concha', stepId: 'achar-concha'})])), [], 'mesmo nome de etapa, outra missão');
  assert.deepEqual(codesOf(check([{...quest, status: ['accepted', 'active']}, {questId: 'segunda-concha', status: ['locked']}])), [], 'estados de missões diferentes');
  assert.deepEqual(codesOf(check([step, step])), [], 'repetida, sem negar');
  /* Com ID errado, o erro é o ID. */
  assert.deepEqual(codesOf(check([{flagId: 'nada'}, no({flagId: 'nada'})])), ['requirement-ref']);
});

test('STORY-C de verdade: o que o validador recusa nunca abre, em nenhum estado', opt, () => {
  const catalog = {...study.s.catalog};
  const [id, other] = [catalog.quests[0].id, catalog.quests[0].steps[0].id];
  const [q, s, f] = [{questId: id}, {questId: id, stepId: other}, {flagId: catalog.flags[0]}];
  const singles = [f, q, s, ...STATUS.map((x) => ({...q, status: [x]})), {...q, status: ['accepted', 'active']}, {...q, status: ['active', 'completed']}].flatMap((c) => [c, no(c)]);
  /* Todo estado imaginável de uma missão, uma etapa e uma flag, mesmo os que o motor nunca produz. */
  const views = STATUS.flatMap((status) => [0, 1].flatMap((completions) => ['done', 'open'].flatMap((done) => [[], [f.flagId]].map((flags) => ({flags, quests: [{id, status, completions, steps: [{id: other, status: done}]}]})))));
  const opens = (list) => { const script = study.s.createScript(catalog, {content: {quests: {}, idle: {}}, requirements: {porta: list}}); assert.deepEqual(script.errors, []); return views.some((v) => script.opens(v, 'porta')); };
  let refused = 0;
  const missed = [];
  for (const a of singles) for (const b of singles) {
    const list = [a, b];
    if (contradiction(list)) { refused++; assert.equal(opens(list), false, JSON.stringify(list)); } else if (!opens(list)) missed.push(list);
  }
  assert.ok(refused > 100, String(refused));
  /* O que escapa, de propósito: etapa feita junto com missão largada, que a STORY-C não conta como feita. */
  assert.ok(missed.length > 0);
  for (const list of missed) assert.ok(list.some((c) => c.stepId && !c.not) && list.some((c) => c.status?.join() === 'abandoned' && !c.not), JSON.stringify(list));
});
