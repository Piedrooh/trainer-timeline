const CUES=Object.freeze({grass:0,dirt:2,wood:4,snow:6,stone:8,water:10});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/** Existing user-approved Sound/CC0 footstep sprites and local existing CC0/Pixabay environment recordings.
 * Playback is lazy, gesture-gated, independently muted and capped (4 foot voices + 1 water loop + 1 rain loop).
 */
export function createEnvironmentAudio({sources={},contextFactory,fetcher=globalThis.fetch,random=Math.random}={}){
 const urls={steps:'assets/environment/passos-v1.mp3',water:'assets/environment/rio-espacial-v1.mp3',rain:'assets/environment/chuva-leve.mp3',...sources};
 const factory=contextFactory??(()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)());
 let ctx=null,enabled=false,disposed=false,epoch=0,voices=new Set(),loops=new Map(),buffers=new Map(),pending=new Map(),retryAt=new Map(),controllers=new Map(),errors=0,played=0,counts={};
 function warm(key){
  if(disposed||!enabled||!ctx||buffers.has(key)||pending.has(key)||Date.now()<(retryAt.get(key)||0))return;
  const owner=ctx,controller=typeof AbortController==='function'?new AbortController():null;if(controller)controllers.set(key,controller);
  const p=Promise.resolve().then(()=>{if(disposed||owner!==ctx)throw Error('disposed');return fetcher(urls[key],controller?{signal:controller.signal}:undefined)}).then(r=>{if(!r.ok)throw Error(key);return r.arrayBuffer()}).then(b=>{if(disposed||owner!==ctx)throw Error('disposed');return owner.decodeAudioData(b)}).then(b=>{if(disposed||owner!==ctx)return;buffers.set(key,b);retryAt.delete(key)},()=>{if(!disposed&&owner===ctx){errors++;retryAt.set(key,Date.now()+5000)}}).finally(()=>{pending.delete(key);controllers.delete(key)});
  pending.set(key,p);
 }
 function stopNode(n){try{n.src.stop();}catch(e){}for(const item of [n.src,n.gain,n.pan,n.filter])if(item)try{item.disconnect()}catch(e){}}
 function reset(){epoch++;for(const voice of voices)stopNode(voice);voices.clear();for(const voice of loops.values())stopNode(voice);loops.clear();}
 async function setEnabled(value){
  if(disposed)return false;enabled=!!value; if(!enabled){reset();return false}
  const e=++epoch;
  try{ctx??=factory();const owner=ctx;await owner.resume();if(disposed||!enabled||epoch!==e||owner!==ctx)return false;warm('steps');return owner.state==='running'}catch(e){enabled=false;if(!disposed)errors++;return false}
 }
 function connect(src,gainVal,panVal,cutoff){
  const gain=ctx.createGain(), pan=ctx.createStereoPanner?ctx.createStereoPanner():null,filter=cutoff&&ctx.createBiquadFilter?ctx.createBiquadFilter():null;
  gain.gain.value=gainVal; if(filter){filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=.45;src.connect(filter);filter.connect(gain)}else src.connect(gain);
  if(pan){pan.pan.value=panVal;gain.connect(pan);pan.connect(ctx.destination)}else gain.connect(ctx.destination);
  return {src,gain,pan,filter};
 }
 function step(c){
  const key=CUES[c.material];if(key===undefined||voices.size>=(c.trainer?4:3))return;
  const b=buffers.get('steps');if(!b){warm('steps');return}
  let voice;
  try{const src=ctx.createBufferSource();src.buffer=b;src.playbackRate.value=c.pitch*(.94+random()*.12);
   voice=connect(src,c.gain*(c.material==='water'?.65:1),c.pan*.65,c.trainer?5800:clamp(5000-c.distance*18,900,5000));
   voices.add(voice);src.onended=()=>{voices.delete(voice);stopNode(voice)};src.start(0,(key+(random()>.5?1:0))*.48,.43);
   played++;counts[c.material]=(counts[c.material]||0)+1;
  }catch(e){if(voice){voices.delete(voice);stopNode(voice)}errors++}
 }
 function loop(key,gainVal,pan){
  let v=loops.get(key);
  if(gainVal<.002){if(v){if(v.silentAt==null){v.silentAt=ctx.currentTime;v.gain.gain.setTargetAtTime(0,ctx.currentTime,.18)}else if(ctx.currentTime-v.silentAt>=.8){stopNode(v);loops.delete(key)}}return}
  const b=buffers.get(key);if(!b){warm(key);return}
  if(!v){try{const src=ctx.createBufferSource();src.buffer=b;src.loop=true;v=connect(src,0,pan);loops.set(key,v);src.start(0,Math.min(b.duration-.01,random()*b.duration));}catch(e){if(v)stopNode(v);loops.delete(key);errors++;return}}
  v.silentAt=null;v.gain.gain.setTargetAtTime(gainVal,ctx.currentTime,.18);if(v.pan)v.pan.pan.setTargetAtTime(pan,ctx.currentTime,.18);
 }
 function update(frame){if(disposed||!enabled||ctx?.state!=='running')return;
  for(const e of frame.events)step(e);
  loop('water',frame.ambience.waterGain,frame.ambience.waterPan);
  const rainKey=frame.ambience.rainKind==='storm'&&urls.storm?'storm':'rain',other=rainKey==='rain'?'storm':'rain';if(loops.has(other)){stopNode(loops.get(other));loops.delete(other)}loop(rainKey,frame.ambience.rainGain,0);
 }
 async function dispose(){if(disposed)return;disposed=true;enabled=false;reset();for(const c of controllers.values())c.abort();controllers.clear();pending.clear();buffers.clear();retryAt.clear();const owner=ctx;ctx=null;if(owner&&typeof owner.close==='function'&&owner.state!=='closed')try{await owner.close()}catch(e){/* browser may have already closed the context */}}
 return {setEnabled,update,reset,dispose,get enabled(){return enabled},get stats(){return {active:voices.size,loops:loops.size,played,counts:{...counts},errors,ready:[...buffers.keys()]}}};
}
