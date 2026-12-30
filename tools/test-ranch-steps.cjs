const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8');
const engine=source.slice(source.indexOf('  var stepAudio='),source.indexOf('  /* toca um som curto:'));
assert(engine.includes('document.addEventListener'));
let time=0,events=[],active=[],listeners={};
const node=()=>({connect(){},gain:{value:0},frequency:{value:0},Q:{value:0},pan:{value:0},playbackRate:{value:1}});
const ac={state:'running',destination:{},createBufferSource(){let n=node();n.start=(_,off,len)=>{events.push({off,len,n});active.push(n)};n.stop=()=>{active=active.filter(v=>v!==n);n.onended?.()};return n},createGain(){let n=node();return n},createBiquadFilter:node,createStereoPanner:node};
const env={Math:Object.create(Math),SOM:false,DESC:false,document:{hidden:false,addEventListener(k,f){listeners[k]=f}},performance:{now:()=>time},sceneSerial:1,ATUAL:'campo',chaoImg:{complete:false},D:{w:704,h:416},EU:null,vx0:0,vy0:0,vw:704,vh:416,molha:()=>false,somAC:()=>ac,somBuf:()=>Promise.resolve({})};
env.Math.random=()=>.5;
vm.runInNewContext(engine,env);
let S=env.stepAudio;
const actor=(attrs={})=>({x:350,y:200,r:7,st:'anda',alt:0,el:{style:{}},m:{},...attrs});
const move=(a,dx=2,dy=0)=>{let x=a.x,y=a.y,eligible=S.eligible(a);a.x+=dx;a.y+=dy;S.observe(a,x,y,eligible,.04,time);};
const frame=(a,dx=2,dy=0)=>{time+=40;S.begin();move(a,dx,dy);S.flush(time);};
const walk=(a,n,dx=2)=>{for(let i=0;i<n;i++)frame(a,dx);};
const end=()=>{let a=active.slice();active=[];a.forEach(v=>v.onended?.());};
(async()=>{
let a=actor();walk(a,30);assert.equal(events.length,0,'muted');
env.SOM=true;S.warm();await Promise.resolve();await Promise.resolve();assert(S.stats().ready);
a=actor({eu:true});env.EU=a;walk(a,80,0);assert.equal(events.length,0,'stationary');
walk(a,20);assert(events.length>=1,'trainer steps');end();
let n=events.length;walk(a,10,0);assert.equal(events.length,n,'blocked stationary trainer');
env.EU=null;S.reset();let mon=actor();walk(mon,12);assert(events.length>n,'resident steps');end();
n=events.length;for(let attrs of [{alt:10,st:'voo'},{pulo:{}},{st:'dorme'},{dormindo:true},{fora:true},{emCasa:true},{m:{npc:true}}]){let b=actor(attrs);walk(b,12);assert.equal(events.length,n);}
S.reset();walk(actor(),3,200);assert.equal(events.length,n,'teleport rejected');
S.reset();walk(actor({x:0,y:0}),30);assert.equal(events.length,n,'distant resident inaudible');
S.reset();let fish=actor({nada:true});walk(fish,20);assert(events.length>n,'water step');assert(events.at(-1).off>=4.8-1e-6,'water sprite');end();
S.reset();env.ATUAL='neve';walk(actor(),12);assert(events.at(-1).off>=2.88-1e-6&&events.at(-1).off<3.84,'snow sprite');end();
S.reset();env.ATUAL='campo';let crowd=Array.from({length:300},()=>actor());let trainer=actor({eu:true});env.EU=trainer;
for(let i=0;i<70;i++){time+=40;S.begin();for(let w of crowd)move(w);move(trainer);S.flush(time);assert(S.stats().active<=4);}
assert.equal(S.stats().active,4,'three resident voices + reserved trainer voice');
let before=events.length;env.sceneSerial++;S.reset();assert.equal(S.stats().active,0);
env.document.hidden=true;walk(actor(),30);assert.equal(events.length,before,'hidden page');
env.document.hidden=false;env.SOM=false;walk(actor(),30);assert.equal(events.length,before,'sound toggle');
console.log('OK: movement, water, snow, flying, sleeping, NPC, distance, mute, scene reset, 300 residents, 4 voice limit.');
})().catch(e=>{console.error(e);process.exitCode=1});
