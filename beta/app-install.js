/* Opção de baixar o app no beta (pedido do Bruno, 31/12): instala o PokéRanch, que abre em beta/, e não a página original.
   Onde o navegador oferece a instalação, o botão abre a janela dele; nos outros, mostra os passos daquele aparelho. */
(()=>{'use strict';
const buttons=[...document.querySelectorAll('.get-app')],dialog=document.getElementById('app-dialog'),steps=document.getElementById('app-steps');
if(!buttons.length||!dialog||!steps)return;
const mode=matchMedia('(display-mode: standalone)');
let ask=null,done=false;
const show=()=>{const inside=done||mode.matches||navigator.standalone===true;buttons.forEach(b=>{b.hidden=inside;});};
const ua=navigator.userAgent,ios=/iphone|ipad|ipod/i.test(ua)||/macintosh/i.test(ua)&&navigator.maxTouchPoints>1;
function guide(){
 if(ios)return ['Toque em Compartilhar, no navegador','Escolha Adicionar à Tela de Início','Toque em Adicionar'];
 if(/android/i.test(ua))return ['Abra o menu do navegador','Toque em Instalar app ou Adicionar à tela inicial'];
 if(/firefox|opr\//i.test(ua))return ['Abra esta página no Chrome ou no Edge','Toque em Baixar o app'];
 if(/safari/i.test(ua)&&!/chrome|chromium|edg/i.test(ua))return ['Abra o menu Arquivo','Escolha Adicionar ao Dock'];
 return ['Abra o menu do navegador','Escolha Instalar PokéRanch'];
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;show();});
addEventListener('appinstalled',()=>{done=true;ask=null;show();if(dialog.open)dialog.close();});
mode.addEventListener?.('change',show);
buttons.forEach(b=>b.addEventListener('click',async()=>{
 const menu=document.getElementById('account-menu');if(menu)menu.open=false;
 if(ask){
  const e=ask,t=performance.now();ask=null;
  // Recusa em menos de meio segundo é o navegador que não abriu a janela dele, não a pessoa: mostra os passos.
  try{const r=await e.prompt()||await e.userChoice;if(r?.outcome!=='dismissed'||performance.now()-t>500)return;}catch{}
 }
 steps.replaceChildren(...guide().map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
 dialog.showModal();
}));
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
show();
})();
