// Mesmo padrão de public-beta/test/emulator.test.mjs: só roda no emulador local, com contas sintéticas.
import test, {before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/firestore';
import {composeRules} from '../compose.mjs';
import {newCode,slotId} from '../showcase.mjs';

if(!process.env.FIRESTORE_EMULATOR_HOST)throw new Error('Only a local emulator may run these tests.');
if(!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST))throw new Error('Nonlocal emulator forbidden.');
const projectId='demo-pokeranch-beta-config';
let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await composeRules()}});});
beforeEach(async()=>env.clearFirestore());
after(async()=>env?.cleanup());

const pub={nickname:'Teste',dex:1,form:'',nature:'Hardy',home:'campo'};
const db=uid=>env.authenticatedContext(uid).firestore();
const anon=()=>env.unauthenticatedContext().firestore();
const key=(d,uid)=>sdk.doc(d,'visit_keys_v1',uid);
const owner=(d,c)=>sdk.doc(d,'visit_owners_v1',c);
const visit=(d,c)=>sdk.doc(d,'visits_v1',c);
const residents=(d,c)=>sdk.collection(d,'visits_v1',c,'residents');
const slot=(d,c,s)=>sdk.doc(d,'visits_v1',c,'residents',s);
const list=(d,c,n=24)=>sdk.getDocs(sdk.query(residents(d,c),sdk.limit(n)));
const admin=f=>env.withSecurityRulesDisabled(c=>f(c.firestore()));
function claim(d,uid,code){
  const b=sdk.writeBatch(d);b.set(key(d,uid),{code,rotatedAt:sdk.serverTimestamp()});b.set(owner(d,code),{uid});return b.commit();
}
function publish(d,code,l=[pub]){
  const b=sdk.writeBatch(d);b.set(visit(d,code),{schemaVersion:1});l.forEach((r,i)=>b.set(slot(d,code,slotId(i)),r));return b.commit();
}
function rotate(d,uid,from,to,close=true){
  const b=sdk.writeBatch(d);if(close)b.delete(visit(d,from));b.set(key(d,uid),{code:to,rotatedAt:sdk.serverTimestamp()});b.set(owner(d,to),{uid});return b.commit();
}
async function open(uid,l){const d=db(uid),code=newCode();await assertSucceeds(claim(d,uid,code));await assertSucceeds(publish(d,code,l));return {d,code};}

test('visitor with the code only looks; anonymous denied; private space still closed',async()=>{
  const {code}=await open('alice'),b=db('bob');
  await assertSucceeds(sdk.getDoc(visit(b,code)));
  const got=await assertSucceeds(list(b,code));assert.deepEqual(got.docs.map(x=>x.data()),[pub]);
  await assertFails(sdk.setDoc(slot(b,code,'00'),pub));await assertFails(sdk.setDoc(slot(b,code,'01'),pub));
  await assertFails(sdk.updateDoc(slot(b,code,'00'),{nickname:'Bob'}));await assertFails(sdk.deleteDoc(slot(b,code,'00')));
  await assertFails(sdk.deleteDoc(visit(b,code)));await assertFails(sdk.setDoc(visit(b,code),{schemaVersion:1}));
  await assertFails(sdk.getDoc(visit(anon(),code)));await assertFails(list(anon(),code));
  for(const k of ['profile','cards','pokemon','state','bonds','dojo'])await assertFails(sdk.getDocs(sdk.collection(b,'players_v1','alice',k)));
});
test('no enumeration: codes, owners, keys, blocks and collection group cannot be listed; owner never readable',async()=>{
  const {d,code}=await open('alice'),b=db('bob');
  for(const c of ['visits_v1','visit_owners_v1','visit_keys_v1','visit_blocks_v1'])for(const x of [b,d])await assertFails(sdk.getDocs(sdk.query(sdk.collection(x,c),sdk.limit(1))));
  await assertFails(sdk.getDocs(sdk.query(sdk.collectionGroup(b,'residents'),sdk.limit(1))));
  await assertFails(sdk.getDoc(owner(b,code)));await assertFails(sdk.getDoc(owner(d,code)));
  await assertFails(sdk.getDoc(key(b,'alice')));await assertSucceeds(sdk.getDoc(key(d,'alice')));
  await assertFails(sdk.getDocs(residents(b,code)));await assertFails(list(b,code,25));
});
test('unknown, closed and blocked ranches give the same refusal',async()=>{
  const b=db('bob'),{d,code}=await open('alice'),x=await open('carol');
  await assertSucceeds(sdk.deleteDoc(visit(d,code)));
  await admin(a=>sdk.setDoc(sdk.doc(a,'visit_blocks_v1','carol'),{}));
  for(const c of [newCode(),code,x.code]){
    const e=await assertFails(sdk.getDoc(visit(b,c)));assert.equal(e.code,'permission-denied');
    await assertFails(list(b,c));await assertFails(sdk.getDoc(slot(b,c,'00')));
  }
  await assertSucceeds(sdk.setDoc(visit(d,code),{schemaVersion:1}));await assertSucceeds(sdk.getDoc(visit(b,code)));
  await assertFails(sdk.setDoc(slot(x.d,x.code,'00'),pub));await assertFails(sdk.deleteDoc(sdk.doc(x.d,'visit_blocks_v1','carol')));
});
test('another account cannot take, reuse or publish under a code it does not own',async()=>{
  const {d,code}=await open('alice'),b=db('bob');
  await assertFails(claim(b,'bob',code));
  await assertFails(sdk.setDoc(key(b,'bob'),{code,rotatedAt:sdk.serverTimestamp()}));
  await assertFails(sdk.setDoc(owner(b,code),{uid:'bob'}));await assertFails(sdk.setDoc(owner(b,newCode()),{uid:'bob'}));
  await assertFails(claim(b,'alice',newCode()));
  await assertFails(sdk.deleteDoc(owner(d,code)));await assertFails(sdk.deleteDoc(key(d,'alice')));
  await assertSucceeds(sdk.deleteDoc(visit(d,code)));await assertFails(claim(b,'bob',code));
});
test('new code closes the old ranch in the same write, and only after the wait',async()=>{
  const {d,code}=await open('alice'),b=db('bob'),next=newCode();
  await assertFails(rotate(d,'alice',code,next));
  await admin(a=>sdk.updateDoc(key(a,'alice'),{rotatedAt:sdk.Timestamp.fromMillis(Date.now()-11*60000)}));
  await assertFails(rotate(d,'alice',code,next,false));
  await assertSucceeds(rotate(d,'alice',code,next));await assertSucceeds(publish(d,next));
  await assertFails(sdk.getDoc(visit(b,code)));await assertSucceeds(sdk.getDoc(visit(b,next)));
  await assertFails(sdk.setDoc(visit(d,code),{schemaVersion:1}));
});
test('only the five fields, valid values and 24 slots are accepted',async()=>{
  const {d,code}=await open('alice',Array(24).fill(pub));
  assert.equal((await assertSucceeds(list(db('bob'),code))).size,24);
  for(const s of ['24','99','0','000','a'])await assertFails(sdk.setDoc(slot(d,code,s),pub));
  for(const x of [{uid:'alice'},{email:'a@example.test'},{notes:'x'},{shiny:true},{nickname:'a'.repeat(17)},{nickname:'<b>'},{nickname:'a\n<b>'},{nickname:'http://a'},{nickname:'@a'},{nickname:7},
    {dex:0},{dex:1.5},{dex:'1'},{form:'../x'},{form:'x'.repeat(21)},{nature:'x'},{home:'x'}])await assertFails(sdk.setDoc(slot(d,code,'00'),{...pub,...x}));
  const {home,...missing}=pub;await assertFails(sdk.setDoc(slot(d,code,'00'),missing));
  for(const x of [{nickname:''},{nickname:'Zé'},{form:'0001'},{form:'cloaked'},{home:'lago'}])await assertSucceeds(sdk.setDoc(slot(d,code,'00'),{...pub,...x}));
  await assertFails(sdk.setDoc(visit(d,code),{schemaVersion:1,name:'x'}));
});
