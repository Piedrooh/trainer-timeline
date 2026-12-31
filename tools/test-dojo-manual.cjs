const assert=require('node:assert/strict'),D=require('../dojo/data.json'),E=require('../dojo/engine.js'),entries=require('../especies.json'),V4=require('./dojo-v4-rules.json');
for(const [k,m]of Object.entries(V4.moves))assert.deepEqual(D.moves[k],m,'do not alter reviewed move '+k);
assert.equal(entries.length,1083);assert.equal(Object.keys(D.unavailable).length,0);for(const e of entries){const k=String(e[0])+(e[6]?'/'+e[6]:'');assert(D.species[k],'missing '+k);}
for(const k of Object.values(D.fixed))assert(D.species[k],k);
let instances=0;
for(const [k,s]of Object.entries(D.species)){
 assert(s.base.length===6&&s.base.every(n=>n>0));assert(s.bst===s.base.reduce((a,b)=>a+b,0));assert(s.defaultMoves.length>=1&&s.defaultMoves.length<=4);assert(s.learnset.every(z=>D.moves[z.id]&&E.profile(z.id).windup>0));assert(s.defaultMoves.every(z=>s.learnset.some(m=>m.id===z)));
 const b=new E.Battle(D,{player:k,enemy:k,ai:false,seed:8});for(let i=0;i<5;i++)b.step(E.DT,{});assert(b.p.every(f=>Number.isFinite(f.hp)&&f.hp>0&&E.inside(f.pos)));instances++;
}
const run=(b,t)=>{for(let i=0;i<Math.ceil(t/E.DT)&&!b.result;i++)b.step(E.DT,{});};
const make=(p,o,m,oMoves)=>{let b=new E.Battle(D,{player:p,enemy:o,playerMoves:m,enemyMoves:oMoves,ai:false,seed:44});b.p[0].pos={x:162,y:106};b.p[1].pos={x:180,y:106};return b;};
{
 let b=make('132','312',['transform'],['quick-attack','thunderbolt']);const [p,o]=b.p,h=p.hp;
 assert(b.cast(p,'transform'));run(b,1.1);assert(p.transformed);assert.equal(p.hp,h);assert.equal(p.renderKey,o.key);assert.equal(p.stats.attack,o.stats.attack);assert.deepEqual(p.types,o.types);assert.deepEqual(p.moves.map(z=>[z.key,z.pp]),[['quick-attack',5],['thunderbolt',5]]);
}
{
 let b=make('235','312',['sketch'],['quick-attack']);const [p,o]=b.p;assert(b.cast(o,'quick-attack'));run(b,1.0);assert(b.cast(p,'sketch'));run(b,1.1);assert.equal(p.moves[0].key,'quick-attack');assert.equal(p.moves[0].pp,30);
}
{
 let b=make('202','312',['counter','mirror-coat'],['quick-attack']);const [p,o]=b.p;assert(b.cast(o,'quick-attack'));run(b,1.2);const before=o.hp,amount=p.lastDamage.amount;assert(b.cast(p,'counter'));run(b,1.1);assert.equal(before-o.hp,Math.min(before,amount*2));assert.equal(p.lastDamage,null);
}
{
 let b=make('202','312',['counter','mirror-coat'],['thunderbolt']);const [p,o]=b.p;assert(b.cast(o,'thunderbolt'));run(b,1.6);const before=o.hp,amount=p.lastDamage.amount;assert(b.cast(p,'mirror-coat'));run(b,1.1);assert.equal(before-o.hp,Math.min(before,amount*2));
}
{
 let b=make('789','312',['splash'],['quick-attack']);const p=b.p[0];p.moves[0].pp=0;b.step(E.DT,{});assert.equal(p.moves[0].key,'struggle');const h=p.hp;assert(b.cast(p,'struggle'));run(b,1);assert.equal(h-p.hp,Math.floor(p.maxHp/4));assert.equal(p.moves[0].pp,1);
}
{
 const b=make('790','312',['cosmic-power','teleport'],['quick-attack']),p=b.p[0];assert(b.cast(p,'cosmic-power'));run(b,1.2);assert.equal(p.stages.defense,1);assert.equal(p.stages['special-defense'],1);assert(b.cast(p,'teleport'));run(b,1.2);assert(b.events.some(e=>e.move==='teleport'&&e.result==='none'));
}
assert.equal(D.moves['hidden-power'].type,'dark');assert(D.species['201'].learnset.some(x=>x.id==='hidden-power'));
for(const k of ['129','349','11','13','14','201','132','202','235','360','771','789','790','1025'])assert(D.species[k]);
console.log('PASS',instances,'species/forms instantiated (all 1083 project entries + 7 fixed-specific forms), original V4 move data identical; Transform, Sketch, Counter, Mirror Coat, Struggle, Cosmic Power and Teleport mechanics tested');
