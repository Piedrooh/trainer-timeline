// Regras de docs/beta-firestore-rules.txt e o adaptador de verdade contra o emulador oficial do Firestore (precisa de FIRESTORE_EMULATOR_HOST).
// Sem argumento: confere. Com "monta <pasta>": escreve firestore.rules e firebase.json para o emulador.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const raiz=path.resolve(__dirname,'../..');
if(process.argv[2]==='monta'){const d=process.argv[3];fs.mkdirSync(d,{recursive:true});
 fs.writeFileSync(d+'/firestore.rules',"rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /{col}/{id} {\n      allow read: if col in ['time', 'edicoes'];\n      allow write: if col in ['time', 'edicoes'] && request.auth != null && request.auth.token.email == 'dono@example.com';\n    }\n"+fs.readFileSync(raiz+'/docs/beta-firestore-rules.txt','utf8')+'\n  }\n}\n');
 fs.writeFileSync(d+'/firebase.json',JSON.stringify({firestore:{rules:'firestore.rules'},emulators:{firestore:{port:8099,host:'127.0.0.1'},ui:{enabled:false}}}));process.exit(0);}
const host='http://'+process.env.FIRESTORE_EMULATOR_HOST,projeto='demo-rancho',b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const token=uid=>b64({alg:'none',typ:'JWT'})+'.'+b64({sub:uid,user_id:uid,iss:'https://securetoken.google.com/'+projeto,aud:projeto,iat:1,exp:9999999999,firebase:{sign_in_provider:'google.com',identities:{}}})+'.';
globalThis.crypto=globalThis.crypto||webcrypto;
const {adapter}=require(raiz+'/beta-data.js');
const conta=uid=>adapter({authProvider:async()=>({quem(cb){cb({uid,email:uid+'@example.com',getIdToken:async()=>token(uid)});},pronto:async()=>null}),config:()=>({projectId:projeto}),fetch:(u,o)=>{const p={...o};delete p.credentials;delete p.cache;return fetch(u.replace('https://firestore.googleapis.com',host),p);}});
const doc=(uid,t,o={})=>fetch(host+'/v1/projects/'+projeto+'/databases/(default)/documents/ranchSaves/'+uid,{headers:t?{Authorization:'Bearer '+t}:{},...o});
(async()=>{
 const a=conta('ana'),a2=conta('ana'),b=conta('bia');
 assert.equal(await a.saveGet('ana'),null);const texto=JSON.stringify({r:'ção '.repeat(9000)});
 const u1=await a.savePut(texto,'solana',null,false,'ana');assert(u1);const g=await a2.saveGet('ana');assert.equal(g.text,texto);assert.equal(g.updateTime,u1,'a hora da gravação e a da leitura são a mesma');assert.equal(g.trainer,'solana');
 const u2=await a2.savePut('{"n":2}','piedro',u1);assert.notEqual(u2,u1);
 await assert.rejects(()=>a.savePut('{"velho":1}','piedro',u1),e=>e.code==='conflict');await assert.rejects(()=>a.savePut('{}','',null),e=>e.code==='conflict');assert.equal((await a.saveGet()).text,'{"n":2}');
 assert.equal(await b.saveGet(),null);await b.savePut('{"bia":1}','hajime',null);assert.equal((await a.saveGet()).text,'{"n":2}');
 for(const [quem,t] of [['outra conta',token('bia')],['sem login','']]){assert.equal((await doc('ana',t)).status,403,quem+' leu');assert.equal((await doc('ana',t,{method:'DELETE'})).status,403,quem+' apagou');}
 const bom={version:{integerValue:'1'},gz:{booleanValue:false},trainer:{stringValue:''},updatedAt:{stringValue:'x'},data:{bytesValue:'e30='}};
 const poe=(uid,f)=>doc(uid,'',{method:'PATCH',headers:{Authorization:'Bearer '+token('ana'),'Content-Type':'application/json'},body:JSON.stringify({fields:f})}).then(r=>r.status);
 assert.equal(await poe('ana',bom),200);assert.equal(await poe('bia',bom),403,'gravou na conta alheia');
 for(const f of [{...bom,version:{integerValue:'2'}},{...bom,data:{stringValue:'x'}},{...bom,extra:{stringValue:'x'}},{...bom,trainer:{stringValue:'x'.repeat(21)}},{...bom,data:{bytesValue:Buffer.alloc(900001).toString('base64')}}])assert.equal(await poe('ana',f),403,'aceitou '+Object.keys(f));
 assert.equal((await fetch(host+'/v1/projects/'+projeto+'/databases/(default)/documents/ranchSaves',{headers:{Authorization:'Bearer '+token('ana')}})).status,403,'listou todos');
 console.log('OK: regras e adaptador no Firestore de verdade (emulador): cada conta só lê e grava o seu, e um aparelho nunca escreve por cima do outro.');
})().catch(e=>{console.error(e);process.exitCode=1;});
