/* A página da prévia: um fundo parado do rancho, a D03, o painel e a faixa de teste. */
import * as story from '../../progression/index.js';
import {createStoryHost} from '../../host/index.js';
import {createMockWorld, roomsFor} from '../../host/mocks/world.js';
import {mountQuestUI} from '../../../ilha/ui/quest-ui.js';
import {createFieldInput} from '../../../ranger-field/host/src/input.js';
import {criaCena} from './cena.js';
import {MAPAS, TREINADOR} from './mapas.js';

const $ = (id) => document.getElementById(id), jogo = $('jogo');
const catalog = await (await fetch(new URL('../fixtures/campanha-exemplo.json', import.meta.url))).json();
const pecas = {story, createStoryHost, createMockWorld, roomsFor, createFieldInput, mountQuestUI};
let cena = null, solta = null, antes = performance.now();

async function liga(cenario) {
  solta?.(); cena?.desmonta(); cena = null;
  const nova = await criaCena({pecas, root: jogo, catalog, mapas: MAPAS, cenario, trainer: TREINADOR});
  solta = nova.input.bind(window); cena = nova; window.previaMissoes = nova;
  for (const b of document.querySelectorAll('[data-cenario]')) b.setAttribute('aria-pressed', String(b.dataset.cenario === cenario));
  cena.ui.open();
}
let fila = Promise.resolve();
const naFila = (fn) => () => { fila = fila.then(fn).catch((e) => console.error(e)); };
for (const b of document.querySelectorAll('[data-cenario]')) b.onclick = naFila(() => liga(b.dataset.cenario));
$('abre').onclick = () => cena?.ui.open();
$('etapa').onclick = naFila(async () => {
  const j = cena.host.journal(), q = [...j.main, ...j.side].find((l) => l.selected);
  if (q && cena.conta === 'a') { await cena.x.anda(q.questId); cena.acompanha(); }
});
$('conta').onclick = () => { if (cena) { const aberto = cena.ui.isOpen(); cena.entra(cena.conta === 'a' ? 'b' : 'a'); if (aberto) cena.ui.open(); } };
addEventListener('keydown', (e) => { if (e.code === 'KeyJ' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) cena?.ui.open(); });

function quadro(t) { const dt = Math.min(.1, (t - antes) / 1000); antes = t; if (cena) { cena.host.tick(dt); cena.ui.sync(); } requestAnimationFrame(quadro); }
await liga('exemplo');
requestAnimationFrame(quadro);
