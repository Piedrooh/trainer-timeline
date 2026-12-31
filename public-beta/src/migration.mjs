import { validData, validId, validUid, mapSize, STATE_FIELDS } from './schema.mjs';

async function digest(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const buffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buffer),c=>c.toString(16).padStart(2,'0')).join('');
}
// Saves made before these fields existed get the same defaults the engine uses.
const LATER={target:null,visitUntil:0,legReady:0,routine:'idle',plays:0,lastPlay:0};
const take=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
/**
 * Dry-run only. A trusted migration operator must verify that rosterIds belongs
 * to sourceUid, before calling this function. Do not use a shared legacy collection
 * as evidence of ownership. No auth or storage APIs are invoked here.
 */
export async function planV3Import({sourceUid,targetUid,rosterIds,snapshot}) {
  if(!validUid(sourceUid)||sourceUid!==targetUid)throw new Error('Migração entre contas não permitida.');
  if(!snapshot||snapshot.version!==3||!Array.isArray(rosterIds)||!rosterIds.every(validId))throw new TypeError('Origem inválida');
  const known=new Set(rosterIds),records=[],skipped=[],problems=[];
  for(const [id,value] of Object.entries(snapshot.residents||{})){
    if(!known.has(id)){skipped.push({kind:'state',id,reason:'not-in-roster'});continue;}
    if(!value||typeof value!=='object'){problems.push({kind:'state',id,reason:'invalid'});continue;}
    const data=take({...LATER,...value},STATE_FIELDS);
    // Discard impossible coordinates; the current V3 map will find a new valid spawn.
    if(data.position&&(data.position.area!==data.area||data.position.x<0||data.position.x>mapSize(data.area)[0]||data.position.y<0||data.position.y>mapSize(data.area)[1]))data.position=null;
    if(!validData('state',data)){problems.push({kind:'state',id,reason:'invalid'});continue;}
    records.push({kind:'state',id,data});
  }
  if(validId(snapshot.follow)&&known.has(snapshot.follow))records.push({kind:'ranch',id:'main',data:{follow:snapshot.follow}});
  const pairs=new Set();
  for(const value of Object.values(snapshot.bonds||{})){
    if(!value||!known.has(value.a)||!known.has(value.b)){skipped.push({kind:'bonds',reason:'not-in-roster'});continue;}
    const data=take(value,['a','b','value','last','meetings']);
    [data.a,data.b]=[data.a,data.b].sort();
    // Same rule as the engine: saves without the calm mark never carry a rivalry below -15.
    if(!snapshot.calm&&typeof data.value==='number')data.value=Math.max(-15,data.value);
    if(!validData('bonds',data)){problems.push({kind:'bonds',reason:'invalid'});continue;}
    const id=await digest(['bond',data.a,data.b]);
    if(pairs.has(id)){problems.push({kind:'bonds',id,reason:'duplicate-pair'});continue;}
    pairs.add(id);records.push({kind:'bonds',id,data});
  }
  const events=new Map();
  for(const value of Array.isArray(snapshot.dojo)?snapshot.dojo:[]){
    if(!value||!known.has(value.winner)||!known.has(value.loser)){skipped.push({kind:'dojo',reason:'not-in-roster'});continue;}
    const data=take(value,['winner','loser','time','rounds']);
    if(!validData('dojo',data)){problems.push({kind:'dojo',reason:'invalid'});continue;}
    const fingerprint=JSON.stringify([data.winner,data.loser,data.time,data.rounds]);
    const n=events.get(fingerprint)||0;events.set(fingerprint,n+1);
    const id=await digest(['dojo',fingerprint,n]);
    records.push({kind:'dojo',id,data});
  }
  // Stable ids allow an operator to compare with already imported records before committing.
  return {sourceUid,targetUid,records,skipped,problems};
}
