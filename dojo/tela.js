/* Tela do treino de ação: câmera, desenho, botões e painéis. As regras ficam em treino-regras.js; o que é gravado fica no rancho (tools/tt.js, DOJO_MANUAL). */
(function(){
'use strict';
const X=window.DOJO,D=X.dados,F=X.fx,E=window.ActionDojo,CENA=X.cena,$=id=>document.getElementById(id),hud=$('hud'),veu=$('veu'),cv=$('c'),g=cv.getContext('2d',{alpha:false}),FXD='../img/reserva/fx/';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,u)=>a+(b-a)*u,mq=q=>matchMedia(q).matches,CALMO=()=>X.calmo||mq('(prefers-reduced-motion: reduce)'),TECLADO=()=>mq('(hover:hover) and (pointer:fine)');
const COR={normal:'#79838b',fighting:'#b23a5c',flying:'#7186c4',poison:'#9455b4',ground:'#b2683a',rock:'#94835a',bug:'#7a942b',ghost:'#4c62a4',steel:'#4d7f92',fire:'#c96f36',water:'#3d7ab8',grass:'#43924a',electric:'#a98b1c',psychic:'#cc5a62',ice:'#4c9f95',dragon:'#1c62a8',dark:'#5a5566',fairy:'#bb6bb4'};
const TIPOS=Object.keys(COR);   /* na ordem da folha de símbolos (img/reserva/fx/tipos-f204c7e0.webp), os de Sword e Shield */
const POR=new Map(X.moradores.map(m=>[m.id,m])),RETR=criaRetratos('../');
const IM=new Map();function im(s){let i=IM.get(s);if(!i){i=new Image();i.src=s;IM.set(s,i);}return i;}const tem=i=>i.complete&&i.naturalWidth>0;
const BAL=im(FXD+'baloes.png'),POEIRA=im(FXD+'at-poeira-850d729b.webp');im(FXD+'itens.png');im(FXD+'corrida.png');Object.values(F.atlases).forEach(im);if(X.treinador)im(X.treinador.src);

/* ---- estado ---- */
let tela='escolha',b=null,eu=X.eu,rival=null,espelho=false,lacos={},lutas=0,sorte=(Date.now()%1e9)|0;
const golpes={};   /* repertório escolhido nesta visita */
let ult=0,acc=0,vt=0,real=0,parada=0,lento=0,trauma=0,zoom=0,entrada=0,acabou=0,evento=0,ant=null,fx=[],rastro=[],pulos=0,DPR=1,W=0,H=0,S=1,BASE=1,DEIT=false,cam={x:236,y:208},PIOR=0,QT=[];
const meu=()=>golpes[eu]||D.species[eu].defaultMoves;

/* ---- cenário: o próprio mapa do Dojo, montado uma vez; só tocha e bandeira continuam se mexendo ---- */
const chao=document.createElement('canvas');chao.width=CENA.w;chao.height=CENA.h;let vivas=[];
function montaChao(){const q=chao.getContext('2d');q.imageSmoothingEnabled=false;q.clearRect(0,0,CENA.w,CENA.h);const f=im(CENA.chao);if(tem(f))q.drawImage(f,0,0);vivas=[];
 for(const p of CENA.pecas){const i=im(CENA.folhas[p[0]]);if(p[5]>1&&!CALMO())vivas.push(p);else if(tem(i))q.drawImage(i,p[1],p[2],p[3],p[4],p[7],p[8],p[3],p[4]);}}
for(const s of [CENA.chao,...CENA.folhas.filter(Boolean)]){const i=im(s);if(!tem(i))i.addEventListener('load',montaChao);}montaChao();

/* ---- tamanho da tela e câmera ---- */
function mede(so){
 W=innerWidth;H=innerHeight;DEIT=W>H;const cobre=Math.max(W/CENA.w,H/CENA.h);DPR=PIOR?1:Math.min(2,devicePixelRatio||1);
 S=DEIT?Math.max(cobre,Math.min(H/208,Math.max(H/300,W/470))):Math.max(cobre,Math.min(W/185,2.4));
 const n=Math.round(S*DPR)/DPR;if(n>=cobre)S=n;BASE=S;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);if(tela==='luta'&&!so)botoes();
}
function alvoCam(){
 if(tela==='escolha')return {x:DEIT?236+W/BASE*.16:236,y:DEIT?190:H>700?250:262};const a=b.p[0].q||b.p[0].pos,z=b.p[1].q||b.p[1].pos,dentro=(v,l)=>(a[l]+z[l])/2;
 const toque=!TECLADO(),centro=DEIT?H/2+(toque?6:10):70+(H-70-(toque?210:60))/2;return {x:lerp(E.ARENA.cx,dentro(0,'x'),DEIT?.45:.9),y:lerp(E.ARENA.cy,dentro(0,'y'),.35)-10+(H/2-centro)/BASE};
}
const prende=(v,m,t)=>m*2>=t?t/2:clamp(v,m,t-m);

/* ---- peças ---- */
function part(ref,u,x,y,k=1,rot=0,al=1){const r=F.refs[ref];if(!r)return;const i=im(F.atlases[r.atlas]);if(!tem(i))return;const [sx,sy,w,h,ox,oy]=r.frames[clamp(Math.floor(u*r.frames.length),0,r.frames.length-1)];
 g.save();g.globalAlpha=al;g.translate(x,y);if(rot)g.rotate(rot);g.drawImage(i,sx,sy,w,h,-ox*k,-oy*k,w*k,h*k);g.restore();}
function raio(ref,u,s,al,giro=0){const r=F.refs[ref];if(!r)return;const i=im(F.atlases[r.atlas]);if(!tem(i))return;const [sx,sy,w,h]=r.frames[clamp(Math.floor(u*r.frames.length),0,r.frames.length-1)],alto=s.kind==='cone'?20:clamp(s.width*1.9,12,26);
 g.save();g.globalAlpha=al;g.translate(s.from.x,s.from.y-9);g.rotate(Math.atan2(s.aim.y,s.aim.x)+giro);g.drawImage(i,sx,sy,w,h,0,-alto/2,s.range,alto);g.restore();}
function poeira(u,x,y,k=.8){if(u<0||u>=1||!tem(POEIRA))return;const f=Math.floor(u*16),c=Math.max(1,Math.floor(POEIRA.naturalWidth/43));g.drawImage(POEIRA,f%c*43,Math.floor(f/c)*33,43,33,x-22*k,y-24*k,43*k,33*k);}
function rosto(id,lista,x,y,u){const m=POR.get(id),r=m&&RETR.agora(m,lista);if(!r)return;const s=(r.css.match(/url\(([^)]+)\)/)||[])[1],i=s&&im(s);if(!i||!tem(i))return;const k=26*(CALMO()?1:1-(1-clamp(u*6))**3),n=/400%/.test(r.css)?FICHA_EMO.indexOf(r.nome):0,q=/400%/.test(r.css)?i.naturalWidth/4:i.naturalWidth;if(k<2)return;
 g.fillStyle='#fff';g.beginPath();if(g.roundRect)g.roundRect(x-k/2-1.5,y-k-3,k+3,k+3,5);else g.rect(x-k/2-1.5,y-k-3,k+3,k+3);g.fill();g.beginPath();g.moveTo(x-3,y-.5);g.lineTo(x+3,y-.5);g.lineTo(x,y+4);g.fill();g.drawImage(i,n%4*q,(n>>2)*q,q,q,x-k/2,y-k-1.5,k,k);}
function punho(q,x,y,k){if(tem(BAL)){const z=BAL.naturalWidth/13;g.drawImage(BAL,q*z,4*z,z,z,x-8*k,y-16*k,16*k,16*k);}}
/* pose: anda, parado, bate, leva. lado 0 = olha para a direita */
function mon(id,x,y,pose,u,dir,o={}){
 const a=POR.get(id).folha,i=im(a.src),lado=[1,2,3].includes(dir)?0:1;let s=a.walk,f=0,r=dir%8;
 if(pose==='bate'&&a.attack){s=a.attack;f=u*s[2];r=s[4].length>=4?2+lado:lado;}else if(pose==='leva'&&a.hurt){s=a.hurt;f=u*s[2];r=s[4].length>=4?2+lado:lado;}
 else if(pose==='anda')f=(u*9)%s[2];else if(a.idle&&!o.anda){s=a.idle;const d=s[3],tot=d.reduce((p,q)=>p+q,0)||1;let t=CALMO()?0:(u*60)%tot;while(f<s[2]-1&&t>=(d[f]||1)){t-=d[f]||1;f++;}r=s[4].length>=4?(o.frente?0:2)+lado:0;}
 f=clamp(Math.floor(f),0,s[2]-1);r=Math.min(r,s[4].length-1);const k=a.scale,pe=s[4][r]||0,al=o.al??1;
 g.save();if(!o.semSombra){g.globalAlpha=al;g.fillStyle='#183c3748';g.beginPath();g.ellipse(x,y,Math.min(26,a.width*k*.42),3.4,0,0,7);g.fill();}
 g.globalAlpha=al;g.translate(x,y-(o.alt||0));g.scale(k*(o.sx||1),k*(o.sy||1));if(o.branco)g.filter='brightness(2.2) saturate(.4)';
 if(tem(i))g.drawImage(i,f*s[0],s[5]+r*s[1],s[0],s[1],-s[0]/2,-(s[1]-pe),s[0],s[1]);g.restore();}
const altura=id=>{const a=POR.get(id).folha;return Math.min(64,a.height*a.scale);};
function treinador(x,y){const t=X.treinador,i=t&&im(t.src);if(!i||!tem(i))return;g.fillStyle='#183c3748';g.beginPath();g.ellipse(x,y,8,3,0,0,7);g.fill();g.drawImage(i,0,0,t.w,t.h,x-t.w*t.k/2,y+1-t.pe*t.k,t.w*t.k,t.h*t.k);}
/* onde o golpe vai pegar: a mesma conta de E.contains */
function area(s,u,cor){const d=(k,al)=>{g.fillStyle=`rgba(${cor},${al})`;g.beginPath();const t=Math.atan2(s.aim.y,s.aim.x);
  if(s.kind==='circle')g.arc(s.center.x,s.center.y,(s.width+4)*k,0,7);else if(s.kind==='burst')g.arc(s.from.x,s.from.y,(s.range+4)*k,0,7);
  else if(s.kind==='cone'){g.moveTo(s.from.x,s.from.y);g.arc(s.from.x,s.from.y,(s.range+4)*k,t-s.angle,t+s.angle);g.closePath();}
  else if(s.kind==='line'){const l=s.width+4,p=(q,z)=>[s.from.x+s.aim.x*q-s.aim.y*z,s.from.y+s.aim.y*q+s.aim.x*z];g.moveTo(...p(0,-l));g.lineTo(...p((s.range+4)*k,-l));g.lineTo(...p((s.range+4)*k,l));g.lineTo(...p(0,l));g.closePath();}g.fill();};
 d(1,.2);d(clamp(u),.4);}

/* ---- efeitos: uma lista só, no tempo da tela ---- */
const poe=(dur,des,frente=1)=>{fx.push({t:vt,dur,des,frente});if(fx.length>60)fx.shift();};
function efeitoGolpe(e){
 const m=F.moves[e.move],s=e.shape;if(!m||!s)return;
 /* o raio deitado da folha só serve para quem dispara numa direção: num ponto ele sairia para a direita, longe do alvo */
 const raioDeitado=k=>/:raio$/.test(k||'')&&k!=='electric:raio';let a=m.primary,z=m.secondary;if(raioDeitado(z))z=null;if(raioDeitado(a)&&z&&s.kind!=='line'&&s.kind!=='cone'){a=z;z=null;}
 const acertou=e.result==='hit',t=Math.atan2(s.aim.y,s.aim.x),fim={x:s.from.x+s.aim.x*s.range*.8,y:s.from.y+s.aim.y*s.range*.8},q=acertou||e.result==='protect'?e.pos:s.kind==='circle'?s.center:s.kind==='self'||s.kind==='burst'?s.from:fim,al=u=>u>.8?(1-u)/.2:1;
 if(s.kind==='line'&&/:raio$/.test(a))poe(.42,u=>raio(a,u,s,al(u)));
 else if(s.kind==='line'){const ate=acertou?Math.min(s.range,E.distance(s.from,e.pos)):s.range,k=clamp(s.width/11,.6,.95);poe(.4,u=>{for(let i=1;i<5;i++){const v=u*1.7-i*.17;if(v>0&&v<1)part(a,v,s.from.x+s.aim.x*ate*i/4,s.from.y+s.aim.y*ate*i/4-9,k,/vento/.test(a)?t:0);}});}   /* bola, terra e vento viajam pela linha em vez de esticar */
 else if(m.style==='shield')poe(1.1,u=>part(a,u,b.p[e.side].pos.x,b.p[e.side].pos.y-13,.75,0,al(u)*.5));
 else if(s.kind==='self')poe(.55,u=>{part(a,u,s.from.x,s.from.y-12,.75,0,al(u));if(z)part(z,u,s.from.x,s.from.y-18,.5,0,al(u));});
 else if(s.kind==='burst')poe(.5,u=>{for(let i=0;i<6;i++){const w=i*1.047+.3;part(z||a,clamp(u*1.4-i%2*.3),s.from.x+Math.cos(w)*s.range*.62,s.from.y+Math.sin(w)*s.range*.62,.62,0,al(u));}part(a,u,s.from.x,s.from.y,.85,0,al(u));});
 else if(s.kind==='cone'&&/:raio$/.test(a))poe(.45,u=>{for(const k of [-.62,0,.62])raio(a,u,s,al(u),k*s.angle);});   /* raios saem de quem golpeia e seguem a mira */
 else if(s.kind==='cone'&&s.range>60)poe(.45,u=>{for(const k of [-.6,0,.6])for(const d of [.35,.75])part(a,clamp(u*1.3-d*.3),s.from.x+Math.cos(t+k*s.angle)*s.range*d,s.from.y+Math.sin(t+k*s.angle)*s.range*d-7,.6,0,al(u));});
 else if(m.style==='fall')poe(.45,u=>part(a,u,q.x,q.y-6-(1-u)*16,.85,0,al(u)));
 else poe(.42,u=>part(a,u,q.x,q.y-(s.kind==='circle'?5:12),s.kind==='circle'?clamp(s.width/18,.8,1.1):.8,0,al(u)));
 if(z&&acertou&&s.kind!=='self')poe(.45,u=>part(z,u,e.pos.x,e.pos.y-13,.75,0,al(u)));
}
const som=(s,id)=>X.manda({type:'pokeranch-dojo-som-v1',som:s,id});
function sente(tier){const n=tier==='forte'?2:tier==='medio'?1:0,calmo=CALMO();parada=Math.max(parada,[.028,.055,.115][n]);if(!calmo){trauma=Math.min(1,Math.max(trauma,[.16,.42,.8][n]));if(n===2)zoom=1;}}
function ouve(e){
 const p=e.side!=null?b.p[e.side]:null;
 if(e.kind==='hit'){const o=b.p[e.target];o.pose={t:vt,forte:e.tier!=='leve'};sente(e.tier);som(e.tier==='leve'?'golpe':'forte');if(e.soco!=null)poe(e.tier==='leve'?.26:.34,u=>part('fighting:bate',u,e.pos.x,e.pos.y-14,e.tier==='leve'?.6:.85));if(e.tier!=='leve')poe(.4,u=>poeira(u,e.pos.x,e.pos.y),0);if(e.tier==='forte')pulos=vt;}
 else if(e.kind==='swing'){p.bate={t:vt,espera:e.tell||0,dur:.32};}
 else if(e.kind==='windup'){p.solta=0;if(e.side===1&&D.moves[e.move].target!=='user')som('grito',p.key);}
 else if(e.kind==='move'){if(e.shape.kind!=='self')p.bate={t:vt-.1,espera:0,dur:.4};   /* golpe em si mesmo não avança: o efeito ficaria para trás */
  efeitoGolpe(e);if(e.result==='evade'&&e.shape.kind!=='self'&&e.side===1&&!CALMO())trauma=Math.max(trauma,.22);}
 else if(e.kind==='dash'){const q=e.pos;poe(.45,u=>poeira(u,q.x,q.y),0);rastro.push({side:e.side,t:vt});}
 else if(e.kind==='perfect'){lento=.32;zoom=CALMO()?0:.6;b.p[e.target].zonzo=vt;pulos=vt;const o=b.p[e.target];poe(.5,u=>part('normal:junta',u,o.pos.x,o.pos.y-altura(o.key),.5));}
 else if(e.kind==='block')poe(.5,u=>part('a:bolha-verde',u,e.pos.x,e.pos.y-13,.75+u*.2,0,.6*(1-u)));
 else if(e.kind==='status')poe(.6,u=>part({paralysis:'electric:junta',burn:'fire:bate',poison:'poison:bate',confusion:'psychic:junta'}[e.status]||'normal:junta',u,p.pos.x,p.pos.y-14,.7));
 else if(e.kind==='residual')poe(.4,u=>part(p.status==='burn'?'fire:bate':'poison:bate',u,p.pos.x,p.pos.y-10,.45));
 else if(e.kind==='result'){acabou=real;parada=Math.max(parada,.14);lento=CALMO()?0:.5;zoom=CALMO()?0:1;pulos=vt;som('grito',b.p[e.winner].key);registra();}
}

/* ---- quadro ---- */
function lutador(n,al){
 const p=b.p[n],o=b.p[1-n],q=ant&&ant[n]?{x:lerp(ant[n].x,p.pos.x,al),y:lerp(ant[n].y,p.pos.y,al)}:{...p.pos},olha=E.direction({x:o.pos.x-p.pos.x,y:(o.pos.y-p.pos.y)*.6}),op={},id=p.renderKey||p.key;let pose='parado',u=vt,d=olha;
 const ap=p.pose?(vt-p.pose.t)/.3:9,bt=p.bate?vt-p.bate.t-p.bate.espera:9,vale=!b.result,zonzo=vale&&p.dizzyUntil>b.time,caiu=!vale&&b.result.winner!==n;   /* o relógio da luta para no fim: o que depende dele não pode ficar na tela */
 if(ap<1&&(!p.cast||zonzo||p.pose.forte)){pose='leva';u=ap;op.branco=vt-p.pose.t<.05&&!CALMO();if(p.pose.forte&&!CALMO()){op.sx=1+.24*(1-ap);op.sy=1-.18*(1-ap);}}
 else if(caiu||zonzo){pose='leva';u=.95;if(!CALMO())op.sx=1+Math.sin(vt*9)*.03;}
 else if(vale&&p.dash){pose='anda';u=vt*1.6;d=p.facing;}
 else if(vale&&p.cast){const k=clamp((b.time-p.cast.start)/p.cast.profile.windup);if(k>.8&&p.cast.profile.kind!=='self'){pose='bate';u=(k-.8)*.8;}if(!CALMO()){op.sy=1-.12*k;op.sx=1+.09*k;}}
 else if(p.bate&&bt<p.bate.dur){if(bt<0){if(!CALMO()){op.sy=.92;op.sx=1.05;}}else{pose='bate';u=bt/p.bate.dur;}}
 else if(vale&&p.moving){pose='anda';d=p.facing;}
 if(vale&&p.invul>b.time&&!p.dash&&p.side===0&&!CALMO()&&p.hurtAt>b.time-1)op.al=Math.floor(vt*18)%2?.55:1;
 if(vale&&p.status==='paralysis'&&!CALMO()&&Math.floor(vt*3)%4===0)op.sx=.97;
 if(caiu){const w=clamp((real-acabou)/.45),v={x:p.pos.x-o.pos.x,y:p.pos.y-o.pos.y},l=Math.hypot(v.x,v.y)||1,f={x:p.pos.x+v.x/l*Math.max(0,54-l),y:p.pos.y+v.y/l*Math.max(0,54-l)*.8},k=1-(1-w)**3;q.x=lerp(p.pos.x,f.x,k);q.y=lerp(p.pos.y,f.y,k);op.alt=CALMO()?0:Math.sin(w*Math.PI)*9;}
 if(n===0&&!b.result){g.strokeStyle='#9cf3b7';g.lineWidth=1.3;g.beginPath();g.ellipse(q.x,q.y,11,4.4,0,0,7);g.stroke();}
 mon(id,q.x,q.y,pose,u,d,op);p.q=q;
}
function desenha(al){
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#0d1a10';g.fillRect(0,0,cv.width,cv.height);g.imageSmoothingEnabled=false;
 const t=trauma*trauma*4.2,z=1+zoom*.06,vw=W/BASE,vh=H/BASE,cx=prende(cam.x,vw/2,CENA.w),cy=prende(cam.y,vh/2,CENA.h),k=BASE*DPR,arr=v=>Math.round(v*k)/k;
 g.translate(cv.width/2,cv.height/2);g.scale(k*z,k*z);g.translate(arr(-cx+Math.sin(real*51)*t),arr(-cy+Math.sin(real*69)*t));
 g.drawImage(chao,0,0);for(const p of vivas){const i=im(CENA.folhas[p[0]]);if(tem(i))g.drawImage(i,p[1]+Math.floor(real*1000/p[6]+p[7])%p[5]*p[3],p[2],p[3],p[4],p[7],p[8],p[3],p[4]);}
 const fila=[],perto=[],luta=tela!=='escolha'&&b,ocupa=new Set(luta?[b.p[0].key,b.p[1].key]:[eu]);
 X.plateia.filter(id=>!ocupa.has(id)).slice(0,CENA.lugares.length).forEach((id,i)=>{const l=CENA.lugares[i],h=CALMO()||vt-pulos>.8?0:Math.abs(Math.sin((vt-pulos)*8+i))*5*(1-(vt-pulos)/.8);fila.push([l[1],()=>mon(id,l[0],l[1],'parado',vt+i*.7,l[0]<E.ARENA.cx?2:6,{frente:1,alt:h})]);});
 if(!luta)fila.push([178,()=>treinador(212,178)],[190,()=>mon(eu,248,190,'parado',vt,2,{frente:1})]);
 else fila.push([CENA.treinador[1],()=>treinador(CENA.treinador[0],CENA.treinador[1])]);
 const ordem=l=>l.sort((p,q)=>p[0]-q[0]).forEach(f=>f[1]()),noite=a=>{if(!CENA.luz)return;g.save();g.globalAlpha=a;g.globalCompositeOperation='multiply';g.fillStyle=CENA.luz;g.fillRect(0,0,CENA.w,CENA.h);g.restore();};
 ordem(fila);if(!luta)noite(1);
 else{noite(.7);   /* à noite as tochas iluminam a roda: quem luta e os avisos no chão continuam fáceis de ver */
  for(const p of b.p)if(p.cast&&p.cast.profile.kind!=='self'&&!b.result)area(p.cast.shape,(b.time-p.cast.start)/p.cast.profile.windup,p.side?'226,84,52':'96,214,150');
  for(const n of [0,1])perto.push([b.p[n].pos.y,()=>{if(!CALMO())for(const r of rastro)if(r.side===n&&vt-r.t<.3&&b.p[n].dashFrom)for(let i=1;i<4;i++){const u=clamp((vt-r.t)/.23-i*.16),p=b.p[n];if(u>0)mon(p.renderKey||p.key,lerp(p.dashFrom.x,p.pos.x,u),lerp(p.dashFrom.y,p.pos.y,u),'anda',0,p.facing,{al:.2*(1-(vt-r.t)/.3)*(4-i),semSombra:1});}lutador(n,al);}]);
  fx=fx.filter(f=>vt-f.t<f.dur);for(const f of fx)if(!f.frente)f.des((vt-f.t)/f.dur);ordem(perto);noite(.25);
 }
 for(const f of fx)if(f.frente)f.des(clamp((vt-f.t)/f.dur));
 if(luta){const [p,o]=b.p,sobe=n=>n.q.y-altura(n.renderKey||n.key)*(n.cast?.92:1)-6;
  if(o.cast&&D.moves[o.cast.key].target!=='user'&&!b.result){const u=(b.time-o.cast.start)/o.cast.profile.windup,fim=u>.8;punho(fim?4:Math.floor(u/.8*4),o.q.x,sobe(o)+4,(fim?1.5:1.15)*(CALMO()?1:1));}
  else if(o.dizzyUntil>b.time)rosto(o.key,['Dizzy','Stunned','Pain'],o.q.x,sobe(o),vt-(o.zonzo||0));
  if(p.dizzyUntil>b.time)rosto(p.key,['Dizzy'],p.q.x,sobe(p),1);
  if(entrada>0){rosto(p.key,['Determined'],p.q.x,sobe(p),1-entrada);rosto(o.key,lacos[o.key]?.[0]==='amigo'?['Happy','Determined']:['Determined'],o.q.x,sobe(o),1-entrada);}
  if(b.result&&tela!=='fim'&&real-acabou>.7){const v=b.result.winner;rosto(b.p[v].key,['Joyous','Happy'],b.p[v].q.x,sobe(b.p[v]),real-acabou-.7);rosto(b.p[1-v].key,['Pain','Worried'],b.p[1-v].q.x,sobe(b.p[1-v]),real-acabou-.7);}}
}
function quadro(t){
 requestAnimationFrame(quadro);const bruto=ult?(t-ult)/1000:0;ult=t;if(document.hidden){if(DOJOGP)DOJOGP.suspend();return;}passoControle();const dt=Math.min(.05,bruto);real+=dt;
 /* aparelho devagar: menos pontos na tela, a mesma luta */
 if(!PIOR&&DPR>1&&bruto<.2){QT.push(bruto);if(QT.length===90){QT.sort((x,y)=>x-y);if(QT[45]>.0225){PIOR=1;mede(true);}QT=[];}}
 trauma=Math.max(0,trauma-dt*2);zoom=Math.max(0,zoom-dt*2.4);let al=1;
 if(parada>0)parada-=dt;else{let k=1;if(lento>0){lento-=dt;k=.4;}vt+=dt*k;
  if(tela==='luta'&&b){if(entrada>0)entrada-=dt;else if(!b.result){acc+=dt*k;while(acc>=E.DT&&!b.result&&parada<=0){acc-=E.DT;ant=b.p.map(p=>({x:p.pos.x,y:p.pos.y}));b.step(E.DT,comando());while(evento<b.events.length&&b.events[evento])ouve(b.events[evento++]);}al=clamp(acc/E.DT);}
   if(b.result)ant=null;}}
 const c=alvoCam(),v=tela==='escolha'?1:1-Math.exp(-dt*7);cam.x=lerp(cam.x,c.x,v);cam.y=lerp(cam.y,c.y,v);
 desenha(parada>0?1:al);if(tela==='luta'){pintaHud();if(b.result&&real-acabou>1.5)fim();}
}

/* ---- comandos ---- */
const teclas=new Set();let joy=null,fila=null,filaControle=null,segura=false;
let DOJOGP=typeof RanchGamepad!=='undefined'&&typeof navigator.getGamepads==='function'?RanchGamepad.createHost({window,document,navigator}):null;
let controle={},perfilControle=null;
function rotulosControle(){
 const ps=perfilControle==='playstation',nomes=ps?['✕','○','□','△']:['A','B','X','Y'];
 const sai=$('sai');if(sai&&tela==='luta'){const txt=perfilControle?'Parar a luta ('+(ps?'Options':'Menu')+')':'Parar a luta';sai.title=txt;sai.setAttribute('aria-label',txt);}
 for(const a of BT){let n=a.n.querySelector('.kb');const txt=perfilControle?(a.a==='soco'?(ps?'R1':'RB'):a.a==='dash'?(ps?'L1':'LB'):nomes[a.a]):TECLADO()?(a.a==='soco'?'J':a.a==='dash'?'Espaço':a.a+1):null;
 if(txt!=null){if(!n){n=no('b','kb');a.n.append(n);}n.textContent=txt;}else if(n)n.remove();}
}
function passoControle(){
 if(!DOJOGP)return;
 try{
  const root=hud.querySelector('.pn'),combat=tela==='luta'&&b&&!b.result&&entrada<=0;
  controle=DOJOGP.frame({actor:b||hud,scene:tela,panel:root?{root,close:volta}:null,combat,notReady:!root&&!combat||!!root&&performance.now()<trava,nativeActive:!!(teclas.size||joy||segura),
   combatAction:q=>{if(q==='back')volta();else if(q==='dash')pede('dash',true);else if(q==='basic')pede('soco',true);else if(/^move[0-3]$/.test(q)&&b.p[0].moves[+q.slice(-1)])pede(+q.slice(-1),true);}});
  if(!controle.armed||controle.owner==null)filaControle=null;
  const perfil=controle.owner==null?null:controle.profile;if(perfil!==perfilControle){perfilControle=perfil;rotulosControle();if(perfil&&root&&!root.contains(document.activeElement)){const el=root.querySelector('.fs .f,.gr .f,.gt .gp,.bs button');if(el)el.focus({preventScroll:true});}}
 }catch(e){controle={};filaControle=null;DOJOGP.dispose();DOJOGP=null;console.warn('Controle do Dojo indisponível',e);}
}

function vetor(){let x=0,y=0;const k=(...l)=>l.some(q=>teclas.has(q));if(k('w','arrowup'))y--;if(k('s','arrowdown'))y++;if(k('a','arrowleft'))x--;if(k('d','arrowright'))x++;if(x||y){const l=Math.hypot(x,y);return {dx:x/l,dy:y/l};}if(joy)return {dx:joy.dx,dy:joy.dy};const m=Math.hypot(controle.x||0,controle.y||0);return m?{dx:controle.x/m,dy:controle.y/m}:{dx:0,dy:0};}
function comando(){const v=vetor(),f=fila||filaControle;fila=filaControle=null;if(f)return {...v,...f};if((segura||controle.basic)&&b.canSoco(b.p[0]))return {...v,soco:true};return v;}
function pede(q,fisico=false){if(tela!=='luta'||!b||b.result||entrada>0)return;const cmd=q==='soco'?{soco:true}:q==='dash'?{dash:true}:{attack:q};if(fisico)filaControle=cmd;else{fila=cmd;filaControle=null;}const n=hud.querySelector(`[data-a="${q}"]`);if(n){n.classList.add('aperta');setTimeout(()=>n.classList.remove('aperta'),110);}}
function solta(){controle={};if(DOJOGP)DOJOGP.suspend();teclas.clear();joy=null;segura=false;fila=filaControle=null;const k=$('joy');if(k)k.firstChild.style.transform='';}
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(k==='escape'){e.preventDefault();volta();return;}if(tela!=='luta')return;
 if(/^(arrow.*|[wasd])$/.test(k)){e.preventDefault();teclas.add(k);}else if(k===' '){e.preventDefault();if(!e.repeat)pede('dash');}else if(k==='j'){segura=true;if(!e.repeat)pede('soco');}else if(/^[1-4]$/.test(k)&&!e.repeat&&b.p[0].moves[k-1])pede(k-1);
});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();teclas.delete(k);if(k==='j')segura=false;});
addEventListener('blur',solta);document.addEventListener('visibilitychange',()=>{solta();if(!document.hidden&&tela==='luta'&&b&&!b.result)entrada=Math.max(entrada,.6);});
addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('gesturestart',e=>e.preventDefault());
function ligaJoy(n){
 const move=e=>{const r=n.getBoundingClientRect(),x=(e.clientX-r.left-64)/42,y=(e.clientY-r.top-64)/42,m=Math.hypot(x,y),c=Math.min(1,m),f=m>.18?Math.max(0,(c-.18)/.82)**.7:0;joy={id:e.pointerId,dx:m?x/m*f:0,dy:m?y/m*f:0};n.firstChild.style.transform=`translate(${m?x/m*c*30:0}px,${m?y/m*c*30:0}px)`;};
 const larga=e=>{if(joy&&joy.id===e.pointerId){joy=null;n.firstChild.style.transform='';}};
 n.addEventListener('pointerdown',e=>{e.preventDefault();try{n.setPointerCapture(e.pointerId);}catch(x){}move(e);});n.addEventListener('pointermove',e=>{if(joy&&joy.id===e.pointerId)move(e);});for(const k of ['pointerup','pointercancel','lostpointercapture'])n.addEventListener(k,larga);
}

/* ---- botões e placas ---- */
const no=(tag,cl,txt)=>{const n=document.createElement(tag);if(cl)n.className=cl;if(txt!=null)n.textContent=txt;if(tag==='button')n.type='button';return n;};
function folhinha(arq,w,h,col,lin,k,tw,th){const n=no('i','px');Object.assign(n.style,{width:w*k+'px',height:h*k+'px',backgroundImage:`url(${FXD}${arq}.png)`,backgroundPosition:`${-w*k*col}px ${-h*k*lin}px`,backgroundSize:`${tw*k}px ${th*k}px`});return n;}
const espada=k=>folhinha('baloes',16,16,4,5,k,208,128),laco=k=>folhinha('itens',16,16,3,0,k,64,16),coracao=k=>folhinha('itens',16,16,1,0,k,64,16);
function poeRosto(n,id,lista){const m=POR.get(id),q=n.firstChild||n.appendChild(no('i')),chave=id+'|'+lista;n.dataset.q=chave;const r=RETR.agora(m,lista,()=>{if(n.dataset.q===chave)poeRosto(n,id,lista);});if(r)q.style.cssText=r.css;return n;}
const retrato=(id,lista)=>poeRosto(no('span','ro'),id,lista);
/* símbolo do tipo, dos jogos (Bruno, 31/12) */
function icone(k){const n=no('i','ic');n.style.backgroundPosition=TIPOS.indexOf(D.moves[k].type)/(TIPOS.length-1)*100+'% 0';return n;}
const NOME=k=>D.moves[k].name;let PL=[],BT=[],visto='';const chaveBt=()=>b.p[0].moves.map(m=>m.key)+'|'+b.p[1].types;
/* o botão redondo do kit, com o ícone dele */
function redondo(ic,nome,cl='p'){const s=no('button','pr-ic '+cl),i=no('i');i.append(no('span','pr-i '+ic));s.append(i);s.id='sai';s.setAttribute('aria-label',nome);s.addEventListener('click',volta);return s;}
function placa(n){const p=b.p[n],q=no('div','pl pr-luta '+(n?'d':'e')),r=retrato(p.key,['Determined']),rq=no('span','rq'),c=no('div','n'),h=no('div','hp pr-vida'),k=n&&marcaDe(p.key);rq.append(r);if(k)rq.append(k);c.append(no('span','',p.name),h);h.append(no('b'),no('i'));h.setAttribute('role','img');q.append(rq,c);hud.append(q);PL[n]={r,h,b:h.firstChild,i:h.lastChild,u:-1,e:''};}
function montaHud(){hud.replaceChildren();PL=[];placa(0);placa(1);hud.append(redondo('fecha','Parar a luta',''));botoes();}
function botoes(){
 hud.querySelectorAll('.bt').forEach(n=>n.remove());BT=[];segura=false;const pc=TECLADO(),st=getComputedStyle(document.documentElement),px=k=>parseFloat(st.getPropertyValue(k))||0,x0=W-64*(pc&&H>=700?1.2:1)-px('--r'),y0=H-78-px('--b'),K=pc&&H>=700?1.2:1;
 if(pc){const j=$('joy');if(j){j.remove();joy=null;}}else if(!$('joy')){   /* o joystick não é refeito no meio da luta: o dedo pode estar nele */
  const j=no('div');j.id='joy';j.append(no('i'));hud.append(j);ligaJoy(j);}
 const bt=(a,x,y,r,filho,tecla,nome,cor)=>{const n=no('button','bt');n.dataset.a=a;n.tabIndex=-1;n.setAttribute('aria-label',nome);Object.assign(n.style,{left:x0+x*K+'px',top:y0+y*K+'px',width:r*2*K+'px',height:r*2*K+'px'});if(cor)n.style.setProperty('--c',cor);const cd=no('i','cd');filho.classList.add('ds');n.append(filho,cd);if(pc)n.append(no('b','kb',tecla));
  n.addEventListener('pointerdown',e=>{e.preventDefault();if(a==='soco')segura=true;pede(a);});for(const k of ['pointerup','pointercancel','pointerleave'])n.addEventListener(k,()=>{if(a==='soco')segura=false;});hud.append(n);BT.push({a,n,cd,q:-1,on:false});return n;};
 const so=bt('soco',0,0,42,folhinha('baloes',16,16,5,4,3,208,128),'J','Golpe');const elo=no('span','elo');elo.append(no('i'),no('i'),no('i'));so.append(elo);BT[0].elo=elo;BT[0].e=-1;bt('dash',-88,18,32,folhinha('corrida',16,20,0,0,2,32,20),'Espaço','Esquivar');
 const pos=DEIT||pc?[[-178,-6],[-164,-68],[-116,-108],[-52,-122]]:[[-144,-84],[-100,-116],[-48,-128],[8,-116]];
 b.p[0].moves.forEach((m,i)=>{const M=D.moves[m.key],n=bt(i,pos[i][0],pos[i][1],25,icone(m.key),i+1,NOME(m.key),COR[M.type]);n.title=NOME(m.key);n.append(no('span','no',NOME(m.key)));
  const e=M.category==='status'?1:E.effectiveness(M.type,b.p[1].types,D);if(e!==1)n.append(no('b','ef'+(e<1?' mal':''),e>1?'▲':'▼'));});visto=chaveBt();rotulosControle();
}
const EXPR=(p,o)=>b.result?(b.result.winner===p.side?['Joyous','Happy']:['Worried','Normal']):p.dizzyUntil>b.time?['Dizzy','Stunned','Pain']:p.pose&&vt-p.pose.t<.5?['Pain','Worried']:p.cast||p.boostedAt>b.time-1||o.pose&&o.pose.forte&&vt-o.pose.t<.8?['Shouting','Angry','Determined']:p.hp<p.maxHp*.25?['Worried','Determined']:['Determined'];
function pintaHud(){
 b.p.forEach((p,n)=>{const q=PL[n],u=Math.round(p.hp/p.maxHp*200)/200;if(u!==q.u){q.u=u;q.i.style.transform=q.b.style.transform=`scaleX(${u})`;q.h.className='hp pr-vida'+(u<=.2?' fim':u<=.5?' meia':'');q.h.setAttribute('aria-label',`${p.name}: ${Math.ceil(u*100)}%`);}const e=EXPR(p,b.p[1-n]);if(e.join()!==q.e){q.e=e.join();poeRosto(q.r,p.key,e);}});
 const p=b.p[0],o=b.p[1],t=b.time;if(chaveBt()!==visto)botoes();
 const brecha=o.dizzyUntil>t&&!b.result,perigo=!!o.cast&&!b.result&&E.contains(o.cast.shape,p.pos)&&o.cast.impactAt-t<.45;
 for(const k of BT){let q=0,on=false;if(k.a==='dash'){q=(p.dashReady-t)/1.05;on=perigo&&q<=0;}else if(k.a==='soco')on=brecha;else{const m=p.moves[k.a],pr=E.profile(m.key);q=(m.ready-t)/(pr.windup+pr.cooldown);on=brecha&&q<=0&&D.moves[m.key].category!=='status';}
  q=Math.ceil(clamp(q)*48)/48;if(q!==k.q){k.q=q;k.cd.style.background=q?`conic-gradient(#1f3f3b80 ${q*360}deg,transparent 0)`:'';}if(k.elo){const e=p.soco?p.soco.n+(p.soco.done?1:0):p.eloAte>=t?p.elo:0;if(e!==k.e){k.e=e;k.elo.className='elo n'+e;}}if(on!==k.on){k.on=on;k.n.classList.toggle('on',on);}}
}

/* ---- painéis ---- */
/* quem ainda está batendo quando a luta acaba não pode apertar sem querer o botão que surgiu debaixo do dedo */
let trava=0,travaMax=0;const segurar=ms=>{trava=performance.now()+ms;travaMax=trava+900;};
addEventListener('click',e=>{const t=performance.now();if(!e.isTrusted||t>=trava)return;e.preventDefault();e.stopImmediatePropagation();trava=Math.min(travaMax,Math.max(trava,t+350));},true);
/* no teclado, o foco entra no painel que abriu, em vez de se perder */
const foca=n=>{if(n&&TECLADO())n.focus({preventScroll:true});};
function painel(titulo,cl='',titulado=true){hud.replaceChildren();const n=no('section','pn '+cl);n.setAttribute('aria-label',titulo);if(titulado)n.append(no('h3','',titulo));hud.append(n);return n;}
/* sair fica no canto do painel, como na Ficha e no Diário: × fecha; num passo de dentro, a seta ao lado do título volta */
function botaoSai(n){if(!sub){n.append(redondo('fecha','Voltar ao rancho'));return;}const c=no('div','pr-cab'),h=n.querySelector('h3');h.classList.add('txt');n.prepend(c);c.append(redondo('volta','Voltar'),h);}
const marcaDe=id=>{const l=lacos[id]&&lacos[id][0];if(!l)return null;const r=no('b','rel '+l);r.append(l==='rival'?espada(1):laco(1));return r;};
function cartao(id,lista,acao,marca=true,ro){const m=POR.get(id),n=no('button','f'),r=ro||retrato(id,lista),k=marca&&marcaDe(id),q=no('span','rq');q.append(r);if(k)q.append(k);n.append(q,no('span','nm',m.nome));if(k)n.setAttribute('aria-label',`${m.nome}, ${lacos[id][0]}`);n.addEventListener('click',()=>acao(id));return n;}
function sugestoes(){const l=X.moradores.map(m=>m.id).filter(id=>id!==eu),aqui=new Set(X.plateia),pega=f=>{const q=l.filter(id=>!s.includes(id)&&f(id));if(!q.length)return;const z=q.filter(id=>aqui.has(id)),k=z.length?z:q;s.push(k[(sorte+s.length*7)%k.length]);},s=[];
 pega(id=>lacos[id]&&lacos[id][0]==='rival');pega(id=>lacos[id]&&lacos[id][0]==='amigo');pega(id=>!lacos[id]||!lacos[id][0]);while(s.length<3&&s.length<l.length)pega(()=>true);return {s,l};}
const outros=()=>D.species[eu].learnset.map(q=>q.id).filter(k=>D.moves[k]&&!meu().includes(k));
/* golpe na cor do tipo, com desenho e nome */
function ficha(k,acao,nome){const n=no('button','gp pr-golpe'),M=D.moves[k];n.style.setProperty('--c',COR[M.type]);n.append(icone(k),no('span','',M.name));n.setAttribute('aria-label',nome||M.name);if(acao)n.addEventListener('click',acao);else n.disabled=true;return n;}
/* nome comprido (Flamethrower, Hydrargyros) diminui até caber, sem quebrar no meio */
function encaixa(n){const l=[...n.querySelectorAll('.gp span,.f .nm,.lu>.nm')];for(const s of l){s.style.fontSize='';s.classList.remove('parte');}/* na tela de 1x a largura das letras anda aos saltos, então confere de novo depois de encolher */for(let v=0;v<5;v++){const k=l.filter(s=>s.scrollWidth>s.clientWidth&&!s.classList.contains('parte')).map(s=>[s,parseFloat(getComputedStyle(s).fontSize)*(s.clientWidth-1)/s.scrollWidth]);if(!k.length)break;for(const [s,t] of k){s.style.fontSize=Math.max(9,Math.floor(t*10)/10)+'px';if(t<9)s.classList.add('parte');}}}
function escolha(){
 tela='escolha';sub=false;b=null;solta();fx=[];const n=painel('Contra quem?','esc',false),{s,l}=sugestoes(),fs=no('div','fs');const cara=id=>lacos[id]&&lacos[id][0]==='rival'?['Determined']:lacos[id]&&lacos[id][0]==='amigo'?['Happy']:['Normal'];
 const q=no('div','eu'),quem=no('button','quem'),gs=no('div','gs'),muda=outros().length>0;const nm=no('span','nm'),rq=no('span','rq'),nat=POR.get(eu).nature;nm.append(no('b','',POR.get(eu).nome));if(nat)nm.append(no('small','','Nature '+nat));rq.append(retrato(eu,['Determined']),no('span','pr-i troca'));quem.append(rq,nm);quem.setAttribute('aria-label',`Seu Pokémon: ${POR.get(eu).nome}. Trocar`);
 if(l.length)quem.addEventListener('click',()=>grade('Quem vai treinar?',X.moradores.map(m=>m.id),id=>{eu=id;pedeLacos();escolha();},()=>['Normal'],false));else quem.classList.add('so');
 meu().forEach((k,i)=>gs.append(ficha(k,muda&&(()=>troca(i)),muda?`Trocar ${NOME(k)}`:NOME(k))));q.append(quem,gs);
 if(!l.length)fs.append(cartao(eu,['Determined'],()=>comeca(eu,true),false));s.forEach(id=>fs.append(cartao(id,cara(id),comeca)));
 if(l.length>3){const m=no('button','f'),r=no('span','rq');r.append(no('span','ro mais','+'+(l.length-3)));m.append(r,no('span','nm','Outro'));m.addEventListener('click',()=>grade('Contra quem?',l,comeca,cara));fs.append(m);}
 n.append(q,no('h3','','Contra quem?'),fs);botaoSai(n);encaixa(n);foca(fs.firstChild);
}
function grade(titulo,l,acao,cara,marca=true){sub=true;const n=painel(titulo,'sub'),q=no('div','gr');const ord=marca?[...l].sort((x,y)=>(lacos[y]&&lacos[y][0]?1:0)-(lacos[x]&&lacos[x][0]?1:0)):l;
 /* rosto só de quem está à vista: um rancho pode ter centenas */
 const ver=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){ver.unobserve(e.target);poeRosto(e.target,e.target.dataset.id,JSON.parse(e.target.dataset.cara));}}),{root:q,rootMargin:'120px'}):null;
 for(const id of ord){const r=no('span','ro');r.dataset.id=id;r.dataset.cara=JSON.stringify(cara(id));const f=cartao(id,null,acao,marca,r);if(!marca&&id===eu)f.classList.add('ja');q.append(f);if(ver)ver.observe(r);else poeRosto(r,id,cara(id));}
 n.append(q);botaoSai(n);encaixa(n);foca(q.firstChild);}
let sub=false;
function troca(i){sub=true;const l=meu().slice(),n=painel('No lugar de '+NOME(l[i]),'sub'),q=no('div','gs gt');for(const k of outros())q.append(ficha(k,()=>{l[i]=k;golpes[eu]=l;escolha();}));n.append(q);botaoSai(n);encaixa(n);foca(q.firstChild);}
function comeca(id,esp){
 rival=id;espelho=esp===true;sub=false;veu.classList.add('on');hud.replaceChildren();setTimeout(()=>{
  b=new E.Battle(D,{player:eu,playerMoves:meu(),playerNature:POR.get(eu).nature,enemy:id,enemyNature:POR.get(id).nature,corpos:[eu,id].map(k=>{const a=POR.get(k).folha;return clamp(a.width*a.scale*.24,5.5,15);}),rival:!!(lacos[id]&&lacos[id][0]==='rival'),seed:sorte=(sorte*48271+11)%2147483647});
  tela='luta';fx=[];rastro=[];evento=0;acc=0;ant=null;parada=lento=trauma=zoom=0;entrada=.95;acabou=0;solta();const c=alvoCam();cam.x=c.x;cam.y=c.y;montaHud();pintaHud();veu.classList.remove('on');if(document.activeElement)document.activeElement.blur();window.focus();},CALMO()?0:200);
}
function linha(txt,de,ate,tipo,ic){const n=no('div','lin '+tipo),r=no('div','bar');r.setAttribute('role','img');r.setAttribute('aria-label',`${txt}: ${Math.round(ate*100)}%`);const i=no('i');
 if(tipo==='cor'){const cinco=()=>{const q=no('span','cinco');for(let k=0;k<5;k++)q.append(coracao(devicePixelRatio>=1.5?1.5:2));return q;};i.append(cinco());r.append(cinco(),i);i.style.width=clamp(de)*100+'%';}else{r.append(i);i.style.transform=`scaleX(${clamp(de)})`;}
 n.append(...(ic?[ic]:[]),no('span','',txt),r);requestAnimationFrame(()=>requestAnimationFrame(()=>{if(tipo==='cor')i.style.width=clamp(ate)*100+'%';else i.style.transform=`scaleX(${clamp(ate)})`;}));return n;}
/* o resultado vai para o rancho na hora em que a luta acaba: sair antes do painel não perde a vitória. O painel mostra o que voltou */
let quadroFim=null;
function registra(){const v=b.result.winner;quadroFim={luta:0,eu,rival,volta:null,linhas:null};if(espelho)return;quadroFim.luta=++lutas;X.manda({type:'pokeranch-dojo-resultado-v1',luta:lutas,vencedor:b.p[v].key,perdedor:b.p[1-v].key,rounds:b.rounds()});}
function fim(){
 tela='fim';solta();segurar(500);const v=b.result.winner,a=b.p[v],o=b.p[1-v],ganhou=v===0||espelho,n=painel(ganhou?'Vitória':a.name+' venceu','fim'+(ganhou?' ganhou':'')),l=no('div','venc'),f=(p,c,k)=>{const q=no('div','lu '+k+(p.side?' d':' e'));q.append(retrato(p.key,c),no('span','nm',p.name));return q;},t=lacos[rival]&&lacos[rival][0];
 l.append(f(b.p[0],v===0?['Joyous','Happy']:['Determined'],v===0?'g':''),t==='amigo'?laco(2):espada(2),f(b.p[1],v===1?['Joyous','Happy']:['Determined'],v===1?'g':''));
 const linhas=no('div','lins'+(espelho?' so':'')),bs=no('div','bs'),bt=(txt,fn)=>{const q=no('button','pr-bt '+(bs.firstChild?'suave':'um'),txt);q.addEventListener('click',fn);bs.append(q);return q;};const de=bt('De novo',()=>comeca(rival,espelho));bt('Outro rival',()=>escolha());bt('Sair',()=>X.manda({type:'pokeranch-dojo-close-v1'}));
 hud.prepend(no('div','pr-veu'));if(ganhou)n.prepend(no('i','med'));n.append(l,linhas,bs);encaixa(n);foca(de);if(quadroFim){quadroFim.linhas=linhas;pintaLinhas();}
}
function gravou(m){const q=quadroFim;if(!q||m.luta!==q.luta||!Array.isArray(m.depois))return;if(eu===q.eu)lacos[q.rival]=m.depois;q.volta=m;pintaLinhas();}
/* amizade com você em corações, como na Ficha; a relação entre os dois em barra */
function pintaLinhas(){
 const q=quadroFim,m=q&&q.volta;if(!m||!q.linhas||tela!=='fim'||q.linhas.childElementCount)return;const am=m.amizade&&m.amizade[q.eu];if(Array.isArray(am))q.linhas.append(linha('Amizade com você',am[0]/100,am[1]/100,'cor'));
 const [t,v]=m.depois,[t0,v0]=m.antes||['',0];q.linhas.append(t==='amigo'?linha('Amizade entre eles',v0,v,'ami',laco(1)):linha(t==='rival'&&t0!=='rival'?'Agora são rivais':t==='rival'?'Rivais':'Rivalidade entre eles',v0,v,'riv',espada(1)));
}
function volta(){if(sub){sub=false;escolha();}else if(tela==='luta'){if(b.result)return fim();escolha();segurar(400);}else X.manda({type:'pokeranch-dojo-close-v1'});}
function pedeLacos(){lacos={};X.manda({type:'pokeranch-dojo-lacos-v1',id:eu});}
let prontoLacos=false;
addEventListener('message',e=>{if(e.source!==parent||e.origin!==location.origin||!e.data)return;const m=e.data;
 if(m.type==='pokeranch-dojo-lacos-v1'&&m.id===eu&&m.lacos){lacos=m.lacos;prontoLacos=true;if(tela==='escolha'&&!sub)escolha();}else if(m.type==='pokeranch-dojo-gravado-v1')gravou(m);else if(m.type==='pokeranch-dojo-margens-v1')ajusta();});
function ajusta(){mede();encaixa(hud);}
let tr=0;addEventListener('resize',()=>{clearTimeout(tr);tr=setTimeout(ajusta,60);});
if(document.fonts)document.fonts.ready.then(()=>encaixa(hud));mede();cam=alvoCam();$('aviso').hidden=true;RETR.pede({id:eu});pedeLacos();setTimeout(()=>{if(!prontoLacos&&tela==='escolha')escolha();},700);requestAnimationFrame(quadro);
window.__ACTION_DOJO_TEST__={luta:()=>b,tela:()=>tela,cam:()=>({...cam,S,DPR}),lacos:()=>lacos,comeca,troca:(id)=>{eu=id;pedeLacos();},entrada:vetor,parada:v=>{parada=v;},pede};
})();
