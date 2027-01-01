// Gerado por tools/pwa.py — não editar à mão.
// Leve: guarda na instalação só o essencial (páginas, estilos, scripts, fontes e ícones).
// As imagens entram no cache quando a página as usa pela primeira vez e ficam guardadas
// entre versões (tt-img), em vez de baixar o site inteiro de novo a cada atualização.
var CACHE='tt-__VERSION__',IMG='tt-img-1',PMD='tt-pmd-1';
var FILES=__FILES__;
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    // Prioritize app shell, then download the remaining offline pages in small batches.
    var first=FILES.filter(function(p){return p==='./'||p==='index.html'||p==='rancho.html'||/^tt\./.test(p)||p==='app.js';});
    var queue=first.concat(FILES.filter(function(p){return first.indexOf(p)<0;}));
    function batch(){if(!queue.length)return Promise.resolve();return c.addAll(queue.splice(0,4).map(nova)).then(batch);}
    // Só quem tem o conteúdo no nome (tt.1a2b3c4d.js) e as fontes podem vir da cópia de até 10 minutos do navegador.
    // O resto muda sem trocar de nome: confere com o site, senão a versão nova guarda o arquivo velho e fica com ele.
    function nova(p){return /\.[0-9a-f]{8}\.|^fonts\//.test(p)?p:new Request(p,{cache:'no-cache'});}
    return batch();
  }).then(function(){
    // Atualiza apenas o treinador, sem apagar os mapas já baixados.
    return caches.open(IMG).then(function(c){return c.addAll(["img/ranch-logo.webp", "img/reserva/treinador/piedro.png?v=5", "img/reserva/treinador/piedro-land-c3592fd5.png", "img/reserva/treinador/piedro-dive-f962f58b.png", "img/reserva/treinador/piedro-portrait-312290c6.png", "img/reserva/barco/sentado-piedro-8c7ac47f.png", "img/reserva/treinador/hitomi-land-9ea56c9d.png", "img/reserva/treinador/hitomi-portrait-e08da970.png", "img/reserva/treinador/hitomi-gestures-27c1b667.png", "img/reserva/barco/sentado-hitomi-3a62e448.png", "img/reserva/treinador/hajime-land-10cb4fe7.png", "img/reserva/treinador/hajime-portrait-9a00ed36.png", "img/reserva/treinador/hajime-gestures-79d1ff23.png", "img/reserva/barco/sentado-hajime-3c10a381.png"].map(function(n){return new Request(n,{cache:'reload'});}));});}).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('tt-')===0&&k!==CACHE&&k!==IMG&&k!==PMD;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));
});
function rede(req,nome){return fetch(req).then(function(res){if(res.ok){var cp=res.clone();caches.open(nome).then(function(c){c.put(req,cp);});}return res;});}
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var u=new URL(e.request.url);
  if(u.origin!==location.origin)return;
  var rel=u.pathname.slice(new URL(self.registration.scope).pathname.length);
  // O beta usa autenticação e gravação privadas; nunca cachear sua interface pelo SW legado.
  // Sem internet, quem abre o app do beta vê uma página do rancho em vez do erro do navegador.
  if(rel==='beta'||rel.startsWith('beta/')){
    if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(function(){return caches.match('beta-sem-internet.html').then(function(r){return r||Response.error();});}));
    return;
  }
  var page=e.request.mode==='navigate'||rel.slice(-5)==='.html'||rel===''||rel.slice(-1)==='/';
  if(page){
    // páginas: rede primeiro (sempre a versão nova), cache só sem internet
    e.respondWith(fetch(e.request,{cache:'no-cache'}).then(function(res){
      if(res.ok){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(e.request,cp);});}return res;
    }).catch(function(){return caches.match(e.request,{ignoreSearch:true}).then(function(r){return r||caches.match('./index.html');});}));
    return;
  }
  if(FILES.indexOf(rel)>=0){
    e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(function(r){return r||rede(e.request,CACHE);}));
    return;
  }
  if(/^img\//.test(rel)){
    // Content-addressed atlas files and versioned ranch scenery are immutable per URL.
    // Other images still use stale-while-revalidate, so edits without version changes arrive.
    var immutable=/^img\/reserva\/(?:treinador|barco)\/[^/]+-[0-9a-f]{8}\.png$/.test(rel)||/^img\/reserva\/(?:thumbs|cena)\/[^/]+-[0-9a-f]{8}\.webp$/.test(rel)||/^img\/reserva\/a\/atlas\/[^/]+-[0-9a-f]{8}\.png$/.test(rel)||/^img\/reserva\/som\/amb\/trechos\/[^/]+-[0-9a-f]{6}-\d+\.mp3$/.test(rel)||
      /^img\/reserva\/(?:o\/[^/]+|[^/]+)\.png$/.test(rel)&&/^[0-9a-f]{8}$/.test(u.searchParams.get('v')||'');
    if(immutable){e.respondWith(caches.open(IMG).then(function(c){return c.match(e.request).then(function(r){return r||rede(e.request,IMG);});}));return;}

    // imagens: do cache na hora; se o arquivo mudou, a cópia nova entra para a próxima visita
    e.respondWith(caches.open(IMG).then(function(c){return c.match(e.request).then(function(r){
      var nova=fetch(e.request).then(function(res){if(res.ok)c.put(e.request,res.clone());return res;}).catch(function(){return r||Response.error();});
      if(r){e.waitUntil(nova.catch(function(){}));return r;}return nova;});}));
    return;
  }
  e.respondWith(rede(e.request,CACHE).catch(function(){return caches.match(e.request,{ignoreSearch:true}).then(function(r){return r||Response.error();});}));
});
