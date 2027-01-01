// Minimal deliberately disposable reference mock, strictly synthetic.
// This is NOT the Duet motor or a production candidate.
import {clone,definition,key,facts,fixtureWorld,isWalkable,canReach} from './fixture.mjs';

function fresh({scope,actorId,runId}){
 return {schemaVersion:1,scope,actorId,runId,status:'available',done:[],cursor:0,events:[],ledger:[]};
}
function valid(s,scope){
 if(!s||s.schemaVersion!==1||s.scope!==scope||typeof s.runId!=='string'||
 !Array.isArray(s.done)||!Array.isArray(s.events)||!Array.isArray(s.ledger)||!Number.isSafeInteger(s.cursor))
 throw new Error('invalid synthetic snapshot');
 return s;
}
function createQuestSession({definition:quest=definition,scope,actorId,runId,snapshot}){
 let s=snapshot?clone(valid(snapshot,scope)):fresh({scope,actorId,runId});
 if(s.runId!==runId||s.actorId!==actorId)throw new Error('scope mismatch');
 const no=reason=>({ok:false,reason,effects:[]});
 function dispatch(e){
  if(!e||e.actorId!==actorId||e.runId!==runId||!e.eventId||!Number.isInteger(e.sequence))return no('identity');
  if(s.events.includes(e.eventId))return {ok:true,effects:[]};
  if(e.sequence!==s.cursor+1)return no('sequence');
  const eq=name=>[e.type,e.mapId,e.targetId].every((x,i)=>x===facts[name][i]);
  let n=clone(s),effects=[];
  if(e.type==='accept'&&eq('accept')&&s.status==='available')n.status='accepted';
  else if(eq('pause')&&['accepted','active','reward-pending'].includes(s.status)){n.savedStatus=s.status;n.status='paused';}
  else if(eq('resume')&&s.status==='paused'){n.status=s.savedStatus;delete n.savedStatus;}
  else if(eq('abandon')&&!['available','completed','abandoned'].includes(s.status))n.status='abandoned';
  else if(eq('claim')&&s.status==='reward-pending'){
   n.status='completed';n.ledger.push({rewardId:quest.reward.id});effects=[{type:'reward',reward:quest.reward}];
  }
  else if(['accepted','active'].includes(s.status)){
   const step=quest.steps.find(q=>q.type===e.type&&q.mapId===e.mapId&&q.targets.includes(e.targetId));
   if(!step||(step.requires||[]).some(x=>!s.done.includes(x))||s.done.includes(step.id))return no('step');
   n.done.push(step.id);
   n.status=quest.steps.every(q=>n.done.includes(q.id))?'reward-pending':'active';
  }else return no('state');
  n.events.push(e.eventId);n.cursor=e.sequence;s=n;
  return {ok:true,effects};
 }
 return {dispatch,snapshot:()=>clone(s),view:()=>({
  status:s.status,steps:quest.steps.map(q=>({id:q.id,status:s.done.includes(q.id)?'complete':'pending',text:q.id})),
  rewardClaimable:s.status==='reward-pending',rewardClaimed:s.ledger.some(x=>x.rewardId===quest.reward.id)
 })};
}
function load(storage,scope){
 const raw=storage.getItem(key(scope));
 return raw===null?null:valid(JSON.parse(raw),scope);
}
function save(storage,scope,snapshot){
 load(storage,scope); // never overwrite corrupt/future state in reference
 storage.setItem(key(scope), JSON.stringify(valid(snapshot,scope)));
 return true;
}
export const reference={
  label:'MOCK SINTÉTICO (não Duet)',
  quest:{createQuestSession,load,save,definition},
  world:{data:fixtureWorld(),isWalkable,canReach}
};
