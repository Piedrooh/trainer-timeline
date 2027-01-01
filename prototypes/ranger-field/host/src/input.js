/* Teclado e joystick do campo. Guarda só o que está apertado AGORA e devolve um vetor {dx, dy} de tamanho 1 ou zero.
   clear() esquece tudo: o que já estava preso só volta a valer depois de solto e apertado de novo. */
const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]
};
const DEAD_ZONE = 0.2;

export function createFieldInput() {
  const held = new Set();
  let stick = null, stickSpent = false, locked = false;

  function clear() {
    held.clear();
    if (stick) stickSpent = true;
    stick = null;
  }
  const api = {
    /* true quando a tecla é de andar. A repetição de uma tecla que o clear() esqueceu não conta como novo toque. */
    keyDown(code, repeat = false) {
      if (!Object.hasOwn(KEYS, code)) return false;
      if (!locked && !repeat) held.add(code);
      return true;
    },
    keyUp(code) { held.delete(code); },
    /* vetor do dedo, em qualquer escala até 1. Centro (0, 0) vale como soltar. */
    stick(dx, dy) {
      const size = Math.hypot(dx, dy);
      if (!Number.isFinite(size) || size === 0) return api.stickEnd();
      if (locked) stickSpent = true;
      if (!stickSpent) stick = [dx, dy];
    },
    stickEnd() { stick = null; stickSpent = false; },
    clear,
    /* enquanto travado, nada entra; quem segurar durante a conversa precisa soltar depois */
    lock(on) { locked = !!on; if (locked) clear(); },
    vector() {
      let dx = 0, dy = 0;
      for (const code of held) { dx += KEYS[code][0]; dy += KEYS[code][1]; }
      if (!dx && !dy && stick && Math.hypot(...stick) >= DEAD_ZONE) [dx, dy] = stick;
      const size = Math.hypot(dx, dy);
      return size ? {dx: dx / size, dy: dy / size} : {dx: 0, dy: 0};
    },
    /* liga o teclado de uma janela. Perder o foco solta tudo. O joystick é da tela: ela chama stick() e stickEnd(). */
    bind(win) {
      const end = new win.AbortController(), on = (target, type, fn) => target.addEventListener(type, fn, {signal: end.signal});
      on(win, 'keydown', (e) => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        if (e.target?.closest?.('input,textarea,select,[contenteditable]')) return;
        if (api.keyDown(e.code, e.repeat) && !locked) e.preventDefault();
      });
      on(win, 'keyup', (e) => api.keyUp(e.code));
      on(win, 'blur', clear);
      on(win.document, 'visibilitychange', () => { if (win.document.hidden) clear(); });
      return () => { end.abort(); clear(); };
    }
  };
  return api;
}
