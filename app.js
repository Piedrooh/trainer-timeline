(function(){
  var base=document.currentScript.src.replace(/app\.js(\?.*)?$/,'');
  if('serviceWorker' in navigator){
    // quando sai versão nova do site, recarrega uma vez para não misturar página nova com estilo antigo
    var hadCtrl=!!navigator.serviceWorker.controller,reloaded=false;
    navigator.serviceWorker.addEventListener('controllerchange',function(){if(hadCtrl&&!reloaded){reloaded=true;location.reload();}});
    window.addEventListener('load',function(){
      navigator.serviceWorker.register(base+'sw.js',{scope:base}).then(function(reg){
        if(!localStorage.getItem('tt-offline-ok')){
          navigator.serviceWorker.ready.then(function(){
            localStorage.setItem('tt-offline-ok','1');
            toast('PRONTO PARA USAR SEM INTERNET');
          });
        }
      }).catch(function(){});
    });
  }
  var standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  var btn=document.createElement('button');
  btn.className='install';btn.type='button';btn.textContent='INSTALAR APP';btn.hidden=true;
  var top=document.querySelector('.top');if(top&&!standalone)top.appendChild(btn);
  var ev=null;
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e;btn.hidden=false;});
  btn.addEventListener('click',function(){
    if(ev){ev.prompt();ev.userChoice.then(function(){ev=null;btn.hidden=true;});}
    else toast('NO MENU DO NAVEGADOR, TOQUE EM "ADICIONAR À TELA INICIAL"');
  });
  window.addEventListener('appinstalled',function(){btn.hidden=true;toast('APP INSTALADO');});
  if(/iphone|ipad|ipod/i.test(navigator.userAgent)&&!standalone)btn.hidden=false;
  function toast(t){var d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(function(){d.remove();},4000);}
})();
