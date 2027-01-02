import {groundDepth, materialAt, waterAt} from '../render/src/projection.js';
export const MATERIAL_LEGEND=Object.freeze({g:'ground',t:'grass',l:'shortGrass',p:'dirt',s:'stone',b:'wood',n:'snow'});
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const read=(rows,size,x,y)=>rows?.[Math.floor(y/size)]?.[Math.floor(x/size)];
export function verifyGrid(rows,w,h,size,allowed,label){
 if (!Number.isInteger(size)||size<=0||w%size||h%size||!Array.isArray(rows)||rows.length!==h/size||rows.some(r=>typeof r!=='string'||r.length!==w/size||[...r].some(c=>!allowed.includes(c)))) throw Error(label+' grade inválida');
 return rows.slice();
}
export function rowsFromPacked(mask,w,h,size,kind=2){
 const n=w/size*(h/size),b=mask?Uint8Array.from(atob(mask),c=>c.charCodeAt(0)):null;
 if(b&&b.length!==Math.ceil(n/8))throw Error('Máscara água inválida');
 return Array.from({length:h/size},(_,y)=>Array.from({length:w/size},(_,x)=>{const k=y*(w/size)+x;return b&&(b[k>>3]>>(7-(k&7))&1)?String(kind):'0'}).join(''));
}
/** Explicit per-cell material data is authoritative. No color heuristic or habitat name overrides authored ground. */
export function prepareTerrain({data,newArt,T,contains,createCanvas}){
 const {w,h}=data, fallback=(newArt?.groundMaterial??'g'),grass=newArt?.grassAreas||[];
 if(!Object.hasOwn(MATERIAL_LEGEND,fallback)) throw Error('Material padrão desconhecido');
 const materialRows=newArt?.materialRows?verifyGrid(newArt.materialRows,w,h,T,Object.keys(MATERIAL_LEGEND),'Materiais'):
  Array.from({length:h/T},(_,r)=>Array.from({length:w/T},(_,c)=>contains(grass,c*T+T/2,r*T+T/2)?'t':fallback).join(''));
 const size=newArt?.waterCellSize||data.g||4;
 const waterRows=verifyGrid(newArt?.waterRows||rowsFromPacked(data.shallow,w,h,size),w,h,size,['0','1','2','3'],'Água');
 let shelterRows;
 let shelterSource='none';
 if(newArt?.shelterRows){shelterRows=verifyGrid(newArt.shelterRows,w,h,T,['0','1'],'Abrigo');shelterSource='authored'}
 else if(newArt?.shelterAreas?.length){shelterRows=Array.from({length:h/T},(_,r)=>Array.from({length:w/T},(_,c)=>contains(newArt.shelterAreas,c*T+T/2,r*T+T/2)?'1':'0').join(''));shelterSource='authored-rects'}
 else if(newArt?.foreground&&createCanvas){
  // Conservative fallback: opaque foreground canopy shields its own world cell. It is explicitly approximate.
  const c=createCanvas(w,h),g=c.getContext('2d');g.drawImage(newArt.foreground,0,0,w,h);
  const px=g.getImageData(0,0,w,h).data;
  shelterRows=Array.from({length:h/T},(_,r)=>Array.from({length:w/T},(_,c)=>{
   let n=0;for(let y=r*T;y<(r+1)*T;y+=Math.max(1,T/4))for(let x=c*T;x<(c+1)*T;x+=Math.max(1,T/4))if(px[(y*w+x)*4+3]>192)n++;
   return n>=5?'1':'0';
  }).join(''));shelterSource='foreground-fallback'
 }else shelterRows=Array.from({length:h/T},()=> '0'.repeat(w/T));
 const exactMaterialRows=newArt?.exactMaterialRows?verifyGrid(newArt.exactMaterialRows,w,h,4,['0','1','2','3','4','5'],'Materiais exatos'):null;
 const surfaceRegions=(newArt?.surfaceRegions||[]).map(q=>{if(![q.x,q.y,q.w,q.h].every(Number.isFinite)||q.w<=0||q.h<=0||!Object.values(MATERIAL_LEGEND).includes(q.material))throw Error('invalid surface region');return {...q}});
 return {surfaceRegions,exactMaterialRows,materials:{legend:{...MATERIAL_LEGEND},levels:{0:materialRows},water:{rows:waterRows,cellSize:size}},shelterRows,shelterSource};
}
export function createTerrainSampler({map,shelterRows={},shelterSource='none',weatherLevels=null,exactMaterialRows=null,surfaceRegions=[]}){
 const m=map.materials,W=map.width,H=map.height,T=map.cellSize;
 const region=(level,x,y)=>level===0?surfaceRegions.find(q=>x>=q.x&&y>=q.y&&x<q.x+q.w&&y<q.y+q.h):null;
 const sheltered=(level,x,y)=>region(level,x,y)?.sheltered===true||read(Array.isArray(shelterRows)?shelterRows:shelterRows[level],T,x,y)==='1';
 const sample=(x,y,level=0)=>{
  const inside=x>=0&&y>=0&&x<W&&y<H, wet=inside?waterAt(map,level,x,y):0;
  const exact=inside&&level===0?read(exactMaterialRows,4,x,y):null;
  const material=region(level,x,y)?.material??(exact==='2'?'sand':exact==='3'?'shortGrass':exact==='4'?'dirt':exact==='5'?'grass':inside?materialAt(map,level,x,y):'ground');
  return {inside,material,effectMaterial:wet===3?'deep':wet>0?'water':material==='sand'?'dirt':material,footstep:wet>0?'water':material==='grass'||material==='shortGrass'?'grass':material==='ground'||material==='sand'?'dirt':material,
    water:wet,sheltered:inside&&sheltered(level,x,y),level,depth:groundDepth(map,level,x,y)};
 };
 // Row-runs keep the nearest shoreline search proportional to visible wet regions; evaluated 5 Hz.
 const runs=[]; if(m?.water)for(let row=0;row<m.water.rows.length;row++){
  const result=[];const r=m.water.rows[row],z=m.water.cellSize;for(let i=0;i<r.length;){if(r[i]==='0'){i++;continue}const a=i;while(i<r.length&&r[i]!=='0')i++;result.push({left:a*z,right:i*z})}runs.push(result);
 }
 function shoreline(x,y,level=0,range=180){
  if(level!==0||!runs.length)return {distance:null,gain:0,pan:0};
  const z=m.water.cellSize;let best=range*range, panDx=0;
  for(let j=clamp(Math.floor((y-range)/z),0,runs.length-1);j<=clamp(Math.floor((y+range)/z),0,runs.length-1);j++){const dy=clamp(y,j*z,(j+1)*z)-y;if(dy*dy>best)continue;for(const {left,right} of runs[j]){const dx=clamp(x,left,right)-x,d=dx*dx+dy*dy;if(d<=best){best=d;panDx=dx}}}
  if(best>=range*range)return {distance:null,gain:0,pan:0};const d=Math.sqrt(best);return {distance:d,gain:.19*(1-d/range)**2,pan:clamp(panDx/100,-.65,.65)};
 }
 const rainSurface=(x,y)=>{const code=read(weatherLevels,T,x,y),level=code===undefined?0:parseInt(code,36);return sample(x,y,Number.isInteger(level)&&Object.hasOwn(map.elevation.levels,level)?level:0)};
 return Object.freeze({sample,sheltered,shoreline,rainSurface,shelterSource});
}
