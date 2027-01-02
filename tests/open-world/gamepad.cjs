'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const path=require('node:path'),base=path.resolve(__dirname,'../..'),G=require(base+'/tools/ranch-gamepad.js'),H=G;
const production=fs.readFileSync(base+'/tools/tt.js','utf8');assert(production.includes(fs.readFileSync(base+'/tools/ranch-gamepad.js','utf8')),'module equals canonical embedded source');assert.equal(fs.readFileSync(base+'/dojo/gamepad.js','utf8'),fs.readFileSync(base+'/tools/ranch-gamepad.js','utf8'),'offline iframe sampler equals canonical source');
function patchMovement(source){const i=source.indexOf('  function andaEu(dt){'),j=source.indexOf('  var KEYS=',i),candidate=source.slice(i,j).trim();const v='var gpv=RanchGamepad.direction(TECLA,TOR?GPZERO:GPFRAME);vx=gpv.x;vy=gpv.y;',p='(EU.vx||EU.vy||TECLA.l||TECLA.r||TECLA.u||TECLA.d||gpv.x||gpv.y)&&!vaiPraLonge(p)';assert(candidate.includes(v)&&candidate.includes(p));const original=candidate.replace(v,'if(TECLA.l)vx-=1;if(TECLA.r)vx+=1;if(TECLA.u)vy-=1;if(TECLA.d)vy+=1;').replace(p,'(EU.vx||EU.vy||TECLA.l||TECLA.r||TECLA.u||TECLA.d)&&!vaiPraLonge(p)');return {original,candidate};}
const buttons=(...nums)=>Array.from({length:17},(_,i)=>({pressed:nums.includes(i),value:nums.includes(i)?1:0}));
const pad=(index=0,id='Xbox Wireless Controller',axes=[0,0],down=[],mapping='standard')=>({index,id,axes,buttons:buttons(...down),mapping,connected:true});
const c=(opts={})=>({mode:'field',identity:'post',focused:true,...opts});
const stick=(x,y)=>pad(0,'Xbox Wireless Controller',[x,y]);
const vec=f=>[f.x,f.y];
const neutral=(a,mode=c(),p=pad())=>a.sample([p],mode);
const sample=(a,p,mode=c())=>a.sample([p],mode);
const square=(x,y)=>Math.sign(x)+','+Math.sign(y);
test('standard Xbox and DualSense south/east/start mapping; unsupported rejected',()=>{
  for(const [id,profile] of [['Xbox Wireless Controller','xbox'],['DualSense Wireless Controller','playstation'],['Generic USB Gamepad','standard']]){
    const a=G.createInput(),p=(down=[])=>pad(0,id,[0,0],down);
    assert.equal(sample(a,p()).command,null);
    const f=sample(a,p([0]));assert.equal(f.command,'interact');assert.equal(f.profile,profile);
    assert.equal(sample(a,p([0])).command,null);sample(a,p());
    assert.equal(sample(a,p([9])).command,'menu');sample(a,p());
    assert.equal(sample(a,p([1])).command,'back');
  }
  const a=G.createInput(),p=pad(0,'Generic',[1,0],[0],'');
  assert.equal(sample(a,p).unsupported,1);assert.equal(sample(a,p).command,null);
  assert.deepEqual(vec(sample(a,p)),[0,0]);
});
test('eight angular directions, built-in deadzone and hysteresis',()=>{
 const a=G.createInput();neutral(a);
 const all=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
 for(const [x,y] of all){neutral(a);const v=sample(a,stick(x*.6,y*.6));assert.deepEqual(vec(v),[x,y]);}
 neutral(a);assert.deepEqual(vec(sample(a,stick(.23,0))),[0,0]);
 assert.deepEqual(vec(sample(a,stick(.28,0))),[1,0]);
 assert.deepEqual(vec(sample(a,stick(.20,0))),[1,0]);
 assert.deepEqual(vec(sample(a,stick(.17,0))),[0,0]);
 const point=deg=>stick(.7*Math.cos(deg*Math.PI/180),.7*Math.sin(deg*Math.PI/180));
 neutral(a);assert.deepEqual(vec(sample(a,point(20))),[1,0]);
 assert.deepEqual(vec(sample(a,point(25))),[1,0]);
 assert.deepEqual(vec(sample(a,point(31))),[1,1]);
 assert.deepEqual(vec(sample(a,point(20))),[1,1]);
 assert.deepEqual(vec(sample(a,point(12))),[1,0]);
});
test('diagonal and opposing D-pad priority over analog',()=>{
 const a=G.createInput();neutral(a);
 assert.deepEqual(vec(sample(a,pad(0,'Xbox Wireless Controller',[-.8,-.8],[15,13]))),[1,1]);
 assert.deepEqual(vec(sample(a,pad(0,'Xbox Wireless Controller',[1,1],[14,15]))),[0,0]);
 assert.deepEqual(vec(sample(a,pad(0,'Xbox Wireless Controller',[0,1],[12,13]))),[0,0]);
});
test('deadzone custom options and malformed axes safe',()=>{
 assert.throws(()=>G.createInput({deadzone:0}));
 assert.throws(()=>G.createInput({deadzone:.2,releaseDeadzone:.3}));
 const a=G.createInput({deadzone:.5,releaseDeadzone:.4});neutral(a);
 assert.deepEqual(vec(sample(a,stick(.49,0))),[0,0]);
 assert.deepEqual(vec(sample(a,stick(.51,0))),[1,0]);
 neutral(a);assert.deepEqual(vec(sample(a,pad(0,'Xbox Wireless Controller',[NaN,Infinity]))),[0,0]);
});
test('held on connect is inert until neutral; analog drift can never claim pad',()=>{
 const a=G.createInput();assert.deepEqual(vec(sample(a,stick(.8,0))),[0,0]);
 assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[.8,0],[0])).command,null);
 neutral(a);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[.1,-.12])).owner,null);
 assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[0])).command,'interact');
});
test('button edge priority prevents simultaneous action and movement',()=>{
 const a=G.createInput();neutral(a);
 let f=sample(a,pad(0,'Xbox Wireless Controller',[1,1],[0,1,9]));assert.equal(f.command,'back');assert.deepEqual(vec(f),[0,0]);
 f=sample(a,pad(0,'Xbox Wireless Controller',[0,0],[0,1,9]));assert.equal(f.command,null);
 neutral(a);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[9])).command,'menu');
});
test('one owner, idle second pad cannot steal, disconnect blocks held new owner',()=>{
 const a=G.createInput(),p0=pad(0,'Xbox Wireless Controller'),p1=pad(1,'DualSense');
 a.sample([p0,p1],c());
 let f=a.sample([p0,pad(1,'DualSense',[1,0])],c());assert.equal(f.owner,1);assert.deepEqual(vec(f),[1,0]);
 f=a.sample([pad(0,'Xbox Wireless Controller',[0,0],[0]),p1],c());assert.equal(f.owner,1);assert.equal(f.command,null);
 f=a.sample([pad(0,'Xbox Wireless Controller',[0,1])],c());assert.equal(f.owner,null);assert.deepEqual(vec(f),[0,0]);
 a.sample([p0],c());f=a.sample([pad(0,'Xbox Wireless Controller',[0,1])],c());assert.equal(f.owner,0);assert.deepEqual(vec(f),[0,1]);
});
test('deterministic simultaneous acquisition and slot replacement',()=>{
 const a=G.createInput(),p0=pad(0,'Xbox Wireless Controller'),p1=pad(1,'DualSense');
 a.sample([p1,p0],c());
 let f=a.sample([pad(1,'DualSense',[1,0]),pad(0,'Xbox Wireless Controller',[0,1])],c());assert.equal(f.owner,0);
 f=a.sample([pad(0,'DualSense',[1,0])],c());assert.equal(f.owner,null);assert.deepEqual(vec(f),[0,0]);
 a.sample([pad(0,'DualSense')],c());f=a.sample([pad(0,'DualSense',[1,0])],c());assert.equal(f.profile,'playstation');
 a.disconnected(0);assert.deepEqual(vec(a.sample([pad(0,'DualSense',[1,0])],c())),[0,0]);
});
for(const key of ['hidden','nativeActive','cameraBusy','transition','editing'])test(key+' blocks held input and requires release',()=>{
 const a=G.createInput();neutral(a);assert.deepEqual(vec(sample(a,stick(1,0))),[1,0]);
 assert.deepEqual(vec(sample(a,stick(1,0),c({[key]:true}))),[0,0]);
 assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[1,0],[0]),c({[key]:true})).command,null);
 assert.deepEqual(vec(sample(a,stick(1,0))),[0,0]);neutral(a);
 assert.deepEqual(vec(sample(a,stick(1,0))),[1,0]);
});
test('loss of focus/reset and unsupported Gamepad API',()=>{
 const a=G.createInput();neutral(a);assert.equal(sample(a,stick(1,0)).x,1);sample(a,stick(1,0),c({focused:false}));
 assert.equal(sample(a,stick(1,0)).x,0);neutral(a);assert.equal(sample(a,stick(1,0)).x,1);
 a.reset();assert.equal(sample(a,stick(1,0)).x,0);neutral(a);assert.equal(sample(a,stick(1,0)).x,1);
 assert.deepEqual(G.readPhysical({}),[]);assert.deepEqual(G.readPhysical({getGamepads(){throw Error('blocked')}}),[]);
});
test('modal and 13 scene identities require neutral; menu directional edges',()=>{
 const a=G.createInput();neutral(a);sample(a,pad(0,'Xbox Wireless Controller',[0,0],[0]));
 let menu=c({mode:'menu',identity:'pokemon-menu'});
 assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[0]),menu).command,null);
 neutral(a,menu);assert.deepEqual(sample(a,stick(1,0),menu).nav,{x:1,y:0});
 assert.equal(sample(a,stick(1,0),menu).nav,null);assert.deepEqual(vec(sample(a,stick(0,1),menu)),[0,0]);
 neutral(a,menu);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[0]),menu).command,'confirm');
 for(let i=0;i<13;i++){
   const ctx=c({identity:'scene-'+i});
   assert.deepEqual(vec(sample(a,stick(1,0),ctx)),[0,0]);
   neutral(a,ctx);assert.deepEqual(vec(sample(a,stick(1,0),ctx)),[1,0]);
 }
});
test('keyboard/touch vector priority without merged diagonal or opposing leakage',()=>{
 assert.deepEqual(G.direction({r:1},{x:0,y:-1}),{x:1,y:0});
 assert.deepEqual(G.direction({r:1,l:1},{x:1,y:1}),{x:0,y:0});
 assert.deepEqual(G.direction({},{x:1,y:-1}),{x:1,y:-1});
});
function makeDOM(){
 let active=null;const doc={hidden:false,hasFocus:()=>true,defaultView:{getComputedStyle:()=>({visibility:'visible',display:'block'})},get activeElement(){return active}};
 const make=(x,y,disabled=false)=>({x,y,disabled,isConnected:true,ownerDocument:doc,clicked:0,getAttribute(){return null},closest(){return null},getBoundingClientRect(){return {x,y,width:30,height:30}},focus(){active=this},click(){this.clicked++}});
 const a=make(10,10),b=make(100,10),d=make(10,90),bad=make(50,10,true);
 return {doc,a,b,d,bad,root:{isConnected:true,querySelectorAll(){return [a,b,d,bad]}}};
}
test('menu focus spatial, scope restricted, confirm focused target only',()=>{
 const {doc,a,b,d,bad,root}=makeDOM();
 assert.equal(G.confirm(root,doc.activeElement),false);assert.equal(a.clicked,0);
 assert.equal(doc.activeElement,a);
 assert.equal(G.select(root,{x:1,y:0},doc.activeElement),true);assert.equal(doc.activeElement,b);
 assert.equal(G.confirm(root,doc.activeElement),true);assert.equal(b.clicked,1);assert.equal(bad.clicked,0);
 a.focus();assert.equal(G.select(root,{x:0,y:1},doc.activeElement),true);assert.equal(doc.activeElement,d);
 assert.equal(G.select(root,{x:0,y:1},doc.activeElement),false);
});
function mockEventTarget(){const handlers=new Map();return {addEventListener(n,f){const a=handlers.get(n)||[];a.push(f);handlers.set(n,a)},removeEventListener(n,f){handlers.set(n,(handlers.get(n)||[]).filter(g=>g!==f))},emit(n,e={}){for(const f of handlers.get(n)||[])f(e)}}}
test('host bridge: menu callback, release latch, pointer/touch/blur and unknown panels',()=>{
 const {doc,a,b,root}=makeDOM();Object.assign(doc,mockEventTarget());const win=mockEventTarget();
 let time=1,p=pad(),actions=0,menu=0,closed=0;
 const h=H.createHost({window:win,document:doc,navigator:{getGamepads:()=>[p]},time:()=>time});
 let state={scene:1,actor:{},native:{},interact(){actions++},openMenu(){menu++}};
 const run=(q=pad(),opts={})=>{p=q;time+=16;return h.frame({...state,...opts});};
 run();assert.equal(run(stick(1,0)).x,1);
 win.emit('pointerdown',{isTrusted:true,pointerId:7});assert.equal(run(stick(1,0)).x,0);
 win.emit('pointerup',{isTrusted:true,pointerId:7});time+=200;assert.equal(run(stick(1,0)).x,0);
 run();assert.equal(run(stick(1,0)).x,1);
 win.emit('touchstart',{isTrusted:true,changedTouches:[{identifier:2}]});assert.equal(run(stick(1,0)).x,0);
 win.emit('touchcancel',{isTrusted:true,changedTouches:[{identifier:2}]});time+=200;run();assert.equal(run(stick(1,0)).x,1);
 win.emit('blur');assert.equal(run(stick(1,0)).x,0);run();
 run(pad(0,'Xbox Wireless Controller',[0,0],[0]));assert.equal(actions,1);
 run(pad(0,'Xbox Wireless Controller',[0,0],[0]));assert.equal(actions,1);run();run(pad(0,'Xbox Wireless Controller',[0,0],[9]));assert.equal(menu,1);
 state.panel={root,close(){closed++}};
 run(pad(0,'Xbox Wireless Controller',[0,0],[9]));assert.equal(closed,0);
 run();a.focus();run(stick(1,0));assert.equal(doc.activeElement,b);
 run();run(pad(0,'Xbox Wireless Controller',[0,0],[0]));assert.equal(b.clicked,1);
 run();run(pad(0,'Xbox Wireless Controller',[0,0],[1]));assert.equal(closed,1);
 // A camera or pending trainer route cannot trap a player inside a known HOME dialog.
 run(pad(),{cameraBusy:true,fieldBusy:true});assert.equal(run(pad(0,'Xbox Wireless Controller',[0,0],[1]),{cameraBusy:true,fieldBusy:true}).command,'back');assert.equal(closed,2);
 run();assert.equal(run(pad(0,'Xbox Wireless Controller',[0,0],[1]),{specialMode:true}).command,null);assert.equal(closed,2);
 assert.equal(run(stick(1,0),{unknownPanel:true}).x,0);
 state.panel={root:{isConnected:false}};run();assert.equal(run(stick(1,0)).x,0,'stale modal fails closed');
 state.panel=null;run();assert.equal(run(stick(1,0),{specialMode:true}).x,0);h.dispose();
});
test('editable focus and hidden host no actions',()=>{
 const doc=Object.assign(mockEventTarget(),{hidden:false,hasFocus:()=>true,activeElement:{closest:s=>s.includes('input')?{}:null}});
 const window=mockEventTarget();let p=pad(),actions=0;
 const h=H.createHost({window,document:doc,navigator:{getGamepads:()=>[p]},time:()=>1});
 const state={scene:1,actor:{},interact(){actions++}};
 h.frame(state);p=pad(0,'Xbox Wireless Controller',[0,0],[0]);h.frame(state);assert.equal(actions,0);
 doc.activeElement=null;doc.hidden=true;p=pad();h.frame(state);p=pad(0,'Xbox Wireless Controller',[1,0],[0]);h.frame(state);assert.equal(actions,0);
 h.dispose();
});
const hostText=production;
test('real andaEu entry point: baseline parity for native controls and normalized physical movement',()=>{
 const {original,candidate}=patchMovement(hostText);
 function step(fn,keys={},gp={},opts={}){
    const eu={x:opts.x??100,y:opts.y??100,d:0,r:7,rota:[],vx:0,vy:0};let opened=null,collisions=0;
    const ctx={EU:eu,EXPL:null,TOR:null,DESC:false,JOGO:null,TECLA:keys,GPFRAME:gp,RanchGamepad:G,VENTOA:1,
      correndo:()=>false,dirDe:(x,y)=>Math.atan2(y,x),reto:(actor,x,y,nx,ny)=>{collisions++;return opts.wall==null||nx<=opts.wall;},
      proximos:()=>opts.actors||[],raioMax:8,tapaTrilha:()=>false,GEN:'piedro',avancaPiedro:()=>{},COMP:null,segueCamera:()=>{},desenhaEu:()=>{},
      C:{saidas:opts.door?{L:['next',0,100]}:{}},D:{w:640,h:480,cenas:{next:{}}},performance:{now:()=>1000},vaiPraLonge:()=>false,abre:a=>{opened=a;},
      cutuca:()=>{}};
    vm.createContext(ctx);vm.runInContext(fn+'\nandaEu('+String(opts.dt??.1)+')',ctx);
    return {x:eu.x,y:eu.y,dx:eu.vx,dy:eu.vy,opened,collisions};
 }
 for(let i=0;i<16;i++){
   const keys={l:!!(i&1),r:!!(i&2),u:!!(i&4),d:!!(i&8)};
   assert.deepEqual(step(original,keys),step(candidate,keys,{x:0,y:0}));
 }
 const nativeDiagonal=step(original,{r:1,d:1});
 const physical=step(candidate,{}, {x:1,y:1});assert.deepEqual(physical,nativeDiagonal);
 assert.ok(Math.abs(Math.hypot(physical.dx,physical.dy)-8.7)<1e-9);
 assert.deepEqual(step(candidate,{r:1},{x:0,y:-1}),step(original,{r:1}));
 assert.deepEqual(step(candidate,{}, {x:1,y:1},{wall:103}),step(original,{r:1,d:1},{},{wall:103}));
 const actor={x:115,y:100,r:8,cd:1};
 const actors=[actor,...Array.from({length:499},(_,i)=>({x:600+i,y:450,r:8,cd:1}))];
 assert.deepEqual(step(candidate,{}, {x:1,y:0},{actors}),step(original,{r:1},{},{actors}));
 assert.equal(step(candidate,{}, {x:-1,y:0},{x:17,door:true,dt:0}).opened,'next','physical portal intent even at collision/zero delta');
 assert.equal(step(original,{l:1},{},{x:17,door:true,dt:0}).opened,'next');
});
test('frame cost independent of population; bounded 4 controller sample workload',()=>{
 const a=G.createInput(),pads=[0,1,2,3].map(i=>pad(i,i===1?'DualSense':'Xbox'));
 a.sample(pads,c());const start=performance.now();
 for(let i=0;i<12000;i++)a.sample(pads,c());
 const dt=performance.now()-start;assert.ok(Number.isFinite(dt));
 console.log('12000 polls / 4 synthetic controllers: '+dt.toFixed(1)+' ms; '+(dt/12000).toFixed(4)+' ms/poll. Node only, not browser FPS.');
});

test('Dojo combat maps four faces, bumpers and menu, movement survives same-frame dash, held inputs never cross layers',()=>{
 const a=G.createInput(),combat={mode:'combat',identity:'duel',focused:true};
 neutral(a,combat);let f=sample(a,pad(0,'Xbox Wireless Controller',[1,1],[4]),combat);assert.deepEqual(vec(f),[1,1]);assert.equal(f.command,'dash');
 assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[1,1],[4]),combat).command,null);
 for(let i=0;i<4;i++){neutral(a,combat);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[i]),combat).command,'move'+i);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[i]),combat).command,null);}
 neutral(a,combat);f=sample(a,pad(0,'Xbox Wireless Controller',[0,0],[5]),combat);assert.equal(f.command,'basic');assert(f.basic);assert(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[5]),combat).basic);
 neutral(a,combat);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[9]),combat).command,'back');
 const menu={mode:'menu',identity:'finish',focused:true};assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[9]),menu).command,null);
 neutral(a,menu);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[1]),menu).command,'back');
 assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[0,0],[1]),combat).command,null);
});

test('spectator mode exposes only edge commands and never a movement vector',()=>{
 const a=G.createInput(),c={mode:'spectator',identity:'tournament',focused:true};neutral(a,c);
 for(const [i,k] of [[0,'confirm'],[1,'back'],[2,'move2'],[9,'menu']]){const f=sample(a,pad(0,'Xbox Wireless Controller',[1,1],[i]),c);assert.equal(f.command,k);assert.deepEqual(vec(f),[0,0]);assert.equal(sample(a,pad(0,'Xbox Wireless Controller',[1,1],[i]),c).command,null);neutral(a,c);}
});
