(function(){
'use strict';
const $=id=>document.getElementById(id),D=window.DOJO_DATA,A=window.DOJO_ASSETS,E=window.DojoEngine;
const TYPES={normal:['Normal','#87958b'],fire:['Fogo','#c65d43'],water:['Água','#397bb0'],electric:['Elétrico','#aa8416'],grass:['Planta','#438d53'],ice:['Gelo','#4f9da6'],fighting:['Lutador','#ad644d'],poison:['Venenoso','#9b6299'],ground:['Terra','#9a7749'],flying:['Voador','#6f83b5'],psychic:['Psíquico','#ce668f'],bug:['Inseto','#849042'],rock:['Pedra','#a18a54'],ghost:['Fantasma','#725f9b'],dragon:['Dragão','#655ac1'],dark:['Sombrio','#5e6475'],steel:['Aço','#65868b'],fairy:['Fada','#c5749d']};
const STAT={hp:'HP',attack:'Ataque',defense:'Defesa','special-attack':'At. Esp.','special-defense':'Def. Esp.',speed:'Vel.',accuracy:'Precisão',evasion:'Evasão'};
const cats={physical:'Físico',special:'Especial',status:'Status'};
const geoText={self:'Em si',tile:'Célula marcada',cross:'Área larga',all:'Toda a arena',tracking:'Rastreia o alvo'};
const stText={paralysis:'Paralisia',burn:'Queimadura',poison:'Veneno'};
const canvas=$('arena'),g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
const imageMap=new Map();function img(src){if(!imageMap.has(src)){let i=new Image();i.src=src;imageMap.set(src,i);}return imageMap.get(src)}
img(A.map);img(A.trainer);for(const species of Object.values(A.sprites))for(const anim of Object.values(species))for(const side of Object.values(anim))for(const f of side.frames)img(f);
let battle,busy=false,timing=null,visual=null,display=null,oldIntent=null,serial=0;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const T=type=>TYPES[type]||[type,'#728c80'];
function tag(type){let e=document.createElement('span');e.className='tag';e.style.setProperty('--c',T(type)[1]);e.textContent=T(type)[0];return e;}
function h(el,txt){el.textContent=txt;}
function cell(p){return {x:108+p.x*22,y:69+p.y*20};}
function pstate(){return display||battle.p;}
function currentIntent(){return oldIntent||battle.intent;}
function stageText(p){return Object.entries(p.stages).filter(([k,v])=>v).map(([k,v])=>STAT[k]+(v>0?' +':' ')+v).join(' · ');}
function renderHud(p,id){
 const div=$(id);div.replaceChildren();const line=document.createElement('div');line.className='line';const title=document.createElement('span');title.className='who';title.textContent=(p.side===0?'◆ ':'')+p.name;const hp=document.createElement('span');hp.className='hpp';hp.textContent=p.hp+' / '+p.maxHp+' HP';line.append(title,hp);
 const b=document.createElement('div');b.className='bar';const fill=document.createElement('i');fill.style.width=(p.hp/p.maxHp*100)+'%';fill.className=p.hp/p.maxHp<.25?'critical':p.hp/p.maxHp<.5?'low':'';b.append(fill);
 const chips=document.createElement('div');chips.className='badge-row';for(const t of p.types)chips.append(tag(t));const st=document.createElement('span');st.className='smalltag';st.textContent=[stText[p.status]||'',p.confusion?'Confusão':'',stageText(p)].filter(Boolean).join(' · ');chips.append(st);div.append(line,b,chips);
}
function renderStats(){
 const sg=$('stats');sg.replaceChildren();for(const p of battle.p){const block=document.createElement('div'),t=document.createElement('strong');t.textContent=p.name+' · BST '+p.bst;block.append(t);for(const [k,v]of Object.entries(p.stats)){const line=document.createElement('div');line.className='stat-line';const s=document.createElement('span'),b=document.createElement('b');s.textContent=STAT[k];b.textContent=k==='hp'?v:E.effective(p,k);line.append(s,b);block.append(line);}sg.append(block);}
}
function renderIntent(){
 const e=$('intent');e.replaceChildren();const i=currentIntent();const pill=document.createElement('span');pill.className='call';pill.textContent=busy?'RESOLUÇÃO':'INTENÇÃO';e.append(pill);
 let title='',sub='',detail='';
 if(battle.result&&!busy){title=battle.result.winner===null?'Empate':battle.p[battle.result.winner].name+' venceu';sub=battle.result.reason;}
 else if(i.kind==='move'){const m=D.moves[i.key];title=battle.p[1].name+' anuncia '+m.name;sub=T(m.type)[0]+' · '+cats[m.category]+' · '+geoText[i.geometry];if(i.geometry==='all')sub+=' • Esquiva não sai da área';if(i.geometry==='tracking')sub+=' • acompanha o alvo';if(i.recovery)sub+=' • 1 rodada de recuperação';
  if(m.category!=='status'){const [p,o]=battle.p;const lo=E.damage(m,o,p,D,85),hi=E.damage(m,o,p,D,100);detail='Dano previsto '+lo+'–'+hi+' HP (sem crítico)';}else detail=m.key==='protect'?'Bloqueio +4':'Movimento de status';
 }else if(i.kind==='recovery'){title=battle.p[1].name+' está se recuperando';sub='Sem golpe nesta rodada';}
 else if(i.kind==='step'){title=battle.p[1].name+' prepara esquiva';sub='O rival também precisa acertar o tempo';}
 else if(i.kind==='guard'){title=battle.p[1].name+' prepara guarda';sub='Reduz o dano recebido em 50%';}
 else{title=battle.p[1].name+' observa a arena';sub='Vai esperar uma oportunidade';}
 const txt=document.createElement('div');const a=document.createElement('div'),b=document.createElement('div');a.className='intent-main';a.textContent=title;b.className='intent-sub';b.textContent=sub;txt.append(a,b);e.append(txt);if(detail){const dt=document.createElement('span');dt.className='details';dt.textContent=detail;e.append(dt);}
}
function renderMoves(){
 const p=battle.p[0],o=battle.p[1],box=$('moves'),pm=battle.possibleMoves(p,o),recovery=p.recoverTurn===battle.turn;box.replaceChildren();
 for(let idx=0;idx<p.moves.length;idx++){
  let s=p.moves[idx],m=D.moves[s.key],button=document.createElement('button');button.className='move';const opt=pm.find(x=>x.key===s.key);button.disabled=busy||!!battle.result||!opt?.available;button.dataset.move=s.key;button.setAttribute('aria-label',m.name+' '+T(m.type)[0]+', '+cats[m.category]+', PP '+s.pp+(opt?.reason?', '+opt.reason:''));button.addEventListener('click',()=>choose({kind:'move',key:s.key}));
  const b=document.createElement('strong'),cap=document.createElement('span');b.textContent=m.name;cap.className='keycap';cap.textContent=idx+1;b.append(cap);button.append(b);
  const meta=document.createElement('div');meta.className='meta';meta.append(tag(m.type));let desc=document.createElement('span');desc.textContent=cats[m.category]+(m.category==='status'?'':(' · '+E.variablePower(m,p,o)))+' · PP '+s.pp+'/'+m.pp;meta.append(desc);button.append(meta);
  let desc2=document.createElement('div');desc2.className='desc';if(s.ready>battle.turn){desc2.className+=' cool';desc2.textContent='Recarga '+(s.ready-battle.turn)+' r.';}
  else if(opt?.reason){desc2.textContent=opt.reason;desc2.className+=' cool';}
  else if(m.category==='status'){desc2.textContent=m.key==='protect'?'Bloqueia · +4':m.key==='splash'?'Sem efeito':m.key==='thunder-wave'?'Paralisia · 90%':m.stats.map(x=>(STAT[x.stat]||x.stat)+(x.change>0?' +':' ')+x.change).join(' · ')||'Status';}
  else {let ef=E.effectiveness(m.type,o.types,D);desc2.textContent=(ef===0?'Imune':ef!==1?'×'+ef:'Neutro')+' · '+(m.accuracy==null?'sempre':m.accuracy+'%')+' · '+geoText[E.geometry(m).kind];if(ef>1)desc2.className+=' super';if(ef===0)desc2.className+=' immune';}
  button.append(desc2);if(m.priority)button.title='Prioridade '+(m.priority>0?'+':'')+m.priority;box.append(button);
 }
 if(recovery&&!battle.result){const b=document.createElement('button');b.className='move';b.textContent='Recuperar fôlego';b.disabled=busy;b.addEventListener('click',()=>choose({kind:'recovery'}));box.append(b);}
 $('actionStatus').textContent=recovery?'Você precisa recuperar nesta rodada':'Uma ação por rodada · sem cronômetro';
 const can=battle.defenseAvailable(p)&&!recovery&&!busy&&!battle.result;$('step').disabled=!can;$('guard').disabled=!can;$('wait').disabled=busy||!!battle.result||recovery;$('direction').disabled=busy||!!battle.result;
 const ch=$('charges');ch.replaceChildren();const text=document.createElement('span');text.textContent='Defesas: '+p.defenses+'/3'+(p.defenseReady>battle.turn?' · recarga':'' );const dots=document.createElement('div');dots.className='dots';for(let k=0;k<3;k++){let i=document.createElement('i');if(k<p.defenses)i.className='on';dots.append(i);}ch.append(text,dots);
}
function renderResult(){
 const box=$('result');box.replaceChildren();box.className='result';if(!battle.result||busy)return;box.className+=' show';const b=document.createElement('strong');b.textContent=battle.result.winner===0?'Vitória no Dojo':battle.result.winner===1?'Derrota no treino':'Empate';const p=document.createElement('div');p.textContent=battle.result.reason+' · nenhum efeito permanente no rancho.';const r=document.createElement('button');r.textContent='Repetir mesma luta';r.addEventListener('click',()=>start(battle.options));box.append(b,p,r);
}
function render(){if(!battle)return;renderHud(pstate()[0],'playerHud');renderHud(pstate()[1],'enemyHud');h($('turn'),'RODADA '+(busy?Math.max(1,battle.turn-(battle.result?0:1)):battle.turn));h($('phase'),battle.result&&!busy?'Encerrada':busy?'Resolução':battle.p[0].recoverTurn===battle.turn?'Recuperar':'Sua decisão');renderIntent();renderMoves();renderStats();renderResult();}
function log(txt,cls=''){const d=document.createElement('div');d.className=cls;d.textContent=txt;$('log').append(d);while($('log').children.length>90)$('log').firstChild.remove();$('log').scrollTop=$('log').scrollHeight;}
function start(options){
 serial++;cancelTiming();busy=false;display=null;oldIntent=null;visual=null;
 battle=new E.Battle(D,options);$('log').replaceChildren();log('Treino iniciado: '+battle.p[0].name+' × '+battle.p[1].name+' · semente '+battle.seed,'turn-head');
 h($('hint'),'Leia a intenção. Esquivar é uma ação por tempo; não existem células seguras indicadas.');render();
}
function cancelTiming(){if(timing){clearTimeout(timing.timer);cancelAnimationFrame(timing.frame);}timing=null;$('timing').hidden=true;h($('timingProgress'),'');$('timingProgress').style.transform='scale(1.8)';}
function targetStep(){
 let p=battle.p[0],o=battle.p[1],l=battle.adjacent(p,o),dir=$('direction').value;
 if(dir==='auto'){l.sort((a,b)=>E.dist(b,o.position)-E.dist(a,o.position)||a.x-b.x||a.y-b.y);return l[0];}
 const delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[dir];return l.find(c=>c.x===p.position.x+delta[0]&&c.y===p.position.y+delta[1]);
}
function beginTiming(){
 if(busy||battle.result||timing)return;const to=targetStep();if(!to){h($('hint'),'Essa direção está bloqueada. Escolha outra direção de passo.');return;}
 if(!battle.valid({kind:'step',to},battle.p[0],battle.p[1]))return;
 const profile=E.timingProfile(battle.intent),started=performance.now();timing={to,profile,started,timer:null,frame:null};$('timing').hidden=false;
 h($('timingTitle'),'Sinta o impacto');$('timingTap').focus({preventScroll:true});h($('hint'),'A esquiva já ocupa sua ação. Toque no momento do impacto.');
 function tick(now){if(!timing)return;const e=now-started;const u=Math.min(1,e/profile.windup);$('timingProgress').style.transform='scale('+(1.8-1.35*u).toFixed(3)+')';timing.frame=requestAnimationFrame(tick);}
 timing.frame=requestAnimationFrame(tick);timing.timer=setTimeout(()=>finishTiming(profile.windup+1),profile.windup+60);
}
function finishTiming(elapsed){
 if(!timing)return;const to=timing.to;let ms=elapsed??(performance.now()-timing.started);cancelTiming();choose({kind:'step',to,timingMs:ms});
}
async function choose(a){
 if(busy||battle.result||timing)return;const token=serial,before=battle.snapshot();
 let out;try{out=battle.resolve(a);}catch(err){h($('hint'),err.message);return;}
 busy=true;display=before.p;oldIntent=before.intent;h($('hint'),'Resolvendo as ações…');render();log('Rodada '+out.turn,'turn-head');
 for(const event of out.events){if(token!==serial)return;visual={event,start:performance.now(),duration:event.kind==='attack'?420:event.kind==='step'?300:220};
  log(event.msg,event.result==='hit'?'hit':'');if(event.kind==='step')display[event.side].position={...event.to};
  if(event.hp)display.forEach((p,i)=>p.hp=event.hp[i]);renderHud(display[0],'playerHud');renderHud(display[1],'enemyHud');
  await pause(visual.duration);if(token!==serial)return;
 }
 visual=null;display=null;oldIntent=null;busy=false;h($('hint'),battle.result?'Treino encerrado. Você pode repetir a semente ou mudar o confronto.':out.player.kind==='step'?'Esquiva: '+({perfect:'tempo certo — o deslocamento só evita se sair da área.',early:'cedo demais — nenhum deslocamento.',late:'tarde demais — nenhum deslocamento.'}[out.player.timing]||''):'A IA já anunciou a próxima ação. Escolha seu contra-ataque.');render();
}
function drawImage(src,...args){const im=img(src);if(im.complete&&im.naturalWidth)g.drawImage(im,...args);}
function draw(t){
 g.clearRect(0,0,352,208);drawImage(A.map,0,0,352,208);if(!battle){requestAnimationFrame(draw);return;}
 g.lineWidth=.6;const intent=currentIntent(),hazard=intent?.kind==='move'&&intent.geometry!=='self';const e=visual?.event;
 for(const c of E.cells()){const p=cell(c);g.strokeStyle='#426f5950';g.strokeRect(p.x-11,p.y-10,22,20);if(hazard&&intent.cells.some(q=>q.x===c.x&&q.y===c.y)){g.fillStyle=intent.geometry==='tracking'?'#df925143':'#db68404d';g.fillRect(p.x-10,p.y-9,20,18);g.strokeStyle='#e68147bb';g.strokeRect(p.x-10,p.y-9,20,18);}}
 drawImage(A.trainer,39,130,24,32);
 const ps=pstate().map((p,i)=>({p,i,xy:cell(p.position)}));
 if(visual&&e.kind==='step'&&e.from){let a=cell(e.from),b=cell(e.to),u=Math.min(1,(t-visual.start)/visual.duration);ps[e.side].xy={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};}
 if(visual&&e.kind==='attack'&&e.move&&E.geometry(D.moves[e.move]).kind==='tile'&&e.target!=null){let a=ps[e.side],b=ps[e.target],u=Math.sin(Math.PI*Math.min(1,(t-visual.start)/visual.duration))*.42;a.xy={x:a.xy.x+(b.xy.x-a.xy.x)*u,y:a.xy.y+(b.xy.y-a.xy.y)*u};}
 ps.sort((a,b)=>a.xy.y-b.xy.y);
 for(const f of ps){const p=f.p,xy=f.xy,other=pstate()[1-p.side],side=other.position.x>=p.position.x?'right':'left',anim=visual&&e.side===p.side&&e.kind==='attack'?'attack':visual&&e.target===p.side&&(e.result==='hit'||e.kind==='damage')?'hurt':'idle',sprite=A.sprites[p.key][anim][side],idx=anim==='idle'?Math.floor(t/180)%sprite.frames.length:Math.min(sprite.frames.length-1,Math.floor((t-visual.start)/Math.max(1,visual.duration)*sprite.frames.length));
  g.save();if(!p.hp)g.globalAlpha=.45;g.fillStyle='rgba(22,48,38,.3)';g.beginPath();g.ellipse(xy.x,xy.y+1,8,3,0,0,Math.PI*2);g.fill();const sc=sprite.scale;drawImage(sprite.frames[Math.max(0,idx)]||sprite.frames[0],Math.round(xy.x-sprite.w*sc/2),Math.round(xy.y-(sprite.h-sprite.offset)*sc),Math.round(sprite.w*sc),Math.round(sprite.h*sc));g.restore();
  if(p.side===0&&p.hp){g.fillStyle='#8cf5a0';g.strokeStyle='#27583d';g.beginPath();g.moveTo(xy.x,xy.y-28);g.lineTo(xy.x-4,xy.y-34);g.lineTo(xy.x+4,xy.y-34);g.closePath();g.fill();g.stroke();}
 }
 if(visual){const u=Math.min(1,(t-visual.start)/visual.duration),target=e.target==null?e.side:e.target;if(target!=null){const xy=cell(pstate()[target].position);if(e.kind==='attack'||e.kind==='damage'||e.kind==='guard'||e.kind==='buff'){
  const colour=e.move?T(D.moves[e.move].type)[1]:e.kind==='guard'?'#b9e6ff':'#f0bd7a';g.save();g.globalAlpha=1-u*.7;g.strokeStyle=colour;g.lineWidth=2;g.beginPath();g.ellipse(xy.x,xy.y-9,10+u*14,8+u*12,0,0,Math.PI*2);g.stroke();g.restore();
  let text=e.amount!=null?'−'+e.amount+' HP':({evade:'FORA DA ÁREA',protect:'PROTEGIDO',miss:'ERROU',immune:'IMUNE',none:'NADA'})[e.result]|| (e.kind==='guard'?'DEFESA':e.kind==='buff'?'BOOST':'');if(text){g.font='bold 8px system-ui';g.textAlign='center';g.strokeStyle='#27483d';g.lineWidth=2;g.strokeText(text,xy.x,xy.y-25-u*10);g.fillStyle='#fff9e6';g.fillText(text,xy.x,xy.y-25-u*10);}
 }}}
 if(timing){const u=Math.min(1,(t-timing.started)/timing.profile.windup);const xy=cell(battle.p[0].position);g.strokeStyle=u>.83?'#ffe7b6':'#dc8b62';g.lineWidth=2;g.beginPath();g.arc(xy.x,xy.y-9,34-23*u,0,Math.PI*2);g.stroke();}
 requestAnimationFrame(draw);
}
function setupSelect(sel){sel.replaceChildren();for(const s of Object.values(D.species)){let o=document.createElement('option');o.value=s.name.toLowerCase();o.textContent=s.name+' · BST '+s.bst;sel.append(o);}}
function selected(id){return Array.from($(id).querySelectorAll('input:checked')).map(x=>x.value);}
function setupMoves(key,box,prev){
 const s=D.species[key];box.replaceChildren();for(const item of s.learnset){const m=D.moves[item.id],label=document.createElement('label'),ch=document.createElement('input');ch.type='checkbox';ch.value=item.id;ch.checked=(prev||s.defaultMoves).includes(item.id);label.append(ch,document.createTextNode(m.name));let sub=document.createElement('small');sub.textContent=T(m.type)[0]+' · '+cats[m.category];label.append(sub);box.append(label);ch.addEventListener('change',()=>{if(box.querySelectorAll('input:checked').length>4)ch.checked=false;setupNote();});}
}
function setupNote(){let a=selected('pPick'),b=selected('ePick');h($('setupNote'),'Seu repertório: '+a.length+'/4 · Rival: '+b.length+'/4. Somente golpes reais implementados; os outros ficam indisponíveis.');$('start').disabled=!a.length||!b.length;}
function showSetup(){
 const opt=battle.options;$('pSelect').value=opt.player;$('eSelect').value=opt.enemy;$('seed').value=opt.seed;setupMoves(opt.player,$('pPick'),opt.playerMoves);setupMoves(opt.enemy,$('ePick'),opt.enemyMoves);setupNote();$('setup').showModal();
}
$('change').addEventListener('click',()=>{if(!busy&&!timing)showSetup()});$('reset').addEventListener('click',()=>start(battle.options));$('closeSetup').addEventListener('click',()=>$('setup').close());
$('pSelect').addEventListener('change',()=>{setupMoves($('pSelect').value,$('pPick'));setupNote();});$('eSelect').addEventListener('change',()=>{setupMoves($('eSelect').value,$('ePick'));setupNote();});
$('randomSeed').addEventListener('click',()=>$('seed').value=String((Date.now()>>>0)||1));
$('start').addEventListener('click',()=>{let a=selected('pPick'),b=selected('ePick');if(!a.length||!b.length)return;const opts={player:$('pSelect').value,enemy:$('eSelect').value,playerMoves:a,enemyMoves:b,seed:Number($('seed').value)||1};$('setup').close();start(opts)});
$('guard').addEventListener('click',()=>choose({kind:'guard'}));$('step').addEventListener('click',beginTiming);$('wait').addEventListener('click',()=>choose({kind:'wait'}));
$('timingTap').addEventListener('pointerdown',e=>{e.preventDefault();finishTiming();});$('timingTap').addEventListener('click',e=>{if(e.detail===0)finishTiming();});$('timing').addEventListener('pointerdown',e=>{if(e.target!==$('timingTap')){e.preventDefault();finishTiming();}});
document.addEventListener('keydown',e=>{if($('setup').open||['SELECT','INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;
 if(timing&&(e.code==='Space'||e.key==='Enter')){e.preventDefault();if(!e.repeat)finishTiming();return;}
 if(e.repeat||busy||timing||battle.result)return;
 let key=e.key.toLowerCase();if(/^[1-4]$/.test(key)){const m=battle.p[0].moves[Number(key)-1];if(m){e.preventDefault();choose({kind:'move',key:m.key});}}else if(key==='d'){e.preventDefault();choose({kind:'guard'});}else if(key==='e'){e.preventDefault();beginTiming();}else if(key==='w'){e.preventDefault();choose({kind:'wait'});}
});
setupSelect($('pSelect'));setupSelect($('eSelect'));start({player:'minun',enemy:'garchomp',seed:94});requestAnimationFrame(draw);
window.__DOJO_TEST__={getBattle:()=>battle,choose,start,beginTiming,finishTiming,getTiming:()=>timing};
})();
