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

/* Modo jogo (PR-010, a partir do protótipo do Bruno): no celular o mapa cobre a tela e as peças que já existem flutuam por cima.
   Só muda peças de lugar; não conhece o motor. A classe modo-jogo é posta no <head> do rancho.html (tools/page_bundles.py). */
(() => {
  if (!document.documentElement.classList.contains('modo-jogo')) return;
  const $ = s => document.querySelector('.reserva ' + s), cria = (t, c) => Object.assign(document.createElement(t), {className: c});
  const box = $('.mapa-box'), comandos = $('.comandos'), h1 = $('.comandos h1');
  const hud = cria('div', 'mj-hud'), folha = cria('dialog', 'mj-folha'), topo = cria('div', 'mj-topo'), fecha = cria('button', 'mj-fecha');
  /* o nome da área já é o botão do Mapa da reserva: no celular ele abre a folha, e o mapa passa a abrir de dentro dela */
  let nome = h1.querySelector('.mapa-btn');
  const abreMapa = nome && nome.onclick;
  if (!nome) { nome = cria('button', 'mapa-btn'); nome.type = 'button'; nome.append(...h1.childNodes); h1.append(nome); }
  const falado = nome.querySelector('.mapa-oculto');
  if (falado) falado.textContent = ', abrir áreas e treinador';
  nome.title = 'Áreas e treinador';
  nome.setAttribute('aria-haspopup', 'dialog'); nome.setAttribute('aria-controls', 'mj-folha'); nome.setAttribute('aria-expanded', 'false');
  folha.id = 'mj-folha'; folha.setAttribute('aria-label', 'Áreas e treinador');
  fecha.type = 'button'; fecha.textContent = '×'; fecha.setAttribute('aria-label', 'Fechar');
  if (abreMapa) {
    const mapa = cria('button', 'mj-mapa'); mapa.type = 'button'; mapa.textContent = 'Mapa da reserva';
    mapa.onclick = () => { folha.close(); abreMapa.call(nome); };
    $('.titulo-areas').append(mapa);
  }
  topo.append(...[$('.voltar'), $('.top .install'), fecha].filter(Boolean));
  folha.append(topo, $('.areas'), $('.eus'), $('.creditos'));
  hud.append(comandos); box.append(hud, folha);
  nome.onclick = () => { folha.showModal(); folha.scrollTop = 0; nome.setAttribute('aria-expanded', 'true'); fecha.focus({preventScroll: true}); };
  fecha.onclick = () => folha.close();
  folha.addEventListener('close', () => { if (!document.querySelector('#rancho-mapa[open]')) nome.setAttribute('aria-expanded', 'false'); });
  folha.addEventListener('click', e => {
    const r = folha.getBoundingClientRect(), fora = e.target === folha && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (fora || e.target.closest('.ir')) folha.close();
  });
})();
