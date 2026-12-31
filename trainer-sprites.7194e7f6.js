/* PokéRanch trainer art: one land atlas, one Dive atlas. Pure animation selection is testable without the DOM. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.TrainerSprites=factory();})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var D={
  "paths": {
    "land": "img/reserva/treinador/piedro-land-c3592fd5.png",
    "dive": "img/reserva/treinador/piedro-dive-f962f58b.png",
    "portrait": "img/reserva/treinador/piedro-portrait-312290c6.png",
    "gestures": "img/reserva/treinador/piedro-gestures-c62608dc.png",
    "boat": "img/reserva/barco/sentado-piedro-8c7ac47f.png"
  },
  "clips": {
    "0": {
      "start": 0,
      "durations": [
        330,
        110,
        125,
        135,
        440,
        125,
        105,
        105,
        290
      ]
    },
    "7": {
      "start": 9,
      "durations": [
        330,
        105,
        125,
        105,
        115,
        480,
        110,
        95,
        100,
        100,
        290
      ]
    },
    "5": {
      "start": 20,
      "durations": [
        330,
        105,
        125,
        110,
        140,
        370,
        135,
        120,
        290
      ]
    },
    "4": {
      "start": 29,
      "durations": [
        330,
        105,
        120,
        110,
        115,
        110,
        430,
        105,
        110,
        105,
        100,
        290
      ]
    }
  },
  "idleDurations": [
    900,
    650,
    100,
    300,
    850,
    600
  ],
  "runFrameMs": 95,
  "diveFrameMs": 180,
  "idle2FirstMs": 12000,
  "idle2RepeatMs": 24000,
  "directionOrder": [
    "S",
    "SE",
    "E",
    "NE",
    "N",
    "NW",
    "W",
    "SW"
  ],
  "runCounts": [
    6,
    6,
    6,
    6,
    6,
    6,
    6,
    6
  ]
}, F={
  "paths": {
    "land": "img/reserva/treinador/hitomi-land-9ea56c9d.png",
    "portrait": "img/reserva/treinador/hitomi-portrait-e08da970.png",
    "gestures": "img/reserva/treinador/hitomi-gestures-27c1b667.png",
    "boat": "img/reserva/barco/sentado-hitomi-3a62e448.png"
  },
  "clips": {
    "0": {
      "start": 0,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "7": {
      "start": 11,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "6": {
      "start": 31,
      "durations": [
        400,
        120,
        120,
        120,
        400
      ]
    },
    "5": {
      "start": 23,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "4": {
      "start": 59,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    }
  },
  "runCounts": [
    4,
    6,
    6,
    6,
    4,
    6,
    6,
    6
  ],
  "idleStatic": true,
  "runFrameMs": 110,
  "idleDurations": [
    1000
  ],
  "idle2FirstMs": 12000,
  "idle2RepeatMs": 24000
}, H={
  "paths": {
    "land": "img/reserva/treinador/hajime-land-10cb4fe7.png",
    "portrait": "img/reserva/treinador/hajime-portrait-9a00ed36.png",
    "gestures": "img/reserva/treinador/hajime-gestures-79d1ff23.png",
    "boat": "img/reserva/barco/sentado-hajime-3c10a381.png"
  },
  "clips": {
    "0": {
      "start": 0,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "1": {
      "start": 79,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "2": {
      "start": 92,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "3": {
      "start": 101,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "4": {
      "start": 64,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "5": {
      "start": 25,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "6": {
      "start": 34,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    },
    "7": {
      "start": 12,
      "durations": [
        400,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        120,
        400
      ]
    }
  },
  "runCounts": [
    4,
    6,
    6,
    6,
    4,
    6,
    6,
    6
  ],
  "idleStatic": true,
  "runFrameMs": 110,
  "idleDurations": [
    1000
  ],
  "idle2FirstMs": 12000,
  "idle2RepeatMs": 24000
}, loaded={};
  function config(gender){return gender==='hajime'?H:gender==='solana'?F:D;}
  function urls(base,gender){var o={},p=config(gender).paths;Object.keys(p).forEach(function(k){o[k]=base+p[k];});return o;}
  function preload(base,gender){var p=urls(base,gender);if(typeof Image==='undefined')return p;['land','dive','portrait','boat'].forEach(function(k){if(p[k]&&!loaded[p[k]]){var im=new Image();loaded[p[k]]=im;im.src=p[k];}});return p;}
  function ready(base,key,gender){var p=preload(base,gender)[key],i=loaded[p];return !!(i&&i.complete&&i.naturalWidth);}
  function clock(){return {last:null,dir:-1,elapsed:0,wait:0,sequence:null,next:D.idle2FirstMs};}
  function total(a){return a.reduce(function(s,x){return s+x;},0);}
  function index(a,t){var i=0;while(i<a.length-1&&t>=a[i])t-=a[i++];return i;}
  function idleAt(t,gender){var c=config(gender);return c.idleStatic?0:index(c.idleDurations,Math.max(0,t)%total(c.idleDurations));}
  function land(col,row,kind){return {col:col,row:row,kind:kind,w:32,h:40,ax:16,ay:36};}
  function step(c,now,opt){
    var cfg=config(opt.gender),d=opt.dir|0;d=(d+8)%8;var dt=c.last===null?0:Math.max(0,Math.min(100,now-c.last));c.last=now;
    if(c.dir!==d||opt.blocked||opt.moving||opt.input){c.dir=d;c.elapsed=c.wait=0;c.sequence=null;c.next=D.idle2FirstMs;dt=0;}
    if(opt.moving)return land(6+Math.floor(((opt.phase||0)%1+1)%1*cfg.runCounts[d]),d,'run');
    if(opt.blocked)return land(0,d,'idle');
    c.elapsed+=dt;
    if(c.sequence){
      c.sequence.t+=dt;var clip=c.sequence.clip;
      if(c.sequence.t>=total(clip.durations)){c.sequence=null;c.wait=0;c.next=D.idle2RepeatMs;c.elapsed=0;}
      else {var n=clip.start+index(clip.durations,c.sequence.t);return land(n%12,8+Math.floor(n/12),'idle2');}
    }else{
      c.wait+=dt;
      if(!opt.noIdle2&&cfg.clips[d]&&c.wait>=c.next){c.sequence={clip:cfg.clips[d],t:0};var n=cfg.clips[d].start;return land(n%12,8+Math.floor(n/12),'idle2');}
    }
    return land(idleAt(c.elapsed,opt.gender),d,'idle');
  }
  function dive(d,moving,t){return {col:moving?Math.floor(Math.max(0,t)/D.diveFrameMs)%4:1,row:(d+8)%8,kind:'dive',w:40,h:40,ax:20,ay:36};}
  return {data:D,config:config,urls:urls,preload:preload,ready:ready,clock:clock,step:step,dive:dive,idleAt:idleAt};
});
