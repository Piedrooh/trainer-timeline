/* "Meus cards": os cards de sempre, lidos do index.html e da folha dele, como o beta já faz (beta/app.js, loadChapters).
   Nada é copiado nem redesenhado. Diferença só da prévia: as medidas olham a moldura, não a janela. */
import {RAIZ} from './cena.js';
const le = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.text(); };
let pronto;
const busca = async () => {
  const base = new URL(RAIZ + 'index.html', location.href), doc = new DOMParser().parseFromString(await le(base), 'text/html');
  const lista = doc.querySelector('.chapters'), folha = doc.querySelector('link[rel=stylesheet][href^="tt."]');
  if (!lista?.querySelector('a.chap') || !folha) throw new Error('capítulos da página inicial');
  const de = new URL(folha.getAttribute('href'), base), letras = [];
  const css = (await le(de)).replace(/url\((['"]?)(?!data:|%23|#)([^'")]+)\1\)/g, (_, q, f) => `url("${new URL(f, de)}")`)
    .replace(/@font-face\s*\{[^}]*\}/g, (f) => { letras.push(f); return ''; }).replace(/:root\b/g, ':host').replace(/@media\s*(\((?:min|max)-width:[^)]*\))/g, '@container $1');
  const s = document.createElement('style'); s.id = 'letras-dos-cards'; s.textContent = letras.join('\n'); document.getElementById(s.id)?.remove(); document.head.append(s);
  for (const i of lista.querySelectorAll('img')) i.src = new URL(i.getAttribute('src'), base).href;
  for (const a of lista.querySelectorAll('a.chap')) { a.href = new URL(a.getAttribute('href'), base).href + '#card'; a.classList.remove('reveal'); }
  return {lista, css};
};
export async function capitulos(casa) {
  const {lista, css} = await (pronto ??= busca().catch((e) => { pronto = undefined; throw e; }));   /* falhou: a próxima abertura tenta de novo */
  const est = document.createElement('style'), home = document.createElement('div'); est.textContent = css; home.className = 'home';
  home.style.cssText = 'font:400 16px/1.6 Nunito,system-ui,sans-serif;color:#fff'; home.append(document.importNode(lista, true));
  (casa.shadowRoot ?? casa.attachShadow({mode: 'open'})).replaceChildren(est, home);
  const n = lista.querySelectorAll('a.chap').length; casa.previousElementSibling.textContent = `${n} cards`;
}
