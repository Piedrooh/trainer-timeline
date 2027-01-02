/* A prévia: tela, controles e folhas no padrão Pokémon HOME (ui/pr-ui.css). Nada aqui fala com conta, save ou Firebase. */
import {criaCampo, criaTela, RAIO} from './motor.js';
import {criaGuia, ROTEIROS} from './percurso.js';
import {desenhaMalha, pecas} from './malha.js';

const TEXTO = {
  pier: ['Píer', 'Daqui o barco leva de volta.'], sede: ['Sede', 'Disponível para futuras missões. Ainda sem interior.'], 'porta-fechada': ['Porta fechada', 'Ninguém atende.'],
  placa: ['Placa', 'Estação de pesquisa.'], pesquisa: ['Mesa de pesquisa', 'Lugar reservado para a pesquisa.'], movel: ['Estação', 'Equipamento de pesquisa.'],
  achados: ['Armário de achados', 'Ainda vazio.'], achado: ['Chão remexido', 'Lugar reservado para um achado.'], descoberta: ['Beira do poço', 'Lugar reservado para a descoberta opcional.'],
  'ancora-npc': ['Âncora de NPC', ''], 'ancora-missao': ['Âncora de missão', ''],
};
const ZOOMS = [190, 260, 150], LUGAR = {estacao: 'Estação de pesquisa', toca: 'Interior da toca'}, GUARDA = 'previa-ilha-das-mares';

export function iniciaPagina({modulos, mundo, planos, areas, imagens, raiz = document}) {
  const $ = (s) => raiz.querySelector(s), canvas = $('#campo'), ctx = canvas.getContext('2d');
  const op = {malha: false, ancoras: false, fps: false}, tecla = new Set(), joy = {x: 0, y: 0, id: null};
  let jogando = false, zoom = 1, perto = 0, guia = null, eventos = [], antes = 0, veu = 0, corte = true, painel = null, alvo = null, tempos = [], malhas = new Map(), ultimo = 0;

  const guardado = () => { try { return JSON.parse(sessionStorage.getItem(GUARDA)); } catch { return null; } };
  const campo = criaCampo({modulos, mundo, planos, inicio: guardado()}), tela = criaTela({modulos, campo, canvas, imagens});

  function mede() {
    const d = Math.min(4, window.devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; corte = true; }
    /* escala inteira, e nunca mais longe do que a ilha tem */
    zoom = Math.max(1, Math.ceil(w / 1792), Math.ceil(h / 1728), Math.floor(Math.min(w, h) / ZOOMS[perto]));
  }

  /* ---- controles ---- */
  const DIR = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0]};
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (DIR[e.code]) { if (jogando && !painel) { tecla.add(e.code); e.preventDefault(); } return; }
    if (e.code === 'Escape') { if (painel) fecha(); else if (jogando) abre('menu'); return; }
    if ((e.code === 'KeyE' || e.code === 'Space') && jogando && !painel && (e.target === document.body || e.target === canvas)) { e.preventDefault(); age(); }
  });
  addEventListener('keyup', (e) => tecla.delete(e.code));
  addEventListener('blur', () => { tecla.clear(); solta(); });
  const J = $('#joy'), bola = $('#joy i');
  function puxa(e) {
    const r = J.getBoundingClientRect(), max = r.width * .3; let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; const n = Math.hypot(x, y);
    if (n > max) { x *= max / n; y *= max / n; }
    joy.x = x / max; joy.y = y / max; bola.style.transform = `translate(${x}px,${y}px)`;
  }
  function solta() { joy.id = null; joy.x = joy.y = 0; bola.style.transform = ''; }
  J.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; try { J.setPointerCapture(e.pointerId); } catch { /* toque que já saiu */ } puxa(e); e.preventDefault(); });
  J.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) puxa(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) J.addEventListener(n, (e) => { if (e.pointerId === joy.id) solta(); });
  addEventListener('contextmenu', (e) => { if (e.target === canvas || J.contains(e.target)) e.preventDefault(); });

  function direcao() {
    if (painel) return [0, 0];
    let x = joy.x, y = joy.y;
    for (const k of tecla) { x += DIR[k][0]; y += DIR[k][1]; }
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (g) { if (Math.hypot(g.axes[0], g.axes[1]) > .35) { x += g.axes[0]; y += g.axes[1]; } const b = (k) => (g.buttons[k] && g.buttons[k].pressed ? 1 : 0); x += b(15) - b(14); y += b(13) - b(12); }
    return [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
  }

  /* ---- folhas ---- */
  function abre(qual) { fecha(); painel = qual; tecla.clear(); solta(); const f = $('#' + qual); f.hidden = false; (f.querySelector('[data-foco]') || f.querySelector('button')).focus({preventScroll: true}); estado(); }
  function fecha() { if (painel) { $('#' + painel).hidden = true; painel = null; canvas.focus({preventScroll: true}); } }
  function estado() {
    for (const [k, v] of Object.entries({malha: op.malha, ancoras: op.ancoras, fps: op.fps, norte: campo.norteAberto})) $('#op-' + k).setAttribute('aria-pressed', v);
  }
  function aviso(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => { a.hidden = true; }, 2600); }
  function age() {
    if (!alvo) return;
    const [t, d] = TEXTO[alvo.kind] ?? [alvo.id, ''], fala = $('#fala'), pier = alvo.kind === 'pier';
    fala.querySelector('.pr-h3').textContent = t; fala.querySelector('p').textContent = d || alvo.id; $('#voltar-rancho').hidden = !pier; abre('fala');
  }
  const vai = (onde) => { guia = null; campo.vai(onde); corte = true; veu = 1; fecha(); };
  function passeia(n) { campo.vai({mapId: 'ilha', x: 854, y: 1664}); corte = true; eventos = []; guia = criaGuia(campo, areas, ROTEIROS[n]); fecha(); aviso('Passeio: ande para assumir o controle'); }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const q = b.dataset;
    if (q.fecha !== undefined) fecha();
    else if (q.abre) abre(q.abre);
    else if (q.passeio) passeia(q.passeio);
    else if (q.area) { const r = areas.find((v) => v.id === q.area); vai(r ? {mapId: 'ilha', x: r.x, y: r.y} : {mapId: q.area, ...mundo.maps.find((m) => m.id === q.area).doors[0].arrival}); }
    else if (b.id === 'explorar') { jogando = true; $('#capa').hidden = true; $('#hud').hidden = false; canvas.focus({preventScroll: true}); corte = true; }
    else if (b.id === 'voltar-rancho') { fecha(); guia = null; campo.vai(null); try { sessionStorage.removeItem(GUARDA); } catch { /* sem memória */ } jogando = false; $('#capa').hidden = false; $('#hud').hidden = true; corte = true; $('#explorar').focus({preventScroll: true}); }
    else if (b.id === 'agir') age();
    else if (b.id === 'lupa') { perto = (perto + 1) % ZOOMS.length; mede(); corte = true; }
    else if (b.id === 'destravar') { guia = null; campo.destrava(); corte = true; fecha(); aviso('De volta a um ponto seguro'); }
    else if (b.id === 'op-norte') { if (campo.setNorte(!campo.norteAberto)) { corte = true; aviso(campo.norteAberto ? 'Saída norte aberta' : 'Saída norte fechada'); } estado(); }
    else if (b.id.startsWith('op-')) { const k = b.id.slice(3); op[k] = !op[k]; $('#fps').hidden = !op.fps; estado(); }
  });
  $('#areas').innerHTML = [...areas, {id: 'estacao-dentro', nome: 'Dentro da estação'}, {id: 'toca-dentro', nome: 'Dentro da toca'}].map((r) => `<button class="pr-filtro" data-area="${r.id.replace('-dentro', '') === r.id ? r.id : r.id.replace('-dentro', '') + '#'}">${r.nome}</button>`).join('');
  for (const b of raiz.querySelectorAll('#areas button')) if (b.dataset.area.endsWith('#')) { const id = b.dataset.area.slice(0, -1); delete b.dataset.area; b.addEventListener('click', () => vai({mapId: id, ...mundo.maps.find((m) => m.id === id).doors[0].arrival})); }

  /* ---- laço ---- */
  function lugar(v) {
    if (LUGAR[v.mapId]) return LUGAR[v.mapId];
    let m = null, d = 1e9;
    for (const r of areas) { const k = Math.hypot(r.x - v.actor.x, r.y - v.actor.y) + (r.nivel === v.actor.level ? 0 : 400); if (k < d) { d = k; m = r; } }
    return m.nome;
  }
  function quadro(t) {
    requestAnimationFrame(quadro);
    const dt = Math.min(.1, (t - antes) / 1000 || 0); antes = t; mede();
    const t0 = performance.now();
    if (jogando) {
      let [dx, dy] = direcao();
      if (guia && (dx || dy)) { guia = null; campo.campo.cancelMove(); aviso('Você assumiu'); }
      if (guia && !painel) { const r = guia.passo(eventos); if (r !== 'andando') { guia = null; aviso(r === 'fim' ? 'Percurso completo' : 'O passeio parou'); } }
      eventos = painel ? [] : campo.anda(dt, dx, dy);
      for (const e of eventos) if (e.type === 'map-changed') { veu = 1; corte = true; }
    }
    const info = tela.desenha(dt, {zoom, corte}); corte = false;
    const v = info.vista;
    if (op.malha) { const k = v.mapId + campo.norteAberto, m = mundo.maps.find((q) => q.id === v.mapId); if (!malhas.has(k)) malhas.set(k, pecas(m, {aberta: campo.norteAberto})); desenhaMalha(ctx, m, info, RAIO, malhas.get(k)); }
    if (veu > 0) { ctx.fillStyle = `rgba(0,0,0,${veu})`; ctx.fillRect(0, 0, canvas.width, canvas.height); veu = Math.max(0, veu - dt * 4); }
    if (t - ultimo > 120 && jogando) {
      ultimo = t; alvo = painel ? alvo : campo.alvo({ancoras: op.ancoras});
      const a = $('#agir'); a.hidden = !alvo; if (alvo) a.querySelector('span').textContent = (TEXTO[alvo.kind] ?? [alvo.id])[0];
      $('#lugar').textContent = lugar(v);
      try { sessionStorage.setItem(GUARDA, JSON.stringify({mapId: v.mapId, x: v.actor.x, y: v.actor.y, direction: v.actor.direction})); } catch { /* sem memória: começa no píer */ }
      if (op.fps && tempos.length) { const q = [...tempos].sort((x, y) => x - y); $('#fps').textContent = `${(1000 * tempos.length / tempos.reduce((s, x) => s + x.d, 0)).toFixed(0)} fps · ${q.length ? [...tempos].map((x) => x.c).sort((x, y) => x - y)[Math.floor(tempos.length * .95)].toFixed(1) : 0} ms · ${info.draws} desenhos`; }
    }
    tempos.push({d: dt * 1000, c: performance.now() - t0}); if (tempos.length > 120) tempos.shift();
  }
  mede(); addEventListener('resize', mede);
  if (campo.recuperado) aviso('De volta a um ponto seguro');
  requestAnimationFrame(quadro);
  /* para os testes no navegador */
  return {campo, tela, op, get zoom() { return zoom; }, get tempos() { return tempos; }, abre, fecha, passeia};
}
