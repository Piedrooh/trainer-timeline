// Gerado por tools/pwa.py — não editar à mão.
var CACHE='tt-__VERSION__';
var FILES=__FILES__;
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(FILES);}).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('tt-')===0&&k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var u=new URL(e.request.url);
  if(u.origin!==location.origin)return;
  var rel=u.pathname.slice(new URL(self.registration.scope).pathname.length);
  var known=FILES.indexOf(rel)>=0;
  var page=e.request.mode==='navigate'||rel.slice(-5)==='.html'||rel===''||rel.slice(-1)==='/';
  if(known&&!page){
    e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(function(r){return r||fetch(e.request);}));
    return;
  }
  // fora da lista (ex.: prévias): rede primeiro, cache só se estiver sem internet
  e.respondWith(fetch(e.request,page?{cache:'no-cache'}:{}).then(function(res){
    if(res.ok){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(e.request,cp);});}
    return res;
  }).catch(function(){
    return caches.match(e.request,{ignoreSearch:true}).then(function(r){
      return r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error());
    });
  }));
});
