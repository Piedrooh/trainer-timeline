/** Existing host atlas frame -> integer pixel body in FIELD-A. No identity or
 * animation decisions here. Bounded per-frame raster cache, lazy per species. */
const whole=n=>Math.round(n);
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export function createExternalFrames({createCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),maxEntries=512,maxBytes=12*1024*1024}={}){
 let bytes=0,next=1;const ids=new WeakMap(),lru=new Map();
 function body(q){
  const im=q?.image,srcW=im?.naturalWidth||im?.width,srcH=im?.naturalHeight||im?.height;
  if(!srcW||!srcH)return null;
  const {sx,sy,w,h,x,y,scale=1,anchorX=w/2,anchorY=h,flipY=false}=q;
  if(![sx,sy,w,h,x,y,scale,anchorX,anchorY].every(finite)||![sx,sy,w,h].every(Number.isInteger)||sx<0||sy<0||w<1||h<1||sx+w>srcW||sy+h>srcH||scale<=0||scale>8)throw Error('Invalid host sprite frame');
  const dw=Math.max(1,whole(w*scale)),dh=Math.max(1,whole(h*scale));if(dw>1024||dh>1024)throw Error('Oversized host sprite frame');
  const dx=whole(x+anchorX*(1-scale)),dy=whole(y+anchorY*(1-(flipY?-scale:scale))-(flipY?dh:0));
  if(dw===w&&dh===h&&!flipY)return {image:im,sx,sy,w,h,dx,dy};
  if(!ids.has(im))ids.set(im,next++);const key=[ids.get(im),sx,sy,w,h,dw,dh,+flipY].join(':');
  let c=lru.get(key);if(c)lru.delete(key);else{
   c=createCanvas(dw,dh);const g=c.getContext('2d');g.imageSmoothingEnabled=false;
   if(flipY){g.translate(0,dh);g.scale(1,-1)}
   g.drawImage(im,sx,sy,w,h,0,0,dw,dh);bytes+=dw*dh*4;
  }
  lru.set(key,c);while(lru.size>maxEntries||bytes>maxBytes&&lru.size>1){const k=lru.keys().next().value,old=lru.get(k);lru.delete(k);bytes-=old.width*old.height*4}
  return {image:c,sx:0,sy:0,w:dw,h:dh,dx,dy};
 }
 return {body,clear(){lru.clear();bytes=0},get stats(){return {entries:lru.size,bytes}}};
}
/** Conservative rendering profile bins from real host visible body measurements.
 * Explicit distinct trainer profile is preserved. No species behavior inference. */
export const profileBin=(height,width)=>'host-'+Math.max(4,Math.min(128,Math.ceil(height/4)*4))+'-'+Math.max(4,Math.min(64,Math.ceil(width/4)*4));
