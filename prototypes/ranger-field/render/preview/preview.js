/* Página de prova da FIELD-A. Liga o renderer a um passeio simulado (passeio.js); nada aqui é motor de jogo. */
import {chooseZoom, createCamera, createFieldRenderer, followCamera, viewSize} from '../index.js';
import {TRECHOS, createPasseio} from './passeio.js';

const $ = (id) => document.getElementById(id), tela = $('tela'), marcas = $('marcas'), palco = $('palco');

async function carrega() {
  const pronto = globalThis.CAMPO_DADOS;                     /* só no arquivo único */
  const json = async (p) => { const r = await fetch(new URL(p, import.meta.url)); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
  const [map, atlas] = pronto ? [pronto.map, pronto.atlas] : await Promise.all([json('../fixtures/campo-prova.json'), json('../assets/atlas.json')]);
  const image = new Image(); image.src = pronto ? pronto.image : new URL('../assets/atlas.png', import.meta.url).href;
  await image.decode();
  return {map, atlas, image};
}

const PLANOS = [['ground', 'Chão'], ['shade', 'Sombras'], ['face', 'Paredão'], ['surface', 'Tampo e escada'], ['strip', 'Grama alta'], ['object', 'Objetos'], ['actor', 'Personagens'], ['foreground', 'Primeiro plano']];

function inicia({map, atlas, image}) {
  const passeio = createPasseio(map), renderer = createFieldRenderer({canvas: tela, map, atlas, image});
  const some = new Set(); let camera = createCamera(), ajuste = 0, pe = false, antes = 0, tempo = 0, conta = 0;
  const teclas = new Set(); let dedo = null;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const limpa = () => { teclas.clear(); dedo = null; $('manche').hidden = true; };
  function mede() {
    const r = palco.getBoundingClientRect(), d = devicePixelRatio || 1, w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    for (const c of [tela, marcas]) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.style.width = w / d + 'px'; c.style.height = h / d + 'px'; }
    const z = chooseZoom(w, h, map); camera.zoom = Math.max(1, z + ajuste); $('zoom').textContent = camera.zoom + 'x';
  }
  function entrada() {
    if (dedo) return {dx: dedo.dx, dy: dedo.dy};
    const k = (...n) => n.some((q) => teclas.has(q));
    return {dx: k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), dy: k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW')};
  }
  function botoes() {
    $('modo-auto').setAttribute('aria-pressed', passeio.auto); $('modo-eu').setAttribute('aria-pressed', !passeio.auto);
    for (const b of $('trechos').children) b.setAttribute('aria-pressed', passeio.auto && b.dataset.t === passeio.trecho);
  }
  function desenhaMarcas(info) {
    const g = marcas.getContext('2d'), z = info.zoom; g.clearRect(0, 0, marcas.width, marcas.height);
    if (!pe) return;
    const X = (x) => (x - info.view.x) * z - info.sub.x, Y = (y) => (y - info.view.y) * z - info.sub.y;
    g.font = `700 ${Math.max(13, z * 5)}px "Trebuchet MS",sans-serif`; g.textAlign = 'center'; g.lineWidth = Math.max(3, z);
    info.list.filter((q) => q.kind === 'actor' || q.kind === 'object' && /fachada|tronco|muro|pedra|placa/.test(q.id)).forEach((q, n) => {
      const o = q.kind === 'actor' ? q.foot : map.objects.find((m) => m.id === q.id.split(':')[0]), x = X(o.x), y = Y(o.y), cor = q.kind === 'actor' ? '#ffdf7c' : '#f7efd9';
      g.fillStyle = cor; g.fillRect(x - 6 * z, y - z / 2, 12 * z, z); g.fillRect(x - z / 2, y - 3 * z, z, 6 * z);
      g.strokeStyle = '#102e26'; g.strokeText(n + 1, x, y + 9 * z); g.fillText(n + 1, x, y + 9 * z);
    });
  }
  function quadro(agora) {
    requestAnimationFrame(quadro);
    if (document.hidden) { antes = 0; return; }
    const dt = antes ? Math.min(.1, (agora - antes) / 1000) : 0; antes = agora; tempo += dt * 1000;
    const era = passeio.auto + passeio.trecho;
    passeio.tick(dt, entrada()); if (era !== passeio.auto + passeio.trecho) botoes();
    const view = viewSize(tela.width, tela.height, camera.zoom);
    camera = followCamera(camera, passeio.foco(), dt, view, map);
    const info = renderer.render(passeio.estado(camera), {time: tempo, skip: some.size ? (q) => some.has(q.kind) : null});
    desenhaMarcas(info);
    if (++conta % 20 === 1 && $('planos').open) $('conta').textContent = `${info.list.length} peças em ordem, ${info.draws} desenhos neste quadro`;
  }

  $('trechos').innerHTML = TRECHOS.map(([t, n]) => `<button type="button" data-t="${t}" aria-pressed="false">${n}</button>`).join('');
  $('trechos').onclick = (e) => { const t = e.target.dataset.t; if (t) { passeio.vaiPara(t); camera = createCamera({zoom: camera.zoom}); botoes(); } };
  $('lista-planos').innerHTML = PLANOS.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="true">${n}</button>`).join('') + '<button type="button" id="ver-pe" aria-pressed="false">Pé e ordem</button>';
  $('lista-planos').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'ver-pe') { pe = !pe; b.setAttribute('aria-pressed', pe); return; }
    const k = b.dataset.k; if (!some.delete(k)) some.add(k); b.setAttribute('aria-pressed', !some.has(k));
  };
  $('modo-auto').onclick = () => { if (!passeio.auto) { passeio.auto = true; camera = createCamera({zoom: camera.zoom}); } botoes(); };
  $('modo-eu').onclick = () => { passeio.auto = false; botoes(); tela.focus({preventScroll: true}); };
  $('pular').onclick = () => passeio.pula();
  $('mais').onclick = () => { if (camera.zoom < 12) ajuste++; mede(); };
  $('menos').onclick = () => { if (camera.zoom > 1) ajuste--; mede(); };

  const DIR = /^(Arrow(Up|Down|Left|Right)|Key[WASD])$/;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (DIR.test(e.code)) { teclas.add(e.code); e.preventDefault(); } else if (e.code === 'Space' && !e.target.closest('button,summary')) { passeio.pula(); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => teclas.delete(e.code));
  addEventListener('blur', limpa); document.addEventListener('visibilitychange', limpa);

  palco.addEventListener('pointerdown', (e) => {
    if (dedo || e.button) return;
    const r = palco.getBoundingClientRect(); dedo = {id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0}; try { palco.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
    const m = $('manche'); m.hidden = false; m.style.left = e.clientX - r.left + 'px'; m.style.top = e.clientY - r.top + 'px'; m.firstElementChild.style.transform = ''; tela.focus({preventScroll: true});
  });
  palco.addEventListener('pointermove', (e) => {
    if (!dedo || e.pointerId !== dedo.id) return;
    let x = (e.clientX - dedo.x) / 42, y = (e.clientY - dedo.y) / 42; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; }
    dedo.dx = n > .25 ? x : 0; dedo.dy = n > .25 ? y : 0; $('manche').firstElementChild.style.transform = `translate(${x * 42}px,${y * 42}px)`;
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) palco.addEventListener(t, (e) => { if (dedo && e.pointerId === dedo.id) { dedo = null; $('manche').hidden = true; } });

  new ResizeObserver(mede).observe(palco); mede();
  if (calmo) passeio.auto = false;                            /* quem pede menos movimento começa parado */
  botoes(); $('aviso').textContent = ''; requestAnimationFrame(quadro);
}

carrega().then(inicia).catch((e) => { $('aviso').textContent = 'Não consegui abrir o campo. Recarregue a página.'; console.error(e); });
