/* Agregados do README, tirados dos dados do site. Não escreve nada e não imprime ID nem apelido de morador.
     node prototypes/ranger-field/actor-profiles/tools/auditar.mjs   (na raiz do repositório) */
import {performance} from 'node:perf_hooks';
import {createCatalog} from '../index.js';
import {json, siteData, text} from '../tests/helpers.js';

const c = createCatalog(siteData());
const all = c.keys().map((k) => c.resolve(k));
const real = all.filter((p) => p.status === 'real');
const count = (list, f) => Object.fromEntries([...list.reduce((m, p) => m.set(f(p), (m.get(f(p)) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]));
const show = (name, v) => console.log(name.padEnd(34), typeof v === 'string' ? v : JSON.stringify(v));

show('biblioteca', c.library.name + ' ' + c.library.sha);
show('cadastro', count(all, (p) => p.status));
show('formas do cadastro', all.filter((p) => p.key.includes('/')).length);
show('formas só da biblioteca', c.unlisted().length);
show('origem do corpo', count(all, (p) => p.source.body));
show('origem da escala', count(all, (p) => p.source.scale));
for (const m of ['walk', 'swim', 'lava', 'fly']) show('modo ' + m, count(all, (p) => p.locomotion[m]));
show('lancha', count(real, (p) => p.companion.boat));
const w = real.map((p) => p.body.width).sort((a, b) => a - b);
const r = real.map((p) => p.ranch.radius).sort((a, b) => a - b);
const at = (l, q) => Math.round(l[Math.floor((l.length - 1) * q)] * 100) / 100;
show('largura na tela, px', {min: at(w, 0), p10: at(w, .1), mediana: at(w, .5), p90: at(w, .9), max: at(w, 1)});
show('meia largura do rancho, px', {min: at(r, 0), mediana: at(r, .5), max: at(r, 1)});
show('abaixo de 17 / acima de 78 px', [w.filter((n) => n < 17).length, w.filter((n) => n > 78).length]);
show('base do rancho cabe na FIELD-B', real.filter((p) => !c.resolve({dex: p.key, collision: {use: 'footprint', from: 'ranch'}}).collision.reason).length + ' de ' + real.length);
show('círculo cabe na FIELD-D', real.filter((p) => !c.resolve({dex: p.key, collision: {use: 'circle', from: 'ranch'}}).collision.reason).length + ' de ' + real.length);
const gaps = all.filter((p) => p.source.body === 'library').map((p) => p.anchor.groundGap);
show('desenho acima do chão (> 0)', gaps.filter((n) => n > 0).length + ' de ' + gaps.length);

/* Moradores fixos publicados em rancho.html: só as somas. */
const page = text('rancho.html');
let i = page.indexOf('"mons":[') + 7;
const from = i;
for (let depth = 0, quoted = false; ; i++) {
  const ch = page[i];
  if (quoted) { if (ch === '\\') i++; else if (ch === '"') quoted = false; } else if (ch === '"') quoted = true;
  else if (ch === '[') depth++;
  else if (ch === ']' && --depth === 0) break;
}
const fixed = JSON.parse(page.slice(from, i + 1)).filter((m) => !m.npc);
const species = json('expedicoes/aptidoes.json').moradores;
let same = 0;
let modes = 0;
for (const m of fixed) {
  const live = c.resolve({dex: species[m.id], live: m});
  const cat = c.resolve(species[m.id]);
  if (cat.body.lw === m.lw && cat.body.ch === m.ch && cat.body.k === m.k) same++;
  if (live.ranch.radius === Math.max(4, m.lw * m.k * .32) && Boolean(live.locomotion.fly) === Boolean(m.v) && (live.locomotion.home === 'water') === Boolean(m.n)) modes++;
}
show('moradores fixos', fixed.length + '; iguais ao catálogo ' + same + '; certos com o corpo da tela ' + modes);

const t0 = performance.now();
const cold = createCatalog(siteData());
const t1 = performance.now();
for (const k of cold.keys()) cold.resolve(k);
const t2 = performance.now();
for (let n = 0; n < 100; n++) for (const k of cold.keys()) cold.resolve(k);
const t3 = performance.now();
for (let n = 0; n < 20; n++) for (const k of cold.keys()) cold.resolve({dex: k, live: {lw: 20, ch: 20, k: 1}});
const t4 = performance.now();
const us = (ms, n) => Math.round(ms / n * 1e6) / 1000 + ' µs';
show('montar (com leitura dos arquivos)', Math.round(t1 - t0) + ' ms');
show('resolver', {primeira: us(t2 - t1, 1083), guardada: us(t3 - t2, 108300), 'com corpo da tela': us(t4 - t3, 21660)});
