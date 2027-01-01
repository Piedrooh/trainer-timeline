// Synthetic reference / oracle, deliberately not a production motor or Duet source.
import {clone,mapOf,materialAt,levelAt,within,footClear,box,dist,actor,context,storage} from './fixture.mjs';
const EPS=1e-8;
function createMotion(f,{mapId='qa-field',x=24,y=24,level=0,abilities=[]}={}){
 const state={mapId,actor:actor(x,y,{level,zOffset:level*8}),transitions:0};
 let skill=new Set(abilities),lag=0,target=null;
 const map=()=>mapOf(f,state.mapId);
 function canMove(next){
  const m=map(),a=state.actor;
  if(!footClear(m,next,f.footRadius)||materialAt(m,next.x,next.y)==='deepWater'&&!skill.has('dive'))return false;
  const level=levelAt(m,next.x,next.y);
  if(level!==a.level){
   const same=m.elevation.stairs.some(s=>Math.min(a.level,level)===s.from&&Math.max(a.level,level)===s.to&&
    (within(s,a.x,a.y)||within(s,next.x,next.y))&&a.x-f.footRadius>=s.x&&a.x+f.footRadius<=s.x+s.w&&next.x-f.footRadius>=s.x&&next.x+f.footRadius<=s.x+s.w);
   if(!same)return false;
  }
  return true;
 }
 function axis(dx,dy){
  const a=state.actor,p={x:a.x+dx,y:a.y+dy};
  if(!canMove(p))return false;
  a.x=p.x;a.y=p.y;a.level=levelAt(map(),p.x,p.y);a.zOffset=a.level*8;return true;
 }
 function tick(dt,input={}){
  if(!Number.isFinite(dt)||dt<0)return;
  lag+=dt;let moved=false;
  while(lag+EPS>=1/60){
   lag-=1/60;const a=state.actor;
   let dx=Number(input.dx)||0,dy=Number(input.dy)||0;
   if(dx||dy)target=null;
   if(target){dx=target.x-a.x;dy=target.y-a.y;if(Math.hypot(dx,dy)<.5){target=null;dx=dy=0;}}
   const n=Math.hypot(dx,dy);if(!n)continue;
   const step=target?Math.min(f.speed/60,n):f.speed/60,parts=Math.max(1,Math.ceil(step));
   dx=dx/n*step/parts;dy=dy/n*step/parts;
   for(let j=0;j<parts;j++){
    const mx=dx&&axis(dx,0),my=dy&&axis(0,dy);moved=Boolean(mx||my||moved);
   }
   a.direction=((Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8);
  }
  state.actor.animation=moved?'walk':'idle';
 }
 function snapshot(){
  const m=map();return clone({...state,width:m.width,height:m.height,actors:[],camera:{x:0,y:0,zoom:2},material:materialAt(m,state.actor.x,state.actor.y)});
 }
 function transition(id){
  const d=map().doors.find(x=>x.id===id),a=state.actor;
  if(!d||dist(a,d.at)>d.radius||d.requires.some(x=>!skill.has(x)))return {ok:false};
  const dst=mapOf(f,d.toMapId),p=d.arrival;
  if(!dst||!footClear(dst,p,f.footRadius)||dst.doors.some(x=>dist(p,x.at)<=x.radius))return {ok:false};
  state.mapId=dst.id;Object.assign(a,p,{zOffset:p.level*8,animation:'idle'});state.transitions++;target=null;
  return {ok:true};
 }
 return {tick,snapshot,transition,setAbilities(ids){skill=new Set(ids);},requestPath(x,y){target={x,y};}};
}

function capture(f,s,{width=320,height=240}={}){
 const m=mapOf(f,s.mapId),zoom=Math.max(1,Math.floor(s.camera.zoom||1));
 const camera={x:Math.min(Math.max(0,Math.round(s.camera.x)),Math.max(0,Math.floor(m.width-width/zoom))),
  y:Math.min(Math.max(0,Math.round(s.camera.y)),Math.max(0,Math.floor(m.height-height/zoom))),zoom};
 const commands=[],v=(x,y)=>({x:Math.round((x-camera.x)*zoom),y:Math.round((y-camera.y)*zoom)});
 const add=(id,kind,rect,anchor)=>{
  const top=v(rect.x,rect.y),bottom=v(rect.x+rect.w,rect.y+rect.h);
  commands.push({id,kind,world:rect,screen:{x:top.x,y:top.y,w:bottom.x-top.x,h:bottom.y-top.y},...(anchor?{anchor:v(anchor.x,anchor.y)}:{})});
 };
 add('ground','base',box(0,0,m.width,m.height));
 const actors=[s.actor,...s.actors];
 for(const a of [...actors].sort((a,b)=>a.id.localeCompare(b.id))){
  const y=a.y-(a.zOffset||0);add('shadow:'+a.id,'shadow',box(a.x-5,y-2,10,4),{x:a.x,y});
 }
 const order=[...actors.map(a=>({id:a.id,y:a.y,level:a.level,actor:a})),...m.objects.map(o=>({id:o.id,y:o.anchor.y,level:0,obj:o}))]
 .sort((a,b)=>a.level-b.level||a.y-b.y||a.id.localeCompare(b.id));
 for(const item of order){
  if(item.actor){
   const a=item.actor,y=a.y-(a.zOffset||0);
   add(a.id,'actor',box(a.x-8,y-24,16,24),{x:a.x,y});
   const mat=materialAt(m,a.x,a.y),mask=mat==='tallGrass'?'grass':mat==='shallowWater'?'water':null;
   if(mask){const region=m.materials.regions.find(r=>r.material===mat&&within(r,a.x,a.y));
    const l=Math.max(a.x-8,region.x),r=Math.min(a.x+8,region.x+region.w),t=Math.max(y-8,region.y),b=Math.min(y,region.y+region.h);
    if(r>l&&b>t)add(mask,'foregroundMask',box(l,t,r-l,b-t));
   }
  }else{
   const o=item.obj;
   if(o.kind==='tree'){add('trunk','object',o.trunk,o.anchor);add('canopy','object',o.canopy,o.anchor);}
   else add(o.id,'object',o.bounds,o.anchor);
  }
 }
 function ownerAtWorld(x,y){
  if(x<camera.x||y<camera.y||x>=camera.x+width/zoom||y>=camera.y+height/zoom)return null;
  for(let i=commands.length-1;i>=0;i--)if(within(commands[i].world,x,y))return commands[i].id;
  return null;
 }
 return {camera,commands,ownerAtWorld,smoothing:false};
}

function createHost(f,initial={},store=storage()){
 let ctx={...context(),...initial.context},loc={mapId:'qa-field',x:40,y:40,...initial.location},input={dx:0,dy:0},modal=null;
 const key=()=> 'qa-field:'+ctx.scope,empty=()=>({scope:ctx.scope,runId:ctx.runId,actorId:ctx.actorId,status:'available',events:[],ledger:[]});
 const quest=()=>store.read(key())??empty();
 const reset=()=>{input={dx:0,dy:0};modal=null;};
 const refuse=reason=>({ok:false,reason,effects:[],rewardNotice:null});
 function intent(i){
  if(!i||Object.keys(i).sort().join(',')!=='targetId,type')return refuse('intent-shape');
  if(modal&&modal.mode==='ganho')return refuse('modal');
  const q=quest(),target=[f.quest.giver,f.quest.marker].find(t=>t.id===i.targetId);
  if(q.scope!==ctx.scope||q.runId!==ctx.runId||q.actorId!==ctx.actorId)return refuse('identity');
  if(!target||target.mapId!==loc.mapId||dist(target,loc)>f.quest.range)return refuse('proximity');
  if(i.type==='dialogue'&&target.id===f.quest.giver.id&&q.status==='available')return {ok:true,effects:[],rewardNotice:null};
  let change=null;
  if(i.type==='accept'&&target.id===f.quest.giver.id&&q.status==='available')change='active';
  else if(i.type==='inspect'&&target.id===f.quest.marker.id&&q.status==='active')change='rewardPending';
  else if(i.type==='claim'&&target.id===f.quest.giver.id&&q.status==='rewardPending')change='completed';
  if(!change)return refuse('state');
  const seq=q.events.length+1,eventId=ctx.runId+'-e-'+seq,ev={eventId,sequence:seq,type:i.type,targetId:i.targetId,mapId:loc.mapId,actorId:ctx.actorId,runId:ctx.runId};
  const next={...q,status:change,events:[...q.events,ev]};
  if(change==='completed')next.ledger=[...q.ledger,{id:f.quest.rewardId,runId:ctx.runId,eventId}];
  if(!store.write(key(),next))return refuse('write-failed');
  return {ok:true,effects:change==='completed'?[{type:'rewardGranted',id:f.quest.rewardId}]:[],rewardNotice:change==='completed'?{id:eventId,session:ctx.session}:null};
 }
 function modalChange(m){
  if(m.session!==ctx.session)return false;
  if(m.mode==='fala'||m.mode==='ganho'){modal={mode:m.mode,dialogueId:m.dialogueId??null};input={dx:0,dy:0};return true;}
  if(modal&&(modal.dialogueId===null||m.dialogueId===modal.dialogueId)){reset();return true;}
  return false;
 }
 return {intent,modalChange,snapshot:()=>clone({context:ctx,location:loc,quest:quest(),input,modal,rewardNotice:null}),
  setLocation(x){loc={...x};},setInput(x){input=modal?{dx:0,dy:0}:{...x};},
  switchContext(c){ctx={...c};reset();}};
}

export const reference={label:'MOCK SINTÉTICO (não Duet)',motion:{create:createMotion},render:{capture},host:{create:createHost}};
