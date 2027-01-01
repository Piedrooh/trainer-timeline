/* Regressões do guarda de abandono: mesma execução, outra aba termina as etapas antes da confirmação. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {scene,tab,flush} from './cena.js';

const QUEST='side-ronda';
const complete = (s) => { s.world.goTo('lampiao'); return s.host.worldFact({type:'interact',targetId:'lampiao'}); };
const raw = (s) => s.storage.map.get(s.key2());
async function pair() {
  const a=scene(); await a.talk('npc-guarda','Eu ajudo');
  const b=tab(a); return {a,b};
}

test('a outra aba termina as etapas, sem sync: abandonar pelo diário recusa sem gravar', async () => {
  const {a,b}=await pair(), row=a.row(QUEST);
  assert.equal(row.rewardClaimable,false);
  assert.equal((await complete(b)).ok,true);
  const saved=raw(a);
  assert.equal(a.row(QUEST).rewardClaimable,false);
  assert.deepEqual(await a.host.command({...row,type:'abandon'}),{ok:false,reason:'not-eligible',effects:[]});
  assert.equal(raw(a),saved);
  assert.equal(a.row(QUEST).rewardClaimable,true);
  a.host.destroy(); b.host.destroy();
});

test('outra aba termina enquanto o comando de abandono espera a trava: recusa dentro dela', async () => {
  const {a,b}=await pair(), row=a.row(QUEST);
  const finish=complete(b), abandon=a.host.command({...row,type:'abandon'});
  assert.equal(a.host.status().busy,true,'a tentativa entrou na espera antes da gravação');
  assert.equal((await finish).ok,true);
  const result=await abandon;
  assert.equal(result.ok,false); assert.equal(result.reason,'not-eligible'); assert.deepEqual(result.effects,[]);
  assert.equal(a.row(QUEST).rewardClaimable,true);
  assert.equal(a.saved().ledger.length,0);
  assert.equal(a.saved().quests.find((q)=>q.questId===QUEST).runs.at(-1).phase,'accepted');
  assert.equal(a.saved().quests.find((q)=>q.questId===QUEST).runs.at(-1).progress.length,1);
  a.host.destroy(); b.host.destroy();
});

test('mesma disputa pelo callback de uma D03 antiga: não perde progresso nem prêmio', async () => {
  const {a,b}=await pair();
  assert.equal(a.host.status().questId,QUEST);
  const finish=complete(b); a.ui.onIntent({type:'abandon',targetId:QUEST});
  assert.equal(a.host.status().busy,true);
  assert.equal((await finish).ok,true); await flush();
  assert.equal(a.last().ok,false);assert.equal(a.last().reason,'not-eligible');assert.deepEqual(a.last().effects,[]);
  assert.equal(a.row(QUEST).rewardClaimable,true);
  assert.equal(a.saved().ledger.length,0);
  await a.talk('npc-guarda','Receber'); assert.equal(a.row(QUEST).status,'completed'); assert.equal(a.saved().ledger.length,2);
  a.host.destroy(); b.host.destroy();
});

test('abandonar normalmente e abandonar missão pausada continua permitido', async () => {
  const {a,b}=await pair();assert.equal((await a.command('abandon',QUEST)).ok,true);
  await a.talk('npc-guarda','Eu ajudo');assert.equal((await a.command('pause',QUEST)).ok,true);
  assert.equal((await a.command('abandon',QUEST)).ok,true);
  a.host.destroy();b.host.destroy();
});
