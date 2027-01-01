/* Câmera. `x` e `y` são o canto de cima e da esquerda da vista, em px do mapa, e podem ter fração.

   Como ela desliza sem quebrar o pixel:
   - a cena é montada em px inteiros, todos os planos com a mesma origem, e só a imagem pronta se desloca, em px da tela;
   - o foco é o pé já arredondado do ator mais uma folga que varia devagar. Andando, a folga para e o ator fica cravado na tela. */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Zoom inteiro que mostra perto de 176 px no lado menor e nunca mais do que o mapa tem. */
export function chooseZoom(deviceW, deviceH, map, near = 176) {
  return Math.max(1, Math.ceil(deviceW / map.width), Math.ceil(deviceH / map.height), Math.floor(Math.min(deviceW, deviceH) / near));
}

export const viewSize = (deviceW, deviceH, zoom) => ({w: deviceW / zoom, h: deviceH / zoom});

export function createCamera(options = {}) {
  return {x: 0, y: 0, zoom: 1, ox: 0, oy: 0, started: false, ahead: 14, lift: 12, speed: 3.2, ...options};
}

const AHEAD = [[0, 1], [.7, .7], [1, 0], [.7, -.7], [0, -1], [-.7, -.7], [-1, 0], [-.7, .7]];

/** Um passo da câmera. Devolve outra câmera; não muda a que recebeu nem o ator. */
export function followCamera(cam, target, dt, view, map) {
  const moving = target.moving !== false, a = AHEAD[(((target.direction || 0) % 8) + 8) % 8];
  const wx = moving ? a[0] * cam.ahead : 0, wy = moving ? a[1] * cam.ahead : 0;
  const k = cam.started ? 1 - Math.exp(-Math.max(0, dt) * cam.speed) : 1;
  const near = (v, w) => { const n = v + (w - v) * k; return Math.abs(w - n) < .02 ? w : n; };
  const ox = near(cam.ox, wx), oy = near(cam.oy, wy);
  const axis = (foot, off, size, full) => (size >= full ? (full - size) / 2 : clamp(foot + off - size / 2, 0, full - size));
  return {...cam, ox, oy, started: true,
    x: axis(Math.round(target.x), ox, view.w, map.width),
    y: axis(Math.round(target.y) - cam.lift, oy, view.h, map.height)};
}

/** Separa a câmera em origem inteira do mapa e sobra em px da tela (0 a zoom-1). */
export function quantizeCamera(cam, zoom) {
  const X = Math.round(cam.x * zoom), Y = Math.round(cam.y * zoom), ix = Math.floor(X / zoom), iy = Math.floor(Y / zoom);
  return {ix, iy, subX: X - ix * zoom, subY: Y - iy * zoom};
}
