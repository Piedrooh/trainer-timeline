const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../rancho.html'),'utf8');
const code=source.slice(source.indexOf('/* GARDEN_V1_START'),source.indexOf('/* GARDEN_V1_END'));
const events=[],doc={hidden:false,addEventListener(){}},ctx=vm.createContext({Math,document:doc,ATUAL:'jardim',DESC:false,calmo:false,V3ready:true,CEU:{dormir:false},ws:[],EU:null,JOGO:null,TECLA:{},diarioUI:null,painelAberto:()=>false,podePlanejar:()=>true,pode:()=>true,perto:()=>false,coberto:()=>false,parados:()=>[],busca:(w,x,y)=>[[x,y]],livreP:w=>!w.jardinando&&!w.viagem&&!w.segue,folha(){},semBalao(){},balao(w,t){w.bubble=t},balaoEu(){},reto:()=>true,dirDe:()=>0,distEu:w=>Math.hypot(ctx.EU.x-w.x,ctx.EU.y-w.y),espacoEu:()=>24,desenhaEu(){},diarioEvento:(t,m,a)=>events.push([t,m[0].id,a])});
vm.runInContext(source.slice(source.indexOf('var PERFIS = {'),source.indexOf('  var worldGraph='))+code,ctx);ctx.gardenRender=()=>{};
assert.equal(Object.keys(ctx.PERFIS).length,25);
for(const nature of Object.keys(ctx.PERFIS)){
 const w={m:{id:nature,nature},st:'para',x:192,y:292};assert(ctx.gardenEligible(w));assert(ctx.gardenWeight(w)>0);
}
const m={id:'new-player-grass',nature:'Timid'},w={m,st:'para',x:192,y:292};ctx.ws=[w];
assert(ctx.gardenChoose());assert(w.jardinando);assert(!ctx.gardenEligible(w));
for(let i=0;i<250;i++){ctx.passoGarden(w,.1);if(ctx.garden.phase==='care')break;}
assert.equal(ctx.garden.phase,'care');assert.equal(w.bubble,'jardim');assert.equal(events.length,0);
ctx.EU={x:w.x+24,y:w.y,rota:[],anda:0};ctx.gardenJoin();assert(ctx.garden.help>0);
ctx.gardenTick(.5);ctx.gardenCancelHelp();ctx.gardenTick(.5);assert.equal(events.length,0);
ctx.gardenJoin();for(let i=0;i<17;i++)ctx.gardenTick(.25);
assert.equal(ctx.garden.done,true);assert.equal(events.length,1);assert.deepEqual(events[0],['garden',m.id,'jardim']);ctx.gardenTick(2);assert.equal(events.length,1);
ctx.ATUAL='campo';ctx.gardenTick(.25);assert.equal(ctx.garden,null);assert(!w.jardinando);
ctx.ATUAL='jardim';ctx.busca=()=>[];w.x=600;w.y=300;assert(!ctx.gardenChoose());assert(!w.jardinando);
ctx.busca=(w,x,y)=>[[x,y]];assert(ctx.gardenChoose());ctx.reto=()=>false;
for(let i=0;i<25&&ctx.garden;i++)ctx.passoGarden(w,.1);assert.equal(ctx.garden,null);assert.equal(w.x,600);assert.equal(w.y,300);
ctx.reto=()=>true;ctx.CEU.dormir=true;assert(!ctx.gardenReady());ctx.CEU.dormir=false;doc.hidden=true;assert(!ctx.gardenReady());doc.hidden=false;
const d=JSON.parse(html.match(/id="reserva-dados"[^>]*>(.*?)<\/script>/s)[1]),c=d.cenas.jardim,mk=c.m,b=Buffer.from(mk.b,'base64');
function blocked(x,y){let i=Math.floor(y/mk.g)*mk.mw+Math.floor(x/mk.g);return (b[i>>3]>>(7-(i&7)))&1;}
for(const [x,y] of ctx.GARDEN_POINTS){assert.equal(c.andar[Math.floor(y/d.t)][Math.floor(x/d.t)],'.');for(let r of [6,10,16,24])for(let [dx,dy] of [[0,0],[-r,0],[r,0],[0,-r*.6],[-r*.7,-r*.5],[r*.7,-r*.5]])assert(!blocked(x+dx,y+dy));}
// Persist and deduplicate through the actual diary store.
const a=source.indexOf('/* DIARY_CORE_START'),z=source.indexOf('/* DIARY_CORE_END');const data=new Map(),diary=vm.createContext({Date,Math,JSON,Set,Map,setTimeout,clearTimeout});
vm.runInContext(source.slice(a,z),diary);
const record=diary.RanchDiaryStore({storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
record.scope('one');assert(record.record('garden',[{id:'new-grass',r:'Novo Pokémon'}],'jardim'));assert(!record.record('garden',[{id:'new-grass',r:'Novo Pokémon'}],'jardim'));record.flush();
record.scope('two');assert.equal(record.entries().length,0);record.scope('one');assert.equal(record.entries().length,1);
console.log('OK: 25 Natures, new residents, actual map masks, safe routing, spontaneous activity, optional help, cancellation, completion, isolation and diary deduplication.');
