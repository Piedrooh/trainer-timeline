/* A Ilha das Marés dentro do PokeRanch. O rancho entrega o treinador e o companheiro prontos e espera parado; aqui não há conta, save, missão ou prêmio.
   A tela é a mesma das outras Expedições (classe .explora): o joystick do celular, o botão Voltar e a plaquinha do lugar são os de lá. */
import {criaCampo, criaTela} from './motor.js';
import {veste} from './elenco.js';
import {criaToque} from './toque.js';

const FALA = {placa: ['Ler a placa', 'Estação de pesquisa'], 'porta-fechada': ['Bater na porta', 'Ninguém atende.'], sede: ['Bater na porta', 'Ninguém atende.'], achados: ['Abrir o armário', 'Está vazio.']};
const LUGAR = {estacao: 'Estação de pesquisa', toca: 'Interior da toca'}, IMGS = {ilha: 'atlas-ilha.webp', estacao: 'atlas-estacao.webp', toca: 'atlas-toca.webp', grama: 'grama.webp'};
const CSS = `.ilha canvas{width:100%;height:100%;outline:0}.ilha .ex-espera{position:absolute;left:0;right:0;top:50%;color:#fff;text-align:center;font-size:16px;opacity:0;transition:opacity .3s}
.ilha.escura .ex-espera{opacity:1}.ilha:not(.pronta)>.ex-espera{visibility:visible}.ilha.pronta .ex-espera{display:none}`;

export function cria(modulos, V) {
  let pronto = null, aberta = null;
  const imagem = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
  /** Mapas e desenhos da ilha, uma vez só. São uns 3 MB: só baixa quando alguém escolhe ir. */
  function prepara(base) {
    const u = (n) => base + 'img/expedicoes/ilha/' + n + '?v=' + V;
    return pronto || (pronto = Promise.all([fetch(u('dados.json')).then((r) => { if (!r.ok) throw new Error('dados'); return r.json(); }), ...Object.values(IMGS).map((n) => imagem(u(n)))])
      .then(([d, ...im]) => ({...d, imagens: Object.fromEntries(Object.keys(IMGS).map((k, i) => [k, im[i]]))})).catch((e) => { pronto = null; throw e; }));
  }

  /** @param op {base, treinador: {src, idle, corre}, companheiro: null | {nome, src, w, alto, largo}, valido, aoEntrar, aoSair, aoFechar, falhou} */
  function abre(op) {
    if (aberta) return aberta;
    const D = document.createElement('dialog'), tec = {}; D.className = 'explora ilha'; D.tabIndex = -1; D.setAttribute('aria-label', 'Ilha das Marés');
    D.innerHTML = '<style>' + CSS + '</style><canvas role="img" aria-label="Ande com as setas ou tocando no lugar"></canvas><div class="ex-espera" role="status">Navegando até a ilha…</div><div class="ex-topo"><div class="ex-lugar" role="status"></div><button type="button" class="ex-sai">Voltar ao rancho</button></div><div class="ex-fala" role="status" hidden></div><button type="button" class="ex-acao" hidden></button>';
    const q = (s) => D.querySelector(s), cv = q('canvas'), acao = q('.ex-acao'), sai = q('.ex-sai'), fala = q('.ex-fala'), lugar = q('.ex-lugar');
    let campo = null, tela = null, areas = [], info = null, alvo = null, zoom = 1, corte = true, veu = 1, raf = 0, antes = 0, hud = 0, falaAte = 0, fim = false, dedo = null, toca = 0, botaoA = true, toque = null;

    function mede() {
      const d = Math.min(3, devicePixelRatio || 1), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; corte = true; }
      zoom = Math.max(1, Math.ceil(w / 1792), Math.ceil(h / 1728), Math.floor(Math.min(w, h) / 190));
    }
    const para = () => { for (const k in tec) tec[k] = 0; dedo = null; if (toque) toque.para(); };
    function termina(erro) {
      if (fim) return; fim = true; cancelAnimationFrame(raf); sai.disabled = true; removeEventListener('resize', mede); removeEventListener('blur', para); removeEventListener('keydown', desce, true); removeEventListener('keyup', sobe, true);
      if (op.aoSair) op.aoSair(!!erro); D.classList.remove('pronta', 'escura');
      setTimeout(() => { if (D.open) D.close(); D.remove(); aberta = campo = tela = toque = null; if (op.aoFechar) op.aoFechar(); }, erro ? 250 : 450);
      if (erro && op.falhou) op.falhou();
    }
    const diz = (t) => { fala.textContent = t; fala.hidden = false; falaAte = performance.now() + 2600; };
    function age() { if (!alvo) return; if (alvo.kind === 'pier') termina(); else diz(FALA[alvo.kind][1]); }
    const vaiPara = (e) => { if (!campo || !info) return; const d = cv.width / cv.clientWidth; toque.vai({x: info.view.x + (e.clientX * d + info.sub.x) / zoom, y: info.view.y + (e.clientY * d + info.sub.y) / zoom}, performance.now()); };
    cv.addEventListener('pointerdown', (e) => { if (dedo === null) { dedo = e.pointerId; toca = performance.now(); vaiPara(e); } });
    cv.addEventListener('pointermove', (e) => { if (e.pointerId === dedo && performance.now() - toca > 160) { toca = performance.now(); vaiPara(e); } });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(n, (e) => { if (e.pointerId === dedo) dedo = null; });
    const TECLA = {ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd'};
    /* na janela e antes de todos: com a ilha aberta, o rancho não recebe tecla, nem quando o Tab tira o foco dos botões */
    const desce = (e) => {
      e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (TECLA[e.code]) { tec[TECLA[e.code]] = 1; e.preventDefault(); return; }
      if (e.repeat || !campo) return;
      if (e.code === 'KeyE' || ((e.code === 'Enter' || e.code === 'Space') && e.target.tagName !== 'BUTTON')) { e.preventDefault(); age(); }
    }, sobe = (e) => { e.stopPropagation(); if (TECLA[e.code]) tec[TECLA[e.code]] = 0; };
    addEventListener('keydown', desce, true); addEventListener('keyup', sobe, true);
    D.addEventListener('cancel', (e) => { e.preventDefault(); termina(); });
    D.addEventListener('contextmenu', (e) => e.preventDefault());
    acao.onclick = () => { age(); if (!fim) D.focus(); }; sai.onclick = () => termina();
    addEventListener('resize', mede); addEventListener('blur', para);

    function direcao() {
      let x = (tec.r ? 1 : 0) - (tec.l ? 1 : 0), y = (tec.d ? 1 : 0) - (tec.u ? 1 : 0); const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.mapping === 'standard') : null;
      if (g) { const b = (k) => (g.buttons[k] && g.buttons[k].pressed ? 1 : 0); if (Math.hypot(g.axes[0], g.axes[1]) > .35) { x += g.axes[0]; y += g.axes[1]; } x += b(15) - b(14); y += b(13) - b(12); if (b(0) && !botaoA) age(); botaoA = !!b(0); }
      if (!x && !y) return toque.passo(performance.now()); toque.solta();
      return [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
    }
    function onde(v) {
      if (LUGAR[v.mapId]) return LUGAR[v.mapId];
      let m = areas[0], d = 1e9; for (const r of areas) { const k = Math.hypot(r.x - v.actor.x, r.y - v.actor.y) + (r.nivel === v.actor.level ? 0 : 400); if (k < d) { d = k; m = r; } }
      return m.nome;
    }
    function quadro(t) {
      if (fim) return; raf = requestAnimationFrame(quadro);
      if (op.valido && !op.valido()) { termina(); return; }
      const dt = Math.max(0, Math.min(.1, (t - antes) / 1000 || 0)); antes = t;
      try {
        const [dx, dy] = direcao(); if (fim) return;
        for (const e of campo.anda(dt, dx, dy)) if (e.type === 'map-changed') { veu = 1; corte = true; dedo = null; toque.solta(); }
        toque.anota(); info = tela.desenha(dt, {zoom, corte}); corte = false;
        if (veu > 0) { const g = cv.getContext('2d'); g.fillStyle = `rgba(0,0,0,${veu})`; g.fillRect(0, 0, cv.width, cv.height); veu = Math.max(0, veu - dt * 3); }
        if (t - hud > 120) {
          hud = t; alvo = campo.alvo(); if (alvo && alvo.kind !== 'pier' && !FALA[alvo.kind]) alvo = null;
          if (t > falaAte) fala.hidden = true;
          acao.hidden = !alvo || !fala.hidden; if (alvo) { const s = alvo.kind === 'pier' ? 'Pegar a lancha' : FALA[alvo.kind][0]; if (acao.textContent !== s) acao.textContent = s; }
          const n = onde(info.vista); if (lugar.textContent !== n) lugar.textContent = n;
        }
      } catch (e) { console.error(e); termina(true); }
    }

    document.body.appendChild(D); D.showModal(); D.focus(); mede(); void D.offsetWidth; D.classList.add('escura');
    const escura = new Promise((ok) => setTimeout(ok, 520)), C = op.companheiro;
    Promise.all([prepara(op.base), imagem(op.treinador.src), C ? imagem(C.src) : null, escura]).then(([d, t, c]) => {
      if (fim) return; if (op.valido && !op.valido()) { termina(); return; }
      const r = veste({planos: d.planos, imagens: d.imagens, treinador: {...op.treinador, img: t}, companheiro: C && {...C, img: c}});
      areas = d.areas; campo = criaCampo({modulos, mundo: d.mundo, planos: r.planos, companheiro: !!C}); toque = criaToque(campo); tela = criaTela({modulos, campo, canvas: cv, imagens: r.imagens, elenco: r.elenco});
      if (op.aoEntrar && op.aoEntrar() === false) { termina(); return; }
      D.classList.add('pronta'); antes = performance.now(); raf = requestAnimationFrame(quadro); D.focus();
    }).catch((e) => { console.warn('A ilha não abriu', e); termina(true); });
    return aberta = {fecha: () => termina(), get campo() { return campo; }, get info() { return info; }, get alvo() { return alvo; }, get zoom() { return zoom; }};
  }
  return {abre, prepara, aberta: () => !!aberta, atual: () => aberta};
}
