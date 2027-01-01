// Synthetic contract data. Not game content; not the Duet implementation.
export const definition = {
  schemaVersion: 1, id: 'ilha-farol', revision: 1,
  destinationId: 'ilha-das-mares', giverId: 'npc-pescador', repeatPolicy: 'once',
  steps: [
    {id:'pista', type:'dialogue', targets:['npc-pescador'], mapId:'vila-mares'},
    {id:'peca-a', type:'inspect', targets:['caixa-praia'], mapId:'costa-piscinas', requires:['pista']},
    {id:'peca-b', type:'collect', policy:'any', targets:['componente-litoral','componente-dive'], mapId:'costa-piscinas', requires:['pista']},
    {id:'restaurar', type:'interact', targets:['mecanismo-farol'], mapId:'farol-interior', requires:['peca-a','peca-b']},
    {id:'relato', type:'dialogue', targets:['npc-pesquisador'], mapId:'observatorio-mare', requires:['restaurar']}
  ],
  reward:{id:'recompensa-farol-v1',kind:'decorationUnlock',itemId:'luminaria-maritima'}
};
export const expectedMaps = [
 'cais-enseada','vila-mares','mata-nascente','observatorio-mare',
 'ruinas-guardiao','costa-piscinas','farol-interior'
];
export const targetMaps=Object.fromEntries(definition.steps.flatMap(s=>s.targets.map(t=>[t,s.mapId])));
export const stepIds=definition.steps.map(s=>s.id);
export const facts = {
  accept:['accept','vila-mares','npc-pescador'],
  pista:['dialogue','vila-mares','npc-pescador'],
  a:['inspect','costa-piscinas','caixa-praia'],
  litoral:['collect','costa-piscinas','componente-litoral'],
  dive:['collect','costa-piscinas','componente-dive'],
  restaurar:['interact','farol-interior','mecanismo-farol'],
  relato:['dialogue','observatorio-mare','npc-pesquisador'],
  claim:['claim','observatorio-mare','npc-pesquisador'],
  pause:['pause','vila-mares','npc-pescador'],
  resume:['resume','vila-mares','npc-pescador'],
  abandon:['abandon','vila-mares','npc-pescador']
};
export const scope='qa-account-a',actorId='qa-player-a',runId='qa-run-a';
export const key=scope=>'pokeranch-quests-v1:'+scope;
export const clone=x=>JSON.parse(JSON.stringify(x));

// One transparent in-memory storage, with deterministic failure injection.
export function makeStorage(seed={}) {
 const rows=new Map(Object.entries(seed));
 let writes=0,fail=false;
 return {getItem(k){return rows.get(k)??null;},
 setItem(k,v){if(fail)throw new Error('synthetic quota error');writes++;rows.set(k,String(v));},
 removeItem(k){rows.delete(k);}, get writes(){return writes;},
 failWrites(v=true){fail=v;}, dump(){return Object.fromEntries(rows);}};
}
export function event(step,sequence,overrides={}) {
 const [type,mapId,targetId]=facts[step];
 return {eventId:'qa-event-'+sequence,runId,sequence,type,mapId,actorId,targetId,payload:{},...overrides};
}

// Tiny geometrically navigable schematic, deliberately unlike game assets.
export function fixtureWorld() {
 const maps=expectedMaps.map(id=>({id,width:12,height:12,entry:{x:5,y:5},entities:[],doors:[],
 collision:{cellSize:1,blocked:[[0,0],[11,11]]}}));
 const at=id=>maps.find(m=>m.id===id);
 for (const [i,[id,mapId]] of Object.entries(Object.entries(targetMaps)))
   at(mapId).entities.push({id,kind:id.startsWith('npc-')?'npc':'object',x:5+Number(i)%3,y:6});
 function pair(a,b,requires) {
  for(const [from,to,gate] of [[a,b,requires],[b,a,undefined]]) {
   const m=at(from);
   m.doors.push({id:'door-'+from+'-'+to,x:2+m.doors.length,y:2,toMapId:to,
     toEntry:{x:5,y:5},...(gate?{requires:gate}:{})});
  }
 }
 const [c,v,m,o,r,p,f]=expectedMaps;
 pair(c,v);pair(v,m);pair(m,o);pair(m,r);pair(o,p);pair(p,c);pair(p,f,['peca-a','peca-b']);
 return {schemaVersion:1,destinationId:'ilha-das-mares',maps};
}
export function isWalkable(map,pos) {
 return Boolean(map&&pos&&Number.isInteger(pos.x)&&Number.isInteger(pos.y)&&pos.x>=0&&pos.y>=0&&pos.x<map.width&&pos.y<map.height&&!map.collision.blocked.some(([x,y])=>x===pos.x&&y===pos.y));
}
export function canReach(map,a,b) {
 if(!isWalkable(map,a)||!isWalkable(map,b))return false;
 const q=[a],seen=new Set([a.x+','+a.y]);
 for(let i=0;i<q.length;i++){
  const p=q[i];if(p.x===b.x&&p.y===b.y)return true;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const n={x:p.x+dx,y:p.y+dy},k=n.x+','+n.y;
   if(!seen.has(k)&&isWalkable(map,n)){seen.add(k);q.push(n);}
  }
 }
 return false;
}
