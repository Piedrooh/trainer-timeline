// Shared vocabulary for the public-beta repository. No remote calls in this module.
export const ROOT = 'players_v1';
export const SCHEMA_VERSION = 1;
export const KINDS = Object.freeze(['profile','ranch','cards','pokemon','state','bonds','dojo']);
export const NATURES = Object.freeze('Hardy Lonely Brave Adamant Naughty Bold Docile Relaxed Impish Lax Timid Hasty Serious Jolly Naive Modest Mild Quiet Bashful Rash Calm Gentle Sassy Careful Quirky'.split(' '));
export const AREAS = Object.freeze('centro floresta campo neve jardim dojo usina montanha escura lago vale vulcao celeiro'.split(' '));
// Playable size of each current map (tools/reserva.json). Keep equal to mapW/mapH in firestore.beta.rules.
const DEFAULT_SIZE = Object.freeze([704,416]);
export const MAP_SIZES = Object.freeze({lago:[1536,560],celeiro:[704,576],montanha:[704,512]});
export const mapSize = a => Object.prototype.hasOwnProperty.call(MAP_SIZES,a) ? MAP_SIZES[a] : DEFAULT_SIZE;
const ROUTINES = ['idle','walk','rest','sleep','return'];
const MOODS = ['calm','happy','curious','tired','lonely','uncomfortable','excited','frustrated'];
const NUMBERS = ['energy','social','curiosity','comfort','affinity'];
const CLOCKS = ['last','nextTrip','lastTouch','lastEmotion','visitUntil','legReady','lastPlay'];
const SCORES = ['xp','wins','losses','plays'];
// Every field the V3 engine keeps for one resident. No field may be dropped on the way to the cloud.
export const STATE_FIELDS = Object.freeze(['home','area',...NUMBERS,'mood',...CLOCKS,...SCORES,'target','routine','lastEvent','position']);
// Kinds with a single document per player, always named main.
const SINGLE = ['profile','ranch'];
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const isMap = o => o !== null && typeof o === 'object' && !Array.isArray(o) &&
  (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
const exact = (o, keys) => isMap(o) && Object.keys(o).length === keys.length && keys.every(k=>own(o,k));
const str = (x,max) => typeof x === 'string' && [...x].length <= max;
const range = (x,min,max) => typeof x === 'number' && Number.isFinite(x) && x>=min && x<=max;
const int = (x,min,max) => Number.isInteger(x) && range(x,min,max);
const clock = x => range(x,0,9999999999999);
export const validId = x => typeof x === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,179}$/.test(x);
export const validUid = x => typeof x === 'string' && x.length > 0 && x.length <= 128 && !x.includes('/') && x !== '.' && x !== '..';
const area = x => AREAS.includes(x);
const nature = x => NATURES.includes(x);
export function requireAddress(uid,kind,id) {
  if (!validUid(uid) || !KINDS.includes(kind) || !validId(id) || (SINGLE.includes(kind) && id!=='main')) throw new TypeError('Endereço de registro inválido');
  return [ROOT,uid,kind,id];
}
export function validData(kind, d) {
  if (kind==='profile') return exact(d,['displayName','ranchName','trainerSprite']) &&
    str(d.displayName,64) && str(d.ranchName,64) && ['piedro','solana','default'].includes(d.trainerSprite);
  if (kind==='ranch') return exact(d,['follow']) && (d.follow==='' || validId(d.follow));
  if (kind==='cards') return exact(d,['gameId','trainerName','displayOrder','notes']) &&
    validId(d.gameId) && str(d.trainerName,64) && int(d.displayOrder,0,1000000) && str(d.notes,2000);
  if (kind==='pokemon') return exact(d,['cardId','dex','form','shiny','nickname','nature','home','active']) &&
    validId(d.cardId) && int(d.dex,1,99999) && str(d.form,40) && typeof d.shiny==='boolean' &&
    str(d.nickname,64) && nature(d.nature) && area(d.home) && typeof d.active==='boolean';
  if (kind==='state') return exact(d,STATE_FIELDS) &&
    area(d.home) && area(d.area) && NUMBERS.every(k=>range(d[k],0,100)) && MOODS.includes(d.mood) &&
    CLOCKS.every(k=>clock(d[k])) && SCORES.every(k=>int(d[k],0,1000000)) && str(d.lastEvent,80) &&
    (d.target===null || area(d.target)) && ROUTINES.includes(d.routine) &&
    (d.position===null || (exact(d.position,['area','x','y','d']) && d.position.area===d.area &&
      range(d.position.x,0,mapSize(d.area)[0]) && range(d.position.y,0,mapSize(d.area)[1]) && int(d.position.d,0,7)));
  if (kind==='bonds') return exact(d,['a','b','value','last','meetings']) &&
    validId(d.a) && validId(d.b) && d.a!==d.b && range(d.value,-100,100) &&
    clock(d.last) && int(d.meetings,0,1000000);
  if (kind==='dojo') return exact(d,['winner','loser','time','rounds']) &&
    validId(d.winner) && validId(d.loser) && d.winner!==d.loser && clock(d.time) && int(d.rounds,2,8);
  return false;
}
export function validateMutation(uid, input) {
  if (!exact(input,['kind','id','expectedRevision','mutationId','deleted','data'])) throw new TypeError('Mutação inválida');
  requireAddress(uid,input.kind,input.id);
  if (!int(input.expectedRevision,0,2147483646) || !validId(input.mutationId) || typeof input.deleted!=='boolean') throw new TypeError('Revisão inválida');
  if (input.deleted ? (input.expectedRevision===0 || input.kind==='dojo' || SINGLE.includes(input.kind) || !exact(input.data,[])) : !validData(input.kind,input.data)) throw new TypeError('Dados inválidos');
  if (input.kind==='dojo' && input.expectedRevision!==0) throw new TypeError('Histórico do Dojo é somente de inclusão');
  return structuredClone(input);
}
export function mutation(kind,id,data,expectedRevision=0,mutationId=crypto.randomUUID()) {
  return {kind,id,expectedRevision,mutationId,deleted:false,data};
}
export function tombstone(kind,id,expectedRevision,mutationId=crypto.randomUUID()) {
  return {kind,id,expectedRevision,mutationId,deleted:true,data:{}};
}
