import { requireAddress, validUid, validateMutation, ROOT, SCHEMA_VERSION, KINDS } from './schema.mjs';

export class AuthChangedError extends Error {
  constructor(){ super('A conta ativa mudou. Entre novamente para sincronizar.'); this.name='AuthChangedError'; }
}
export class ConflictError extends Error {
  constructor(current){super('Este registro mudou em outro dispositivo. Revisão necessária.');this.name='ConflictError';this.current=current;}
}
export class QueueError extends Error {
  constructor(message){super(message);this.name='QueueError';}
}
const copy = x => structuredClone(x);
// Firestore adapter receives the modular SDK explicitly. The existing site need not import it yet.
// Server reads avoid treating a stale offline snapshot as a confirmed cloud revision.
export function firestoreTransport(db,sdk){
  const ref = (uid,kind,id)=>sdk.doc(db,...requireAddress(uid,kind,id));
  return {
    async get(uid,kind,id){const s=await sdk.getDocFromServer(ref(uid,kind,id));return s.exists()?s.data():null;},
    async page(uid,kind,after=null,limit=100){
      if(!validUid(uid)||!KINDS.includes(kind))throw new TypeError('Coleção inválida');
      const constraints=[sdk.orderBy(sdk.documentId())];
      if(after!==null)constraints.push(sdk.startAfter(after));
      constraints.push(sdk.limit(limit));
      const q=sdk.query(sdk.collection(db,ROOT,uid,kind),...constraints);
      const s=await sdk.getDocsFromServer(q);
      return {items:s.docs.map(d=>({id:d.id,record:d.data()})),next:s.docs.length===limit?s.docs.at(-1).id:null};
    },
    async commit(uid,op,guard=()=>{}){
      const d=ref(uid,op.kind,op.id);
      try { return await sdk.runTransaction(db,async tx=>{
        guard();const snap=await tx.get(d),cur=snap.exists()?snap.data():null;guard();
        if(cur?.mutationId===op.mutationId){
          if(cur.revision!==op.expectedRevision+1||cur.deleted!==op.deleted||!same(cur.data,op.data))throw new ConflictError(cur);
          return {revision:cur.revision,duplicate:true};
        }
        if((cur?.revision??0)!==op.expectedRevision)throw new ConflictError(cur);
        const record={schemaVersion:SCHEMA_VERSION,revision:op.expectedRevision+1,mutationId:op.mutationId,deleted:op.deleted,data:op.data,updatedAt:sdk.serverTimestamp()};
        tx.set(d,record);
        return {revision:record.revision,duplicate:false};
      }); } catch(e) {
        if(e instanceof AuthChangedError||e instanceof ConflictError)throw e;
        // The security rules can reject a stale write before the SDK reports a
        // transaction retry, especially during two-device contention. Confirm
        // the server's revision, never infer a conflict from permission alone.
        if(['permission-denied','aborted','failed-precondition'].includes(e.code)){
          guard();let snap=null;
          try{snap=await sdk.getDocFromServer(d);}catch(readError){guard();throw e;}
          guard();const cur=snap.exists()?snap.data():null;
          if(cur?.mutationId===op.mutationId&&cur.revision===op.expectedRevision+1&&cur.deleted===op.deleted&&same(cur.data,op.data))return {revision:cur.revision,duplicate:true};
          if((cur?.revision??0)!==op.expectedRevision)throw new ConflictError(cur);
        }
        throw e;
      }
    }
  };
}
function same(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&same(a[k],b[k]));
}

// Each handle is bound to an authenticated UID permanently. No method accepts a target player's UID.
// Only validated mutations enter a local, account-scoped outbox. It is an offline queue, not an auth boundary.
export function createPlayerRepository({auth,transport,storage}){
  const uid=auth.currentUser?.uid;
  if(!validUid(uid))throw new AuthChangedError();
  const key='pokeranch:beta1:outbox:'+encodeURIComponent(uid);
  const guard=()=>{if(auth.currentUser?.uid!==uid)throw new AuthChangedError();};
  // Hold the lock in a tab; use Web Locks across cooperating tabs when supported.
  let chain=Promise.resolve();
  function lock(task){
    const execute=()=>{guard();return task();};
    if(typeof window!=='undefined'&&globalThis.navigator?.locks?.request)return navigator.locks.request(key,execute);
    const job=chain.then(execute,execute);chain=job.catch(()=>{});return job;
  }
  function readQueue(){
    guard();
    try{
      const raw=storage.getItem(key);
      if(raw===null)return [];
      const x=JSON.parse(raw);
      if(!Array.isArray(x))throw new Error('bad queue');
      return x.map(op=>validateMutation(uid,op));
    }catch(e){throw new QueueError('Fila local inválida. Preservada para recuperação; não foi apagada.');}
  }
  function writeQueue(q){
    guard();
    try{storage.setItem(key,JSON.stringify(q));}
    catch(e){throw new QueueError('Não foi possível salvar a fila local. Sincronização pausada.');}
  }
  const repo={
    uid,
    async get(kind,id){guard();requireAddress(uid,kind,id);const v=await transport.get(uid,kind,id);guard();return v;},
    async list(kind,{pageSize=100,includeDeleted=false}={}){
      guard();if(!KINDS.includes(kind)||!Number.isInteger(pageSize)||pageSize<1||pageSize>200)throw new TypeError('Paginação inválida');
      let all=[],cursor=null;const seen=new Set();
      do{
        const p=await transport.page(uid,kind,cursor,pageSize);guard();
        all.push(...p.items.filter(x=>includeDeleted||!x.record.deleted));
        cursor=p.next;if(cursor!==null&&seen.has(cursor))throw new Error('Cursor repetido');
        if(cursor!==null)seen.add(cursor);
      }while(cursor!==null);
      return all;
    },
    pending(){return copy(readQueue());},
    async enqueue(input){const op=validateMutation(uid,input);return lock(async()=>{
      const q=readQueue();const existing=q.find(v=>v.mutationId===op.mutationId);
      if(existing){if(!same(existing,op))throw new QueueError('Identificador de mutação em uso.');return op.mutationId;}
      // Only one unresolved write to a record. Do not guess a revision based on unsynced data.
      if(q.some(x=>x.kind===op.kind&&x.id===op.id))throw new QueueError('Já existe uma alteração pendente para este registro.');
      q.push(op);writeQueue(q);return op.mutationId;
    });},
    async flush(){return lock(async()=>{
      let done=0;
      while(true){
        const q=readQueue();if(!q.length)return {done,pending:0,status:'synced'};
        const op=q[0];
        try{
          await transport.commit(uid,op,guard);guard();
        }catch(e){
          if(e instanceof AuthChangedError)throw e;
          if(e instanceof ConflictError)return {done,pending:q.length,status:'conflict',operation:copy(op),current:e.current};
          // Retry only after connectivity/error resolution. Never discard or move queued changes to another UID.
          return {done,pending:q.length,status:'paused',code:e.code||'unavailable'};
        }
        const current=readQueue();
        writeQueue(current.filter(x=>x.mutationId!==op.mutationId));done++;
      }
    });},
    // User-facing resolution must be explicit. Export is read-only; discarding requires exact mutation ID.
    async discard(mutationId){return lock(async()=>{
      const q=readQueue(),next=q.filter(x=>x.mutationId!==mutationId);writeQueue(next);return q.length-next.length;
    });}
  };
  return Object.freeze(repo);
}
