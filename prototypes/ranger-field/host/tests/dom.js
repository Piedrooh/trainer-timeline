/* Página para os testes. Com jsdom instalado (NODE_PATH), usa o jsdom; sem ele, usa a árvore mínima daqui.
   Nenhuma das duas mede layout nem prova toque real: isso é do tests/navegador.html. O relógio é de mão. */
import {createRequire} from 'node:module';
let JSDOM = null;
if (!process.env.SEM_JSDOM) try { ({JSDOM} = createRequire(import.meta.url)('jsdom')); } catch { /* segue com a árvore mínima */ }
export const engine = JSDOM ? 'jsdom' : 'árvore mínima';

/* captura na janela e no documento, alvo, subida: só o que a D03 e o host usam de eventos */
class Target {
  constructor() { this.listeners = []; }
  addEventListener(type, fn, options) {
    const {capture = false, signal} = typeof options === 'object' ? options : {capture: !!options};
    const entry = {type, fn, capture};
    this.listeners.push(entry);
    signal?.addEventListener('abort', () => { this.listeners = this.listeners.filter((l) => l !== entry); });
  }
  fire(e, capture) { for (const l of [...this.listeners]) if (l.type === e.type && (capture === null || l.capture === capture)) l.fn.call(this, e); }
}
function minimal() {
  const win = new Target(), doc = new Target();
  const matches = (e, one) => {
    const [, tag, rest] = /^([a-z0-9]*)(.*)$/.exec(one);
    if (tag && e.tagName !== tag.toUpperCase()) return false;
    return (rest.match(/\.[\w-]+|\[[\w-]+\]/g) ?? []).every((p) => p[0] === '.' ? e.classList.contains(p.slice(1)) : p === '[hidden]' ? e.hidden : p.slice(1, -1) in e.attributes);
  };
  class Node extends Target {
    constructor(tag) { super(); Object.assign(this, {tagName: tag.toUpperCase(), nodeType: 1, ownerDocument: doc, parentNode: null, children: [], className: '', hidden: false, attributes: {}, dataset: {}, style: {setProperty() {}}, text: ''}); }
    get classList() {
      const list = () => new Set(this.className.split(/\s+/).filter(Boolean)), write = (s) => { this.className = [...s].join(' '); };
      return {
        contains: (c) => list().has(c), add: (c) => write(list().add(c)), remove: (c) => { const s = list(); s.delete(c); write(s); },
        toggle: (c, on) => { const s = list(), yes = on ?? !s.has(c); if (yes) s.add(c); else s.delete(c); write(s); }
      };
    }
    get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
    set textContent(v) { this.children.forEach((c) => { c.parentNode = null; }); this.children = []; this.text = String(v); }
    set innerHTML(v) { this.textContent = ''; }
    get firstChild() { return this.children[0] ?? null; }
    get lastChild() { return this.children.at(-1) ?? null; }
    get isConnected() { return doc.body.contains(this); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    appendChild(c) { c.remove(); c.parentNode = this; this.children.push(c); return c; }
    remove() { const p = this.parentNode; if (p) p.children = p.children.filter((c) => c !== this); this.parentNode = null; if (this.contains(doc.activeElement)) doc.activeElement = doc.body; }
    contains(e) { for (; e; e = e.parentNode) if (e === this) return true; return false; }
    closest(list) { for (let e = this; e; e = e.parentNode) if (list.split(',').some((s) => matches(e, s))) return e; return null; }
    querySelectorAll(list) { return this.children.flatMap((c) => [...(list.split(',').some((s) => matches(c, s)) ? [c] : []), ...c.querySelectorAll(list)]); }
    querySelector(list) { return this.querySelectorAll(list)[0] ?? null; }
    focus() { doc.activeElement = this; this.onfocus?.(); }
    blur() { if (doc.activeElement === this) doc.activeElement = doc.body; }
    click() { const e = {type: 'click', target: this}; this.onclick?.(e); this.fire(e, null); }
  }
  doc.createElement = (tag) => new Node(tag);
  Object.assign(win, {document: doc, AbortController, reportError: (e) => { throw e; }});
  Object.assign(doc, {defaultView: win, body: new Node('body'), hidden: false});
  doc.activeElement = doc.body;
  const send = (target, type, init) => {
    let stopped = false;
    const e = {type, target, repeat: false, defaultPrevented: false, ...init, preventDefault() { e.defaultPrevented = true; }, stopPropagation() { stopped = true; }};
    const path = []; for (let n = target; n; n = n.parentNode) path.push(n);
    const steps = [[win, true], [doc, true], ...path.map((n) => [n, null]), [doc, false], [win, false]];
    for (const [node, capture] of steps) { if (stopped) break; node.fire(e, capture); }
    return e;
  };
  return {win, doc, send};
}
function real() {
  const win = new JSDOM('<!doctype html><body></body>', {pretendToBeVisual: true}).window, doc = win.document;
  let hidden = false;
  Object.defineProperty(doc, 'hidden', {get: () => hidden, set: (v) => { hidden = v; }});
  const send = (target, type, init = {}) => {
    const e = type.startsWith('key') ? new win.KeyboardEvent(type, {bubbles: true, cancelable: true, ...init}) : Object.assign(new win.Event(type), init);
    target.dispatchEvent(e);
    return e;
  };
  return {win, doc, send};
}

export function page() {
  const {win, doc, send} = JSDOM ? real() : minimal();
  let now = 0, n = 0;
  const timers = new Map();
  win.setTimeout = (fn, ms = 0) => { timers.set(++n, [now + ms, fn]); return n; };
  win.clearTimeout = (id) => timers.delete(id);
  win.matchMedia = () => ({matches: true});        // sem animação de letra
  const root = doc.createElement('main');
  doc.body.appendChild(root);
  const pass = (ms) => {
    const end = now + ms;
    for (;;) {
      const next = [...timers].filter(([, [t]]) => t <= end).sort((a, b) => a[1][0] - b[1][0])[0];
      if (!next) break;
      timers.delete(next[0]); now = next[1][0]; next[1][1]();
    }
    now = end;
  };
  /* como no navegador: a tecla nasce no elemento em foco; Enter e Espaço também clicam nele */
  const key = (code, type = 'keydown', init = {}) => {
    const target = doc.activeElement ?? doc.body, e = send(target, type, {code, ...init});
    if (type === 'keydown' && ['Enter', 'Space'].includes(code) && !e.defaultPrevented && target.tagName === 'BUTTON') target.click();
    return e;
  };
  return {win, doc, root, pass, key, send, timers};
}
