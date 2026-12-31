const assert=require('node:assert/strict'),E=require('./engine.js'),D=require('./data.json');
const mk=(options={})=>new E.Battle(D,{seed:94,...options}),intent=(b,key)=>{b.intent=b.commit(b.p[1],b.p[0],{kind:'move',key});return b.intent;};
assert.equal(Object.keys(D.typechart).length,18);assert.equal(Object.keys(D.species).length,5);
for(const s of Object.values(D.species)){assert(s.learnset.every(x=>s.allLearnset.includes(x.id)&&D.moves[x.id]));assert(s.defaultMoves.every(k=>s.learnset.some(x=>x.id===k)));}
assert.deepEqual(D.species.magikarp.allLearnset,['tackle','splash','flail']);
assert.equal(D.species.feebas.bst,200);
{
 const b=mk(),[m,g]=b.p;
 assert.deepEqual(Object.values(m.stats),[135,60,70,95,105,115]);assert.deepEqual(Object.values(g.stats),[183,150,115,100,105,122]);
 assert.equal(E.effectiveness('electric',g.types,D),0);assert.equal(E.effectiveness('electric',['water','flying'],D),4);
 assert.equal(E.effectiveness('normal',['ghost'],D),0);assert.equal(E.effectiveness('dragon',['fairy'],D),0);
 assert.deepEqual([85,100].map(r=>E.damage(D.moves.earthquake,g,m,D,r)),[242,288]);
 assert.equal(E.damage(D.moves['dragon-claw'],g,m,D,94),108);m.stages['special-attack']=2;assert.equal(E.damage(D.moves['alluring-voice'],m,g,D,94),122);
 assert.equal(E.damage(D.moves.thunderbolt,m,g,D,100),0);assert.throws(()=>mk({playerMoves:['earthquake']}));
}
{
 const b=mk(),a=intent(b,'dragon-claw'),timing=E.timingProfile(a),p=b.p[0],to={x:1,y:2};
 assert.equal(E.judgeTiming(timing.windup-10,timing),'perfect');assert.equal(E.judgeTiming(timing.windup-timing.window-1,timing),'early');assert.equal(E.judgeTiming(timing.windup+1,timing),'late');
 const out=b.resolve({kind:'step',to,timingMs:timing.windup-10});assert.equal(out.player.timing,'perfect');assert.deepEqual(p.position,to);assert.equal(p.hp,135);assert.equal(p.defenses,2);assert(!b.defenseAvailable(p));assert(out.events.some(x=>x.result==='evade'));
 for(const [label,time] of [['early',1],['late',timing.windup+1]]){const x=mk();intent(x,'dragon-claw');const o=x.resolve({kind:'step',to,timingMs:time});assert.equal(o.player.timing,label);assert.deepEqual(x.p[0].position,{x:2,y:2});assert(x.p[0].hp<135);assert.equal(x.p[0].defenses,2);assert(!x.defenseAvailable(x.p[0]));}
}
{
 // Perfect timing is NOT invulnerability; wide/whole/target-following attacks still hit.
 const b=mk(),a=intent(b,'earthquake'),out=b.resolve({kind:'step',to:{x:1,y:2},timingMs:E.timingProfile(a).windup-9});assert.equal(out.player.timing,'perfect');assert.equal(b.p[0].hp,0);assert.equal(b.result.winner,1);
 const c=mk({enemyMoves:['flamethrower']});let a2=intent(c,'flamethrower');const out2=c.resolve({kind:'step',to:{x:1,y:2},timingMs:E.timingProfile(a2).windup-8});assert.equal(out2.player.timing,'perfect');assert(c.p[0].hp<135);
}
{
 const x=mk(),y=mk();intent(x,'dragon-claw');intent(y,'dragon-claw');const a=x.resolve({kind:'wait'}),b=y.resolve({kind:'guard'});const da=a.events.find(e=>e.result==='hit').damage,db=b.events.find(e=>e.result==='hit').damage;assert.equal(db,Math.floor(da*.5));
 // Protect blocks but spends PP/cooldown, and Earthquake forces a recovery beat.
 const z=mk();intent(z,'earthquake');const p=z.resolve({kind:'move',key:'protect'});assert.equal(z.p[0].hp,135);assert.equal(z.slot(z.p[0],'protect').pp,9);assert.equal(z.slot(z.p[0],'protect').ready,4);assert.equal(z.intent.kind,'recovery');assert(p.events.some(e=>e.result==='protect'));assert(!z.defenseAvailable(z.p[0]));
}
{
 // Enemy dodge uses a committed timing error sample, same field/priority/charge rules.
 for(const [ms,expect] of [[10,'perfect'],[359,'early']]){
 const b=mk({playerMoves:['quick-attack']});b.intent={...b.commit(b.p[1],b.p[0],{kind:'step',to:{x:5,y:1}}),earlyMs:ms};let out=b.resolve({kind:'move',key:'quick-attack'});assert.equal(out.enemy.timing,expect);assert.equal(b.p[1].defenses,2);if(expect==='perfect'){assert.equal(b.p[1].hp,183);assert(out.events.some(e=>e.result==='evade'));}else assert(b.p[1].hp<183);
 }
}
{
 const b=mk({enemyMoves:['swords-dance'],playerMoves:['alluring-voice']});intent(b,'swords-dance');b.resolve({kind:'move',key:'alluring-voice'});assert(b.p[1].confusion>0);
 const m=mk({player:'magikarp',enemy:'feebas'}), p=m.p[0],o=m.p[1];assert.equal(E.variablePower(D.moves.flail,p,o),20);p.hp=1;assert.equal(E.variablePower(D.moves.flail,p,o),200);assert.equal(E.damage(D.moves.splash,p,o,D),0);assert.equal(p.moves.length,3);
}
function auto(b,i){let legal=b.legal(b.p[0],b.p[1]);let a=legal[i%legal.length];if(a.kind==='step')a={...a,timingMs:E.timingProfile(b.intent).windup-10};return a;}
{
 let a=mk(),b=mk();for(let i=0;i<35&&!a.result;i++){const choice=auto(a,i*7);const announced=JSON.stringify(a.intent),out=a.resolve(choice);assert.equal(announced,JSON.stringify(out.enemy));b.resolve(choice);}assert.deepEqual(a.snapshot(),b.snapshot(),'same seed/actions must replay exactly');
}
let wins=0,losses=0,draws=0,total=0;for(const p of Object.keys(D.species))for(const q of Object.keys(D.species))for(let seed=1;seed<=3;seed++){const b=mk({player:p,enemy:q,seed});for(let i=0;i<30&&!b.result;i++){let a=auto(b,seed+i*3);b.resolve(a);for(const x of b.p){assert(Number.isFinite(x.hp)&&x.hp>=0&&x.hp<=x.maxHp);assert(x.defenses>=0&&x.defenses<=3);assert(x.moves.every(m=>m.pp>=0));}}
assert(b.result);assert(b.turn<=E.MAX_TURNS);total++;if(b.result.winner===0)wins++;else if(b.result.winner===1)losses++;else draws++;}
console.log('PASS: verified GenIX fixtures; stats/STAB/immunities; timed dodge success/early/late; full/tracking AoE; defenses/charges/cooldown; symmetric enemy dodge; PP, recovery, status, Magikarp, deterministic replay, '+total+' varied matches. Player / enemy / draw',wins,losses,draws);
