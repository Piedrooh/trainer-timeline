/* Porta de entrada do treino: confere o que o rancho mandou antes de abrir a tela (tela.js). */
(function(){
'use strict';
const aviso=document.getElementById('aviso'),manda=o=>parent.postMessage(o,location.origin);
/* se não der para treinar, diz por quê e deixa a saída à mão */
function diz(t){aviso.textContent=t;aviso.hidden=false;if(window.parent===window||document.getElementById('sai'))return;const s=document.createElement('button');s.type='button';s.id='sai';s.className='pr-ic';s.innerHTML='<i><span class="pr-i fecha"></span></i>';s.setAttribute('aria-label','Voltar ao rancho');s.addEventListener('click',()=>manda({type:'pokeranch-dojo-close-v1'}));document.getElementById('hud').append(s);}
if(window.parent===window){diz('O treino abre pelo mural do Dojo, no rancho.');return;}
function imagem(src){try{const u=new URL(src,location.href);return u.protocol==='blob:'&&u.origin===location.origin||u.origin===location.origin&&u.pathname.includes('/img/')?u.href:null;}catch(e){return null;}}
/* retrato de quem entrou pelo [+]: só do acervo de onde o rancho já os lê */
function retrato(src){try{const u=new URL(src);return u.protocol==='https:'&&u.hostname==='raw.githubusercontent.com'&&/^\/PMDCollab\/SpriteCollab\/[\w./-]+\.png$/.test(u.pathname)&&!u.search?u.href:'';}catch(e){return '';}}
const inteiro=(...l)=>l.every(n=>Number.isInteger(n)&&n>=0),numero=(v,a,b,p)=>Number.isFinite(+v)?Math.max(a,Math.min(b,+v)):p;
function folha(s,at){return Array.isArray(s)&&s.length>=6&&inteiro(s[0],s[1],s[2],s[5])&&s[0]*s[1]*s[2]>0&&Array.isArray(s[4])&&s[4].length>=1&&s[0]*s[2]<=at[1]&&s[5]+s[4].length*s[1]<=at[2]?s:null;}
function sprite(r){
 const at=r.at;if(!Array.isArray(at)||!imagem(at[0])||!(at[1]>0&&at[2]>0)||!folha(r.w,at))return null;
 return {src:imagem(at[0]),walk:r.w,idle:folha(r.i,at),attack:folha(r.ba,at),hurt:folha(r.hu,at),scale:numero(r.k,.3,3,1),width:numero(r.lw,6,90,20),height:numero(r.ch,6,110,24)};
}
function cena(c){
 if(!c||!inteiro(c.w,c.h)||!imagem(c.chao)||!Array.isArray(c.folhas)||!Array.isArray(c.pecas))return null;const f=c.folhas.map(imagem);
 return {w:c.w,h:c.h,chao:imagem(c.chao),folhas:f,luz:/^rgba?\([\d., ]+\)$/.test(c.luz)?c.luz:'',lugares:(c.lugares||[]).filter(l=>Array.isArray(l)&&inteiro(...l)),treinador:Array.isArray(c.treinador)&&inteiro(...c.treinador)?c.treinador:[360,154],
  pecas:c.pecas.filter(p=>Array.isArray(p)&&p.length===9&&p.every(Number.isFinite)&&f[p[0]]&&p[3]>0&&p[4]>0)};
}
const borda=m=>['t','r','b','l'].forEach((k,i)=>document.documentElement.style.setProperty('--'+k,numero(m&&m[i],0,120,0)+'px'));
let comecou=false;
addEventListener('message',async e=>{
 if(e.source!==parent||e.origin!==location.origin||!e.data)return;const m=e.data;
 if(m.type==='pokeranch-dojo-margens-v1'){borda(m.margens);return;}
 if(m.type!=='pokeranch-dojo-roster-v1'||comecou)return;comecou=true;
 try{
  const pega=async n=>{const r=await fetch(n,{cache:'no-cache'});if(!r.ok)throw Error(n);return r.json();},[dados,fx]=await Promise.all([pega('data.json'),pega('fx.json')]);
  const species={},moradores=[];
  for(const r of Array.isArray(m.roster)?m.roster:[]){
   if(!r||typeof r.id!=='string'||!r.id||typeof r.name!=='string'||species[r.id])continue;const s=dados.species[r.key||dados.fixed[r.id]],a=sprite(r);if(!s||!a)continue;
   species[r.id]={...s,name:r.name};moradores.push({id:r.id,nome:r.name,nature:String(r.nature||''),ret:retrato(r.ret),folha:a});
  }
  const lugar=cena(m.cena);if(!m.cena){diz('O Dojo mudou. Atualize a página do rancho.');return;}
  if(!lugar||!moradores.length){diz('Nenhum Pokémon pode treinar agora.');return;}
  borda(m.margens);
  window.DOJO={dados:{...dados,species},fx,moradores,cena:lugar,eu:species[m.preferred]?m.preferred:moradores[0].id,plateia:(Array.isArray(m.plateia)?m.plateia:[]).filter(id=>species[id]),calmo:!!m.calmo,
   treinador:m.trainer&&imagem(m.trainer.src)?{src:imagem(m.trainer.src),w:numero(m.trainer.w,8,64,32),h:numero(m.trainer.h,8,64,40),pe:numero(m.trainer.pe,8,64,36),k:numero(m.trainer.k,.5,2,1)}:null,manda};
  const s=document.createElement('script');s.src='tela.js';s.onerror=()=>diz('O treino não abriu. Volte e tente de novo.');document.body.append(s);
 }catch(x){console.warn('Treino do Dojo',x);diz('O treino não abriu. Volte e tente de novo.');}
});
manda({type:'pokeranch-dojo-ready-v1'});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!window.__ACTION_DOJO_TEST__){e.preventDefault();manda({type:'pokeranch-dojo-close-v1'});}});
})();
