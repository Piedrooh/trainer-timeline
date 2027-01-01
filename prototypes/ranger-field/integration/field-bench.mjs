// Private localhost technical bench; original integration wiring only.
import {createField,STEP} from '../motion/index.js';
import {createFieldHost,createFieldInput} from '../host/index.js';
import {content} from '../host/content/ilha-farol.js';
import * as core from '../d01/index.js';
import {mountQuestUI} from '../ui/quest-ui.js';
import {createFieldRenderer,createCamera,chooseZoom,followCamera,viewSize} from '../render/index.js';
import {createInteractionAdapter} from './interaction-adapter.mjs';
import {unifiedFixture,unifiedAtlas} from './unified-fixture.mjs';

const definition=await fetch(new URL('../d01/fixtures/ilha-farol.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('D01 fixture '+r.status);return r.json();});
const F=unifiedFixture(),{atlas,image:raw}=unifiedAtlas(),$=id=>document.getElementById(id),canvas=$('scene'),stage=$('field');
const actorId='qa-player',scope='field03-browser-study',posKey='field03-local-pose',capKey='field03-local-capability';
const createCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const image=createCanvas(raw.width,raw.height),g=image.getContext('2d'),pixels=g.createImageData(raw.width,raw.height);pixels.data.set(raw.data);g.putImageData(pixels,0,0);
const load=(k,fallback)=>{try{return JSON.parse(sessionStorage.getItem(k))??fallback;}catch{return fallback;}};
const save=(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v));}catch{}};
const initial={mapId:'vila-mares',x:24,y:48,direction:0},saved=load(posKey,initial);
let held=load(capKey,[])?.includes?.('dive')?['dive']:[],host,field,renderer,camera,renderMapId,lastRender,stopped=false,last=performance.now(),frameTimes=[],draws=0,frameN=0,phase=new Map(),prior=new Map(),message='';
const input=createFieldInput();
const setup=start=>createField({maps:F.motionMaps,start,player:{id:actorId,footprint:F.footprint,speed:F.speed},companion:{id:'qa-companion',footprint:F.footprint,speed:F.speed},abilities:held,canPassQuestGate:q=>host?.canPassQuestGate(q)===true});
try{field=setup(saved);}catch(e){field=setup(initial);message='Posição do teste inválida: retornou ao início da bancada, sem alterar a missão.';}
const currentMap=()=>F.motionMaps.find(m=>m.id===field.snapshotView().mapId);
const persistPose=()=>{const s=field.snapshotView(),status=field.status();save(posKey,{mapId:s.mapId,x:s.actor.x,y:s.actor.y,direction:s.actor.direction,restored:status.returnPermit.length>0,returnDoorId:status.returnDoorId});save(capKey,held);};
const world={state:field.snapshotView,map:currentMap,tick(dt,i){const r=field.tick(dt,i);for(const e of r.events){
 if(e.type==='map-changed'){persistPose();message='Entrou em '+e.to;}
 if(e.type==='door-refused'){message='Porta fechada: '+e.reason;if(e.reason==='steps')host?.doorClosed(e.doorId);}
 }return r;},stop:field.cancelMove,
 clearInteractionPath:createInteractionAdapter({field,maps:F.motionMaps,worldMap:currentMap,definition,footprint:F.footprint})};
let storage;try{storage=localStorage;}catch{storage={getItem(){throw Error('storage bloqueado');}};}
host=createFieldHost({core,definition,content,root:$('quest-root'),world,input,storage,locks:navigator.locks,identity:()=>({scope,actorId}),abilities:()=>held,mountQuestUI,
 onOutcome:o=>{if(!o.ok)message='Interação recusada: '+o.reason;else if(o.effects?.length)message=o.effects.map(e=>e.type).join(', ');},
 report:e=>{message='Erro na bancada: '+e.message;console.error(e);} });
host.bind(window);
function resize(){
 const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,3),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
 if(canvas.width===w&&canvas.height===h)return;
 canvas.width=w;canvas.height=h;renderer?.destroy();renderer=null;renderMapId=null;
}
new ResizeObserver(resize).observe(stage);resize();
function render(dt,now){
 const s=field.snapshotView(),m=F.renderMaps.find(x=>x.id===s.mapId);
 if(!renderer||renderMapId!==s.mapId){renderer?.destroy();renderMapId=s.mapId;phase.clear();prior.clear();camera=createCamera({zoom:chooseZoom(canvas.width,canvas.height,m)});renderer=createFieldRenderer({canvas,map:m,atlas,image,createCanvas,sprites:{'qa-player':'qa-player','qa-companion':'npc'}});}
 const animate=a=>{const p=prior.get(a.id),d=p?Math.hypot(a.x-p.x,a.y-p.y):0,v=((phase.get(a.id)??0)+d/24)%1;prior.set(a.id,a);phase.set(a.id,v);return {...a,animation:{name:a.animation,phase:v}};};
 camera=followCamera(camera,{...s.actor,moving:s.actor.animation==='walk'},dt,viewSize(canvas.width,canvas.height,camera.zoom),m);
 lastRender=renderer.render({...s,actor:animate(s.actor),actors:s.actors.map(animate),camera},{time:now});
 draws=lastRender.draws;
}
function diagnostics(){
 const s=field.snapshotView(),status=field.status(),h=host.status();
 stage.dataset.modal=h.mode;$('location').textContent=s.mapId+' · '+Math.round(s.actor.x)+','+Math.round(s.actor.y)+' · nível '+s.actor.level;
 $('map').textContent=s.mapId;$('material').textContent=s.material+' / '+s.actor.level;
 $('capability').textContent=(status.abilities.join(', ')||'nenhuma')+' / '+(status.returnPermit.join(', ')||'livre');
 $('quest-status').textContent=(h.quest?.status??h.error??'—')+' / '+(navigator.locks?'Web Locks disponível':'sem Web Locks (somente leitura)');
 const avg=frameTimes.length?frameTimes.reduce((a,b)=>a+b,0)/frameTimes.length:0;
 $('render-status').textContent=canvas.width+'×'+canvas.height+' · zoom '+(camera?.zoom??'—')+' · '+draws+' draws · '+avg.toFixed(2)+' ms CPU';
 $('notice').textContent=message;$('dive').textContent=held.includes('dive')?'Retirar Dive (teste)':'Habilitar Dive (teste)';
}
function loop(t){
 if(stopped)return;const dt=Math.max(0,Math.min((t-last)/1000,.25));last=t;const begin=performance.now();
 try{host.tick(dt);render(dt,t);frameTimes.push(performance.now()-begin);if(frameTimes.length>120)frameTimes.shift();if(++frameN%12===0){diagnostics();persistPose();}requestAnimationFrame(loop);}
 catch(e){stopped=true;message='Bancada interrompida: '+e.message;diagnostics();console.error(e);}
}
canvas.addEventListener('pointerup',e=>{
 if(host.status().mode==='fala'||host.status().mode==='ganho'||!lastRender||e.button!==0)return;
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
 const target={x:lastRender.view.x+(x+lastRender.sub.x)/lastRender.zoom,y:lastRender.view.y+(y+lastRender.sub.y)/lastRender.zoom};
 const m=currentMap();if(target.x<0||target.y<0||target.x>=m.width||target.y>=m.height)return;
 input.clear();const rpath=field.moveTo(target);if(!rpath.ok)message='Sem caminho até ali.';canvas.focus({preventScroll:true});
});
const pad=$('stick'),knob=$('knob');let pointer=null;
function stick(e){const r=pad.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width/2),dy=(e.clientY-r.top-r.height/2)/(r.height/2),d=Math.max(1,Math.hypot(dx,dy));input.stick(dx/d,dy/d);knob.style.transform='translate('+dx/d*28+'px,'+dy/d*28+'px)';}
pad.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer=e.pointerId;pad.setPointerCapture(pointer);stick(e);e.preventDefault();});
pad.addEventListener('pointermove',e=>{if(e.pointerId===pointer)stick(e);});
const end=e=>{if(e.pointerId!==pointer)return;pointer=null;input.stickEnd();knob.style.transform='';};
for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,end);
$('dive').addEventListener('click',()=>{held=held.includes('dive')?[]:['dive'];field.setAbilities(held);host.sync();persistPose();diagnostics();});
$('reset').disabled=!navigator.locks;
$('reset').addEventListener('click',async()=>{if(!confirm('Apagar somente o save sintético da bancada neste navegador?'))return;await navigator.locks.request(core.lockName(scope),{mode:'exclusive'},()=>storage.removeItem(core.storageKey(scope)));sessionStorage.removeItem(posKey);sessionStorage.removeItem(capKey);location.reload();});
window.addEventListener('pagehide',()=>{persistPose();input.clear();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){input.clear();world.stop();persistPose();}else last=performance.now();});
diagnostics();requestAnimationFrame(loop);
