/** Exact FIELD-D with a static clearance broad phase. Lipschitz bounds decide only
 * provably safe/blocked positions; all uncertainty goes to the original solver. */
import {clearanceAt,moveCircle,sweepCircle,createWorld} from './geometry/index.js';
export function createHostPhysics(data){
 const W=data.w,H=data.h,world=createWorld({width:W,height:H,cellSize:16,shapes:data.authoredShapes.map(s=>({...s,points:s.points.map(([x,y])=>({x,y}))}))});
 const tile=8,cols=Math.ceil(W/tile),rows=Math.ceil(H/tile),cache=new Float64Array(cols*rows);cache.fill(-1);let hits=0,exact=0,filled=0;
 function bounds(x,y){const i=Math.min(cols-1,Math.max(0,Math.floor(x/tile))),j=Math.min(rows-1,Math.max(0,Math.floor(y/tile))),cx=i*tile+tile/2,cy=j*tile+tile/2,k=j*cols+i;let d=cache[k];if(d<0){d=clearanceAt(world,{radius:1},{x:cx,y:cy},64).distance;cache[k]=d;filled++;}const off=Math.hypot(cx-x,cy-y);return [Math.max(0,d-off),d+off]}
 function valid(x,y,r){return Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(r)&&r>0&&r<=64&&x>=r&&y>=r&&x<=W-r&&y<=H-r;}
 function fits(x,y,r=7){if(!valid(x,y,r))return false;const [lo,hi]=bounds(x,y);if(lo>=r+.000001){hits++;return true;}if(hi<r-.000002){hits++;return false;}exact++;return clearanceAt(world,{radius:r},{x,y},r).distance>=r-1e-6;}
 function step(from,dx,dy,r=7){return moveCircle(world,{radius:r},from,{x:dx,y:dy})}
 function line(x0,y0,x1,y1,r=7){if(!fits(x0,y0,r)||!fits(x1,y1,r))return false;const dx=x1-x0,dy=y1-y0,half=Math.hypot(dx,dy)/2;if(bounds((x0+x1)/2,(y0+y1)/2)[0]>=r+half+.000001){hits++;return true;}exact++;const q=sweepCircle(world,{radius:r},{x:x0,y:y0},{x:dx,y:dy});return q.status==='free'&&Math.hypot(q.x-x1,q.y-y1)<.002}
 return {world,fits,step,line,get stats(){return {hits,exact,filled,bytes:cache.byteLength}}};
}
