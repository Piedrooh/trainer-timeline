/* INPUT-01 — physical controllers. Independent, read-only Gamepad API sampler.
 * No keyboard event injection, no save state, no own render loop. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.RanchGamepad=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const ZERO=Object.freeze({x:0,y:0});
  const DIRS=Object.freeze([[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]].map(([x,y])=>Object.freeze({x,y})));
  const AXIS_STEP=Math.PI/4;
  const rawAxis=x=>typeof x==='number'&&Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;
  const button=(p,i)=>{const b=p.buttons?.[i];return !!(b && (b.pressed===true || Number.isFinite(b.value)&&b.value>=.5));};
  function connectedPads(pads){
    const slots=new Map();
    for(let i=0;i<Math.min(Number.isFinite(pads?.length)?pads.length:0,16);i++){
      const p=pads[i]; if(!p||p.connected===false||!Number.isInteger(p.index)||p.index<0||p.index>255)continue;
      if(!slots.has(p.index))slots.set(p.index,p);
    }
    return slots;
  }
  function standard(p){return p.mapping==='standard' && p.axes?.length>=2 && p.buttons?.length>=16;}
  function profile(p){return /dualsense|dualshock|playstation|sony|054c/i.test(String(p.id))?'playstation': /xbox|xinput|045e/i.test(String(p.id))?'xbox':'standard';}
  function readPad(p,s,enter,exit,hyst){
    const x=rawAxis(p.axes[0]),y=rawAxis(p.axes[1]),r=Math.hypot(x,y),a=Math.atan2(y,x);
    s.stick=r>=(s.stick?exit:enter);
    if(!s.stick)s.sector=null;
    else{
      const next=((Math.round(a/AXIS_STEP)%8)+8)%8;
      if(s.sector===null)s.sector=next;
      else{
        const delta=Math.atan2(Math.sin(a-s.sector*AXIS_STEP),Math.cos(a-s.sector*AXIS_STEP));
        if(Math.abs(delta)>AXIS_STEP/2+hyst)s.sector=next;
      }
    }
    const d=[button(p,14),button(p,15),button(p,12),button(p,13)];
    const hasD=d.some(Boolean);
    // Opposing D-pad directions neutralize each other; never use analog if D-pad held.
    const dir=hasD?{x:Number(d[1])-Number(d[0]),y:Number(d[3])-Number(d[2])}:s.sector===null?ZERO:DIRS[s.sector];
    const held={confirm:button(p,0),back:button(p,1),menu:button(p,9),move2:button(p,2),move3:button(p,3),dash:button(p,4),basic:button(p,5)};
    // Re-arm only after all mapped inputs are neutral; using exit threshold is deliberate.
    const neutral=r<exit&&!hasD&&!Object.values(held).some(Boolean);
    return {dir,held,neutral,activity:!neutral&&(!!dir.x||!!dir.y||Object.values(held).some(Boolean))};
  }
  function createInput(options={}){
    const enter=options.deadzone??.24, exit=options.releaseDeadzone??enter*.75, hysteresis=(options.angleHysteresisDegrees??7)*Math.PI/180;
    if(!Number.isFinite(enter)||enter<=0||enter>=1||!Number.isFinite(exit)||exit<=0||exit>enter||
       !Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=AXIS_STEP/2)throw new RangeError('Invalid gamepad thresholds');
    let slots=new Map(),owner=null,ctxPrev=null,blockedPrev=true,unsupported=0;
    function disarm(){slots.forEach(s=>{s.armed=false;s.stick=false;s.sector=null;s.held={};s.dir=ZERO;});}
    function reset(){disarm();blockedPrev=true;}
    function release(){owner=null;reset();}
    function disconnected(index){if(owner===index){owner=null;disarm();}slots.delete(index);}
    function sample(pads,context={}){
      const current=connectedPads(pads);unsupported=0;
      for(const [index,s] of slots){const p=current.get(index);if(!p||String(p.id)!==s.id||!standard(p))disconnected(index);}
      const value=new Map();
      for(const [index,p] of current){
        if(!standard(p)){unsupported++;continue;}
        let s=slots.get(index);
        if(!s){s={id:String(p.id),profile:profile(p),armed:false,stick:false,sector:null,held:{},dir:ZERO};slots.set(index,s);}
        value.set(index,readPad(p,s,enter,exit,hysteresis));
      }
      const mode=context.mode==='field'||context.mode==='menu'||context.mode==='combat'||context.mode==='spectator'?context.mode:'blocked';
      const blocked=mode==='blocked'||context.hidden===true||context.focused===false||context.nativeActive===true||
        context.cameraBusy===true||context.transition===true||context.editing===true;
      const identity=context.identity??mode;
      const changed=!ctxPrev||ctxPrev.mode!==mode||ctxPrev.identity!==identity;
      ctxPrev={mode,identity};
      // A new context cannot consume held controls from earlier scene/modal.
      if(blocked!==blockedPrev||changed)disarm();
      blockedPrev=blocked;
      const result={x:0,y:0,nav:null,command:null,owner,profile:owner===null?null:slots.get(owner)?.profile??null,unsupported,armed:false};
      if(blocked)return result;
      // The frame which establishes neutral only arms; it cannot generate an event.
      for(const [index,s] of slots){
        const v=value.get(index);
        if(!s.armed&&v?.neutral){s.armed=true;s.held=v.held;s.dir=ZERO;}
      }
      if(owner===null){
        const candidates=[...slots.keys()].filter(i=>slots.get(i).armed&&value.get(i).activity).sort((a,b)=>a-b);
        if(candidates.length)owner=candidates[0];
      }
      result.owner=owner;result.profile=owner===null?null:slots.get(owner)?.profile??null;
      if(owner===null)return result;
      const s=slots.get(owner),v=value.get(owner);if(!s?.armed||!v)return result;
      result.armed=true;
      if(mode==='combat'){
        // Face buttons follow standard physical index; bumpers leave face buttons free for moves.
        const order=[['menu','back'],['dash','dash'],['confirm','move0'],['back','move1'],['move2','move2'],['move3','move3'],['basic','basic']];
        const edge=order.find(([key])=>v.held[key]&&!s.held[key]);
        result.command=edge?edge[1]:null;result.basic=!!v.held.basic;
        s.held=v.held;s.dir=v.dir;
        if(result.command!=='back'){result.x=v.dir.x;result.y=v.dir.y;}
        return result;
      }
      if(mode==='spectator'){
        const key=['back','menu','confirm','move2'].find(k=>v.held[k]&&!s.held[k]);
        result.command=key||null;s.held=v.held;s.dir=v.dir;return result;
      }
      let command=null;
      if(v.held.back&&!s.held.back)command='back';
      else if(v.held.menu&&!s.held.menu)command='menu';
      else if(v.held.confirm&&!s.held.confirm)command='confirm';
      const oldDir=s.dir;
      s.held=v.held;s.dir=v.dir;
      if(command){
        result.command=command==='confirm'&&mode==='field'?'interact':command;
        // No movement/nav or second action in the same command frame.
        return result;
      }
      if(mode==='field'){result.x=v.dir.x;result.y=v.dir.y;}
      else if((v.dir.x||v.dir.y)&&(oldDir.x!==v.dir.x||oldDir.y!==v.dir.y)){
        result.nav={x:v.dir.x,y:v.dir.y};
      }
      return result;
    }
    return {sample,reset,release,disconnected};
  }
  function readPhysical(navigator){try{return typeof navigator?.getGamepads==='function'?navigator.getGamepads():[];}catch(_){return [];}}
  function direction(native,pad){
    const n={x:Number(!!native?.r)-Number(!!native?.l),y:Number(!!native?.d)-Number(!!native?.u)};
    // An opposite-key pair still means native input is engaged; don't let pad take over.
    return native&&(native.l||native.r||native.u||native.d)?n:{x:pad?.x||0,y:pad?.y||0};
  }
  const BUTTONS='button:not([disabled]),[role="button"][tabindex]';
  function visibleButton(el){
    if(!el?.isConnected||el.disabled||el.getAttribute('aria-disabled')==='true'||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    const r=el.getBoundingClientRect();const style=el.ownerDocument?.defaultView?.getComputedStyle(el);
    return r.width>0&&r.height>0&&(!style||style.visibility==='visible'&&style.display!=='none');
  }
  function focusables(root,allow){return root?.isConnected?[...root.querySelectorAll(BUTTONS)].filter(e=>visibleButton(e)&&(!allow||allow(e))):[];}
  function focusAt(root,el){if((root.tagName==='DIALOG'||root.classList?.contains('pn')||el.closest?.('.ops.lista'))&&el.scrollIntoView)el.scrollIntoView({block:'nearest',inline:'nearest'});el.focus({preventScroll:true});}
  function initialFocus(root,list){const prefer=root.classList?.contains('pn')&&root.querySelector('.fs .f,.gr .f,.gt .gp,.bs button');return list.includes(prefer)?prefer:list[0];}
  function radialItems(root,list){
    // Layout may rotate/reflow with camera and portrait; use the action order, then Ficha.
    const actions=list.filter(e=>e.classList?.contains('pr-faz'));
    return actions.concat(list.filter(e=>!actions.includes(e)));
  }
  function radialSelect(root,nav,active,list){
    const ordered=radialItems(root,list);if(!ordered.length||(!nav.x&&!nav.y))return false;
    const i=ordered.indexOf(active),step=(nav.x||nav.y)>0?1:-1;
    focusAt(root,ordered[i<0?0:(i+step+ordered.length)%ordered.length]);return true;
  }
  function select(root,nav,active,allow){
    const list=focusables(root,allow);if(!list.length)return false;
    if(root.classList?.contains('pr-roda'))return radialSelect(root,nav,active,list);
    if(!list.includes(active)){focusAt(root,initialFocus(root,list));return true;}
    const origin=active.getBoundingClientRect(),ox=origin.x+origin.width/2,oy=origin.y+origin.height/2;
    // The existing tournament bracket has two distant columns and a central start button.
    // Down from the final eligible card reaches Start rather than jumping sideways.
    if(root.classList?.contains('tor-chave')&&active.classList.contains('tc')&&nav.y>0){
      const below=list.filter(e=>e.classList.contains('tc')).map(e=>({e,r:e.getBoundingClientRect()})).filter(q=>Math.abs(q.r.x-origin.x)<origin.width/2&&q.r.y>origin.y+1).sort((a,b)=>a.r.y-b.r.y);
      const next=below[0]?.e||list.find(e=>e.classList.contains('tb'));
      if(next){focusAt(root,next);return true;}
    }
    const m=Math.hypot(nav.x,nav.y);if(!m)return false;
    let best=null,score=Infinity;
    for(const el of list){
      if(el===active)continue;
      const r=el.getBoundingClientRect(),dx=r.x+r.width/2-ox,dy=r.y+r.height/2-oy;
      const projection=(dx*nav.x+dy*nav.y)/m;if(projection<=1)continue;
      const perpendicular=Math.abs(-dx*nav.y+dy*nav.x)/m;
      const cost=Math.hypot(dx,dy)*(1+2*perpendicular/Math.max(1,projection));
      if(cost<score){score=cost;best=el;}
    }
    if(!best)return false;focusAt(root,best);return true;
  }
  function confirm(root,active,allow){
    const list=focusables(root,allow);
    // When focus wasn't established, only establish it; never click the first arbitrary item.
    if(!list.includes(active)){if(list[0])focusAt(root,root.classList?.contains('pr-roda')?radialItems(root,list)[0]:initialFocus(root,list));return false;}
    active.click();return true;
  }
  function runCommand(frame,host){
    if(frame.command==='interact'&&host.mode==='field')return host.interact?.();
    if(frame.command==='menu'&&host.mode==='field')return host.openMenu?.();
    if(frame.command==='back'&&host.mode==='field')return host.back?.();
    if(host.mode==='spectator'){if(frame.command==='confirm')return host.interact?.();if(frame.command==='back'||frame.command==='menu')return host.back?.();if(frame.command==='move2')return host.skip?.();return false;}
    if(host.mode==='combat')return host.combatAction?.(frame.command);
    if(host.mode!=='menu'||!host.root?.isConnected)return false;
    if(host.root.classList?.contains('pr-roda'))host.root.classList.add('gp-roda');else host.root.classList?.add('gp-panel');
    if(frame.command==='confirm')return confirm(host.root,host.activeElement,host.allow);
    if(frame.command==='back'||frame.command==='menu')return host.closeMenu?.();
    if(frame.nav)return select(host.root,frame.nav,host.activeElement,host.allow);
    return false;
  }
  function createHost({window,document,navigator,adapter=createInput(),time=()=>performance.now()}){
    const pointers=new Set(),touches=new Set();
    let nativeUntil=0, modeToken=null, lastScope=null, lastScene=null,lastMode=null, lastActor=null;
    const nativePulse=()=>{nativeUntil=time()+140;};
    const clear=()=>{pointers.clear();touches.clear();nativeUntil=0;adapter.reset();};
    const listeners=[];
    function listen(target,event,fn,options){target?.addEventListener(event,fn,options);listeners.push([target,event,fn,options]);}
    listen(window,'keydown',e=>{if(e.isTrusted)nativePulse();},{capture:true});
    listen(window,'pointerdown',e=>{if(e.isTrusted){pointers.add(e.pointerId);nativePulse();}},{capture:true});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(window,ev,e=>{pointers.delete(e.pointerId);if(e.isTrusted)nativePulse();},{capture:true});
    // Native touch listeners cover browsers whose touch joystick does not emit pointer events.
    listen(window,'touchstart',e=>{if(e.isTrusted){for(const t of e.changedTouches||[])touches.add(t.identifier);nativePulse();}},{capture:true,passive:true});
    for(const ev of ['touchend','touchcancel'])listen(window,ev,e=>{for(const t of e.changedTouches||[])touches.delete(t.identifier);if(e.isTrusted)nativePulse();},{capture:true,passive:true});
    listen(window,'blur',clear);
    listen(window,'pagehide',clear);
    listen(document,'visibilitychange',()=>{if(document.hidden)clear();});
    listen(window,'gamepaddisconnected',e=>adapter.disconnected(e.gamepad?.index));
    function frame(state,pads){
      const fieldBlocked=state.notReady||state.specialMode||state.unknownPanel||state.paused||(state.panel&&!state.panel.root?.isConnected);
      let mode=fieldBlocked?'blocked':state.panel?.root?.isConnected?'menu':state.fieldBusy?'blocked':state.combat?'combat':state.spectator?'spectator':'field';
      const scope=mode==='menu'?state.panel.root:null;
      const focused=document.hasFocus?.()!==false;
      const editable=document.activeElement?.closest?.('input,textarea,select,[contenteditable="true"]');
      const native=state.native||{};
      const nativeActive=!!(native.l||native.r||native.u||native.d||pointers.size||touches.size||state.nativeActive||time()<nativeUntil);
      if(lastScope!==scope||lastScene!==state.scene||lastMode!==mode||lastActor!==state.actor){modeToken={};lastScope=scope;lastScene=state.scene;lastMode=mode;lastActor=state.actor;}
      const f=adapter.sample(pads===undefined?readPhysical(navigator):pads,{mode,identity:modeToken,hidden:!!document.hidden,focused,nativeActive,cameraBusy:mode==='field'&&state.cameraBusy,transition:state.transition,editing:!!editable});
      if(f.command||f.nav){
        runCommand(f,{mode,root:scope,activeElement:document.activeElement,interact:state.interact,openMenu:state.openMenu,back:state.back,skip:state.skip,combatAction:state.combatAction,closeMenu:state.panel?.close,allow:state.panel?.allow});
      }
      return f;
    }
    return {frame,reset:clear,suspend(){adapter.reset();},dispose(){clear();for(const [t,e,f,o] of listeners)t?.removeEventListener(e,f,o);}};
  }
  return {createInput,readPhysical,direction,focusables,select,confirm,runCommand,createHost};
});
