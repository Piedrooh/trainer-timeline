/** DOM-to-canvas adaptation of current ranch vadeia(t): exact original agua.png,
 * 400ms frame clock, trainer cut calibrated at 7px for native Piedro sheets
 * (legacy cut 5 left shoes exposed), offset round(.6*cut),
 * Pokémon body cut based on height, both sides wet before entering,
 * restoration from fresh uncut body when dry. Depth/collision remain FIELD-D.
 * Source: tt.4544e194.ranch.js vadeia, lines 5580ff. */
export function createRanchWade({terrain,image,pikachu,atlas,createCanvas}){
 const wide=createCanvas(90,10),g=wide.getContext('2d');g.imageSmoothingEnabled=false;
 for(let f=0;f<3;f++)g.drawImage(image,f*24,0,24,10,f*30,0,30,10);
 const sample=(x,y,l)=>terrain.sample(x,y-1,l).water===2;
 const profiles={player:{corte:7,k:1,lado:0,L:24},pokemon:{corte:Math.max(2,Math.min(9,Math.round((pikachu.ch||24)*.17))),k:1,lado:(pikachu.lw||20)*.3,L:24}};
 // Pilot sprites are native 1×, not production per-species scaling (.86 for Pikachu).
 function wet(a){
  if(!a.grounded||a.jump>0||a.hidden||a.npc)return false;
  const p=profiles[a.id==='player'?'player':'pokemon'],{x,y,level}=a;
  return sample(x,y,level)&&(!p.lado||sample(x-p.lado,y,level)&&sample(x+p.lado,y,level));
 }
 function apply(it,a,time){
  if(!wet(a))return it;
  const p=profiles[a.id==='player'?'player':'pokemon'],s=atlas.sprites[a.id==='player'?'piedro':'pikachu'],raso=Math.round(p.corte*p.k*.6);
  const body={...it.body,h:s.anchor[1]-p.corte,dy:it.body.dy+raso};
  const x=Math.round(a.x-p.L/2),line=body.dy+body.h,fr=Math.floor(time/400)%3;
  // The real PMD image has two arcs on a 24×10 frame, split exactly at row 5.
  // Anchor the midpoint to the clipped body's exclusive bottom. All visible body
  // pixels are strictly above the front arc; the rear arc is occluded by the actor.
  // Keep both halves pixel-perfect: do not rescale, tint or redraw the asset.
  if(a.id==='player'&&(a.direction===0||a.direction===4)){
   const dx=Math.round(a.x-16),rear={image:wide,sx:fr*30,sy:0,w:30,h:5,dx,dy:line-5},front={image:wide,sx:fr*30,sy:5,w:30,h:5,dx,dy:line};return {...it,body,blits:[rear,body,front],wet:true,cut:p.corte,legacyRing:true};
  }
  const rear={image,sx:fr*24,sy:0,w:24,h:5,dx:x,dy:line-5};
  const front={image,sx:fr*24,sy:5,w:24,h:5,dx:x,dy:line};
  return {...it,body,blits:[rear,body,front],wet:true,cut:p.corte,legacyRing:true};
 }
 return {wet,apply};
}
