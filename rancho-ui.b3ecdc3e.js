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
   Só muda peças de lugar e põe o joystick; não conhece o motor. A classe modo-jogo é posta no <head> do rancho.html (tools/page_bundles.py). */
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

  /* Joystick (Bruno, 31/12): aperta as setas do teclado, em 8 direções. Velocidade, colisão, trilhas e lancha são as mesmas do jogo. */
  const RAIO = 34, MORTO = 9, SETA = {l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown'}, RUMO = ['r', 'rd', 'd', 'ld', 'l', 'lu', 'u', 'ru'];
  let andando = false;
  function joystick(pai) {
    const el = cria('div', 'mj-joy'), botao = cria('i', '');
    let dedo = null, passa = null, x0 = 0, y0 = 0, rumo = '', relogio = 0;
    el.setAttribute('aria-hidden', 'true'); el.append(botao); pai.append(el);
    const tecla = (tipo, k, repeat) => el.dispatchEvent(new KeyboardEvent(tipo, {code: SETA[k], key: SETA[k], repeat, bubbles: true, cancelable: true}));
    const vira = novo => {
      for (const k of rumo) if (!novo.includes(k)) tecla('keyup', k, false);
      for (const k of novo) if (!rumo.includes(k)) tecla('keydown', k, false);
      rumo = novo;
    };
    const solta = () => { clearInterval(relogio); vira(''); dedo = passa = null; andando = false; botao.style.transform = ''; el.classList.remove('on'); };
    /* como a tecla segurada, repete: trocar de mapa ou fechar um painel não larga quem ainda está com o dedo */
    const repete = () => { if (!el.isConnected || !el.getClientRects().length || document.hidden) solta(); else for (const k of rumo) tecla('keydown', k, true); };
    const move = (x, y) => {
      const r = el.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, d = Math.hypot(dx, dy), f = d > RAIO ? RAIO / d : 1;
      botao.style.transform = `translate(${(dx * f).toFixed(1)}px,${(dy * f).toFixed(1)}px)`;
      vira(d < MORTO ? '' : RUMO[Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8 & 7]);
    };
    const pega = (id, x, y) => {
      dedo = id; x0 = x; y0 = y;
      /* uma plaquinha aberta ali ganha o toque */
      passa = pai === hud && [...box.querySelectorAll('.acoes button,.acoes [role=button]')].find(b => { const r = b.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }) || null;
      if (passa) return;
      andando = true; box.camLivre = false; el.classList.add('on'); relogio = setInterval(repete, 100); move(x, y);
    };
    const larga = (x, y) => { const b = passa; solta(); if (b && b.isConnected && Math.hypot(x - x0, y - y0) < 12) b.click(); };
    const meu = e => [...e.changedTouches].find(t => t.identifier === dedo);
    el.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; if (dedo === null) pega(t.identifier, t.clientX, t.clientY); }, {passive: false});
    el.addEventListener('touchmove', e => { e.preventDefault(); const t = meu(e); if (t && !passa) move(t.clientX, t.clientY); }, {passive: false});
    el.addEventListener('touchend', e => { e.preventDefault(); const t = meu(e); if (t) larga(t.clientX, t.clientY); }, {passive: false});
    el.addEventListener('touchcancel', e => { if (meu(e)) solta(); });
    /* mouse, para ver no computador com ?modo-jogo */
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && dedo === null) { el.setPointerCapture(e.pointerId); pega('mouse', e.clientX, e.clientY); } });
    el.addEventListener('pointermove', e => { if (dedo === 'mouse' && !passa) move(e.clientX, e.clientY); });
    el.addEventListener('pointerup', e => { if (dedo === 'mouse') larga(e.clientX, e.clientY); });
    el.addEventListener('pointercancel', () => { if (dedo === 'mouse') solta(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('blur', solta);
  }
  joystick(hud);
  /* a expedição é uma tela por cima de tudo: ganha o seu */
  new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.classList && n.classList.contains('explora')) joystick(n); }).observe(document.body, {childList: true});

  /* Câmera livre: quem arrasta é o próprio navegador (touch-action no estilo). Aqui só avisa o motor para não puxar o mapa enquanto o dedo está nele. */
  box.addEventListener('touchmove', e => { if (!andando && !e.target.closest('.mj-joy,.mj-folha')) box.camLivre = true; }, {passive: true});
  for (const fim of ['touchend', 'touchcancel']) box.addEventListener(fim, e => { if (!e.touches.length) box.camLivre = false; }, {passive: true});
})();
