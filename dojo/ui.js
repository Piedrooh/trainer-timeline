(function(){
'use strict';
const $=id=>document.getElementById(id),D=window.DOJO_DATA,A=window.DOJO_ASSETS,F=window.DOJO_VFX,E=window.ActionDojo;
const TYPES={normal:['Normal','#849387'],fire:['Fogo','#c35f45'],water:['Água','#397db0'],electric:['Elétrico','#a9861e'],grass:['Planta','#438b53'],ice:['Gelo','#579ca7'],fighting:['Lutador','#a76550'],poison:['Venenoso','#9b6598'],ground:['Terra','#a17c4f'],flying:['Voador','#7589b9'],psychic:['Psíquico','#cb6991'],bug:['Inseto','#849442'],rock:['Pedra','#a28b54'],ghost:['Fantasma','#735e9b'],dragon:['Dragão','#655bc1'],dark:['Sombrio','#60677a'],steel:['Aço','#66898c'],fairy:['Fada','#c67a9f']};
const ST={hp:'HP',attack:'Ataque',defense:'Defesa','special-attack':'At. Esp.','special-defense':'Def. Esp.',speed:'Vel.',accuracy:'Precisão',evasion:'Evasão'},CAT={physical:'Físico',special:'Especial',status:'Status'},STA={paralysis:'Paralisado',burn:'Queimado',poison:'Envenenado'};
const divLabels={free:'Livre',low:'Até 250 BST',mid:'251–400 BST',upper:'401–500 BST',high:'501–600 BST',super:'Acima de 600 BST'};
const S=type=>TYPES[type]||[type,'#829084'];
const canvas=$('arena'),g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
const imgs=new Map();function getImage(src){if(!imgs.has(src)){let i=new Image();i.src=src;imgs.set(src,i);}return imgs.get(src);}
getImage(A.map);getImage(A.trainer);for(const uri of Object.values(F.atlases))getImage(uri);
let b=null,running=false,begun=false,lastTime=null,acc=0,renderAt=0,logId=0,pending=null,div='free',beforeSetup=false,ended=false,target=null;
const keys=new Set(),moveButtons=[],fx=[];
const joy=$('joystick');let joyId=null,joyVector={dx:0,dy:0};
function clearJoy(){const id=joyId;joyId=null;joyVector={dx:0,dy:0};joy.style.setProperty('--jx','0px');joy.style.setProperty('--jy','0px');joy.classList.remove('active');if(id!==null&&joy.hasPointerCapture?.(id))joy.releasePointerCapture(id);}
function joyUpdate(e){
 const r=joy.getBoundingClientRect(),radius=Math.min(r.width,r.height)*.28,x=(e.clientX-r.left-r.width/2)/radius,y=(e.clientY-r.top-r.height/2)/radius,m=Math.hypot(x,y);
 const capped=Math.min(1,m),scale=m?capped/m:0,dead=.18,speed=Math.max(0,(capped-dead)/(1-dead));
 joy.style.setProperty('--jx',x*scale*radius+'px');joy.style.setProperty('--jy',y*scale*radius+'px');
 joyVector=m>dead?{dx:x/m*speed,dy:y/m*speed}:{dx:0,dy:0};
 if(!begun&&(joyVector.dx||joyVector.dy))begin();
}
function tag(t){let e=document.createElement('span');e.className='tag';e.style.setProperty('--c',S(t)[1]);e.textContent=S(t)[0];return e;}
function clearInput(){keys.clear();clearJoy();target=null;pending=null;drag=null;}
function hint(txt){$('hint').textContent=txt;}
function showCall(txt=''){$('arenaCallout').textContent=txt;$('arenaCallout').hidden=!txt;}
function seconds(n){return Math.max(0,n).toFixed(1)+' s';}
function start(opts,division='free'){
 b=new E.Battle(D,opts);for(const p of b.p)getImage(A.sprites[p.key].src);div=division;running=false;begun=false;ended=false;lastTime=null;acc=0;logId=0;fx.length=0;clearInput();$('log').replaceChildren();$('result').className='result';$('result').replaceChildren();hint('Mova-se para começar. Esquivar usa sua direção atual.');showCall('Use uma direção para começar');makeButtons();render(true);
 addLog('Treino: '+b.p[0].name+' × '+b.p[1].name+' · '+divLabels[div]+' · semente '+b.seed,'head');
}
function begin(){if(b.result)return;running=true;begun=true;showCall('');lastTime=null;render(true);}
function pause(){running=false;clearInput();lastTime=null;showCall('Treino pausado');render(true);}
function togglePause(){if(!b.result){if(running)pause();else begin();}}
function pInput(){
 let dx=0,dy=0;if(keys.has('w')||keys.has('arrowup'))dy--;if(keys.has('s')||keys.has('arrowdown'))dy++;if(keys.has('a')||keys.has('arrowleft'))dx--;if(keys.has('d')||keys.has('arrowright'))dx++;
 if(!dx&&!dy&&joyId!==null)return {...joyVector};
 if(!dx&&!dy&&target){let p=b.p[0],v={x:target.x-p.pos.x,y:target.y-p.pos.y},l=Math.hypot(v.x,v.y);if(l<2.4)target=null;else {dx=v.x;dy=v.y;}}
 const len=Math.hypot(dx,dy);return len?{dx:dx/len,dy:dy/len}:{dx:0,dy:0};
}
function command(kind,idx){
 if(!b||b.result||$('setup').open)return;
 if(!begun){begin();}else if(!running)return;
 const p=b.p[0],valid=kind==='dash'?b.canDash(p):kind==='guard'?b.canGuard(p):b.canCast(p,p.moves[idx]?.key);
 if(!valid)return;
 if(pending)return;pending=kind==='attack'?{attack:idx}:kind==='dash'?{dash:true,...pInput()}:{guard:true};
}
function addLog(txt,cls=''){const d=document.createElement('div');d.className=cls;d.textContent=txt;$('log').append(d);while($('log').children.length>60)$('log').firstChild.remove();$('log').scrollTop=$('log').scrollHeight;}
function updateLog(){
 for(const e of b.events){if(e.id<=logId)continue;logId=e.id;addLog(e.msg,e.result==='hit'?'hit':'');if(['attack','damage','buff','dash','guard'].includes(e.kind)){const visual={source:e.side==null?null:{...b.p[e.side].pos},target:e.target==null?null:{...b.p[e.target].pos}};fx.push({...e,visual});}}
 while(fx.length>25)fx.shift();
}
function stageText(p){return Object.entries(p.stages).filter(([k,v])=>v).map(([k,v])=>(ST[k]||k)+(v>0?' +':' ')+v).join(' · ');}
function hud(p,id){
 const box=$(id);box.replaceChildren();let row=document.createElement('div');row.className='line';let n=document.createElement('span');n.className='name';n.textContent=(p.side===0?'◆ ':'')+p.name;let hp=document.createElement('span');hp.className='hpp';hp.textContent=p.hp+' / '+p.maxHp+' HP';row.append(n,hp);
 let bar=document.createElement('div'),fill=document.createElement('i');bar.className='bar';fill.style.width=p.hp/p.maxHp*100+'%';if(p.hp/p.maxHp<.25)fill.className='crit';else if(p.hp/p.maxHp<.5)fill.className='low';bar.append(fill);
 let badges=document.createElement('div');badges.className='badges';for(const t of p.types)badges.append(tag(t));let state=document.createElement('span');state.className='state';state.textContent=[STA[p.status],p.confusion?'Confusão':'',stageText(p),p.protectUntil>b.time?'Protect ativo':'',p.guardUntil>b.time?'Guarda':''].filter(Boolean).join(' · ');badges.append(state);box.append(row,bar,badges);
}
function statPanel(){
 const box=$('stats');box.replaceChildren();for(const p of b.p){const item=document.createElement('div'),title=document.createElement('strong');title.textContent=p.name+' · BST '+p.bst;item.append(title);for(const [k,v] of Object.entries(p.stats)){let row=document.createElement('div');row.className='statline';let label=document.createElement('span'),val=document.createElement('b');label.textContent=ST[k];val.textContent=k==='hp'?v:E.effective(p,k);row.append(label,val);item.append(row);}box.append(item);}
}
const CAT_SHORT={physical:'FÍS',special:'ESP',status:'STATUS'},CAT_GLYPH={physical:'◆',special:'✦',status:'○'};
function createMoveCard(i,s){
 const m=D.moves[s.key],button=document.createElement('button');button.className='move';button.dataset.move=s.key;button.style.setProperty('--move-color',S(m.type)[1]);button.setAttribute('aria-label',m.name+' · '+CAT[m.category]+' · '+S(m.type)[0]);
 let icon=document.createElement('span'),image=document.createElement('canvas');icon.className='move-icon';image.width=image.height=36;image.setAttribute('aria-hidden','true');icon.append(image);
 const spec=F.moves[m.key].icon,im=getImage(F.atlases[spec.atlas]),paint=()=>{if(!im.naturalWidth)return;const [x,y,w,h]=spec.crop,k=Math.min(30/w,30/h),iw=Math.max(1,Math.round(w*k)),ih=Math.max(1,Math.round(h*k)),c=image.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,36,36);c.drawImage(im,x,y,w,h,Math.floor((36-iw)/2),Math.floor((36-ih)/2),iw,ih);};
 if(im.complete)paint();else im.addEventListener('load',paint,{once:true});
 let title=document.createElement('strong'),key=document.createElement('span');title.textContent=m.name;key.className='key';key.textContent=i+1;
 let tags=document.createElement('div'),type=document.createElement('span'),category=document.createElement('span'),mult=document.createElement('span');tags.className='move-tags';type.className='move-type';type.textContent=S(m.type)[0];category.className='category';category.textContent=CAT_GLYPH[m.category]+' '+CAT_SHORT[m.category];category.title=CAT[m.category];mult.className='mult';tags.append(type,category,mult);
 let meta=document.createElement('div'),pp=document.createElement('span'),state=document.createElement('span'),progress=document.createElement('span'),cd=document.createElement('i');meta.className='move-meta';pp.className='pp';state.className='state-move';meta.append(state,pp);progress.className='move-progress';cd.className='coolbar';progress.append(cd);
 button.append(icon,title,key,tags,meta,progress);press(button,()=>command('attack',i));$('moves').append(button);return{button,pp,state,mult,cd};
}
function makeButtons(){$('moves').replaceChildren();moveButtons.length=0;b.p[0].moves.forEach((s,i)=>moveButtons.push({...createMoveCard(i,s),key:s.key}));}
function updateButtons(){
 let p=b.p[0],o=b.p[1];
 if(p.moves.length!==moveButtons.length||p.moves.some((s,i)=>moveButtons[i].key!==s.key))makeButtons();
 p.moves.forEach((s,i)=>{let card=moveButtons[i],m=D.moves[s.key],pr=E.profile(s.key,p.side),ef=E.effectiveness(m.type,o.types,D),rem=Math.max(0,s.ready-b.time),phase='ready',label='Pronto',charge=1;
  card.pp.textContent=s.key==='struggle'?'PP —':'PP '+s.pp+'/'+(p.transformed?5:m.pp);card.mult.className='mult'+(ef===0?' immune':'');card.mult.textContent=m.category!=='status'&&ef!==1?(ef===0?'IMUNE':'×'+ef):'';
  if(s.pp<=0){phase='empty';label='Sem PP';charge=0;}
  else if(p.cast&&p.cast.key===s.key){phase='cast';label='Prep. '+seconds(p.cast.impactAt-b.time);charge=clamp01((b.time-p.cast.start)/p.cast.profile.windup);}
  else if(rem>.01){phase='cooldown';label='Rec. '+seconds(rem);charge=1-clamp01(rem/pr.cooldown);}
  else if(b.result){phase='ended';label='Fim';}
  else if(begun&&!running||!b.canCast(p,s.key)){phase='locked';label='Aguarde';}
  card.button.dataset.phase=phase;card.state.className='state-move state-'+phase;card.state.textContent=label;card.cd.style.width=(charge*100)+'%';
  card.button.title=m.name+' · '+S(m.type)[0]+' · '+CAT[m.category]+(m.category==='status'?'':' · Potência '+E.power(m,p,o)+' · Alcance '+pr.range)+' · Preparação '+pr.windup+' s · Recarga '+pr.cooldown+' s · PP '+s.pp+'/'+m.pp;
  card.button.disabled=!!b.result||begun&&!running||!b.canCast(p,s.key);
 });
 $('dashTimer').textContent=p.dash?'Em movimento':p.dashReady>b.time?seconds(p.dashReady-b.time):'Pronto';$('guardTimer').textContent=p.guardUntil>b.time?'Ativo':p.guardReady>b.time?seconds(p.guardReady-b.time):'Pronto';$('dash').disabled=!!b.result||begun&&!running||!b.canDash(p);$('guard').disabled=!!b.result||begun&&!running||!b.canGuard(p);
}
function render(force=false){
 if(!b)return;hud(b.p[0],'playerHud');hud(b.p[1],'enemyHud');let rem=Math.max(0,Math.ceil(E.LIMIT-b.time));$('time').textContent=Math.floor(rem/60)+':'+String(rem%60).padStart(2,'0');$('phase').textContent=b.result?'FIM':running?'LUTA':begun?'PAUSADO':'PRONTO';$('division').textContent=divLabels[div];$('pause').textContent=running?'Pausar':begun?'Continuar':'Iniciar';$('pause').disabled=!!b.result;
 const p=b.p[0],o=b.p[1];if(o.cast){let c=o.cast,m=D.moves[c.key],left=Math.max(0,c.impactAt-b.time);$('intent').textContent=o.name+' prepara '+m.name;$('intentDesc').textContent=S(m.type)[0]+' · '+CAT[m.category]+' · '+seconds(left)+' para impacto';$('castProgress').style.width=clamp01((b.time-c.start)/c.profile.windup)*100+'%';}
 else if(o.protectUntil>b.time||o.guardUntil>b.time){$('intent').textContent=o.name+' está protegido';$('intentDesc').textContent='Aguarde a abertura ou reposicione-se.';$('castProgress').style.width='0';}
 else if(o.lockUntil>b.time){$('intent').textContent=o.name+' se recupera';$('intentDesc').textContent='Intervalo após o golpe.';$('castProgress').style.width='0';}
 else if(begun){$('intent').textContent=o.name+' está se reposicionando';$('intentDesc').textContent='Mova-se e observe os próximos sinais.';$('castProgress').style.width='0';}
 else {$('intent').textContent='Aguardando';$('intentDesc').textContent='O adversário se movimentará ao iniciar.';$('castProgress').style.width='0';}
 updateButtons();statPanel();updateLog();
 if(b.result&&!ended){ended=true;running=false;clearInput();showCall('');const box=$('result');box.replaceChildren();box.className='result show';const t=document.createElement('b'),s=document.createElement('span'),btn=document.createElement('button');t.textContent=b.result.winner===0?'Vitória!':b.result.winner===1?'Derrota no treino':'Empate';s.textContent=b.result.reason+' · nada gravado.';btn.textContent='Repetir mesma luta';btn.addEventListener('click',()=>start(b.options,div));box.append(t,s,btn);hint('Treino encerrado. Ajuste o confronto ou repita a luta.');}
}
const clamp01=n=>Math.min(1,Math.max(0,n));
function bitmap(src,...args){let im=getImage(src);if(im.complete&&im.naturalWidth)g.drawImage(im,...args);}
function paintShape(s,fill,stroke,alpha=1){
 if(!s||s.kind==='self')return;g.save();g.globalAlpha=alpha;g.fillStyle=fill;g.strokeStyle=stroke;g.lineWidth=1.2;g.beginPath();
 if(s.kind==='burst'||s.kind==='circle'){let p=s.kind==='burst'?s.from:s.center,r=s.kind==='burst'?s.range:s.width;g.arc(p.x,p.y,r,0,Math.PI*2);}
 else if(s.kind==='line'){let a=s.from,dx=s.aim.x,dy=s.aim.y,w=s.width,q={x:a.x+dx*s.range,y:a.y+dy*s.range};g.moveTo(a.x-dy*w,a.y+dx*w);g.lineTo(q.x-dy*w,q.y+dx*w);g.lineTo(q.x+dy*w,q.y-dx*w);g.lineTo(a.x+dy*w,a.y-dx*w);g.closePath();}
 else{let theta=Math.atan2(s.aim.y,s.aim.x);g.moveTo(s.from.x,s.from.y);g.arc(s.from.x,s.from.y,s.range,theta-s.angle,theta+s.angle);g.closePath();}
 g.fill();g.stroke();g.restore();
}
function part(refName,u,x,y,k=1,angle=0){
 const r=F.refs[refName];if(!r)return;const im=getImage(F.atlases[r.atlas]);if(!im.complete||!im.naturalWidth)return;
 const f=r.frames[Math.min(r.frames.length-1,Math.max(0,Math.floor(clamp01(u)*r.frames.length)))], [sx,sy,w,h,ox,oy]=f;
 g.save();g.translate(Math.round(x),Math.round(y));if(angle)g.rotate(angle);g.drawImage(im,sx,sy,w,h,Math.round(-ox*k),Math.round(-oy*k),Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));g.restore();
}
function beam(refName,u,s){
 const r=F.refs[refName];if(!r)return;const im=getImage(F.atlases[r.atlas]);if(!im.complete||!im.naturalWidth)return;
 const [sx,sy,w,h,ox,oy]=r.frames[Math.min(r.frames.length-1,Math.floor(clamp01(u)*r.frames.length))];let length=s.range,thick=Math.max(8,Math.min(23,s.width*1.6));
 // The full committed line is drawn only AFTER impact, along its frozen aim.
 g.save();g.translate(s.from.x,s.from.y-8);g.rotate(Math.atan2(s.aim.y,s.aim.x));g.drawImage(im,sx,sy,w,h,0,-thick/2,length,thick);g.restore();
}
function contactPoint(e){
 const s=e.shape;if(!s)return e.visual?.target||e.visual?.source;
 if(e.target!=null&&['hit','status','immune','protect'].includes(e.result)&&e.visual?.target)return e.visual.target;
 if(s.kind==='circle')return s.center;
 if(s.kind==='line'||s.kind==='cone')return E.bound({x:s.from.x+s.aim.x*s.range,y:s.from.y+s.aim.y*s.range});
 return s.from;
}
function actionEffect(e,u){
 const m=F.moves[e.move],s=e.shape;if(!m||!s)return;let q=contactPoint(e),at=clamp01(u),a=m.primary,z=m.secondary,theta=s.aim?Math.atan2(s.aim.y,s.aim.x):0;if(!q)return;
 g.save();g.globalAlpha=at>.82?Math.max(0,(1-at)/.18):1;
 if(m.style==='shield'){part(a,at,q.x,q.y-13,.66);}
 else if(m.style==='self'){part(a,at,q.x,q.y-12,e.move==='swords-dance'?.72:.65);if(z)part(z,at,q.x,q.y-16,.38);}
 else if(m.style==='burst'){part(a,at,s.from.x,s.from.y,.72);if(z)for(const [dx,dy]of [[-1,0],[.6,-.65],[.8,.48]])part(z,at,s.from.x+dx*s.range*.52,s.from.y+dy*s.range*.52,.58);}
 else if(m.style==='beam'){if(s.kind==='line')beam(a,at,s);else if(z)part(a,at,q.x,q.y-9,.76,theta);else part(a,at,q.x,q.y-9,.65);if(z&&e.result==='hit')part(z,at,q.x,q.y-10,.65);}
 else if(m.style==='vertical'){part(a,at,q.x,q.y-5,e.move==='thunderbolt'?.64:.8);if(z)part(z,at,q.x,q.y-11,.65);}
 else if(m.style==='fall'){part(a,at,q.x,q.y-6-(1-at)*14,.72);}
 else if(m.style==='cone'){for(const k of [-.45,0,.45]){let t=theta+k,dist=s.range*.50;part(a,at,s.from.x+Math.cos(t)*dist,s.from.y+Math.sin(t)*dist-7,.62);}if(z&&e.result==='hit')part(z,at,q.x,q.y-9,.71);}
 else if(m.style==='melee'){part(a,at,q.x,q.y-9,.62);if(z)part(z,at,q.x,q.y-10,.45);}
 else{part(a,at,q.x,q.y-10,.72);if(z)part(z,at,q.x,q.y-8,.54);}
 g.restore();
}
function drawCharacter(p,t){const q=p.pos,side=[1,2,3].includes(p.facing)?0:1,assets=A.sprites[p.renderKey||p.key],im=getImage(assets.src);let sprite,frame,row;
 if(p.hurtUntil>b.time&&assets.hurt){sprite=assets.hurt;frame=Math.min(sprite[2]-1,Math.floor((1-(p.hurtUntil-b.time)/.30)*sprite[2]));row=sprite[4].length>=4?side+2:Math.min(side,sprite[4].length-1);}
 else if((p.cast&&p.cast.impactAt-b.time<.18||p.flashUntil>b.time)&&assets.attack){sprite=assets.attack;let elapsed=p.cast?Math.max(0,.18-(p.cast.impactAt-b.time)):.18+.28-(p.flashUntil-b.time);frame=Math.floor(clamp01(elapsed/.46)*Math.max(0,sprite[2]-1));row=sprite[4].length>=4?side+2:Math.min(side,sprite[4].length-1);}
 else{sprite=assets.walk;frame=p.moving?Math.floor(t*9)%sprite[2]:0;row=Math.min(p.facing,sprite[4].length-1);}
 g.save();if(!p.hp)g.globalAlpha=.4;g.fillStyle='#183c3748';g.beginPath();g.ellipse(q.x,q.y+1,Math.min(12,assets.width*assets.scale*.35),3,0,0,Math.PI*2);g.fill();if(p.side===0&&p.hp){g.strokeStyle='#9cf3b7';g.lineWidth=1.2;g.beginPath();g.ellipse(q.x,q.y+1,10,4,0,0,Math.PI*2);g.stroke();}
 const [w,h,n,_,feet,y0]=sprite,sc=assets.scale;frame=Math.max(0,Math.min(n-1,frame));
 if(im.complete&&im.naturalWidth)g.drawImage(im,frame*w,y0+row*h,w,h,Math.round(q.x-w*sc/2),Math.round(q.y-(h-(feet[row]||0))*sc),Math.max(1,Math.round(w*sc)),Math.max(1,Math.round(h*sc)));g.restore();
 if(p.protectUntil>t){part('a:bolha-verde',((t*6)%1),q.x,q.y-13,.66);}
 if(p.guardUntil>t||p.protectUntil>t){g.strokeStyle=p.protectUntil>t?'#b6f2ff':'#d9eaa4';g.lineWidth=1.4;g.beginPath();g.ellipse(q.x,q.y-12,14,18,0,0,Math.PI*2);g.stroke();}
 if(p.status){g.fillStyle=p.status==='burn'?'#f2a65e':p.status==='poison'?'#d9a4f2':'#f3d15c';g.beginPath();g.arc(q.x+7,q.y-4,2.2,0,Math.PI*2);g.fill();}
}
function draw(){
 if(!b)return;g.clearRect(0,0,352,208);bitmap(A.map,180,126,352,208,0,0,352,208);if(A.trainerNative)bitmap(A.trainer,0,0,24,34,39,128,24,34);else bitmap(A.trainer,0,64,24,32,39,130,24,32);
 // Thin ring identifies collision boundary; not an indicated safe zone.
 g.strokeStyle='#685e4658';g.lineWidth=.7;g.beginPath();g.ellipse(E.ARENA.cx,E.ARENA.cy,E.ARENA.rx,E.ARENA.ry,0,0,Math.PI*2);g.stroke();
 for(const p of b.p){if(!p.cast)continue;let c=p.cast,u=clamp01((b.time-c.start)/c.profile.windup);g.setLineDash(u<.7?[3,2]:[]);paintShape(c.shape,p.side===1?'#e7843d55':'#e4f4f044',p.side===1?'#d46c35':'#a8d4cd',.65+.35*u);g.setLineDash([]);if(c.shape.kind==='self'){g.strokeStyle='#ffe4a0';g.beginPath();g.arc(p.pos.x,p.pos.y-6,8+8*u,0,Math.PI*2);g.stroke();}}
 if(target){g.strokeStyle='#e5f7e0a0';g.beginPath();g.arc(target.x,target.y,3.5,0,Math.PI*2);g.stroke();}
 for(const p of [...b.p].sort((x,y)=>x.pos.y-y.pos.y))drawCharacter(p,b.time);
 for(const e of fx){let age=Math.max(0,b.time-e.t);if(age>.60)continue;let u=age/.6;
  if(e.shape&&e.result==='hit'){let m=D.moves[e.move];paintShape(e.shape,S(m.type)[1]+'48',S(m.type)[1],(1-u)*.9);}
  if(e.move&&e.shape)actionEffect(e,u);
  const side=e.target??e.side;if(side==null)continue;let p=b.p[side],txt=e.result==='hit'?'−'+e.amount:e.result==='evade'?'FORA':e.result==='miss'?'ERROU':e.result==='protect'?'PROTEGIDO':e.result==='immune'?'IMUNE':e.kind==='guard'?'DEFESA':e.kind==='buff'?'BOOST':e.kind==='damage'?'−'+(e.amount||0):'';
  if(txt){g.save();g.globalAlpha=1-u;g.font='bold 8px system-ui';g.textAlign='center';g.strokeStyle='#254941';g.lineWidth=2;let x=p.pos.x,y=p.pos.y-25-10*u;g.strokeText(txt,x,y);g.fillStyle='#fffce9';g.fillText(txt,x,y);g.restore();}
 }
}
function loop(now){
 if(lastTime==null)lastTime=now;let elapsed=Math.min(.08,(now-lastTime)/1000);lastTime=now;
 if(running&&!b.result&&!document.hidden){acc+=elapsed;while(acc>=E.DT){let v=pInput(),a=pending||{};pending=null;b.step(E.DT,{...v,...a});acc-=E.DT;if(b.result)break;}updateLog();}
 if(now-renderAt>=90||b.result&&!ended){render();renderAt=now;}draw();requestAnimationFrame(loop);
}
function press(button,fn){button.addEventListener('pointerdown',ev=>{ev.preventDefault();if(!button.disabled)fn();});button.addEventListener('click',ev=>{if(ev.detail===0&&!button.disabled)fn();});}
press($('dash'),()=>command('dash'));press($('guard'),()=>command('guard'));$('pause').addEventListener('click',togglePause);$('reset').addEventListener('click',()=>start(b.options,div));
joy.addEventListener('pointerdown',e=>{e.preventDefault();if(joyId!==null||b.result||begun&&!running||e.button!==0&&e.pointerType==='mouse')return;target=null;joyId=e.pointerId;joy.classList.add('active');joy.setPointerCapture?.(joyId);joyUpdate(e);});
joy.addEventListener('pointermove',e=>{if(e.pointerId!==joyId)return;e.preventDefault();joyUpdate(e);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(event,e=>{if(e.pointerId===joyId)clearJoy();});
let drag=null;function canvasTarget(e){const r=canvas.getBoundingClientRect();target=E.bound({x:(e.clientX-r.left)/r.width*352,y:(e.clientY-r.top)/r.height*208});}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();if(b.result||begun&&!running)return;if(!begun)begin();drag=e.pointerId;canvas.setPointerCapture?.(e.pointerId);canvasTarget(e);});
canvas.addEventListener('pointermove',e=>{if(drag===e.pointerId){e.preventDefault();canvasTarget(e);}});for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,e=>{if(drag===e.pointerId)drag=null;});
document.addEventListener('keydown',e=>{if($('setup').open||['SELECT','INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;
 let k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();if(b.result||begun&&!running)return;if(!begun)begin();target=null;keys.add(k);return;}
 if(e.repeat)return;if(/^[1-4]$/.test(k)){e.preventDefault();command('attack',Number(k)-1);}else if(e.code==='Space'){e.preventDefault();command('dash');}else if(k==='shift'){e.preventDefault();command('guard');}else if(k==='p'){e.preventDefault();togglePause();}
});document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause();});
function eligible(d){let f={free:s=>true,low:s=>s.bst<=250,mid:s=>s.bst>=251&&s.bst<=400,upper:s=>s.bst>=401&&s.bst<=500,high:s=>s.bst>=501&&s.bst<=600,super:s=>s.bst>=601}[d]||(()=>true);return Object.entries(D.species).filter(([k,s])=>!s.mirror&&f(s));}
function divisionFor(s){return s.bst<=250?'low':s.bst<=400?'mid':s.bst<=500?'upper':s.bst<=600?'high':'super';}
function pickSpecies(sel,d,wanted){sel.replaceChildren();let list=eligible(d);for(const [k,s]of list){let op=document.createElement('option');op.value=k;op.textContent=s.name+' · BST '+s.bst+(s.limited?' · apoio':'');sel.append(op);}if(list.some(([k])=>k===wanted))sel.value=wanted;else if(sel.options.length)sel.selectedIndex=0;}
function rivalOptions(player,d){let p=D.species[player];if(!p)return[];const list=eligible(d).filter(([k])=>k!==player).sort((a,b)=>Math.abs(a[1].bst-p.bst)-Math.abs(b[1].bst-p.bst)||a[0].localeCompare(b[0]));if(!list.length){const mirror='espelho:'+p.individual;if(D.species[mirror])list.push([mirror,D.species[mirror]]);}return list;}
function pickRival(player,d,wanted){const sel=$('eSelect'),list=rivalOptions(player,d);sel.replaceChildren();for(const [k,s]of list){let opt=document.createElement('option');opt.value=k;opt.textContent=s.name+' · BST '+s.bst;sel.append(opt);}if(list.some(([k])=>k===wanted))sel.value=wanted;else if(sel.options.length)sel.selectedIndex=0;}
function chosen(id){return [...$(id).querySelectorAll('input:checked')].map(x=>x.value);}
function pickMoves(key,box,prev){box.replaceChildren();const s=D.species[key];if(!s)return;for(const entry of s.learnset){let m=D.moves[entry.id],label=document.createElement('label'),ch=document.createElement('input');ch.type='checkbox';ch.value=entry.id;ch.checked=(prev||s.defaultMoves).includes(entry.id);label.append(ch,document.createTextNode(m.name));let small=document.createElement('small');small.textContent=S(m.type)[0]+' · '+CAT[m.category];label.append(small);box.append(label);ch.addEventListener('change',()=>{if(box.querySelectorAll('input:checked').length>4)ch.checked=false;setNote();});}}
function setNote(){let a=chosen('pPick'),z=chosen('ePick'),p=D.species[$('pSelect').value],o=D.species[$('eSelect').value],note='Seu repertório '+a.length+'/4 · rival '+z.length+'/4. '+(p?'Fonte: '+p.version:'')+(o?' / '+o.version:'')+'. ';
 if(p?.limited||o?.limited)note+='Treino limitado: esta espécie tem apenas apoio, como nos jogos. ';if(p?.visualVariant||o?.visualVariant)note+='Forma visual alternativa: atributos e golpes do Mewtwo canônico. ';if([...(a||[]),...(z||[])].includes('sketch'))note+='Sketch copia o último golpe do rival, só neste treino. ';if([...(a||[]),...(z||[])].includes('transform'))note+='Transform copia atributos, tipos e golpes, conserva seu HP. ';if([...(a||[]),...(z||[])].some(k=>k==='counter'||k==='mirror-coat'))note+='Contra-ataque exige ter recebido dano da categoria certa. ';$('setNote').textContent=note;$('start').disabled=!p||!o||!a.length||!z.length;}
for(const option of $('divisionSelect').options)if(!eligible(option.value).length)option.disabled=true;
function openSetup(){beforeSetup=running;if(running)pause();const o=b.options;$('divisionSelect').value=div;pickSpecies($('pSelect'),div,o.player);pickRival($('pSelect').value,div,o.enemy);pickMoves(o.player,$('pPick'),o.playerMoves);pickMoves(o.enemy,$('ePick'),o.enemyMoves);$('seed').value=o.seed;setNote();$('setup').showModal();}
$('change').addEventListener('click',openSetup);$('closeSetup').addEventListener('click',()=>{$('setup').close();if(beforeSetup&&!b.result)begin();});$('setup').addEventListener('cancel',()=>{if(beforeSetup&&!b.result)begin();});
$('divisionSelect').addEventListener('change',()=>{let d=$('divisionSelect').value;pickSpecies($('pSelect'),d,$('pSelect').value);pickRival($('pSelect').value,d);pickMoves($('pSelect').value,$('pPick'));pickMoves($('eSelect').value,$('ePick'));setNote();});
$('pSelect').addEventListener('change',()=>{pickRival($('pSelect').value,$('divisionSelect').value);pickMoves($('pSelect').value,$('pPick'));pickMoves($('eSelect').value,$('ePick'));setNote();});$('eSelect').addEventListener('change',()=>{pickMoves($('eSelect').value,$('ePick'));setNote();});$('randomSeed').addEventListener('click',()=>$('seed').value=(Date.now()>>>0)||1);
$('start').addEventListener('click',()=>{let a=chosen('pPick'),z=chosen('ePick');if(!a.length||!z.length)return;let d=$('divisionSelect').value,opts={player:$('pSelect').value,enemy:$('eSelect').value,playerMoves:a,enemyMoves:z,seed:Number($('seed').value)||1};$('setup').close();start(opts,d);});
const first=D.preferred||eligible('free')[0][0],initialDiv=divisionFor(D.species[first]),opponent=rivalOptions(first,initialDiv)[0][0];
start({player:first,enemy:opponent,seed:(Date.now()>>>0)||1},initialDiv);
if(D.unavailable.length){$('unsupported').hidden=false;$('unsupported').querySelector('summary').textContent=D.unavailable.length+' Pokémon ainda indisponíveis';for(const [n,reason]of D.unavailable){let li=document.createElement('li');li.textContent=n+' — '+reason;$('unsupportedList').append(li);}}
openSetup();requestAnimationFrame(loop);
if(/^(localhost|127\.0\.0\.1|test\.local)$/.test(location.hostname))window.__ACTION_DOJO_TEST__={getBattle:()=>b,getVisuals:()=>fx.slice(),getInput:()=>pInput(),start,begin,pause,command,render,setTarget:p=>{target=p;begin()},step:(dt,input={})=>{b.step(dt,input);render();draw();}};
})();
