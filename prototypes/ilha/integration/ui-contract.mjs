// Browser-only contract probe. Use a reviewed adapter with equivalent view/locator shape.
// This does not simulate a real Android device or actual keyboard/touch.
function check(condition,message){if(!condition)throw new Error(message);}
function freeze(obj){Object.freeze(obj);for(const value of Object.values(obj))if(value&&typeof value==='object'&&!Object.isFrozen(value))freeze(value);return obj;}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
export async function runUiContract({root,mountQuestUI,view,locate,expectedIntent}){
 check(root&&typeof mountQuestUI==='function'&&typeof locate==='function','invalid UI adapter');
 const received=[];const input=freeze(JSON.parse(JSON.stringify(view)));
 const before=JSON.stringify(input);
 const controller=mountQuestUI(root,{onIntent:intent=>received.push(JSON.parse(JSON.stringify(intent)))});
 check(controller&&typeof controller.render==='function'&&typeof controller.destroy==='function','mount contract');
 try {
  controller.render(input);
  check(received.length===0,'render emitted an intent');
  check(JSON.stringify(input)===before,'render mutated view');
  controller.render(input);controller.render(input);
  check(received.length===0,'re-render emitted an intent');
  const button=locate(root);
  check(button&&typeof button.click==='function','expected action not found');
  check(!button.disabled,'expected action disabled');
  button.click();
  check(received.length===1,'expected exactly one intent from click, even after re-render');
  check(same(Object.keys(received[0]).sort(),['targetId','type']),'UI manufactured verified event fields');
  check(received[0].type===expectedIntent.type&&received[0].targetId===expectedIntent.targetId,'wrong intent');
  controller.destroy();
  button.click(); // a stale reference must not still deliver a handler
  check(received.length===1,'destroy left live handler on stale control');
  const second=mountQuestUI(root,{onIntent:intent=>received.push(JSON.parse(JSON.stringify(intent)))});
  try{
   second.render(input);check(received.length===1,'remount emitted intent');
   locate(root).click();check(received.length===2,'remount emitted duplicate or missing intent');
  }finally{second.destroy();}
  return {passed:1,tests:['render puro','intenção sem fato verificado','sem duplicação em re-render','destroy/remount']};
 }catch(e){try{controller.destroy();}catch{}throw e;}
}
// Minimal synthetic UI adapter used only to prove the test harness works.
export function syntheticUI(root,{onIntent}){
 let button,listener;
 function unbind(){if(button&&listener)button.removeEventListener('click',listener);button=listener=null;}
 return {render(view){
  unbind();root.replaceChildren();
  button=document.createElement('button');button.textContent='Aceitar';
  listener=()=>onIntent({type:'accept',targetId:view.interaction.targetId});
  button.addEventListener('click',listener);root.append(button);
 },destroy(){unbind();root.replaceChildren();}};
}
export const syntheticView={status:'available',steps:[],rewardClaimable:false,rewardClaimed:false,interaction:{targetId:'npc-pescador'}};
export const syntheticIntent={type:'accept',targetId:'npc-pescador'};
