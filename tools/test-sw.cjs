/* O sw.js de verdade com uma rede e um guardado de mentira: página nova nunca roda com script velho, rede travada não segura a abertura, e imagem que falha não segura a versão nova. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{createHash}=require('node:crypto');
const raiz=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(raiz,'sw.js'),'utf8'),O='https://x.test/tt/';
class Req{constructor(u,o={}){this.url=new URL(u.url||u,O).href;this.method='GET';this.mode=o.mode||u.mode||'no-cors';}}
class Res{constructor(t,ok=true){this.t=t;this.ok=ok;}clone(){return new Res(this.t,this.ok);}static error(){return new Res('erro',false);}}
function monta(rede){const lojas=new Map(),ouve={},tempos=[],chave=(r,q)=>{const u=new URL(r.url||r,O);if(q&&q.ignoreSearch)u.search='';return u.href;};
 const loja=n=>{if(!lojas.has(n))lojas.set(n,new Map());const m=lojas.get(n);return {put:async(r,v)=>{m.set(chave(r),v);},match:async(r,q)=>{for(const [k,v] of m)if((q&&q.ignoreSearch?k.split('?')[0]:k)===chave(r,q))return v.clone();},add:async r=>{const v=await rede(new Req(r));if(!v.ok)throw Error('falhou');m.set(chave(r),v);},addAll:async function(l){for(const r of l)await this.add(r);}};};
 const caches={open:async n=>loja(n),keys:async()=>[...lojas.keys()],delete:async n=>lojas.delete(n),match:async(r,q)=>{for(const n of lojas.keys()){const v=await loja(n).match(r,q);if(v)return v;}}};
 const c=vm.createContext({URL,Promise,JSON,Request:Req,Response:Res,caches,location:new URL(O),setTimeout:(f,ms)=>{tempos.push([f,ms]);return tempos.length;},clearTimeout:i=>{if(tempos[i-1])tempos[i-1][0]=()=>{};},fetch:r=>rede(new Req(r)),self:{registration:{scope:O},addEventListener:(e,f)=>{ouve[e]=f;},skipWaiting:async()=>{},clients:{claim:async()=>{}}}});
 vm.runInContext(src,c);
 return {lojas,tempos,instala:async()=>{let p;ouve.install({waitUntil:x=>{p=x;}});await p;},pede:(u,mode)=>{let p=null;ouve.fetch({request:new Req(u,{mode}),respondWith:x=>{p=x;},waitUntil(){}});return p;}};}
const calma=()=>new Promise(f=>setImmediate(f)),md5=p=>createHash('md5').update(fs.readFileSync(path.join(raiz,p))).digest('hex').slice(0,8);
(async()=>{
 let versao='velho',modo='';const pedidos=[],rede=async r=>{const u=new URL(r.url);pedidos.push(u.pathname+u.search);if(modo==='fora')throw Error('sem rede');if(modo==='trava')return new Promise(()=>{});if(modo==='sem-imagem'&&/\/img\//.test(u.pathname))return new Res('',false);return new Res(versao+' '+u.pathname);};
 const S=monta(rede);await S.instala();
 // as marcas da lista batem com os arquivos e com o que as páginas pedem
 const h=fs.readFileSync(path.join(raiz,'rancho.html'),'utf8'),refs=[...h.matchAll(/(?:src|href)="((?:[a-z-]+\/)?[a-z-]+\.(?:js|css))\?v=([0-9a-f]{8})"/g)];assert(refs.length>=10,'poucas marcas '+refs.length);assert(!/src="(?:app|beta-data)\.js"/.test(h));
 versao='novo';pedidos.length=0;
 for(const [,p,v] of refs){const r=await S.pede(p+'?v='+v);assert.match(r.t,/^velho/,p+' desta versão vem do guardado');}assert.equal(pedidos.length,0);
 assert.match((await S.pede('ficha/ficha.js?v=00000000')).t,/^novo/,'página nova: script novo, da rede');
 modo='fora';assert.match((await S.pede('ficha/ficha.js?v=00000000')).t,/^velho/,'sem rede, o que houver');assert.match((await S.pede('rancho.html','navigate')).t,/^velho/);assert.match((await S.pede('rancho.html?beta=1#lago','navigate')).t,/^velho/);modo='';
 assert.match((await S.pede('rancho.html','navigate')).t,/^novo/,'rede primeiro');
 // rede travada: 4 segundos e abre a guardada
 modo='trava';{let r=null;const p=S.pede('index.html','navigate').then(x=>{r=x;});await calma();assert.equal(r,null);const t=S.tempos.at(-1);assert.equal(t[1],4000);t[0]();await p;assert.match(r.t,/index\.html/);}
 // resposta que chega depois da guardada não entra no lugar dela
 {const T=monta(rede);modo='';versao='velho';await T.instala();let solta;const U=monta(r=>solta===undefined&&/regiao\/kanto/.test(r.url)&&U.pronto?new Promise(f=>{solta=()=>f(new Res('tarde'));}):rede(r));await U.instala();U.pronto=1;const p=U.pede('regiao/kanto.html','navigate');await calma();U.tempos.at(-1)[0]();assert.match((await p).t,/^velho/);solta();await calma();await calma();solta=0;modo='fora';assert.match((await U.pede('regiao/kanto.html','navigate')).t,/^velho/);modo='';}
 // imagem que falha não impede a versão nova; a que já está guardada com o conteúdo no nome não baixa de novo
 {modo='sem-imagem';const U=monta(rede);await U.instala();modo='';pedidos.length=0;await U.instala();assert(pedidos.some(p=>/piedro-land-/.test(p)));pedidos.length=0;await U.instala();assert(!pedidos.some(p=>/piedro-land-/.test(p)),'baixou de novo');assert(pedidos.some(p=>/piedro\.png/.test(p)));}
 // beta: sempre da rede; sem ela, ou travada por 6 segundos, a página "Sem internet"
 modo='';versao='novo';assert.match((await S.pede('beta/','navigate')).t,/^novo \/tt\/beta\//);modo='fora';assert.match((await S.pede('beta/?card=a','navigate')).t,/beta-sem-internet/);
 modo='trava';{let r=null;const p=S.pede('beta/','navigate').then(x=>{r=x;});await calma();assert.equal(r,null);const t=S.tempos.at(-1);assert.equal(t[1],6000);t[0]();await p;assert.match(r.t,/beta-sem-internet/);}modo='';
 assert.equal(S.pede('beta/app.js'),null,'o beta não passa pelo guardado');
 console.log('OK: '+refs.length+' arquivos com a marca certa, script novo com página nova, rede travada abre a guardada, imagem não segura a versão.');
})().catch(e=>{console.error(e);process.exit(1);});
