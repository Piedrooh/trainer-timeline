import test from 'node:test';
import assert from 'node:assert/strict';
import { newCode, readCode, showCode, slotId, cleanNickname, project, readShowcase, groups, FIELDS } from '../showcase.mjs';
import { composeRules } from '../compose.mjs';
import { NATURES, AREAS } from '../../../src/schema.mjs';

const priv={cardId:'c1',dex:1,form:'',shiny:true,nickname:'Teste',nature:'Hardy',home:'campo',active:true};
const pub={nickname:'Teste',dex:1,form:'',nature:'Hardy',home:'campo'};

test('projection exposes exactly five fields and nothing else from the private record',()=>{
  const [r]=project([{...priv,id:'p-secreto',revision:3,notes:'nota',uid:'alice',email:'a@example.test'}]);
  assert.deepEqual(r,pub);assert.deepEqual(Object.keys(r),[...FIELDS]);
  assert(!/secreto|nota|alice|example|c1|shiny/.test(JSON.stringify(r)));
});
test('every Nature and habitat; inactive, unknown species and bad data left out; hidden nickname',()=>{
  for(const nature of NATURES)for(const home of AREAS)assert.equal(project([{...priv,nature,home}]).length,1);
  assert.equal(project([{...priv,active:false},{...priv,nature:'x'},{...priv,home:'x'},{...priv,dex:0},{...priv,form:'../x'},null]).length,0);
  assert.equal(project([priv],{known:d=>d!==1}).length,0);
  assert.equal(project([priv],{hideNickname:()=>true})[0].nickname,'');
});
test('24 at most, in groups of eight; the private collection is not cut',()=>{
  const all=Array.from({length:78},(_,i)=>({...priv,dex:i+1})),out=project(all);
  assert.equal(out.length,24);assert.equal(all.length,78);
  assert.deepEqual(groups(out).map(g=>g.length),[8,8,8]);assert.deepEqual(groups(out.slice(0,9)).map(g=>g.length),[8,1]);assert.deepEqual(groups([]),[]);
  assert.equal(slotId(0),'00');assert.equal(slotId(23),'23');
});
test('third-party nicknames: plain names pass, everything risky falls back to the species',()=>{
  for(const s of ['Quixote','Zé','Farfetch\'d','Sr. Fofo','Porygon2','ピカチュウ','Ana-Lu'])assert.equal(cleanNickname(s),s.normalize('NFC'));
  assert.equal(cleanNickname('  Dois   nomes '),'Dois nomes');
  for(const s of ['<img src=x>','a&lt;b','x\u202Eabc','a\u200Bb','a\nb','www.site.com','site.com','@alguem','http://a','11 98888-7777','a'.repeat(17),'z\u0335\u0336\u0337\u0338','\u{1F600}','',null,7,{}])assert.equal(cleanNickname(s),'',JSON.stringify(s));
});
test('visitor revalidates: extra field, wrong type, too many or malformed records never break the visit',()=>{
  assert.deepEqual(readShowcase([pub]),[pub]);
  assert.equal(readShowcase([{...pub,uid:'alice'},{...pub,dex:'1'},{...pub,nature:'x'},null,'x',[]]).length,0);
  assert.equal(readShowcase([{...pub,nickname:'<b>x'}])[0].nickname,'');
  assert.equal(readShowcase(Array(100).fill(pub)).length,24);
  for(const x of [null,undefined,{},'x'])assert.deepEqual(readShowcase(x),[]);
  assert.equal(readShowcase([pub],()=>false).length,0);
});
test('codes: 60 random bits, forgiving typing, never a path or a query',()=>{
  const all=new Set(Array.from({length:2000},()=>newCode()));assert.equal(all.size,2000);
  for(const c of all){assert.equal(readCode(c),c);assert.equal(readCode(showCode(c).toLowerCase()),c);}
  assert.equal(newCode(a=>a.fill(255)),'ZZZZZZZZZZZZ');assert.equal(showCode('0123456789AB'),'0123-4567-89AB');
  assert.equal(readCode('oil3 4567 89ab'),'0113456789AB');
  for(const s of ['','abc','0123456789ABC','0123456789A/','../../time','0123456789AU',null,5])assert.equal(readCode(s),null);
});
test('composition keeps the foundation rules whole and adds only the visit blocks',async()=>{
  const {default:fs}=await import('node:fs/promises');
  const base=await fs.readFile(new URL('../../../firestore.beta.rules',import.meta.url),'utf8'),r=await composeRules();
  const visits=await fs.readFile(new URL('../visits.rules.fragment',import.meta.url),'utf8');
  assert.equal(r.replace(visits,()=>''),base);
  const code=r.replace(/\/\/.*$/gm,'').replace(/'[^']*'/g,"''");
  for(const [a,b] of ['{}','()','[]'])assert.equal(code.split(a).length,code.split(b).length,a+b);
  assert(!/if true/.test(code));assert(!/rules_version|service cloud/.test(visits));
  assert.deepEqual([...visits.matchAll(/match \/(\w+)/g)].map(m=>m[1]).sort(),['residents','visit_blocks_v1','visit_keys_v1','visit_owners_v1','visits_v1']);
});
