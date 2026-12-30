// A seleção continua sob controle do jogo, inclusive nas travessias a pé.
(() => {
  if (document.documentElement.classList.contains('descanso')) return;
  const lista = document.querySelector('.areas .irs');
  const mais = document.querySelector('.areas .mais');
  const botoes = Array.from(lista.querySelectorAll('.ir'));
  const horizontal = matchMedia('(max-width: 949px)');
  function paginar() {
    const fim = lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 2;
    mais.disabled = lista.scrollHeight <= lista.clientHeight;
    mais.textContent = fim ? 'Voltar ao início' : 'Mais áreas';
    mais.classList.toggle('fim', fim);
  }
  mais.onclick = () => {
    lista.scrollTop = mais.classList.contains('fim') ? 0 : lista.scrollTop + lista.clientHeight - 55;
  };
  function atualizar() {
    const ativo = botoes.find(b => b.getAttribute('aria-pressed') === 'true');
    if (!ativo) return;
    document.querySelector('.comandos h1 span').textContent = ativo.textContent;
    document.querySelector('.titulo-areas small').textContent =
      String(botoes.indexOf(ativo) + 1).padStart(2, '0') + ' / ' + botoes.length;
    const item = ativo.getBoundingClientRect(), caixa = lista.getBoundingClientRect();
    if (horizontal.matches) {
      if (item.left < caixa.left + 6 || item.right > caixa.right - 6)
        lista.scrollLeft += item.left - caixa.left - 18;
    } else if (item.top < caixa.top + 6 || item.bottom > caixa.bottom - 6) {
      lista.scrollTop += item.top - caixa.top - 6;
    }
    paginar();
  }
  new MutationObserver(atualizar).observe(lista, {subtree:true, attributeFilter:['aria-pressed']});
  lista.addEventListener('scroll', paginar, {passive:true});
  new ResizeObserver(atualizar).observe(lista);
  atualizar();
})();
