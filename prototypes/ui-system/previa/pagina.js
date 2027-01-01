/* A prévia. ?folha=menu,ficha&em=cel&z=1.5 põe telas lado a lado; sem isso, abre o navegador das telas. */
import {telas, kit} from './telas.js';
import {pinta} from './cena.js';
import {capitulos} from './capitulos.js';
import {ligaAbas, ligaChave, avisa, prendeFoco} from '../pr-ui.js';
import {icone} from '../pr-icones.js';
const q = new URLSearchParams(location.search);
const TAM = {cel: [390, 844], pc: [1280, 760], tab: [820, 1100], deitado: [800, 360], mini: [320, 568], and: [360, 800]};
const APROVADO = window.PR_APROVADO ?? ((em) => `https://raw.githack.com/Piedrooh/trainer-timeline/3f7b6a4fabe6a1571f9c37db55a21ba99de30c6f/prototypes/story/journal/telas/${em === 'cel' ? '1-celular-historia' : em === 'deitado' ? '7-deitado' : '8-computador-historia'}.svg`);
const quadro = (id, em, z, nome = true) => {
  const [w, h] = id === 'kit' ? [TAM[em][0], +q.get('h') || (em === 'cel' ? 2620 : 1010)] : TAM[em], t = telas[id];
  const n = document.createElement('figure'); n.className = 'q ' + em; n.style.cssText = `--w:${w};--h:${h};--z:${z};margin:0`;
  n.innerHTML = `${nome ? `<h2>${t ? t.nome : 'A base'}</h2>` : ''}<div class="q-cx"><div class="q-tela"><div class="pr pr-tela">${t ? t.html : kit}</div></div></div>`;
  n.querySelectorAll('.t-aprovado').forEach((a) => { a.innerHTML = `<img alt="Missões, visual aprovado da STORY-D" src="${APROVADO(em)}">`; });
  return n;
};
function vive(n) {
  n.querySelectorAll('[role=tablist]').forEach((l) => ligaAbas(l)); n.querySelectorAll('[role=switch]').forEach((c) => ligaChave(c));
  n.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
    const par = {'Meus cards': 'meus-cards', 'Todos os jogos': 'biblioteca'}[b.textContent]; if (par && !q.has('folha')) { location.hash = par; return; }
    const g = b.closest('.pr-seg,.pr-filtros,.pr-grade,.t-menu,.t-caixas'); if (g && b.hasAttribute('aria-pressed')) { for (const x of g.querySelectorAll('[aria-pressed]')) x.setAttribute('aria-pressed', String(x === b)); return; }
    if (b.matches('.t-estrela')) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    if (/^(Salvar|Colocar)/.test(b.textContent.trim())) avisa(n.querySelector('.pr-tela'), 'Exemplo: aqui salvaria', {icone: icone('certo')}); });
  const d = n.querySelector('[role=alertdialog],[aria-modal]'); if (d && !q.has('folha')) prendeFoco(d, {});
}
await document.fonts.ready;
const em = TAM[q.get('em')] ? q.get('em') : innerWidth < 700 ? 'cel' : 'pc', z = +q.get('z') || 1; document.documentElement.dataset.z = z;
if (q.has('folha')) {
  const f = document.createElement('div'); f.className = 'folha'; f.setAttribute('role', 'img'); f.setAttribute('aria-label', 'Telas do concept'); f.style.setProperty('--z', z); document.body.append(f);
  if (q.has('col')) f.style.width = (TAM[em][0] * z + 30 * z) * +q.get('col') + 30 * z + 'px';
  for (const id of q.get('folha').split(',')) f.append(quadro(id, em, z, !q.has('limpo')));
} else {
  const id = location.hash.slice(1) in telas || location.hash === '#kit' ? location.hash.slice(1) : 'menu', grupos = Map.groupBy(Object.values(telas), (t) => t.familia);
  const nav = document.createElement('div'); nav.className = 'nav';
  nav.innerHTML = `<aside><h1>PokéRanch UI</h1><div class="em">${[['cel', 'Celular'], ['deitado', 'Deitado'], ['pc', 'Computador']].map(([a, b]) => `<a href="?em=${a}#${id}" ${a === em ? 'aria-current="true"' : ''}>${b}</a>`).join('')}</div><nav><a href="#kit" ${id === 'kit' ? 'aria-current="true"' : ''}>A base</a>${[...grupos].map(([g, l]) => `<h3>${g}</h3>${l.map((t) => `<a href="#${t.id}" ${t.id === id ? 'aria-current="page"' : ''}>${t.nome}</a>`).join('')}`).join('')}</nav></aside><main></main>`;
  document.body.append(nav); const m = nav.querySelector('main'); addEventListener('hashchange', () => location.reload());
  if (innerWidth < 700) { TAM.cel = [innerWidth, innerHeight - nav.querySelector('aside').offsetHeight]; }
  const k = innerWidth < 700 ? 1 : Math.min(1, (m.clientWidth - 48) / TAM[em][0], id === 'kit' ? 1 : (innerHeight - 48) / TAM[em][1]); document.documentElement.dataset.z = k; m.append(quadro(id, em, k, false)); nav.querySelector('[aria-current=page]')?.scrollIntoView({inline: 'center', block: 'nearest'});
}
const erros = await pinta(document.body);
await Promise.all([...document.querySelectorAll('[data-capitulos]')].map((c) => capitulos(c).catch((e) => erros.push(String(e)))));
q.get('rola')?.split(',').forEach((y, k) => { const m = document.querySelectorAll('.q')[k]?.querySelector('.pr-miolo'); if (m) m.scrollTop = +y; });
 document.querySelectorAll('.q').forEach(vive);
document.documentElement.dataset.pronto = erros.length ? 'erros: ' + erros.length : 'sim';
if (erros.length) { const p = document.createElement('pre'); p.textContent = erros.join('\n'); document.body.prepend(p); }
