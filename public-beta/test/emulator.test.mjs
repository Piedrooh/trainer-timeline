import test, {before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/firestore';
import {firestoreTransport,createPlayerRepository,ConflictError} from '../src/repository.mjs';
import {mutation,tombstone} from '../src/schema.mjs';

if(!process.env.FIRESTORE_EMULATOR_HOST)throw new Error('Only a local emulator may run these tests.');
if(!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST))throw new Error('Nonlocal emulator forbidden.');
const projectId='demo-pokeranch-beta-config';
let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await fs.readFile(new URL('../firestore.beta.rules',import.meta.url),'utf8')}});});
beforeEach(async()=>env.clearFirestore());
after(async()=>env?.cleanup());
const card={gameId:'violet',trainerName:'Trainer',displayOrder:1,notes:''};
const pokemon={cardId:'c1',dex:1,form:'',shiny:false,nickname:'Test',nature:'Hardy',home:'campo',active:true};
const state={home:'campo',area:'campo',energy:78,social:60,curiosity:80,comfort:82,affinity:20,mood:'calm',last:1,nextTrip:2,visitUntil:0,legReady:0,routine:'idle',target:null,plays:0,lastPlay:0,xp:0,wins:0,losses:0,lastTouch:0,lastEmotion:0,lastEvent:'',position:null};
const raw=(data,revision=1,deleted=false)=>({schemaVersion:1,revision,mutationId:crypto.randomUUID(),deleted,data,updatedAt:sdk.serverTimestamp()});
const ref=(db,uid,k,id)=>sdk.doc(db,'players_v1',uid,k,id);
const uidDb=uid=>env.authenticatedContext(uid).firestore();
const storage=()=>{let m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const create=(uid,db)=>createPlayerRepository({auth:{currentUser:{uid}},transport:firestoreTransport(db,sdk),storage:storage()});
test('own CRUD permitted; other user, anonymous, root collection and legacy collections denied',async()=>{
  const a=uidDb('alice'),b=uidDb('bob'),g=env.unauthenticatedContext().firestore();
  await assertSucceeds(sdk.setDoc(ref(a,'alice','cards','c1'),raw(card)));
  await assertSucceeds(sdk.setDoc(ref(b,'bob','cards','c1'),raw({...card,trainerName:'Bob'})));
  await assertSucceeds(sdk.getDoc(ref(a,'alice','cards','c1')));
  await assertSucceeds(sdk.getDocs(sdk.collection(a,'players_v1','alice','cards')));
  await assertFails(sdk.getDoc(ref(b,'alice','cards','c1')));
  await assertFails(sdk.getDocs(sdk.collection(b,'players_v1','alice','cards')));
  await assertFails(sdk.setDoc(ref(b,'alice','cards','c1'),raw(card,2)));
  await assertFails(sdk.deleteDoc(ref(b,'alice','cards','c1')));
  await assertFails(sdk.setDoc(ref(g,'alice','cards','c1'),raw(card)));
  await assertFails(sdk.getDoc(ref(g,'alice','cards','c1')));
  await assertFails(sdk.getDocs(sdk.collection(a,'players_v1')));
  await assertFails(sdk.getDocs(sdk.collection(a,'time')));
  await assertFails(sdk.setDoc(ref(a,'alice','admin','x'),raw(card)));
});
test('reject unexpected fields, invalid Nature/score, forged timestamp, stale revision and raw deletion',async()=>{
  const a=uidDb('alice');
  await assertFails(sdk.setDoc(ref(a,'alice','pokemon','p1'),raw({...pokemon,nature:'fake'})));
  await assertFails(sdk.setDoc(ref(a,'alice','pokemon','p1'),raw({...pokemon,owner:'bob'})));
  await assertFails(sdk.setDoc(ref(a,'alice','state','p1'),raw({...state,energy:101})));
  await assertFails(sdk.setDoc(ref(a,'alice','state','p1'),raw({...state,position:{area:'dojo',x:1,y:1,d:0}})));
  await assertFails(sdk.setDoc(ref(a,'alice','cards','c1'),{...raw(card),updatedAt:sdk.Timestamp.fromMillis(1)}));
  await assertFails(sdk.setDoc(ref(a,'alice','cards','c1'),raw(card,2)));
  await assertFails(sdk.setDoc(ref(a,'alice','cards','c1'),raw({},1,true)));
  await assertSucceeds(sdk.setDoc(ref(a,'alice','pokemon','p1'),raw(pokemon)));
  await assertSucceeds(sdk.setDoc(ref(a,'alice','state','p1'),raw(state)));
  await assertFails(sdk.setDoc(ref(a,'alice','pokemon','p1'),raw(pokemon,1)));
  await assertFails(sdk.deleteDoc(ref(a,'alice','pokemon','p1')));
  await assertSucceeds(sdk.setDoc(ref(a,'alice','pokemon','p1'),raw({},2,true)));
});
test('real transaction with two devices detects conflict and never overwrites current data',async()=>{
  const a=create('alice',uidDb('alice')),b=create('alice',uidDb('alice'));
  const op=mutation('cards','c1',card,0);await a.enqueue(op);assert.equal((await a.flush()).status,'synced');
  await a.enqueue(mutation('cards','c1',{...card,notes:'pc'},1));await b.enqueue(mutation('cards','c1',{...card,notes:'android'},1));
  const results=await Promise.all([a.flush(),b.flush()]);assert.deepEqual(results.map(x=>x.status).sort(),['conflict','synced']);
  assert.equal((await a.get('cards','c1')).revision,2);
});
test('Dojo append-only; repeat same event is idempotent; cross-account denied',async()=>{
  const db=uidDb('alice'),repo=create('alice',db),tr=firestoreTransport(db,sdk),d={winner:'p1',loser:'p2',time:1,rounds:4},op=mutation('dojo','match1',d);
  await repo.enqueue(op);await repo.flush();const same=await tr.commit('alice',op);assert.equal(same.duplicate,true);
  await assert.rejects(tr.commit('alice',{...op,data:{...d,rounds:5}}),ConflictError);
  await assertFails(sdk.setDoc(ref(db,'alice','dojo','match1'),raw(d,2)));
  await assertFails(sdk.getDoc(ref(uidDb('bob'),'alice','dojo','match1')));
});
test('305 records paginated without cap; own list and tombstone revision retained',async()=>{
  const db=uidDb('alice'),repo=create('alice',db);
  await env.withSecurityRulesDisabled(async c=>{const admin=c.firestore(),batch=sdk.writeBatch(admin);
    for(let i=0;i<305;i++)batch.set(ref(admin,'alice','pokemon','p'+String(i).padStart(3,'0')),raw(pokemon));await batch.commit();});
  assert.equal((await repo.list('pokemon',{pageSize:100})).length,305);
  await repo.enqueue(tombstone('pokemon','p000',1));assert.equal((await repo.flush()).status,'synced');
  assert.equal((await repo.list('pokemon')).length,304);
  assert.equal((await repo.list('pokemon',{includeDeleted:true})).length,305);
  assert.equal((await repo.get('pokemon','p000')).revision,2);
});
test('onboarding two authenticated accounts starts with independent empty cards and rosters',async()=>{
  const {loadPlayer,createProfile,createTrainerCard,registerPokemon}=await import('../src/player-service.mjs');
  const a=create('alice',uidDb('alice')),b=create('bob',uidDb('bob'));
  assert.equal((await loadPlayer(a)).status,'new');assert.equal((await loadPlayer(b)).status,'new');
  await createProfile(a,{displayName:'Alice',ranchName:'Rancho A',trainerSprite:'default'});
  await createProfile(b,{displayName:'Bob',ranchName:'Rancho B',trainerSprite:'default'});
  const c=await createTrainerCard(a,card);assert.equal(c.status,'synced');
  const p=await registerPokemon(a,{...pokemon,cardId:c.id});assert.equal(p.status,'synced');
  await a.enqueue(mutation('state',p.id,state));await a.flush();
  const A=await loadPlayer(a),B=await loadPlayer(b);
  assert.equal(A.cards.length,1);assert.equal(A.pokemon.length,1);assert.equal(A.ranch.residents[p.id].energy,78);
  assert.equal(B.cards.length,0);assert.equal(B.pokemon.length,0);
  await assert.rejects(registerPokemon(b,{...pokemon,cardId:c.id}),/Card não pertence/);
});
test('position follows the size of each map; new engine fields and the companion record validated',async()=>{
  const a=uidDb('alice'),b=uidDb('bob');let i=0;
  const put=(area,x,y,extra={})=>sdk.setDoc(ref(a,'alice','state','s'+i++),raw({...state,home:area,area,position:{area,x,y,d:0},...extra}));
  for(const [area,x,y] of [['lago',1536,560],['celeiro',704,576],['montanha',704,512],['campo',704,416]]){
    await assertSucceeds(put(area,x,y));await assertFails(put(area,x+1,y));await assertFails(put(area,x,y+1));await assertFails(put(area,-1,y));
  }
  await assertSucceeds(put('campo',1,1,{target:'lago',routine:'return',visitUntil:9,legReady:9,plays:3,lastPlay:9}));
  for(const x of [{target:'x'},{routine:'x'},{plays:1.5},{plays:-1},{visitUntil:-1},{legReady:'1'},{lastPlay:null}])await assertFails(put('campo',1,1,x));
  const {plays,...missing}=state;await assertFails(sdk.setDoc(ref(a,'alice','state','m'),raw(missing)));
  await assertFails(sdk.setDoc(ref(a,'alice','ranch','other'),raw({follow:''})));
  await assertFails(sdk.setDoc(ref(a,'alice','ranch','main'),raw({follow:'a/b'})));
  await assertSucceeds(sdk.setDoc(ref(a,'alice','ranch','main'),raw({follow:'p1'})));
  await assertFails(sdk.getDoc(ref(b,'alice','ranch','main')));
  await assertSucceeds(sdk.setDoc(ref(a,'alice','ranch','main'),raw({follow:''},2)));
  await assertFails(sdk.setDoc(ref(a,'alice','ranch','main'),raw({},3,true)));
});
