(function(){
  var base=document.currentScript.src.replace(/app\.js(\?.*)?$/,'');
  if('serviceWorker' in navigator){
    // quando sai versão nova do site, recarrega uma vez para não misturar página nova com estilo antigo.
    // No rancho isso cortava o jogo no meio (várias publicações por dia): lá aparece um aviso, e quem joga escolhe a hora.
    // O descanso de tela não tem quem toque no botão, então segue recarregando sozinho.
    var jogando=/(^|\/)rancho(\.html)?$/.test(location.pathname)&&!/[?&]descanso\b/.test(location.search);
    var hadCtrl=!!navigator.serviceWorker.controller,reloaded=false;
    navigator.serviceWorker.addEventListener('controllerchange',function(){if(!hadCtrl||reloaded)return;reloaded=true;if(jogando)toast('Versão nova disponível','Atualizar',function(){location.reload();});else location.reload();});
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
  // com acao, o aviso fica até alguém tocar no botão ou fechar
  function toast(t,acao,faz){var d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);
    if(!acao){setTimeout(function(){d.remove();},4000);return;}
    d.setAttribute('role','status');d.style.cssText='display:flex;align-items:center;gap:10px;padding:6px 6px 6px 18px;width:max-content;box-sizing:border-box';
    [[acao,acao,faz,'background:#ffb510;color:#3a2a00;padding:0 18px'],['×','Fechar aviso',function(){d.remove();},'background:none;color:#fff;font-size:22px;width:44px;padding:0']].forEach(function(q){
      var b=document.createElement('button');b.type='button';b.textContent=q[0];b.setAttribute('aria-label',q[1]);b.style.cssText='border:0;border-radius:12px;min-height:44px;font:inherit;cursor:pointer;flex:none;'+q[3];b.addEventListener('click',q[2]);d.appendChild(b);});}
})();
