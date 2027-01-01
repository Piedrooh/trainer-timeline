/* PokéRanch public-beta data adapter. No config duplication; existing ttFb() supplies Google auth.
 * Firestore betaUsers/{uid}/cards is intentionally separate from the historical public 'time'/'edicoes'.
 * New data is never cached by the public roster code or written without an authenticated owner.
 */
(function(root){
  'use strict';
  const NAT='Hardy Lonely Brave Adamant Naughty Bold Docile Relaxed Impish Lax Timid Hasty Serious Jolly Naive Modest Mild Quiet Bashful Rash Calm Gentle Sassy Careful Quirky'.split(' ');
  const GAMES=new Set('red green blue yellow gold silver crystal ruby sapphire emerald firered leafgreen diamond pearl platinum heartgold soulsilver black white black-2 white-2 x y omega-ruby alpha-sapphire sun moon ultra-sun ultra-moon lets-go-pikachu lets-go-eevee sword shield brilliant-diamond shining-pearl legends-arceus scarlet violet legends-za go champions'.split(' '));
  const AREAS=new Set('auto centro floresta campo neve jardim dojo usina montanha escura lago vale vulcao celeiro'.split(' '));
  const TYPEAREA={fire:'vulcao',water:'lago',grass:'floresta',bug:'floresta',fairy:'jardim',psychic:'jardim',electric:'usina',ice:'neve',dragon:'vale',fighting:'dojo',rock:'montanha',ground:'montanha',steel:'montanha',poison:'escura',ghost:'escura',dark:'escura',normal:'campo',flying:'campo'};
  const ID=/^[a-zA-Z0-9_-]{1,64}$/;
  const uidOk = u => typeof u==='string' && u.length>0 && u.length<=128 && !u.includes('/') && u!=='.' && u!=='..';
  const cid = s => typeof s==='string' && ID.test(s) && !/^__.*__$/.test(s) && !/^(?:constructor|prototype)$/.test(s);
  const copy = v => JSON.parse(JSON.stringify(v));
  const now = () => new Date().toISOString();
  const unique = () => {
    const rnd = new Uint8Array(16);
    if(!root.crypto || !root.crypto.getRandomValues) throw Error('Este navegador não oferece geração segura de identificadores.');
    root.crypto.getRandomValues(rnd);
    return Array.from(rnd,b=>b.toString(16).padStart(2,'0')).join('');
  };
  /* Conta que já tinha rancho e Trainer Cards antes do beta (Bruno, 31/12: "Só vincula as contas mesmo"). Aqui só o resumo SHA-256 do e-mail.
     Isto decide apenas o que a tela mostra: quem protege a gravação são as regras do Firestore. */
  const LINKED=new Set(['8e76cbb45f3c575fbf4a82839d0d87188bc6490a730a8c9f7984041e70938281']);
  const HINT='pokeranch-vinculada',OTHER='pokeranch-outra-conta';
  const err = (msg,code) => Object.assign(new Error(msg),{code});
  function adapter(options={}){
    const authProvider=options.authProvider||(()=>new Promise((resolve,reject)=>{
      // UI/ranch bundles are loaded before calls; do not fetch or expose another config.
      if(typeof root.ttFb!=='function') return reject(err('Não foi possível iniciar o login. Recarregue a página.','auth-unavailable'));
      root.ttFb().then(resolve,reject);
    }));
    const config=options.config||(()=>root.TT_FB);
    const getSpecies=options.getSpecies||(()=>root.ttEspecies());
    const linkedSet=options.linked||LINKED;
    const fetcher=options.fetch||((...args)=>root.fetch(...args));
    let authPromise, provider, user, generation=0, initialized=false, failure=null;
    const listeners=new Set();
    function fire(fn,u,e){try{fn(u,e);}catch(x){console.error('PokéRanch beta: erro na atualização de login',x);}}
    function publish(u,e=null){
      const next=u&&uidOk(u.uid)?u:null;
      // Initial auth and a different account invalidate all outstanding reads.
      if(!initialized||!user||!next||user.uid!==next.uid) generation++;
      user=next; initialized=true; failure=e;
      listeners.forEach(fn=>fire(fn,user,e));
    }
    function auth(){
      if(!authPromise) authPromise=Promise.resolve().then(authProvider).then(p=>{
        provider=p;
        p.quem(u=>publish(u));
        // Existing SDK's authStateReady resolves only after auth initialization.
        return p.pronto().then(u=>{if(!initialized)publish(u);return p;});
      }).catch(e=>{publish(null,e);throw e;});
      return authPromise;
    }
    function onAuth(fn){
      if(typeof fn!=='function')throw new TypeError('onAuth callback');
      listeners.add(fn);
      if(initialized) Promise.resolve().then(()=>{if(listeners.has(fn))fire(fn,user,failure);});
      else auth().catch(()=>{});
      return ()=>listeners.delete(fn);
    }
    function signIn(){
      // Popup request directly in the click handler, preserving the browser's user gesture.
      if(provider&&initialized&&!failure) return Promise.resolve(provider.entrar());
      auth().catch(()=>{});
      return Promise.reject(err('O login está carregando. Tente novamente em instantes.','auth-not-ready'));
    }
    function signOut(){
      if(provider&&initialized) return Promise.resolve(provider.sair());
      return auth().then(p=>p.sair());
    }
    async function session(){
      await auth();
      if(!user)throw err('Entre com o Google para acessar seus Trainer Cards.','auth-required');
      const u=user,g=generation,c=config(); if(!c||!c.projectId)throw err('Conexão com o banco indisponível.','config');
      const s={uid:u.uid,generation:g,project:String(c.projectId),token:null};
      s.token=await u.getIdToken();
      assertSession(s);return s;
    }
    function assertSession(s){if(!user||s.uid!==user.uid||s.generation!==generation)throw err('A conta mudou. Abra novamente os Trainer Cards.','account-changed');}
    function parent(s){return 'betaUsers/'+s.uid+'/cards';}
    function path(s,id){return parent(s)+'/'+id;}
    function docRoot(s){return 'projects/'+s.project+'/databases/(default)/documents';}
    function uri(s,rel){return 'https://firestore.googleapis.com/v1/'+docRoot(s)+(rel?'/'+rel.split('/').map(encodeURIComponent).join('/'):'');}
    function full(s,rel){return docRoot(s)+'/'+rel;}
    function typed(v){
      if(v===null)return {nullValue:null};
      if(typeof v==='string')return {stringValue:v};
      if(typeof v==='boolean')return {booleanValue:v};
      if(Number.isSafeInteger(v))return {integerValue:String(v)};
      if(Number.isFinite(v))return {doubleValue:v};
      if(Array.isArray(v))return {arrayValue:{values:v.map(typed)}};
      if(v&&typeof v==='object')return {mapValue:{fields:fields(v)}};
      throw err('Dados inválidos','invalid-data');
    }
    function fields(v){const out=Object.create(null);Object.keys(v).forEach(k=>{out[k]=typed(v[k]);});return out;}
    function untyped(v){
      if(!v||typeof v!=='object')return null;
      if('stringValue'in v)return v.stringValue;
      if('booleanValue'in v)return v.booleanValue;
      if('integerValue'in v)return Number(v.integerValue);
      if('doubleValue'in v)return Number(v.doubleValue);
      if('timestampValue'in v)return v.timestampValue;
      if('arrayValue'in v)return (v.arrayValue.values||[]).map(untyped);
      if('mapValue'in v)return parse(v.mapValue.fields);
      return null;
    }
    function parse(f){const o=Object.create(null);Object.keys(f||{}).forEach(k=>{o[k]=untyped(f[k]);});return o;}
    // Leitura que não responde em 20 segundos vira erro com "tentar de novo", em vez de carregar para sempre.
    // Gravação não tem prazo: ela pode chegar ao banco depois, e desistir no meio apagaria a versão nova.
    async function request(s,url,opt={},missing=false){
      if(opt.method)return send(s,url,opt,missing);
      const c=typeof AbortController==='function'?new AbortController():null;let t;
      const late=new Promise((_,no)=>{t=setTimeout(()=>{no(err('A internet não respondeu.','network-timeout'));c?.abort();},options.readTimeout||20000);});
      try{return await Promise.race([send(s,url,opt,missing,c?.signal),late]);}finally{clearTimeout(t);}
    }
    async function send(s,url,opt,missing,signal){
      assertSession(s);
      const r=await fetcher(url,{signal,method:opt.method||'GET',headers:{Authorization:'Bearer '+s.token,...(opt.body?{'Content-Type':'application/json'}:{})},body:opt.body?JSON.stringify(opt.body):undefined,keepalive:opt.keepalive===true,cache:'no-store',credentials:'omit',redirect:'error'});
      assertSession(s);
      if(missing&&r.status===404)return null;
      if(!r.ok){
        if(r.status===403||r.status===401)throw err('O banco não autorizou o acesso privado. Nenhum progresso foi salvo; tente novamente quando o beta estiver habilitado.','permission-denied');
        if(r.status===409||r.status===412)throw err('Este Trainer Card mudou em outro dispositivo. Reabra o card antes de salvar.','conflict');
        throw err('Não foi possível acessar seus Trainer Cards. Tente novamente.','network-'+r.status);
      }
      const j=await r.json();assertSession(s);return j;
    }
    async function listDocs(s,rel){
      let all=[],page='',seen=new Set();
      do{
        if(seen.has(page))throw err('Lista incompleta do banco.','incomplete');
        seen.add(page);
        const j=await request(s,uri(s,rel)+'?pageSize=300'+(page?'&pageToken='+encodeURIComponent(page):''));
        if(!j||typeof j!=='object'||(j.documents!==undefined&&!Array.isArray(j.documents)))throw err('Resposta inválida do banco.','bad-response');
        all=all.concat(j.documents||[]);page=j.nextPageToken||'';
      }while(page);
      return all;
    }
    const docId=d=>String(d.name||'').split('/').pop();
    const pokemonPath=(s,id,rev)=>path(s,id)+'/versions/'+rev+'/pokemon';
    async function pool(list,fn,n=5){
      const result=new Array(list.length);let next=0;
      await Promise.all(Array.from({length:Math.min(list.length,n)},async()=>{for(;;){const i=next++;if(i>=list.length)return;result[i]=await fn(list[i],i);}}));
      return result;
    }
    function payloadPokemon(p,row,index){
      return {id:row.id,dex:row.dex,species:row.species,nickname:row.nickname,nature:row.nature,shiny:row.shiny,habitat:row.habitat,form:row.form,order:index};
    }
    function readCard(d){
      const h=parse(d.fields),id=docId(d);
      if(!cid(id)||!GAMES.has(h.gameId)||!cid(h.revision)||!Number.isSafeInteger(h.pokemonCount)||h.pokemonCount<0)throw err('Trainer Card inválido; não foi possível ler seus Pokémon.','invalid-card');
      return {id,gameId:h.gameId,trainerName:String(h.trainerName||''),trainerId:String(h.trainerId||''),portrait:String(h.portrait||''),createdAt:String(h.createdAt||''),updatedAt:String(h.updatedAt||''),revision:h.revision,pokemonCount:h.pokemonCount};
    }
    async function hydrate(s,d,attempt=0){
      const h=readCard(d),docs=await listDocs(s,pokemonPath(s,h.id,h.revision));
      const rows=docs.map(d=>{
        const p=parse(d.fields);
        if(!cid(docId(d))||docId(d)!==p.id||!Number.isSafeInteger(p.order)||p.order<0)throw err('Pokémon inválido no Trainer Card.','invalid-pokemon');
        return p;
      }).sort((a,b)=>a.order-b.order);
      if(rows.length!==h.pokemonCount||rows.some((p,i)=>p.order!==i)){
        // Another device may have published a new snapshot and retired this one
        // during pagination. Fetch the current header once; never return a partial card.
        const current=await request(s,uri(s,path(s,h.id)),{},true);
        if(attempt<2&&current&&parse(current.fields).revision!==h.revision)return hydrate(s,current,attempt+1);
        throw err('O Trainer Card não foi carregado por inteiro. Tente novamente.','incomplete-card');
      }
      const out={...h,pokemon:rows.map(p=>({id:p.id,dex:p.dex,species:p.species,nickname:p.nickname,nature:p.nature,shiny:p.shiny,habitat:p.habitat,form:p.form||''}))};
      delete out.revision;delete out.pokemonCount;
      return out;
    }
    async function listCards(){
      const s=await session();
      const docs=await listDocs(s,parent(s));
      const out=await pool(docs,d=>hydrate(s,d));
      assertSession(s);
      return out.sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
    }
    // Esta conta do Google é a dona do rancho e dos Trainer Cards de sempre? Só olha a conta recebida, sem depender de qual login está valendo.
    async function owner(u){
      if(!u||!u.email||u.emailVerified===false||!root.crypto||!root.crypto.subtle)return false;
      const sum=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(u.email).trim().toLowerCase()));
      return linkedSet.has(Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join(''));
    }
    // true quando a conta do Google já é dona do rancho anterior; guarda a marca no aparelho para o rancho juntar os cards novos.
    async function linked(who){
      await auth();
      const u=user,g=generation,yes=await owner(u);
      if(g!==generation||who&&(!u||u.uid!==who))return false;
      mark(u,yes);
      return yes;
    }
    // Última conta vista neste aparelho: a dona do rancho de sempre, outra conta, ou ninguém. Só evita mostrar por um instante o rancho errado.
    function mark(u,yes){try{const l=root.localStorage;if(yes)l.setItem(HINT,'1');else if(u)l.removeItem(HINT);if(u&&!yes)l.setItem(OTHER,'1');else l.removeItem(OTHER);}catch(_){}}
    const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
    async function normalize(card,existing){
      if(!card||typeof card!=='object'||!GAMES.has(card.gameId))throw err('Escolha um jogo válido.','invalid-game');
      const trainerName=text(card.trainerName,120);
      if(!trainerName)throw err('Dê um nome ao seu treinador.','invalid-name');
      // Portrait is a local protagonist identifier, never an arbitrary URL or uploaded payload.
      const portrait=text(card.portrait,96);
      if(portrait&&!/^[a-zA-Z0-9_-]{1,96}$/.test(portrait))throw err('Retrato inválido.','invalid-portrait');
      if(!Array.isArray(card.pokemon))throw err('A lista de Pokémon é inválida.','invalid-pokemon');
      const all=await getSpecies(),speciesByKey=new Map(all.map(e=>[e[0]+'/'+(e[6]||''),e])),used=new Set();
      const rows=card.pokemon.map(p=>{
        if(!p||typeof p!=='object')throw err('Pokémon inválido.','invalid-pokemon');
        const form=text(p.form||p.fm,32),species=speciesByKey.get(Number(p.dex)+'/'+form);
        if(!species)throw err('Escolha uma espécie e forma válida.','invalid-pokemon');
        const id=cid(p.id)?p.id:unique();
        if(used.has(id))throw err('Dois Pokémon têm o mesmo identificador.','duplicate-pokemon');
        used.add(id);
        const nature=NAT.includes(p.nature)?p.nature:'Hardy',habitat=AREAS.has(p.habitat)?p.habitat:'auto';
        return {id,dex:species[0],species:species[1],nickname:text(p.nickname,100),nature,shiny:p.shiny===true,habitat,form:species[6]||''};
      });
      return {id:card.id,gameId:card.gameId,trainerName,trainerId:text(card.trainerId,50),portrait,pokemon:rows,createdAt:existing?existing.createdAt:now(),updatedAt:now()};
    }
    async function commit(s,writes){if(writes.length)await request(s,uri(s,'')+':commit',{method:'POST',body:{writes}});}
    async function clearVersion(s,id,rev,docs){
      // Clear only a known obsolete immutable revision; never consult the public roster.
      if(!cid(rev))return;
      const rel=pokemonPath(s,id,rev);
      const batch=docs||await listDocs(s,rel);
      for(let i=0;i<batch.length;i+=200) await commit(s,batch.slice(i,i+200).map(d=>({delete:d.name||full(s,rel+'/'+docId(d))})));
      await commit(s,[{delete:full(s,path(s,id)+'/versions/'+rev)}]);
    }
    async function saveCard(card){
      const s=await session();
      if(card&&card.id!==undefined&&card.id!==null&&card.id!==''&&!cid(card.id))throw err('Identificador inválido.','invalid-id');
      const id=card&&card.id||unique(),rel=path(s,id);
      const previous=await request(s,uri(s,rel),{},true);
      const old=previous?readCard(previous):null;
      // Aberto aqui e já salvo em outro aparelho depois disso: não escreve por cima.
      if(card&&card.id&&card.updatedAt&&(!old||old.updatedAt!==card.updatedAt))throw err('Este Trainer Card mudou em outro dispositivo. Reabra o card antes de salvar.','conflict');
      const normalized=await normalize({...card,id},old);assertSession(s);
      const revision=unique(),pbase=pokemonPath(s,id,revision);
      const rows=normalized.pokemon.map((row,i)=>({update:{name:full(s,pbase+'/'+row.id),fields:fields(payloadPokemon(null,row,i))},currentDocument:{exists:false}}));
      const header={gameId:normalized.gameId,trainerName:normalized.trainerName,trainerId:normalized.trainerId,portrait:normalized.portrait,createdAt:normalized.createdAt,updatedAt:normalized.updatedAt,revision,pokemonCount:rows.length};
      let published=false;
      try{
        // Each immutable revision is written in safe-sized batches, then its header is
        // atomically switched. No six-Pokémon ceiling or one-document size ceiling.
        const marker={update:{name:full(s,path(s,id)+'/versions/'+revision),fields:fields({createdAt:normalized.updatedAt})},currentDocument:{exists:false}};
        const staged=[marker,...rows];
        for(let i=0;i<staged.length;i+=200)await commit(s,staged.slice(i,i+200));
        // O Firestore responde 400 quando o updateTime não confere: outro aparelho salvou neste meio-tempo.
        await commit(s,[{update:{name:full(s,rel),fields:fields(header)},currentDocument:previous?{updateTime:previous.updateTime}:{exists:false}}]).catch(e=>{if(e&&e.code==='network-400')e.code='conflict';throw e;});
        published=true;
      }catch(e){
        // If the response was lost, the header may actually have committed. Do not
        // delete possibly-active data; only clean an unreferenced failed revision.
        try{
          const head=await request(s,uri(s,rel),{},true);
          if(head&&parse(head.fields).revision===revision){published=true;}
          else await clearVersion(s,id,revision);
        }catch(_){}
        if(!published)throw e;
      }
      // Remove the old immutable snapshot after the header has changed; readers
      // seeing an incomplete old snapshot retry the current header as above.
      if(old&&old.revision!==revision){try{await clearVersion(s,id,old.revision);}catch(_){}}
      assertSession(s);return copy(normalized);
    }
    async function deleteCard(id){
      if(!cid(id))throw err('Identificador inválido.','invalid-id');
      const s=await session(),rel=path(s,id),previous=await request(s,uri(s,rel),{},true);
      if(!previous)return false;
      const versions=await listDocs(s,rel+'/versions');
      await commit(s,[{delete:full(s,rel),currentDocument:{updateTime:previous.updateTime}}]);
      const revisions=new Set(versions.map(docId));revisions.add(readCard(previous).revision);
      for(const rev of revisions){try{await clearVersion(s,id,rev);}catch(_){}}
      assertSession(s);return true;
    }
    /* Progresso do rancho na conta (Bruno, 31/12: "Temos que fazer isso por conta"): um documento por pessoa em ranchSaves/{uid},
       com o mesmo conteúdo do backup, compactado. updateTime impede que um aparelho escreva por cima do que o outro acabou de salvar. */
    const savePath=s=>'ranchSaves/'+s.uid;
    const b64=u8=>{let t='';for(let i=0;i<u8.length;i+=32768)t+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return root.btoa(t);};
    const un64=t=>Uint8Array.from(root.atob(t),c=>c.charCodeAt(0));
    const passa=async(u8,z)=>new Uint8Array(await new root.Response(new root.Blob([u8]).stream().pipeThrough(z)).arrayBuffer());
    // who: a conta do rancho que está aberto. Se o login mudou no meio, nada é lido nem gravado.
    const mesma=(s,who)=>{if(who&&s.uid!==who)throw err('A conta mudou.','account-changed');return s;};
    async function saveGet(who){
      const s=mesma(await session(),who),d=await request(s,uri(s,savePath(s)),{},true);
      if(!d)return null;
      const f=d.fields||{},raw=f.data&&f.data.bytesValue;
      if(untyped(f.version)!==1)throw err('O progresso desta conta é de uma versão mais nova do jogo.','future-save');
      if(typeof raw!=='string')throw err('Não foi possível ler o progresso da conta.','bad-save');
      let u8=un64(raw);
      if(untyped(f.gz)){if(!root.DecompressionStream)throw err('Este navegador não consegue abrir o progresso da conta.','bad-save');u8=await passa(u8,new root.DecompressionStream('gzip'));}
      assertSession(s);
      return {text:new TextDecoder().decode(u8),updateTime:d.updateTime,trainer:String(untyped(f.trainer)||'')};
    }
    // before: updateTime lido antes, ou null quando ainda não há nada salvo. Devolve o novo updateTime.
    async function savePut(text,trainer,before,leaving,who){
      const s=mesma(await session(),who);let u8=new TextEncoder().encode(text),gz=false;
      if(root.CompressionStream){u8=await passa(u8,new root.CompressionStream('gzip'));gz=true;}
      if(u8.length>900000)throw err('O progresso ficou grande demais para a conta.','save-too-large');
      const data=b64(u8),doc={name:full(s,savePath(s)),fields:{...fields({version:1,gz,trainer:/^[a-z]{1,20}$/.test(trainer||'')?trainer:'',updatedAt:now()}),data:{bytesValue:data}}};
      const body={writes:[{update:doc,currentDocument:before?{updateTime:before}:{exists:false}}]};
      let j;
      try{j=await request(s,uri(s,'')+':commit',{method:'POST',body,keepalive:leaving===true&&data.length<58000});}
      catch(e){if(e&&e.code==='network-400')e.code='conflict';throw e;}   // o Firestore responde 400 quando o updateTime não confere
      return j&&j.writeResults&&j.writeResults[0]&&j.writeResults[0].updateTime||'';
    }
    // Ranch-only projection: canonical public species metadata, unique resident id
    // per Pokémon and card, and explicit per-account habitat.
    async function ranchRoster(){
      const s=await session(),cards=await listCards(),all=await getSpecies();assertSession(s);
      const key=new Map(all.map(e=>[e[0]+'/'+(e[6]||''),e]));
      const rows=[];
      for(const card of cards){
        for(let i=0;i<card.pokemon.length;i++){
          const p=card.pokemon[i],sp=key.get(Number(p.dex)+'/'+(p.form||''));
          if(!sp)throw err('O catálogo não contém um Pokémon do seu card.','unknown-species');
          rows.push({_id:card.id+':'+p.id,dex:sp[0],nome:sp[1],apelido:p.nickname||'',nature:NAT.includes(p.nature)?p.nature:'Hardy',area:AREAS.has(p.habitat)&&p.habitat!=='auto'?p.habitat:TYPEAREA[sp[2][0]]||'campo',tipos:sp[2].slice(),shiny:p.shiny===true,f:sp[5],fm:sp[6]||'',sid:sp[4],regiao:card.id,criado:i});
        }
      }
      assertSession(s);return {uid:s.uid,cards,rows};
    }
    return {onAuth,signIn,signOut,owner,mark,linked,saveGet,savePut,listCards,saveCard,deleteCard,ranchRoster};
  }
  if(typeof module==='object'&&module.exports)module.exports={adapter,NAT,GAMES,AREAS};
  else root.PokeRanchBeta=adapter();
})(typeof globalThis!=='undefined'?globalThis:window);
