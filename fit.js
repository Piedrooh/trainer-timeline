(function(){function fit(){document.querySelectorAll('.fit').forEach(function(f){var w=+f.dataset.w,h=+f.dataset.h,s=Math.min(1,f.clientWidth/w);var i=f.firstElementChild;i.style.transform='scale('+s+')';f.style.height=(h*s)+'px';});}
window.addEventListener('resize',fit);fit();if(document.fonts)document.fonts.ready.then(fit);})();
