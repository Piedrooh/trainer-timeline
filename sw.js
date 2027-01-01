// Gerado por tools/pwa.py — não editar à mão.
// Leve: guarda na instalação só o essencial (páginas, estilos, scripts, fontes e ícones).
// As imagens entram no cache quando a página as usa pela primeira vez e ficam guardadas
// entre versões (tt-img), em vez de baixar o site inteiro de novo a cada atualização.
var CACHE='tt-b888db9b31',IMG='tt-img-1',PMD='tt-pmd-1';
var FILES=[
"./",
"app.js",
"ataques.json",
"avulsas.json",
"beta-data.js",
"beta-ranch-ui.css",
"beta-sem-internet.html",
"dojo/arena.html",
"dojo/data.json",
"dojo/entrada.js",
"dojo/fx.json",
"dojo/tela.js",
"dojo/treino-regras.js",
"equipes.json",
"especies.json",
"evolucoes.json",
"expedicoes/aptidoes.json",
"expedicoes/catalogo.json",
"expedicoes/expedicoes.css",
"expedicoes/expedicoes.js",
"expedicoes/explorar.css",
"expedicoes/explorar.js",
"fb.js",
"ficha/ficha.css",
"ficha/ficha.js",
"ficha/retratos.json",
"fit.js",
"fonts/Lora-OFL.txt",
"fonts/MPLUS-OFL.txt",
"fonts/lora-latin-600-italic.woff2",
"fonts/lora-latin-700-normal.woff2",
"fonts/m-plus-rounded-1c-latin-500-normal.woff2",
"fonts/m-plus-rounded-1c-latin-700-normal.woff2",
"fonts/m-plus-rounded-1c-latin-800-normal.woff2",
"fonts/nunito-latin-400-normal.woff2",
"fonts/nunito-latin-700-normal.woff2",
"fonts/nunito-latin-800-normal.woff2",
"fonts/nunito-latin-ext-400-normal.woff2",
"fonts/nunito-latin-ext-700-normal.woff2",
"fonts/nunito-latin-ext-800-normal.woff2",
"fonts/press-start-2p-latin-ext.woff2",
"fonts/press-start-2p-latin.woff2",
"fonts/saira-latin-800-italic.woff2",
"golpes.json",
"icons/apple-touch-icon.png",
"icons/favicon-64.png",
"icons/icon-192.png",
"icons/icon-512.png",
"icons/maskable-512.png",
"index.html",
"jornada.css",
"manifest.webmanifest",
"mapa-reserva/mapa.css",
"mapa-reserva/mapa.js",
"rancho-ui.1d710040.css",
"rancho-ui.deaf59e5.js",
"rancho.html",
"regiao/alola.html",
"regiao/champions.html",
"regiao/galar.html",
"regiao/go-30.html",
"regiao/go.html",
"regiao/hisui.html",
"regiao/hoenn.html",
"regiao/johto.html",
"regiao/kalos.html",
"regiao/kanto.html",
"regiao/lumiose.html",
"regiao/paldea-scarlet.html",
"regiao/paldea-violet.html",
"regiao/piedro.html",
"regiao/sinnoh.html",
"regiao/unova-white-2.html",
"regiao/unova-white.html",
"torneio.json",
"trainer-sprites.7194e7f6.js",
"trainer-sprites.7d4d64e5.js",
"trainer-sprites.af1e7dd9.js",
"trainer-sprites.c9952e48.js",
"tt.01631fc6.ranch.js",
"tt.6c0641b4.home.js",
"tt.86392267.css",
"tt.e3900a39.card.js",
"velocidade.json"
];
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
