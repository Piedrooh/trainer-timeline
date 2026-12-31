(function(){
'use strict';
const status=document.getElementById('loading'),shell=document.querySelector('.shell');
function fail(msg){status.textContent=msg;status.hidden=false;shell.hidden=true;}
if(window.parent===window){fail('Abra o treino manual pelo Mural do Dojo no rancho.');return;}
function source(src){try{const u=new URL(src,location.href);return (u.protocol==='blob:'&&u.origin===location.origin||u.origin===location.origin&&u.pathname.includes('/img/'))?u.href:null;}catch(e){return null;}}
function validFrame(s,at){return Array.isArray(s)&&s.length>=6&&Number.isInteger(s[0])&&Number.isInteger(s[1])&&Number.isInteger(s[2])&&s[0]>0&&s[1]>0&&s[2]>0&&Array.isArray(s[4])&&s[4].length>=1&&s[0]*s[2]<=at[1]&&s[5]>=0&&s[5]+s[4].length*s[1]<=at[2];}
function sprite(r){
 const at=r.at;if(!Array.isArray(at)||!source(at[0])||!(at[1]>0&&at[2]>0)||!validFrame(r.w,at))return null;
 return {src:source(at[0]),walk:r.w,attack:validFrame(r.ba,at)?r.ba:null,hurt:validFrame(r.hu,at)?r.hu:null,scale:Math.max(.45,Math.min(2,Number(r.k)||1,35/Math.max(1,r.ch||24),42/Math.max(1,r.lw||20))),width:Math.max(8,Math.min(40,r.lw||20))};
}
let initialized=false;
async function init(event){
 if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='pokeranch-dojo-roster-v1'||initialized)return;
 initialized=true;removeEventListener('message',init);
 try{
  const req=async name=>{const r=await fetch(name,{cache:'no-cache'});if(!r.ok)throw Error(name);return r.json();};
  const [data,fx]=await Promise.all([req('data.json'),req('fx.json')]),m=event.data,rows=Array.isArray(m.roster)?m.roster:[],species={},sprites={},unavailable=[];
  for(const r of rows){
   if(!r||typeof r.id!=='string'||!r.id||typeof r.name!=='string')continue;
   const speciesKey=r.key||data.fixed[r.id],s=data.species[speciesKey],a=sprite(r),k='m:'+r.id;
   if(!s||!a){unavailable.push([r.name,data.unavailable[speciesKey]||(!a?'folha de animação indisponível':'forma não identificada')]);continue;}
   if(species[k])continue;
   species[k]={...s,name:r.name,originalName:s.name,individual:r.id};sprites[k]=a;
   const mirror='espelho:'+r.id;species[mirror]={...species[k],name:r.name+' · espelho',mirror:true};sprites[mirror]=a;
  }
  if(!Object.keys(species).length){fail('Nenhum Pokémon deste rancho tem folha disponível. Volte e verifique os Pokémon.');return;}
  window.DOJO_DATA={...data,species,unavailable,preferred:species['m:'+m.preferred]?'m:'+m.preferred:null};
  const trainer=m.trainer==='hajime'?'hajime':m.trainer==='solana'?'solana':'piedro';window.DOJO_ASSETS={map:'../img/reserva/cena/dojo-1ece0bd3.webp',trainer:trainer==='hajime'?'../img/reserva/treinador/hajime-portrait-9a00ed36.png':'../img/reserva/treinador/'+trainer+'.png?v=5',trainerNative:trainer==='hajime',sprites};
  window.DOJO_VFX=fx;status.hidden=true;shell.hidden=false;
  const script=document.createElement('script');script.src='ui.js';script.onerror=()=>fail('Treino indisponível agora. Feche e tente novamente.');document.body.append(script);
 }catch(e){console.warn('Dojo manual indisponível',e);fail('Não foi possível preparar o treino. Feche e tente novamente.');}
}
addEventListener('message',init);
parent.postMessage({type:'pokeranch-dojo-ready-v1'},location.origin);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('setup').open){e.preventDefault();parent.postMessage({type:'pokeranch-dojo-close-v1'},location.origin);}});
})();
