import { mutation, validData } from './schema.mjs';

// Domain service for the future login/Trainer Cards screen. All reads stay inside
// the authenticated repository. New accounts never fall back to the old public roster.
export async function loadPlayer(repo) {
  const [profile,cards,pokemon,state,bonds,dojo] = await Promise.all([
    repo.get('profile','main'),repo.list('cards'),repo.list('pokemon'),repo.list('state'),repo.list('bonds'),repo.list('dojo')
  ]);
  const problems=[];
  function rows(kind,items){
    return items.flatMap(x=>{
      if(!validData(kind,x.record.data)){problems.push({kind,id:x.id,reason:'invalid'});return [];}
      return [{id:x.id,revision:x.record.revision,...x.record.data}];
    });
  }
  // A partially imported account without a profile must not be reset by onboarding.
  if(!profile||profile.deleted){
    const nonempty=[cards,pokemon,state,bonds,dojo].some(x=>x.length>0);
    return {status:nonempty?'recovery-required':'new',profile:null,cards:[],pokemon:[],ranch:{version:3,residents:{},bonds:{},dojo:[]},problems};
  }
  if(!validData('profile',profile.data))throw new Error('Perfil inválido; recuperação necessária.');
  const ownCards=rows('cards',cards).sort((a,b)=>a.displayOrder-b.displayOrder||a.id.localeCompare(b.id));
  const cardIds=new Set(ownCards.map(x=>x.id)),ownPokemon=rows('pokemon',pokemon);
  ownPokemon.forEach(p=>{if(!cardIds.has(p.cardId))problems.push({kind:'pokemon',id:p.id,reason:'missing-card'});});
  const ids=new Set(ownPokemon.map(x=>x.id));
  // Preserve relations with inactive owned residents. Only the renderer will filter active residents.
  const ranch={version:3,residents:Object.create(null),bonds:Object.create(null),dojo:[]};
  for(const x of rows('state',state)){
    if(!ids.has(x.id)){problems.push({kind:'state',id:x.id,reason:'missing-pokemon'});continue;}
    const {id,revision,...data}=x;ranch.residents[id]=data;
  }
  for(const x of rows('bonds',bonds)){
    if(!ids.has(x.a)||!ids.has(x.b)){problems.push({kind:'bonds',id:x.id,reason:'missing-pokemon'});continue;}
    const {id,revision,...data}=x;const key=JSON.stringify([x.a,x.b].sort());
    if(Object.prototype.hasOwnProperty.call(ranch.bonds,key)){problems.push({kind:'bonds',id,reason:'duplicate-pair'});continue;}
    ranch.bonds[key]=data;
  }
  for(const x of rows('dojo',dojo)){
    if(!ids.has(x.winner)||!ids.has(x.loser)){problems.push({kind:'dojo',id:x.id,reason:'missing-pokemon'});continue;}
    const {id,revision,...data}=x;ranch.dojo.push(data);
  }
  ranch.dojo.sort((a,b)=>a.time-b.time); // V3 consumes recent 100; remote history remains available.
  return {status:'ready',profile:{revision:profile.revision,...profile.data},cards:ownCards,pokemon:ownPokemon,ranch,problems};
}
export async function createProfile(repo,data) {
  const existing=await loadPlayer(repo);
  if(existing.status!=='new')throw new Error('Conta já inicializada ou com dados a recuperar.');
  const op=mutation('profile','main',data,0);await repo.enqueue(op);return repo.flush();
}
async function requireProfile(repo) {
  const p=await repo.get('profile','main');
  if(!p||p.deleted||!validData('profile',p.data))throw new Error('Crie ou recupere o perfil antes.');
}
export async function createTrainerCard(repo,data) {
  await requireProfile(repo);
  const id=crypto.randomUUID();await repo.enqueue(mutation('cards',id,data));return {id,...await repo.flush()};
}
export async function registerPokemon(repo,data) {
  await requireProfile(repo);
  const card=await repo.get('cards',data.cardId);
  if(!card||card.deleted||!validData('cards',card.data))throw new Error('Card não pertence ao cadastro ativo ou não existe.');
  const id=crypto.randomUUID();await repo.enqueue(mutation('pokemon',id,data));return {id,...await repo.flush()};
}
