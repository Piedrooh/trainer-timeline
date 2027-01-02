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
  const hud = cria('div', 'mj-hud'), folha = cria('dialog', 'pr mj-folha'), topo = cria('div', 'mj-topo'), fecha = cria('button', 'mj-fecha pr-ic p');
  /* o nome da área já é o botão do Mapa da reserva: no celular ele abre a folha, e o mapa passa a abrir de dentro dela */
  let nome = h1.querySelector('.mapa-btn');
  const abreMapa = nome && nome.onclick;
  if (!nome) { nome = cria('button', 'mapa-btn'); nome.type = 'button'; nome.append(...h1.childNodes); h1.append(nome); }
  const falado = nome.querySelector('.mapa-oculto');
  if (falado) falado.textContent = ', abrir áreas e treinador';
  nome.title = 'Áreas e treinador';
  nome.setAttribute('aria-haspopup', 'dialog'); nome.setAttribute('aria-controls', 'mj-folha'); nome.setAttribute('aria-expanded', 'false');
  folha.id = 'mj-folha'; folha.setAttribute('aria-label', 'Áreas e treinador');
  fecha.type = 'button'; fecha.innerHTML = '<i><span class="pr-i fecha"></span></i>'; fecha.setAttribute('aria-label', 'Fechar');
  if (abreMapa) {
    const mapa = cria('button', 'mj-mapa pr-bt um curto'); mapa.type = 'button'; mapa.append(cria('span', 'pr-i mapa'), 'Mapa da reserva');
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

  /* Câmera livre (Bruno, 31/12): dois dedos arrastam o mapa, e um também. A pinça afasta e aproxima a câmera (o zoom é do motor, não do navegador). Não passa das beiradas e não anda.
     box.camLivre avisa o motor para não puxar a câmera enquanto isso; ela volta ao treinador quando ele anda. */
  const mapa = $('.mapa');
  let de = null, base = null, vao = 0, tela = null, pinca = false, arrastou = false, vel = [0, 0], ultimo = [0, 0, 0], embalo = 0;
  const noMapa = e => [...e.touches].filter(t => !t.target.closest('.ops.lista') && (mapa.contains(t.target) || t.target === box || t.target.closest('.mj-volta')));
  const meio = l => [l.reduce((a, t) => a + t.clientX, 0) / l.length, l.reduce((a, t) => a + t.clientY, 0) / l.length];
  const entre = l => l.length > 1 ? Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY) : 0;
  const marca = l => { de = meio(l); base = [box.scrollLeft, box.scrollTop]; vao = entre(l); tela = box.telaMJ(); };
  const poe = (x, y) => { box.scrollLeft = x; box.scrollTop = y; };
  const acaba = () => { cancelAnimationFrame(embalo); embalo = 0; box.camLivre = false; };
  box.addEventListener('touchstart', e => {
    const l = noMapa(e); if (!l.length) return;
    cancelAnimationFrame(embalo); embalo = 0; vel = [0, 0]; if (l.length === 1) arrastou = pinca = false; marca(l); ultimo = [...de, e.timeStamp];
  }, {passive: true});
  box.addEventListener('touchmove', e => {
    const l = noMapa(e); if (!l.length || !de || andando || mapa.querySelector('.corrida')) return;
    const c = meio(l), dt = e.timeStamp - ultimo[2];
    if (!pinca && vao && Math.abs(entre(l) - vao) > 16) { pinca = arrastou = true; marca(l); }
    if (pinca && l.length > 1) {
      const S = Math.max(tela.longe, Math.min(tela.perto, tela.S * entre(l) / vao)), t = tela.longe < tela.perto ? Math.log(S / tela.perto) / Math.log(tela.longe / tela.perto) : 0;
      box.camLivre = true; box.zoomMJ(t, c, [(base[0] + de[0] - tela.OX) / tela.S, (base[1] + de[1] - tela.OY) / tela.S]); return;
    }
    if (!arrastou) { if (Math.hypot(c[0] - de[0], c[1] - de[1]) < 8) return; arrastou = true; marca(l); }
    box.camLivre = true; poe(base[0] + de[0] - c[0], base[1] + de[1] - c[1]);
    if (dt > 0) { vel = [0, 1].map(i => vel[i] * .6 + (ultimo[i] - c[i]) / dt * .4); ultimo = [...c, e.timeStamp]; }
  }, {passive: true});
  const tirou = e => {
    const l = noMapa(e); if (l.length) { marca(l); return; }
    if (!de) return; de = null;
    if (pinca) box.guardaZoomMJ();
    if (pinca || !arrastou || andando || e.timeStamp - ultimo[2] > 60 || Math.hypot(...vel) < .15) { acaba(); return; }
    /* solta com embalo, como a rolagem do celular */
    let x = box.scrollLeft, y = box.scrollTop, t = performance.now();
    const segue = agora => {
      const dt = Math.min(50, Math.max(0, agora - t)), f = Math.exp(-dt / 260); t = agora;
      x += vel[0] * dt; y += vel[1] * dt; vel = [vel[0] * f, vel[1] * f]; poe(x, y);
      if (andando || Math.hypot(...vel) < .03) acaba(); else embalo = requestAnimationFrame(segue);
    };
    embalo = requestAnimationFrame(segue);
  };
  for (const fim of ['touchend', 'touchcancel']) box.addEventListener(fim, tirou, {passive: true});
  /* arrastar curtinho não vale como toque em quem estava embaixo */
  box.addEventListener('click', e => { if (arrastou && e.isTrusted && e.timeStamp - ultimo[2] < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
