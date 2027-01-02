/* Progresso na conta: junção de dois aparelhos e o que conta como mudança. Só dados sintéticos. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8'),corta=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b)),c=vm.createContext({setTimeout,clearTimeout});
vm.runInContext(corta('/* DIARY_CORE_START','/* DIARY_CORE_END */')+corta('/* V3_SAVE_GUARD_START */','/* V3_SAVE_GUARD_END */')+corta('/* BACKUP_CORE_START','/* BACKUP_CORE_END */')+corta('/* NUVEM_CORE_START','/* NUVEM_CORE_END */'),c);
const N=c.RanchNuvemCore(c.RanchDiaryStore),J=x=>JSON.parse(JSON.stringify(x)),t0=1798733525530;
const res=o=>({home:'campo',area:'campo',affinity:20,xp:0,wins:0,losses:0,plays:0,last:t0,mood:'calm',energy:50,...o});
const ev=(tipo,i,t,fav)=>fav?[tipo,i,'campo',t,1]:[tipo,i,'campo',t],ids=[['a','Ana · Dratini','Dratini','johto',0],['b','Bia · Eevee','Eevee','kanto',0]];
const celular={'pokeranch-v3':{version:3,calm:1,residents:{a:res({affinity:60,plays:9,last:t0+5,mood:'happy'}),b:res({xp:7})},bonds:{'a|b':{a:'a',b:'b',value:30,last:t0+9,meetings:4}},dojo:[{winner:'a',loser:'b',time:t0,rounds:3}],follow:'a'},
 'pokeranch-diario-v2':{version:2,ids,events:[ev('play',[0],t0,1),ev('train',[1],t0)],roster:{a:'Dratini'},vistas:[]},
 'pokeranch-expedicoes-v1':{version:1,expedicoes:{gruta:{visitou:100,descobertas:{x:{em:150,com:null}}}}},'pokeranch-visitas-v1':{version:1,v:{a:9,b:2},dia:'2026-12-30',notas:[{k:'velha'}]},'pokeranch-torneio-v1':{camp:{id:'a'}},'pokeranch-eventos-v1':{ult:5,sorte:'x'}};
const pc={'pokeranch-v3':{version:3,calm:1,residents:{a:res({affinity:40,wins:2,last:t0+50,mood:'curious'}),c:res({plays:1})},bonds:{'a|b':{a:'a',b:'b',value:-10,last:t0+2,meetings:6}},dojo:[{winner:'a',loser:'b',time:t0,rounds:3},{winner:'b',loser:'a',time:t0+1,rounds:2}],follow:''},
 'pokeranch-diario-v2':{version:2,ids,events:[ev('play',[0],t0+60),ev('race',[0],t0)],roster:{b:'Eevee'},vistas:[]},
 'pokeranch-expedicoes-v1':{version:1,expedicoes:{gruta:{visitou:200,descobertas:{x:{em:210,com:null},y:{em:220,com:null}}},vale:{visitou:5,descobertas:{}}}},'pokeranch-visitas-v1':{version:1,v:{a:3,c:1},dia:'2026-12-31',notas:[]},'pokeranch-encontros':{time:{fora:[]}}};
const guarda=JSON.stringify([celular,pc]);
for(const [p,q] of [[celular,pc],[pc,celular]]){const j=J(N.junta(p,q)),s=j['pokeranch-v3'];
 assert.deepEqual(Object.keys(s.residents).sort(),['a','b','c']);assert.equal(s.residents.a.affinity,60);assert.equal(s.residents.a.plays,9);assert.equal(s.residents.a.wins,2);assert.equal(s.residents.a.mood,'curious','o momento vem de quem mexeu por último');assert.equal(s.residents.b.xp,7);
 assert.equal(s.bonds['a|b'].value,30);assert.equal(s.bonds['a|b'].meetings,6);assert.equal(s.dojo.length,2);assert.equal(s.follow,'a');
 const d=j['pokeranch-diario-v2'];assert.equal(d.events.length,3,'a mesma brincadeira do dia não se repete');assert.equal(d.events.filter(e=>e[4]).length,1,'a favorita continua');assert.deepEqual(d.roster,{a:'Dratini',b:'Eevee'});
 const x=j['pokeranch-expedicoes-v1'].expedicoes;assert.equal(x.gruta.visitou,100);assert.equal(x.gruta.descobertas.x.em,150);assert.equal(x.gruta.descobertas.y.em,220);assert(x.vale);
 assert.deepEqual(j['pokeranch-visitas-v1'],{version:1,v:{a:9,b:2,c:1},dia:'2026-12-31',notas:[]});assert.deepEqual(j['pokeranch-torneio-v1'].camp,{id:'a'});assert(j['pokeranch-encontros'].time);
 assert(c.RanchBackup({getItem:()=>null}).confere(JSON.stringify({app:'pokeranch-backup',version:1,criado:'2026-12-31',partes:j})).ok);
 assert.deepEqual(J(N.junta(j,j)),j,'juntar de novo não muda nada');}
assert.equal(JSON.stringify([celular,pc]),guarda,'as entradas não mudam');
{ // rancho aberto: o que está na tela não muda de lugar, e quem foi solto não volta
 const j=J(N.junta(celular,pc,true))['pokeranch-v3'];assert.equal(j.follow,'');assert.equal(j.residents.a.plays,9);const k=J(N.junta(pc,celular,true))['pokeranch-v3'];assert.equal(k.residents.a.mood,'happy');assert.equal(k.residents.a.wins,2);}
{ // torneio: vale o campeão mais recente, e a chave já terminada não volta
 const T='pokeranch-torneio-v1',v=celular['pokeranch-v3'],m=(a,b)=>J(N.junta({'pokeranch-v3':v,[T]:a},{'pokeranch-v3':v,[T]:b}))[T],velho={at:{ids:['a'],win:['a']},camp:{id:'a',t:5}},fim={at:null,camp:{id:'b',t:9}};
 assert.deepEqual(m(velho,fim),fim);assert.deepEqual(m(fim,velho),fim);const andou={at:{ids:['a'],win:['a','b']},camp:{id:'a',t:5}};assert.deepEqual(m(velho,andou),andou);assert.deepEqual(m(andou,velho),andou);}
{ // evolução vista só num aparelho não vira outra no segundo
 const evo=t=>({version:2,ids:[['a','Ana · Dragonair','Dragonair','johto',0]],events:[['evolution',[0],'vale',t,0,'','Dratini','Dragonair']],roster:{a:'Dragonair'},vistas:[]}),velho={version:2,ids:[],events:[],roster:{a:'Dratini'},vistas:[]},D='pokeranch-diario-v2',v=celular['pokeranch-v3'];
 for(const [p,q] of [[evo(t0),velho],[velho,evo(t0)]])assert.equal(N.junta({'pokeranch-v3':v,[D]:p},{'pokeranch-v3':v,[D]:q})[D].roster.a,'Dragonair');}
{ // a mesma evolução percebida em dias diferentes é uma só, a primeira; evoluir de novo depois de voltar continua valendo
 const ev=(t,a,b)=>['evolution',[0],'vale',t,0,'',a,b],di=(l,r)=>({version:2,ids:[['a','Ana · '+r,r,'johto',0]],events:l,roster:{a:r},vistas:[]}),D='pokeranch-diario-v2',v=celular['pokeranch-v3'],dia=864e5,m=(p,q)=>J(N.junta({'pokeranch-v3':v,[D]:p},{'pokeranch-v3':v,[D]:q}))[D].events.filter(e=>e[0]==='evolution').map(e=>[e[3],e[7]]);
 const x=di([ev(t0-2*dia,'Dratini','Dragonair')],'Dragonair'),y=di([ev(t0,'Dratini','Dragonair')],'Dragonair');assert.deepEqual(m(x,y),[[t0-2*dia,'Dragonair']]);assert.deepEqual(m(y,x),[[t0-2*dia,'Dragonair']]);
 assert.equal(m(di([ev(t0-3*dia,'Dratini','Dragonair'),ev(t0-2*dia,'Dragonair','Dragonite')],'Dragonite'),di([ev(t0,'Dratini','Dragonair')],'Dragonair')).length,3);}
{ // save de antes da calmaria não enfraquece a rivalidade que está na conta
 const s=(calm,val,last)=>({'pokeranch-v3':Object.assign({version:3,residents:{},bonds:{'a|b':{a:'a',b:'b',value:val,last:last,meetings:1}},dojo:[],follow:''},calm?{calm:1}:{})}),novo=s(1,-32,20),velho=s(0,-60,10);
 for(const [p,q] of [[novo,velho],[velho,novo]]){const o=N.junta(p,q)['pokeranch-v3'];assert.equal(o.calm,1);assert.equal(o.bonds['a|b'].value,-32);}assert.equal(N.junta(velho,velho)['pokeranch-v3'].bonds['a|b'].value,-15);}
{ // diário antigo de um lado
 const v1={version:1,events:[{type:'play',people:[{id:'a',name:'Ana · Dratini',species:'Dratini',card:'johto'}],area:'campo',time:t0-864e5,day:'2026-12-30'}]},p={'pokeranch-v3':celular['pokeranch-v3'],'pokeranch-diario-v1':v1};
 const j=N.junta(p,pc);assert.equal(j['pokeranch-diario-v2'].events.length,3);assert(!j['pokeranch-diario-v1']);assert(N.junta(p,{'pokeranch-v3':pc['pokeranch-v3']})['pokeranch-diario-v1']);}
{ // nomes perigosos não passam
 const m=JSON.parse('{"pokeranch-v3":{"version":3,"calm":1,"residents":{"__proto__":{"xp":1},"a":{"xp":1}},"bonds":{}}}');N.junta(m,pc);assert.equal({}.xp,undefined);}
{ // marca: ignora o que muda a cada segundo, percebe o que vale
 const m=N.marca(celular,'piedro'),k=f=>{const o=J(celular);f(o);return N.marca(o,'piedro');};
 assert.equal(k(o=>{Object.assign(o['pokeranch-v3'].residents.a,{energy:1,mood:'tired',last:1,position:{x:1},area:'lago'});o['pokeranch-eventos-v1'].ult=99;}),m);
 for(const f of [o=>{o['pokeranch-v3'].residents.a.plays++;},o=>{o['pokeranch-v3'].follow='';},o=>{o['pokeranch-diario-v2'].events.pop();},o=>{o['pokeranch-diario-v2'].events[0].length=4;},o=>{o['pokeranch-expedicoes-v1'].expedicoes.vale={visitou:1,descobertas:{}};}])assert.notEqual(k(f),m);
 assert.notEqual(N.marca(celular,'solana'),m);}
{ // nada daqui falta na conta: vale a conta, e fica daqui só o momento
 const j=J(N.acata(celular,pc)),a=j['pokeranch-v3'].residents.a;assert.equal(a.plays,celular['pokeranch-v3'].residents.a.plays);assert.equal(a.mood,pc['pokeranch-v3'].residents.a.mood);assert.equal(j['pokeranch-v3'].follow,pc['pokeranch-v3'].follow||'');assert.deepEqual(j['pokeranch-diario-v2'],J(celular)['pokeranch-diario-v2']);}
{ // A origem natural do laço não soma evidência entre aparelhos nem volta após reconciliação.
 const k='a|b',v=celular['pokeranch-v3'],entry=(value,last,extra={})=>({a:'a',b:'b',value,last,meetings:7,...extra}),wr=b=>({'pokeranch-v3':{...v,bonds:{[k]:b}}}),merge=(a,b)=>J(N.junta(wr(a),wr(b)))['pokeranch-v3'].bonds[k];
 const natural=entry(-33,t0+10,{fieldAt:t0+10,fieldConflicts:6,naturalRival:true,naturalAt:t0+10});
 const legacy=entry(-34,t0+20),reconciled=entry(-27,t0+30,{fieldAt:t0+10,fieldConflicts:4,naturalRival:false,naturalAt:t0+30});
 assert.deepEqual(merge(natural,natural),natural);
 for(const [a,b] of [[natural,legacy],[legacy,natural]]){const x=merge(a,b);assert.equal(x.value,-34);assert.equal(x.naturalRival,true);assert.equal(x.naturalAt,t0+10);assert.equal(x.fieldAt,undefined);}
 for(const [a,b] of [[natural,reconciled],[reconciled,natural]]){const x=merge(a,b);assert.equal(x.value,-27);assert.equal(x.naturalRival,false);assert.equal(x.fieldConflicts,4);assert.equal(x.naturalAt,t0+30);}
 const oldClientPositive=entry(-26,t0+40);for(const [a,b] of [[natural,oldClientPositive],[oldClientPositive,natural]]){const x=merge(a,b);assert.equal(x.naturalRival,false);assert.equal(x.naturalAt,t0+40);}
 const retrained=entry(-34,t0+50,{naturalRival:false,naturalAt:t0+30});for(const [a,b] of [[natural,retrained],[retrained,natural]]){const x=merge(a,b);assert.equal(x.value,-34);assert.equal(x.naturalRival,false);}
 const oldRival=entry(-34,t0+10);assert.deepEqual(merge(oldRival,oldRival),oldRival);
 assert.notEqual(N.marca(wr(natural),''),N.marca(wr({...natural,naturalRival:false}),''));
}
console.log('OK: dois aparelhos se juntam sem perder amizade, lutas, lembranças, favoritas, descobertas, visitas nem origem da rivalidade, nos dois sentidos.');
