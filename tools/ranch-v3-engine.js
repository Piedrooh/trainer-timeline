// PokeRanch V3 — simulation independent of DOM, map art and account backend.
// Scores express ranch design preferences, not official game mechanics.
function RanchV3(profiles, options) {
  'use strict';
  options=options||{};
  var now=options.now||Date.now, random=options.random||Math.random, data;
  // Only reciprocal portals are traversable; destination selection never reads bonds.
  var graph=options.world||{campo:['centro'],centro:['campo']}, edges=Object.create(null);
  Object.keys(graph).forEach(function(a){if(!Array.isArray(graph[a]))return;
    edges[a]=graph[a].filter(function(b){return Array.isArray(graph[b])&&graph[b].indexOf(a)>=0;});});
  var restricted=['neve','vulcao','usina','escura'], allowed=options.canTravel||function(){return true;};
  // Population cap per map: visitors go where there is room, and crowded homes send residents out by day.
  var cap=options.cap||8, closed=options.closed||['celeiro'];
  // Count the registered active IDs once, not on every crowded()/trip().
  // Inactive residents remain in saved history and do not affect the balancing threshold.
  var cnt=null,cntAt=0,roster=null,activeCount=0;
  // Keep the saved history; only current eligible residents count toward occupancy.
  function setRoster(mons){roster=Array.isArray(mons)?new Set(mons.filter(function(m){return m&&!m.npc&&validId(m.id);}).map(function(m){return m.id;})):null;
    activeCount=0;for(var id in data.residents)if(active(id))activeCount++;cnt=null;}
  function active(id){return !roster||roster.has(id);}
  function pop(a,me){
    if(!cnt||now()!==cntAt){cnt=Object.create(null);cntAt=now();for(var id in data.residents){if(id===data.follow||!active(id))continue;var x=data.residents[id];cnt[x.area]=(cnt[x.area]||0)+1;if(x.target&&x.target!==x.area)cnt[x.target]=(cnt[x.target]||0)+1;}}
    // Counts who is there plus who is on the way, so a hub full of passers-by takes no new visitors.
    var y=me&&data.residents[me],n=cnt[a]||0;return y&&active(me)&&me!==data.follow&&(y.area===a||y.target===a)?Math.max(0,n-1):n;}
  function limit(){var open=Object.keys(edges).filter(function(a){return closed.indexOf(a)<0;}).length||1;return Math.max(cap,Math.ceil(activeCount/open)+1);}
  function crowded(m){var r=state(m);return !!r&&pop(r.home,m.id)>=limit();}
  function known(a){return Object.prototype.hasOwnProperty.call(edges,a);}
  function route(m,from,to){
    if(!known(from)||!known(to))return null;
    if(from===to)return [];
    var queue=[[from,[]]],seen=new Set([from]);
    for(var i=0;i<queue.length;i++){var q=queue[i],ns=edges[q[0]];
      for(var j=0;j<ns.length;j++){var n=ns[j];
        if(seen.has(n)||!allowed(m,q[0],n))continue;
        if(n!==m.a&&restricted.indexOf(n)>=0)continue;
        var path=q[1].concat(n);if(n===to)return path;
        seen.add(n);queue.push([n,path]);}}
    return null;
  }
  function phase(hour){return hour<5.5||hour>=20.5?'night':hour<10?'morning':hour<14?'midday':hour<18?'afternoon':'evening';}
  // Homebodies pause and head home a little earlier; the shared night window never shifts.
  function phaseOf(m,h){if(phase(h)==='night')return 'night';var p=profile(m);return phase(Math.min(20.49,h+clamp((p[0]-p[3])/70,0,.5,0)));}
  function routine(m,h){
    var r=state(m);if(!r)return 'idle';
    var p=phaseOf(m,h),n=profile(m);
    if(p==='night')return nightAway(m)?'return':'sleep';
    if(r.area!==r.home&&(p==='evening'||r.energy<35||r.comfort<25))return p==='evening'||!crowded(m)?'return':'rest';
    // Once tired, recover beyond the travel threshold instead of oscillating at 38.
    if(r.energy<(r.routine==='rest'?60:38)||r.comfort<30)return 'rest';
    if(p==='midday'&&n[0]>=45)return 'rest';
    if(p==='evening')return 'rest';
    return n[3]>=50||p==='morning'?'walk':'idle';
  }
  var fields=['energy','social','curiosity','comfort','affinity'];
  var moods=['calm','happy','curious','tired','lonely','uncomfortable','excited','frustrated'];
  function clamp(v,min,max,def){return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):def;}
  function blank(){return {version:3,calm:1,residents:Object.create(null),bonds:Object.create(null),dojo:[],follow:''};}
  function validId(id){return typeof id==='string'&&id.length>0&&id.length<=160&&!/^(?:__proto__|constructor|prototype)$/.test(id);}
  function profile(m){return Object.prototype.hasOwnProperty.call(profiles,m.nature)?profiles[m.nature]:[50,55,50,50,22];}
  function pilot(m){return !!(m.id&&!m.npc&&!m.n&&known(m.a));}
  // Anyone who lives in the ranch may walk with the trainer, swimmers too; swimmers just never travel on their own.
  function joins(m){return !!(m&&m.id&&!m.npc&&known(m.a));}
  // Team gathering: the members stay where they were called until the trainer leaves the map, and nobody else comes in meanwhile.
  // Runtime only: a saved snapshot always has them back home.
  var held=Object.create(null),shut='',walked={id:'',t:0};
  function hold(m,area){var r=state(m);if(!r||!joins(m)||!known(area))return false;if(following(m))return true;held[m.id]=1;r.area=area;r.target=null;r.position=null;r.visitUntil=0;r.legReady=0;cnt=null;return true;}
  function unhold(m){if(m)delete held[m.id];}
  function gather(area){shut=known(area)?area:'';}
  function disperse(){shut='';Object.keys(held).forEach(function(id){var r=data.residents[id];delete held[id];if(r&&id!==data.follow&&r.area!==r.home){r.area=r.home;r.target=null;r.position=null;r.nextTrip=now()+130000+random()*200000;}});cnt=null;}
  function snapshot(){var d=JSON.parse(JSON.stringify(data));Object.keys(held).forEach(function(id){var r=d.residents[id];if(r&&id!==d.follow&&r.area!==r.home){r.area=r.home;r.target=null;r.position=null;}});return d;}
  function fresh(m){var p=profile(m);return {home:m.a,area:m.a,energy:78,social:72,curiosity:45+p[3]*.3,comfort:82,affinity:20,mood:'calm',last:now(),nextTrip:now()+60000+random()*180000,target:null,visitUntil:0,legReady:0,routine:'idle',xp:0,wins:0,losses:0,lastTouch:0,lastEmotion:0,plays:0,lastPlay:0,lastEvent:'',position:null};}
  function load(raw){
    data=blank();cnt=null;activeCount=0;held=Object.create(null);shut='';walked={id:'',t:0};
    if(!raw||raw.version!==3)return;
    Object.keys(raw.residents||{}).forEach(function(id){
      if(!validId(id))return;
      var x=raw.residents[id];if(!x||typeof x!=='object')return;
      var r=fresh({a:typeof x.home==='string'?x.home:'',nature:''});
      fields.forEach(function(k){r[k]=clamp(x[k],0,100,r[k]);});
      r.area=typeof x.area==='string'?x.area:r.home;
      r.target=known(x.target)?x.target:null;
      r.visitUntil=clamp(x.visitUntil,0,now()+600000,0);
      r.legReady=clamp(x.legReady,0,now()+600000,0);
      r.routine=['idle','walk','rest','sleep','return'].indexOf(x.routine)>=0?x.routine:'idle';
      r.mood=moods.indexOf(x.mood)>=0?x.mood:'calm';
      ['last','lastTouch','lastEmotion','lastPlay'].forEach(function(k){r[k]=clamp(x[k],0,now()+600000,r[k]);});
      // A legitimate long home cooldown must survive reloads; still bound malformed future values.
      r.nextTrip=clamp(x.nextTrip,0,now()+1500000,r.nextTrip);
      ['xp','wins','losses','plays'].forEach(function(k){r[k]=Math.floor(clamp(x[k],0,1000000,0));});
      r.lastEvent=typeof x.lastEvent==='string'?x.lastEvent.slice(0,80):'';
      if(x.position&&typeof x.position.area==='string'&&Number.isFinite(x.position.x)&&Number.isFinite(x.position.y)){r.position={area:x.position.area,x:x.position.x,y:x.position.y,d:Math.floor(clamp(x.position.d,0,7,0))};if(x.position.area==='centro'){var layout=readPostoLayout(x.position.layout);if(layout)r.position.layout=layout;}}
      data.residents[id]=r;if(active(id))activeCount++;
    });
    Object.keys(raw.bonds||{}).forEach(function(k){var b=raw.bonds[k];if(!b||!validId(b.a)||!validId(b.b)||b.a===b.b)return;
      var pair=key(b.a,b.b),e=data.bonds[pair]={a:b.a,b:b.b,value:raw.calm?clamp(b.value,-100,100,0):Math.max(-15,clamp(b.value,-100,100,0)),last:clamp(b.last,0,now(),0),meetings:Math.floor(clamp(b.meetings,0,1000000,0))};
      // Optional evidence only on pairs that had a meaningful field conflict. Older saves remain valid.
      if(raw.calm&&Number.isFinite(b.fieldAt)&&b.fieldAt>=0){
        e.fieldAt=clamp(b.fieldAt,0,now(),0);
        e.fieldConflicts=Math.floor(clamp(b.fieldConflicts,0,6,0));
      }
      if(raw.calm&&typeof b.naturalRival==='boolean'&&Number.isFinite(b.naturalAt)&&b.naturalAt>=0){
        e.naturalAt=clamp(b.naturalAt,0,e.last,0);
        e.naturalRival=b.naturalRival&&e.value<=-30;
        if(b.naturalRival&&!e.naturalRival)e.naturalAt=e.last;
      }
    });
    if(validId(raw.follow)&&data.residents[raw.follow])data.follow=raw.follow;
    if(Array.isArray(raw.dojo))data.dojo=raw.dojo.filter(function(e){return e&&validId(e.winner)&&validId(e.loser)&&e.winner!==e.loser&&Number.isFinite(e.time);}).slice(-100).map(function(e){return {winner:e.winner,loser:e.loser,time:e.time,rounds:Math.floor(clamp(e.rounds,2,8,4))};});
  }
  function state(m){
    if(!m||m.npc||!validId(m.id))return null;
    var r=data.residents[m.id];
    if(!r){r=data.residents[m.id]=fresh(m);if(active(m.id))activeCount++;cnt=null;}
    if(r.home!==m.a||!pilot(m)&&!following(m)&&!held[m.id]&&r.area!==m.a||!known(r.area)&&r.area!==m.a){
      if(data.follow===m.id)data.follow='';
      delete held[m.id];
      r.home=r.area=m.a;r.position=null;r.nextTrip=now()+120000;r.target=null;r.visitUntil=0;r.legReady=0;cnt=null;
    }
    if(r.target&&!known(r.target)){r.target=null;cnt=null;}
    return r;
  }
  function adjust(r,k,d){r[k]=clamp(r[k]+d,0,100,50);}
  function emotion(r,time){
    if(r.energy<24)return 'tired';
    if(r.comfort<27)return 'uncomfortable';
    if(r.social<25)return 'lonely';
    // A Dojo result stays for five minutes; a friendly moment (touch, play, a good encounter) replaces it earlier.
    if(time-r.lastEmotion<(r.lastEvent==='dojo'&&r.mood!=='happy'?300000:45000)&&['happy','excited','frustrated'].indexOf(r.mood)>=0)return r.mood;
    if(r.curiosity>72)return 'curious';
    if(r.social>76&&r.comfort>67)return 'happy';
    return 'calm';
  }
  function tick(m,ctx){
    var r=state(m);if(!r)return null;
    var t=now(),dt=Math.max(0,Math.min(ctx.offline?1200:60,(t-r.last)/1000));r.last=t;
    if(Number.isFinite(ctx.hour))r.routine=routine(m,ctx.hour);
    var p=profile(m),activity=ctx.activity||'idle',rest=activity==='sleep'||activity==='rest',active=activity==='walk'||activity==='fight';
    adjust(r,'energy',dt*(rest?.20:activity==='fight'?-.23:active?-.055:.022));
    adjust(r,'social',dt*(ctx.offline?0:activity==='social'?.14:rest?-.008:-(.014+p[1]*.00045)));
    // Home walks and offline rest replenish curiosity toward a Nature-specific equilibrium.
    if(ctx.offline||r.area===r.home)r.curiosity=clamp(r.curiosity+(48+p[3]*.35-r.curiosity)*(1-Math.exp(-dt/600)),0,100,50);
    else adjust(r,'curiosity',dt*(activity==='walk'?-.08:rest?-.008:.025+p[3]*.0004));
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
    // Keep a tombstone after reconciliation so a stale copy cannot resurrect the origin.
    if(e.naturalRival&&e.value>-30){e.naturalRival=false;e.naturalAt=e.last;}
    return e;
  }
  function linked(a,b,k){return Array.isArray(a[k])&&a[k].indexOf(b.id)>=0;}
  // These are preferences in the existing ranch profiles, not canon personality claims.
  function fieldConflict(a,b,ta,tb,A,B,ctx){
    if(!ctx||ctx.field!==true||ctx.area==='dojo'||!known(ctx.area)||A.area!==ctx.area||B.area!==ctx.area||
      !active(a.id)||!active(b.id)||following(a)||following(b)||held[a.id]||held[b.id]||
      !Object.prototype.hasOwnProperty.call(profiles,a.nature)||!Object.prototype.hasOwnProperty.call(profiles,b.nature)||
      a.eq&&a.eq===b.eq||a.dr&&b.dr||linked(a,b,'am')||linked(b,a,'am')||linked(a,b,'ri')||linked(b,a,'ri'))return false;
    // A playful prank which actually irritates a more reserved, incompatible partner.
    var p=profile(a),q=profile(b),gap=Math.abs((p[3]-p[0])-(q[3]-q[0]));
    var happy=function(t){return ['alegria','musica','emocao','amor'].indexOf(t)>=0;};
    var reserved=function(m){return ['tr','cu','re'].indexOf(m.pe)>=0;};
    if(gap>=45&&(a.pe==='ar'&&reserved(b)&&happy(ta)&&tb==='raiva'||b.pe==='ar'&&reserved(a)&&happy(tb)&&ta==='raiva'))return true;
    // Exercise and sparring are not hostility. Competitive rivalry remains the Dojo's own system.
    return false;
  }
  function encounter(a,b,ta,tb,ctx){
    var A=state(a),B=state(b);if(!A||!B||a.id===b.id)return;
    var positive=['amor','alegria','musica','emocao'],delta=ta==='batalha'&&tb==='batalha'?-1:
      ta==='raiva'||tb==='raiva'?-2:positive.indexOf(ta)>=0&&positive.indexOf(tb)>=0?6:1;
    var old=bond(a,b),before=old?old.value:0,t=now(),count=old&&old.fieldConflicts||0,baseDelta=delta;
    // The original 45 s relation cooldown still applies. Repeated meaningful friction
    // contributes at most every 120 s; neutral reactions cannot manufacture evidence.
    var qualified=fieldConflict(a,b,ta,tb,A,B,ctx)&&(!old||!Number.isFinite(old.fieldAt)||t-old.fieldAt>=120000);
    var next=qualified?Math.min(6,count+1):count, floor=qualified&&next>=4?-36:-15;
    if(qualified)delta=-6;
    if(delta<0&&old&&old.value+delta<floor)delta=Math.min(0,floor-old.value);
    var changed=relate(a,b,delta,45000);
    if(changed&&qualified){
      changed.fieldConflicts=next;changed.fieldAt=t;
      // Only a threshold crossing due to field friction is a NEW natural rival.
      // Existing Dojo/dynamic rivals (no marker) keep their established reactions.
      if(before>-30&&changed.value<=-30){changed.naturalRival=true;changed.naturalAt=changed.last;}
    }
    else if(changed&&baseDelta===6&&count)changed.fieldConflicts=Math.max(0,count-2);
    // Keep all existing energy/comfort/mood/curiosity effects; a stronger bond update is not a punishment.
    [[A,ta],[B,tb]].forEach(function(v){var r=v[0],x=v[1];adjust(r,'social',baseDelta>0?12:3);adjust(r,'curiosity',-5);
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
  // Companion: one resident walks with the trainer. It leaves the population count, takes no trips
  // and may enter any map the trainer enters; released, it goes home through the normal travel rules.
  function following(m){return !!m&&!!data.follow&&data.follow===m.id;}
  function follow(m){
    if(!m){data.follow='';cnt=null;return true;}
    var r=state(m);if(!r||!joins(m))return false;
    delete held[m.id];data.follow=m.id;r.target=null;r.visitUntil=0;r.legReady=0;r.lastEvent='follow';cnt=null;return true;
  }
  function accompany(m,area){var r=state(m);if(!r||!following(m)||!known(area))return false;r.area=area;r.position=null;cnt=null;return true;}
  // Returns false when there is no walkable way home: the caller sends the resident straight home.
  function release(m){
    var r=state(m);if(!r||!following(m))return true;
    data.follow='';cnt=null;r.lastEvent='release';
    if(r.area===r.home){r.nextTrip=now()+130000+random()*200000;return true;}
    if(!pilot(m)||!route(m,r.area,r.home))return false;
    r.target=r.home;r.legReady=now()+5000;return true;
  }
  // Night catch-up: visitors return offscreen, never changing their assigned habitat or history.
  // A trainer's explicit companion or gathered team is exempt.
  function nightAway(m){var r=state(m);return !!(r&&joins(m)&&!following(m)&&!held[m.id]&&r.area!==r.home);}
  function settleNight(m){if(!nightAway(m))return false;var r=state(m);
    r.area=r.home;r.position=null;r.target=null;r.visitUntil=0;r.legReady=0;
    r.nextTrip=Math.max(r.nextTrip,now()+600000+random()*300000);cnt=null;return true;}
  function sendHome(m){var r=state(m);if(!r)return;if(following(m))data.follow='';r.area=r.home;r.target=null;r.position=null;r.nextTrip=now()+130000+random()*200000;cnt=null;}
  // Playing: a varied routine is worth more than repeating it, so each throw in a row gives a little less.
  function play(m){
    var r=state(m);if(!r)return null;
    if(now()-r.lastPlay>600000)r.plays=0;
    adjust(r,'affinity',[4,3,2,1][Math.min(3,r.plays)]);adjust(r,'social',10);adjust(r,'curiosity',-3);adjust(r,'comfort',2);adjust(r,'energy',-4);
    r.plays++;r.lastPlay=r.lastEmotion=now();r.mood=r.affinity>50?'excited':'happy';r.lastEvent='play';
    return r.energy<24||r.plays>=8?'sono':r.affinity>50?'coracao':'alegria';
  }
  // Walking together: every half minute of actual walking with the companion is worth one point. The seconds in between are not saved.
  function stroll(m,dt){
    if(!following(m)||!(dt>0))return false;
    var r=state(m);if(!r)return false;
    if(walked.id!==m.id)walked={id:m.id,t:0};
    walked.t+=Math.min(dt,1);if(walked.t<30)return false;
    walked.t-=30;adjust(r,'affinity',1);return true;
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
  // A resident moves one adjacent leg at a time; home never changes through travel.
  function trip(m,night,hour,weather){var r=state(m),k=r&&r.area+'>'+r.target,out=trip0(m,night,hour,weather);if(r&&r.area+'>'+r.target!==k)cnt=null;return out;}
  function trip0(m,night,hour,weather){
    var r=state(m);if(!r||!pilot(m)||following(m)||held[m.id])return null;
    var t=now(),period=night?'night':phaseOf(m,Number.isFinite(hour)?hour:12);
    var endDay=period==='evening'||period==='night'||m.a==='dojo'&&period==='afternoon',
      tired=r.energy<35||r.comfort<25,full=!endDay&&crowded(m),
      returning=endDay||tired&&(r.area===r.home||!full),
      badWeather=['tempestade','granizo','areia'].indexOf(weather)>=0;
    if(returning){if(r.area===r.home){r.target=null;return null;}r.target=r.home;}
    if(t<r.legReady)return null;
    // A committed route survives changing density. But tired visitors with crowded
    // homes may rest in an open habitat instead of immediately bouncing home.
    if(!returning&&tired&&full&&r.area!==r.home&&r.target!==r.home&&closed.indexOf(r.area)<0){
      r.target=null;r.nextTrip=Math.max(r.nextTrip,t+90000);return null;
    }
    if(!returning&&badWeather&&r.target&&r.target!==r.home&&(r.area===r.home||closed.indexOf(r.area)<0)){
      if(r.area===r.home){r.target=null;r.nextTrip=Math.max(r.nextTrip,t+45000);}
      else r.legReady=t+45000;
      return null;
    }
    if(r.area!==r.home&&!r.target){
      if(t<Math.max(r.visitUntil,r.nextTrip))return null;
      if(!full||closed.indexOf(r.area)>=0)r.target=r.home;
      else if(pop(r.area,m.id)<limit()){
        // If home is still crowded and this habitat has room, stay for a while.
        r.nextTrip=t+120000;return null;
      }
    }
    if(!r.target){
      // Full homes no longer bypass the timer or health; congestion is not a command to travel.
      if(returning||t<r.nextTrip)return null;
      if(r.energy<58||r.comfort<40||r.curiosity<38||(period==='midday'&&profile(m)[0]>=65)||badWeather){
        r.nextTrip=t+45000;return null;
      }
      var lim=limit(),drive=profile(m)[3],reach=full||drive>=80?3:drive>=65?2:1;
      var candidates=Object.keys(edges).map(function(a){return {a:a,path:route(m,r.area,a),n:pop(a,m.id)};}).filter(function(v){
        return v.a!==m.a&&v.a!==r.area&&closed.indexOf(v.a)<0&&v.n<lim&&v.path&&v.path.length>0&&v.path.length<=reach&&
          v.path.slice(0,-1).every(function(p){return pop(p,m.id)<lim;});});
      if(!candidates.length){r.nextTrip=t+120000;return null;}
      // Keep nearby places as the default; explorers sometimes choose an eligible farther place.
      var far=candidates.filter(function(v){return v.path.length>1;});
      if(!full&&drive>=65&&far.length&&random()<Math.min(.28,(drive-50)/140))candidates=far;
      candidates.sort(function(a,b){return a.path.length-b.path.length||a.n-b.n;});
      r.target=candidates[Math.min(candidates.length-1,Math.floor(random()*2))].a;
    }
    if(r.target===r.area){r.target=null;return null;}
    var path=route(m,r.area,r.target);
    if(!path||!path.length){r.target=null;r.nextTrip=t+45000;return null;}
    if(shut&&path[0]===shut){r.legReady=t+12000;return null;}   // a team is gathered there: wait next door
    return path[0];
  }
  function arrive(m,area,entry,layoutMode,legacyHint){
    var r=state(m);if(!r||!pilot(m)||!known(r.area)||edges[r.area].indexOf(area)<0||
      (area!==m.a&&restricted.indexOf(area)>=0)||!allowed(m,r.area,area))return false;
    r.area=area;r.position=null;r.legReady=now()+15000+random()*15000;cnt=null;
    if(entry&&Number.isFinite(entry[0])&&Number.isFinite(entry[1]))position(m,area,entry[0],entry[1],0,layoutMode,legacyHint);
    // Keep voyages occasional: first trip may be soon, but after returning home wait
    // roughly 10–20 minutes, depending modestly on Nature. A fuller home gets a longer visit.
    if(area===r.home){r.target=null;r.visitUntil=0;r.nextTrip=now()+600000+random()*300000+(90-profile(m)[3])*5000;}
    else if(area===r.target||!r.target){r.target=null;cnt=null;r.visitUntil=r.nextTrip=now()+(crowded(m)?420000:210000)+random()*180000;}
    adjust(r,'curiosity',-9);adjust(r,'energy',-4);r.lastEvent='travel';cnt=null;return true;
  }
  /* treino de ação do Dojo (Bruno, 31/12): a amizade com o treinador sobe igual para os dois, ganhando ou perdendo, na mesma escada de brincar (4, 3, 2, 1).
     Amigos se aproximam; os outros viram rivais em cerca de oito treinos. Devolve o antes e o depois, para a tela do fim. */
  function training(winner,loser,rounds,friends){
    var A=state(winner),B=state(loser);if(!A||!B||winner.id===loser.id)return null;
    var laco=function(){var e=bond(winner,loser);return e&&Number.isFinite(e.value)?e.value:0;},t=now(),v=laco(),out={affinity:{},bond:[v,v]},n=0;
    [A,B].forEach(function(r){if(t-r.lastPlay>600000)r.plays=0;n=Math.max(n,r.plays);});
    [[winner,A],[loser,B]].forEach(function(q){var r=q[1],de=r.affinity;adjust(r,'affinity',[4,3,2,1][Math.min(3,n)]);adjust(r,'energy',-8);adjust(r,'social',8);adjust(r,'curiosity',-6);
      r.plays++;r.lastPlay=r.lastEmotion=t;r.lastEvent='dojo';out.affinity[q[0].id]=[de,r.affinity];});
    A.wins++;B.losses++;A.xp+=12;B.xp+=7;A.mood='excited';B.mood='frustrated';
    relate(winner,loser,friends?4:v>0?-8:-4,0);out.bond[1]=laco();
    data.dojo.push({winner:winner.id,loser:loser.id,time:t,rounds:rounds});if(data.dojo.length>100)data.dojo.shift();
    return out;
  }
  function defer(m,ms){var r=state(m);if(r)r.legReady=now()+ms;}
  /* Optional coordinate metadata for the Posto layout only. Existing V3 schema and all other habitats unchanged. */
  function postoCoord(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=4096&&Math.abs(p.y)<=4096?{x:p.x,y:p.y,d:Math.floor(clamp(p.d,0,7,0))}:null;}
  function readPostoLayout(v){if(!v||v.id!=='posto-field-geometry-v1'||(v.active!=='field'&&v.active!=='legacy'))return null;var legacy=postoCoord(v.legacy),field=postoCoord(v.field);if(!legacy&&!field)return null;return {id:v.id,active:v.active,legacy:legacy,field:field,legacyOrigin:postoCoord(v.legacyOrigin)||legacy};}
  function position(m,area,x,y,d,layoutMode,legacyHint){var r=state(m);if(!r||r.area!==area||!Number.isFinite(x)||!Number.isFinite(y))return;var p={area:area,x:x,y:y,d:Math.floor(clamp(d,0,7,0))};if(area==='centro'){var old=r.position&&r.position.area===area?r.position:null,l=readPostoLayout(old&&old.layout);if(layoutMode==='field'||l){if(!l)l={id:'posto-field-geometry-v1',active:'field',legacy:postoCoord(old),field:null,legacyOrigin:postoCoord(old)};if(layoutMode==='field'){var safe=postoCoord(legacyHint)||l.legacy;if(!safe)return;l.active='field';l.field=postoCoord(p);l.legacy=safe;
          // Old clients understand only top-level x/y. Keep those always in the legacy coordinate space.
          p.x=safe.x;p.y=safe.y;p.d=safe.d;
        }else{l.active='legacy';l.legacy=postoCoord(p);if(!l.legacyOrigin)l.legacyOrigin=l.legacy;}p.layout=l;}}r.position=p;}
  load(options.initial);
  return {load:load,setRoster:setRoster,state:state,pilot:pilot,joins:joins,pop:pop,crowded:crowded,tick:tick,bond:bond,encounter:encounter,touch:touch,weight:weight,winProbability:winProbability,chooseWinner:chooseWinner,finishDojo:finishDojo,training:training,recentPair:recentPair,trip:trip,arrive:arrive,route:route,routine:routine,nightAway:nightAway,settleNight:settleNight,defer:defer,position:position,following:following,follow:follow,accompany:accompany,release:release,sendHome:sendHome,play:play,stroll:stroll,hold:hold,unhold:unhold,gather:gather,disperse:disperse,snapshot:snapshot};
}
