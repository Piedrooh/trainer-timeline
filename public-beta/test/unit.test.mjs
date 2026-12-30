import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerRepository, ConflictError, AuthChangedError } from '../src/repository.mjs';
import { mutation, tombstone, validData, NATURES, AREAS } from '../src/schema.mjs';
import { planV3Import } from '../src/migration.mjs';

const card={gameId:'violet',trainerName:'Teste',displayOrder:1,notes:''};
const resident=id=>({home:'campo',area:'campo',energy:78,social:60,curiosity:80,comfort:82,affinity:20,mood:'calm',last:1,nextTrip:2,xp:0,wins:0,losses:0,lastTouch:0,lastEmotion:0,lastEvent:'',position:null});
const pokemon={cardId:'c1',dex:1,form:'',shiny:false,nickname:'Teste',nature:'Hardy',home:'campo',active:true};
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),map};};
function fake(){
  let docs=new Map(),id=(u,k,i)=>[u,k,i].join('/');
  return {docs,fail:false,
    async get(u,k,i){return structuredClone(docs.get(id(u,k,i))??null);},
    async page(u,k,after,limit){
      const prefix=u+'/'+k+'/',items=[...docs].filter(([x])=>x.startsWith(prefix)).map(([x,record])=>({id:x.slice(prefix.length),record:structuredClone(record)})).sort((a,b)=>a.id.localeCompare(b.id));
      const start=after?items.findIndex(x=>x.id===after)+1:0, page=items.slice(start,start+limit);return {items:page,next:page.length===limit?page.at(-1).id:null};
    },
    async commit(u,op,guard){
      guard();if(this.fail){const e=Error('offline');e.code='unavailable';throw e;}
      const key=id(u,op.kind,op.id),cur=docs.get(key);
      if(cur?.mutationId===op.mutationId)return {revision:cur.revision,duplicate:true};
      if((cur?.revision??0)!==op.expectedRevision)throw new ConflictError(structuredClone(cur));
      const next={schemaVersion:1,revision:op.expectedRevision+1,mutationId:op.mutationId,deleted:op.deleted,data:structuredClone(op.data)};
      docs.set(key,next);return {revision:next.revision};
    }};
}
const setup=(uid='alice',s=storage(),transport=fake())=>{let auth={currentUser:{uid}};return {auth,storage:s,transport,repo:createPlayerRepository({auth,storage:s,transport})};};
test('all Natures, 13 maps, schema rejects unrecognized and excessive values',()=>{
  for(const n of NATURES)for(const home of AREAS)assert(validData('pokemon',{...pokemon,nature:n,home}));
  assert.equal(NATURES.length*AREAS.length,325);
  assert(!validData('pokemon',{...pokemon,nature:'invented'}));assert(!validData('pokemon',{...pokemon,uid:'bob'}));assert(!validData('state',{...resident(),energy:101}));
});
test('isolated account, auth switch stops previous handle, offline queue preserved and replayed',async()=>{
  const a=setup();const op=mutation('cards','c1',card,0);
  await a.repo.enqueue(op);a.transport.fail=true;assert.equal((await a.repo.flush()).status,'paused');
  a.auth.currentUser={uid:'bob'};await assert.rejects(a.repo.flush(),AuthChangedError);
  const b=createPlayerRepository({auth:a.auth,storage:a.storage,transport:a.transport});assert.deepEqual(b.pending(),[]);
  assert.equal(await b.get('cards','c1'),null);
  await b.enqueue(mutation('cards','c1',{...card,trainerName:'Bob'},0));a.transport.fail=false;assert.equal((await b.flush()).status,'synced');
  a.auth.currentUser={uid:'alice'};assert.equal(a.repo.pending().length,1);assert.equal((await a.repo.flush()).status,'synced');
  assert.equal((await a.repo.get('cards','c1')).data.trainerName,'Teste');
  assert.equal(a.transport.docs.size,2);
});
test('cloud conflict is visible and does not discard pending operation',async()=>{
  const a=setup();const b=setup('alice',storage(),a.transport);
  await a.repo.enqueue(mutation('cards','c1',card,0));await a.repo.flush();
  await a.repo.enqueue(mutation('cards','c1',{...card,notes:'PC'},1));
  await b.repo.enqueue(mutation('cards','c1',{...card,notes:'Android'},1));await b.repo.flush();
  const x=await a.repo.flush();assert.equal(x.status,'conflict');assert.equal(x.current.data.notes,'Android');assert.equal(a.repo.pending().length,1);
  await a.repo.discard(x.operation.mutationId);assert.equal(a.repo.pending().length,0);
});
test('retry after acknowledged write but before local queue removal is idempotent',async()=>{
  const a=setup(),op=mutation('cards','c1',card,0);
  await a.repo.enqueue(op);await a.transport.commit('alice',op,()=>{});assert.equal((await a.repo.flush()).status,'synced');
  assert.equal((await a.repo.get('cards','c1')).revision,1);
});
test('tombstone hides deleted documents but retains revision, no 300-item cap',async()=>{
  const a=setup();
  for(let i=0;i<305;i++){const id='p'+String(i).padStart(3,'0');await a.transport.commit('alice',mutation('pokemon',id,pokemon),()=>{});}
  assert.equal((await a.repo.list('pokemon',{pageSize:100})).length,305);
  await a.repo.enqueue(tombstone('pokemon','p001',1));await a.repo.flush();
  assert.equal((await a.repo.list('pokemon')).length,304);
  assert.equal((await a.repo.list('pokemon',{includeDeleted:true})).length,305);
  assert.equal((await a.repo.get('pokemon','p001')).revision,2);
});
test('malformed queue kept intact; no storage write on auth mismatch or invalid mutation',async()=>{
  const a=setup();assert.throws(()=>createPlayerRepository({auth:{},storage:a.storage,transport:a.transport}),AuthChangedError);
  await assert.rejects(a.repo.enqueue(mutation('state','p1',{...resident(),energy:-1})),TypeError);
  a.storage.map.set([...['pokeranch:beta1:outbox:alice']][0],'{broken');
  assert.throws(()=>a.repo.pending(),/preservada/i);
  assert.equal(a.storage.map.get('pokeranch:beta1:outbox:alice'),'{broken');
});
test('migration plans only owned residents, stable IDs, invalid/orphan rows reported without writes',async()=>{
  const snapshot={version:3,residents:{p1:resident(),p2:resident(),stranger:resident(),bad:{energy:101}},bonds:{x:{a:'p2',b:'p1',value:24,last:1,meetings:4},y:{a:'p1',b:'stranger',value:1,last:1,meetings:1}},dojo:[{winner:'p1',loser:'p2',time:4,rounds:4}]};
  const input={sourceUid:'alice',targetUid:'alice',rosterIds:['p1','p2','bad'],snapshot};
  const a=await planV3Import(input),b=await planV3Import(input);assert.deepEqual(a,b);
  assert.equal(a.records.length,4);assert.equal(a.skipped.length,2);assert.equal(a.problems.length,1);
  await assert.rejects(planV3Import({...input,targetUid:'bob'}),/Migração entre contas/);
});

test('first Google account starts empty, separate cards and same species, V3 hydration; no legacy fallback',async()=>{
  const {loadPlayer,createProfile,createTrainerCard,registerPokemon}=await import('../src/player-service.mjs');
  const a=setup(),b=setup('bob',a.storage,a.transport);
  assert.equal((await loadPlayer(a.repo)).status,'new');
  await createProfile(a.repo,{displayName:'Alice',ranchName:'Rancho A',trainerSprite:'default'});
  const c=await createTrainerCard(a.repo,card);
  const p1=await registerPokemon(a.repo,{...pokemon,cardId:c.id});const p2=await registerPokemon(a.repo,{...pokemon,cardId:c.id});
  assert.notEqual(p1.id,p2.id);
  await a.repo.enqueue(mutation('state',p1.id,resident()));await a.repo.flush();
  let data=await loadPlayer(a.repo);assert.equal(data.cards.length,1);assert.equal(data.pokemon.length,2);assert.equal(data.ranch.residents[p1.id].energy,78);
  assert.equal((await loadPlayer(b.repo)).status,'new');
  await createProfile(b.repo,{displayName:'Bob',ranchName:'Rancho B',trainerSprite:'default'});
  await assert.rejects(registerPokemon(b.repo,{...pokemon,cardId:c.id}),/Card não pertence/);
  assert.equal((await loadPlayer(b.repo)).pokemon.length,0);
  const interrupted=setup('interrupted');
  await interrupted.repo.enqueue(mutation('cards','c1',card));await interrupted.repo.flush();
  assert.equal((await loadPlayer(interrupted.repo)).status,'recovery-required');
  await assert.rejects(createProfile(interrupted.repo,{displayName:'x',ranchName:'x',trainerSprite:'default'}),/recuperar/);
});
