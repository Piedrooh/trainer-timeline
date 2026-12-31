const assert=require('node:assert/strict'),T=require('../../tools/trainer-sprites/engine.js');
let c=T.clock(),f,now=0;for(;now<12000;now+=50){f=T.step(c,now,{dir:0});assert.equal(f.kind,'idle');}
f=T.step(c,12000,{dir:0});assert.equal(f.kind,'idle2');
assert.deepEqual([f.row,f.col],[8,0]);
f=T.step(c,12050,{dir:0,moving:true,phase:0.5});assert.equal(f.kind,'run');assert.equal(f.row,0);assert.equal(f.col,9);
f=T.step(c,12100,{dir:0});assert.equal(f.kind,'idle');assert.equal(f.col,0);
for(let d=0;d<8;d++){c=T.clock();for(let t=0;t<=12000;t+=100)f=T.step(c,t,{dir:d});assert.equal(f.kind,[0,4,5,7].includes(d)?'idle2':'idle');if(f.kind==='idle2'){let n=T.data.clips[d].start;assert.equal(f.col,n%12);assert.equal(f.row,8+Math.floor(n/12));}f=T.step(c,12010,{dir:d,blocked:true});assert.equal(f.kind,'idle');}
c=T.clock();for(let t=0;t<=12000;t+=50)f=T.step(c,t,{dir:0});assert.equal(f.kind,'idle2');for(let t=12050;t<=14000;t+=50)f=T.step(c,t,{dir:0});assert.equal(f.kind,'idle');assert.equal(c.next,24000);
for(let d=0;d<8;d++)for(let i=0;i<4;i++){let x=T.dive(d,true,i*180);assert.deepEqual([x.row,x.col,x.w,x.h],[d,i,40,40]);}
console.log('Idle 2 timing, directions, cancel, cooldown, run and dive validated.');
for(let d=0;d<8;d++){const cfg=T.config('solana');assert.equal(cfg.runCounts[d],([0,4].includes(d)?4:6));let c=T.clock();let f=T.step(c,0,{dir:d,moving:true,phase:.999,gender:'solana'});assert.equal(f.col,5+cfg.runCounts[d]);for(let t=0;t<=12000;t+=100)f=T.step(c,t,{dir:d,gender:'solana'});assert.equal(f.kind,[0,4,5,6,7].includes(d)?'idle2':'idle');}
assert.ok(T.urls('','solana').boat.includes('sentado-hitomi'));assert.ok(T.urls('','piedro').boat.includes('sentado-piedro'));assert.ok(!T.urls('','solana').dive);
console.log('Hitomi direction counts, canonical Idle2, both boats and absence of native female Dive validated.');
