// PokeRanch V3 — simulation independent of DOM, map art and account backend.
// Scores express ranch design preferences, not official game mechanics.
function RanchV3(profiles, options) {
  'use strict';
  options=options||{};
  var now=options.now||Date.now, random=options.random||Math.random, data;
  var fields=['energy','social','curiosity','comfort','affinity'];
  var moods=['calm','happy','curious','tired','lonely','uncomfortable','excited','frustrated'];
  function clamp(v,min,max,def){return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):def;}
  function blank(){return {version:3,residents:Object.create(null),bonds:Object.create(null),dojo:[]};}
  function validId(id){return typeof id==='string'&&id.length>0&&id.length<=160&&!/^(?:__proto__|constructor|prototype)$/.test(id);}
  function profile(m){return Object.prototype.hasOwnProperty.call(profiles,m.nature)?profiles[m.nature]:[50,55,50,50,22];}
  function pilot(m){return !!(m.id&&!m.npc&&!m.v&&!m.n&&m.a==='campo');}
  function fresh(m){var p=profile(m);return {home:m.a,area:m.a,energy:78,social:72,curiosity:45+p[3]*.3,comfort:82,affinity:20,mood:'calm',last:now(),nextTrip:now()+120000+random()*120000,xp:0,wins:0,losses:0,lastTouch:0,lastEmotion:0,lastEvent:'',position:null};}
  function load(raw){
    data=blank();
    if(!raw||raw.version!==3)return;
    Object.keys(raw.residents||{}).forEach(function(id){
      if(!validId(id))return;
      var x=raw.residents[id];if(!x||typeof x!=='object')return;
      var r=fresh({a:typeof x.home==='string'?x.home:'',nature:''});
      fields.forEach(function(k){r[k]=clamp(x[k],0,100,r[k]);});
      r.area=typeof x.area==='string'?x.area:r.home;
      r.mood=moods.indexOf(x.mood)>=0?x.mood:'calm';
      ['last','nextTrip','lastTouch','lastEmotion'].forEach(function(k){r[k]=clamp(x[k],0,now()+600000,r[k]);});
      ['xp','wins','losses'].forEach(function(k){r[k]=Math.floor(clamp(x[k],0,1000000,0));});
      r.lastEvent=typeof x.lastEvent==='string'?x.lastEvent.slice(0,80):'';
      if(x.position&&typeof x.position.area==='string'&&Number.isFinite(x.position.x)&&Number.isFinite(x.position.y))r.position={area:x.position.area,x:x.position.x,y:x.position.y,d:Math.floor(clamp(x.position.d,0,7,0))};
      data.residents[id]=r;
    });
    Object.keys(raw.bonds||{}).forEach(function(k){var b=raw.bonds[k];if(!b||!validId(b.a)||!validId(b.b)||b.a===b.b)return;
      var pair=key(b.a,b.b);data.bonds[pair]={a:b.a,b:b.b,value:clamp(b.value,-100,100,0),last:clamp(b.last,0,now(),0),meetings:Math.floor(clamp(b.meetings,0,1000000,0))};});
    if(Array.isArray(raw.dojo))data.dojo=raw.dojo.filter(function(e){return e&&validId(e.winner)&&validId(e.loser)&&e.winner!==e.loser&&Number.isFinite(e.time);}).slice(-100).map(function(e){return {winner:e.winner,loser:e.loser,time:e.time,rounds:Math.floor(clamp(e.rounds,2,8,4))};});
  }
  function state(m){
    if(!m||m.npc||!validId(m.id))return null;
    var r=data.residents[m.id];
    if(!r)r=data.residents[m.id]=fresh(m);
    if(r.home!==m.a){r.home=r.area=m.a;r.position=null;r.nextTrip=now()+120000;}
    if(!pilot(m)||['campo','centro'].indexOf(r.area)<0)r.area=m.a;
    return r;
  }
  function adjust(r,k,d){r[k]=clamp(r[k]+d,0,100,50);}
  function emotion(r,time){
    if(r.energy<24)return 'tired';
    if(r.comfort<27)return 'uncomfortable';
    if(r.social<25)return 'lonely';
    if(time-r.lastEmotion<45000&&['happy','excited','frustrated'].indexOf(r.mood)>=0)return r.mood;
    if(r.curiosity>72)return 'curious';
    if(r.social>76&&r.comfort>67)return 'happy';
    return 'calm';
  }
  function tick(m,ctx){
    var r=state(m);if(!r)return null;
    var t=now(),dt=Math.max(0,Math.min(ctx.offline?1200:60,(t-r.last)/1000));r.last=t;
    var p=profile(m),activity=ctx.activity||'idle',rest=activity==='sleep'||activity==='rest',active=activity==='walk'||activity==='fight';
    adjust(r,'energy',dt*(rest?.20:activity==='fight'?-.23:active?-.055:.022));
    adjust(r,'social',dt*(ctx.offline?0:activity==='social'?.14:rest?-.008:-(.014+p[1]*.00045)));
    adjust(r,'curiosity',dt*(activity==='walk'?-.08:rest?-.008:.025+p[3]*.0004));
    // Weather discomfort is modest; recovery is automatic. No irreversible penalties.
    var bad=['chuva','tempestade','granizo','neve','areia'].indexOf(ctx.weather)>=0;
    adjust(r,'comfort',dt*(rest?.16:bad?-(.012+p[4]*.002):.065));
    r.mood=emotion(r,t);return r;
  }
  function key(a,b){return JSON.stringify([a,b].sort());}
  function bond(a,b){if(!a||!b||!validId(a.id)||!validId(b.id)||a.id===b.id)return null;return data.bonds[key(a.id,b.id)]||null;}
  function relate(a,b,delta,cooldown){
    if(!state(a)||!state(b)||a.id===b.id)return;
    var k=key(a.id,b.id),e=data.bonds[k]||(data.bonds[k]={a:a.id,b:b.id,value:0,last:0,meetings:0});
    if(e.meetings&&now()-e.last<(cooldown||0))return;
    e.value=clamp(e.value+delta,-100,100,0);e.last=now();e.meetings++;
  }
  function encounter(a,b,ta,tb){
    var A=state(a),B=state(b);if(!A||!B||a.id===b.id)return;
    var positive=['amor','alegria','musica','emocao'],bad=['raiva','suor'],delta=ta==='batalha'&&tb==='batalha'?-1:
      bad.indexOf(ta)>=0||bad.indexOf(tb)>=0?-5:positive.indexOf(ta)>=0&&positive.indexOf(tb)>=0?6:1;
    relate(a,b,delta,45000);
    [[A,ta],[B,tb]].forEach(function(v){var r=v[0],x=v[1];adjust(r,'social',delta>0?12:3);adjust(r,'curiosity',-5);
      if(x==='raiva'||x==='suor'){adjust(r,'comfort',-7);r.mood='frustrated';}
      else if(positive.indexOf(x)>=0){adjust(r,'comfort',4);r.mood=x==='emocao'?'excited':'happy';}
      else if(x==='batalha'){adjust(r,'energy',-5);r.mood='excited';}
      r.lastEmotion=now();r.lastEvent='encounter';});
  }
  function touch(m){
    var r=state(m);if(!r)return null;
    if(r.lastTouch&&now()-r.lastTouch<12000)return 'duvida';
    r.lastTouch=now();adjust(r,'affinity',3);adjust(r,'social',7);adjust(r,'comfort',2);
    r.mood=r.affinity>50?'excited':'happy';r.lastEmotion=now();r.lastEvent='trainer';return r.affinity>50?'amor':'alegria';
  }
  function weight(m,name){var r=state(m);if(!r)return 0;
    return name==='recanto'?(100-r.energy)*.55+(100-r.comfort)*.32:
      name==='amigo'?(100-r.social)*.50:
      name==='jornada'?(100-r.social)*.40:
      name==='explorar'?r.curiosity*.34:0;
  }
  function winProbability(a,b){
    var A=state(a),B=state(b);if(!A||!B)return .5;
    function skill(r,m){return 35+r.energy*.38+Math.min(30,Math.log(1+r.xp)*5)+profile(m)[3]*.14+r.comfort*.08;}
    return clamp(.5+(skill(A,a)-skill(B,b))/140,.20,.80,.5);
  }
  function chooseWinner(a,b){return random()<winProbability(a,b)?a:b;}
  function finishDojo(winner,loser,rounds){
    var A=state(winner),B=state(loser);if(!A||!B||winner.id===loser.id)return;
    A.wins++;B.losses++;A.xp+=12;B.xp+=7;
    [A,B].forEach(function(r){adjust(r,'energy',-12);adjust(r,'social',8);adjust(r,'curiosity',-8);r.lastEmotion=now();r.lastEvent='dojo';});
    A.mood='excited';B.mood='frustrated';relate(winner,loser,-2,0);
    data.dojo.push({winner:winner.id,loser:loser.id,time:now(),rounds:rounds});if(data.dojo.length>100)data.dojo.shift();
  }
  function recentPair(a,b){return data.dojo.slice(-3).some(function(e){return e.winner===a.id&&e.loser===b.id||e.winner===b.id&&e.loser===a.id;});}
  function trip(m,night){var r=state(m);if(!r||!pilot(m))return null;
    if(night)return r.area!==m.a?m.a:null;
    if(now()<r.nextTrip)return null;
    if(r.area!==m.a)return m.a;
    if(r.energy<42||r.comfort<35||r.curiosity<38){r.nextTrip=now()+45000;return null;}
    return 'centro';
  }
  function arrive(m,area){var r=state(m);if(!r||!pilot(m)||['campo','centro'].indexOf(area)<0||area===r.area)return false;
    r.area=area;r.position=null;r.nextTrip=now()+150000+random()*120000;adjust(r,'curiosity',-13);adjust(r,'energy',-4);r.lastEvent='travel';return true;}
  function position(m,area,x,y,d){var r=state(m);if(r&&r.area===area&&Number.isFinite(x)&&Number.isFinite(y))r.position={area:area,x:x,y:y,d:d};}
  load(options.initial);
  return {load:load,state:state,pilot:pilot,tick:tick,bond:bond,encounter:encounter,touch:touch,weight:weight,winProbability:winProbability,chooseWinner:chooseWinner,finishDojo:finishDojo,recentPair:recentPair,trip:trip,arrive:arrive,position:position,snapshot:function(){return JSON.parse(JSON.stringify(data));}};
}
