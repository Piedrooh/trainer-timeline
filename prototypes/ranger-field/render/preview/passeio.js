/* MOVIMENTO SIMULADO, só para mostrar o renderer. Não é física: não há varredura, volume do pé nem velocidade por terreno.
   Quem decide movimento e colisão de verdade é a FIELD-B; daqui não sai nada para o jogo. */
import {directionFromVector} from '../index.js';

/* x, y, nível ao chegar e, às vezes, um acontecimento no caminho */
const ROTA = [
  ['porta', 88, 84, 0], ['porta', 88, 112, 0], ['porta', 88, 150, 0],
  ['grama', 88, 178, 0], ['grama', 88, 204, 0], ['grama', 56, 212, 0], ['grama', 56, 234, 0], ['grama', 118, 234, 0], ['grama', 118, 206, 0], ['grama', 150, 238, 0],
  ['arvore', 168, 258, 0], ['arvore', 178, 236, 0], ['arvore', 200, 232, 0], ['arvore', 222, 236, 0], ['arvore', 228, 262, 0], ['arvore', 200, 266, 0], ['arvore', 172, 262, 0], ['arvore', 160, 232, 0], ['arvore', 162, 166, 0],
  ['muro', 148, 150, 0], ['muro', 148, 108, 0], ['muro', 184, 108, 0], ['muro', 220, 108, 0], ['muro', 220, 144, 0], ['muro', 184, 138, 0], ['muro', 250, 150, 0, 'pulo'],
  ['escada', 352, 152, 0], ['escada', 352, 92, 1], ['escada', 336, 74, 1], ['escada', 298, 70, 1], ['escada', 297, 106, 1], ['escada', 328, 106, 1], ['escada', 352, 84, 1], ['escada', 380, 104, 1], ['escada', 352, 92, 1], ['escada', 352, 152, 0],
  ['agua', 352, 190, 0], ['agua', 344, 226, 0], ['agua', 296, 240, 0], ['agua', 290, 262, 0], ['agua', 340, 268, 0], ['agua', 344, 226, 0], ['agua', 352, 190, 0], ['agua', 366, 160, 0],
  ['volta-plato', 446, 160, 0], ['volta-plato', 446, 96, 0], ['volta-plato', 446, 46, 0], ['volta-plato', 352, 46, 0], ['volta-plato', 276, 46, 0], ['volta-plato', 276, 96, 0], ['volta-plato', 276, 150, 0],
  ['volta', 88, 150, 0], ['volta', 88, 112, 0], ['volta', 88, 84, 0],
].map(([trecho, x, y, level, evento]) => ({trecho, x, y, level, evento}));
export const TRECHOS = [['porta', 'Porta'], ['grama', 'Grama alta'], ['arvore', 'Árvore'], ['muro', 'Muro'], ['escada', 'Escada'], ['agua', 'Água'], ['volta-plato', 'Em volta do platô']];
const RONDA = [[176, 142], [236, 142], [236, 112], [248, 168], [176, 168]];

const VEL = 64, CICLO = 30;
const novo = (id, sprite, x, y) => ({id, sprite, x, y, level: 0, zOffset: 0, direction: 0, dist: 0, moving: false});

export function createPasseio(map) {
  const eu = novo('treinadora', 'exploradora', ROTA[0].x, ROTA[0].y), bolota = novo('companheira', 'bolota', ROTA[0].x, ROTA[0].y), npc = novo('jardineiro', 'jardineiro', ...RONDA[0]);
  let alvo = 1, ronda = 1, pausa = 0, pulo = -1, trilha = [], auto = true, espera = 0;
  const ramp = map.elevation.ramps[0], naRampa = (x, y) => x >= ramp.x && x < ramp.x + ramp.w && y > ramp.y && y <= ramp.y + ramp.h;
  const nivelEm = (a, x, y) => (naRampa(x, y) ? (y < ramp.y + ramp.h / 2 ? 1 : 0) : a.level);

  const solido = (level, x, y) => {
    if (x < 6 || y < 20 || x > map.width - 6 || y > map.height - 10) return true;
    const T = map.cellSize, r = map.collision.levels[level][Math.floor((y - 1) / T)], m = map.materials.levels[0][Math.floor((y - 1) / T)][Math.floor(x / T)];
    return r[Math.floor(x / T)] === '1' || (!level && m === 'd');
  };
  /* o corpo inteiro tem de caber: na escada, entre as duas laterais; fora dela, sem entrar pela lateral */
  const livre = (a, x, y) => {
    const dentro = naRampa(x, y), cabe = [-5, 5].every((d) => naRampa(x + d, y));
    if (dentro !== naRampa(a.x, a.y) && x !== a.x) return false;
    return (!dentro || cabe) && [-5, 5].every((d) => dentro || (!naRampa(x + d, y) && !solido(nivelEm(a, x, y), x + d, y)));
  };

  function anda(a, dx, dy, px) {
    a.x += dx; a.y += dy; a.level = nivelEm(a, a.x, a.y); a.dist += px; a.moving = px > 0;
  }
  function rumo(a, x, y, px, level) {
    const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy), k = Math.min(1, px / (d || 1));
    if (d) a.direction = directionFromVector(dx, dy, a.direction);
    anda(a, dx * k, dy * k, Math.min(d, px));
    if (k === 1 && level !== undefined) a.level = level;
    return k === 1;
  }

  function tick(dt, input) {
    dt = Math.min(dt, .1);
    if (pulo >= 0) { pulo += dt; const t = pulo / .46; eu.zOffset = t < 1 ? Math.sin(Math.PI * t) * 15 : 0; if (t >= 1) pulo = -1; }
    if (input && (input.dx || input.dy)) auto = false;
    eu.moving = false;
    if (auto) {
      if ((pausa -= dt) <= 0) {
        const p = ROTA[alvo];
        if (p.evento === 'pulo' && pulo < 0 && Math.abs(p.x - eu.x) < 14) pulo = 0;
        if (rumo(eu, p.x, p.y, VEL * dt, p.level)) { if (alvo === ROTA.length - 1) { pausa = 1; eu.direction = 4; } alvo = (alvo + 1) % ROTA.length; }
      }
    } else if (input) {
      const n = Math.hypot(input.dx, input.dy);
      if (n > .2) {
        const px = VEL * dt, ux = (input.dx / n) * px, uy = (input.dy / n) * px;
        eu.direction = directionFromVector(input.dx, input.dy, eu.direction);
        const vx = livre(eu, eu.x + ux, eu.y) ? ux : 0, vy = livre(eu, eu.x + vx, eu.y + uy) ? uy : 0;
        anda(eu, vx, vy, Math.hypot(vx, vy));
      }
    }
    /* companheira: repete os lugares por onde a treinadora passou, um pouco depois */
    if (eu.moving) trilha.push({x: eu.x, y: eu.y, level: eu.level, d: eu.dist});
    bolota.moving = false;
    const atras = eu.dist - 24; let passo = null;
    while (trilha.length && trilha[0].d <= atras) passo = trilha.shift();
    if (passo) { const dx = passo.x - bolota.x, dy = passo.y - bolota.y, d = Math.hypot(dx, dy); if (d > .01) { bolota.direction = directionFromVector(dx, dy, bolota.direction); bolota.x = passo.x; bolota.y = passo.y; bolota.level = passo.level; bolota.dist += d; bolota.moving = true; } }
    /* jardineiro: ronda que cruza o caminho, o muro e as árvores */
    npc.moving = false;
    if ((espera -= dt) <= 0 && rumo(npc, ...RONDA[ronda], 34 * dt)) { ronda = (ronda + 1) % RONDA.length; espera = .8; }
  }

  const ator = ({id, sprite, x, y, level, zOffset, direction, dist, moving}) => ({id, sprite, x, y, level, zOffset, direction, animation: moving ? {name: 'walk', phase: (dist / CICLO) % 1} : 'idle'});
  return {
    tick,
    pula() { if (pulo < 0) pulo = 0; },
    get auto() { return auto; }, set auto(v) { if (v && !auto) this.vaiPara(TRECHOS[0][0]); auto = v; },
    get trecho() { return ROTA[alvo].trecho; },
    vaiPara(nome) {
      const k = Math.max(0, ROTA.findIndex((p) => p.trecho === nome)), de = ROTA[Math.max(0, k - 1)];
      Object.assign(eu, {x: de.x, y: de.y, level: de.level, zOffset: 0}); Object.assign(bolota, {x: de.x, y: de.y, level: de.level}); trilha = []; alvo = Math.max(1, k); pausa = 0; pulo = -1; auto = true;
    },
    /** O pé parado ou andando, para a câmera. */
    foco: () => ({x: eu.x, y: eu.y, direction: eu.direction, moving: eu.moving}),
    estado(camera) {
      const aberta = [eu, bolota].some((a) => Math.abs(a.x - 88) < 14 && a.y < 122 && a.y > 70 && !a.level);
      return {mapId: map.id, width: map.width, height: map.height, actor: ator(eu), actors: [ator(bolota), ator(npc)], objects: {casa: {state: aberta ? 'open' : 'closed'}}, camera: {x: camera.x, y: camera.y, zoom: camera.zoom}, material: 'ground'};
    },
  };
}
