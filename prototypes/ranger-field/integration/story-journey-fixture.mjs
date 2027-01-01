// Synthetic V2 campaign on the existing FIELD canonical geometry; no game content or V1 migration.
export function storyFixture(F){
 const V='vila-mares', C='costa-piscinas', L='farol-interior', O='observatorio-mare';
 const main='qa-main',side='qa-side',guide='qa-guide';
 const target={id:guide,x:72,y:24,level:0};
 F.motionMaps.find(m=>m.id===V).objects.push(target);
 F.renderMaps.find(m=>m.id===V).objects.push({...target,parts:[{id:'marker',sprite:'target-marker'}]});
 const place=(targetId,mapId)=>({targetId,mapId});
 const step=(id,type,targetId,mapId,requires=[])=>({id,type,targets:[targetId],mapId,requires,text:id});
 const quest=(id,kind,accept,steps,claim)=>({id,revision:1,kind,chapterId:kind==='main'?'qa-chapter':null,title:id,requires:{quests:[],flags:[]},repeatPolicy:'once',accept,steps,claim,rewards:[{id:'reward-'+id,kind:'decorationUnlock',itemId:'item-'+id,grant:'once'}],setsFlags:[]});
 const catalog={schemaVersion:2,id:'qa-story-journey',flags:[],chapters:[{id:'qa-chapter',title:'Technical chapter',requires:{quests:[],flags:[]}}],quests:[
  quest(main,'main',place('npc-pescador',V),[step('pista','dialogue','npc-pescador',V),step('peca-a','inspect','caixa-praia',C,['pista']),step('peca-b','collect','componente-dive',C,['pista']),step('restaurar','interact','mecanismo-farol',L,['peca-a','peca-b']),step('relato','dialogue','npc-pesquisador',O,['restaurar'])],place('npc-pesquisador',O)),
  quest(side,'side',place(guide,V),[step('side-inspect','inspect','caixa-praia',C)],place(guide,V))
 ]};
 const line=(label,type)=>({lines:[label],choices:[{label,type}]});
 const choices=(stepId=null)=>[
  ...(stepId?[{when:[{status:['accepted','active']},{stepId,not:true}],...line('Contar','dialogue')}]:[]),
  {when:[{status:['available','abandoned']}],...line('Aceitar','accept')},
  {when:[{status:['rewardPending']}],...line('Receber','claim')},
  {lines:['Sem novidades.']}
 ];
 const content={names:{'npc-pescador':'Guia principal',[guide]:'Guia lateral','npc-pesquisador':'Pesquisador'},quests:{
  [main]:{talk:{'npc-pescador':choices('pista'),'npc-pesquisador':choices('relato')}},
  [side]:{talk:{[guide]:choices()}}
 },idle:{},menu:{lines:['Sobre o quê?'],leave:'Nada'},rewards:{},notices:{'path-blocked':'Sem alcance.','ability-missing':'Sem habilidade.','out-of-range':'Mais perto.','door-closed':'Porta fechada.','saved-elsewhere':'Atualizado.'}};
 const scenes={[C]:{'componente-dive':[{when:[{questId:main,status:['accepted','active']},{questId:main,stepId:'peca-b',not:true}]}]}};
 for(const m of F.renderMaps)for(const o of m.objects)if(scenes[m.id]?.[o.id])for(const p of o.parts)p.when='visible';
 const requirements={'peca-a':[{questId:main,stepId:'peca-a'}],'peca-b':[{questId:main,stepId:'peca-b'}]};
 return {catalog,content,scenes,requirements};
}
